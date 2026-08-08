-- Sejuk Sejuk Operations System
-- Run this in the Supabase SQL editor before enabling VITE_SUPABASE_URL.

create extension if not exists pgcrypto;

create table if not exists technicians (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  phone text,
  branch text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists technicians_name_key on technicians(lower(name));
create unique index if not exists technicians_phone_key on technicians(phone) where phone is not null;

create table if not exists orders (
  id text primary key,
  customer_name text not null,
  phone text not null,
  address text not null,
  problem_description text,
  service_type text not null check (service_type in ('Aircond Cleaning', 'Repair', 'Gas Refill', 'Installation', 'General Servicing')),
  quoted_price numeric(10, 2) not null default 0 check (quoted_price >= 0),
  assigned_technician_id uuid references technicians(id),
  admin_notes text,
  branch text,
  scheduled_date date,
  started_at timestamptz,
  status text not null default 'New' check (status in ('New', 'Assigned', 'In Progress', 'Job Done', 'Reviewed', 'Closed')),
  review_notes text,
  reviewed_by text,
  reviewed_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table orders add column if not exists started_at timestamptz;

create sequence if not exists order_seq start 1001;

create or replace function generate_order_id()
returns trigger as $$
begin
  if new.id is null then
    new.id := 'ORDER' || lpad(nextval('order_seq')::text, 4, '0');
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists set_order_id on orders;
create trigger set_order_id before insert on orders for each row execute function generate_order_id();

create or replace function touch_updated_at()
returns trigger as $$
begin
  new.updated_at := now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists orders_touch on orders;
create trigger orders_touch before update on orders for each row execute function touch_updated_at();

create table if not exists service_records (
  id uuid default gen_random_uuid() primary key,
  order_id text not null references orders(id),
  technician_id uuid references technicians(id),
  work_done text not null,
  extra_charges numeric(10, 2) not null default 0 check (extra_charges >= 0),
  final_amount numeric(10, 2) not null check (final_amount >= 0),
  remarks text,
  started_at timestamptz,
  completed_at timestamptz not null default now()
);

create unique index if not exists service_records_order_key on service_records(order_id);

create table if not exists file_uploads (
  id uuid default gen_random_uuid() primary key,
  service_record_id uuid not null references service_records(id) on delete cascade,
  file_url text not null,
  file_type text not null check (file_type in ('photo', 'video', 'pdf')),
  file_size integer,
  uploaded_at timestamptz not null default now()
);

create table if not exists payments (
  id uuid default gen_random_uuid() primary key,
  service_record_id uuid not null references service_records(id),
  amount numeric(10, 2) not null check (amount >= 0),
  method text not null check (method in ('cash', 'card', 'transfer')),
  receipt_photo_url text,
  recorded_at timestamptz not null default now()
);

create unique index if not exists payments_service_record_key on payments(service_record_id);

create table if not exists audit_logs (
  id uuid default gen_random_uuid() primary key,
  order_id text references orders(id),
  action text not null,
  performed_by text not null,
  details jsonb,
  created_at timestamptz not null default now()
);

create index if not exists orders_status_idx on orders(status);
create index if not exists orders_tech_idx on orders(assigned_technician_id);
create index if not exists service_records_completed_idx on service_records(completed_at);
create index if not exists audit_logs_order_idx on audit_logs(order_id);

create or replace function create_service_order(
  p_customer_name text,
  p_phone text,
  p_address text,
  p_problem_description text,
  p_service_type text,
  p_quoted_price numeric,
  p_assigned_technician_id uuid default null,
  p_admin_notes text default null,
  p_branch text default null,
  p_scheduled_date date default null,
  p_performed_by text default 'Admin'
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_order orders;
  v_actor text := coalesce(nullif(auth.uid()::text, ''), p_performed_by, 'Admin');
begin
  insert into orders (
    customer_name, phone, address, problem_description, service_type,
    quoted_price, assigned_technician_id, admin_notes, branch,
    scheduled_date, status
  ) values (
    p_customer_name, p_phone, p_address, p_problem_description, p_service_type,
    p_quoted_price, p_assigned_technician_id, p_admin_notes, p_branch,
    p_scheduled_date, case when p_assigned_technician_id is null then 'New' else 'Assigned' end
  ) returning * into v_order;

  insert into audit_logs (order_id, action, performed_by, details)
  values (v_order.id, 'created', v_actor, jsonb_build_object('serviceType', v_order.service_type, 'quotedPrice', v_order.quoted_price));

  if p_assigned_technician_id is not null then
    insert into audit_logs (order_id, action, performed_by, details)
    values (v_order.id, 'assigned', v_actor, jsonb_build_object('technicianId', p_assigned_technician_id));
  end if;

  return to_jsonb(v_order);
end;
$$;

create or replace function assign_service_order(
  p_order_id text,
  p_technician_id uuid,
  p_scheduled_date date default null,
  p_performed_by text default 'Admin'
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_before orders;
  v_after orders;
  v_action text;
  v_actor text := coalesce(nullif(auth.uid()::text, ''), p_performed_by, 'Admin');
begin
  select * into v_before from orders where id = p_order_id for update;
  if not found then raise exception 'Order % was not found', p_order_id; end if;
  if v_before.status not in ('New', 'Assigned') then raise exception 'Only New or Assigned orders can be dispatched'; end if;

  v_action := case
    when v_before.assigned_technician_id is distinct from p_technician_id then 'assigned'
    when p_scheduled_date is not null and v_before.scheduled_date is distinct from p_scheduled_date then 'rescheduled'
    else 'assigned'
  end;

  update orders set
    assigned_technician_id = p_technician_id,
    scheduled_date = coalesce(p_scheduled_date, scheduled_date),
    status = 'Assigned'
  where id = p_order_id returning * into v_after;

  insert into audit_logs (order_id, action, performed_by, details)
  values (p_order_id, v_action, v_actor, jsonb_build_object('technicianId', p_technician_id, 'scheduledDate', v_after.scheduled_date));

  return to_jsonb(v_after);
end;
$$;

create or replace function start_service_job(
  p_order_id text,
  p_technician_id uuid,
  p_performed_by text default 'Technician'
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_order orders;
  v_started_at timestamptz := now();
  v_actor text := coalesce(nullif(auth.uid()::text, ''), p_performed_by, 'Technician');
begin
  update orders set status = 'In Progress', started_at = v_started_at
  where id = p_order_id and assigned_technician_id = p_technician_id and status = 'Assigned'
  returning * into v_order;

  if not found then raise exception 'The job is not Assigned to this technician'; end if;

  insert into audit_logs (order_id, action, performed_by, details)
  values (p_order_id, 'started', v_actor, jsonb_build_object('at', v_started_at));

  return to_jsonb(v_order);
end;
$$;

create or replace function complete_service_job(
  p_order_id text,
  p_technician_id uuid,
  p_work_done text,
  p_extra_charges numeric default 0,
  p_remarks text default null,
  p_files jsonb default '[]'::jsonb,
  p_payment_amount numeric default null,
  p_payment_method text default null,
  p_receipt_photo_path text default null,
  p_performed_by text default 'Technician'
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_order orders;
  v_record service_records;
  v_payment payments;
  v_file jsonb;
  v_file_count integer := jsonb_array_length(coalesce(p_files, '[]'::jsonb));
  v_final_amount numeric;
  v_completed_at timestamptz := now();
  v_actor text := coalesce(nullif(auth.uid()::text, ''), p_performed_by, 'Technician');
begin
  if nullif(trim(p_work_done), '') is null then raise exception 'Work done is required'; end if;
  if coalesce(p_extra_charges, 0) < 0 then raise exception 'Extra charges cannot be negative'; end if;
  if v_file_count > 6 then raise exception 'A job can include up to 6 files'; end if;

  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'Order % was not found', p_order_id; end if;
  if v_order.status <> 'In Progress' or v_order.assigned_technician_id is distinct from p_technician_id then
    raise exception 'Only the assigned technician can complete an In Progress job';
  end if;

  v_final_amount := v_order.quoted_price + coalesce(p_extra_charges, 0);

  insert into service_records (
    order_id, technician_id, work_done, extra_charges, final_amount,
    remarks, started_at, completed_at
  ) values (
    p_order_id, p_technician_id, trim(p_work_done), coalesce(p_extra_charges, 0),
    v_final_amount, p_remarks, coalesce(v_order.started_at, v_completed_at), v_completed_at
  ) returning * into v_record;

  for v_file in select * from jsonb_array_elements(coalesce(p_files, '[]'::jsonb))
  loop
    if (v_file ->> 'type') not in ('photo', 'video', 'pdf') then raise exception 'Unsupported evidence type'; end if;
    if coalesce((v_file ->> 'size')::integer, 0) > 10485760 then raise exception 'Evidence file is larger than 10 MB'; end if;
    insert into file_uploads (service_record_id, file_url, file_type, file_size)
    values (v_record.id, v_file ->> 'path', v_file ->> 'type', nullif(v_file ->> 'size', '')::integer);
  end loop;

  if p_payment_amount is not null then
    if p_payment_amount < 0 or p_payment_method not in ('cash', 'card', 'transfer') then raise exception 'Invalid payment details'; end if;
    insert into payments (service_record_id, amount, method, receipt_photo_url)
    values (v_record.id, p_payment_amount, p_payment_method, p_receipt_photo_path)
    returning * into v_payment;
  end if;

  update orders set status = 'Job Done' where id = p_order_id returning * into v_order;

  insert into audit_logs (order_id, action, performed_by, details)
  values (p_order_id, 'completed', v_actor, jsonb_build_object('finalAmount', v_final_amount, 'files', v_file_count));

  return jsonb_build_object(
    'order', to_jsonb(v_order),
    'serviceRecord', to_jsonb(v_record),
    'payment', case when v_payment.id is null then null else to_jsonb(v_payment) end
  );
end;
$$;

create or replace function review_service_order(
  p_order_id text,
  p_review_notes text default null,
  p_reviewer text default 'Manager'
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_order orders;
  v_reviewed_at timestamptz := now();
  v_actor text := coalesce(nullif(auth.uid()::text, ''), p_reviewer, 'Manager');
begin
  update orders set status = 'Reviewed', review_notes = p_review_notes, reviewed_by = v_actor, reviewed_at = v_reviewed_at
  where id = p_order_id and status = 'Job Done' returning * into v_order;
  if not found then raise exception 'Only Job Done orders can be reviewed'; end if;

  insert into audit_logs (order_id, action, performed_by, details)
  values (p_order_id, 'reviewed', v_actor, jsonb_build_object('notes', p_review_notes));
  return to_jsonb(v_order);
end;
$$;

create or replace function close_service_order(
  p_order_id text,
  p_reviewer text default 'Manager'
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_order orders;
  v_closed_at timestamptz := now();
  v_actor text := coalesce(nullif(auth.uid()::text, ''), p_reviewer, 'Manager');
begin
  update orders set status = 'Closed', closed_at = v_closed_at
  where id = p_order_id and status = 'Reviewed' returning * into v_order;
  if not found then raise exception 'Only Reviewed orders can be closed'; end if;

  insert into audit_logs (order_id, action, performed_by, details)
  values (p_order_id, 'closed', v_actor, '{}'::jsonb);
  return to_jsonb(v_order);
end;
$$;

grant execute on function create_service_order(text, text, text, text, text, numeric, uuid, text, text, date, text) to anon, authenticated;
grant execute on function assign_service_order(text, uuid, date, text) to anon, authenticated;
grant execute on function start_service_job(text, uuid, text) to anon, authenticated;
grant execute on function complete_service_job(text, uuid, text, numeric, text, jsonb, numeric, text, text, text) to anon, authenticated;
grant execute on function review_service_order(text, text, text) to anon, authenticated;
grant execute on function close_service_order(text, text) to anon, authenticated;

insert into storage.buckets (id, name, public)
values ('service-uploads', 'service-uploads', true)
on conflict (id) do nothing;

-- Demo policies. Replace with auth.uid()-based policies before production use.
drop policy if exists "demo upload service evidence" on storage.objects;
create policy "demo upload service evidence" on storage.objects for insert to anon, authenticated with check (bucket_id = 'service-uploads');
drop policy if exists "demo read service evidence" on storage.objects;
create policy "demo read service evidence" on storage.objects for select to anon, authenticated using (bucket_id = 'service-uploads');
drop policy if exists "demo delete service evidence" on storage.objects;
create policy "demo delete service evidence" on storage.objects for delete to anon, authenticated using (bucket_id = 'service-uploads');

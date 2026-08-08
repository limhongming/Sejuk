-- Production hardening for Supabase Auth.
-- Apply this only after configuring Supabase Auth and JWT app_metadata.role.
-- The assessment demo intentionally uses mock roles and does not execute this file.

alter table technicians add column if not exists auth_user_id uuid unique references auth.users(id);

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'technician', 'manager')),
  technician_id uuid references technicians(id),
  branch text,
  created_at timestamptz not null default now()
);

create or replace function public.current_role()
returns text
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '');
$$;

create or replace function public.current_technician_id()
returns uuid
language sql
stable
as $$
  select technician_id from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin_or_manager()
returns boolean
language sql
stable
as $$
  select public.current_role() in ('admin', 'manager');
$$;

alter table profiles enable row level security;
alter table technicians enable row level security;
alter table orders enable row level security;
alter table service_records enable row level security;
alter table file_uploads enable row level security;
alter table payments enable row level security;
alter table audit_logs enable row level security;

drop policy if exists profiles_self_read on profiles;
drop policy if exists technicians_authenticated_read on technicians;
drop policy if exists technicians_admin_write on technicians;
drop policy if exists orders_admin_manager_read on orders;
drop policy if exists orders_technician_read on orders;
drop policy if exists orders_admin_insert on orders;
drop policy if exists orders_admin_update on orders;
drop policy if exists orders_manager_update on orders;
drop policy if exists orders_technician_status_update on orders;
drop policy if exists service_records_admin_manager_read on service_records;
drop policy if exists service_records_technician_read on service_records;
drop policy if exists service_records_technician_insert on service_records;
drop policy if exists files_admin_manager_read on file_uploads;
drop policy if exists files_technician_read on file_uploads;
drop policy if exists files_technician_insert on file_uploads;
drop policy if exists payments_admin_manager_read on payments;
drop policy if exists payments_technician_read on payments;
drop policy if exists payments_technician_insert on payments;
drop policy if exists audit_admin_manager_read on audit_logs;
drop policy if exists audit_technician_read on audit_logs;
drop policy if exists audit_authenticated_insert on audit_logs;

create policy profiles_self_read on profiles for select to authenticated using (id = auth.uid() or public.is_admin_or_manager());
create policy technicians_authenticated_read on technicians for select to authenticated using (true);
create policy technicians_admin_write on technicians for all to authenticated using (public.current_role() = 'admin') with check (public.current_role() = 'admin');

create policy orders_admin_manager_read on orders for select to authenticated using (public.is_admin_or_manager());
create policy orders_technician_read on orders for select to authenticated using (assigned_technician_id = public.current_technician_id());
create policy orders_admin_insert on orders for insert to authenticated with check (public.current_role() = 'admin');
create policy orders_admin_update on orders for update to authenticated using (public.current_role() = 'admin') with check (public.current_role() = 'admin');
create policy orders_manager_update on orders for update to authenticated using (public.current_role() = 'manager') with check (public.current_role() = 'manager');
create policy orders_technician_status_update on orders for update to authenticated using (public.current_role() = 'technician' and assigned_technician_id = public.current_technician_id()) with check (assigned_technician_id = public.current_technician_id() and status in ('Assigned', 'In Progress', 'Job Done'));

create policy service_records_admin_manager_read on service_records for select to authenticated using (public.is_admin_or_manager());
create policy service_records_technician_read on service_records for select to authenticated using (technician_id = public.current_technician_id());
create policy service_records_technician_insert on service_records for insert to authenticated with check (technician_id = public.current_technician_id());

create policy files_admin_manager_read on file_uploads for select to authenticated using (public.is_admin_or_manager());
create policy files_technician_read on file_uploads for select to authenticated using (exists (select 1 from service_records where service_records.id = file_uploads.service_record_id and service_records.technician_id = public.current_technician_id()));
create policy files_technician_insert on file_uploads for insert to authenticated with check (exists (select 1 from service_records where service_records.id = file_uploads.service_record_id and service_records.technician_id = public.current_technician_id()));

create policy payments_admin_manager_read on payments for select to authenticated using (public.is_admin_or_manager());
-- The completion RPC uses INSERT ... RETURNING, so technicians need scoped read access too.
create policy payments_technician_read on payments for select to authenticated using (exists (select 1 from service_records where service_records.id = payments.service_record_id and service_records.technician_id = public.current_technician_id()));
create policy payments_technician_insert on payments for insert to authenticated with check (exists (select 1 from service_records where service_records.id = payments.service_record_id and service_records.technician_id = public.current_technician_id()));

create policy audit_admin_manager_read on audit_logs for select to authenticated using (public.is_admin_or_manager());
create policy audit_technician_read on audit_logs for select to authenticated using (exists (select 1 from orders where orders.id = audit_logs.order_id and orders.assigned_technician_id = public.current_technician_id()));
create policy audit_authenticated_insert on audit_logs for insert to authenticated with check (performed_by is not null);

-- Storage policies for the private production bucket.
-- Use a path beginning with the order ID and replace the demo public policies.
update storage.buckets set public = false where id = 'service-uploads';
drop policy if exists "demo upload service evidence" on storage.objects;
drop policy if exists "demo read service evidence" on storage.objects;
drop policy if exists "demo delete service evidence" on storage.objects;
drop policy if exists service_files_authenticated_read on storage.objects;
drop policy if exists service_files_authenticated_insert on storage.objects;
drop policy if exists service_files_authenticated_delete on storage.objects;

create policy service_files_authenticated_read on storage.objects for select to authenticated using (bucket_id = 'service-uploads');
create policy service_files_authenticated_insert on storage.objects for insert to authenticated with check (bucket_id = 'service-uploads');
create policy service_files_authenticated_delete on storage.objects for delete to authenticated using (bucket_id = 'service-uploads');

notify pgrst, 'reload schema';

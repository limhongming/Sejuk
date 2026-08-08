-- Repeatable assessment dataset: 36 orders across five weeks in Malaysia time.
-- Run after schema.sql. Only the explicit ORDER2001-ORDER2036 records are replaced.

begin;

insert into technicians (name, phone, branch)
values
  ('Ali', '60123456701', 'Shah Alam'),
  ('John', '60123456702', 'Subang Jaya'),
  ('Bala', '60123456703', 'Klang'),
  ('Yusoff', '60123456704', 'Puchong')
on conflict (lower(name)) do update
set phone = excluded.phone, branch = excluded.branch, active = true;

drop table if exists pg_temp.seed_order_data;
create temporary table seed_order_data (
  id text primary key,
  customer_name text not null,
  phone text not null,
  address text not null,
  service_type text not null,
  quoted_price numeric(10, 2) not null,
  technician_name text,
  branch text not null,
  created_days_ago integer not null,
  scheduled_days_ago integer not null,
  status text not null,
  problem_description text not null,
  extra_charges numeric(10, 2) not null default 0,
  payment_method text
) on commit drop;

insert into seed_order_data values
  ('ORDER2001', 'Kedai Kopi Sentosa', '60111202001', '12, Jalan Tengku Ampuan, Shah Alam', 'General Servicing', 680, 'Bala', 'Shah Alam', 3, 0, 'Job Done', 'Service five cassette units before the weekend rush.', 40, 'transfer'),
  ('ORDER2002', 'Nadia Ibrahim', '60111202002', '8, Jalan Anggerik 2, Klang', 'Aircond Cleaning', 180, 'Bala', 'Klang', 4, 1, 'Reviewed', 'Bedroom unit has weak airflow and a stale smell.', 0, 'card'),
  ('ORDER2003', 'Vista Ceria Management', '60111202003', 'Block C, Vista Ceria, Klang', 'Repair', 450, 'Bala', 'Klang', 5, 2, 'Closed', 'Lobby unit trips the breaker after several minutes.', 80, 'transfer'),
  ('ORDER2004', 'Hakim Roslan', '60111202004', '27, Jalan Kebun, Shah Alam', 'Gas Refill', 220, 'Bala', 'Shah Alam', 6, 3, 'Job Done', 'Cooling performance dropped after a recent pipe repair.', 30, 'cash'),
  ('ORDER2005', 'Klinik Harmoni', '60111202005', '5, Persiaran Raja Muda, Klang', 'General Servicing', 560, 'Bala', 'Klang', 7, 4, 'Reviewed', 'Quarterly maintenance for four treatment-room units.', 0, 'transfer'),
  ('ORDER2006', 'Ahmad Firdaus', '60111202006', '31, Jalan Setia Prima, Shah Alam', 'Installation', 1350, 'Ali', 'Shah Alam', 4, 0, 'Job Done', 'Install a new 1.5HP inverter unit in the master bedroom.', 100, 'card'),
  ('ORDER2007', 'Siti Khadijah', '60111202007', '19, Jalan Bukit Rimau, Shah Alam', 'Aircond Cleaning', 240, 'Ali', 'Shah Alam', 6, 3, 'Closed', 'Chemical cleaning for three wall-mounted units.', 0, 'transfer'),
  ('ORDER2008', 'Mei Xin Trading', '60111202008', '22, SS15/4, Subang Jaya', 'Repair', 380, 'John', 'Subang Jaya', 3, 1, 'Job Done', 'Outdoor fan is noisy and vibrates on startup.', 60, 'cash'),
  ('ORDER2009', 'Puchong Legal Chambers', '60111202009', '16, Jalan Puteri 1/2, Puchong', 'General Servicing', 720, 'Yusoff', 'Puchong', 5, 2, 'Reviewed', 'Monthly service for six office units.', 0, 'transfer'),
  ('ORDER2010', 'Puan Salmah', '60111202010', '14, Jalan Melur, Petaling Jaya', 'Aircond Cleaning', 160, null, 'Petaling Jaya', 0, -1, 'New', 'Water drips from the indoor unit during the afternoon.', 0, null),
  ('ORDER2011', 'Daniel Tan', '60111202011', '9, Jalan USJ 9/5, Subang Jaya', 'Installation', 980, 'John', 'Subang Jaya', 1, -2, 'Assigned', 'Install a 1.0HP unit in a home office.', 0, null),
  ('ORDER2012', 'Nur Aina Rahman', '60111202012', '17, Persiaran Damai, Shah Alam', 'Repair', 320, 'Ali', 'Shah Alam', 2, 0, 'In Progress', 'Unit stops after ten minutes and displays an error code.', 0, null),

  ('ORDER2013', 'Restoran Selera Kampung', '60111202013', '4, Jalan Meru, Klang', 'Aircond Cleaning', 270, 'Bala', 'Klang', 10, 7, 'Closed', 'Deep-clean three dining-area units.', 30, 'cash'),
  ('ORDER2014', 'Ravi Kumar', '60111202014', '11, Jalan Bayu Tinggi, Klang', 'Repair', 520, 'Bala', 'Klang', 12, 9, 'Job Done', 'Replace a failed outdoor fan motor.', 70, null),
  ('ORDER2015', 'Aqilah Osman', '60111202015', '25, Jalan Setia Alam, Shah Alam', 'Gas Refill', 240, 'Ali', 'Shah Alam', 11, 8, 'Reviewed', 'Pressure test and top up refrigerant if required.', 40, 'card'),
  ('ORDER2016', 'Bright Minds Tuition', '60111202016', '3A, SS18/1B, Subang Jaya', 'Installation', 1500, 'John', 'Subang Jaya', 13, 10, 'Closed', 'Install two 1.0HP units in adjoining classrooms.', 200, 'transfer'),
  ('ORDER2017', 'Rahman and Sons', '60111202017', '21, Jalan Industri 2, Puchong', 'General Servicing', 640, 'Yusoff', 'Puchong', 14, 11, 'Reviewed', 'Quarterly maintenance for four office units.', 0, 'transfer'),
  ('ORDER2018', 'Low Siew Peng', '60111202018', '6, Jalan Wawasan 3/4, Puchong', 'Aircond Cleaning', 200, 'Yusoff', 'Puchong', 14, 12, 'Job Done', 'Clean two units and clear a blocked drain line.', 20, 'cash'),
  ('ORDER2019', 'Farah Nabilah', '60111202019', '32, Jalan Gasing, Petaling Jaya', 'Repair', 350, null, 'Petaling Jaya', 6, -3, 'New', 'Indoor blower runs but the compressor does not start.', 0, null),
  ('ORDER2020', 'Azman Hardware', '60111202020', '18, Jalan Kapar, Klang', 'General Servicing', 480, 'Bala', 'Klang', 7, -1, 'Assigned', 'Preventive maintenance for three shop units.', 0, null),

  ('ORDER2021', 'Kavitha Nair', '60111202021', '7, Jalan Teluk Pulai, Klang', 'Repair', 410, 'Bala', 'Klang', 18, 14, 'Closed', 'Condenser starts intermittently and needs diagnosis.', 90, 'card'),
  ('ORDER2022', 'Masjid Al-Hidayah', '60111202022', '1, Persiaran Kayangan, Shah Alam', 'Aircond Cleaning', 600, 'Ali', 'Shah Alam', 19, 15, 'Reviewed', 'Clean eight prayer-hall units before Friday prayers.', 0, 'transfer'),
  ('ORDER2023', 'Chong Wei Jian', '60111202023', '20, SS12/3, Subang Jaya', 'Gas Refill', 230, 'John', 'Subang Jaya', 20, 16, 'Job Done', 'Check for leakage and restore refrigerant pressure.', 50, null),
  ('ORDER2024', 'Pusat Tuisyen Cemerlang', '60111202024', '8, Jalan Bandar 12, Puchong', 'Installation', 1750, 'Yusoff', 'Puchong', 21, 17, 'Closed', 'Install two inverter units with new copper piping.', 180, 'transfer'),
  ('ORDER2025', 'Sri Murni Dental', '60111202025', '13, Jalan Batu Tiga, Klang', 'General Servicing', 520, 'Bala', 'Klang', 22, 18, 'Reviewed', 'Service four clinic units and record temperature readings.', 0, 'card'),
  ('ORDER2026', 'Hafizah Mohamad', '60111202026', '29, Jalan U8/84, Shah Alam', 'Repair', 460, 'Ali', 'Shah Alam', 23, 20, 'Closed', 'Replace a noisy blower bearing and inspect the wheel.', 60, 'cash'),
  ('ORDER2027', 'Farid Hakim', '60111202027', '7, Jalan Damai Utama, Puchong', 'Gas Refill', 260, 'Yusoff', 'Puchong', 3, -4, 'Assigned', 'Diagnostic check and gas pressure test.', 0, null),

  ('ORDER2028', 'Pasar Mini Maju', '60111202028', '44, Jalan Pandamaran, Klang', 'Aircond Cleaning', 360, 'Bala', 'Klang', 26, 21, 'Closed', 'Clean four shop units and flush all drain lines.', 40, 'cash'),
  ('ORDER2029', 'Lee Family Residence', '60111202029', '2, Jalan Akuatik, Shah Alam', 'Installation', 1280, 'Ali', 'Shah Alam', 27, 22, 'Reviewed', 'Replace an old bedroom unit with a 1.5HP inverter.', 120, 'transfer'),
  ('ORDER2030', 'Subang Auto Parts', '60111202030', '15, Jalan TP 7/3, Subang Jaya', 'Repair', 580, 'John', 'Subang Jaya', 28, 23, 'Closed', 'Workshop cassette unit is leaking and not cooling.', 110, 'card'),
  ('ORDER2031', 'Kinrara Community Hall', '60111202031', '1, Jalan BK 5/2, Puchong', 'General Servicing', 880, 'Yusoff', 'Puchong', 29, 24, 'Closed', 'Service eight hall units before a community event.', 0, 'transfer'),
  ('ORDER2032', 'Nora Aziz', '60111202032', '23, Jalan Sungai Jati, Klang', 'Gas Refill', 210, 'Bala', 'Klang', 30, 25, 'Reviewed', 'Unit cools slowly and may have a small refrigerant leak.', 70, 'cash'),
  ('ORDER2033', 'Kelvin Goh', '60111202033', '10, SS17/2, Subang Jaya', 'Aircond Cleaning', 180, 'John', 'Subang Jaya', 31, 27, 'Closed', 'Routine cleaning for two apartment units.', 0, 'card'),

  ('ORDER2034', 'Klang Pharmacy', '60111202034', '6, Jalan Dato Hamzah, Klang', 'Repair', 490, 'Bala', 'Klang', 34, 29, 'Closed', 'Repair an indoor PCB fault in the dispensary unit.', 130, 'transfer'),
  ('ORDER2035', 'Setia Eco Office', '60111202035', '28, Persiaran Setia Dagang, Shah Alam', 'General Servicing', 760, 'Ali', 'Shah Alam', 36, 31, 'Closed', 'Monthly maintenance for six office units.', 0, 'transfer'),
  ('ORDER2036', 'Puchong Childcare Centre', '60111202036', '19, Jalan Kenari 8, Puchong', 'Installation', 1420, 'Yusoff', 'Puchong', 38, 34, 'Closed', 'Install two quiet inverter units in activity rooms.', 160, 'card');

-- Remove only this seed set so rerunning the file is deterministic.
delete from audit_logs where order_id in (select id from seed_order_data);
delete from file_uploads where service_record_id in (select id from service_records where order_id in (select id from seed_order_data));
delete from payments where service_record_id in (select id from service_records where order_id in (select id from seed_order_data));
delete from service_records where order_id in (select id from seed_order_data);
delete from orders where id in (select id from seed_order_data);

with clock as (
  select (now() at time zone 'Asia/Kuala_Lumpur')::date as myt_today
)
insert into orders (
  id, customer_name, phone, address, problem_description, service_type,
  quoted_price, assigned_technician_id, admin_notes, branch, scheduled_date,
  started_at, status, review_notes, reviewed_by, reviewed_at, closed_at,
  created_at, updated_at
)
select
  seed.id,
  seed.customer_name,
  seed.phone,
  seed.address,
  seed.problem_description,
  seed.service_type,
  seed.quoted_price,
  technician.id,
  case when seed.status = 'New' then 'Confirm access details before dispatch.' else 'Call the customer 30 minutes before arrival.' end,
  seed.branch,
  clock.myt_today - seed.scheduled_days_ago,
  case when seed.status in ('In Progress', 'Job Done', 'Reviewed', 'Closed') then
    case when seed.scheduled_days_ago = 0 then now() - interval '3 hours' else (clock.myt_today - seed.scheduled_days_ago + time '09:00') at time zone 'Asia/Kuala_Lumpur' end
  end,
  seed.status,
  case when seed.status in ('Reviewed', 'Closed') then 'Evidence and charges verified.' end,
  case when seed.status in ('Reviewed', 'Closed') then 'Maya Tan' end,
  case when seed.status in ('Reviewed', 'Closed') then (clock.myt_today - seed.scheduled_days_ago + 1 + time '10:00') at time zone 'Asia/Kuala_Lumpur' end,
  case when seed.status = 'Closed' then (clock.myt_today - seed.scheduled_days_ago + 1 + time '11:00') at time zone 'Asia/Kuala_Lumpur' end,
  (clock.myt_today - seed.created_days_ago + time '08:30') at time zone 'Asia/Kuala_Lumpur',
  case
    when seed.status = 'Closed' then (clock.myt_today - seed.scheduled_days_ago + 1 + time '11:00') at time zone 'Asia/Kuala_Lumpur'
    when seed.status = 'Reviewed' then (clock.myt_today - seed.scheduled_days_ago + 1 + time '10:00') at time zone 'Asia/Kuala_Lumpur'
    when seed.status = 'Job Done' and seed.scheduled_days_ago = 0 then now() - interval '1 hour'
    when seed.status = 'Job Done' then (clock.myt_today - seed.scheduled_days_ago + time '15:15') at time zone 'Asia/Kuala_Lumpur'
    when seed.status = 'In Progress' then now() - interval '3 hours'
    else (clock.myt_today - seed.created_days_ago + time '08:35') at time zone 'Asia/Kuala_Lumpur'
  end
from seed_order_data seed
cross join clock
left join technicians technician on lower(technician.name) = lower(seed.technician_name);

with clock as (
  select (now() at time zone 'Asia/Kuala_Lumpur')::date as myt_today
)
insert into service_records (
  order_id, technician_id, work_done, extra_charges, final_amount,
  remarks, started_at, completed_at
)
select
  seed.id,
  technician.id,
  case seed.service_type
    when 'Aircond Cleaning' then 'Cleaned filters, blower assemblies and drain lines; verified airflow after reassembly.'
    when 'Repair' then 'Diagnosed the fault, replaced the failed component and completed an operational test.'
    when 'Gas Refill' then 'Pressure-tested the system, checked for leakage and restored refrigerant to the specified range.'
    when 'Installation' then 'Installed and commissioned the new unit, including drainage and cooling-performance checks.'
    else 'Serviced all listed units, checked electrical load, drainage and supply-air temperature.'
  end,
  seed.extra_charges,
  seed.quoted_price + seed.extra_charges,
  'Customer was briefed on the completed work and routine care.',
  case when seed.scheduled_days_ago = 0 then now() - interval '3 hours' else (clock.myt_today - seed.scheduled_days_ago + time '09:00') at time zone 'Asia/Kuala_Lumpur' end,
  case when seed.scheduled_days_ago = 0 then now() - interval '1 hour' else (clock.myt_today - seed.scheduled_days_ago + time '15:15') at time zone 'Asia/Kuala_Lumpur' end
from seed_order_data seed
cross join clock
join technicians technician on lower(technician.name) = lower(seed.technician_name)
where seed.status in ('Job Done', 'Reviewed', 'Closed');

insert into file_uploads (service_record_id, file_url, file_type, file_size)
select
  record.id,
  'https://placehold.co/1200x800/e8f4eb/285b45.png?text=' || record.order_id || '+service+evidence',
  'photo',
  684000
from service_records record
where record.order_id in (select id from seed_order_data)
union all
select
  record.id,
  'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
  'pdf',
  13264
from service_records record
where record.order_id in (select id from seed_order_data)
  and right(record.order_id, 1)::integer % 3 = 0;

insert into payments (service_record_id, amount, method, receipt_photo_url, recorded_at)
select
  record.id,
  case when seed.id = 'ORDER2004' then record.final_amount - 50 else record.final_amount end,
  seed.payment_method,
  case when seed.payment_method in ('card', 'transfer') then 'https://placehold.co/900x1200/f4f0e7/5d5140.png?text=' || seed.id || '+receipt' end,
  record.completed_at
from seed_order_data seed
join service_records record on record.order_id = seed.id
where seed.payment_method is not null;

with clock as (
  select (now() at time zone 'Asia/Kuala_Lumpur')::date as myt_today
)
insert into audit_logs (order_id, action, performed_by, details, created_at)
select seed.id, 'created', 'Maya Admin', jsonb_build_object('serviceType', seed.service_type, 'quotedPrice', seed.quoted_price), (clock.myt_today - seed.created_days_ago + time '08:30') at time zone 'Asia/Kuala_Lumpur'
from seed_order_data seed cross join clock
union all
select seed.id, 'assigned', 'Maya Admin', jsonb_build_object('technician', seed.technician_name, 'scheduledDate', clock.myt_today - seed.scheduled_days_ago), (clock.myt_today - seed.created_days_ago + time '08:35') at time zone 'Asia/Kuala_Lumpur'
from seed_order_data seed cross join clock where seed.technician_name is not null
union all
select seed.id, 'started', seed.technician_name, jsonb_build_object('at', case when seed.scheduled_days_ago = 0 then now() - interval '3 hours' else (clock.myt_today - seed.scheduled_days_ago + time '09:00') at time zone 'Asia/Kuala_Lumpur' end), case when seed.scheduled_days_ago = 0 then now() - interval '3 hours' else (clock.myt_today - seed.scheduled_days_ago + time '09:00') at time zone 'Asia/Kuala_Lumpur' end
from seed_order_data seed cross join clock where seed.status in ('In Progress', 'Job Done', 'Reviewed', 'Closed')
union all
select seed.id, 'completed', seed.technician_name, jsonb_build_object('finalAmount', seed.quoted_price + seed.extra_charges, 'files', case when right(seed.id, 1)::integer % 3 = 0 then 2 else 1 end), case when seed.scheduled_days_ago = 0 then now() - interval '1 hour' else (clock.myt_today - seed.scheduled_days_ago + time '15:15') at time zone 'Asia/Kuala_Lumpur' end
from seed_order_data seed cross join clock where seed.status in ('Job Done', 'Reviewed', 'Closed')
union all
select seed.id, 'reviewed', 'Maya Tan', jsonb_build_object('notes', 'Evidence and charges verified.'), (clock.myt_today - seed.scheduled_days_ago + 1 + time '10:00') at time zone 'Asia/Kuala_Lumpur'
from seed_order_data seed cross join clock where seed.status in ('Reviewed', 'Closed')
union all
select seed.id, 'closed', 'Maya Tan', '{}'::jsonb, (clock.myt_today - seed.scheduled_days_ago + 1 + time '11:00') at time zone 'Asia/Kuala_Lumpur'
from seed_order_data seed cross join clock where seed.status = 'Closed';

commit;

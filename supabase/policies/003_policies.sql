-- Phase 3 policies. Run after 003_phone_scan.sql.
-- Prototype policies (tighten before production).

alter table device enable row level security;
alter table scan enable row level security;

create policy "hr read device" on device for select to authenticated using (true);
create policy "hr update device" on device for update to authenticated using (true) with check (true);

create policy "hr read scan" on scan for select to authenticated using (true);

-- allow phone (anon) to register/read device by token (prototype simple)
create policy "anon insert device" on device for insert to anon with check (status = 'pending');
create policy "anon read device by token" on device for select to anon using (true);

-- allow phone login by id+pin hash (prototype). Tighten later.
create policy "anon employee login" on employee for select to anon using (true);

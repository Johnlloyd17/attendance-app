-- Row-level security (Phase 1)
-- Run after 001_init.sql. HR users sign in with Supabase Auth.

alter table schedule enable row level security;
alter table employee enable row level security;
alter table holiday enable row level security;
alter table audit_log enable row level security;

create policy "hr read schedule" on schedule for select to authenticated using (true);
create policy "hr write schedule" on schedule for insert to authenticated with check (true);
create policy "hr update schedule" on schedule for update to authenticated using (true) with check (true);

create policy "hr read employee" on employee for select to authenticated using (true);
create policy "hr write employee" on employee for insert to authenticated with check (true);
create policy "hr update employee" on employee for update to authenticated using (true) with check (true);

create policy "hr read holiday" on holiday for select to authenticated using (true);
create policy "hr write holiday" on holiday for insert to authenticated with check (true);
create policy "hr update holiday" on holiday for update to authenticated using (true) with check (true);

create policy "hr read audit" on audit_log for select to authenticated using (true);
create policy "hr write audit" on audit_log for insert to authenticated with check (true);

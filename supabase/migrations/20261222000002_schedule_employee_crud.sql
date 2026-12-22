-- Schedule/Employee CRUD (HR settings)
-- Run after 20261222000001_kiosk_crud_delete.sql

drop policy if exists "hr update schedule" on schedule;
create policy "hr update schedule" on schedule for update to authenticated using (true) with check (true);

drop policy if exists "hr delete schedule" on schedule;
create policy "hr delete schedule" on schedule for delete to authenticated using (true);

drop policy if exists "hr update employee" on employee;
create policy "hr update employee" on employee for update to authenticated using (true) with check (true);

drop policy if exists "hr delete employee" on employee;
create policy "hr delete employee" on employee for delete to authenticated using (true);

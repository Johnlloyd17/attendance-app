-- Holiday CRUD (HR settings)
-- Run after 20261222000002_schedule_employee_crud.sql

drop policy if exists "hr insert holiday" on holiday;
create policy "hr insert holiday" on holiday for insert to authenticated with check (true);

drop policy if exists "hr update holiday" on holiday;
create policy "hr update holiday" on holiday for update to authenticated using (true) with check (true);

drop policy if exists "hr delete holiday" on holiday;
create policy "hr delete holiday" on holiday for delete to authenticated using (true);

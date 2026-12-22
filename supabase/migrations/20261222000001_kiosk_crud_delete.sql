-- Phase 10+: kiosk CRUD (delete for HR)
-- Run after 009_field_work.sql.

create policy "hr delete kiosk" on kiosk for delete to authenticated using (true);

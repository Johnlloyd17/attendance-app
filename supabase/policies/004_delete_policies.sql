-- Phase 3+ delete policies (run only if you want the HR "Clear data" feature to delete Supabase rows)
-- This allows signed-in HR users to delete rows. Use carefully.

create policy "hr delete scan" on scan for delete to authenticated using (true);
create policy "hr delete device" on device for delete to authenticated using (true);
create policy "hr delete employee" on employee for delete to authenticated using (true);
create policy "hr delete holiday" on holiday for delete to authenticated using (true);
create policy "hr delete schedule" on schedule for delete to authenticated using (true);
create policy "hr delete kiosk" on kiosk for delete to authenticated using (true);
create policy "hr delete audit_log" on audit_log for delete to authenticated using (true);

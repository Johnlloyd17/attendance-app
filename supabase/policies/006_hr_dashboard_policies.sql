-- Phase 5 policies. Run after 005_hr_dashboard.sql.

create policy "hr review scan" on scan for update to authenticated using (true) with check (true);

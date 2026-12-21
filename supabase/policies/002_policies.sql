-- Phase 2 kiosk policies. Run after 002_kiosk_qr.sql.

alter table kiosk enable row level security;

create policy "hr read kiosk" on kiosk for select to authenticated using (true);
create policy "hr write kiosk" on kiosk for insert to authenticated with check (true);
create policy "hr update kiosk" on kiosk for update to authenticated using (true) with check (true);

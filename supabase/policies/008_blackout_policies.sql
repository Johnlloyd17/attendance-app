-- Phase 8 policies. Run after 007_blackout.sql.

alter table blackout enable row level security;
alter table manual_entry enable row level security;

create policy "hr read blackout" on blackout for select to authenticated using (true);
create policy "hr write blackout" on blackout for insert to authenticated with check (true);
create policy "hr delete blackout" on blackout for delete to authenticated using (true);

create policy "hr read manual_entry" on manual_entry for select to authenticated using (true);
create policy "hr write manual_entry" on manual_entry for insert to authenticated with check (true);

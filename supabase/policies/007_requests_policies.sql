-- Phase 6 policies. Run after 006_requests.sql.

alter table request enable row level security;
alter table time_edit enable row level security;

create policy "hr read request" on request for select to authenticated using (true);
create policy "hr update request" on request for update to authenticated using (true) with check (true);
create policy "employee file request" on request for insert to anon with check (true);
create policy "employee read request" on request for select to anon using (true);

create policy "hr read time_edit" on time_edit for select to authenticated using (true);
create policy "hr add time_edit" on time_edit for insert to authenticated with check (true);

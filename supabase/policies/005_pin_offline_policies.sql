-- Phase 4 policies (PIN attempts are written by the pin-scan Edge Function with service role).
-- HR can read the attempt table for flags.

alter table pin_attempt enable row level security;

create policy "hr read pin_attempt" on pin_attempt for select to authenticated using (true);

-- Phase 4: PIN and offline sync support
-- Run after Phase 3.

alter table scan add column if not exists client_ref text;
alter table scan add column if not exists clock_offset_ms bigint;
alter table scan add column if not exists synced_at timestamptz;

create unique index if not exists scan_client_ref_idx on scan(client_ref) where client_ref is not null;

-- PIN lock tracking (kiosk sends attempts; server keeps a small counter)
create table if not exists pin_attempt (
  kiosk_id text not null references kiosk(id),
  employee_id text not null,
  fails integer not null default 0,
  last_try timestamptz not null default now(),
  primary key (kiosk_id, employee_id)
);

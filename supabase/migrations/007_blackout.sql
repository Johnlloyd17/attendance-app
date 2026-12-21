-- Phase 8: blackout and manual entries
-- Run after Phase 7.

create table if not exists blackout (
  id bigint generated always as identity primary key,
  from_day date not null,
  to_day date not null,
  reason text not null,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists manual_entry (
  id bigint generated always as identity primary key,
  employee_id text not null references employee(id),
  day date not null,
  time_in time not null,
  time_out time not null,
  reason text not null,
  entered_by text,
  created_at timestamptz not null default now(),
  unique (employee_id, day)
);

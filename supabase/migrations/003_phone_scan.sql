-- Phase 3: devices and scans
-- Run after Phase 2.

create table if not exists device (
  id uuid primary key default gen_random_uuid(),
  employee_id text not null references employee(id),
  label text not null,
  token text not null unique,
  status text not null default 'pending' check (status in ('pending','approved','revoked')),
  approved_by text,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists scan (
  id bigint generated always as identity primary key,
  employee_id text not null references employee(id),
  device_id uuid references device(id),
  kiosk_id text references kiosk(id),
  via text not null check (via in ('qr','pin')),
  scanned_at timestamptz not null default now(),
  received_at timestamptz not null default now(),
  lat double precision,
  lng double precision,
  distance_m double precision,
  result text not null,
  selfie_path text,
  pose text,
  token_hash text,
  flags jsonb not null default '[]'::jsonb
);

create index if not exists scan_employee_time_idx on scan(employee_id, scanned_at desc);
create index if not exists scan_token_hash_idx on scan(token_hash);

-- Login by Employee ID + PIN (returns employee row when PIN matches)
create or replace function login_employee(p_id text, p_pin text)
returns table(id text, name text, department text, schedule_id text, active boolean)
language sql security definer as $$
  select e.id, e.name, e.department, e.schedule_id, e.active
  from employee e
  where e.id = p_id
    and e.active = true
    and e.pin_hash = encode(digest(p_pin, 'sha256'), 'hex');
$$;

grant execute on function login_employee(text, text) to anon;

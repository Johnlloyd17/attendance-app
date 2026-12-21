-- Phase 2: Kiosk registration
-- Run after Phase 1 migrations.

create table if not exists kiosk (
  id text primary key,
  name text not null,
  latitude double precision not null,
  longitude double precision not null,
  radius_m integer not null default 100,
  secret text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

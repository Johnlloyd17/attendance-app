-- Phase 1: Foundations (employees, schedules, holidays, audit_log)
-- Run this in Supabase SQL editor.

create extension if not exists pgcrypto;

create table if not exists schedule (
  id text primary key,
  name text not null,
  start_time time not null,
  end_time time not null,
  break_minutes integer not null default 60,
  grace_min integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists employee (
  id text primary key,
  name text not null,
  department text not null,
  schedule_id text references schedule(id),
  pin_hash text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists holiday (
  day date primary key,
  name text not null,
  type text not null check (type in ('Regular', 'Special'))
);

create table if not exists audit_log (
  id bigint generated always as identity primary key,
  actor text,
  action text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

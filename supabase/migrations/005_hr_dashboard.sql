-- Phase 5: HR dashboard flag review
-- Run after Phase 4.

alter table scan add column if not exists reviewed_at timestamptz;
alter table scan add column if not exists reviewed_by text;

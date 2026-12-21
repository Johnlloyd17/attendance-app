-- Phase 10: field work
-- Run after Phase 9.

alter table request drop constraint if exists request_type_check;
alter table request add constraint request_type_check
  check (type in ('leave','ot','correction','phone','field'));

-- Phase 6: requests and time edits
-- Run after Phase 5.

create table if not exists request (
  id bigint generated always as identity primary key,
  employee_id text not null references employee(id),
  type text not null check (type in ('leave','ot','correction','phone')),
  date_from date not null,
  date_to date,
  detail text,
  hours numeric,
  new_in time,
  new_out time,
  status text not null default 'Pending' check (status in ('Pending','Approved','Rejected')),
  decided_by text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

-- Rows in time_edit are never deleted.
create table if not exists time_edit (
  id bigint generated always as identity primary key,
  employee_id text not null references employee(id),
  request_id bigint references request(id),
  day date not null,
  old_in time,
  old_out time,
  new_in time,
  new_out time,
  reason text,
  requested_by text,
  approved_by text,
  created_at timestamptz not null default now()
);

-- time_edit is append-only: block update and delete.
create or replace function block_time_edit_change() returns trigger language plpgsql as $$
begin
  raise exception 'time_edit rows are never changed or deleted';
end $$;

drop trigger if exists time_edit_no_update on time_edit;
create trigger time_edit_no_update before update or delete on time_edit
for each row execute function block_time_edit_change();

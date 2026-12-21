-- Sample data for testing only (Phase 1). Run after migrations.

insert into schedule (id, name, start_time, end_time, break_minutes, grace_min) values
  ('SCH-1', 'Regular 8-5', '08:00', '17:00', 60, 0),
  ('SCH-2', 'Early 7-4', '07:00', '16:00', 60, 0)
on conflict (id) do nothing;

insert into holiday (day, name, type) values
  ('2026-11-30', 'Bonifacio Day', 'Regular'),
  ('2026-12-08', 'Immaculate Conception', 'Special'),
  ('2026-12-25', 'Christmas Day', 'Regular')
on conflict (day) do nothing;

insert into employee (id, name, department, schedule_id, active) values
  ('E001', 'Maria Santos', 'Accounting', 'SCH-1', true),
  ('E002', 'Juan Dela Cruz', 'Operations', 'SCH-1', true),
  ('E003', 'Ana Reyes', 'HR', 'SCH-1', true)
on conflict (id) do nothing;

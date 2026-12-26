-- Development-only starting point for the school settings row.
-- Replace every value with the school's own before using this in production.
insert into public.app_setting (
  school_name,
  academic_year,
  timezone,
  student_id_prefix,
  student_id_digits,
  default_short_hours,
  overdue_grace_minutes,
  session_timeout_minutes,
  scanner_terminator,
  scanner_min_length,
  scanner_sound
) values (
  'Your school name',
  '2026',
  'Africa/Johannesburg',
  'SG',
  5,
  2,
  0,
  30,
  'enter',
  4,
  true
);

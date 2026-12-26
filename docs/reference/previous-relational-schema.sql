-- SchoolGate — relational schema for an independent PostgreSQL deployment.
-- Generated from the live Base44 entity definitions in `database/entities/*.jsonc`.
-- Target: PostgreSQL 14+ (also runs on Supabase).
--
-- Base44 itself stores these collections with row-level security. This file is the
-- equivalent relational shape: same tables, same columns, same value domains.
-- Access rules are described in `database/policies/README.md`.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- shared trigger: keep updated_date current
-- ---------------------------------------------------------------------------
create or replace function set_updated_date() returns trigger as $$
begin
  new.updated_date = now();
  return new;
end;
$$ language plpgsql;

-- ---------------------------------------------------------------------------
-- users (mirrors the platform user table plus the SchoolGate role columns)
-- ---------------------------------------------------------------------------
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  full_name text,
  role text not null default 'user' check (role in ('admin', 'user')),
  staff_role text check (staff_role in ('administrator', 'leader', 'gate_operator', 'student')),
  student_id uuid,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid
);

-- ---------------------------------------------------------------------------
-- students
-- ---------------------------------------------------------------------------
create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  student_number text not null unique,
  full_name text not null,
  photo_url text,
  gender text check (gender in ('male', 'female', 'other')),
  class_name text,
  department text,
  academic_year text,
  boarding_status text check (boarding_status in ('boarder', 'day')),
  status text not null default 'active'
    check (status in ('active', 'suspended', 'archived', 'graduated', 'transferred')),
  guardian_name text,
  guardian_phone text,
  emergency_contact text,
  enrollment_date date,
  notes text,
  user_id uuid references users (id) on delete set null,
  is_sample boolean not null default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid
);

-- ---------------------------------------------------------------------------
-- rfid_cards
-- ---------------------------------------------------------------------------
create table if not exists rfid_cards (
  id uuid primary key default gen_random_uuid(),
  uid text not null unique,
  raw_uid text,
  student_id uuid references students (id) on delete set null,
  student_name text,
  student_number text,
  status text not null default 'active'
    check (status in ('active', 'lost', 'disabled', 'revoked', 'replaced', 'unassigned')),
  assigned_at timestamptz,
  assigned_by uuid references users (id) on delete set null,
  assigned_by_name text,
  last_scanned_at timestamptz,
  replaced_by_uid text,
  replaces_uid text,
  status_reason text,
  notes text,
  is_sample boolean not null default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid
);

-- ---------------------------------------------------------------------------
-- student_permissions
-- ---------------------------------------------------------------------------
create table if not exists student_permissions (
  id uuid primary key default gen_random_uuid(),
  permission_code text,
  student_id uuid not null references students (id) on delete cascade,
  student_user_id uuid references users (id) on delete set null,
  student_name text,
  student_number text,
  class_name text,
  photo_url text,
  permission_type text not null
    check (permission_type in ('short', 'going_home', 'long_term', 'emergency', 'special')),
  custom_type text,
  reason text,
  destination text,
  departure_at timestamptz not null,
  expected_return_at timestamptz not null,
  notes text,
  status text not null default 'approved'
    check (status in ('approved', 'revoked', 'expired', 'completed', 'cancelled')),
  approved_by uuid references users (id) on delete set null,
  approved_by_name text,
  approved_at timestamptz,
  revoked_by uuid references users (id) on delete set null,
  revoked_by_name text,
  revoked_at timestamptz,
  revocation_reason text,
  is_sample boolean not null default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid
);

-- ---------------------------------------------------------------------------
-- movement_records
-- ---------------------------------------------------------------------------
create table if not exists movement_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students (id) on delete cascade,
  student_user_id uuid references users (id) on delete set null,
  student_name text,
  student_number text,
  class_name text,
  photo_url text,
  permission_id uuid references student_permissions (id) on delete set null,
  permission_code text,
  permission_type text,
  destination text,
  departure_at timestamptz not null,
  expected_return_at timestamptz,
  returned_at timestamptz,
  open boolean not null default true,
  overdue boolean not null default false,
  overdue_minutes numeric,
  departure_checkpoint_id uuid,
  departure_checkpoint_name text,
  return_checkpoint_id uuid,
  return_checkpoint_name text,
  departure_operator_id uuid references users (id) on delete set null,
  departure_operator_name text,
  return_operator_id uuid references users (id) on delete set null,
  return_operator_name text,
  is_sample boolean not null default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid
);

-- ---------------------------------------------------------------------------
-- checkpoints
-- ---------------------------------------------------------------------------
create table if not exists checkpoints (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text,
  type text not null default 'combined' check (type in ('entry', 'exit', 'combined')),
  status text not null default 'active' check (status in ('active', 'inactive')),
  assigned_operators text[] not null default '{}',
  device_info text,
  notes text,
  is_sample boolean not null default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid
);

-- ---------------------------------------------------------------------------
-- scan_events (append-only gate log)
-- ---------------------------------------------------------------------------
create table if not exists scan_events (
  id uuid primary key default gen_random_uuid(),
  uid text,
  student_id uuid references students (id) on delete set null,
  student_name text,
  student_number text,
  class_name text,
  checkpoint_id text,
  checkpoint_name text,
  operator_id uuid,
  operator_name text,
  event_type text check (event_type in ('exit', 'entry', 'unknown', 'discrepancy')),
  outcome text not null,
  verification_result text check (verification_result in ('authorized', 'denied', 'info')),
  failure_reason text,
  permission_id uuid references student_permissions (id) on delete set null,
  movement_id uuid references movement_records (id) on delete set null,
  confirmed boolean not null default false,
  note text,
  is_sample boolean not null default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid
);

-- ---------------------------------------------------------------------------
-- security_alerts
-- ---------------------------------------------------------------------------
create table if not exists security_alerts (
  id uuid primary key default gen_random_uuid(),
  alert_type text not null,
  title text not null,
  description text,
  severity text not null default 'medium'
    check (severity in ('critical', 'high', 'medium', 'low')),
  category text not null default 'confirmed_attempt'
    check (category in ('confirmed_attempt', 'suspected_movement', 'discrepancy', 'manual_review')),
  student_id uuid references students (id) on delete set null,
  student_name text,
  student_number text,
  checkpoint_id uuid references checkpoints (id) on delete set null,
  checkpoint_name text,
  operator_id uuid references users (id) on delete set null,
  operator_name text,
  permission_id uuid references student_permissions (id) on delete set null,
  movement_id uuid references movement_records (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  acknowledged_by uuid,
  acknowledged_by_name text,
  acknowledged_at timestamptz,
  resolution_note text,
  email_status text,
  is_sample boolean not null default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid
);

-- ---------------------------------------------------------------------------
-- audit_logs (append-only)
-- ---------------------------------------------------------------------------
create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references users (id) on delete set null,
  actor_name text,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id text,
  entity_label text,
  previous_values jsonb not null default '{}',
  new_values jsonb not null default '{}',
  reason text,
  is_sample boolean not null default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid
);

-- ---------------------------------------------------------------------------
-- notification_settings
-- ---------------------------------------------------------------------------
create table if not exists notification_settings (
  id uuid primary key default gen_random_uuid(),
  event_type text not null unique,
  label text,
  in_app_enabled boolean not null default true,
  email_enabled boolean not null default true,
  severity text not null default 'medium'
    check (severity in ('critical', 'high', 'medium', 'low')),
  recipients text[] not null default '{}',
  is_sample boolean not null default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid
);

-- ---------------------------------------------------------------------------
-- notifications
-- ---------------------------------------------------------------------------
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references users (id) on delete cascade,
  recipient_email text,
  notification_type text,
  title text not null,
  message text,
  link text,
  related_entity_id text,
  read_at timestamptz,
  is_sample boolean not null default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid
);

-- ---------------------------------------------------------------------------
-- export_artifacts (private pointers to the generated export bundles)
-- ---------------------------------------------------------------------------
create table if not exists export_artifacts (
  id uuid primary key default gen_random_uuid(),
  label text,
  bundle_uri text not null,
  manifest_uri text not null,
  bundle_size numeric,
  bundle_sha256 text,
  file_count integer,
  total_bytes numeric,
  project_name text,
  project_version text,
  generated_at timestamptz,
  notes text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid
);

-- ---------------------------------------------------------------------------
-- app_settings (single row in practice)
-- ---------------------------------------------------------------------------
create table if not exists app_settings (
  id uuid primary key default gen_random_uuid(),
  school_name text,
  logo_url text,
  academic_year text,
  timezone text not null default 'UTC',
  student_id_prefix text,
  student_id_digits integer not null default 5,
  alert_emails text[] not null default '{}',
  permission_types jsonb not null default '[]',
  default_short_hours numeric not null default 2,
  overdue_grace_minutes integer not null default 0,
  session_timeout_minutes integer not null default 30,
  scanner_terminator text not null default 'enter' check (scanner_terminator in ('enter', 'tab', 'none')),
  scanner_min_length integer not null default 4,
  scanner_sound boolean not null default true,
  is_sample boolean not null default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid
);

-- ---------------------------------------------------------------------------
-- indexes
-- ---------------------------------------------------------------------------
create index if not exists idx_students_number on students (student_number);
create index if not exists idx_students_class on students (class_name);
create index if not exists idx_students_status on students (status);
create index if not exists idx_rfid_cards_uid on rfid_cards (uid);
create index if not exists idx_rfid_cards_student on rfid_cards (student_id);
create index if not exists idx_permissions_student on student_permissions (student_id);
create index if not exists idx_permissions_status on student_permissions (status);
create index if not exists idx_movements_student on movement_records (student_id);
create index if not exists idx_movements_open on movement_records (open) where open = true;
create index if not exists idx_movements_permission on movement_records (permission_id);
create index if not exists idx_scan_events_created on scan_events (created_date desc);
create index if not exists idx_scan_events_student on scan_events (student_id);
create index if not exists idx_alerts_status on security_alerts (status);
create index if not exists idx_alerts_student on security_alerts (student_id);
create index if not exists idx_notifications_recipient on notifications (recipient_id, read_at);
create index if not exists idx_audit_created on audit_logs (created_date desc);

-- ---------------------------------------------------------------------------
-- updated_date triggers
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'users', 'students', 'rfid_cards', 'student_permissions', 'movement_records',
    'checkpoints', 'scan_events', 'security_alerts', 'audit_logs', 'notifications',
    'notification_settings', 'app_settings', 'export_artifacts'
  ]
  loop
    execute format('drop trigger if exists trg_%1$s_updated on %1$s', t);
    execute format(
      'create trigger trg_%1$s_updated before update on %1$s
         for each row execute function set_updated_date()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- append-only guard for the audit log (the app never edits or deletes entries)
-- ---------------------------------------------------------------------------
create or replace function audit_logs_append_only() returns trigger as $$
begin
  raise exception 'audit_logs is append-only';
end;
$$ language plpgsql;

drop trigger if exists trg_audit_logs_append_only on audit_logs;
create trigger trg_audit_logs_append_only
  before update or delete on audit_logs
  for each row execute function audit_logs_append_only();
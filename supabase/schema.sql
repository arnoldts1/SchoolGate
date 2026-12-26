-- SchoolGate — Supabase / PostgreSQL schema
-- Generated from the entity definitions in supabase/entities/. Do not edit by hand: regenerate.

create extension if not exists "pgcrypto";

-- Role helpers. They read the profile row of the signed-in user, so every policy below is
-- evaluated by the database, never by the browser.
create or replace function public.current_staff_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select p.staff_role from public.user_profile p where p.id = auth.uid()), 'none');
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_profile p
    where p.id = auth.uid() and (p.role = 'admin' or p.staff_role = 'administrator')
  );
$$;

create or replace function public.touch_updated_date()
returns trigger
language plpgsql
as $$
begin
  new.updated_date = now();
  return new;
end;
$$;

-- A profile row is created for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profile (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''), 'user')
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Role, staff role and student link may only be changed by an administrator.
create or replace function public.guard_user_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
      or new.staff_role is distinct from old.staff_role
      or new.student_id is distinct from old.student_id then
      raise exception 'Only an administrator can change roles or link student accounts';
    end if;
  end if;
  return new;
end;
$$;

-- The audit log is append-only: no screen may edit or delete an entry.
create or replace function public.audit_log_immutable()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_log is append-only';
end;
$$;

create table if not exists public.user_profile (
  id uuid primary key references auth.users(id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  email text,
  full_name text,
  role text not null default 'user' check (role in ('admin', 'user')),
  staff_role text check (staff_role in ('administrator', 'leader', 'gate_operator', 'student')),
  student_id text,
  phone text,
  is_active boolean not null default true
);

comment on table public.user_profile is 'Application profile for every auth user. Replaces the platform User entity.';

create table if not exists public.app_setting (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid references auth.users(id) on delete set null,
  school_name text,
  logo_url text,
  academic_year text,
  timezone text default 'UTC',
  student_id_prefix text,
  student_id_digits numeric default 5,
  alert_emails jsonb,
  permission_types jsonb,
  default_short_hours numeric default 2,
  overdue_grace_minutes numeric default 0,
  session_timeout_minutes numeric default 30,
  scanner_terminator text default 'enter',
  scanner_min_length numeric default 4,
  scanner_sound boolean default true,
  is_sample boolean default false,
  constraint app_setting_scanner_terminator_check check (scanner_terminator in ('enter', 'tab', 'none'))
);

comment on table public.app_setting is 'Replaces the platform AppSetting entity.';

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid references auth.users(id) on delete set null,
  actor_id text,
  actor_name text,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id text,
  entity_label text,
  previous_values jsonb,
  new_values jsonb,
  reason text,
  is_sample boolean default false
);

comment on table public.audit_log is 'Replaces the platform AuditLog entity.';

create table if not exists public.checkpoint (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid references auth.users(id) on delete set null,
  name text not null,
  location text,
  type text default 'combined',
  status text default 'active',
  assigned_operators jsonb,
  device_info text,
  notes text,
  is_sample boolean default false,
  constraint checkpoint_type_check check (type in ('entry', 'exit', 'combined')),
  constraint checkpoint_status_check check (status in ('active', 'inactive'))
);

comment on table public.checkpoint is 'Replaces the platform Checkpoint entity.';

create table if not exists public.export_artifact (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid references auth.users(id) on delete set null,
  label text,
  bundle_uri text not null,
  manifest_uri text not null,
  bundle_size numeric,
  bundle_sha256 text,
  file_count numeric,
  total_bytes numeric,
  project_name text,
  project_version text,
  generated_at timestamptz,
  notes text
);

comment on table public.export_artifact is 'Replaces the platform ExportArtifact entity.';

create table if not exists public.movement_record (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid references auth.users(id) on delete set null,
  student_id text not null,
  student_user_id text,
  student_name text,
  student_number text,
  class_name text,
  photo_url text,
  permission_id text,
  permission_code text,
  permission_type text,
  destination text,
  departure_at timestamptz not null,
  expected_return_at timestamptz,
  returned_at timestamptz,
  open boolean default true,
  overdue boolean default false,
  overdue_minutes numeric,
  departure_checkpoint_id text,
  departure_checkpoint_name text,
  return_checkpoint_id text,
  return_checkpoint_name text,
  departure_operator_id text,
  departure_operator_name text,
  return_operator_id text,
  return_operator_name text,
  is_sample boolean default false
);

comment on table public.movement_record is 'Replaces the platform MovementRecord entity.';

create table if not exists public.notification (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid references auth.users(id) on delete set null,
  recipient_id text not null,
  recipient_email text,
  notification_type text,
  title text not null,
  message text,
  link text,
  related_entity_id text,
  read_at timestamptz,
  is_sample boolean default false
);

comment on table public.notification is 'Replaces the platform Notification entity.';

create table if not exists public.notification_setting (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  label text,
  in_app_enabled boolean default true,
  email_enabled boolean default true,
  severity text default 'medium',
  recipients jsonb,
  is_sample boolean default false,
  constraint notification_setting_severity_check check (severity in ('critical', 'high', 'medium', 'low'))
);

comment on table public.notification_setting is 'Replaces the platform NotificationSetting entity.';

create table if not exists public.rfid_card (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid references auth.users(id) on delete set null,
  uid text not null,
  raw_uid text,
  student_id text,
  student_name text,
  student_number text,
  status text default 'active',
  assigned_at timestamptz,
  assigned_by text,
  assigned_by_name text,
  last_scanned_at timestamptz,
  replaced_by_uid text,
  replaces_uid text,
  status_reason text,
  notes text,
  is_sample boolean default false,
  constraint rfid_card_status_check check (status in ('active', 'lost', 'disabled', 'revoked', 'replaced', 'unassigned')),
  constraint rfid_card_uid_key unique (uid)
);

comment on table public.rfid_card is 'Replaces the platform RfidCard entity.';

create table if not exists public.scan_event (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid references auth.users(id) on delete set null,
  uid text,
  student_id text,
  student_name text,
  student_number text,
  class_name text,
  checkpoint_id text,
  checkpoint_name text,
  operator_id text,
  operator_name text,
  event_type text,
  outcome text not null,
  verification_result text,
  failure_reason text,
  permission_id text,
  movement_id text,
  confirmed boolean default false,
  note text,
  is_sample boolean default false,
  constraint scan_event_event_type_check check (event_type in ('exit', 'entry', 'unknown', 'discrepancy')),
  constraint scan_event_verification_result_check check (verification_result in ('authorized', 'denied', 'info'))
);

comment on table public.scan_event is 'Replaces the platform ScanEvent entity.';

create table if not exists public.security_alert (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid references auth.users(id) on delete set null,
  alert_type text not null,
  title text not null,
  description text,
  severity text default 'medium',
  category text default 'confirmed_attempt',
  student_id text,
  student_name text,
  student_number text,
  checkpoint_id text,
  checkpoint_name text,
  operator_id text,
  operator_name text,
  permission_id text,
  movement_id text,
  status text default 'open',
  acknowledged_by text,
  acknowledged_by_name text,
  acknowledged_at timestamptz,
  resolution_note text,
  email_status text,
  is_sample boolean default false,
  constraint security_alert_severity_check check (severity in ('critical', 'high', 'medium', 'low')),
  constraint security_alert_category_check check (category in ('confirmed_attempt', 'suspected_movement', 'discrepancy', 'manual_review')),
  constraint security_alert_status_check check (status in ('open', 'acknowledged', 'resolved'))
);

comment on table public.security_alert is 'Replaces the platform SecurityAlert entity.';

create table if not exists public.student (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid references auth.users(id) on delete set null,
  student_number text not null,
  full_name text not null,
  photo_url text,
  gender text,
  class_name text,
  department text,
  academic_year text,
  boarding_status text,
  status text default 'active',
  guardian_name text,
  guardian_phone text,
  emergency_contact text,
  enrollment_date date,
  notes text,
  user_id text,
  is_sample boolean default false,
  constraint student_gender_check check (gender in ('male', 'female', 'other')),
  constraint student_boarding_status_check check (boarding_status in ('boarder', 'day')),
  constraint student_status_check check (status in ('active', 'suspended', 'archived', 'graduated', 'transferred')),
  constraint student_student_number_key unique (student_number)
);

comment on table public.student is 'Replaces the platform Student entity.';

create table if not exists public.student_permission (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id uuid references auth.users(id) on delete set null,
  permission_code text,
  student_id text not null,
  student_user_id text,
  student_name text,
  student_number text,
  class_name text,
  photo_url text,
  permission_type text not null,
  custom_type text,
  reason text,
  destination text,
  departure_at timestamptz not null,
  expected_return_at timestamptz not null,
  notes text,
  status text default 'approved',
  approved_by text,
  approved_by_name text,
  approved_at timestamptz,
  revoked_by text,
  revoked_by_name text,
  revoked_at timestamptz,
  revocation_reason text,
  is_sample boolean default false,
  constraint student_permission_permission_type_check check (permission_type in ('short', 'going_home', 'long_term', 'emergency', 'special')),
  constraint student_permission_status_check check (status in ('approved', 'revoked', 'expired', 'completed', 'cancelled'))
);

comment on table public.student_permission is 'Replaces the platform StudentPermission entity.';

-- Indexes on relationship columns

create index if not exists audit_log_actor_id_idx on public.audit_log (actor_id);
create index if not exists audit_log_entity_id_idx on public.audit_log (entity_id);
create index if not exists movement_record_student_id_idx on public.movement_record (student_id);
create index if not exists movement_record_student_user_id_idx on public.movement_record (student_user_id);
create index if not exists movement_record_permission_id_idx on public.movement_record (permission_id);
create index if not exists movement_record_departure_checkpoint_id_idx on public.movement_record (departure_checkpoint_id);
create index if not exists movement_record_return_checkpoint_id_idx on public.movement_record (return_checkpoint_id);
create index if not exists movement_record_departure_operator_id_idx on public.movement_record (departure_operator_id);
create index if not exists movement_record_return_operator_id_idx on public.movement_record (return_operator_id);
create index if not exists notification_recipient_id_idx on public.notification (recipient_id);
create index if not exists notification_related_entity_id_idx on public.notification (related_entity_id);
create index if not exists rfid_card_student_id_idx on public.rfid_card (student_id);
create index if not exists scan_event_student_id_idx on public.scan_event (student_id);
create index if not exists scan_event_checkpoint_id_idx on public.scan_event (checkpoint_id);
create index if not exists scan_event_operator_id_idx on public.scan_event (operator_id);
create index if not exists scan_event_permission_id_idx on public.scan_event (permission_id);
create index if not exists scan_event_movement_id_idx on public.scan_event (movement_id);
create index if not exists security_alert_student_id_idx on public.security_alert (student_id);
create index if not exists security_alert_checkpoint_id_idx on public.security_alert (checkpoint_id);
create index if not exists security_alert_operator_id_idx on public.security_alert (operator_id);
create index if not exists security_alert_permission_id_idx on public.security_alert (permission_id);
create index if not exists security_alert_movement_id_idx on public.security_alert (movement_id);
create index if not exists student_user_id_idx on public.student (user_id);
create index if not exists student_permission_student_id_idx on public.student_permission (student_id);
create index if not exists student_permission_student_user_id_idx on public.student_permission (student_user_id);

-- updated_date maintenance

do $$
declare
  target record;
begin
  for target in
    select tablename from pg_tables where schemaname = 'public' and tablename <> 'audit_log'
  loop
    execute format('drop trigger if exists %I_touch_updated on public.%I', target.tablename, target.tablename);
    execute format('create trigger %I_touch_updated before update on public.%I for each row execute function public.touch_updated_date()', target.tablename, target.tablename);
  end loop;
end;
$$;

-- Profile provisioning and role guard

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists user_profile_role_guard on public.user_profile;
create trigger user_profile_role_guard
  before update on public.user_profile
  for each row execute function public.guard_user_profile_role();

-- Audit log stays append-only at the database level

drop trigger if exists audit_log_no_update on public.audit_log;
create trigger audit_log_no_update
  before update or delete on public.audit_log
  for each row execute function public.audit_log_immutable();

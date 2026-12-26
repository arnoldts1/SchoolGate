-- 002_access_rules.sql
--
-- Row-level security for a PostgreSQL target.
--
-- Base44 enforces these rules itself, using the `rls` block inside each entity file in
-- `database/entities/`. This migration is the translated starting point for a PostgreSQL or
-- Supabase deployment: it enables RLS and creates the read/write policies that match the platform
-- rules for the tables holding personal data.
--
-- REVIEW BEFORE RUNNING. `auth.uid()` is the Supabase helper; on plain PostgreSQL replace it with
-- your session variable, e.g. (current_setting('app.user_id', true))::uuid.
--
-- The role check below is the one the application uses:
--   administrator  -> users.role = 'admin'  or users.staff_role = 'administrator'
--   leader         -> users.staff_role = 'leader'
--   gate_operator  -> users.staff_role = 'gate_operator'
--   student        -> the row's own user column equals the caller

create or replace function current_staff_role() returns text as $$
  select case
    when u.role = 'admin' then 'administrator'
    else u.staff_role
  end
  from users u
  where u.id = auth.uid();
$$ language sql stable;

create or replace function is_staff() returns boolean as $$
  select coalesce(current_staff_role() in ('administrator', 'leader', 'gate_operator'), false);
$$ language sql stable;

create or replace function is_admin_or_leader() returns boolean as $$
  select coalesce(current_staff_role() in ('administrator', 'leader'), false);
$$ language sql stable;

-- ---------------------------------------------------------------------------
-- students: staff read, student reads their own row, admin/leader write
-- ---------------------------------------------------------------------------
alter table students enable row level security;

create policy students_read on students for select
  using (is_staff() or user_id = auth.uid());
create policy students_insert on students for insert
  with check (is_admin_or_leader());
create policy students_update on students for update
  using (is_admin_or_leader());
create policy students_delete on students for delete
  using (current_staff_role() = 'administrator');

-- ---------------------------------------------------------------------------
-- rfid_cards
-- ---------------------------------------------------------------------------
alter table rfid_cards enable row level security;

create policy cards_read on rfid_cards for select using (is_staff());
create policy cards_insert on rfid_cards for insert with check (is_admin_or_leader());
create policy cards_update on rfid_cards for update using (is_admin_or_leader());
create policy cards_delete on rfid_cards for delete using (current_staff_role() = 'administrator');

-- ---------------------------------------------------------------------------
-- student_permissions
-- ---------------------------------------------------------------------------
alter table student_permissions enable row level security;

create policy permissions_read on student_permissions for select
  using (is_staff() or student_user_id = auth.uid());
create policy permissions_insert on student_permissions for insert
  with check (is_admin_or_leader());
create policy permissions_update on student_permissions for update
  using (is_admin_or_leader());
create policy permissions_delete on student_permissions for delete
  using (current_staff_role() = 'administrator');

-- ---------------------------------------------------------------------------
-- movement_records
-- ---------------------------------------------------------------------------
alter table movement_records enable row level security;

create policy movements_read on movement_records for select
  using (is_staff() or student_user_id = auth.uid());
create policy movements_write on movement_records for insert with check (is_staff());
create policy movements_update on movement_records for update using (is_staff());
create policy movements_delete on movement_records for delete
  using (current_staff_role() = 'administrator');

-- ---------------------------------------------------------------------------
-- scan_events and security_alerts: staff only
-- ---------------------------------------------------------------------------
alter table scan_events enable row level security;
create policy scans_read on scan_events for select using (is_staff());
create policy scans_write on scan_events for insert with check (is_staff());
create policy scans_update on scan_events for update using (is_staff());
create policy scans_delete on scan_events for delete
  using (current_staff_role() = 'administrator');

alter table security_alerts enable row level security;
create policy alerts_read on security_alerts for select using (is_staff());
create policy alerts_write on security_alerts for insert with check (is_staff());
create policy alerts_update on security_alerts for update using (is_staff());
create policy alerts_delete on security_alerts for delete
  using (current_staff_role() = 'administrator');

-- ---------------------------------------------------------------------------
-- notifications: recipient reads and marks read, staff create
-- ---------------------------------------------------------------------------
alter table notifications enable row level security;
create policy notifications_read on notifications for select
  using (is_staff() or recipient_id = auth.uid());
create policy notifications_insert on notifications for insert with check (is_staff());
create policy notifications_update on notifications for update
  using (is_staff() or recipient_id = auth.uid());
create policy notifications_delete on notifications for delete
  using (current_staff_role() = 'administrator');

-- ---------------------------------------------------------------------------
-- audit_logs: administrator reads, staff append, nobody edits or deletes
-- (the trigger in 001 already rejects update/delete)
-- ---------------------------------------------------------------------------
alter table audit_logs enable row level security;
create policy audit_read on audit_logs for select using (current_staff_role() = 'administrator');
create policy audit_insert on audit_logs for insert with check (is_staff());

-- ---------------------------------------------------------------------------
-- configuration tables: readable by signed-in users, written by administrators
-- ---------------------------------------------------------------------------
alter table app_settings enable row level security;
create policy settings_read on app_settings for select using (auth.uid() is not null);
create policy settings_write on app_settings for all using (current_staff_role() = 'administrator');

alter table checkpoints enable row level security;
create policy checkpoints_read on checkpoints for select using (auth.uid() is not null);
create policy checkpoints_write on checkpoints for all using (current_staff_role() = 'administrator');

alter table notification_settings enable row level security;
create policy notif_settings_read on notification_settings for select using (auth.uid() is not null);
create policy notif_settings_write on notification_settings for all
  using (current_staff_role() = 'administrator');

-- ---------------------------------------------------------------------------
-- users: a person reads their own row, administrators manage all rows
-- ---------------------------------------------------------------------------
alter table users enable row level security;
create policy users_self_read on users for select
  using (id = auth.uid() or current_staff_role() = 'administrator');
create policy users_admin_write on users for update
  using (current_staff_role() = 'administrator');
-- SchoolGate — Supabase row-level security
-- Derived from the rls blocks of the entity definitions. Re-run after every schema change.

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

-- AppSetting
alter table public.app_setting enable row level security;

drop policy if exists app_setting_read on public.app_setting;
create policy app_setting_read on public.app_setting for select to authenticated using (true);
drop policy if exists app_setting_insert on public.app_setting;
create policy app_setting_insert on public.app_setting for insert to authenticated with check (public.is_admin());
drop policy if exists app_setting_update on public.app_setting;
create policy app_setting_update on public.app_setting for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists app_setting_delete on public.app_setting;
create policy app_setting_delete on public.app_setting for delete to authenticated using (public.is_admin());

-- AuditLog
alter table public.audit_log enable row level security;

drop policy if exists audit_log_read on public.audit_log;
create policy audit_log_read on public.audit_log for select to authenticated using (public.is_admin());
drop policy if exists audit_log_insert on public.audit_log;
create policy audit_log_insert on public.audit_log for insert to authenticated with check ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator'));
drop policy if exists audit_log_update on public.audit_log;
create policy audit_log_update on public.audit_log for update to authenticated using (public.is_admin()) with check (public.is_admin());
-- delete: denied by the entity definition (no policy granted)

-- Checkpoint
alter table public.checkpoint enable row level security;

drop policy if exists checkpoint_read on public.checkpoint;
create policy checkpoint_read on public.checkpoint for select to authenticated using (true);
drop policy if exists checkpoint_insert on public.checkpoint;
create policy checkpoint_insert on public.checkpoint for insert to authenticated with check (public.is_admin());
drop policy if exists checkpoint_update on public.checkpoint;
create policy checkpoint_update on public.checkpoint for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists checkpoint_delete on public.checkpoint;
create policy checkpoint_delete on public.checkpoint for delete to authenticated using (public.is_admin());

-- ExportArtifact
alter table public.export_artifact enable row level security;

drop policy if exists export_artifact_read on public.export_artifact;
create policy export_artifact_read on public.export_artifact for select to authenticated using (public.is_admin());
drop policy if exists export_artifact_insert on public.export_artifact;
create policy export_artifact_insert on public.export_artifact for insert to authenticated with check (public.is_admin());
drop policy if exists export_artifact_update on public.export_artifact;
create policy export_artifact_update on public.export_artifact for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists export_artifact_delete on public.export_artifact;
create policy export_artifact_delete on public.export_artifact for delete to authenticated using (public.is_admin());

-- MovementRecord
alter table public.movement_record enable row level security;

drop policy if exists movement_record_read on public.movement_record;
create policy movement_record_read on public.movement_record for select to authenticated using ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator' or student_user_id = auth.uid()::text));
drop policy if exists movement_record_insert on public.movement_record;
create policy movement_record_insert on public.movement_record for insert to authenticated with check ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator'));
drop policy if exists movement_record_update on public.movement_record;
create policy movement_record_update on public.movement_record for update to authenticated using ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator')) with check ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator'));
drop policy if exists movement_record_delete on public.movement_record;
create policy movement_record_delete on public.movement_record for delete to authenticated using (public.is_admin());

-- Notification
alter table public.notification enable row level security;

drop policy if exists notification_read on public.notification;
create policy notification_read on public.notification for select to authenticated using ((public.is_admin() or recipient_id = auth.uid()::text));
drop policy if exists notification_insert on public.notification;
create policy notification_insert on public.notification for insert to authenticated with check ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator'));
drop policy if exists notification_update on public.notification;
create policy notification_update on public.notification for update to authenticated using ((public.is_admin() or recipient_id = auth.uid()::text)) with check ((public.is_admin() or recipient_id = auth.uid()::text));
drop policy if exists notification_delete on public.notification;
create policy notification_delete on public.notification for delete to authenticated using (public.is_admin());

-- NotificationSetting
alter table public.notification_setting enable row level security;

drop policy if exists notification_setting_read on public.notification_setting;
create policy notification_setting_read on public.notification_setting for select to authenticated using (true);
drop policy if exists notification_setting_insert on public.notification_setting;
create policy notification_setting_insert on public.notification_setting for insert to authenticated with check (public.is_admin());
drop policy if exists notification_setting_update on public.notification_setting;
create policy notification_setting_update on public.notification_setting for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists notification_setting_delete on public.notification_setting;
create policy notification_setting_delete on public.notification_setting for delete to authenticated using (public.is_admin());

-- RfidCard
alter table public.rfid_card enable row level security;

drop policy if exists rfid_card_read on public.rfid_card;
create policy rfid_card_read on public.rfid_card for select to authenticated using ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator'));
drop policy if exists rfid_card_insert on public.rfid_card;
create policy rfid_card_insert on public.rfid_card for insert to authenticated with check ((public.is_admin() or public.current_staff_role() = 'leader'));
drop policy if exists rfid_card_update on public.rfid_card;
create policy rfid_card_update on public.rfid_card for update to authenticated using ((public.is_admin() or public.current_staff_role() = 'leader')) with check ((public.is_admin() or public.current_staff_role() = 'leader'));
drop policy if exists rfid_card_delete on public.rfid_card;
create policy rfid_card_delete on public.rfid_card for delete to authenticated using (public.is_admin());

-- ScanEvent
alter table public.scan_event enable row level security;

drop policy if exists scan_event_read on public.scan_event;
create policy scan_event_read on public.scan_event for select to authenticated using ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator'));
drop policy if exists scan_event_insert on public.scan_event;
create policy scan_event_insert on public.scan_event for insert to authenticated with check ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator'));
drop policy if exists scan_event_update on public.scan_event;
create policy scan_event_update on public.scan_event for update to authenticated using ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator')) with check ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator'));
drop policy if exists scan_event_delete on public.scan_event;
create policy scan_event_delete on public.scan_event for delete to authenticated using (public.is_admin());

-- SecurityAlert
alter table public.security_alert enable row level security;

drop policy if exists security_alert_read on public.security_alert;
create policy security_alert_read on public.security_alert for select to authenticated using ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator'));
drop policy if exists security_alert_insert on public.security_alert;
create policy security_alert_insert on public.security_alert for insert to authenticated with check ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator'));
drop policy if exists security_alert_update on public.security_alert;
create policy security_alert_update on public.security_alert for update to authenticated using ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator')) with check ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator'));
drop policy if exists security_alert_delete on public.security_alert;
create policy security_alert_delete on public.security_alert for delete to authenticated using (public.is_admin());

-- Student
alter table public.student enable row level security;

drop policy if exists student_read on public.student;
create policy student_read on public.student for select to authenticated using ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator' or user_id = auth.uid()::text));
drop policy if exists student_insert on public.student;
create policy student_insert on public.student for insert to authenticated with check ((public.is_admin() or public.current_staff_role() = 'leader'));
drop policy if exists student_update on public.student;
create policy student_update on public.student for update to authenticated using ((public.is_admin() or public.current_staff_role() = 'leader')) with check ((public.is_admin() or public.current_staff_role() = 'leader'));
drop policy if exists student_delete on public.student;
create policy student_delete on public.student for delete to authenticated using (public.is_admin());

-- StudentPermission
alter table public.student_permission enable row level security;

drop policy if exists student_permission_read on public.student_permission;
create policy student_permission_read on public.student_permission for select to authenticated using ((public.is_admin() or public.current_staff_role() = 'leader' or public.current_staff_role() = 'gate_operator' or student_user_id = auth.uid()::text));
drop policy if exists student_permission_insert on public.student_permission;
create policy student_permission_insert on public.student_permission for insert to authenticated with check ((public.is_admin() or public.current_staff_role() = 'leader'));
drop policy if exists student_permission_update on public.student_permission;
create policy student_permission_update on public.student_permission for update to authenticated using ((public.is_admin() or public.current_staff_role() = 'leader')) with check ((public.is_admin() or public.current_staff_role() = 'leader'));
drop policy if exists student_permission_delete on public.student_permission;
create policy student_permission_delete on public.student_permission for delete to authenticated using (public.is_admin());

-- User
alter table public.user_profile enable row level security;

drop policy if exists user_profile_read on public.user_profile;
create policy user_profile_read on public.user_profile for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists user_profile_insert on public.user_profile;
create policy user_profile_insert on public.user_profile for insert to authenticated with check (public.is_admin());
drop policy if exists user_profile_update on public.user_profile;
create policy user_profile_update on public.user_profile for update to authenticated using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
drop policy if exists user_profile_delete on public.user_profile;
create policy user_profile_delete on public.user_profile for delete to authenticated using (public.is_admin());

-- SQL privileges permit authenticated requests to reach the tables; RLS policies above remain
-- the row- and operation-level authorization boundary.
grant usage on schema public to authenticated;
grant select, insert, update, delete on table
  public.app_setting,
  public.audit_log,
  public.checkpoint,
  public.export_artifact,
  public.movement_record,
  public.notification,
  public.notification_setting,
  public.rfid_card,
  public.scan_event,
  public.security_alert,
  public.student,
  public.student_permission,
  public.user_profile
to authenticated;

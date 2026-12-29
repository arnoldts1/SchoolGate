-- Allow authenticated PostgREST requests to reach the SchoolGate tables.
-- Existing RLS policies continue to decide which rows and operations are allowed.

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

# Seed data

SchoolGate has no demo seed by design: student names, guardian phone numbers and card UIDs are
personal data and must never be committed to a repository.

Two supported ways to fill a fresh database:

1. **From the platform (recommended for the first migration).** In the app, open
   *Snapshot & migration centre → Authorised records export* and confirm the export. It writes one
   JSON file per collection. Load those files in this order so relationships resolve:

   1. `AppSetting` → `public.app_setting`
   2. `AuditLog` → `public.audit_log`
   3. `Checkpoint` → `public.checkpoint`
   4. `ExportArtifact` → `public.export_artifact`
   5. `MovementRecord` → `public.movement_record`
   6. `Notification` → `public.notification`
   7. `NotificationSetting` → `public.notification_setting`
   8. `RfidCard` → `public.rfid_card`
   9. `ScanEvent` → `public.scan_event`
   10. `SecurityAlert` → `public.security_alert`
   11. `Student` → `public.student`
   12. `StudentPermission` → `public.student_permission`

2. **Manually.** Create the school settings row first (`app_setting`), then students, then cards,
   then permissions. Use `supabase/seed/app_defaults.sql` as the template for the settings row and
   replace the values with the school's own.

`app_setting` is the only table that may be seeded with sample values, and only in development.

# Database setup

The schema is generated from the 13 entity definitions in `supabase/entities/`. Each entity
becomes one table with the same field names, plus `id`, `created_date`, `updated_date` and
`created_by_id`.

| Item | Value |
| --- | --- |
| Tables | 13 |
| Policies | 51 |
| Foreign-key style indexes | 25 |
| Enum check constraints | 15 |

## Tables

| Entity | Table | Fields | Access rules |
| --- | --- | --- | --- |
| AppSetting | `app_setting` | 15 | read open to signed-in users, read, create, update, delete |
| AuditLog | `audit_log` | 11 | role-scoped, read, create, update, delete |
| Checkpoint | `checkpoint` | 8 | read open to signed-in users, read, create, update, delete |
| ExportArtifact | `export_artifact` | 11 | role-scoped, read, create, update, delete |
| MovementRecord | `movement_record` | 25 | role-scoped, read, create, update, delete |
| Notification | `notification` | 9 | role-scoped, read, create, update, delete |
| NotificationSetting | `notification_setting` | 7 | read open to signed-in users, read, create, update, delete |
| RfidCard | `rfid_card` | 15 | role-scoped, read, create, update, delete |
| ScanEvent | `scan_event` | 18 | role-scoped, read, create, update, delete |
| SecurityAlert | `security_alert` | 21 | role-scoped, read, create, update, delete |
| Student | `student` | 16 | role-scoped, read, create, update, delete |
| StudentPermission | `student_permission` | 23 | role-scoped, read, create, update, delete |
| User | `user_profile` | 4 | role-scoped,  |

## Apply order

1. `supabase/schema.sql` (or `supabase/migrations/20260101000000_initial_schema.sql`)
2. `supabase/rls_policies.sql` (or `supabase/migrations/20260101000100_rls_policies.sql`)
3. `supabase/seed/app_defaults.sql` — development only, replace the values
4. Your data, in dependency order (see `supabase/seed/README.md`)

## Type mapping

| Entity type | PostgreSQL |
| --- | --- |
| string | `text` |
| string + format `date` | `date` |
| string + format `date-time` | `timestamptz` |
| number | `numeric` |
| boolean | `boolean` |
| enum | `text` + `check` constraint |
| array / object | `jsonb` |

## Relationships

Every field ending in `_id` is a reference to another table and is indexed. The full list is in
`docs/reference/relationships.md` (preserved from the original project) and in
`MANIFEST.json → relationships`.

## Notes

- `audit_log` has an append-only trigger: `update` and `delete` raise an exception.
- `user_profile.staff_role`, `role` and `student_id` are protected by a trigger, not just a policy,
  so a signed-in user cannot promote themselves.
- Unique constraints are declared for `student.student_number` and `rfid_card.uid` because the gate
  resolves cards by UID and the registry by student number. Check your data before applying.

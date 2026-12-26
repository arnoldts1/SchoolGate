# Database relationships

The application stores identifiers as strings. The relations below are the ones the code
actually enforces (`student_id`, `permission_id`, `movement_id`, `checkpoint_id`, `recipient_id`,
`actor_id`, `user_id`). `database/schema.sql` turns them into real foreign keys for a PostgreSQL
target; on Base44 they are plain fields checked by the application.

| From | Field | To | Cardinality | On delete (schema.sql) |
| --- | --- | --- | --- | --- |
| `students` | `user_id` | `users.id` | many → one | set null |
| `rfid_cards` | `student_id` | `students.id` | many → one (one active card per student) | set null |
| `rfid_cards` | `assigned_by` | `users.id` | many → one | set null |
| `rfid_cards` | `replaces_uid` / `replaced_by_uid` | `rfid_cards.uid` | one → one (replacement chain) | none |
| `student_permissions` | `student_id` | `students.id` | many → one | cascade |
| `student_permissions` | `student_user_id` | `users.id` | many → one | set null |
| `student_permissions` | `approved_by` / `revoked_by` | `users.id` | many → one | set null |
| `movement_records` | `student_id` | `students.id` | many → one | cascade |
| `movement_records` | `permission_id` | `student_permissions.id` | many → one | set null |
| `movement_records` | `departure_checkpoint_id` / `return_checkpoint_id` | `checkpoints.id` | many → one | none |
| `movement_records` | `departure_operator_id` / `return_operator_id` | `users.id` | many → one | set null |
| `scan_events` | `student_id` | `students.id` | many → one | none (log keeps history) |
| `scan_events` | `permission_id` | `student_permissions.id` | many → one | none |
| `scan_events` | `movement_id` | `movement_records.id` | many → one | none |
| `scan_events` | `checkpoint_id` | `checkpoints.id` | many → one | none |
| `scan_events` | `operator_id` | `users.id` | many → one | none |
| `security_alerts` | `student_id` | `students.id` | many → one | set null |
| `security_alerts` | `permission_id` / `movement_id` | `student_permissions` / `movement_records` | many → one | set null |
| `security_alerts` | `checkpoint_id` | `checkpoints.id` | many → one | set null |
| `security_alerts` | `acknowledged_by` | `users.id` | many → one | none |
| `notifications` | `recipient_id` | `users.id` | many → one | cascade |
| `notifications` | `related_entity_id` | any record id (polymorphic) | — | none |
| `audit_logs` | `actor_id` | `users.id` | many → one | set null |
| `audit_logs` | `entity_id` | any record id (polymorphic) | — | none |

## Derived state (not stored relations)

- **Student inside / outside** is derived from `movement_records` rows with `open = true`. There is
  no stored "current status" field, so the two can never disagree.
- **Overdue** is derived from `expected_return_at` plus the `overdue_grace_minutes` setting.
- **Permission validity** is derived from `status = 'approved'` and the
  `departure_at` / `expected_return_at` window at the moment of the scan.
- **Card status** transitions (`active` → `lost` / `disabled` / `revoked` / `replaced`) are written
  by administrators and leaders; a scan never changes a card's status.

## Counts

- 13 tables, 26 foreign-key relations, 16 indexes.
- `export_artifacts` has no relations: it only holds private storage pointers to generated archives.

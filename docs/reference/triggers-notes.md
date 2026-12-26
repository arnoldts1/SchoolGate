# Triggers

The application itself uses **no database triggers**. Two infrastructure triggers are created by
`database/schema.sql` for a PostgreSQL target:

| Trigger | Table(s) | Purpose |
| --- | --- | --- |
| `trg_<table>_updated` | all 12 tables | sets `updated_date = now()` on every update |
| `trg_audit_logs_append_only` | `audit_logs` | raises an exception on `update` or `delete` |

The append-only guard mirrors a rule the platform enforces with `delete: false` in
`AuditLog.jsonc`. On Base44 no trigger is needed.

Business rules that might tempt you into a trigger are deliberately **not** in the database:

- Closing a movement record on entry is done by the gate engine
  (`src/lib/gateEngine.js`), because it also writes a scan event, raises alerts and notifies staff.
  A trigger would duplicate that side-effect logic with no audit trail.
- Marking permissions expired is computed on read. A scheduled job could do it, but a stale
  `status` would then become a second source of truth.

# Database setup

## On the platform (default)

Nothing to install. The 13 collections are defined by the schema files in `database/entities/` and
exist in the Base44 project named in `VITE_BASE44_APP_ID`. Each file is the complete definition:
fields, types, enums, defaults and access rules.

| Entity | Rows describe | Notes |
| --- | --- | --- |
| `Student` | pupils on roll | `student_number` is the school id, generated from the prefix setting |
| `RfidCard` | card UID → student | one active card per student; old cards are `replaced` |
| `StudentPermission` | permission to leave | window, destination, approver, revocation |
| `MovementRecord` | one departure | `open = true` until the matching entry |
| `ScanEvent` | every scan attempt | append-only log, including denied scans |
| `SecurityAlert` | anything needing attention | open → acknowledged → resolved |
| `Checkpoint` | physical gates | type, status, assigned operators |
| `AuditLog` | sensitive operations | append-only, no deletes |
| `Notification` / `NotificationSetting` | in-app messages and rules | |
| `AppSetting` | school settings | single row |
| `ExportArtifact` | private pointers to generated export bundles | administrator only |
| `User` | accounts | platform entity, plus `staff_role` |

## On PostgreSQL / Supabase

1. Create a database (PostgreSQL 14+).
2. Run the schema:

```bash
psql "$DATABASE_URL" -f database/schema.sql
```

or, in order:

```bash
psql "$DATABASE_URL" -f database/migrations/001_initial_schema.sql
psql "$DATABASE_URL" -f database/migrations/002_access_rules.sql
```

3. Enable row-level security per table following `database/policies/README.md`. **Do this before
   putting any personal data in.** A table without policies is readable by anyone who reaches the
   database with an anon key.
4. Seed `app_settings` with one row (school name, timezone, scanner terminator, id prefix).

```sql
insert into app_settings (school_name, timezone, student_id_prefix, student_id_digits)
values ('Your School', 'Africa/Johannesburg', 'KH', 5);
```

## Relationships and indexes

See `database/relationships.md` (25 foreign-key relations) and the index block at the end of
`schema.sql` (16 indexes, including the partial index on open movements that the live "outside
school" list depends on).

## Backups

- Platform: export a data backup from the Full Project Export centre (administrator only,
  explicitly authorised).
- PostgreSQL: `pg_dump --no-owner --format=custom "$DATABASE_URL" > schoolgate.dump`.

## What the schema does not contain

- No application SQL functions and no business-logic triggers (see `database/functions/README.md`
  and `database/triggers/README.md`).
- No storage buckets; the app stores photo URLs only (see `database/storage/README.md`).

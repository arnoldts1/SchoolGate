# Database migration

This document covers moving the **data** out of the platform. Exporting the schema is not a
migration: until the records are copied and the application reads from the new database, the
platform remains the source of truth.

## Migration order

1. **Freeze writes.** Tell staff to stop scanning at the gate, or accept that scans during the copy
   are missed. There is no transactional snapshot across collections.
2. **Export a data backup** from the Full Project Export centre with the
   "Complete Project + Authorized Data Backup" option. You get one JSON file per collection.
3. **Create the target schema** — `database/schema.sql`.
4. **Load the tables in dependency order** (see below).
5. **Verify counts** per table against the backup.
6. **Point the app at the new data layer** (see "Swapping the data layer").
7. **Re-run a full gate test** on a staging card before going live.

## Load order

```
users            (no dependencies)
students         (→ users)
rfid_cards       (→ students, users)
student_permissions (→ students, users)
movement_records (→ students, student_permissions, users)
checkpoints
scan_events      (→ students, permissions, movements)
security_alerts  (→ students, permissions, movements, checkpoints, users)
notifications    (→ users)
notification_settings
audit_logs       (→ users)
app_settings
```

Example for one collection with PostgreSQL's `jsonb` loader:

```bash
# students.json is an array of objects exported by the app
psql "$DATABASE_URL" -c "create temp table raw (doc jsonb);"
psql "$DATABASE_URL" -c "\copy raw from 'students.json'"   # one JSON array per line
psql "$DATABASE_URL" -c "
  insert into students (id, student_number, full_name, class_name, status, created_date)
  select (doc->>'id')::uuid, doc->>'student_number', doc->>'full_name',
         doc->>'class_name', coalesce(doc->>'status','active'),
         coalesce((doc->>'created_date')::timestamptz, now())
  from raw;"
```

Repeat per table. Write the statements into a script and keep it: it is your repeatable migration.

## Data hazards

- **Timestamps** are ISO-8601 UTC strings; cast to `timestamptz`, never `timestamp`.
- **Empty strings vs null.** The app writes `''` in some places; `''::uuid` fails. Use
  `nullif(doc->>'student_id','')::uuid`.
- **Denormalised copies.** `movement_records` and `scan_events` copy the student's name and number
  at scan time. Keep them; they are the historical record.
- **Photo URLs** point at the platform. If you leave the platform, either keep those URLs valid or
  copy the files to your own storage (see `STORAGE_SETUP.md`).
- **User records** belong to the platform's auth. Either keep platform auth, or recreate accounts in
  your new identity provider and remap `users.id` everywhere before inserting dependent rows.

## Swapping the data layer

Every read/write in the app goes through `src/lib/db.js` and `src/api/base44Client.js`. That is the
single seam:

1. Implement the same method surface (`list`, `filter`, `get`, `create`, `update`, `delete`) against
   your new API.
2. Keep the return shapes: arrays for lists, single objects for `get`/`create`.
3. Replace `base44.entities.*` in `src/lib/db.js` with your client.
4. Replace the auth calls in `src/lib/AuthContext.jsx` and the login pages with your provider.

Nothing else in the app imports the SDK directly except those files and the login/MFA pages, so the
change is contained. There is no hidden second data path.

## Honest limitations

- The platform's row-level security is enforced server-side by the platform. The equivalent
  PostgreSQL policies in `database/policies/README.md` are a **translation you must review**, not an
  automatically generated copy.
- The platform's email integration (`Core.SendEmail`) has no schema to export. You must connect your
  own SMTP/API provider and rewrite `sendStaffEmail` in `src/lib/alerts.js`.
- `created_by_id` values refer to platform user ids. Map them during the user migration or set them
  to `null`.

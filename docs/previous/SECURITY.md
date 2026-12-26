# Security

## Threat model

| Threat | Control |
| --- | --- |
| A student tries to leave without permission | Gate Mode evaluates the permission at scan time; denial is recorded and raises an alert |
| A student uses another student's card | Card → student binding is strict; the result screen shows the photo and name, and the operator confirms |
| A lost card is used | Card status `lost` / `disabled` / `revoked` denies entry and raises a high-severity alert |
| A staff member edits records to cover a departure | Sensitive writes append to `AuditLog`; the entity refuses updates and deletes |
| A gate operator grants themselves a permission | `StudentPermission` create/update is restricted to administrator and leader in the entity rules |
| Someone opens the app and reads student data | Every entity holding personal data requires a signed-in user with a staff role |
| A stolen export archive | Archives are built on demand, stored privately, and served through a short-lived signed URL; every export is audited |

## Access rules

The authoritative rules are the `rls` blocks in `database/entities/*.jsonc`. Read
`database/policies/README.md` for the summary and for the PostgreSQL translation.

## Non-negotiable rules for operators

1. **One active card per student.** Replacement retires the old card (`replaced`), never reuses it.
2. **Never delete an audit entry.** The app cannot; do not add a screen that can.
3. **Gate Mode must be signed in as a gate operator**, not a shared administrator account, so the
   scan log records who was at the gate.
4. **Revoke, do not edit.** A permission that should no longer be valid is revoked with a reason;
   editing dates silently rewrites history.
5. **Keep the gate terminal's clock correct.** Overdue detection compares `expected_return_at` with
   the terminal's clock.

## Secrets

- This archive contains none. `.env.example` documents names only.
- `VITE_*` values are public by definition (they ship in the bundle). Never put a key there.
- If you ever paste a key into the source, rotate it: removing it from the file does not remove it
  from git history or from any archive already downloaded.

## Export centre specifics

- Administrator-only route and administrator-only data (`ExportArtifact` read/create/update are
  administrator; nothing is public).
- The source bundle is stored in private storage; the browser receives a signed URL valid for ten
  minutes.
- Data backup is a separate, explicitly ticked confirmation and is never part of the default export.
- Every export and download writes an audit entry with actor, timestamp and archive checksum.
- The archive never includes `.env`, tokens, private keys, or the platform's internal configuration.

## Reporting a problem

If you find a vulnerability, do not open a public issue. Contact the system owner directly and
include the steps to reproduce, the affected role, and the records involved.

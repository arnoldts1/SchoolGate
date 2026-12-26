# Database functions

This project contains **no database functions**. No SQL function, stored procedure or RPC exists
in the running application, so nothing was generated for this folder.

All derived values are computed in the browser:

| Value | Computed in |
| --- | --- |
| Permission validity at scan time | `src/lib/domain.js` (`evaluatePermission`, `coversNow`) |
| Student inside/outside | `src/lib/queries.js` (open `MovementRecord` rows) |
| Overdue minutes | `src/lib/domain.js` (`movementSummary`) |
| Permission reference code | `src/lib/domain.js` (`permissionCode`) |
| Student id sequence | `src/lib/studentId.js` |

The only database-side functions in `database/schema.sql` are infrastructure helpers written for the
PostgreSQL target (`set_updated_date`, `audit_logs_append_only`), not application logic.

If you migrate and want server-side evaluation, the natural candidate is permission validity:
a `security definer` function `permission_is_valid(permission_id uuid)` returning boolean, so a gate
terminal cannot compute validity locally. That would be new work, not a port of existing code.

# Security

## Access model

Four roles, stored in `public.user_profile`:

| Role | `staff_role` | Can do |
| --- | --- | --- |
| Administrator | `administrator` | Everything, including users, settings, audit and checkpoints |
| School leader | `leader` | Students, cards, permissions, monitoring, reports |
| Gate security | `gate_operator` | Gate mode, verification, alerts |
| Student | `student` | Own profile, own permissions, own movement history |

The same role decides the navigation (`frontend/src/lib/navigation.js`), the route guard
(`frontend/src/components/RequireRole.jsx`) and the database policy. The database is the authority:
the other two only hide what the user cannot use.

## What is enforced in the database

- Row-level security is enabled on all 13 tables. 51 policies were generated
  from the entity definitions, one per operation per table.
- Denied operations are denied by omission: where an entity declared no rule (for example
  `delete: false` on the audit log), no policy is created.
- `user_profile.role`, `staff_role` and `student_id` can only be changed by an administrator — a
  trigger, not a UI check.
- `audit_log` rejects `update` and `delete` at the trigger level.
- A profile row is created by a trigger on `auth.users`, so no client ever writes its own role.

## What is not covered yet

- **Email delivery** is still a platform integration. Until it is ported to an Edge Function, the app
  cannot send alerts after you leave the platform.
- **Invitations** need the service-role key in an Edge Function. Never expose it to the browser.
- **The client adapter is new code.** It must be reviewed and tested against a staging database before
  it carries real gate traffic.
- **Rate limiting** on the gate endpoint is not implemented; the terminal is authenticated, but a
  compromised card reader can still scan fast. Add a per-terminal limit if you expose it publicly.

## Operational rules

1. No secrets in the repository or in any snapshot. The exporter scans every file for key patterns.
2. `SUPABASE_SERVICE_ROLE_KEY` only in Edge Function secrets and CI.
3. Keep `RLS` enabled on every table, including new ones.
4. Test a denied scan, an overdue return and a lost card after every deployment.
5. Take a data export before any schema change.

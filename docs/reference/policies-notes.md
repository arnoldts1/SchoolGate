# Access rules (row-level security)

Base44 enforces access **per entity**, using the `rls` block inside each schema file. The
authoritative rules travel with this export in `database/entities/*.jsonc` — every file contains its
own `read` / `create` / `update` / `delete` rule. Read those files, not a summary.

## The four operations

| Operation | Meaning |
| --- | --- |
| `read` | which rows a signed-in user may list or fetch |
| `create` | who may insert a row |
| `update` | who may modify an existing row |
| `delete` | who may remove a row (`false` = nobody, used by the audit log) |

A rule is either `{}` (anyone, including anonymous visitors), `false` (nobody), a
`user_condition` on the requesting user, or a field match against the row, optionally combined with
`$or`.

## Roles used by this project

The platform role (`admin` / `user`) is combined with a SchoolGate role stored on the user record:

```
staff_role: administrator | leader | gate_operator | student
```

| Entity | Read | Write |
| --- | --- | --- |
| `Student`, `RfidCard` | administrator, leader, gate_operator, the student themselves | administrator, leader (delete: administrator) |
| `StudentPermission`, `MovementRecord` | administrator, leader, gate_operator, the student themselves | administrator, leader (movement records also written by gate_operator) |
| `ScanEvent`, `SecurityAlert`, `Notification` | staff roles, plus the recipient for notifications | staff roles (delete: administrator) |
| `AuditLog` | administrator | append by staff, **no update, no delete** |
| `AppSetting`, `Checkpoint`, `NotificationSetting` | anyone signed in | administrator |
| `ExportArtifact` | administrator | administrator |

## Porting the rules to PostgreSQL

The platform's rules are declarative; in PostgreSQL the same intent is expressed with
`create policy` statements. This is a **translation example for `student_permissions`**, not a
generated artifact — repeat it per table using the rule in the matching entity file:

```sql
alter table student_permissions enable row level security;

create policy sp_read on student_permissions for select using (
  exists (select 1 from users u where u.id = auth.uid()
            and (u.role = 'admin' or u.staff_role in ('leader', 'gate_operator')))
  or student_user_id = auth.uid()
);

create policy sp_write on student_permissions for all using (
  exists (select 1 from users u where u.id = auth.uid()
            and (u.role = 'admin' or u.staff_role = 'leader'))
);
```

`auth.uid()` is the Supabase helper; on plain PostgreSQL pass the signed-in user id from your
session (for example `current_setting('app.user_id')::uuid`).

## Rules that matter most

1. **Never** open `Student`, `StudentPermission`, `MovementRecord` or `SecurityAlert` reads to
   anonymous visitors: they hold personal data about minors.
2. The audit log must stay append-only (`delete: false`). The PostgreSQL schema adds a trigger that
   rejects updates and deletes as a second line of defence.
3. `staff_role` must be writable only by administrators. In this project it is set through the
   Users & roles screen; keep that column out of any self-service profile update.

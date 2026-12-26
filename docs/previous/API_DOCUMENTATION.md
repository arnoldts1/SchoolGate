# API documentation

The application has no HTTP API of its own. It calls the platform SDK from the browser. This page
lists the calls that exist so you can reproduce or replace them.

Client: `src/api/base44Client.js` (one `createClient` instance, configured from
`VITE_BASE44_APP_ID` / `VITE_BASE44_APP_BASE_URL`).

## Data operations

```js
base44.entities.Student.list(sort?, limit?)
base44.entities.Student.filter(query, { sort, limit })
base44.entities.Student.get(id)
base44.entities.Student.create(data)
base44.entities.Student.update(id, data)
base44.entities.Student.delete(id)
base44.entities.ScanEvent.bulkCreate([...])
base44.entities.MovementRecord.updateMany(query, { $set: {...} })
```

`filter` supports `$in`, `$nin`, `$gt`, `$gte`, `$lt`, `$lte`, `$ne`, `$exists`, `$or`, `$regex`.
With an options object it returns a page: `{ items, next_cursor, has_more }`.

Where the app uses each operation:

| Call | Used by |
| --- | --- |
| `Student.filter` | student search (`src/lib/queries.js`), registry, gate lookup |
| `RfidCard.filter({ uid })` | gate scan resolution |
| `StudentPermission.filter({ student_id, status: 'approved' })` | permission evaluation |
| `MovementRecord.filter({ open: true })` | "outside school" list, dashboard counters |
| `MovementRecord.create` / `update` | exit and return handling (`src/lib/gateEngine.js`) |
| `ScanEvent.create` | every scan, authorised or denied |
| `SecurityAlert.create` / `update` | alert raising, acknowledgement, resolution |
| `AuditLog.create` | every sensitive write (`src/lib/audit.js`) |
| `Notification.create` | in-app messages to a student |
| `AppSetting.list({}, { limit: 1 })` | settings, cached by `useSettings` |

## Auth operations

```js
base44.auth.me()
base44.auth.register({ email, password })
base44.auth.verifyOtp({ email, otpCode })
base44.auth.resendOtp(email)
base44.auth.loginWithMfa(email, password)
base44.auth.loginWithProvider('google' | 'microsoft' | 'facebook' | 'apple' | 'sso', returnTo)
base44.auth.resetPasswordRequest(email)
base44.auth.resetPassword({ resetToken, newPassword })
base44.auth.updateMe(data)
base44.auth.logout(redirectUrl?)
base44.users.inviteUser(email, 'user' | 'admin')
```

## Integrations

```js
base44.integrations.Core.SendEmail({ to, subject, body, category: 'transactional' })
base44.integrations.Core.UploadPrivateFile({ file })
base44.integrations.Core.CreateFileSignedUrl({ file_uri, expires_in })
```

`SendEmail` is called by `sendStaffEmail` in `src/lib/alerts.js`, to at most five recipients, and
only when the matching `NotificationSetting` has email enabled.

## Error handling contract

- Reads that can legitimately miss (`get` on a deleted record) are wrapped and return `null`.
- Writes that matter are **not** swallowed: the promise rejects, the UI shows an error, and the
  operation is retried by the operator.
- `writeAudit` and scan logging are best-effort by design: a failed audit write logs to the console
  but never blocks a gate decision. Know this before you rely on the audit log for compliance.

## Rate and volume notes

- The dashboard polls `fetchOverview()` every 30 seconds. Keep that interval; a faster poll will
  exhaust request quotas on large schools.
- Bulk CSV import batches students (see `src/lib/studentImport.js`) rather than issuing one request
  per row.

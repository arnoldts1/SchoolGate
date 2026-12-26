# API documentation

SchoolGate has no custom HTTP API of its own. The browser talks to the platform SDK, which is a thin
JSON layer over the platform's REST endpoints. This is the complete list of calls the source makes.

## Platform calls used by the application

| Call | Files | Supabase replacement |
| --- | --- | --- |
| `base44.auth.isAuthenticated` | 1 | `src/pages/OAuthConsent.jsx` |
| `base44.auth.loginWithMfa` | 1 | `docs/API_DOCUMENTATION.md` |
| `base44.auth.loginWithProvider` | 3 | `docs/API_DOCUMENTATION.md`<br>`src/lib/authMfa.js`<br>`src/lib/authMfaFlow.js` |
| `base44.auth.logout` | 2 | `docs/API_DOCUMENTATION.md`<br>`src/lib/AuthContext.jsx` |
| `base44.auth.me` | 3 | `docs/API_DOCUMENTATION.md`<br>`src/lib/AuthContext.jsx`<br>`src/lib/PageNotFound.jsx` |
| `base44.auth.redirectToLogin` | 1 | `src/lib/AuthContext.jsx` |
| `base44.auth.register` | 2 | `docs/API_DOCUMENTATION.md`<br>`src/pages/Register.jsx` |
| `base44.auth.resendOtp` | 2 | `docs/API_DOCUMENTATION.md`<br>`src/pages/Register.jsx` |
| `base44.auth.resetPassword` | 2 | `docs/API_DOCUMENTATION.md`<br>`src/pages/ResetPassword.jsx` |
| `base44.auth.resetPasswordRequest` | 2 | `docs/API_DOCUMENTATION.md`<br>`src/pages/ForgotPassword.jsx` |
| `base44.auth.setToken` | 3 | `src/lib/authMfa.js`<br>`src/lib/authMfaFlow.js`<br>`src/pages/Register.jsx` |
| `base44.auth.updateMe` | 1 | `docs/API_DOCUMENTATION.md` |
| `base44.auth.verifyOtp` | 2 | `docs/API_DOCUMENTATION.md`<br>`src/pages/Register.jsx` |
| `base44.entities.AuditLog` | 1 | `src/lib/audit.js` |
| `base44.entities.ExportArtifact` | 2 | `src/lib/exportArchive.js`<br>`src/pages/ProjectSnapshot.jsx` |
| `base44.entities.MovementRecord` | 1 | `docs/API_DOCUMENTATION.md` |
| `base44.entities.ScanEvent` | 1 | `docs/API_DOCUMENTATION.md` |
| `base44.entities.Student` | 1 | `docs/API_DOCUMENTATION.md` |
| `base44.entities.User` | 1 | `src/pages/Users.jsx` |
| `base44.integrations.Core.CreateFileSignedUrl` | 3 | `docs/API_DOCUMENTATION.md`<br>`src/lib/exportArchive.js`<br>`src/lib/snapshot/runSnapshot.js` |
| `base44.integrations.Core.SendEmail` | 2 | `docs/API_DOCUMENTATION.md`<br>`src/lib/alerts.js` |
| `base44.integrations.Core.UploadPrivateFile` | 1 | `docs/API_DOCUMENTATION.md` |
| `base44.users.inviteUser` | 3 | `docs/API_DOCUMENTATION.md`<br>`docs/AUTHENTICATION_SETUP.md`<br>`src/pages/Users.jsx` |

## Entity operations

The data layer is `frontend/src/lib/db.js`. It exposes `list`, `count` and the raw entity client.
The entity methods actually used by the screens are `filter`, `list`, `get`, `create`, `update`,
`delete`, `bulkCreate`, `bulkUpdate`, `updateMany`, `deleteMany`, `count` and `aggregate`.

The adapter in `frontend/src/api/supabase.js` implements that same surface on top of
`supabase.from(table)`, including the `$in`, `$ne`, `$gte`, `$lte`, `$or` and `$regex` operators, so
screens keep working unchanged once the import is switched.

## Authentication calls

| Current | Supabase |
| --- | --- |
| `auth.me()` | `supabase.auth.getUser()` + profile row |
| `auth.loginViaEmailPassword` | `supabase.auth.signInWithPassword` |
| `auth.loginWithProvider` | `supabase.auth.signInWithOAuth` |
| `auth.register` | `supabase.auth.signUp` |
| `auth.verifyOtp` | `supabase.auth.verifyOtp({ type: 'email' })` |
| `auth.resetPasswordRequest` | `supabase.auth.resetPasswordForEmail` |
| `auth.resetPassword` | `supabase.auth.updateUser({ password })` |
| `auth.logout` | `supabase.auth.signOut` |
| `users.inviteUser` | Edge Function using `auth.admin.inviteUserByEmail` (service role) |

## Integrations

| Current | Replacement |
| --- | --- |
| `Core.SendEmail` | Edge Function calling an email provider's HTTP API |
| `Core.CreateFileSignedUrl` | `supabase.storage.from(bucket).createSignedUrl` |

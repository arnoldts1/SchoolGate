# Platform dependencies

Everything in this archive that still depends on the Base44 platform, with its replacement.

## 1. Data access

16 files call the platform SDK:

- `docs/API_DOCUMENTATION.md`
- `docs/AUTHENTICATION_SETUP.md`
- `src/lib/AuthContext.jsx`
- `src/lib/PageNotFound.jsx`
- `src/lib/alerts.js`
- `src/lib/audit.js`
- `src/lib/authMfa.js`
- `src/lib/authMfaFlow.js`
- `src/lib/exportArchive.js`
- `src/lib/snapshot/runSnapshot.js`
- `src/pages/ForgotPassword.jsx`
- `src/pages/OAuthConsent.jsx`
- `src/pages/ProjectSnapshot.jsx`
- `src/pages/Register.jsx`
- `src/pages/ResetPassword.jsx`
- `src/pages/Users.jsx`

| Platform call | Occurrences | Replacement |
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

Replacement: `frontend/src/api/supabase.js` implements `entities.<Entity>.<method>` on Postgres. Change
`frontend/src/lib/db.js` to import it instead of `@/api/base44Client`, and the screens keep working.

## 2. Authentication

`frontend/src/lib/AuthContext.jsx` and the auth pages own the session. Replacement:
`supabase.auth.getSession()` + `onAuthStateChange`, with the profile row read from
`public.user_profile`. The role currently read from `user.staff_role` maps one-to-one.

## 3. Row-level security

The platform evaluated the `rls` blocks inside each entity file. Those rules are now real SQL
policies in `supabase/rls_policies.sql` (51 policies over 13 tables).

## 4. Storage

The only private file is the project bundle behind `Core.CreateFileSignedUrl`. Replacement:
a private Supabase Storage bucket plus `createSignedUrl`. No student files are stored: photographs
are plain URLs in `student.photo_url`.

## 5. Email

`Core.SendEmail` is used by `src/lib/alerts.js`. Replacement: an Edge Function calling an email
provider's HTTP API with a server-side key. Not included as working code — the provider and its
credentials are the school's choice.

## 6. Platform build plugin

`vite.config.js` loads `@base44/vite-plugin`, which injects the platform runtime. After the client
adapter is wired in, remove the plugin from `vite.config.js` and from `frontend/package.json`;
`@base44/sdk` can then be removed as well.

## 7. Not present

No backend functions, no workflows, no scheduled jobs, no agents, no storage buckets with student
data. Nothing else is hidden: the list above is the complete dependency surface.

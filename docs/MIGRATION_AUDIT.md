# Migration audit

| File | Existing dependency | Existing functionality | Replacement | Status |
| --- | --- | --- | --- | --- |
| `frontend/src/api/supabase.js` | None (new) | Central entity and Supabase client layer | Official `@supabase/supabase-js` client | COMPLETE |
| `frontend/src/lib/db.js` | Base44 entity exports | 13-table entity operations | Supabase `entities` adapter | COMPLETE |
| `frontend/src/lib/AuthContext.jsx` | Base44 auth and app settings | Session, profile and auth state | Supabase Auth and `user_profile` | COMPLETE |
| `frontend/src/pages/Login.jsx` | Base44/MFA login helpers | Password and Google login | Supabase password and OAuth sign-in | PARTIAL |
| `frontend/src/pages/Register.jsx` | Base44 registration/OTP | Sign-up and email verification | Supabase sign-up and email OTP | COMPLETE |
| `frontend/src/pages/ForgotPassword.jsx` | Base44 reset request | Password recovery email | Supabase reset email | COMPLETE |
| `frontend/src/pages/ResetPassword.jsx` | Base44 reset token | Password update | Supabase recovery session/update | COMPLETE |
| `frontend/src/lib/alerts.js` | Core.SendEmail | Staff email alerts | Supabase `send-email` Edge Function | BLOCKED |
| `frontend/src/pages/Users.jsx` | `inviteUser` | User invitations and role assignment | Supabase `invite-user` Edge Function | BLOCKED |
| `frontend/src/lib/exportArchive.js` | CreateFileSignedUrl | Private project export bundle | Supabase private bucket signed URL | BLOCKED |
| `frontend/src/lib/snapshot/runSnapshot.js` | CreateFileSignedUrl | Snapshot ZIP download | Supabase private bucket signed URL | BLOCKED |
| `frontend/vite.config.js` | `@base44/vite-plugin` | Platform build integration | Vite React plugin plus `@` alias | COMPLETE |
| `frontend/package.json` | `@base44/sdk` | Platform runtime | `@supabase/supabase-js` | COMPLETE |

## Repository discrepancies

- README, migration report and manifest counted 24 pages and 93 components. The actual source contains the same page/component surface and 254 indexable files after migration work.
- The snapshot reports 28 modules; source inspection found 28 library modules under `frontend/src/lib` before migration additions.
- The migration report named 16 SDK-dependent files. Runtime imports have been removed; remaining Base44 strings occur only in snapshot audit/generation code and historical OAuth comments.
- The database reports 13 tables, 26 relationships and 51 RLS policies; the 13-table schema and RLS files are present and structural tests pass.

## Search scope

The repository was searched for `@base44/sdk`, `base44`, `base44.auth`, `base44.entities`, `base44.integrations`, `base44.functions`, `base44.storage`, and Base44 package/plugin configuration.

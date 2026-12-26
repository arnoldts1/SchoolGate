# Migration report

Generated 2026-12-26T17:25:42.819Z.

## 1. What was exported

| Area | Result |
| --- | --- |
| Frontend source | 24 pages, 93 components, 28 modules, 4 hooks, 1 stylesheets |
| Routes | 22 registered routes |
| Database | 13 entity schemas → 13 tables, 51 RLS policies |
| Backend functions | 0 (none exist in this project) |
| Scheduled jobs | 0 (none exist) |
| Integrations | Core.CreateFileSignedUrl, Core.SendEmail, Core.UploadPrivateFile |
| Documentation | 11 generated documents + the previous set under `docs/previous/` |
| Assets | No binary assets are stored in the repository; see `assets/README.md` |
| Environment | `.env.example` with names only, no values |
| Manifest | `MANIFEST.json`: path, size and SHA-256 of every file |

Every file in the stored project bundle appears in this archive. The mapping is recorded in
`MANIFEST.json → files[].source`, and `VERIFICATION_REPORT.md` states whether the count matched.

## 2. What was migrated mechanically

- **Schema:** tables, columns, types, enum check constraints, unique constraints, indexes and
  `updated_date` triggers, generated from the entity definitions.
- **Row-level security:** every read, create, update and delete rule translated to a SQL policy,
  including the ownership conditions and the role checks.
- **Role protection:** a trigger prevents self-promotion; the audit log rejects updates and deletes.
- **Configuration:** `supabase/config.toml`, `vercel.json`, root and frontend package manifests.

## 3. What is not migrated

| Item | Why | What is required |
| --- | --- | --- |
| Browser data layer | Screens call the platform SDK through `frontend/src/lib/db.js` | Switch the import to `frontend/src/api/supabase.js` and test every screen |
| Authentication screens | `Login`, `Register`, `ResetPassword`, `Mfa` call platform auth | Rewrite against `supabase.auth`; the MFA flow needs `enroll`/`challenge`/`verify` |
| Email delivery | `Core.SendEmail` is a platform integration | Deploy `supabase/functions/send-email` with a provider key |
| Invitations | `users.inviteUser` is platform-only | Edge Function with the service-role key |
| File storage | Only the private export bundle is stored today | Create a private bucket and swap the signed-URL call |
| Realtime | The app polls; no subscriptions exist | Nothing to migrate |

## 4. Verification status

Checks that ran while building this archive are listed in `VERIFICATION_REPORT.md`.
**Not run:** `npm ci`, `npm run build`, `npm test` against the exported project, and any test against
a live Supabase instance. They need the network and a database, so they must be run locally.

**Therefore: this archive is a complete, verified copy of the project — not a verified independent
deployment.** Do not cut over gate traffic until the client adapter and the auth screens have been
ported and tested.

## 5. Suggested order of work

1. Create the Supabase project; apply `schema.sql` then `rls_policies.sql`.
2. Run `npm --prefix frontend ci && npm --prefix frontend run build` to prove the archive builds.
3. Switch `frontend/src/lib/db.js` to `frontend/src/api/supabase.js`; test students, cards and gate.
4. Port the auth screens; test sign-in, reset and the student portal.
5. Port email delivery to an Edge Function; send a test alert.
6. Load data from the authorised export; verify counts per table.
7. Deploy to Vercel, run the gate acceptance tests, then retire the platform project.

# Verification report

- Project: **SchoolGate** (1.0.0)
- Generated: 2026-12-26T17:25:42.819Z
- Files in the archive: 250
- Uncompressed size: 1.31 MB
- Result: 12 passed · 0 failed · 4 not run

## Checks

| Check | Status | Detail |
| --- | --- | --- |
| Every project file is in the archive | PASSED | 215 source files mapped, 214 placed in a new location |
| Every page is accounted for | PASSED | 24 of 24 pages |
| Every component is accounted for | PASSED | 93 of 93 components |
| Database schema covers every entity | PASSED | 13 tables for 13 entities (User becomes user_profile) |
| Row-level security enabled on every table | PASSED | 13 of 13 tables |
| Access rules translated to policies | PASSED | 51 policies, 25 indexes, 15 enum constraints |
| Audit log and role guard are enforced by triggers | PASSED | append-only audit log, administrator-only role changes |
| Documentation set is complete | PASSED | 11 documents |
| Environment template carries no values | PASSED | names documented, values left empty |
| No secrets in the archive | PASSED | 250 files scanned for keys, tokens and private keys |
| Checksums recorded for every file | PASSED | 250 SHA-256 digests written to MANIFEST.json |
| Platform dependencies documented | PASSED | 5 outstanding items listed in docs/BASE44_DEPENDENCIES.md and docs/MIGRATION_REPORT.md |
| npm ci | NOT RUN | needs the network; run it locally after unzipping |
| npm run build | NOT RUN | run it locally after unzipping |
| node --test tests/snapshot.test.mjs | NOT RUN | run it locally after unzipping |
| Live Supabase migration | NOT RUN | needs a database; the SQL was generated, not applied |

## Exported

- 24 pages, 93 components, 28 modules, 4 hooks
- 13 entity schemas → 13 tables, 51 RLS policies
- 35 generated files, 215 copied from the project

## Not accessible from the application runtime

These were documented rather than exported, because the running app cannot read them:

- The platform’s server-side implementation (auth service, database engine, email delivery).
- Secrets, API keys and any `.env` file.
- Contents of private storage beyond the project bundle itself.
- `node_modules` (rebuilt from `package-lock.json`).
- Binary assets: the repository stores none.

## Outstanding manual tasks

| Item | What is required |
| --- | --- |
| Browser data layer still calls the platform SDK | Code change + staging test |
| Authentication screens | Rewrite against supabase.auth, including MFA enrolment |
| Email delivery (Core.SendEmail) | Deploy an Edge Function with an email provider key |
| User invitations (users.inviteUser) | Edge Function using the service-role key |
| Private export storage | Supabase Storage bucket + createSignedUrl |

## What was not verified

- `npm ci`, `npm run build` and `node --test tests/snapshot.test.mjs` inside the exported project.
- Applying the generated SQL to a live Supabase database.
- The Supabase data adapter (`backend/supabase/dataClient.js`) has not been executed.

This archive is a complete, checksum-verified copy of the project. It is not a verified
independent deployment until those steps are run and the client adapter is wired in.

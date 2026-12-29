# Security audit

## Status: PARTIAL

The migrated code uses Supabase Auth and the publishable browser key only. Supabase RLS remains enabled on all 13 application tables. The role trigger and append-only audit trigger are still in the initial schema.

## Controls verified

- Browser code contains no Supabase service-role key or email-provider key.
- Supabase session persistence and auth-state restoration are implemented.
- Auth sessions use per-tab `sessionStorage`: a refresh keeps the session, while closing the tab clears it.
- Database role checks are not replaced by browser-only role checks.
- Audit log updates and deletes are rejected by database triggers.
- The `project-snapshots` bucket is private and its migration creates administrator-only storage read access.
- Snapshot secret scanning and environment-template tests pass.

## Remaining risks

- MFA is optional in Supabase and must be configured in the Supabase dashboard; the legacy custom MFA flow was not retained.
- Google/OAuth redirect URLs must be configured for each deployment URL.
- Email delivery is blocked until `RESEND_API_KEY` and `ALERT_FROM_EMAIL` are configured.
- User invitations are blocked until `SUPABASE_SERVICE_ROLE_KEY` is configured only as an Edge Function secret.
- A live Supabase project was not available, so RLS behavior and auth workflows require staging validation.
- The Supabase anon/publishable key is public by design; RLS is the authorization boundary.

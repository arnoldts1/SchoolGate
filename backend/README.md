# Backend

## What exists today

There is **no custom backend in this project**. `0` server-side
functions, no workflows and no scheduled jobs. Every read and write goes from the browser to the
platform SDK, and the platform enforces the access rules declared in the entity files.

That is a real architectural property of SchoolGate, not a gap in the export: the gate decision
engine (`src/lib/gateEngine.js`) runs in the browser because the gate terminal is the only writer, and
the database rules prevent anyone from writing what their role does not allow.

## What must exist after migration

| Concern | Replacement | Status |
| --- | --- | --- |
| Data access | `supabase` client + RLS | schema and policies generated |
| Authentication | Supabase Auth | adapter pending |
| Email | Edge Function + provider | pending |
| Invitations | Edge Function with service-role key | pending |
| Private files | Supabase Storage | pending |

## Base44 configuration that must be removed

`backend/base44/base44-config.jsonc` is the platform configuration found in the project. It documents
the app id and visibility. It is not needed by the exported application.

See `backend/integrations/README.md` for the two integrations the source actually calls.

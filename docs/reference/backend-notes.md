# Backend

This project has **no server-side code**. There are no backend functions, no API routes and no
middleware in the running application.

Everything the app does happens in the browser through `@base44/sdk`:

| Concern | Where it is handled |
| --- | --- |
| Authorisation | the `rls` block of each entity (`database/entities/*.jsonc`), enforced by the platform |
| Gate decisions | `src/lib/gateEngine.js` (browser) |
| Audit writes | `src/lib/audit.js` (browser, append-only entity) |
| Email | platform integration `Core.SendEmail`, called from `src/lib/alerts.js` |

## Why there is nothing here

A backend function is only needed for work that must not run in the browser: secrets, third-party
webhooks, or bulk jobs. This application needs none of those — the RFID reader is a keyboard, the
database is the platform's, and email goes through the platform integration.

## If you add one

Platform functions live in `base44/functions/<name>/entry.ts` and are invoked with
`base44.functions.invoke('<name>', payload)`. The natural first candidates when you migrate:

- a signed webhook that accepts scans from a networked reader instead of a keyboard wedge,
- a scheduled job that closes stale movement records overnight,
- a server-side permission check for a reader you cannot trust.

Keep secrets in function environment variables, never in the browser bundle.

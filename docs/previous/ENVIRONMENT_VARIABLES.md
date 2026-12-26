# Environment variables

Copy `.env.example` to `.env`. Only `VITE_`-prefixed variables reach the browser bundle — treat them
as public, and never put a secret in one.

| Variable | Required | Scope | Purpose |
| --- | --- | --- | --- |
| `VITE_BASE44_APP_ID` | yes | browser | Identifies the platform project the app reads and writes. Read in `src/lib/app-params.js`. |
| `VITE_BASE44_APP_BASE_URL` | yes | browser | Base URL of the platform API that the SDK calls. |
| `VITE_BASE44_FUNCTIONS_VERSION` | no | browser | Pins the deployed version of backend functions. This project has none, so it is only needed if you add functions. |
| `BASE44_LEGACY_SDK_IMPORTS` | no | build | `true` enables the old `@/integrations` / `@/entities` aliases in the Vite plugin. Leave `false`. |

## How the app behaves when configuration is missing

- `src/lib/app-params.js` builds the SDK client from the two `VITE_BASE44_*` values at startup.
- With them missing, the client cannot authenticate: the app shows the platform error screen and the
  browser console reports a 401/404 from the API. The UI does not pretend to work.
- `npm run check-env` reports missing variables before you start, so this is caught early:

```
$ npm run check-env
✗ VITE_BASE44_APP_ID is missing (required by src/lib/app-params.js)
✗ VITE_BASE44_APP_BASE_URL is missing (required by src/lib/app-params.js)
1 optional variable not set: VITE_BASE44_FUNCTIONS_VERSION
```

## Variables that do not exist (and why)

| Not needed | Reason |
| --- | --- |
| `DATABASE_URL` | The browser never connects to a database; the platform API does. Only needed if you migrate the backend (see `DATABASE_MIGRATION.md`). |
| `SMTP_*`, `SENDGRID_API_KEY` | Email is sent by the platform `SendEmail` integration, server-side. |
| `NFC_*` / reader credentials | The RFID reader is a keyboard-wedge device: it types the UID. No credentials, no driver, no network protocol. |
| `JWT_SECRET` | Sessions are issued by the platform. |

## Secrets policy

- Never commit `.env` (it is in `.gitignore`).
- Never paste a key into a `VITE_` variable.
- Rotate the platform project keys if an archive or `.env` ever leaks.

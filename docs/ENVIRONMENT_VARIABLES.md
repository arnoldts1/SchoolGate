# Environment variables

No value is included in this archive. Names only.

## Frontend (`frontend/.env.local`, Vercel environment variables)

| Name | Required | Purpose | Where to get it |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | yes | Supabase API endpoint | Supabase → Project settings → API |
| `VITE_SUPABASE_ANON_KEY` | yes | Public anon key; RLS decides what it can read | Supabase → Project settings → API |
| `VITE_APP_NAME` | no | Shown in the header and page title | your school |
| `VITE_APP_URL` | no | Canonical URL, used for links in emails | your deployment |

## Server side only (Edge Functions / CI — never in the frontend)

| Name | Purpose | Where to get it |
| --- | --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | Bypasses RLS for invitations and admin jobs | Supabase → Project settings → API |
| `RESEND_API_KEY` | Sends security and permission emails | resend.com → API keys |
| `ALERT_FROM_EMAIL` | Sender address for those emails | your mail domain |

## Transitional only

| Name | Purpose |
| --- | --- |
| `VITE_BASE44_APP_ID` | Only needed while the app still runs on the platform SDK |
| `VITE_BASE44_APP_BASE_URL` | Same |

Delete the transitional variables once `frontend/src/api/supabase.js` replaces the platform client.

The variables the current source actually reads:
- `BASE44_LEGACY_SDK_IMPORTS`
- `VITE_BASE44_APP_BASE_URL`
- `VITE_BASE44_APP_ID`
- `VITE_BASE44_FUNCTIONS_VERSION`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_SUPABASE_URL`

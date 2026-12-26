# Deployment

## Target architecture

```text
Browser (React 18 + Vite)
   │  supabase-js (HTTPS, JWT)
   ▼
Supabase
   ├── Postgres (13 tables, RLS on every table)
   ├── Auth (email/password, OTP, OAuth providers)
   ├── Storage (private bucket for exports, if you enable it)
   └── Edge Functions (email delivery, invitations)
```

## Vercel

1. Push the repository to GitHub (see `docs/GITHUB_VERCEL.md`).
2. In Vercel: **Add New → Project → Import** the repository.
3. Root directory: the repository root. Vercel reads `vercel.json`, which installs and builds
   `frontend/` and publishes `frontend/dist`.
4. Environment variables: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for Production,
   Preview and Development. Never add the service-role key to a Vercel frontend variable.
5. Deploy. Every path is rewritten to `index.html`, so client-side routes work on refresh.

## Supabase

```bash
supabase link --project-ref <ref>
supabase db push
supabase functions deploy send-email        # when you port email delivery
supabase secrets set RESEND_API_KEY=...     # server-side only
```

Redirect URLs: *Authentication → URL configuration* must include your Vercel domain and
`http://localhost:5173`, otherwise email confirmation and OAuth return to the wrong host.

## Other hosts

- **Netlify:** build `npm --prefix frontend run build`, publish `frontend/dist`, add a
  `/* → /index.html` redirect.
- **nginx:** serve `frontend/dist` with `try_files $uri $uri/ /index.html`.
- **Docker:** multi-stage Node build into an nginx image; copy `dist` to `/usr/share/nginx/html`.

## Gate terminals

Gate Mode is a normal web page. Point the terminal's browser at `https://<your-domain>/gate`, sign in
as gate security, and confirm the reader sends UID + Enter. No native app is required.

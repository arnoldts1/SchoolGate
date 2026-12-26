# Production deployment

`npm run build` produces a **static** bundle in `dist/`. There is no Node server in this project:
the browser talks to the platform API directly. That makes almost any static host viable.

## Checklist before any deploy

1. `.env` values for the target environment are set at build time (`VITE_*` variables are baked
   into the bundle).
2. `npm ci && npm run build` succeeds from a clean checkout.
3. `npm test` passes.
4. The platform project has the same entity schema as `database/entities/*.jsonc`.
5. Roles are assigned to the staff accounts that need access.
6. SPA fallback is configured: every unknown path must return `index.html`, otherwise a refresh on
   `/students` returns 404.

## Option A — Vercel

```
Build command:      npm run build
Output directory:   dist
Install command:    npm ci
Environment:        VITE_BASE44_APP_ID, VITE_BASE44_APP_BASE_URL
```

Add `vercel.json` if you want an explicit rewrite:

```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

## Option B — Netlify

```
Build command:      npm run build
Publish directory:  dist
```

`netlify.toml`:

```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

## Option C — plain Node.js host (nginx / Apache / Caddy)

Upload `dist/` and serve it with a single-page-app fallback:

```nginx
location / {
  try_files $uri $uri/ /index.html;
}
```

Any static file server works; a Node process is not required. If you prefer one, `npm run preview`
uses Vite's static server (development-grade, not for production).

## Option D — Docker

```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_BASE44_APP_ID
ARG VITE_BASE44_APP_BASE_URL
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx-spa.conf /etc/nginx/conf.d/default.conf
```

```bash
docker build \
  --build-arg VITE_BASE44_APP_ID=... \
  --build-arg VITE_BASE44_APP_BASE_URL=... \
  -t schoolgate .
docker run -p 8080:80 schoolgate
```

## Post-deploy verification

1. Open the site, sign in, and confirm the dashboard loads live numbers.
2. Open Gate Mode on the terminal device and scan a test card.
3. Confirm the scan appears in Movement logs and, for a denied scan, in Security alerts.
4. Check the browser console for CORS or 401 errors.

## Rollback

Static hosting makes rollback trivial: keep the previous `dist/` artefact (or the previous
deployment in your host's history) and republish it. Data lives in the platform project, so a
frontend rollback never touches records.

## What cannot be deployed this way

- Email delivery, authentication and the database are platform services; they are not part of the
  static bundle. See `DATABASE_MIGRATION.md` if you intend to leave the platform entirely.

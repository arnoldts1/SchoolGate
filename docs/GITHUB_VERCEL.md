# GitHub and Vercel setup

## 1. Create the repository

```bash
cd SCHOOLGATE_COMPLETE_PROJECT_SNAPSHOT
git init
git add .
git commit -m "SchoolGate snapshot"
git branch -M main
git remote add origin https://github.com/<you>/schoolgate.git
git push -u origin main
```

`.gitignore` already excludes `node_modules`, `dist`, `.env`, `.env.local`, `.vercel` and the Supabase
temporary folders. Confirm that `git status` shows no `.env` before the first push.

## 2. Supabase project

1. Create the project, copy the URL and anon key.
2. Apply `supabase/schema.sql`, then `supabase/rls_policies.sql`.
3. Add your Vercel domain and `http://localhost:5173` to *Authentication → URL configuration*.
4. Create the first administrator (`docs/INSTALLATION.md`, step 4).

## 3. Vercel

1. **Add New → Project**, import the repository.
2. Framework preset: Vite. `vercel.json` sets the install and build commands for `frontend/` and the
   SPA rewrite, so leave the root directory at the repository root.
3. Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
4. Deploy, then open `/gate` on a tablet to confirm the terminal layout.

## 4. Checks before you rely on it

```bash
npm --prefix frontend run build
node --test tests/snapshot.test.mjs
node scripts/verify-snapshot.mjs
```

The snapshot exporter cannot run these for you: it has no network and no database. They are listed as
NOT RUN in `VERIFICATION_REPORT.md` until you run them.

# Installation

## Requirements

| Item | Value |
| --- | --- |
| Node.js | 20 LTS or newer | `node --version` |
| npm | 10 or newer | ships with Node 20 |
| Supabase CLI | latest (optional for local stack) | `supabase --version` |
| Git | any recent | optional |

## 1. Unzip and install

```bash
unzip SCHOOLGATE_COMPLETE_PROJECT_SNAPSHOT.zip
cd SCHOOLGATE_COMPLETE_PROJECT_SNAPSHOT
npm --prefix frontend ci
```

If `npm ci` reports that the lockfile is out of date, use `npm --prefix frontend install` and commit
the updated lockfile.

## 2. Configure the environment

```bash
cp .env.example frontend/.env.local
```

Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from *Supabase → Project settings → API*.
See `docs/ENVIRONMENT_VARIABLES.md`.

Check what is missing:

```bash
node scripts/check-environment.mjs
```

## 3. Create the database

```bash
supabase link --project-ref <your-project-ref>
supabase db push          # applies supabase/migrations in order
```

Without the CLI, paste `supabase/schema.sql` and then `supabase/rls_policies.sql` into the SQL editor.

## 4. Create the first administrator

1. Sign up through the app (or *Supabase → Authentication → Users → Add user*).
2. Promote the account:

```sql
update public.user_profile
set role = 'admin', staff_role = 'administrator'
where email = 'you@school.example';
```

The `guard_user_profile_role` trigger stops any non-administrator from doing this through the app.

## 5. Run it

```bash
npm --prefix frontend run dev      # http://localhost:5173
npm --prefix frontend run build    # production bundle in frontend/dist
```

## 6. Check the archive

```bash
node --test tests/snapshot.test.mjs                 # structural tests over this archive
node scripts/verify-snapshot.mjs   # every MANIFEST.json checksum
```

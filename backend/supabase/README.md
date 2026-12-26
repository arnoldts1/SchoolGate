# Replacing the platform client

`supabase.js` implements the same entity surface the screens already call. To switch the app over:

1. `npm --prefix frontend install @supabase/supabase-js` (already listed in `frontend/package.json`).
2. In `frontend/src/lib/db.js`, replace

   ```js
   import { base44 } from '@/api/base44Client';
   export const db = base44.entities;
   ```

   with

   ```js
   import { entities } from '@/api/supabase';
   export const db = entities;
   ```

3. Replace the session in `frontend/src/lib/AuthContext.jsx` with `supabase.auth`. The profile row is
   `public.user_profile`; `roleOf()` keeps working because `staff_role` keeps its name.
4. Remove `@base44/vite-plugin` from `frontend/vite.config.js` and `@base44/sdk` from
   `frontend/package.json`.
5. Test every screen against a staging database before deploying. Nothing here has been executed
   against a live Supabase project by the exporter.

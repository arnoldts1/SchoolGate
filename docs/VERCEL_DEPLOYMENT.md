# Vercel deployment

1. Push the repository to a GitHub repository with your explicit authorization.
2. In Vercel, choose **Add New Project** and import the repository.
3. Set the root directory to `frontend` if the repository is imported as the frontend project.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Install command: `npm ci`.
7. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to every required environment.
8. Configure Supabase Auth site URL and redirect URLs for the Vercel production and preview domains.
9. Deploy and test login, protected routes and database reads.
10. For a repository-root deployment, use the existing `vercel.json`, which already configures install/build/output and SPA rewrites.

Do not add Supabase service-role or email-provider secrets to Vercel. Configure those only in Supabase Edge Function secrets.

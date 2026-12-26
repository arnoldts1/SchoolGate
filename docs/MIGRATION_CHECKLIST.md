# Migration checklist

- [x] Audited repository structure and Base44 dependencies
- [x] Verified 13-table schema and 51 RLS policies
- [x] Added the official Supabase browser client
- [x] Replaced the entity data adapter
- [x] Replaced password, registration, recovery and OAuth auth entry points
- [x] Added Supabase storage migration
- [x] Added send-email and invite-user Edge Function templates
- [x] Removed Base44 SDK and Vite plugin dependencies
- [x] Restored Vite `@` alias
- [x] Passed lint
- [x] Passed snapshot tests
- [x] Passed production build
- [ ] Apply migrations to a real Supabase project
- [ ] Configure and test Google OAuth
- [ ] Configure and test MFA
- [ ] Configure Edge Function secrets
- [ ] Validate live RFID and gate workflows
- [ ] Push only after explicit GitHub authorization

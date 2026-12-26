# Edge Functions

No Edge Function is included as working code, because inventing one that has never run against your
provider would be worse than documenting the gap. Two are required:

## `send-email`

- Trigger: called from the app (or a database webhook on `security_alert`) when an alert or a
  permission notification must reach the school.
- Input: `{ to: string[], subject: string, body: string }`
- Server secrets: the email provider's API key, the sender address.
- Must verify the caller's JWT and check `public.current_staff_role()` before sending.
- Never accept `to` from an unauthenticated caller.

## `invite-user`

- Trigger: the Users screen, administrator only.
- Input: `{ email: string, staff_role: string }`
- Uses the service-role key with `auth.admin.inviteUserByEmail`, then sets `staff_role` on the profile.
- Must re-check `public.is_admin()` server-side: the button being hidden is not authorization.

Deploy with `supabase functions deploy <name>` and set secrets with `supabase secrets set`.

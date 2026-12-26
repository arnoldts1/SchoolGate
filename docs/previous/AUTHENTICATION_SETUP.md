# Authentication and authorisation setup

## Two layers, deliberately separate

| Layer | Stored where | Values | Decides |
| --- | --- | --- | --- |
| Platform role | `users.role` | `admin`, `user` | who may invite users and administer the project |
| SchoolGate role | `users.staff_role` | `administrator`, `leader`, `gate_operator`, `student` | which screens and which records a person can reach |

`src/lib/navigation.js` resolves the effective role:

```js
roleOf(user) // staff_role first, then platform role === 'admin' → administrator
```

An account with neither lands on `/no-access`. This is intentional: signing up does not grant access
to student data.

## Sign-in methods

Configured in the platform project (Settings → Authentication), not in this code:

- email + password (with email verification and OTP),
- Google (and any other provider enabled for the project),
- MFA (authenticator app or SMS) for accounts that need it.

The login screens in `src/pages/` call the SDK (`loginWithMfa`, `signInWithProvider`, `register`,
`verifyOtp`, `resetPassword`). If you switch identity providers, these are the files to change —
nothing else reads auth state except `src/lib/AuthContext.jsx`.

## Inviting staff

1. Sign in as an administrator.
2. Users & roles → Invite.
3. Choose the SchoolGate role. The screen calls `base44.users.inviteUser(email, platformRole)` and
   then writes `staff_role` on the new user record.
4. The invitee sets a password through the emailed link.

Linking a student to their portal account is done from the same screen (it writes
`students.user_id`), which is what lets a student see their own permissions and movements.

## Protecting a route

Routes are guarded twice:

```jsx
<Route path="/users" element={<RequireRole allow={['administrator']}><UsersPage /></RequireRole>} />
```

`RequireRole` hides the screen; the entity `rls` rules are what actually protect the data. Never rely
on the UI guard alone — a determined user can call the API directly, and only the database rules stop
them.

## Rules of thumb

- Administrators can see and change everything, including user roles. Keep the list short.
- Gate operators read students, cards, permissions and alerts, and write scan events and movement
  records. They cannot create permissions.
- Students read only their own records (`students.user_id`, `permissions.student_user_id`,
  `movements.student_user_id`).
- Never put `staff_role` in a self-service profile form.

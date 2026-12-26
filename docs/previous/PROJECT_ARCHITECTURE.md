# Project architecture

## Layers

```
┌──────────────────────────────────────────────────────────────────┐
│ Pages (src/pages/*)                                              │
│  one route each: Dashboard, Students, Cards, Permissions,         │
│  Monitor, GateMode, Verify, Alerts, Logs, Audit, Users,           │
│  Checkpoints, Reports, Settings, StudentPortal, auth screens      │
├──────────────────────────────────────────────────────────────────┤
│ Feature components (src/components/<feature>/*)                   │
│  students/ cards/ permissions/ gate/ dashboard/ export/           │
│  plus shared: Layout, PageHeader, StatCard, StatusBadge,          │
│  EmptyState, ConfirmDialog, RequireRole                           │
├──────────────────────────────────────────────────────────────────┤
│ Domain logic (src/lib/*)                                          │
│  domain.js      permission evaluation, UID + code helpers         │
│  gateEngine.js  scan → decision → movement → alert → audit        │
│  queries.js     read models (student bundles, overview counters)  │
│  alerts.js      alert creation + staff email                      │
│  audit.js       append-only audit writer                          │
│  navigation.js  roles, labels, nav items                          │
│  db.js          thin wrapper over base44.entities                 │
│  studentId.js   student number generation                         │
│  studentImport.js / csvParse.js  CSV bulk import                  │
├──────────────────────────────────────────────────────────────────┤
│ SDK client (src/api/base44Client.js)                              │
└──────────────────────────────────────────────────────────────────┘
```

## The gate pipeline (the heart of the system)

`src/lib/gateEngine.js` runs one function per scan, in this order:

1. `normalizeUid(raw)` — upper-case, strip separators.
2. Look up `RfidCard` by UID. Missing → `unknown_card` alert + denied scan event.
3. Card status must be `active`. `lost` / `disabled` / `revoked` → alert + denial.
4. Resolve the student; `suspended` / `archived` students are refused.
5. Decide direction: an open `MovementRecord` means the student is outside, so this scan is an entry;
   otherwise it is an exit.
6. For an **exit**, evaluate the permission: `status = 'approved'`, now within
   `departure_at` … `expected_return_at`. Failure → denial with a specific reason and an alert.
7. Write the `MovementRecord` (create on exit, close on entry) and the `ScanEvent`.
8. Write the audit entry, notify the student, and (if configured) email staff.

Every step writes something: a scan is never silently dropped, which is why the gate screen can be
audited afterwards.

## Data flow of a dashboard load

`fetchOverview()` in `src/lib/queries.js` issues the counters in parallel (students, open movements,
alerts, scans, permissions, cards) and derives inside/outside from the open movements. The dashboard
polls it every 30 seconds. There is no websocket: the platform's realtime subscriptions exist but
this app polls, which keeps the gate terminal's behaviour predictable on weak school Wi-Fi.

## Roles

`roleOf(user)` maps `staff_role` → one of `administrator`, `leader`, `gate_operator`, `student`, or
`none`. `navForRole` filters the navigation; `RequireRole` guards the route; entity `rls` rules guard
the data. The three must agree — when adding a screen, update all three.

## Module inventory

| Module | Files | Purpose |
| --- | --- | --- |
| Auth | `Login`, `Register`, `ForgotPassword`, `ResetPassword`, `Mfa`, `OAuthConsent`, `AuthContext`, `authMfa*` | platform login, OTP, social login, MFA |
| Registry | `Students`, `students/*`, `studentId`, `studentImport`, `csvParse` | students, bulk import, profiles |
| Cards | `Cards`, `cards/CardDialog` | UID assignment, replacement, status |
| Permissions | `Permissions`, `permissions/*` | grant, extend, revoke, review |
| Gate | `GateMode`, `Verify`, `gate/ScanResult`, `gateEngine` | scanning and decisions |
| Movement | `Monitor`, `Logs`, `queries` | live outside list, history |
| Security | `Alerts`, `alerts.js` | alert queue, email rules |
| Governance | `Audit`, `audit.js`, `Users`, `Checkpoints`, `Settings`, `Reports` | audit trail, roles, gates, settings, reports |
| Export | `ProjectExport`, `export/*`, `exportArchive.js`, `zipWriter.js` | this archive generator |
| Portal | `StudentPortal` | the student's own view |

## Build

Vite + React 18, Tailwind with token-driven theming (`src/index.css`), shadcn/ui primitives in
`src/components/ui/`. No server-side rendering, no API routes: the bundle is static and talks to the
platform SDK.

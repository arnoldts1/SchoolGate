# SchoolGate — Boarding School NFC Access Control System

SchoolGate is a boarding-school gate control system. Students carry RFID cards; gate staff scan a
card at a checkpoint and the system decides, in that moment, whether the student may leave the
school, records the movement, and raises a security alert when someone tries to leave without a
valid permission.

This archive is a **complete export of the project source code** produced from the running
application. It is a standard Vite + React project and runs with a normal Node.js toolchain.

---

## 1. What the application does

| Area | Behaviour |
| --- | --- |
| Gate scanning | A keyboard-wedge RFID reader types a card UID into Gate Mode. The UID is normalised, matched to a card, matched to a student, and evaluated against permissions. |
| Permissions | Administrators and school leaders grant, extend and revoke leave permissions with a destination and an expected return time. |
| Movement tracking | Every authorised exit opens a movement record; the matching entry closes it. Overdue records are flagged against the expected return time. |
| Security | Denied scans, unknown or disabled cards, revoked or expired permissions and overdue returns raise alerts and (optionally) email the school's alert recipients. |
| Audit | Sensitive operations append an immutable entry to the audit log. |
| Portals | Administrators, school leaders, gate security and students each get a role-scoped interface. |

## 2. Main features

- Role-based access control with four roles: administrator, school leader, gate security, student.
- Dedicated Gate Mode terminal screen built for touch screens and barcode/RFID keyboards.
- Permission lifecycle: approved → completed, expired, revoked or cancelled.
- Movement monitor with live "outside school" list and overdue highlighting.
- Security alert queue with acknowledgement and resolution.
- Student registry with bulk CSV import, photo, guardian contacts, and RFID card assignment.
- Reports and audit trail.
- Email notifications through the Base44 `SendEmail` integration.

## 3. System architecture

```
Browser (React 18 + Vite + Tailwind + shadcn/ui)
        │
        │  @base44/sdk  (JSON over HTTPS, JWT from the platform login)
        ▼
Base44 platform
  ├── Authentication (email/password, OTP, Google, MFA)
  ├── Database (13 entity collections, row-level security per entity)
  └── Integrations (Core.SendEmail)
```

There is **no separate backend server in this project**: every read and write goes through the
Base44 SDK from the browser, and access rules are enforced by the platform's row-level security
definitions that ship in `database/entities/*.jsonc`.

Full detail: [`docs/PROJECT_ARCHITECTURE.md`](docs/PROJECT_ARCHITECTURE.md).

## 4. Required software

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | 20 LTS or 22 LTS | `.nvmrc` pins 20 |
| npm | 10+ | ships with Node 20 |
| Git | any recent | optional |

An RFID reader is only needed for real gate operation, not for development — see
[`docs/NFC_INTEGRATION.md`](docs/NFC_INTEGRATION.md).

## 5. Installation

Linux / macOS:

```bash
cd BOARDING_NFC_SYSTEM
npm ci
cp .env.example .env
```

Windows PowerShell:

```powershell
cd BOARDING_NFC_SYSTEM
npm ci
Copy-Item .env.example .env
```

Then edit `.env` and fill in the values listed in
[`docs/ENVIRONMENT_VARIABLES.md`](docs/ENVIRONMENT_VARIABLES.md).

If `npm ci` complains that the lockfile is out of date, use `npm install` instead and commit the
resulting `package-lock.json`.

## 6. Environment configuration

The app needs the Base44 project it talks to:

```
VITE_BASE44_APP_ID=...
VITE_BASE44_APP_BASE_URL=...
```

`scripts/check-environment.js` verifies that the variables the source actually reads are present:

```bash
npm run check-env
```

## 7. Database setup

The data model is defined by the 12 schema files in `database/entities/`. Two routes are
documented:

1. **Stay on Base44** (default): the entity files are the live schema; nothing to install.
2. **Move to PostgreSQL / Supabase**: run `database/schema.sql` (or the ordered files in
   `database/migrations/`) and translate the access rules described in `database/policies/`.

See [`docs/DATABASE_SETUP.md`](docs/DATABASE_SETUP.md) and
[`docs/DATABASE_MIGRATION.md`](docs/DATABASE_MIGRATION.md).

## 8. Starting the development server

```bash
npm run dev
```

Vite prints a local URL (default `http://localhost:5173`). Sign in with a platform account that
has a SchoolGate role.

## 9. Building the production version

```bash
npm run build     # output in ./dist
npm run preview   # serve the built output locally
```

## 10. Running tests

```bash
npm test               # node --test tests/
npm run verify-export  # structural checks over this archive
```

## 11. Production deployment

`dist/` is a static bundle and can be served by any static host, provided the Base44 project is
reachable from the browser. Deployment recipes for Vercel, Netlify, plain Node hosting and Docker
are in [`docs/PRODUCTION_DEPLOYMENT.md`](docs/PRODUCTION_DEPLOYMENT.md).

## 12. Documentation index

| Document | Purpose |
| --- | --- |
| `docs/INSTALLATION.md` | Step-by-step install |
| `docs/DEVELOPMENT.md` | Day-to-day development, folder map, conventions |
| `docs/PRODUCTION_DEPLOYMENT.md` | Hosting and release checklist |
| `docs/DATABASE_SETUP.md` | Schema, relationships, indexes |
| `docs/DATABASE_MIGRATION.md` | Moving the data off the platform |
| `docs/ENVIRONMENT_VARIABLES.md` | Every variable and what it does |
| `docs/AUTHENTICATION_SETUP.md` | Login methods, roles, invitations, MFA |
| `docs/NFC_INTEGRATION.md` | Reader hardware, UID handling, configuration |
| `docs/API_DOCUMENTATION.md` | The SDK calls the app makes |
| `docs/STORAGE_SETUP.md` | File storage behaviour |
| `docs/SECURITY.md` | Access rules, threat model, operational rules |
| `docs/TROUBLESHOOTING.md` | Common failures and fixes |
| `docs/PROJECT_ARCHITECTURE.md` | Module-by-module architecture |

## 13. Known portability limits

- Authentication, the database and email delivery are **Base44 platform services**. They are
  configured, not compiled: the archive contains the schema and the access rules, but the running
  platform project is still required unless you migrate (see `docs/DATABASE_MIGRATION.md`).
- The platform's own build plugins (`@base44/vite-plugin`) are development dependencies and are
  declared in `package.json`.
- No database functions or triggers exist in this project (all derived state is computed in the
  app), so those folders contain documentation rather than generated SQL.
- The original project had no automated test suite; `tests/` contains structural tests written for
  this export.

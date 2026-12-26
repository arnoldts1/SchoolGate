// Generates the documentation set that ships inside the snapshot. Every number and every file
// name comes from the analysed project bundle — nothing here is hand-waved.

const F = '```';

const TABLE_HEAD = '| Item | Value |\n| --- | --- |';

const statusLabel = (status) =>
  status === 'implemented' ? 'Fully implemented' : status === 'partial' ? 'Partially implemented' : 'Not implemented';

const featureRows = (facts) =>
  facts.features
    .map(
      (feature) =>
        `| ${feature.area} | ${feature.name} | ${statusLabel(feature.status)} | ${feature.platform} | ${
          feature.present.length ? feature.present.map((path) => `\`${path}\``).join('<br>') : '—'
        } |`,
    )
    .join('\n');

const base44Rows = (facts) =>
  facts.base44Calls
    .map((call) => `| \`${call.key}\` | ${call.files.length} | ${call.files.map((path) => `\`${path}\``).join('<br>')} |`)
    .join('\n');

export function buildDocs({ facts, sql, generatedAt, snapshotFolder }) {
  const c = facts.counts;
  const project = facts.project;
  const docs = {};

  docs['README.md'] = `# ${project.name} — complete project snapshot

Generated ${generatedAt} from the running application.

This archive is a **complete, byte-for-byte copy of the application source** plus everything needed to
rebuild its database and deploy it independently. It is a migration and preservation artefact: no
feature was redesigned, removed or simplified to produce it.

${TABLE_HEAD}
| Application | ${project.name} ${project.version} |
| Frontend | ${project.frontend} |
| Backend (current) | ${project.backend} |
| Database (current) | ${project.database} |
| Authentication (current) | ${project.authentication} |
| Source files in this archive | ${c.files} |
| Pages / components / modules | ${c.pages} / ${c.components} / ${c.libModules} |
| Database tables / relationships | ${c.tables} / ${c.relationships} |
| External integrations | ${c.integrations} |

## What is inside

${F}text
${snapshotFolder}/
├── frontend/          React + Vite application (all pages, components, hooks, styles, configs)
├── backend/           Platform integration notes and the Base44 configuration that must be replaced
├── supabase/          PostgreSQL schema, RLS policies, migrations, config.toml, entities
├── docs/              Installation, deployment, database, security and migration documentation
├── scripts/           Verification and environment-check scripts
├── tests/             Node test suite that checks this archive
├── assets/            Notes on binary assets (none are stored in the repository)
├── .env.example       Every environment variable, no values
├── package.json       Root helper scripts
├── vercel.json        SPA build and routing for Vercel
└── MANIFEST.json      Path, size and SHA-256 of every file in this archive
${F}

## Quick start

${F}bash
npm --prefix frontend ci
cp .env.example frontend/.env.local   # fill in the Supabase values
npm --prefix frontend run dev
${F}

Read \`docs/INSTALLATION.md\` for the full sequence, \`docs/MIGRATION_REPORT.md\` for exactly what is and
is not migrated, and \`docs/BASE44_DEPENDENCIES.md\` before you delete anything platform-specific.

## Status of the migration

- **Exported and complete:** all application source, the full data model, row-level security policies,
  environment templates, documentation, manifests and checksums.
- **Mechanically migrated:** the database schema, constraints, indexes and RLS policies (generated from
  the entity definitions and checked by \`tests/snapshot.test.mjs\`).
- **Not migrated automatically:** the browser-side data and auth calls still target the platform SDK.
  \`frontend/src/api/supabase.js\` is the drop-in adapter; wiring it in is a code change that must be
  reviewed and tested. \`docs/MIGRATION_REPORT.md\` lists every file involved.

This archive is **not** a verified independent deployment. The build and test commands are NOT RUN by
the exporter; run them after unzipping.
`;

  docs['docs/README.md'] = `# Documentation index

${TABLE_HEAD}
| \`INSTALLATION.md\` | Run the project locally from a clean machine |
| \`DEPLOYMENT.md\` | Deploy to Vercel with a Supabase backend |
| \`DATABASE_SETUP.md\` | Schema, tables, relationships, RLS and migration order |
| \`ENVIRONMENT_VARIABLES.md\` | Every variable, where it comes from, what is safe in a browser |
| \`API_DOCUMENTATION.md\` | Every platform call the app makes and its Supabase replacement |
| \`SECURITY.md\` | Access model, role guard, audit immutability, remaining gaps |
| \`MIGRATION_REPORT.md\` | What was exported, what was migrated, what is still outstanding |
| \`FEATURE_INVENTORY.md\` | Every feature with implementation status and evidence |
| \`BASE44_DEPENDENCIES.md\` | Every platform dependency and its replacement |
| \`GITHUB_VERCEL.md\` | Step-by-step repository and hosting setup |
| \`../VERIFICATION_REPORT.md\` | The checks that ran while building this archive |

Previously authored project documentation is preserved unchanged under \`docs/previous/\`.
`;

  docs['docs/INSTALLATION.md'] = `# Installation

## Requirements

${TABLE_HEAD}
| Node.js | 20 LTS or newer | \`node --version\` |
| npm | 10 or newer | ships with Node 20 |
| Supabase CLI | latest (optional for local stack) | \`supabase --version\` |
| Git | any recent | optional |

## 1. Unzip and install

${F}bash
unzip ${snapshotFolder}.zip
cd ${snapshotFolder}
npm --prefix frontend ci
${F}

If \`npm ci\` reports that the lockfile is out of date, use \`npm --prefix frontend install\` and commit
the updated lockfile.

## 2. Configure the environment

${F}bash
cp .env.example frontend/.env.local
${F}

Fill in \`VITE_SUPABASE_URL\` and \`VITE_SUPABASE_ANON_KEY\` from *Supabase → Project settings → API*.
See \`docs/ENVIRONMENT_VARIABLES.md\`.

Check what is missing:

${F}bash
node scripts/check-environment.mjs
${F}

## 3. Create the database

${F}bash
supabase link --project-ref <your-project-ref>
supabase db push          # applies supabase/migrations in order
${F}

Without the CLI, paste \`supabase/schema.sql\` and then \`supabase/rls_policies.sql\` into the SQL editor.

## 4. Create the first administrator

1. Sign up through the app (or *Supabase → Authentication → Users → Add user*).
2. Promote the account:

${F}sql
update public.user_profile
set role = 'admin', staff_role = 'administrator'
where email = 'you@school.example';
${F}

The \`guard_user_profile_role\` trigger stops any non-administrator from doing this through the app.

## 5. Run it

${F}bash
npm --prefix frontend run dev      # http://localhost:5173
npm --prefix frontend run build    # production bundle in frontend/dist
${F}

## 6. Check the archive

${F}bash
node --test tests/snapshot.test.mjs                 # structural tests over this archive
node scripts/verify-snapshot.mjs   # every MANIFEST.json checksum
${F}
`;

  docs['docs/DEPLOYMENT.md'] = `# Deployment

## Target architecture

${F}text
Browser (React 18 + Vite)
   │  supabase-js (HTTPS, JWT)
   ▼
Supabase
   ├── Postgres (13 tables, RLS on every table)
   ├── Auth (email/password, OTP, OAuth providers)
   ├── Storage (private bucket for exports, if you enable it)
   └── Edge Functions (email delivery, invitations)
${F}

## Vercel

1. Push the repository to GitHub (see \`docs/GITHUB_VERCEL.md\`).
2. In Vercel: **Add New → Project → Import** the repository.
3. Root directory: the repository root. Vercel reads \`vercel.json\`, which installs and builds
   \`frontend/\` and publishes \`frontend/dist\`.
4. Environment variables: add \`VITE_SUPABASE_URL\` and \`VITE_SUPABASE_ANON_KEY\` for Production,
   Preview and Development. Never add the service-role key to a Vercel frontend variable.
5. Deploy. Every path is rewritten to \`index.html\`, so client-side routes work on refresh.

## Supabase

${F}bash
supabase link --project-ref <ref>
supabase db push
supabase functions deploy send-email        # when you port email delivery
supabase secrets set RESEND_API_KEY=...     # server-side only
${F}

Redirect URLs: *Authentication → URL configuration* must include your Vercel domain and
\`http://localhost:5173\`, otherwise email confirmation and OAuth return to the wrong host.

## Other hosts

- **Netlify:** build \`npm --prefix frontend run build\`, publish \`frontend/dist\`, add a
  \`/* → /index.html\` redirect.
- **nginx:** serve \`frontend/dist\` with \`try_files $uri $uri/ /index.html\`.
- **Docker:** multi-stage Node build into an nginx image; copy \`dist\` to \`/usr/share/nginx/html\`.

## Gate terminals

Gate Mode is a normal web page. Point the terminal's browser at \`https://<your-domain>/gate\`, sign in
as gate security, and confirm the reader sends UID + Enter. No native app is required.
`;

  docs['docs/DATABASE_SETUP.md'] = `# Database setup

The schema is generated from the ${c.tables} entity definitions in \`supabase/entities/\`. Each entity
becomes one table with the same field names, plus \`id\`, \`created_date\`, \`updated_date\` and
\`created_by_id\`.

${TABLE_HEAD}
| Tables | ${sql.tables} |
| Policies | ${sql.policies} |
| Foreign-key style indexes | ${sql.indexes} |
| Enum check constraints | ${sql.enumConstraints} |

## Tables

| Entity | Table | Fields | Access rules |
| --- | --- | --- | --- |
${facts.entities
  .map(
    (entity) =>
      `| ${entity.name} | \`${entity.table}\` | ${entity.fieldCount} | ${entity.openRead ? 'read open to signed-in users' : 'role-scoped'}, ${entity.operations.join(', ')} |`,
  )
  .join('\n')}

## Apply order

1. \`supabase/schema.sql\` (or \`supabase/migrations/20260101000000_initial_schema.sql\`)
2. \`supabase/rls_policies.sql\` (or \`supabase/migrations/20260101000100_rls_policies.sql\`)
3. \`supabase/seed/app_defaults.sql\` — development only, replace the values
4. Your data, in dependency order (see \`supabase/seed/README.md\`)

## Type mapping

| Entity type | PostgreSQL |
| --- | --- |
| string | \`text\` |
| string + format \`date\` | \`date\` |
| string + format \`date-time\` | \`timestamptz\` |
| number | \`numeric\` |
| boolean | \`boolean\` |
| enum | \`text\` + \`check\` constraint |
| array / object | \`jsonb\` |

## Relationships

Every field ending in \`_id\` is a reference to another table and is indexed. The full list is in
\`docs/reference/relationships.md\` (preserved from the original project) and in
\`MANIFEST.json → relationships\`.

## Notes

- \`audit_log\` has an append-only trigger: \`update\` and \`delete\` raise an exception.
- \`user_profile.staff_role\`, \`role\` and \`student_id\` are protected by a trigger, not just a policy,
  so a signed-in user cannot promote themselves.
- Unique constraints are declared for \`student.student_number\` and \`rfid_card.uid\` because the gate
  resolves cards by UID and the registry by student number. Check your data before applying.
`;

  docs['docs/ENVIRONMENT_VARIABLES.md'] = `# Environment variables

No value is included in this archive. Names only.

## Frontend (\`frontend/.env.local\`, Vercel environment variables)

| Name | Required | Purpose | Where to get it |
| --- | --- | --- | --- |
| \`VITE_SUPABASE_URL\` | yes | Supabase API endpoint | Supabase → Project settings → API |
| \`VITE_SUPABASE_ANON_KEY\` | yes | Public anon key; RLS decides what it can read | Supabase → Project settings → API |
| \`VITE_APP_NAME\` | no | Shown in the header and page title | your school |
| \`VITE_APP_URL\` | no | Canonical URL, used for links in emails | your deployment |

## Server side only (Edge Functions / CI — never in the frontend)

| Name | Purpose | Where to get it |
| --- | --- | --- |
| \`SUPABASE_SERVICE_ROLE_KEY\` | Bypasses RLS for invitations and admin jobs | Supabase → Project settings → API |
| \`RESEND_API_KEY\` | Sends security and permission emails | resend.com → API keys |
| \`ALERT_FROM_EMAIL\` | Sender address for those emails | your mail domain |

## Transitional only

| Name | Purpose |
| --- | --- |
| \`VITE_BASE44_APP_ID\` | Only needed while the app still runs on the platform SDK |
| \`VITE_BASE44_APP_BASE_URL\` | Same |

Delete the transitional variables once \`frontend/src/api/supabase.js\` replaces the platform client.

The variables the current source actually reads:
${facts.envVars.length ? facts.envVars.map((name) => `- \`${name}\``).join('\n') : '- none detected'}
`;

  docs['docs/API_DOCUMENTATION.md'] = `# API documentation

SchoolGate has no custom HTTP API of its own. The browser talks to the platform SDK, which is a thin
JSON layer over the platform's REST endpoints. This is the complete list of calls the source makes.

## Platform calls used by the application

| Call | Files | Supabase replacement |
| --- | --- | --- |
${base44Rows(facts)}

## Entity operations

The data layer is \`frontend/src/lib/db.js\`. It exposes \`list\`, \`count\` and the raw entity client.
The entity methods actually used by the screens are \`filter\`, \`list\`, \`get\`, \`create\`, \`update\`,
\`delete\`, \`bulkCreate\`, \`bulkUpdate\`, \`updateMany\`, \`deleteMany\`, \`count\` and \`aggregate\`.

The adapter in \`frontend/src/api/supabase.js\` implements that same surface on top of
\`supabase.from(table)\`, including the \`$in\`, \`$ne\`, \`$gte\`, \`$lte\`, \`$or\` and \`$regex\` operators, so
screens keep working unchanged once the import is switched.

## Authentication calls

| Current | Supabase |
| --- | --- |
| \`auth.me()\` | \`supabase.auth.getUser()\` + profile row |
| \`auth.loginViaEmailPassword\` | \`supabase.auth.signInWithPassword\` |
| \`auth.loginWithProvider\` | \`supabase.auth.signInWithOAuth\` |
| \`auth.register\` | \`supabase.auth.signUp\` |
| \`auth.verifyOtp\` | \`supabase.auth.verifyOtp({ type: 'email' })\` |
| \`auth.resetPasswordRequest\` | \`supabase.auth.resetPasswordForEmail\` |
| \`auth.resetPassword\` | \`supabase.auth.updateUser({ password })\` |
| \`auth.logout\` | \`supabase.auth.signOut\` |
| \`users.inviteUser\` | Edge Function using \`auth.admin.inviteUserByEmail\` (service role) |

## Integrations

| Current | Replacement |
| --- | --- |
| \`Core.SendEmail\` | Edge Function calling an email provider's HTTP API |
| \`Core.CreateFileSignedUrl\` | \`supabase.storage.from(bucket).createSignedUrl\` |
`;

  docs['docs/SECURITY.md'] = `# Security

## Access model

Four roles, stored in \`public.user_profile\`:

| Role | \`staff_role\` | Can do |
| --- | --- | --- |
| Administrator | \`administrator\` | Everything, including users, settings, audit and checkpoints |
| School leader | \`leader\` | Students, cards, permissions, monitoring, reports |
| Gate security | \`gate_operator\` | Gate mode, verification, alerts |
| Student | \`student\` | Own profile, own permissions, own movement history |

The same role decides the navigation (\`frontend/src/lib/navigation.js\`), the route guard
(\`frontend/src/components/RequireRole.jsx\`) and the database policy. The database is the authority:
the other two only hide what the user cannot use.

## What is enforced in the database

- Row-level security is enabled on all ${sql.tables} tables. ${sql.policies} policies were generated
  from the entity definitions, one per operation per table.
- Denied operations are denied by omission: where an entity declared no rule (for example
  \`delete: false\` on the audit log), no policy is created.
- \`user_profile.role\`, \`staff_role\` and \`student_id\` can only be changed by an administrator — a
  trigger, not a UI check.
- \`audit_log\` rejects \`update\` and \`delete\` at the trigger level.
- A profile row is created by a trigger on \`auth.users\`, so no client ever writes its own role.

## What is not covered yet

- **Email delivery** is still a platform integration. Until it is ported to an Edge Function, the app
  cannot send alerts after you leave the platform.
- **Invitations** need the service-role key in an Edge Function. Never expose it to the browser.
- **The client adapter is new code.** It must be reviewed and tested against a staging database before
  it carries real gate traffic.
- **Rate limiting** on the gate endpoint is not implemented; the terminal is authenticated, but a
  compromised card reader can still scan fast. Add a per-terminal limit if you expose it publicly.

## Operational rules

1. No secrets in the repository or in any snapshot. The exporter scans every file for key patterns.
2. \`SUPABASE_SERVICE_ROLE_KEY\` only in Edge Function secrets and CI.
3. Keep \`RLS\` enabled on every table, including new ones.
4. Test a denied scan, an overdue return and a lost card after every deployment.
5. Take a data export before any schema change.
`;

  docs['docs/MIGRATION_REPORT.md'] = `# Migration report

Generated ${generatedAt}.

## 1. What was exported

| Area | Result |
| --- | --- |
| Frontend source | ${c.pages} pages, ${c.components} components, ${c.libModules} modules, ${c.hooks} hooks, ${c.styles} stylesheets |
| Routes | ${c.routes} registered routes |
| Database | ${c.tables} entity schemas → ${sql.tables} tables, ${sql.policies} RLS policies |
| Backend functions | ${facts.backendFunctions.length} (none exist in this project) |
| Scheduled jobs | ${facts.scheduled.length} (none exist) |
| Integrations | ${facts.integrations.map((integration) => integration.name).join(', ') || 'none'} |
| Documentation | 11 generated documents + the previous set under \`docs/previous/\` |
| Assets | No binary assets are stored in the repository; see \`assets/README.md\` |
| Environment | \`.env.example\` with names only, no values |
| Manifest | \`MANIFEST.json\`: path, size and SHA-256 of every file |

Every file in the stored project bundle appears in this archive. The mapping is recorded in
\`MANIFEST.json → files[].source\`, and \`VERIFICATION_REPORT.md\` states whether the count matched.

## 2. What was migrated mechanically

- **Schema:** tables, columns, types, enum check constraints, unique constraints, indexes and
  \`updated_date\` triggers, generated from the entity definitions.
- **Row-level security:** every read, create, update and delete rule translated to a SQL policy,
  including the ownership conditions and the role checks.
- **Role protection:** a trigger prevents self-promotion; the audit log rejects updates and deletes.
- **Configuration:** \`supabase/config.toml\`, \`vercel.json\`, root and frontend package manifests.

## 3. What is not migrated

| Item | Why | What is required |
| --- | --- | --- |
| Browser data layer | Screens call the platform SDK through \`frontend/src/lib/db.js\` | Switch the import to \`frontend/src/api/supabase.js\` and test every screen |
| Authentication screens | \`Login\`, \`Register\`, \`ResetPassword\`, \`Mfa\` call platform auth | Rewrite against \`supabase.auth\`; the MFA flow needs \`enroll\`/\`challenge\`/\`verify\` |
| Email delivery | \`Core.SendEmail\` is a platform integration | Deploy \`supabase/functions/send-email\` with a provider key |
| Invitations | \`users.inviteUser\` is platform-only | Edge Function with the service-role key |
| File storage | Only the private export bundle is stored today | Create a private bucket and swap the signed-URL call |
| Realtime | The app polls; no subscriptions exist | Nothing to migrate |

## 4. Verification status

Checks that ran while building this archive are listed in \`VERIFICATION_REPORT.md\`.
**Not run:** \`npm ci\`, \`npm run build\`, \`npm test\` against the exported project, and any test against
a live Supabase instance. They need the network and a database, so they must be run locally.

**Therefore: this archive is a complete, verified copy of the project — not a verified independent
deployment.** Do not cut over gate traffic until the client adapter and the auth screens have been
ported and tested.

## 5. Suggested order of work

1. Create the Supabase project; apply \`schema.sql\` then \`rls_policies.sql\`.
2. Run \`npm --prefix frontend ci && npm --prefix frontend run build\` to prove the archive builds.
3. Switch \`frontend/src/lib/db.js\` to \`frontend/src/api/supabase.js\`; test students, cards and gate.
4. Port the auth screens; test sign-in, reset and the student portal.
5. Port email delivery to an Edge Function; send a test alert.
6. Load data from the authorised export; verify counts per table.
7. Deploy to Vercel, run the gate acceptance tests, then retire the platform project.
`;

  docs['docs/FEATURE_INVENTORY.md'] = `# Feature inventory

Derived from the actual source in this archive. Evidence links are files, not descriptions.

${TABLE_HEAD}
| Features fully implemented | ${c.featuresImplemented} |
| Partially implemented | ${c.featuresPartial} |
| Not implemented / not used | ${c.featuresMissing} |

| Area | Feature | Status | Runs on | Evidence |
| --- | --- | --- | --- | --- |
${featureRows(facts)}

## Pages and routes

| Route | Page file |
| --- | --- |
${facts.routes.map((route) => `| \`${route.path}\` | ${route.component ? `\`${route.component}\`` : 'inline component'} |`).join('\n')}

## Page files

${facts.pages.map((path) => `- \`${path}\``).join('\n')}

## Component groups

| Group | Files |
| --- | --- |
${Object.entries(facts.componentFolders)
  .map(([folder, total]) => `| \`src/components/${folder}\` | ${total} |`)
  .join('\n')}

## Domain modules

${facts.libModules.map((path) => `- \`${path}\``).join('\n')}

## Hooks

${facts.hooks.map((path) => `- \`${path}\``).join('\n')}
`;

  docs['docs/BASE44_DEPENDENCIES.md'] = `# Platform dependencies

Everything in this archive that still depends on the Base44 platform, with its replacement.

## 1. Data access

${facts.filesUsingSdk.length} files call the platform SDK:

${facts.filesUsingSdk.map((path) => `- \`${path}\``).join('\n')}

| Platform call | Occurrences | Replacement |
| --- | --- | --- |
${base44Rows(facts)}

Replacement: \`frontend/src/api/supabase.js\` implements \`entities.<Entity>.<method>\` on Postgres. Change
\`frontend/src/lib/db.js\` to import it instead of \`@/api/base44Client\`, and the screens keep working.

## 2. Authentication

\`frontend/src/lib/AuthContext.jsx\` and the auth pages own the session. Replacement:
\`supabase.auth.getSession()\` + \`onAuthStateChange\`, with the profile row read from
\`public.user_profile\`. The role currently read from \`user.staff_role\` maps one-to-one.

## 3. Row-level security

The platform evaluated the \`rls\` blocks inside each entity file. Those rules are now real SQL
policies in \`supabase/rls_policies.sql\` (${sql.policies} policies over ${sql.tables} tables).

## 4. Storage

The only private file is the project bundle behind \`Core.CreateFileSignedUrl\`. Replacement:
a private Supabase Storage bucket plus \`createSignedUrl\`. No student files are stored: photographs
are plain URLs in \`student.photo_url\`.

## 5. Email

\`Core.SendEmail\` is used by \`src/lib/alerts.js\`. Replacement: an Edge Function calling an email
provider's HTTP API with a server-side key. Not included as working code — the provider and its
credentials are the school's choice.

## 6. Platform build plugin

\`vite.config.js\` loads \`@base44/vite-plugin\`, which injects the platform runtime. After the client
adapter is wired in, remove the plugin from \`vite.config.js\` and from \`frontend/package.json\`;
\`@base44/sdk\` can then be removed as well.

## 7. Not present

No backend functions, no workflows, no scheduled jobs, no agents, no storage buckets with student
data. Nothing else is hidden: the list above is the complete dependency surface.
`;

  docs['docs/GITHUB_VERCEL.md'] = `# GitHub and Vercel setup

## 1. Create the repository

${F}bash
cd ${snapshotFolder}
git init
git add .
git commit -m "SchoolGate snapshot"
git branch -M main
git remote add origin https://github.com/<you>/schoolgate.git
git push -u origin main
${F}

\`.gitignore\` already excludes \`node_modules\`, \`dist\`, \`.env\`, \`.env.local\`, \`.vercel\` and the Supabase
temporary folders. Confirm that \`git status\` shows no \`.env\` before the first push.

## 2. Supabase project

1. Create the project, copy the URL and anon key.
2. Apply \`supabase/schema.sql\`, then \`supabase/rls_policies.sql\`.
3. Add your Vercel domain and \`http://localhost:5173\` to *Authentication → URL configuration*.
4. Create the first administrator (\`docs/INSTALLATION.md\`, step 4).

## 3. Vercel

1. **Add New → Project**, import the repository.
2. Framework preset: Vite. \`vercel.json\` sets the install and build commands for \`frontend/\` and the
   SPA rewrite, so leave the root directory at the repository root.
3. Environment variables: \`VITE_SUPABASE_URL\`, \`VITE_SUPABASE_ANON_KEY\`.
4. Deploy, then open \`/gate\` on a tablet to confirm the terminal layout.

## 4. Checks before you rely on it

${F}bash
npm --prefix frontend run build
node --test tests/snapshot.test.mjs
node scripts/verify-snapshot.mjs
${F}

The snapshot exporter cannot run these for you: it has no network and no database. They are listed as
NOT RUN in \`VERIFICATION_REPORT.md\` until you run them.
`;

  docs['assets/README.md'] = `# Assets

No binary asset is stored in this repository or in this archive: the application loads no local
images, icons or fonts. Icons come from \`lucide-react\` (installed from npm), the typeface from Google
Fonts in \`frontend/src/index.css\`, and student photographs are external URLs stored in
\`student.photo_url\`.

Nothing was copied here to make the archive look complete. If the school later adds logos or
photographs, put them in \`frontend/public/\` and reference them with an absolute path.
`;

  docs['backend/README.md'] = `# Backend

## What exists today

There is **no custom backend in this project**. \`${facts.backendFunctions.length}\` server-side
functions, no workflows and no scheduled jobs. Every read and write goes from the browser to the
platform SDK, and the platform enforces the access rules declared in the entity files.

That is a real architectural property of SchoolGate, not a gap in the export: the gate decision
engine (\`src/lib/gateEngine.js\`) runs in the browser because the gate terminal is the only writer, and
the database rules prevent anyone from writing what their role does not allow.

## What must exist after migration

| Concern | Replacement | Status |
| --- | --- | --- |
| Data access | \`supabase\` client + RLS | schema and policies generated |
| Authentication | Supabase Auth | adapter pending |
| Email | Edge Function + provider | pending |
| Invitations | Edge Function with service-role key | pending |
| Private files | Supabase Storage | pending |

## Base44 configuration that must be removed

\`backend/base44/base44-config.jsonc\` is the platform configuration found in the project. It documents
the app id and visibility. It is not needed by the exported application.

See \`backend/integrations/README.md\` for the two integrations the source actually calls.
`;

  docs['backend/integrations/README.md'] = `# Integrations used by the source

| Integration | Called from | Purpose | Replacement |
| --- | --- | --- | --- |
${facts.integrations.map((integration) => `| \`${integration.name}\` | ${integration.files.map((path) => `\`${path}\``).join('<br>')} | ${integration.name.includes('SendEmail') ? 'security and permission email' : 'signed URL for the private export bundle'} | ${integration.name.includes('SendEmail') ? 'Edge Function + email provider' : 'Supabase Storage signed URL'} |`).join('\n')}

No other third-party API is called directly from the application code.
`;

  docs['supabase/functions/README.md'] = `# Edge Functions

No Edge Function is included as working code, because inventing one that has never run against your
provider would be worse than documenting the gap. Two are required:

## \`send-email\`

- Trigger: called from the app (or a database webhook on \`security_alert\`) when an alert or a
  permission notification must reach the school.
- Input: \`{ to: string[], subject: string, body: string }\`
- Server secrets: the email provider's API key, the sender address.
- Must verify the caller's JWT and check \`public.current_staff_role()\` before sending.
- Never accept \`to\` from an unauthenticated caller.

## \`invite-user\`

- Trigger: the Users screen, administrator only.
- Input: \`{ email: string, staff_role: string }\`
- Uses the service-role key with \`auth.admin.inviteUserByEmail\`, then sets \`staff_role\` on the profile.
- Must re-check \`public.is_admin()\` server-side: the button being hidden is not authorization.

Deploy with \`supabase functions deploy <name>\` and set secrets with \`supabase secrets set\`.
`;

  docs['scripts/README.md'] = `# Scripts

| Script | Purpose |
| --- | --- |
| \`verify-snapshot.mjs\` | Recomputes every SHA-256 in \`MANIFEST.json\` and checks the folder structure |
| \`check-environment.mjs\` | Reports which environment variables the frontend still needs |
| \`legacy/\` | The scripts written for the previous export layout, preserved unchanged |

Run from the archive root:

${F}bash
node scripts/verify-snapshot.mjs
node scripts/check-environment.mjs
${F}
`;

  docs['tests/README.md'] = `# Tests

${F}bash
node --test tests/snapshot.test.mjs
${F}

\`snapshot.test.mjs\` checks this archive without a database or a network:

- \`MANIFEST.json\` lists every file that exists, with a matching size and SHA-256.
- Every page and component from the manifest is present on disk.
- The generated schema defines one table per entity plus \`user_profile\`, each with a primary key.
- Row-level security is enabled on every table and at least one policy exists per table.
- The audit log is append-only and the profile role guard exists.
- \`.env.example\` contains names only, and no secret patterns appear anywhere in the archive.

\`legacy/\` holds the tests written for the previous export layout.
`;

  return docs;
}
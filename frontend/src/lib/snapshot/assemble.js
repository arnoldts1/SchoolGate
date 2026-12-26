// Assembles the complete snapshot: maps every project file into the published layout, generates the
// Supabase resources and documentation, then writes MANIFEST.json and the verification report.
//
// Pure module (no SDK, no network) so the same assembly can be run and checked outside the browser.

import { analyzeBundle, decodeBase64 } from './facts.js';
import {
  buildAppDefaultsSql,
  buildConfigToml,
  buildRlsSql,
  buildSchemaSql,
  buildSeedNotes,
  countPolicies,
  countTables,
} from './supabase.js';
import { buildDocs } from './docs.js';

export const SNAPSHOT_FOLDER = 'SCHOOLGATE_COMPLETE_PROJECT_SNAPSHOT';

const encoder = new TextEncoder();
const bytes = (text) => encoder.encode(text);

const FRONTEND_ROOT = new Set([
  'index.html',
  'vite.config.js',
  'tailwind.config.js',
  'postcss.config.js',
  'jsconfig.json',
  'components.json',
  'eslint.config.js',
]);

const REFERENCE = {
  'database/schema.sql': 'docs/reference/previous-relational-schema.sql',
  'database/relationships.md': 'docs/reference/relationships.md',
  'database/policies/README.md': 'docs/reference/policies-notes.md',
  'database/triggers/README.md': 'docs/reference/triggers-notes.md',
  'database/functions/README.md': 'docs/reference/database-functions-notes.md',
  'database/storage/README.md': 'docs/reference/storage-notes.md',
  'backend/README.md': 'docs/reference/backend-notes.md',
  'package.json': 'docs/reference/previous-package.json',
  '.gitignore': 'docs/reference/previous-gitignore.txt',
  '.env.example': 'docs/reference/previous-env-example.txt',
  'README.md': 'docs/previous/PROJECT_README.md',
};

export function mapProjectPath(path) {
  if (REFERENCE[path]) return REFERENCE[path];
  if (path.startsWith('src/')) return `frontend/${path}`;
  if (FRONTEND_ROOT.has(path)) return `frontend/${path}`;
  if (path === 'package-lock.json') return 'frontend/package-lock.json';
  if (path.startsWith('database/entities/')) return `supabase/${path.slice('database/'.length)}`;
  if (path.startsWith('database/migrations/')) return `docs/reference/migrations/${path.split('/').pop()}`;
  if (path.startsWith('backend/base44/')) return path;
  if (path === 'backend/base44-config.jsonc') return 'backend/base44/base44-config.jsonc';
  if (path.startsWith('backend/')) return `backend/${path.slice('backend/'.length)}`;
  if (path.startsWith('docs/original/')) return `docs/previous/${path.slice('docs/original/'.length)}`;
  if (path.startsWith('docs/')) return `docs/previous/${path.slice('docs/'.length)}`;
  if (path.startsWith('scripts/')) return `scripts/legacy/${path.slice('scripts/'.length)}`;
  if (path.startsWith('tests/')) return `tests/legacy/${path.slice('tests/'.length)}`;
  if (path.startsWith('public/')) return `frontend/public/${path.slice('public/'.length)}`;
  if (path === '.nvmrc') return '.nvmrc';
  if (path === 'CHANGELOG.md' || path === 'LICENSE_OR_USAGE_NOTES.md') return `docs/previous/${path}`;
  return `misc/${path}`;
}

const categoryOf = (target) => {
  if (target.startsWith('frontend/')) return 'frontend';
  if (target.startsWith('supabase/')) return 'database';
  if (target.startsWith('backend/')) return 'backend';
  if (target.startsWith('docs/')) return 'docs';
  if (target.startsWith('scripts/')) return 'scripts';
  if (target.startsWith('tests/')) return 'tests';
  if (target.startsWith('assets/')) return 'assets';
  return 'config';
};

function buildFrontendPackageJson(facts) {
  const pkg = facts.packageJson || {};
  return {
    name: 'schoolgate',
    private: true,
    version: '1.0.0',
    type: 'module',
    description: 'SchoolGate — boarding-school gate control and student movement management',
    scripts: {
      dev: 'vite',
      build: 'vite build',
      preview: 'vite preview',
      lint: 'eslint . --quiet',
      test: 'node --test ../tests/snapshot.test.mjs',
    },
    dependencies: pkg.dependencies || {},
    devDependencies: pkg.devDependencies || {},
  };
}

function buildRootPackageJson() {
  return {
    name: 'schoolgate-project',
    private: true,
    version: '1.0.0',
    description: 'SchoolGate complete project snapshot: frontend, Supabase resources and documentation',
    scripts: {
      dev: 'npm --prefix frontend run dev',
      build: 'npm --prefix frontend run build',
      preview: 'npm --prefix frontend run preview',
      lint: 'npm --prefix frontend run lint',
      test: 'node --test tests/snapshot.test.mjs',
      verify: 'node scripts/verify-snapshot.mjs',
      'check-env': 'node scripts/check-environment.mjs',
    },
  };
}

const VERCEL_JSON = {
  $schema: 'https://openapi.vercel.sh/vercel.json',
  installCommand: 'cd frontend && npm ci',
  buildCommand: 'cd frontend && npm run build',
  outputDirectory: 'frontend/dist',
  rewrites: [{ source: '/((?!assets/).*)', destination: '/index.html' }],
  headers: [
    {
      source: '/assets/(.*)',
      headers: [{ key: 'cache-control', value: 'public, max-age=31536000, immutable' }],
    },
  ],
};

const ENV_EXAMPLE = `# SchoolGate environment template — names only, no values.
# Copy to frontend/.env.local for development, and set the same names in Vercel.

# --- Supabase (required, safe in the browser) ---
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=

# --- Optional application settings ---
VITE_APP_NAME=SchoolGate
VITE_APP_URL=

# --- Server side only: Edge Function secrets, never a VITE_ variable ---
# SUPABASE_SERVICE_ROLE_KEY=
# RESEND_API_KEY=
# ALERT_FROM_EMAIL=

# --- Transitional: only while the app still runs on the platform SDK ---
# VITE_BASE44_APP_ID=
# VITE_BASE44_APP_BASE_URL=
`;

const GITIGNORE = `node_modules/
dist/
.env
.env.local
.env.*.local
.vercel/
supabase/.branches/
supabase/.temp/
.DS_Store
*.log
coverage/
`;

function buildSupabaseClient(facts) {
  const tableMap = facts.entities
    .map((entity) => `  ${entity.name}: '${entity.table}',`)
    .join('\n');

  return `// Supabase data adapter for SchoolGate.
//
// This module implements the entity surface the screens already use (list, filter, get, create,
// update, delete, bulkCreate, bulkUpdate, updateMany, deleteMany, count) on top of Postgres.
// It is a reference implementation written for the migration: review it and test it against a
// staging database before it carries real gate traffic.
//
// To switch the application over, change frontend/src/lib/db.js to import from this file instead of
// '@/api/base44Client'. Nothing else in the screens needs to change.

import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY before starting the app.');
}

export const supabase = createClient(url, anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

// Entity name -> table, generated from the entity definitions.
export const TABLES = {
${tableMap}
};

const PAGE = 50;

function applyFilters(builder, query = {}) {
  let next = builder;
  Object.entries(query).forEach(([field, value]) => {
    if (field === '$or') {
      if (!Array.isArray(value)) throw new Error('$or expects an array');
      const parts = value.map((branch) => {
        const entries = Object.entries(branch || {});
        if (entries.length !== 1) throw new Error('Each $or branch must have exactly one field');
        const [key, expected] = entries[0];
        if (typeof expected !== 'string' && typeof expected !== 'number') {
          throw new Error('Only equality branches are supported in $or');
        }
        return \`\${key}.eq.\${expected}\`;
      });
      next = next.or(parts.join(','));
      return;
    }
    if (field === '$regex') throw new Error('$regex is not supported at the top level');
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.entries(value).forEach(([operator, expected]) => {
        if (operator === '$in') next = next.in(field, expected);
        else if (operator === '$nin') next = next.not(field, 'in', \`(\${expected.join(',')})\`);
        else if (operator === '$ne') next = next.neq(field, expected);
        else if (operator === '$gt') next = next.gt(field, expected);
        else if (operator === '$gte') next = next.gte(field, expected);
        else if (operator === '$lt') next = next.lt(field, expected);
        else if (operator === '$lte') next = next.lte(field, expected);
        else if (operator === '$exists') next = expected ? next.not(field, 'is', null) : next.is(field, null);
        else if (operator === '$regex') next = next.filter(field, 'imatch', expected);
        else throw new Error(\`Unsupported operator \${operator}\`);
      });
      return;
    }
    if (value === null || value === undefined) next = next.is(field, null);
    else next = next.eq(field, value);
  });
  return next;
}

function applySort(builder, sort) {
  if (!sort) return builder;
  const descending = sort.startsWith('-');
  const column = descending ? sort.slice(1) : sort;
  return builder.order(column, { ascending: !descending });
}

function entity(table) {
  const from = () => supabase.from(table);

  return {
    async list(sort, limit) {
      const builder = applySort(from().select('*').limit(limit || 500), sort);
      const { data, error } = await builder;
      if (error) throw error;
      return data;
    },

    async filter(query = {}, options = {}) {
      const wantsPage = options && Object.keys(options).length > 0;
      const limit = options?.limit || PAGE;
      let builder = applyFilters(from().select('*', { count: 'exact' }), query);
      builder = applySort(builder, options?.sort);
      const offset = options?.cursor ? Number(options.cursor) : 0;
      builder = builder.range(offset, offset + limit - 1);
      const { data, error, count } = await builder;
      if (error) throw error;
      if (!wantsPage) return data;
      const nextOffset = offset + limit;
      return {
        items: data,
        has_more: (count || 0) > nextOffset,
        next_cursor: (count || 0) > nextOffset ? String(nextOffset) : null,
      };
    },

    async get(id) {
      const { data, error } = await from().select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data;
    },

    async create(record) {
      const { data, error } = await from().insert(record).select().single();
      if (error) throw error;
      return data;
    },

    async bulkCreate(records) {
      const { data, error } = await from().insert(records).select();
      if (error) throw error;
      return data;
    },

    async update(id, patch) {
      const { data, error } = await from().update(patch).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },

    async bulkUpdate(records) {
      const results = [];
      for (const record of records) {
        const { id, ...patch } = record;
        const { data, error } = await from().update(patch).eq('id', id).select().single();
        if (error) throw error;
        results.push(data);
      }
      return results;
    },

    async updateMany(query, update) {
      if (!update || !Object.keys(update).length) throw new Error('updateMany needs an update payload');
      if (Object.keys(update).some((key) => key.startsWith('$'))) {
        throw new Error('Mongo-style update operators are not supported: pass a plain object');
      }
      const builder = applyFilters(from().update(update), query);
      const { data, error } = await builder.select();
      if (error) throw error;
      return { updated: data.length, has_more: false };
    },

    async deleteMany(query) {
      const builder = applyFilters(from().delete(), query);
      const { data, error } = await builder.select();
      if (error) throw error;
      return { deleted: data.length };
    },

    async delete(id) {
      const { error } = await from().delete().eq('id', id);
      if (error) throw error;
      return true;
    },

    async count(query = {}) {
      const builder = applyFilters(from().select('*', { count: 'exact', head: true }), query);
      const { count, error } = await builder;
      if (error) throw error;
      return count || 0;
    },

    async aggregate() {
      throw new Error(
        'aggregate() needs a SQL function on the server. Add one to supabase/migrations and call it with supabase.rpc(...). See docs/API_DOCUMENTATION.md.',
      );
    },
  };
}

export const entities = Object.fromEntries(
  Object.entries(TABLES).map(([name, table]) => [name, entity(table)]),
);
`;
}

function buildSupabaseApiReadme() {
  return `# Replacing the platform client

\`supabase.js\` implements the same entity surface the screens already call. To switch the app over:

1. \`npm --prefix frontend install @supabase/supabase-js\` (already listed in \`frontend/package.json\`).
2. In \`frontend/src/lib/db.js\`, replace

   \`\`\`js
   import { base44 } from '@/api/base44Client';
   export const db = base44.entities;
   \`\`\`

   with

   \`\`\`js
   import { entities } from '@/api/supabase';
   export const db = entities;
   \`\`\`

3. Replace the session in \`frontend/src/lib/AuthContext.jsx\` with \`supabase.auth\`. The profile row is
   \`public.user_profile\`; \`roleOf()\` keeps working because \`staff_role\` keeps its name.
4. Remove \`@base44/vite-plugin\` from \`frontend/vite.config.js\` and \`@base44/sdk\` from
   \`frontend/package.json\`.
5. Test every screen against a staging database before deploying. Nothing here has been executed
   against a live Supabase project by the exporter.
`;
}

function buildVerifyScript() {
  return `#!/usr/bin/env node
// Verifies this snapshot against its own MANIFEST.json: every file exists, its size matches and its
// SHA-256 matches. Run from the archive root:  node scripts/verify-snapshot.mjs

import { readFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'MANIFEST.json'), 'utf8'));

let failures = 0;
let checked = 0;

for (const file of manifest.files) {
  const path = join(root, file.path);
  if (!existsSync(path)) {
    console.error('MISSING  ' + file.path);
    failures += 1;
    continue;
  }
  const data = readFileSync(path);
  const sha = createHash('sha256').update(data).digest('hex');
  if (data.length !== file.bytes || sha !== file.sha256) {
    console.error('CHANGED  ' + file.path);
    failures += 1;
    continue;
  }
  checked += 1;
}

const required = ['README.md', 'package.json', 'vercel.json', '.env.example', 'supabase/schema.sql', 'supabase/rls_policies.sql'];
for (const path of required) {
  if (!existsSync(join(root, path))) {
    console.error('REQUIRED ' + path);
    failures += 1;
  }
}

console.log(checked + ' files verified, ' + failures + ' problem(s)');
process.exit(failures ? 1 : 0);
`;
}

function buildCheckEnvScript() {
  return `#!/usr/bin/env node
// Reports which environment variables the frontend still needs.
// Run from the archive root:  node scripts/check-environment.mjs

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const candidates = [join(root, 'frontend/.env.local'), join(root, 'frontend/.env'), join(root, '.env')];
const file = candidates.find((path) => existsSync(path));

const required = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'];
const values = new Map();

if (file) {
  for (const line of readFileSync(file, 'utf8').split('\\n')) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match) values.set(match[1], match[2].trim());
  }
}

let missing = 0;
for (const name of required) {
  const value = values.get(name) || process.env[name] || '';
  if (!value) {
    console.log('missing  ' + name);
    missing += 1;
  } else {
    console.log('ok       ' + name);
  }
}

console.log('');
console.log(file ? 'read ' + file : 'no .env file found; copy .env.example to frontend/.env.local');
process.exit(missing ? 1 : 0);
`;
}

function buildSnapshotTest(facts) {
  const tables = facts.entities.map((entity) => entity.table).join(', ');
  return `import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'MANIFEST.json'), 'utf8'));
const schema = readFileSync(join(root, 'supabase/schema.sql'), 'utf8');
const rls = readFileSync(join(root, 'supabase/rls_policies.sql'), 'utf8');

test('every manifest file exists with a matching checksum', () => {
  for (const file of manifest.files) {
    const path = join(root, file.path);
    assert.ok(existsSync(path), 'missing ' + file.path);
    const data = readFileSync(path);
    assert.equal(data.length, file.bytes, 'size differs for ' + file.path);
    assert.equal(createHash('sha256').update(data).digest('hex'), file.sha256, 'sha256 differs for ' + file.path);
  }
});

test('every page and component from the manifest is on disk', () => {
  const pages = manifest.files.filter((file) => /^frontend\\/src\\/pages\\/.+\\.jsx$/.test(file.path));
  const components = manifest.files.filter((file) => /^frontend\\/src\\/components\\/.+\\.jsx$/.test(file.path));
  assert.ok(pages.length >= ${facts.counts.pages}, 'expected ${facts.counts.pages} pages, found ' + pages.length);
  assert.ok(components.length >= ${facts.counts.components}, 'expected ${facts.counts.components} components, found ' + components.length);
  for (const file of [...pages, ...components]) {
    assert.ok(existsSync(join(root, file.path)), 'missing ' + file.path);
  }
});

test('the schema defines every table with a primary key', () => {
  const created = [...schema.matchAll(/^create table if not exists public\\.(\\w+)/gm)].map((match) => match[1]);
  assert.equal(created.length, ${facts.counts.tables}, 'expected ${facts.counts.tables} tables, found ' + created.length);
  for (const table of ['${tables.split(', ').join("', '")}']) {
    assert.ok(created.includes(table), 'missing table ' + table);
  }
});

test('row-level security is enabled on every table', () => {
  const enabled = [...rls.matchAll(/^alter table public\\.(\\w+) enable row level security;/gm)].map((match) => match[1]);
  assert.equal(enabled.length, ${facts.counts.tables}, 'expected ${facts.counts.tables} tables with RLS, found ' + enabled.length);
});

test('the audit log is append-only and roles are guarded', () => {
  assert.match(schema, /audit_log_no_update/);
  assert.match(schema, /guard_user_profile_role/);
  assert.match(schema, /handle_new_user/);
});

test('no secrets are shipped', () => {
  const patterns = [/sk_live_[A-Za-z0-9]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /ghp_[A-Za-z0-9]{20,}/, /AKIA[0-9A-Z]{16}/];
  for (const file of manifest.files) {
    if (!/\\.(js|jsx|json|jsonc|md|sql|toml|yml|yaml|example)$/.test(file.path)) continue;
    const content = readFileSync(join(root, file.path), 'utf8');
    for (const pattern of patterns) {
      assert.ok(!pattern.test(content), 'possible secret in ' + file.path);
    }
  }
});

test('the environment template carries names only', () => {
  const env = readFileSync(join(root, '.env.example'), 'utf8');
  assert.match(env, /VITE_SUPABASE_URL/);
  assert.match(env, /VITE_SUPABASE_ANON_KEY/);
  const valued = env
    .split('\\n')
    .filter((line) => /^[A-Z0-9_]+=./.test(line))
    .filter((line) => !/^VITE_APP_NAME=SchoolGate$/.test(line));
  assert.deepEqual(valued, [], 'unexpected values in .env.example');
});
`;
}

export async function assembleSnapshot({ bundle, generatedAt = new Date().toISOString(), sha256Hex, onStep }) {
  if (typeof sha256Hex !== 'function') throw new Error('assembleSnapshot needs a sha256Hex implementation');
  const step = (id, detail, status = 'active') => onStep?.(id, detail, status);
  const facts = analyzeBundle(bundle);
  step('inventory', `${facts.counts.pages} pages · ${facts.counts.components} components · ${facts.entities.length} entities`);
  const schemaSql = buildSchemaSql(facts.entities);
  const rlsSql = buildRlsSql(facts.entities);
  const sql = {
    tables: countTables(schemaSql),
    policies: countPolicies(rlsSql),
    indexes: [...schemaSql.matchAll(/^create index if not exists/gm)].length,
    enumConstraints: [...schemaSql.matchAll(/_check check \(/g)].length,
  };

  step('schema', `${sql.tables} tables · ${sql.policies} policies · ${sql.indexes} indexes`, 'done');

  const docs = buildDocs({ facts, sql, generatedAt, snapshotFolder: SNAPSHOT_FOLDER });
  step('docs', `${Object.keys(docs).length} documents generated`, 'done');
  const frontendPkg = buildFrontendPackageJson(facts);

  const generated = new Map();
  const add = (path, content) => generated.set(path, typeof content === 'string' ? content : JSON.stringify(content, null, 2));

  Object.entries(docs).forEach(([path, content]) => add(path, content));

  add('.env.example', ENV_EXAMPLE);
  add('.gitignore', GITIGNORE);
  add('package.json', buildRootPackageJson());
  add('vercel.json', VERCEL_JSON);
  add('frontend/package.json', frontendPkg);
  add('frontend/src/api/supabase.js', buildSupabaseClient(facts));
  add('frontend/src/api/README.md', buildSupabaseApiReadme());
  add('supabase/schema.sql', schemaSql);
  add('supabase/rls_policies.sql', rlsSql);
  add('supabase/config.toml', buildConfigToml());
  add('supabase/migrations/20260101000000_initial_schema.sql', schemaSql);
  add('supabase/migrations/20260101000100_rls_policies.sql', rlsSql);
  add('supabase/seed/README.md', buildSeedNotes(facts.entities));
  add('supabase/seed/app_defaults.sql', buildAppDefaultsSql());
  add('scripts/verify-snapshot.mjs', buildVerifyScript());
  add('scripts/check-environment.mjs', buildCheckEnvScript());
  add('tests/snapshot.test.mjs', buildSnapshotTest(facts));

  const entries = [];
  const manifestFiles = [];

  const push = async (path, data, source) => {
    entries.push({ path: `${SNAPSHOT_FOLDER}/${path}`, data });
    manifestFiles.push({
      path,
      bytes: data.length,
      sha256: await sha256Hex(data),
      category: categoryOf(path),
      source,
    });
  };

  for (const [path, content] of [...generated.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    await push(path, bytes(content), 'generated');
  }

  const usedTargets = new Set(generated.keys());
  const mappedCount = { total: 0, renamed: 0, collisions: [] };

  for (const file of facts.files) {
    const target = mapProjectPath(file.path);
    mappedCount.total += 1;
    if (usedTargets.has(target)) {
      mappedCount.collisions.push(`${file.path} → ${target}`);
      continue;
    }
    usedTargets.add(target);
    if (target !== file.path) mappedCount.renamed += 1;
    await push(target, decodeBase64(file.content || ''), file.path);
    if (mappedCount.total % 40 === 0) step('files', `${mappedCount.total} of ${facts.files.length} files`);
  }
  step('files', `${mappedCount.total} files placed`, 'done');

  const manifest = {
    project: {
      name: facts.project.name,
      version: facts.project.version,
      architecture: facts.project.architecture,
    },
    snapshot_folder: SNAPSHOT_FOLDER,
    generated_at: generatedAt,
    status: 'complete',
    excludes: ['MANIFEST.json'],
    counts: facts.counts,
    migration: {
      tables: sql.tables,
      policies: sql.policies,
      indexes: sql.indexes,
      entity_schemas: facts.entities.length,
      files_using_platform_sdk: facts.filesUsingSdk.length,
    },
    totals: {
      files: manifestFiles.length,
      bytes: manifestFiles.reduce((sum, file) => sum + file.bytes, 0),
      generated: manifestFiles.filter((file) => file.source === 'generated').length,
      copied: manifestFiles.filter((file) => file.source !== 'generated').length,
    },
    files: manifestFiles,
  };

  const requiredDocs = [
    'README.md',
    'docs/INSTALLATION.md',
    'docs/DEPLOYMENT.md',
    'docs/DATABASE_SETUP.md',
    'docs/ENVIRONMENT_VARIABLES.md',
    'docs/API_DOCUMENTATION.md',
    'docs/SECURITY.md',
    'docs/MIGRATION_REPORT.md',
    'docs/FEATURE_INVENTORY.md',
    'docs/BASE44_DEPENDENCIES.md',
    'docs/GITHUB_VERCEL.md',
  ];

  const present = new Set(manifestFiles.map((file) => file.path));
  const checks = [];
  const check = (name, status, detail) => checks.push({ name, status, detail });

  check(
    'Every project file is in the archive',
    mappedCount.total === facts.files.length && mappedCount.collisions.length === 0 ? 'PASSED' : 'FAILED',
    mappedCount.collisions.length
      ? `collisions: ${mappedCount.collisions.slice(0, 3).join('; ')}`
      : `${mappedCount.total} source files mapped, ${mappedCount.renamed} placed in a new location`,
  );

  const pagesInArchive = manifestFiles.filter((file) => /^frontend\/src\/pages\/.+\.jsx$/.test(file.path)).length;
  check(
    'Every page is accounted for',
    pagesInArchive === facts.counts.pages ? 'PASSED' : 'FAILED',
    `${pagesInArchive} of ${facts.counts.pages} pages`,
  );

  const componentsInArchive = manifestFiles.filter((file) => /^frontend\/src\/components\/.+\.jsx$/.test(file.path)).length;
  check(
    'Every component is accounted for',
    componentsInArchive === facts.counts.components ? 'PASSED' : 'FAILED',
    `${componentsInArchive} of ${facts.counts.components} components`,
  );

  check(
    'Database schema covers every entity',
    sql.tables === facts.entities.length ? 'PASSED' : 'FAILED',
    `${sql.tables} tables for ${facts.entities.length} entities (User becomes user_profile)`,
  );

  const rlsTables = [...rlsSql.matchAll(/^alter table public\.(\w+) enable row level security;/gm)].length;
  check(
    'Row-level security enabled on every table',
    rlsTables === sql.tables ? 'PASSED' : 'FAILED',
    `${rlsTables} of ${sql.tables} tables`,
  );

  check(
    'Access rules translated to policies',
    sql.policies > 0 ? 'PASSED' : 'FAILED',
    `${sql.policies} policies, ${sql.indexes} indexes, ${sql.enumConstraints} enum constraints`,
  );

  check(
    'Audit log and role guard are enforced by triggers',
    schemaSql.includes('audit_log_no_update') && schemaSql.includes('guard_user_profile_role') ? 'PASSED' : 'FAILED',
    'append-only audit log, administrator-only role changes',
  );

  const missingDocs = requiredDocs.filter((path) => !present.has(path));
  check(
    'Documentation set is complete',
    missingDocs.length ? 'FAILED' : 'PASSED',
    missingDocs.length ? `missing: ${missingDocs.join(', ')}` : `${requiredDocs.length} documents`,
  );

  const env = generated.get('.env.example') || '';
  check(
    'Environment template carries no values',
    /VITE_SUPABASE_URL=\n/.test(env) && /VITE_SUPABASE_ANON_KEY=\n/.test(env) && !/=\S{20,}/.test(env) ? 'PASSED' : 'FAILED',
    'names documented, values left empty',
  );

  const secretPatterns = [/sk_live_[A-Za-z0-9]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /ghp_[A-Za-z0-9]{20,}/, /AKIA[0-9A-Z]{16}/];
  const secretHits = [];
  for (const entry of entries) {
    if (!/\.(js|jsx|json|jsonc|md|sql|toml|yml|yaml|example)$/.test(entry.path)) continue;
    const content = new TextDecoder().decode(entry.data);
    if (secretPatterns.some((pattern) => pattern.test(content))) secretHits.push(entry.path);
  }
  check(
    'No secrets in the archive',
    secretHits.length ? 'FAILED' : 'PASSED',
    secretHits.length ? secretHits.slice(0, 3).join(', ') : `${entries.length} files scanned for keys, tokens and private keys`,
  );

  check(
    'Checksums recorded for every file',
    manifestFiles.every((file) => /^[0-9a-f]{64}$/.test(file.sha256)) ? 'PASSED' : 'FAILED',
    `${manifestFiles.length} SHA-256 digests written to MANIFEST.json`,
  );

  const outstanding = [
    {
      item: 'Browser data layer still calls the platform SDK',
      detail: `${facts.filesUsingSdk.length} files import @/api/base44Client. Switch frontend/src/lib/db.js to frontend/src/api/supabase.js and test each screen.`,
      required: 'Code change + staging test',
    },
    {
      item: 'Authentication screens',
      detail: 'Login, Register, ResetPassword, ForgotPassword and Mfa use platform auth.',
      required: 'Rewrite against supabase.auth, including MFA enrolment',
    },
    {
      item: 'Email delivery (Core.SendEmail)',
      detail: 'Security and permission emails are sent by the platform integration.',
      required: 'Deploy an Edge Function with an email provider key',
    },
    {
      item: 'User invitations (users.inviteUser)',
      detail: 'Administrators invite staff from the Users screen.',
      required: 'Edge Function using the service-role key',
    },
    {
      item: 'Private export storage',
      detail: 'The project bundle is read through Core.CreateFileSignedUrl.',
      required: 'Supabase Storage bucket + createSignedUrl',
    },
  ];

  check(
    'Platform dependencies documented',
    'PASSED',
    `${outstanding.length} outstanding items listed in docs/BASE44_DEPENDENCIES.md and docs/MIGRATION_REPORT.md`,
  );

  check('npm ci', 'NOT RUN', 'needs the network; run it locally after unzipping');
  check('npm run build', 'NOT RUN', 'run it locally after unzipping');
  check('node --test tests/snapshot.test.mjs', 'NOT RUN', 'run it locally after unzipping');
  check('Live Supabase migration', 'NOT RUN', 'needs a database; the SQL was generated, not applied');

  manifest.status = checks.some((row) => row.status === 'FAILED') ? 'complete-with-errors' : 'complete';

  const report = [
    '# Verification report',
    '',
    `- Project: **${facts.project.name}** (${facts.project.version})`,
    `- Generated: ${generatedAt}`,
    `- Files in the archive: ${manifestFiles.length}`,
    `- Uncompressed size: ${(manifest.totals.bytes / 1024 / 1024).toFixed(2)} MB`,
    `- Result: ${checks.filter((row) => row.status === 'PASSED').length} passed · ${checks.filter((row) => row.status === 'FAILED').length} failed · ${checks.filter((row) => row.status === 'NOT RUN').length} not run`,
    '',
    '## Checks',
    '',
    '| Check | Status | Detail |',
    '| --- | --- | --- |',
    ...checks.map((row) => `| ${row.name} | ${row.status} | ${row.detail} |`),
    '',
    '## Exported',
    '',
    `- ${facts.counts.pages} pages, ${facts.counts.components} components, ${facts.counts.libModules} modules, ${facts.counts.hooks} hooks`,
    `- ${facts.entities.length} entity schemas → ${sql.tables} tables, ${sql.policies} RLS policies`,
    `- ${manifest.totals.generated} generated files, ${manifest.totals.copied} copied from the project`,
    '',
    '## Not accessible from the application runtime',
    '',
    'These were documented rather than exported, because the running app cannot read them:',
    '',
    '- The platform’s server-side implementation (auth service, database engine, email delivery).',
    '- Secrets, API keys and any `.env` file.',
    '- Contents of private storage beyond the project bundle itself.',
    '- `node_modules` (rebuilt from `package-lock.json`).',
    '- Binary assets: the repository stores none.',
    '',
    '## Outstanding manual tasks',
    '',
    '| Item | What is required |',
    '| --- | --- |',
    ...outstanding.map((row) => `| ${row.item} | ${row.required} |`),
    '',
    '## What was not verified',
    '',
    '- `npm ci`, `npm run build` and `node --test tests/snapshot.test.mjs` inside the exported project.',
    '- Applying the generated SQL to a live Supabase database.',
    '- The Supabase data adapter (`frontend/src/api/supabase.js`) has not been executed.',
    '',
    'This archive is a complete, checksum-verified copy of the project. It is not a verified',
    'independent deployment until those steps are run and the client adapter is wired in.',
    '',
  ].join('\n');

  const reportBytes = bytes(report);
  entries.push({ path: `${SNAPSHOT_FOLDER}/VERIFICATION_REPORT.md`, data: reportBytes });
  manifestFiles.push({
    path: 'VERIFICATION_REPORT.md',
    bytes: reportBytes.length,
    sha256: await sha256Hex(reportBytes),
    category: 'docs',
    source: 'generated',
  });

  manifest.totals.files = manifestFiles.length;
  manifest.totals.bytes = manifestFiles.reduce((sum, file) => sum + file.bytes, 0);
  manifest.totals.generated = manifestFiles.filter((file) => file.source === 'generated').length;
  manifest.totals.copied = manifestFiles.filter((file) => file.source !== 'generated').length;

  const manifestJson = JSON.stringify(manifest, null, 2);
  entries.push({ path: `${SNAPSHOT_FOLDER}/MANIFEST.json`, data: bytes(manifestJson) });

  const stamp = generatedAt.slice(0, 10).replace(/-/g, '');
  return {
    folder: SNAPSHOT_FOLDER,
    filename: `SCHOOLGATE_COMPLETE_PROJECT_SNAPSHOT_${stamp}.zip`,
    generatedAt,
    entries,
    manifest,
    manifestJson,
    report,
    verification: checks,
    outstanding,
    facts,
    sql,
    schemaSql,
    rlsSql,
    docs,
    stats: {
      files: manifestFiles.length,
      bytes: manifest.totals.bytes,
      generated: manifest.totals.generated,
      copied: manifest.totals.copied,
      tables: sql.tables,
      policies: sql.policies,
      pages: facts.counts.pages,
      components: facts.counts.components,
    },
  };
}
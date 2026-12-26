import { supabase, entities } from '@/api/supabase';
import { list } from '@/lib/db';
import { writeAudit } from '@/lib/audit';
import {
  base64ToBytes,
  bytesToText,
  createZip,
  formatBytes,
  readZipEntries,
  sha256Hex,
} from '@/lib/zipWriter';

export const PROJECT_FOLDER = 'BOARDING_NFC_SYSTEM';

export const EXPORT_OPTIONS = [
  {
    id: 'source',
    label: 'Complete Source Code',
    hint: 'Every application file: React sources, configs, scripts and tests. No database resources, no documentation.',
    includes: { database: 'none', docs: false, data: false },
  },
  {
    id: 'schema',
    label: 'Source Code + Database Schema',
    hint: 'Adds the entity definitions, the relational schema and the relationship map.',
    includes: { database: 'schema', docs: false, data: false },
  },
  {
    id: 'migrations',
    label: 'Source Code + Database Schema + Migration Files',
    hint: 'Adds the ordered SQL migrations, including the access-rule migration.',
    includes: { database: 'full', docs: false, data: false },
  },
  {
    id: 'full',
    label: 'Complete Project + Documentation',
    hint: 'Everything: sources, the full database resources and the complete documentation set.',
    includes: { database: 'full', docs: true, data: false },
  },
  {
    id: 'data',
    label: 'Complete Project + Authorized Data Backup',
    hint: 'The complete project plus a JSON backup of the live records. Needs explicit confirmation.',
    includes: { database: 'full', docs: true, data: true },
  },
];

export const DEFAULT_OPTION_ID = 'full';

export const optionById = (id) => EXPORT_OPTIONS.find((option) => option.id === id) || EXPORT_OPTIONS[3];

const STEP_LABELS = {
  manifest: 'Preparing project manifest',
  source: 'Collecting source files',
  frontend: 'Collecting frontend modules',
  backend: 'Collecting backend functions',
  database: 'Preparing database schemas',
  migrations: 'Collecting migration files',
  storage: 'Preparing storage definitions',
  env: 'Preparing environment templates',
  docs: 'Generating documentation',
  data: 'Reading authorised data backup',
  report: 'Building export manifest and checksums',
  zip: 'Creating ZIP archive',
  verify: 'Verifying archive integrity',
};

const COLLECTION_STEPS = ['source', 'frontend', 'backend', 'database', 'migrations', 'storage', 'env', 'docs'];

const DATA_COLLECTIONS = [
  'Student',
  'RfidCard',
  'StudentPermission',
  'MovementRecord',
  'ScanEvent',
  'SecurityAlert',
  'Checkpoint',
  'AuditLog',
  'Notification',
  'NotificationSetting',
  'AppSetting',
  'User',
];

const SECRET_PATTERNS = [
  /sk_live_[A-Za-z0-9]{10,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /ghp_[A-Za-z0-9]{20,}/,
  /AKIA[0-9A-Z]{16}/,
  /xox[baprs]-[A-Za-z0-9-]{10,}/,
];

export function stepsForOption(option) {
  const ids = ['manifest', 'source', 'frontend', 'backend'];
  if (option.includes.database !== 'none') ids.push('database');
  if (option.includes.database === 'full') ids.push('migrations', 'storage');
  ids.push('env');
  if (option.includes.docs) ids.push('docs');
  if (option.includes.data) ids.push('data');
  ids.push('report', 'zip', 'verify');
  return ids.map((id) => ({ id, label: STEP_LABELS[id] }));
}

function includeFile(file, includes) {
  if (file.category === 'database') {
    if (includes.database === 'none') return false;
    if (includes.database === 'schema') {
      return (
        file.path === 'database/schema.sql' ||
        file.path === 'database/relationships.md' ||
        file.path.startsWith('database/entities/')
      );
    }
    return true;
  }
  if (file.category === 'docs') return includes.docs;
  return true;
}

function stepForFile(file) {
  if (file.category === 'frontend') return 'frontend';
  if (file.category === 'backend') return 'backend';
  if (file.category === 'docs') return 'docs';
  if (file.category === 'database') {
    if (file.path.startsWith('database/migrations/')) return 'migrations';
    if (file.path.startsWith('database/storage/')) return 'storage';
    return 'database';
  }
  if (file.path === '.env.example') return 'env';
  return 'source';
}

const stamp = (date) => date.toISOString().slice(0, 10);

async function fetchStoredJson(fileUri) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.storage
    .from('project-snapshots')
    .createSignedUrl(fileUri, 600);
  if (error) throw error;
  const signedUrl = data?.signedUrl;
  if (!signedUrl) throw new Error('Supabase did not return a signed snapshot URL.');
  const response = await fetch(signedUrl);
  if (!response.ok) throw new Error(`Storage returned ${response.status} for the project bundle.`);
  return response.json();
}

export async function loadExportSource() {
  const rows = await list(entities.ExportArtifact, {}, { sort: '-created_date', limit: 1 });
  const artifact = rows[0] || null;
  if (!artifact) return { artifact: null, manifest: null };
  const manifest = await fetchStoredJson(artifact.manifest_uri);
  return { artifact, manifest };
}

function redactRecord(record) {
  const clean = {};
  Object.entries(record || {}).forEach(([key, value]) => {
    if (/password|token|secret|api[_-]?key|private[_-]?key/i.test(key)) return;
    clean[key] = value;
  });
  return clean;
}

function normalizePath(path) {
  const parts = [];
  path.split('/').forEach((part) => {
    if (!part || part === '.') return;
    if (part === '..') parts.pop();
    else parts.push(part);
  });
  return parts.join('/');
}

function validateExport({ text, option, fileCount, checksumFailures }) {
  const results = [];
  const push = (name, status, detail) => results.push({ name, status, detail });
  const has = (path) => text.has(path);

  const required = [
    'README.md',
    'package.json',
    'package-lock.json',
    '.env.example',
    'index.html',
    'vite.config.js',
    'tailwind.config.js',
    'postcss.config.js',
    'src/main.jsx',
    'src/App.jsx',
  ];
  const missing = required.filter((path) => !has(path));
  push(
    'Required source files exist',
    missing.length ? 'FAILED' : 'PASSED',
    missing.length ? `missing: ${missing.join(', ')}` : `${required.length} required files present`,
  );

  try {
    const pkg = JSON.parse(text.get('package.json'));
    const scripts = ['dev', 'build', 'preview', 'test', 'verify-export'];
    const absent = scripts.filter((script) => !pkg.scripts?.[script]);
    push(
      'package.json is valid',
      absent.length ? 'FAILED' : 'PASSED',
      absent.length
        ? `missing scripts: ${absent.join(', ')}`
        : `${Object.keys(pkg.dependencies || {}).length} dependencies, ${scripts.length} scripts`,
    );
  } catch (error) {
    push('package.json is valid', 'FAILED', error.message);
  }

  try {
    const lock = JSON.parse(text.get('package-lock.json'));
    const pkg = JSON.parse(text.get('package.json'));
    const locked = Object.keys(lock.packages?.['']?.dependencies || {});
    const drift = Object.keys(pkg.dependencies || {}).filter((name) => !locked.includes(name));
    push(
      'package-lock.json is consistent',
      drift.length ? 'FAILED' : 'PASSED',
      drift.length
        ? `not locked: ${drift.join(', ')}`
        : `lockfileVersion ${lock.lockfileVersion}, ${locked.length} locked dependencies`,
    );
  } catch (error) {
    push('package-lock.json is consistent', 'FAILED', error.message);
  }

  const env = text.get('.env.example') || '';
  const envMissing = ['VITE_BASE44_APP_ID', 'VITE_BASE44_APP_BASE_URL'].filter((key) => !env.includes(key));
  push(
    'Environment variables are documented',
    envMissing.length ? 'FAILED' : 'PASSED',
    envMissing.length ? `missing: ${envMissing.join(', ')}` : 'names documented, no values',
  );

  if (option.includes.database === 'none') {
    push('Database schema and migrations included', 'NOT RUN', 'not requested by this export option');
  } else {
    const schema = text.get('database/schema.sql') || '';
    const tables = [...schema.matchAll(/create table if not exists (\w+)/g)].length;
    const migrations = [...text.keys()].filter((path) => path.startsWith('database/migrations/'));
    push(
      'Database schema and migrations included',
      tables >= 13 && migrations.length >= 2 ? 'PASSED' : 'FAILED',
      `${tables} tables, ${migrations.length} migration file(s)`,
    );
  }

  if (option.includes.docs) {
    const docs = [...text.keys()].filter((path) => path.startsWith('docs/') && path.endsWith('.md'));
    push('Documentation present', docs.length >= 13 ? 'PASSED' : 'FAILED', `${docs.length} documents`);
  } else {
    push('Documentation present', 'NOT RUN', 'not requested by this export option');
  }

  const brokenImports = [];
  for (const [path, content] of text.entries()) {
    if (!/\.(js|jsx)$/.test(path) || !path.startsWith('src/')) continue;
    for (const match of content.matchAll(/from\s+['"](@\/[^'"]+|\.{1,2}\/[^'"]+)['"]/g)) {
      const target = match[1].startsWith('@/')
        ? `src/${match[1].slice(2)}`
        : normalizePath(`${path.split('/').slice(0, -1).join('/')}/${match[1]}`);
      const candidates = [
        target,
        `${target}.js`,
        `${target}.jsx`,
        `${target}.ts`,
        `${target}.tsx`,
        `${target}/index.js`,
        `${target}/index.jsx`,
      ];
      if (!candidates.some((candidate) => text.has(candidate))) brokenImports.push(`${path} → ${match[1]}`);
    }
  }
  push(
    'Internal imports resolve',
    brokenImports.length ? 'FAILED' : 'PASSED',
    brokenImports.length ? brokenImports.slice(0, 4).join('; ') : 'every @/ and relative import resolves',
  );

  const configMissing = ['vite.config.js', 'tailwind.config.js', 'postcss.config.js', 'index.html'].filter(
    (path) => !has(path),
  );
  push(
    'Build configuration present',
    configMissing.length ? 'FAILED' : 'PASSED',
    configMissing.length ? `missing: ${configMissing.join(', ')}` : 'Vite, Tailwind and PostCSS configured',
  );

  const secretHits = [];
  for (const [path, content] of text.entries()) {
    if (SECRET_PATTERNS.some((pattern) => pattern.test(content))) secretHits.push(path);
  }
  if (has('.env')) secretHits.push('.env');
  push(
    'No secrets in the archive',
    secretHits.length ? 'FAILED' : 'PASSED',
    secretHits.length ? secretHits.join(', ') : `scanned ${text.size} files for keys, tokens and private keys`,
  );

  push(
    'Bundle checksums match',
    checksumFailures.length ? 'FAILED' : 'PASSED',
    checksumFailures.length
      ? `${checksumFailures.length} file(s) changed: ${checksumFailures.slice(0, 3).join(', ')}`
      : `${fileCount} files verified against the stored manifest`,
  );

  push('npm ci', 'NOT RUN', 'needs the network; run it locally after unzipping');
  push('npm run build', 'NOT RUN', 'run it locally after unzipping');
  push('npm test', 'NOT RUN', 'run it locally after unzipping');
  push('npm run verify-export', 'NOT RUN', 'run it locally after unzipping');

  return results;
}

function reportMarkdown({ project, option, inventory, validation, checksumFailures, dataBackup }) {
  const categories = {};
  inventory.forEach((file) => {
    const relative = file.path.startsWith(`${PROJECT_FOLDER}/`)
      ? file.path.slice(PROJECT_FOLDER.length + 1)
      : file.path;
    const category = relative.split('/')[0];
    categories[category] = (categories[category] || 0) + 1;
  });

  const lines = [
    '# Export report',
    '',
    `- Project: **${project?.name || 'SchoolGate'}** (${project?.version || 'unknown version'})`,
    `- Export option: **${option.label}**`,
    `- Generated: ${new Date().toISOString()}`,
    `- Files: ${inventory.length}`,
    `- Uncompressed size: ${formatBytes(inventory.reduce((sum, file) => sum + file.bytes, 0))}`,
    '',
    '## What is in this archive',
    '',
    '| Category | Files |',
    '| --- | --- |',
  ];

  Object.entries(categories).forEach(([category, total]) => lines.push(`| \`${category}\` | ${total} |`));

  lines.push('', '## Validation', '', '| Check | Status | Detail |', '| --- | --- | --- |');
  validation.forEach((row) => lines.push(`| ${row.name} | ${row.status} | ${row.detail} |`));

  if (dataBackup.length) {
    lines.push('', '## Data backup', '', '| Collection | Records |', '| --- | --- |');
    dataBackup.forEach((row) => lines.push(`| ${row.name} | ${row.count} |`));
  }

  lines.push(
    '',
    '## Known limitations',
    '',
    '- Authentication, the database and email delivery are platform services. This archive contains the',
    '  schema and the access rules, but the running platform project is still required until you migrate.',
    '- The archive is stored uncompressed (store-only ZIP): unzipping gives exactly the bytes that were hashed.',
    '- `npm ci`, `npm run build` and `npm test` are NOT RUN by the exporter; run them locally.',
    '- The ZIP integrity check runs after this file is written, so its result appears in the app and in the audit log.',
    '',
  );

  if (checksumFailures.length) {
    lines.push(`- ${checksumFailures.length} file(s) did not match the stored checksum and are listed above.`);
  }

  return lines.join('\n');
}

export async function runExport({ artifact, option, user, onStep }) {
  const progress = (id, status, detail) => onStep?.(id, status, detail);
  const encoder = new TextEncoder();

  progress('manifest', 'active', 'Opening the stored project bundle');
  const bundle = await fetchStoredJson(artifact.bundle_uri);
  if (!Array.isArray(bundle?.files) || bundle.files.length === 0) {
    throw new Error('The stored project bundle contains no files.');
  }
  progress('manifest', 'done', `${bundle.files.length} files in the bundle manifest`);

  const order = stepsForOption(option).map((step) => step.id);
  const included = bundle.files.filter((file) => includeFile(file, option.includes));
  const sorted = [...included].sort((a, b) => {
    const delta = order.indexOf(stepForFile(a)) - order.indexOf(stepForFile(b));
    return delta !== 0 ? delta : a.path.localeCompare(b.path);
  });

  const entries = [];
  const text = new Map();
  const counts = new Map();
  const checksumFailures = [];
  let currentStep = null;

  for (const file of sorted) {
    const step = stepForFile(file);
    if (step !== currentStep) {
      currentStep = step;
      progress(step, 'active', '0 files');
    }
    const bytes = base64ToBytes(file.content || '');
    const digest = await sha256Hex(bytes);
    if (digest !== file.sha256) checksumFailures.push(file.path);
    entries.push({ path: `${PROJECT_FOLDER}/${file.path}`, data: bytes });
    text.set(file.path, bytesToText(bytes));
    counts.set(step, (counts.get(step) || 0) + 1);
    progress(step, 'active', `${counts.get(step)} files`);
  }

  COLLECTION_STEPS.filter((id) => order.includes(id)).forEach((id) =>
    progress(id, 'done', `${counts.get(id) || 0} files`),
  );

  const dataBackup = [];
  if (option.includes.data) {
    progress('data', 'active', 'Reading records');
    for (const name of DATA_COLLECTIONS) {
      const rows = await list(entities[name], {}, { limit: 5000, sort: '-created_date' });
      const records = rows.map((row) => redactRecord(row));
      const content = JSON.stringify(
        { entity: name, exported_at: new Date().toISOString(), count: records.length, records },
        null,
        2,
      );
      const path = `export/data-backup/${name}.json`;
      entries.push({ path: `${PROJECT_FOLDER}/${path}`, data: encoder.encode(content) });
      text.set(path, content);
      dataBackup.push({ name, count: records.length });
      progress('data', 'active', `${dataBackup.length}/${DATA_COLLECTIONS.length} collections`);
    }
    progress(
      'data',
      'done',
      `${dataBackup.reduce((sum, row) => sum + row.count, 0)} records from ${dataBackup.length} collections`,
    );
  }

  const inventory = [];
  for (const entry of entries) {
    inventory.push({ path: entry.path, bytes: entry.data.length, sha256: await sha256Hex(entry.data) });
  }

  progress('report', 'active', 'Writing manifest, inventory and report');
  const generatedAt = new Date().toISOString();
  const validation = validateExport({
    text,
    option,
    fileCount: inventory.length,
    checksumFailures,
  });

  const extras = [
    [
      'export/manifest.json',
      JSON.stringify(
        {
          project: bundle.project,
          export_option: { id: option.id, label: option.label },
          generated_at: generatedAt,
          totals: { files: inventory.length, bytes: inventory.reduce((sum, file) => sum + file.bytes, 0) },
          files: inventory,
        },
        null,
        2,
      ),
    ],
    ['export/file-inventory.json', JSON.stringify({ generated_at: generatedAt, files: inventory }, null, 2)],
    ['export/checksums.sha256', inventory.map((file) => `${file.sha256}  ${file.path}`).join('\n')],
    [
      'export/export-report.md',
      reportMarkdown({ project: bundle.project, option, inventory, validation, checksumFailures, dataBackup }),
    ],
  ];

  for (const [path, content] of extras) {
    const bytes = encoder.encode(content);
    entries.push({ path: `${PROJECT_FOLDER}/${path}`, data: bytes });
    inventory.push({ path: `${PROJECT_FOLDER}/${path}`, bytes: bytes.length, sha256: await sha256Hex(bytes) });
  }
  progress('report', 'done', `${inventory.length} entries inventoried`);

  progress('zip', 'active', 'Writing the archive');
  const archive = createZip(entries);
  progress('zip', 'done', formatBytes(archive.length));

  progress('verify', 'active', 'Reading the archive back');
  const listed = readZipEntries(archive);
  if (listed.length !== entries.length) {
    throw new Error(`The archive lists ${listed.length} entries but ${entries.length} were written.`);
  }
  const archiveDigest = await sha256Hex(archive);
  progress('verify', 'done', `${listed.length} entries, sha256 ${archiveDigest.slice(0, 12)}…`);

  const filename = `BOARDING_NFC_SYSTEM_FULL_EXPORT_${stamp(new Date())}.zip`;
  const result = {
    filename,
    archive,
    size: archive.length,
    sha256: archiveDigest,
    generatedAt,
    option,
    fileCount: entries.length,
    entryCount: listed.length,
    bundleGeneratedAt: bundle.generated_at || artifact.generated_at,
    validation: [
      ...validation,
      {
        name: 'ZIP archive integrity',
        status: 'PASSED',
        detail: `${listed.length} entries readable in the central directory`,
      },
    ],
    checksumFailures,
    dataBackup,
  };

  await writeAudit(user, {
    action: 'project_export',
    entity_type: 'ProjectExport',
    entity_label: filename,
    new_values: {
      option: option.id,
      files: entries.length,
      bytes: archive.length,
      sha256: archiveDigest,
      data_backup: option.includes.data,
    },
  });

  return result;
}

export async function buildMigrationPackage({ artifact, user }) {
  const bundle = await fetchStoredJson(artifact.bundle_uri);
  const wanted = bundle.files.filter(
    (file) => ['docs', 'database', 'scripts', 'config'].includes(file.category) || file.path === 'README.md',
  );

  const entries = [];
  for (const file of wanted) {
    entries.push({ path: `${PROJECT_FOLDER}/${file.path}`, data: base64ToBytes(file.content || '') });
  }

  const project = bundle.project || {};
  const checklist = [
    '# Migration checklist',
    '',
    `Project: ${project.name || 'SchoolGate'} (${project.version || 'unknown version'})`,
    `Generated: ${new Date().toISOString()}`,
    `Architecture: ${project.architecture || 'static React front end with a managed backend'}`,
    '',
    '## Before you start',
    '',
    '- [ ] Read `docs/DATABASE_MIGRATION.md` end to end.',
    '- [ ] Decide: stay on the platform backend, or move to PostgreSQL / Supabase.',
    '- [ ] Take a data backup from the export centre (administrator, explicit confirmation).',
    '- [ ] Announce a short write freeze at the gate for the duration of the migration.',
    '',
    '## Database',
    '',
    '- [ ] Create the target database (PostgreSQL 14+).',
    '- [ ] Run `database/migrations/001_initial_schema.sql`.',
    '- [ ] Run `database/migrations/002_access_rules.sql` and review every policy.',
    '- [ ] Load data in dependency order (`database/relationships.md`).',
    '- [ ] Verify row counts per table against the backup.',
    '',
    '## Application',
    '',
    '- [ ] Copy `.env.example` to `.env` and fill in the values.',
    '- [ ] `npm ci && npm run build`.',
    '- [ ] Serve `dist/` with a single-page-app fallback (every path returns index.html).',
    '- [ ] Use Supabase auth, database, storage and Edge Functions for independent operation.',
    '',
    '## Hosting options',
    '',
    '- Vercel: build `npm run build`, output `dist`.',
    '- Netlify: build `npm run build`, publish `dist`.',
    '- Plain Node/nginx: serve `dist` with `try_files $uri $uri/ /index.html`.',
    '- Docker: multi-stage Node build into an nginx image.',
    '',
    'Details in `docs/PRODUCTION_DEPLOYMENT.md`.',
    '',
    '## Security',
    '',
    '- [ ] Row-level security enabled on every table holding personal data.',
    '- [ ] `audit_logs` is append-only.',
    '- [ ] No `.env` in version control; no keys in the bundle.',
    '',
    '## Go live',
    '',
    '- [ ] Gate test: authorised exit, denied exit, entry, lost card.',
    '- [ ] Confirm alerts and email recipients.',
    '- [ ] Confirm the student portal shows the right records.',
    '- [ ] Keep the previous deployment available for rollback.',
    '',
  ].join('\n');

  entries.push({ path: `${PROJECT_FOLDER}/MIGRATION_CHECKLIST.md`, data: new TextEncoder().encode(checklist) });
  entries.push({
    path: `${PROJECT_FOLDER}/export/migration-manifest.json`,
    data: new TextEncoder().encode(
      JSON.stringify(
        {
          generated_at: new Date().toISOString(),
          bundle_generated_at: bundle.generated_at || artifact.generated_at || null,
          files: entries.map((entry) => entry.path),
        },
        null,
        2,
      ),
    ),
  });

  const archive = createZip(entries);
  const listed = readZipEntries(archive);
  if (listed.length !== entries.length) throw new Error('The migration package could not be verified.');

  const filename = `BOARDING_NFC_SYSTEM_MIGRATION_PACKAGE_${stamp(new Date())}.zip`;
  await writeAudit(user, {
    action: 'migration_package_export',
    entity_type: 'ProjectExport',
    entity_label: filename,
    new_values: { files: entries.length, bytes: archive.length },
  });

  return {
    filename,
    archive,
    size: archive.length,
    fileCount: entries.length,
    generatedAt: new Date().toISOString(),
  };
}

export function downloadArchive(bytes, filename) {
  const blob = new Blob([bytes], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
#!/usr/bin/env node
// Structural validation of this exported project. Run after unzipping:
//
//   node scripts/verify-export.js      (or: npm run verify-export)
//
// It checks that the archive is complete and self-consistent. It does NOT run the build — that is
// `npm ci && npm run build`, which needs the network and takes a few minutes.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const results = [];

function check(name, fn) {
  try {
    const detail = fn();
    results.push({ name, status: 'PASSED', detail: detail || '' });
  } catch (error) {
    results.push({ name, status: 'FAILED', detail: error.message });
  }
}

const REQUIRED_FILES = [
  'README.md',
  'package.json',
  'package-lock.json',
  '.env.example',
  '.gitignore',
  'index.html',
  'vite.config.js',
  'tailwind.config.js',
  'postcss.config.js',
  'src/main.jsx',
  'src/App.jsx',
  'src/api/base44Client.js',
  'database/schema.sql',
  'database/migrations/001_initial_schema.sql',
  'database/migrations/002_access_rules.sql',
  'docs/INSTALLATION.md',
  'docs/PROJECT_ARCHITECTURE.md',
  'docs/NFC_INTEGRATION.md',
  'scripts/setup.js',
  'scripts/check-environment.js',
];

check('required files present', () => {
  const missing = REQUIRED_FILES.filter((path) => !existsSync(join(root, path)));
  if (missing.length) throw new Error(`missing: ${missing.join(', ')}`);
  return `${REQUIRED_FILES.length} files`;
});

check('package.json is valid and has the expected scripts', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const required = ['dev', 'build', 'preview', 'test', 'verify-export'];
  const missing = required.filter((script) => !pkg.scripts || !pkg.scripts[script]);
  if (missing.length) throw new Error(`missing scripts: ${missing.join(', ')}`);
  if (!pkg.dependencies || !pkg.dependencies.react) throw new Error('react is not a dependency');
  return `${Object.keys(pkg.dependencies).length} dependencies, ${required.length} scripts`;
});

check('package-lock.json is present and consistent with package.json', () => {
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  if (!lock.lockfileVersion) throw new Error('lockfileVersion is missing');
  const locked = Object.keys(lock.packages?.['']?.dependencies || {});
  const declared = Object.keys(pkg.dependencies || {});
  const drift = declared.filter((name) => !locked.includes(name));
  if (drift.length) throw new Error(`not locked: ${drift.join(', ')}`);
  return `lockfileVersion ${lock.lockfileVersion}, ${locked.length} locked dependencies`;
});

check('entity schemas are present and parse', () => {
  const dir = join(root, 'database/entities');
  const files = readdirSync(dir).filter((file) => file.endsWith('.jsonc'));
  if (files.length < 13) throw new Error(`expected 13 entity files, found ${files.length}`);
  for (const file of files) {
    const raw = readFileSync(join(dir, file), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((line) => !line.trim().startsWith('//'))
      .join('\n');
    const schema = JSON.parse(raw);
    if (!schema.name || !schema.properties) throw new Error(`${file} is not an entity schema`);
  }
  return `${files.length} entities`;
});

check('schema.sql defines every table', () => {
  const sql = readFileSync(join(root, 'database/schema.sql'), 'utf8');
  const tables = [...sql.matchAll(/create table if not exists (\w+)/g)].map((m) => m[1]);
  if (tables.length !== 13) throw new Error(`expected 13 tables, found ${tables.length}`);
  return tables.join(', ');
});

check('.env.example documents the required variables', () => {
  const env = readFileSync(join(root, '.env.example'), 'utf8');
  for (const key of ['VITE_BASE44_APP_ID', 'VITE_BASE44_APP_BASE_URL']) {
    if (!env.includes(key)) throw new Error(`${key} is not documented`);
  }
  if (/=(?!\s*$).{8,}/.test(env.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n'))) {
    throw new Error('a variable appears to have a value in .env.example');
  }
  return 'names only, no values';
});

check('documentation set is complete', () => {
  const docs = readdirSync(join(root, 'docs')).filter((file) => file.endsWith('.md'));
  const required = [
    'INSTALLATION.md', 'DEVELOPMENT.md', 'PRODUCTION_DEPLOYMENT.md', 'DATABASE_SETUP.md',
    'DATABASE_MIGRATION.md', 'ENVIRONMENT_VARIABLES.md', 'AUTHENTICATION_SETUP.md',
    'NFC_INTEGRATION.md', 'API_DOCUMENTATION.md', 'STORAGE_SETUP.md', 'SECURITY.md',
    'TROUBLESHOOTING.md', 'PROJECT_ARCHITECTURE.md',
  ];
  const missing = required.filter((file) => !docs.includes(file));
  if (missing.length) throw new Error(`missing: ${missing.join(', ')}`);
  return `${docs.length} documents`;
});

check('no real environment file was shipped', () => {
  if (existsSync(join(root, '.env'))) throw new Error('.env exists in the archive');
  return '.env absent, .env.example present';
});

check('no secret material in the source', () => {
  const patterns = [/sk_live_[A-Za-z0-9]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /ghp_[A-Za-z0-9]{20,}/];
  const hits = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|jsx|ts|tsx|json|md|sql|example)$/.test(entry.name)) {
        const text = readFileSync(full, 'utf8');
        if (patterns.some((pattern) => pattern.test(text))) hits.push(full.replace(root, '.'));
      }
    }
  };
  walk(join(root, 'src'));
  walk(join(root, 'docs'));
  if (hits.length) throw new Error(`suspicious files: ${hits.join(', ')}`);
  return 'scanned src/ and docs/';
});

check('archive checksum manifest matches the files', () => {
  const manifestPath = join(root, 'export/manifest.json');
  if (!existsSync(manifestPath)) return 'no export/manifest.json in this copy';
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const mismatched = [];
  for (const file of manifest.files || []) {
    const full = join(root, file.path);
    if (!existsSync(full)) continue;
    const digest = createHash('sha256').update(readFileSync(full)).digest('hex');
    if (file.sha256 && digest !== file.sha256) mismatched.push(file.path);
  }
  if (mismatched.length) throw new Error(`${mismatched.length} file(s) changed since export`);
  return `${(manifest.files || []).length} files match`;
});

const width = Math.max(...results.map((row) => row.name.length));
for (const row of results) {
  console.log(`${row.status.padEnd(7)} ${row.name.padEnd(width)}  ${row.detail}`);
}

const failed = results.filter((row) => row.status === 'FAILED');
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
console.log('Not run here: npm ci, npm run build, npm test (needs the network and a few minutes).');
process.exit(failed.length ? 1 : 0);
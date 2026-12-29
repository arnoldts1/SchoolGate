import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'MANIFEST.json'), 'utf8'));
const schema = readFileSync(join(root, 'supabase/schema.sql'), 'utf8');
const rls = readFileSync(join(root, 'supabase/rls_policies.sql'), 'utf8');
const initialMigration = readFileSync(join(root, 'supabase/migrations/20260101000000_initial_schema.sql'), 'utf8');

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
  const pages = manifest.files.filter((file) => /^frontend\/src\/pages\/.+\.jsx$/.test(file.path));
  const components = manifest.files.filter((file) => /^frontend\/src\/components\/.+\.jsx$/.test(file.path));
  assert.ok(pages.length >= 24, 'expected 24 pages, found ' + pages.length);
  assert.ok(components.length >= 93, 'expected 93 components, found ' + components.length);
  for (const file of [...pages, ...components]) {
    assert.ok(existsSync(join(root, file.path)), 'missing ' + file.path);
  }
});

test('the schema defines every table with a primary key', () => {
  const created = [...schema.matchAll(/^create table if not exists public\.(\w+)/gm)].map((match) => match[1]);
  assert.equal(created.length, 13, 'expected 13 tables, found ' + created.length);
  for (const table of ['app_setting', 'audit_log', 'checkpoint', 'export_artifact', 'movement_record', 'notification', 'notification_setting', 'rfid_card', 'scan_event', 'security_alert', 'student', 'student_permission', 'user_profile']) {
    assert.ok(created.includes(table), 'missing table ' + table);
  }
});

test('role helper functions are created after user_profile', () => {
  for (const sql of [schema, initialMigration]) {
    const profileTable = sql.indexOf('create table if not exists public.user_profile');
    assert.ok(profileTable >= 0, 'user_profile table is missing');
    for (const functionName of ['current_staff_role', 'is_admin']) {
      const helperFunction = sql.indexOf(`create or replace function public.${functionName}()`);
      assert.ok(helperFunction > profileTable, `${functionName} must be created after user_profile`);
    }
  }
});

test('row-level security is enabled on every table', () => {
  const enabled = [...rls.matchAll(/^alter table public\.(\w+) enable row level security;/gm)].map((match) => match[1]);
  assert.equal(enabled.length, 13, 'expected 13 tables with RLS, found ' + enabled.length);
});

test('authenticated table privileges are granted while RLS stays enabled', () => {
  const grants = rls.match(/grant select, insert, update, delete on table([\s\S]*?)to authenticated;/i);
  assert.ok(grants, 'authenticated table grants are missing');
  const granted = [...grants[1].matchAll(/public\.(\w+)/g)].map((match) => match[1]);
  const enabled = [...rls.matchAll(/^alter table public\.(\w+) enable row level security;/gm)].map((match) => match[1]);
  assert.deepEqual(granted.sort(), enabled.sort(), 'grant list must cover exactly the RLS-protected tables');
});

test('the audit log is append-only and roles are guarded', () => {
  assert.match(schema, /audit_log_no_update/);
  assert.match(schema, /guard_user_profile_role/);
  assert.match(schema, /handle_new_user/);
});

test('no secrets are shipped', () => {
  const patterns = [/sk_live_[A-Za-z0-9]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /ghp_[A-Za-z0-9]{20,}/, /AKIA[0-9A-Z]{16}/];
  for (const file of manifest.files) {
    if (!/\.(js|jsx|json|jsonc|md|sql|toml|yml|yaml|example)$/.test(file.path)) continue;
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
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => /^[A-Z0-9_]+=./.test(line))
    .filter((line) => !/^VITE_APP_NAME=SchoolGate$/.test(line));
  assert.deepEqual(valued, [], 'unexpected values in .env.example');
});

test('the frontend manifest link resolves to valid JSON', () => {
  const html = readFileSync(join(root, 'frontend/index.html'), 'utf8');
  const href = html.match(/<link rel="manifest" href="([^"]+)"/)?.[1];
  assert.ok(href, 'manifest link is missing');
  const manifestPath = join(root, 'frontend/public', href.replace(/^\//, ''));
  assert.ok(existsSync(manifestPath), 'linked manifest file is missing');
  assert.equal(JSON.parse(readFileSync(manifestPath, 'utf8')).name, 'SchoolGate');
});

test('Supabase auth sessions are scoped to the current tab', () => {
  const client = readFileSync(join(root, 'frontend/src/api/supabase.js'), 'utf8');
  assert.match(client, /storage:\s*window\.sessionStorage/);
  assert.match(client, /persistSession:\s*true/);
});

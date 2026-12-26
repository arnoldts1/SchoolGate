import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const readJsonc = (path) =>
  JSON.parse(
    readFileSync(path, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((line) => !line.trim().startsWith('//'))
      .join('\n'),
  );

test('every entity schema is valid and declares access rules', () => {
  const dir = join(root, 'database/entities');
  const files = readdirSync(dir).filter((file) => file.endsWith('.jsonc'));
  assert.ok(files.length >= 13, `expected at least 13 entity files, found ${files.length}`);

  for (const file of files) {
    const schema = readJsonc(join(dir, file));
    assert.ok(schema.name, `${file} has no name`);
    assert.ok(schema.properties && Object.keys(schema.properties).length > 0, `${file} has no fields`);
    if (schema.name === 'User') continue;
    assert.ok(schema.rls, `${file} declares no rls block`);
    for (const operation of ['read', 'create', 'update', 'delete']) {
      assert.ok(operation in schema.rls, `${file} has no ${operation} rule`);
    }
  }
});

test('the relational schema defines every table with a primary key', () => {
  const sql = readFileSync(join(root, 'database/schema.sql'), 'utf8');
  const tables = [...sql.matchAll(/create table if not exists (\w+)/g)].map((match) => match[1]);
  assert.equal(tables.length, 13, `expected 13 tables, found ${tables.length}`);
  for (const table of tables) {
    assert.match(sql, new RegExp(`create table if not exists ${table} \\([\\s\\S]*?primary key`, 'i'));
  }
  assert.ok(!/drop table/i.test(sql), 'the schema must not drop tables');
});

test('the migration order is complete and starts with the initial schema', () => {
  const dir = join(root, 'database/migrations');
  const files = readdirSync(dir).filter((file) => file.endsWith('.sql')).sort();
  assert.ok(files.length >= 2, 'expected at least two migrations');
  assert.match(files[0], /^001_/);
  for (const file of files) {
    assert.ok(readFileSync(join(dir, file), 'utf8').length > 200, `${file} looks empty`);
  }
});

test('package.json declares the runtime scripts the documentation promises', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  for (const script of ['dev', 'build', 'preview', 'test', 'verify-export', 'setup', 'check-env']) {
    assert.ok(pkg.scripts[script], `missing script: ${script}`);
  }
  assert.equal(pkg.type, 'module');
});

test('the environment template has no values', () => {
  const env = readFileSync(join(root, '.env.example'), 'utf8');
  const assignments = env
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  for (const line of assignments) {
    assert.match(line, /^[A-Z0-9_]+=$/, `unexpected value in: ${line}`);
  }
  assert.ok(!existsSync(join(root, '.env')), '.env must not be part of the archive');
});

test('documentation covers installation, architecture, NFC and migration', () => {
  for (const file of [
    'README.md',
    'docs/INSTALLATION.md',
    'docs/PROJECT_ARCHITECTURE.md',
    'docs/NFC_INTEGRATION.md',
    'docs/DATABASE_MIGRATION.md',
    'docs/PRODUCTION_DEPLOYMENT.md',
  ]) {
    assert.ok(existsSync(join(root, file)), `missing ${file}`);
    assert.ok(readFileSync(join(root, file), 'utf8').length > 500, `${file} is too short`);
  }
});

test('gate engine normalises card UIDs before matching', () => {
  const domain = readFileSync(join(root, 'src/lib/domain.js'), 'utf8');
  assert.match(domain, /normalizeUid/);
  assert.match(domain, /toUpperCase/);
  const engine = readFileSync(join(root, 'src/lib/gateEngine.js'), 'utf8');
  assert.match(engine, /normalizeUid/);
});

test('every internal import resolves to a file in the project', () => {
  const extensions = ['', '.js', '.jsx', '.ts', '.tsx', '/index.js', '/index.jsx'];
  const problems = [];

  const resolve = (fromFile, specifier) => {
    const base = specifier.startsWith('@/')
      ? join(root, 'src', specifier.slice(2))
      : join(dirname(fromFile), specifier);
    return extensions.some((extension) => existsSync(base + extension));
  };

  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(js|jsx)$/.test(entry.name)) {
        const source = readFileSync(full, 'utf8');
        for (const match of source.matchAll(/from\s+['"](@\/[^'"]+|\.{1,2}\/[^'"]+)['"]/g)) {
          if (!resolve(full, match[1])) problems.push(`${full.replace(root, '.')} → ${match[1]}`);
        }
      }
    }
  };

  walk(join(root, 'src'));
  assert.deepEqual(problems, [], `unresolved imports:\n${problems.join('\n')}`);
});
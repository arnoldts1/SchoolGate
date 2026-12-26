#!/usr/bin/env node
// Reads the variables the application source actually references and reports which are missing
// from the environment (.env is loaded if present). Values are never printed.
//
//   node scripts/check-environment.js      (or: npm run check-env)

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const REQUIRED = ['VITE_BASE44_APP_ID', 'VITE_BASE44_APP_BASE_URL'];
const OPTIONAL = ['VITE_BASE44_FUNCTIONS_VERSION', 'BASE44_LEGACY_SDK_IMPORTS'];

function loadDotEnv() {
  const path = join(root, '.env');
  if (!existsSync(path)) return {};
  const values = {};
  for (const rawLine of readFileSync(path, 'utf8').split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const index = line.indexOf('=');
    if (index === -1) continue;
    values[line.slice(0, index).trim()] = line.slice(index + 1).trim();
  }
  return values;
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (['.js', '.jsx', '.ts', '.tsx'].includes(extname(full))) out.push(full);
  }
  return out;
}

const env = { ...loadDotEnv(), ...process.env };
const files = walk(join(root, 'src'));
const referenced = new Set();

for (const file of files) {
  const source = readFileSync(file, 'utf8');
  for (const match of source.matchAll(/import\.meta\.env\.([A-Z0-9_]+)/g)) referenced.add(match[1]);
  for (const match of source.matchAll(/process\.env\.([A-Z0-9_]+)/g)) referenced.add(match[1]);
}

let failures = 0;

console.log(`Scanned ${files.length} source files, found ${referenced.size} referenced variable(s).\n`);

for (const key of REQUIRED) {
  if (env[key]) {
    console.log(`✓ ${key} is set`);
  } else {
    console.error(`✗ ${key} is missing${referenced.has(key) ? ' (read by the app)' : ''}`);
    failures += 1;
  }
}

for (const key of OPTIONAL) {
  console.log(env[key] ? `✓ ${key} is set` : `· ${key} is optional and not set`);
}

const documented = existsSync(join(root, '.env.example'))
  ? readFileSync(join(root, '.env.example'), 'utf8')
  : '';
const undocumented = [...referenced].filter((key) => !documented.includes(key) && !REQUIRED.includes(key));
if (undocumented.length) {
  console.log(`\n… referenced but not in .env.example: ${undocumented.join(', ')}`);
}

console.log(failures ? '\nConfiguration incomplete.' : '\nConfiguration looks good.');
process.exit(failures ? 1 : 0);
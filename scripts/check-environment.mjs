#!/usr/bin/env node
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
  for (const line of readFileSync(file, 'utf8').split('\n')) {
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

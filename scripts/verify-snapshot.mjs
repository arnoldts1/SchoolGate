#!/usr/bin/env node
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

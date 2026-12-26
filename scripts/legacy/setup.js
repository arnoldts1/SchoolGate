#!/usr/bin/env node
// First-run helper. Checks the toolchain, creates .env from the template if it is missing,
// and prints the next command to run.
//
//   node scripts/setup.js      (or: npm run setup)

import { existsSync, copyFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const major = Number(process.versions.node.split('.')[0]);

let problems = 0;

if (major < 20) {
  console.error(`✗ Node.js ${process.versions.node} is too old. Install Node 20 LTS or newer.`);
  problems += 1;
} else {
  console.log(`✓ Node.js ${process.versions.node}`);
}

if (!existsSync(join(root, 'node_modules'))) {
  console.log('… node_modules is missing, run: npm ci');
}

const envPath = join(root, '.env');
const examplePath = join(root, '.env.example');

if (!existsSync(envPath)) {
  if (existsSync(examplePath)) {
    copyFileSync(examplePath, envPath);
    console.log('✓ Created .env from .env.example — fill in the values before starting.');
  } else {
    console.error('✗ .env.example is missing; the archive is incomplete.');
    problems += 1;
  }
} else {
  console.log('✓ .env already exists (left untouched)');
}

if (existsSync(envPath)) {
  const env = readFileSync(envPath, 'utf8');
  const missing = ['VITE_BASE44_APP_ID', 'VITE_BASE44_APP_BASE_URL'].filter((key) => {
    const line = env.split('\n').find((row) => row.trim().startsWith(`${key}=`));
    return !line || !line.split('=').slice(1).join('=').trim();
  });
  if (missing.length) {
    console.log(`… still to fill in: ${missing.join(', ')}`);
  } else {
    console.log('✓ Required environment variables are set');
  }
}

for (const path of ['database/schema.sql', 'docs/INSTALLATION.md', 'src/App.jsx', 'package-lock.json']) {
  if (existsSync(join(root, path))) {
    console.log(`✓ ${path}`);
  } else {
    console.error(`✗ ${path} is missing`);
    problems += 1;
  }
}

console.log('\nNext:');
console.log('  npm run check-env     verify configuration');
console.log('  npm run dev           start the dev server');
console.log('  npm test              run the structural tests');

process.exit(problems ? 1 : 0);
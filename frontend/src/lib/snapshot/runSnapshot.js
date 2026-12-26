// Orchestrates the snapshot: reads the stored project bundle, builds the archive, verifies it and
// records the action in the audit log. This is the only module in the snapshot engine that talks to
// the platform.

import { supabase, entities } from '@/api/supabase';
import { writeAudit } from '@/lib/audit';
import { list } from '@/lib/db';
import { createZip, formatBytes, readZipEntries, sha256Hex } from '@/lib/zipWriter';
import { assembleSnapshot } from './assemble.js';

export const SNAPSHOT_STEPS = [
  { id: 'source', label: 'Opening the stored project bundle' },
  { id: 'inventory', label: 'Auditing pages, components and entities' },
  { id: 'schema', label: 'Generating the PostgreSQL schema' },
  { id: 'docs', label: 'Generating documentation' },
  { id: 'files', label: 'Mapping every project file' },
  { id: 'manifest', label: 'Writing MANIFEST.json and checksums' },
  { id: 'zip', label: 'Creating the ZIP archive' },
  { id: 'verify', label: 'Verifying the archive' },
];

export const emptySteps = () => SNAPSHOT_STEPS.map((step) => ({ ...step, status: 'pending', detail: '' }));

export async function fetchProjectBundle(artifact) {
  if (!artifact?.bundle_uri) throw new Error('No project bundle is stored yet.');
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.storage
    .from('project-snapshots')
    .createSignedUrl(artifact.bundle_uri, 600);
  if (error) throw error;
  const signedUrl = data?.signedUrl;
  if (!signedUrl) throw new Error('Supabase did not return a signed snapshot URL.');
  const response = await fetch(signedUrl);
  if (!response.ok) throw new Error(`Storage returned ${response.status} for the project bundle.`);
  return response.json();
}

export async function runSnapshot({ artifact, user, onStep }) {
  const progress = (id, status, detail) => onStep?.(id, status, detail);

  progress('source', 'active', 'Reading the private bundle');
  const bundle = await fetchProjectBundle(artifact);
  if (!Array.isArray(bundle?.files) || bundle.files.length === 0) {
    throw new Error('The stored project bundle contains no files.');
  }
  progress('source', 'done', `${bundle.files.length} files · generated ${bundle.generated_at || artifact.generated_at || 'unknown'}`);

  const snapshot = await assembleSnapshot({
    bundle,
    sha256Hex,
    onStep: (id, detail, status = 'active') => progress(id, status, detail),
  });

  progress('zip', 'active', 'Writing the archive');
  const archive = createZip(snapshot.entries);
  progress('zip', 'done', formatBytes(archive.length));

  progress('verify', 'active', 'Reading the archive back');
  const listed = readZipEntries(archive);
  if (listed.length !== snapshot.entries.length) {
    throw new Error(`The archive lists ${listed.length} entries but ${snapshot.entries.length} were written.`);
  }
  const digest = await sha256Hex(archive);
  const hasManifest = listed.some((entry) => entry.path === `${snapshot.folder}/MANIFEST.json`);
  if (!hasManifest) throw new Error('The archive does not contain MANIFEST.json.');
  progress('verify', 'done', `${listed.length} entries · sha256 ${digest.slice(0, 12)}…`);

  const verification = [
    ...snapshot.verification,
    {
      name: 'ZIP archive integrity',
      status: 'PASSED',
      detail: `${listed.length} entries readable in the central directory, MANIFEST.json present`,
    },
  ];

  await writeAudit(user, {
    action: 'project_snapshot',
    entity_type: 'ProjectSnapshot',
    entity_label: snapshot.filename,
    new_values: {
      files: snapshot.stats.files,
      bytes: archive.length,
      sha256: digest,
      tables: snapshot.stats.tables,
      policies: snapshot.stats.policies,
      bundle_generated_at: bundle.generated_at || artifact.generated_at || null,
    },
  });

  return {
    ...snapshot,
    archive,
    size: archive.length,
    sha256: digest,
    entryCount: listed.length,
    verification,
    zipVerified: true,
  };
}

export function downloadBytes(data, filename, mime = 'application/octet-stream') {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function downloadText(text, filename, mime = 'text/plain;charset=utf-8') {
  downloadBytes(new TextEncoder().encode(text), filename, mime);
}

export function docsArchive(snapshot) {
  const entries = snapshot.entries.filter((entry) =>
    entry.path.includes('/docs/') || entry.path.endsWith('/README.md') || entry.path.endsWith('/VERIFICATION_REPORT.md'),
  );
  return { archive: createZip(entries), count: entries.length };
}

const DATA_COLLECTIONS = [
  'AppSetting',
  'Student',
  'RfidCard',
  'StudentPermission',
  'MovementRecord',
  'ScanEvent',
  'SecurityAlert',
  'Checkpoint',
  'Notification',
  'NotificationSetting',
  'AuditLog',
  'User',
];

const redact = (record) => {
  const clean = {};
  Object.entries(record || {}).forEach(([key, value]) => {
    if (/password|token|secret|api[_-]?key|private[_-]?key/i.test(key)) return;
    clean[key] = value;
  });
  return clean;
};

const DATA_README = `# Authorised records export

This archive contains live SchoolGate records, including personal data (student names, guardian
contacts, card UIDs and movement history). Treat it as confidential.

- One JSON file per collection, each with a \`count\` and a \`records\` array.
- Passwords, tokens and keys are stripped; nothing else is redacted.
- Load the files in the order listed in \`supabase/seed/README.md\` so relationships resolve.
- Delete the archive from every download folder once the migration is verified.
- Recorded in the audit log as \`project_data_export\`.
`;

export async function runDataExport({ user, onStep }) {
  const progress = (detail, status = 'active') => onStep?.(detail, status);
  const encoder = new TextEncoder();
  const entries = [];
  const counts = [];

  for (const name of DATA_COLLECTIONS) {
    progress(`Reading ${name}`);
    const rows = await list(entities[name], {}, { limit: 5000, sort: '-created_date' });
    const records = rows.map(redact);
    const content = JSON.stringify(
      { entity: name, exported_at: new Date().toISOString(), count: records.length, records },
      null,
      2,
    );
    entries.push({ path: `data/${name}.json`, data: encoder.encode(content) });
    counts.push({ name, count: records.length });
  }

  entries.push({ path: 'README.md', data: encoder.encode(DATA_README) });
  progress('Creating the archive');
  const archive = createZip(entries);
  const listed = readZipEntries(archive);
  if (listed.length !== entries.length) throw new Error('The data archive could not be verified.');
  const filename = `SCHOOLGATE_AUTHORISED_DATA_EXPORT_${new Date().toISOString().slice(0, 10)}.zip`;
  const digest = await sha256Hex(archive);
  progress(`${listed.length} collections exported`, 'done');

  await writeAudit(user, {
    action: 'project_data_export',
    entity_type: 'ProjectSnapshot',
    entity_label: filename,
    new_values: {
      collections: counts.length,
      records: counts.reduce((sum, row) => sum + row.count, 0),
      sha256: digest,
    },
  });

  return { filename, archive, counts, size: archive.length, sha256: digest, records: counts.reduce((sum, row) => sum + row.count, 0) };
}
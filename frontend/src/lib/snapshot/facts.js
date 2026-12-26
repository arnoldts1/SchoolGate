// Reads the stored project bundle and derives every fact the snapshot centre reports.
// Pure functions only: no SDK, no network, no DOM — so the same code can be run and checked
// outside the browser.

const decoder = new TextDecoder();

export const TEXT_FILE = /\.(js|jsx|ts|tsx|mjs|cjs|json|jsonc|md|sql|css|html|txt|yml|yaml|toml|example|gitignore|nvmrc)$/i;

export function decodeBase64(base64) {
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function stripJsonComments(raw) {
  return raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');
}

export const tableFor = (entityName) =>
  entityName === 'User'
    ? 'user_profile'
    : entityName.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

function parseEntity(path, raw) {
  try {
    const schema = JSON.parse(stripJsonComments(raw));
    const properties = schema.properties || {};
    const rls = schema.rls || {};
    return {
      name: schema.name,
      file: path,
      table: tableFor(schema.name),
      fields: Object.keys(properties),
      fieldCount: Object.keys(properties).length,
      enums: Object.entries(properties)
        .filter(([, value]) => Array.isArray(value?.enum))
        .map(([key, value]) => ({ field: key, values: value.enum })),
      required: schema.required || [],
      operations: ['read', 'create', 'update', 'delete'].filter((operation) => rls[operation] !== undefined),
      openRead: rls.read !== undefined && Object.keys(rls.read || {}).length === 0,
      hasRls: Boolean(schema.rls),
      schema,
    };
  } catch (error) {
    return {
      name: path.split('/').pop().replace('.jsonc', ''),
      file: path,
      table: tableFor(path.split('/').pop().replace('.jsonc', '')),
      fields: [],
      fieldCount: 0,
      enums: [],
      required: [],
      operations: [],
      openRead: false,
      hasRls: false,
      parseError: error.message,
    };
  }
}

function extractRoutes(source) {
  const routes = [];
  source.split('<Route').slice(1).forEach((chunk) => {
    const path = chunk.match(/path="([^"]+)"/);
    if (!path) return;
    const element = chunk.match(/element=\{<\s*([A-Z][A-Za-z0-9]*)/);
    routes.push({ path: path[1], component: element ? element[1] : '' });
  });
  return routes;
}

function scan(texts, pattern, build) {
  const found = new Map();
  for (const [path, content] of texts.entries()) {
    for (const match of content.matchAll(pattern)) {
      const key = build(match);
      if (!key) continue;
      if (!found.has(key)) found.set(key, new Set());
      found.get(key).add(path);
    }
  }
  return [...found.entries()]
    .map(([key, files]) => ({ key, files: [...files].sort() }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

const FEATURES = [
  {
    id: 'auth',
    area: 'Access',
    name: 'Authentication (email/password, OTP, Google, MFA, password reset)',
    evidence: ['src/pages/Login.jsx', 'src/pages/Register.jsx', 'src/pages/ResetPassword.jsx', 'src/lib/authMfa.js'],
    platform: 'Base44 Auth',
  },
  {
    id: 'rbac',
    area: 'Access',
    name: 'Role-based access control (administrator, leader, gate security, student)',
    evidence: ['src/lib/navigation.js', 'src/components/RequireRole.jsx', 'src/lib/AuthContext.jsx'],
    platform: 'Base44 RLS + client guards',
  },
  {
    id: 'students',
    area: 'Students',
    name: 'Student registry with profiles, guardian contacts and search',
    evidence: ['src/pages/Students.jsx', 'src/components/students/StudentFormDialog.jsx', 'src/lib/queries.js'],
    platform: 'Base44 data',
  },
  {
    id: 'student-search',
    area: 'Students',
    name: 'Search by name, school ID and RFID UID',
    evidence: ['src/components/students/StudentSearch.jsx', 'src/lib/queries.js'],
    platform: 'Base44 data',
  },
  {
    id: 'student-id',
    area: 'Students',
    name: 'Student ID generation from a configurable prefix',
    evidence: ['src/lib/studentId.js'],
    platform: 'None (client logic)',
  },
  {
    id: 'bulk-import',
    area: 'Students',
    name: 'Bulk CSV student import with column mapping and preview',
    evidence: ['src/components/students/BulkImportDialog.jsx', 'src/lib/studentImport.js', 'src/lib/csvParse.js'],
    platform: 'Base44 data',
  },
  {
    id: 'cards',
    area: 'RFID',
    name: 'RFID card assignment, replacement and status control',
    evidence: ['src/pages/Cards.jsx', 'src/components/cards/CardDialog.jsx'],
    platform: 'Base44 data',
  },
  {
    id: 'gate',
    area: 'RFID',
    name: 'Gate scanning with keyboard-wedge readers (USB and Android POS)',
    evidence: ['src/pages/GateMode.jsx', 'src/lib/gateEngine.js', 'src/components/gate/ScanResult.jsx'],
    platform: 'Base44 data',
  },
  {
    id: 'duplicate-scan',
    area: 'RFID',
    name: 'Duplicate scan suppression and duplicate-exit detection',
    evidence: ['src/pages/GateMode.jsx', 'src/lib/gateEngine.js'],
    platform: 'None (client + data)',
  },
  {
    id: 'attendance',
    area: 'RFID',
    name: 'Attendance recording with exit and entry history',
    evidence: ['src/pages/Logs.jsx', 'src/lib/gateEngine.js', 'src/lib/queries.js'],
    platform: 'Base44 data',
  },
  {
    id: 'permissions',
    area: 'Permissions',
    name: 'Permission issuing, extension, revocation and lifecycle',
    evidence: ['src/pages/Permissions.jsx', 'src/components/permissions/PermissionDialog.jsx', 'src/components/permissions/RevokeDialog.jsx'],
    platform: 'Base44 data',
  },
  {
    id: 'verify',
    area: 'Gate',
    name: 'Permission verification and verdict for gate staff',
    evidence: ['src/pages/Verify.jsx', 'src/lib/domain.js'],
    platform: 'Base44 data',
  },
  {
    id: 'monitor',
    area: 'Gate',
    name: 'Live movement monitor with outside list and overdue highlighting',
    evidence: ['src/pages/Monitor.jsx', 'src/lib/queries.js'],
    platform: 'Base44 data',
  },
  {
    id: 'alerts',
    area: 'Security',
    name: 'Security alerts for denials, escape attempts and overdue returns',
    evidence: ['src/pages/Alerts.jsx', 'src/lib/alerts.js', 'src/lib/gateEngine.js'],
    platform: 'Base44 data',
  },
  {
    id: 'email',
    area: 'Notifications',
    name: 'School email notifications for security events',
    evidence: ['src/lib/alerts.js'],
    platform: 'Base44 SendEmail',
  },
  {
    id: 'in-app',
    area: 'Notifications',
    name: 'In-app notifications for students and staff',
    evidence: ['src/lib/alerts.js', 'src/pages/StudentPortal.jsx'],
    platform: 'Base44 data',
  },
  {
    id: 'audit',
    area: 'Governance',
    name: 'Append-only audit log of sensitive operations',
    evidence: ['src/pages/Audit.jsx', 'src/lib/audit.js'],
    platform: 'Base44 data',
  },
  {
    id: 'users',
    area: 'Governance',
    name: 'User management, invitations and student account linking',
    evidence: ['src/pages/Users.jsx'],
    platform: 'Base44 Auth',
  },
  {
    id: 'checkpoints',
    area: 'Governance',
    name: 'Checkpoint (gate terminal) configuration',
    evidence: ['src/pages/Checkpoints.jsx'],
    platform: 'Base44 data',
  },
  {
    id: 'settings',
    area: 'Governance',
    name: 'School settings, permission defaults and alert rules',
    evidence: ['src/pages/Settings.jsx', 'src/hooks/useSettings.js'],
    platform: 'Base44 data',
  },
  {
    id: 'reports',
    area: 'Governance',
    name: 'Reports and statistics',
    evidence: ['src/pages/Reports.jsx'],
    platform: 'Base44 data',
  },
  {
    id: 'portal',
    area: 'Student',
    name: 'Student self-service portal',
    evidence: ['src/pages/StudentPortal.jsx'],
    platform: 'Base44 data',
  },
  {
    id: 'export',
    area: 'Administration',
    name: 'Project export and migration centre',
    evidence: ['src/pages/ProjectExport.jsx', 'src/lib/exportArchive.js', 'src/lib/zipWriter.js'],
    platform: 'Base44 private storage',
  },
  {
    id: 'realtime',
    area: 'Platform',
    name: 'Live push updates (realtime subscriptions)',
    evidence: [],
    platform: 'Not used: dashboards poll',
    status: 'not-implemented',
  },
  {
    id: 'uploads',
    area: 'Storage',
    name: 'Student photo file uploads',
    evidence: [],
    platform: 'Not used: photo URLs are stored as text',
    status: 'not-implemented',
  },
  {
    id: 'scheduled',
    area: 'Platform',
    name: 'Scheduled jobs and background automation',
    evidence: [],
    platform: 'None defined (no backend functions or workflows)',
    status: 'not-implemented',
  },
  {
    id: 'backend-functions',
    area: 'Platform',
    name: 'Server-side backend functions',
    evidence: [],
    platform: 'None defined (business logic runs in the browser; RLS guards the data)',
    status: 'not-implemented',
  },
];

export function analyzeBundle(bundle) {
  const files = bundle?.files || [];
  const texts = new Map();
  const byteSizes = new Map();

  for (const file of files) {
    let bytes;
    try {
      bytes = decodeBase64(file.content || '');
    } catch {
      continue;
    }
    byteSizes.set(file.path, bytes.length);
    if (TEXT_FILE.test(file.path) || file.path.endsWith('.env.example')) {
      texts.set(file.path, decoder.decode(bytes));
    }
  }

  const paths = [...byteSizes.keys()].sort();
  const byCategory = {};
  files.forEach((file) => {
    const key = file.category || 'config';
    byCategory[key] = (byCategory[key] || 0) + 1;
  });

  const pages = paths.filter((path) => /^src\/pages\/.+\.jsx$/.test(path));
  const components = paths.filter((path) => /^src\/components\/.+\.jsx$/.test(path));
  const libModules = paths.filter((path) => /^src\/lib\/.+\.(js|jsx)$/.test(path));
  const hooks = paths.filter((path) => /^src\/hooks\/.+\.(js|jsx)$/.test(path));
  const styles = paths.filter((path) => path.endsWith('.css'));

  const componentFolders = {};
  components.forEach((path) => {
    const folder = path.split('/')[3] || 'root';
    componentFolders[folder] = (componentFolders[folder] || 0) + 1;
  });

  const entities = paths
    .filter((path) => /^database\/entities\/.+\.jsonc$/.test(path))
    .map((path) => parseEntity(path, texts.get(path) || '{}'))
    .sort((a, b) => a.name.localeCompare(b.name));

  const routes = extractRoutes(texts.get('src/App.jsx') || '');

  const base44Calls = scan(
    texts,
    /base44\.(entities|auth|users|integrations)\.([A-Za-z]+)(?:\.([A-Za-z]+))?/g,
    (match) => {
      const [, area, second, third] = match;
      if (area === 'integrations') return `base44.integrations.${second}${third ? `.${third}` : ''}`;
      return `base44.${area}.${second}`;
    },
  );

  const integrations = base44Calls
    .filter((call) => call.key.startsWith('base44.integrations.'))
    .map((call) => ({ name: call.key.replace('base44.integrations.', ''), files: call.files }));

  const filesUsingSdk = new Set();
  base44Calls.forEach((call) => call.files.forEach((file) => filesUsingSdk.add(file)));

  const envVars = new Set();
  for (const content of texts.values()) {
    for (const match of content.matchAll(/import\.meta\.env\.([A-Z0-9_]+)/g)) envVars.add(match[1]);
    for (const match of content.matchAll(/process\.env\.([A-Z0-9_]+)/g)) envVars.add(match[1]);
  }

  let pkg = null;
  try {
    pkg = JSON.parse(texts.get('package.json') || '{}');
  } catch {
    pkg = null;
  }

  const features = FEATURES.map((feature) => {
    const present = feature.evidence.filter((path) => byteSizes.has(path));
    const status =
      feature.status ||
      (feature.evidence.length === 0 ? 'missing' : present.length === feature.evidence.length ? 'implemented' : present.length ? 'partial' : 'missing');
    return { ...feature, present, status };
  });

  const project = bundle?.project || {};
  const counts = {
    files: files.length,
    bytes: [...byteSizes.values()].reduce((sum, size) => sum + size, 0),
    pages: pages.length,
    components: components.length,
    libModules: libModules.length,
    hooks: hooks.length,
    styles: styles.length,
    tables: entities.length,
    relationships: entities.reduce(
      (sum, entity) => sum + entity.fields.filter((field) => field.endsWith('_id')).length,
      0,
    ),
    integrations: integrations.length,
    routes: routes.length,
    featuresImplemented: features.filter((feature) => feature.status === 'implemented').length,
    featuresPartial: features.filter((feature) => feature.status === 'partial').length,
    featuresMissing: features.filter((feature) => feature.status === 'missing').length,
  };

  const backendFunctions = paths.filter((path) => path.startsWith('base44/functions/'));
  const scheduled = paths.filter((path) => /workflow|schedule|cron/i.test(path));

  return {
    project: {
      name: project.name || 'SchoolGate',
      version: project.version || '1.0.0',
      architecture: project.architecture || 'Static React single-page app on a managed backend',
      frontend: project.frontend || 'React 18 + Vite + Tailwind CSS + shadcn/ui',
      backend: project.backend || 'No custom server: business logic in the browser, RLS on the data',
      database: project.database || 'Managed entity store',
      authentication: project.authentication || 'Managed auth',
      storage: project.storage || 'Managed private storage',
    },
    bundleGeneratedAt: bundle?.generated_at || null,
    files,
    texts,
    paths,
    byCategory,
    counts,
    pages,
    components,
    componentFolders,
    libModules,
    hooks,
    styles,
    entities,
    routes,
    base44Calls,
    integrations,
    filesUsingSdk: [...filesUsingSdk].sort(),
    envVars: [...envVars].sort(),
    dependencies: Object.keys(pkg?.dependencies || {}),
    devDependencies: Object.keys(pkg?.devDependencies || {}),
    packageJson: pkg,
    features,
    backendFunctions,
    scheduled,
    storage: {
      privateFiles: (texts.get('src/lib/exportArchive.js') || '').includes('CreateFileSignedUrl'),
      photoUrls: paths.some((path) => (texts.get(path) || '').includes('photo_url')),
      uploads: [...texts.entries()]
        .filter(([, content]) => /UploadPrivateFile|UploadPublicFile/.test(content))
        .map(([path]) => path),
      buckets: [],
    },
  };
}
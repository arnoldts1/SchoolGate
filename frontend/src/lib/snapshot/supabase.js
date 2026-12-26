// Generates a Supabase/PostgreSQL schema, row-level security policies and configuration from the
// entity definitions that ship in the project bundle. Everything here is derived from the real
// schemas — no table, column or policy is invented.
//
// Pure module: no SDK, no network. The output is verified in tests/snapshot.test.mjs.

import { tableFor } from './facts.js';

const BUILT_IN_COLUMNS = [
  '  id uuid primary key default gen_random_uuid()',
  '  created_date timestamptz not null default now()',
  '  updated_date timestamptz not null default now()',
  '  created_by_id uuid references auth.users(id) on delete set null',
];

const UNIQUE_COLUMNS = {
  student: ['student_number'],
  rfid_card: ['uid'],
};

const quote = (value) => String(value).replace(/'/g, "''");

export function columnType(property = {}) {
  if (property.type === 'array' || property.type === 'object') return 'jsonb';
  if (property.type === 'number') return 'numeric';
  if (property.type === 'boolean') return 'boolean';
  if (property.format === 'date') return 'date';
  if (property.format === 'date-time') return 'timestamptz';
  return 'text';
}

function columnDefault(property, type) {
  if (property.default === undefined || property.default === null) return '';
  if (type === 'boolean') return ` default ${property.default === true}`;
  if (type === 'numeric') return ` default ${Number(property.default)}`;
  if (type === 'jsonb') return ` default '${quote(JSON.stringify(property.default))}'::jsonb`;
  return ` default '${quote(property.default)}'`;
}

function columnSql(entity, field, property) {
  const type = columnType(property);
  const required = entity.required.includes(field);
  const nullable = required && property.default === undefined ? ' not null' : '';
  return `  ${field} ${type}${nullable}${columnDefault(property, type)}`;
}

function constraintSql(entity) {
  const constraints = [];
  entity.enums.forEach(({ field, values }) => {
    constraints.push(
      `  constraint ${entity.table}_${field}_check check (${field} in (${values.map((value) => `'${quote(value)}'`).join(', ')}))`,
    );
  });
  (UNIQUE_COLUMNS[entity.table] || []).forEach((field) => {
    constraints.push(`  constraint ${entity.table}_${field}_key unique (${field})`);
  });
  return constraints;
}

export const USER_PROFILE_TABLE = 'user_profile';

export const HELPER_SQL = `-- Role helpers. They read the profile row of the signed-in user, so every policy below is
-- evaluated by the database, never by the browser.
create or replace function public.current_staff_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select p.staff_role from public.user_profile p where p.id = auth.uid()), 'none');
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_profile p
    where p.id = auth.uid() and (p.role = 'admin' or p.staff_role = 'administrator')
  );
$$;

create or replace function public.touch_updated_date()
returns trigger
language plpgsql
as $$
begin
  new.updated_date = now();
  return new;
end;
$$;

-- A profile row is created for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profile (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''), 'user')
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Role, staff role and student link may only be changed by an administrator.
create or replace function public.guard_user_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
      or new.staff_role is distinct from old.staff_role
      or new.student_id is distinct from old.student_id then
      raise exception 'Only an administrator can change roles or link student accounts';
    end if;
  end if;
  return new;
end;
$$;

-- The audit log is append-only: no screen may edit or delete an entry.
create or replace function public.audit_log_immutable()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_log is append-only';
end;
$$;`;

function userProfileTable() {
  return `create table if not exists public.user_profile (
  id uuid primary key references auth.users(id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  email text,
  full_name text,
  role text not null default 'user' check (role in ('admin', 'user')),
  staff_role text check (staff_role in ('administrator', 'leader', 'gate_operator', 'student')),
  student_id text,
  phone text,
  is_active boolean not null default true
);

comment on table public.user_profile is 'Application profile for every auth user. Replaces the platform User entity.';`;
}

export function buildSchemaSql(entities) {
  const blocks = [
    '-- SchoolGate — Supabase / PostgreSQL schema',
    '-- Generated from the entity definitions in supabase/entities/. Do not edit by hand: regenerate.',
    '',
    'create extension if not exists "pgcrypto";',
    '',
    HELPER_SQL,
    '',
    userProfileTable(),
    '',
  ];

  entities
    .filter((entity) => entity.name !== 'User')
    .forEach((entity) => {
      const columns = [
        ...BUILT_IN_COLUMNS,
        ...entity.fields.map((field) => columnSql(entity, field, entity.schema.properties[field])),
        ...constraintSql(entity),
      ];
      blocks.push(
        `create table if not exists public.${entity.table} (`,
        columns.join(',\n'),
        ');',
        '',
        `comment on table public.${entity.table} is 'Replaces the platform ${entity.name} entity.';`,
        '',
      );
    });

  blocks.push('-- Indexes on relationship columns', '');
  entities
    .filter((entity) => entity.name !== 'User')
    .forEach((entity) => {
      entity.fields
        .filter((field) => field.endsWith('_id') && field !== 'created_by_id')
        .forEach((field) => {
          blocks.push(`create index if not exists ${entity.table}_${field}_idx on public.${entity.table} (${field});`);
        });
    });

  blocks.push(
    '',
    '-- updated_date maintenance',
    '',
    'do $$',
    'declare',
    '  target record;',
    'begin',
    '  for target in',
    "    select tablename from pg_tables where schemaname = 'public' and tablename <> 'audit_log'",
    '  loop',
    "    execute format('drop trigger if exists %I_touch_updated on public.%I', target.tablename, target.tablename);",
    "    execute format('create trigger %I_touch_updated before update on public.%I for each row execute function public.touch_updated_date()', target.tablename, target.tablename);",
    '  end loop;',
    'end;',
    '$$;',
    '',
    '-- Profile provisioning and role guard',
    '',
    'drop trigger if exists on_auth_user_created on auth.users;',
    'create trigger on_auth_user_created',
    '  after insert on auth.users',
    '  for each row execute function public.handle_new_user();',
    '',
    'drop trigger if exists user_profile_role_guard on public.user_profile;',
    'create trigger user_profile_role_guard',
    '  before update on public.user_profile',
    '  for each row execute function public.guard_user_profile_role();',
    '',
    '-- Audit log stays append-only at the database level',
    '',
    'drop trigger if exists audit_log_no_update on public.audit_log;',
    'create trigger audit_log_no_update',
    '  before update or delete on public.audit_log',
    '  for each row execute function public.audit_log_immutable();',
    '',
  );

  return blocks.join('\n');
}

function fieldCondition(field, value) {
  const column = field.replace(/^data\./, '');
  if (value === '{{user.id}}') return `${column} = auth.uid()::text`;
  if (value === '{{user.email}}') {
    return `${column} = (select email from public.user_profile where id = auth.uid())`;
  }
  if (Array.isArray(value)) {
    return `${column} = any (array[${value.map((item) => `'${quote(item)}'`).join(', ')}]::text[])`;
  }
  if (typeof value === 'boolean') return `${column} = ${value}`;
  if (typeof value === 'number') return `${column} = ${value}`;
  return `${column} = '${quote(value)}'`;
}

function conditionSql(condition = {}) {
  const parts = [];
  if (condition.role) {
    parts.push(condition.role === 'admin' ? 'public.is_admin()' : `public.current_staff_role() = '${quote(condition.role)}'`);
  }
  if (condition.email) {
    parts.push(`(select email from public.user_profile where id = auth.uid()) = '${quote(condition.email)}'`);
  }
  // Inside a user_condition, `data.<field>` describes the signed-in user's own record, so it must be
  // read from user_profile — never from the row being written.
  Object.entries(condition)
    .filter(([key]) => key.startsWith('data.'))
    .forEach(([key, value]) => {
      const field = key.slice('data.'.length);
      if (field === 'staff_role') {
        parts.push(`public.current_staff_role() = '${quote(value)}'`);
      } else if (field === 'role') {
        parts.push(
          value === 'admin'
            ? 'public.is_admin()'
            : `(select role from public.user_profile where id = auth.uid()) = '${quote(value)}'`,
        );
      } else if (value === '{{user.id}}') {
        parts.push(`(select id from public.user_profile where id = auth.uid()) = auth.uid()`);
      } else {
        parts.push(`(select ${field} from public.user_profile where id = auth.uid()) = '${quote(value)}'`);
      }
    });
  if (!parts.length) return 'false';
  return parts.length === 1 ? parts[0] : `(${parts.join(' and ')})`;
}

function ruleSql(rule) {
  if (rule === undefined || rule === null || rule === false) return null;
  if (typeof rule !== 'object') return null;
  if (Array.isArray(rule.$or)) {
    const parts = rule.$or.map(ruleSql).filter(Boolean);
    if (!parts.length) return null;
    return parts.length === 1 ? parts[0] : `(${parts.join(' or ')})`;
  }
  if (rule.user_condition) return conditionSql(rule.user_condition);
  const entries = Object.entries(rule);
  if (!entries.length) return 'true';
  return entries.map(([key, value]) => fieldCondition(key, value)).join(' and ');
}

const POLICY_OPERATIONS = [
  { rule: 'read', sql: 'select', clause: 'using', suffix: 'read' },
  { rule: 'create', sql: 'insert', clause: 'with check', suffix: 'insert' },
  { rule: 'update', sql: 'update', clause: 'using', suffix: 'update' },
  { rule: 'delete', sql: 'delete', clause: 'using', suffix: 'delete' },
];

export function buildRlsSql(entities) {
  const blocks = [
    '-- SchoolGate — Supabase row-level security',
    '-- Derived from the rls blocks of the entity definitions. Re-run after every schema change.',
    '',
    HELPER_SQL,
    '',
  ];

  entities.forEach((entity) => {
    const table = entity.table === USER_PROFILE_TABLE ? USER_PROFILE_TABLE : entity.table;
    blocks.push(`-- ${entity.name}`, `alter table public.${table} enable row level security;`, '');

    if (entity.name === 'User') {
      blocks.push(
        `drop policy if exists ${table}_read on public.${table};`,
        `create policy ${table}_read on public.${table} for select to authenticated using (id = auth.uid() or public.is_admin());`,
        `drop policy if exists ${table}_insert on public.${table};`,
        `create policy ${table}_insert on public.${table} for insert to authenticated with check (public.is_admin());`,
        `drop policy if exists ${table}_update on public.${table};`,
        `create policy ${table}_update on public.${table} for update to authenticated using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());`,
        `drop policy if exists ${table}_delete on public.${table};`,
        `create policy ${table}_delete on public.${table} for delete to authenticated using (public.is_admin());`,
        '',
      );
      return;
    }

    POLICY_OPERATIONS.forEach((operation) => {
      const expression = ruleSql(entity.schema?.rls?.[operation.rule]);
      if (!expression) {
        blocks.push(`-- ${operation.sql}: denied by the entity definition (no policy granted)`);
        return;
      }
      const name = `${table}_${operation.suffix}`;
      blocks.push(`drop policy if exists ${name} on public.${table};`);
      if (operation.sql === 'insert') {
        blocks.push(`create policy ${name} on public.${table} for insert to authenticated with check (${expression});`);
      } else if (operation.sql === 'update') {
        blocks.push(
          `create policy ${name} on public.${table} for update to authenticated using (${expression}) with check (${expression});`,
        );
      } else {
        blocks.push(
          `create policy ${name} on public.${table} for ${operation.sql} to authenticated ${operation.clause} (${expression});`,
        );
      }
    });
    blocks.push('');
  });

  return blocks.join('\n');
}

export function countPolicies(rlsSql) {
  return [...rlsSql.matchAll(/^create policy /gm)].length;
}

export function countTables(schemaSql) {
  return [...schemaSql.matchAll(/^create table if not exists public\.(\w+)/gm)].length;
}

export function buildConfigToml() {
  return `# Supabase local development configuration for SchoolGate.
# Start the stack with: supabase start
project_id = "schoolgate"

[api]
enabled = true
port = 54321
schemas = ["public", "graphql_public"]
extra_search_path = ["public", "extensions"]
max_rows = 1000

[db]
port = 54322
shadow_port = 54320
major_version = 15

[studio]
enabled = true
port = 54323

[inbucket]
enabled = true
port = 54324

[auth]
enabled = true
site_url = "http://localhost:5173"
additional_redirect_urls = ["http://localhost:5173", "http://localhost:4173", "https://*.vercel.app"]
jwt_expiry = 3600
enable_signup = true

[auth.email]
enable_signup = true
double_confirm_changes = true
enable_confirmations = false

[storage]
enabled = true
file_size_limit = "10MiB"

[edge_runtime]
enabled = true
policy = "oneshot"
`;
}

export function buildSeedNotes(entities) {
  return `# Seed data

SchoolGate has no demo seed by design: student names, guardian phone numbers and card UIDs are
personal data and must never be committed to a repository.

Two supported ways to fill a fresh database:

1. **From the platform (recommended for the first migration).** In the app, open
   *Snapshot & migration centre → Authorised records export* and confirm the export. It writes one
   JSON file per collection. Load those files in this order so relationships resolve:

${entities
  .filter((entity) => entity.name !== 'User')
  .map((entity, index) => `   ${index + 1}. \`${entity.name}\` → \`public.${entity.table}\``)
  .join('\n')}

2. **Manually.** Create the school settings row first (\`app_setting\`), then students, then cards,
   then permissions. Use \`supabase/seed/app_defaults.sql\` as the template for the settings row and
   replace the values with the school's own.

\`app_setting\` is the only table that may be seeded with sample values, and only in development.
`;
}

export function buildAppDefaultsSql() {
  return `-- Development-only starting point for the school settings row.
-- Replace every value with the school's own before using this in production.
insert into public.app_setting (
  school_name,
  academic_year,
  timezone,
  student_id_prefix,
  student_id_digits,
  default_short_hours,
  overdue_grace_minutes,
  session_timeout_minutes,
  scanner_terminator,
  scanner_min_length,
  scanner_sound
) values (
  'Your school name',
  '2026',
  'Africa/Johannesburg',
  'SG',
  5,
  2,
  0,
  30,
  'enter',
  4,
  true
);
`;
}
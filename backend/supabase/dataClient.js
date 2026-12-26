// Supabase data adapter for SchoolGate.
//
// This module implements the entity surface the screens already use (list, filter, get, create,
// update, delete, bulkCreate, bulkUpdate, updateMany, deleteMany, count) on top of Postgres.
// It is a reference implementation written for the migration: review it and test it against a
// staging database before it carries real gate traffic.
//
// It lives outside frontend/src on purpose: @supabase/supabase-js is not installed in the project
// yet, so importing it from the app would break the build. To switch the application over:
//   1. npm --prefix frontend install @supabase/supabase-js
//   2. copy this file to frontend/src/api/supabase.js
//   3. in frontend/src/lib/db.js, import { entities } from '@/api/supabase'
// Nothing else in the screens needs to change.

import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY before starting the app.');
}

export const supabase = createClient(url, anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

// Entity name -> table, generated from the entity definitions.
export const TABLES = {
  AppSetting: 'app_setting',
  AuditLog: 'audit_log',
  Checkpoint: 'checkpoint',
  ExportArtifact: 'export_artifact',
  MovementRecord: 'movement_record',
  Notification: 'notification',
  NotificationSetting: 'notification_setting',
  RfidCard: 'rfid_card',
  ScanEvent: 'scan_event',
  SecurityAlert: 'security_alert',
  Student: 'student',
  StudentPermission: 'student_permission',
  User: 'user_profile',
};

const PAGE = 50;

function applyFilters(builder, query = {}) {
  let next = builder;
  Object.entries(query).forEach(([field, value]) => {
    if (field === '$or') {
      if (!Array.isArray(value)) throw new Error('$or expects an array');
      const parts = value.map((branch) => {
        const entries = Object.entries(branch || {});
        if (entries.length !== 1) throw new Error('Each $or branch must have exactly one field');
        const [key, expected] = entries[0];
        if (typeof expected !== 'string' && typeof expected !== 'number') {
          throw new Error('Only equality branches are supported in $or');
        }
        return `${key}.eq.${expected}`;
      });
      next = next.or(parts.join(','));
      return;
    }
    if (field === '$regex') throw new Error('$regex is not supported at the top level');
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.entries(value).forEach(([operator, expected]) => {
        if (operator === '$in') next = next.in(field, expected);
        else if (operator === '$nin') next = next.not(field, 'in', `(${expected.join(',')})`);
        else if (operator === '$ne') next = next.neq(field, expected);
        else if (operator === '$gt') next = next.gt(field, expected);
        else if (operator === '$gte') next = next.gte(field, expected);
        else if (operator === '$lt') next = next.lt(field, expected);
        else if (operator === '$lte') next = next.lte(field, expected);
        else if (operator === '$exists') next = expected ? next.not(field, 'is', null) : next.is(field, null);
        else if (operator === '$regex') next = next.filter(field, 'imatch', expected);
        else throw new Error(`Unsupported operator ${operator}`);
      });
      return;
    }
    if (value === null || value === undefined) next = next.is(field, null);
    else next = next.eq(field, value);
  });
  return next;
}

function applySort(builder, sort) {
  if (!sort) return builder;
  const descending = sort.startsWith('-');
  const column = descending ? sort.slice(1) : sort;
  return builder.order(column, { ascending: !descending });
}

function entity(table) {
  const from = () => supabase.from(table);

  return {
    async list(sort, limit) {
      const builder = applySort(from().select('*').limit(limit || 500), sort);
      const { data, error } = await builder;
      if (error) throw error;
      return data;
    },

    async filter(query = {}, options = {}) {
      const wantsPage = options && Object.keys(options).length > 0;
      const limit = options?.limit || PAGE;
      let builder = applyFilters(from().select('*', { count: 'exact' }), query);
      builder = applySort(builder, options?.sort);
      const offset = options?.cursor ? Number(options.cursor) : 0;
      builder = builder.range(offset, offset + limit - 1);
      const { data, error, count } = await builder;
      if (error) throw error;
      if (!wantsPage) return data;
      const nextOffset = offset + limit;
      return {
        items: data,
        has_more: (count || 0) > nextOffset,
        next_cursor: (count || 0) > nextOffset ? String(nextOffset) : null,
      };
    },

    async get(id) {
      const { data, error } = await from().select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data;
    },

    async create(record) {
      const { data, error } = await from().insert(record).select().single();
      if (error) throw error;
      return data;
    },

    async bulkCreate(records) {
      const { data, error } = await from().insert(records).select();
      if (error) throw error;
      return data;
    },

    async update(id, patch) {
      const { data, error } = await from().update(patch).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },

    async bulkUpdate(records) {
      const results = [];
      for (const record of records) {
        const { id, ...patch } = record;
        const { data, error } = await from().update(patch).eq('id', id).select().single();
        if (error) throw error;
        results.push(data);
      }
      return results;
    },

    async updateMany(query, update) {
      if (!update || !Object.keys(update).length) throw new Error('updateMany needs an update payload');
      if (Object.keys(update).some((key) => key.startsWith('$'))) {
        throw new Error('Mongo-style update operators are not supported: pass a plain object');
      }
      const builder = applyFilters(from().update(update), query);
      const { data, error } = await builder.select();
      if (error) throw error;
      return { updated: data.length, has_more: false };
    },

    async deleteMany(query) {
      const builder = applyFilters(from().delete(), query);
      const { data, error } = await builder.select();
      if (error) throw error;
      return { deleted: data.length };
    },

    async delete(id) {
      const { error } = await from().delete().eq('id', id);
      if (error) throw error;
      return true;
    },

    async count(query = {}) {
      const builder = applyFilters(from().select('*', { count: 'exact', head: true }), query);
      const { count, error } = await builder;
      if (error) throw error;
      return count || 0;
    },

    async aggregate() {
      throw new Error(
        'aggregate() needs a SQL function on the server. Add one to supabase/migrations and call it with supabase.rpc(...). See docs/API_DOCUMENTATION.md.',
      );
    },
  };
}

export const entities = Object.fromEntries(
  Object.entries(TABLES).map(([name, table]) => [name, entity(table)]),
);

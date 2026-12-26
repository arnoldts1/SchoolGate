import { entities } from '@/api/supabase';

export const db = entities;

// The SDK returns a plain array without options and a { items } page with them.
export async function list(entity, query = {}, options) {
  const result = options ? await entity.filter(query, options) : await entity.filter(query);
  return Array.isArray(result) ? result : result?.items || [];
}

export async function count(entity, query = {}) {
  try {
    return await entity.count(query);
  } catch {
    return 0;
  }
}

export const todayStartIso = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date.toISOString();
};

export const isSameDay = (value) => {
  if (!value) return false;
  const date = new Date(value);
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
};
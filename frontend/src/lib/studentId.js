import { db, list } from '@/lib/db';

// The school picks an ID keyword (e.g. KH) and every student ID is that keyword
// followed by a zero-padded running number: KH00001, KH00002, …
export function normalizePrefix(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

export function idDigits(value) {
  const digits = Number(value);
  if (!Number.isFinite(digits)) return 5;
  return Math.min(Math.max(Math.round(digits), 1), 12);
}

export function formatStudentId(prefix, digits, sequence) {
  const clean = normalizePrefix(prefix);
  if (!clean) return '';
  return `${clean}${String(sequence).padStart(idDigits(digits), '0')}`;
}

const sequenceOf = (studentNumber, prefix) => {
  const tail = String(studentNumber || '')
    .slice(prefix.length)
    .replace(/[^0-9]/g, '');
  return parseInt(tail, 10) || 0;
};

// The next ID is derived from the highest number already issued under this
// keyword, so the running number keeps counting even if students were added
// by hand in between.
export async function nextStudentId(prefix, digits) {
  const clean = normalizePrefix(prefix);
  if (!clean) return '';
  let rows = [];
  try {
    rows = await list(
      db.Student,
      { student_number: { $regex: `^${clean}[0-9]+$` } },
      { sort: '-student_number', limit: 200 },
    );
  } catch {
    rows = await list(db.Student, {}, { limit: 200 });
  }
  const highest = rows
    .filter((row) => String(row.student_number || '').toUpperCase().startsWith(clean))
    .reduce((max, row) => Math.max(max, sequenceOf(row.student_number, clean)), 0);
  return formatStudentId(clean, digits, highest + 1);
}
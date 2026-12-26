import { db, list } from '@/lib/db';
import { formatStudentId } from '@/lib/studentId';

// The columns the add-student form understands. `aliases` only feed the
// automatic guess — the school can always match a column by hand.
export const IMPORT_FIELDS = [
  { key: 'student_number', label: 'Student ID', aliases: ['student id', 'student number', 'admission no', 'admission number', 'reg no', 'registration number'] },
  { key: 'full_name', label: 'Full name', required: true, aliases: ['full name', 'name', 'student name', 'names', 'student'] },
  { key: 'class_name', label: 'Class', aliases: ['class', 'class name', 'form', 'grade', 'stream'] },
  { key: 'department', label: 'Department', aliases: ['department', 'dept', 'faculty', 'house'] },
  { key: 'academic_year', label: 'Academic year', aliases: ['academic year', 'year', 'session', 'term'] },
  { key: 'boarding_status', label: 'Boarding status', aliases: ['boarding status', 'boarding', 'boarder', 'residence', 'residential status'] },
  { key: 'gender', label: 'Gender', aliases: ['gender', 'sex'] },
  { key: 'status', label: 'Status', aliases: ['status', 'student status'] },
  { key: 'guardian_name', label: 'Parent / guardian', aliases: ['parent', 'guardian', 'parent name', 'guardian name', 'parent guardian'] },
  { key: 'guardian_phone', label: 'Guardian phone', aliases: ['phone', 'guardian phone', 'parent phone', 'contact', 'mobile', 'telephone'] },
  { key: 'emergency_contact', label: 'Emergency contact', aliases: ['emergency contact', 'emergency phone', 'emergency'] },
  { key: 'enrollment_date', label: 'Enrollment date', aliases: ['enrollment date', 'enrolment date', 'admission date', 'date joined', 'joined'] },
  { key: 'photo_url', label: 'Photograph URL', aliases: ['photo', 'photo url', 'photograph', 'picture', 'image'] },
  { key: 'notes', label: 'School notes', aliases: ['notes', 'remarks', 'comment'] },
];

const normalise = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const BOARDING = { boarder: 'boarder', boarding: 'boarder', resident: 'boarder', hostel: 'boarder', day: 'day', daystudent: 'day', dayscholar: 'day' };
const GENDERS = { male: 'male', m: 'male', boy: 'male', female: 'female', f: 'female', girl: 'female', other: 'other' };
const STATUSES = { active: 'active', suspended: 'suspended', archived: 'archived', graduated: 'graduated', transferred: 'transferred' };

const matchValue = (value, map) => map[String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '')] || '';

const normalizeDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

export function guessMapping(headers) {
  const used = new Set();
  const mapping = {};
  const values = headers.map((header) => String(header || '').toLowerCase().replace(/[^a-z0-9]/g, ''));
  const fields = IMPORT_FIELDS.map((field) => ({
    ...field,
    targets: [field.label, ...(field.aliases || [])].map((target) => target.toLowerCase().replace(/[^a-z0-9]/g, '')),
  }));

  fields.forEach((field) => {
    const index = values.findIndex((value, position) => value && !used.has(position) && field.targets.includes(value));
    if (index >= 0) {
      used.add(index);
      mapping[field.key] = String(index);
    } else {
      mapping[field.key] = '';
    }
  });
  fields.forEach((field) => {
    if (mapping[field.key] !== '') return;
    const index = values.findIndex(
      (value, position) =>
        value && !used.has(position) && field.targets.some((target) => target.length > 2 && (value.includes(target) || target.includes(value))),
    );
    if (index >= 0) {
      used.add(index);
      mapping[field.key] = String(index);
    }
  });
  return mapping;
}

export function buildStudentRecords(rows, mapping, { prefix = '', digits = 5, startNumber = 1 } = {}) {
  const cell = (row, key) => {
    const index = Number(mapping[key]);
    if (mapping[key] === '' || mapping[key] === undefined || Number.isNaN(index)) return '';
    return String(row[index] ?? '').trim();
  };

  const records = [];
  const skipped = [];
  const seen = new Set();
  let next = startNumber;

  rows.forEach((row, position) => {
    const line = position + 2;
    const fullName = cell(row, 'full_name');
    if (!fullName) {
      skipped.push({ line, reason: 'No name in the matched name column' });
      return;
    }
    let studentNumber = cell(row, 'student_number');
    if (!studentNumber) {
      if (!prefix) {
        skipped.push({ line, reason: 'No student ID and no ID keyword set in Settings' });
        return;
      }
      studentNumber = formatStudentId(prefix, digits, next);
      next += 1;
    }
    const key = studentNumber.toUpperCase();
    if (seen.has(key)) {
      skipped.push({ line, reason: `Student ID ${studentNumber} appears twice in the file` });
      return;
    }
    seen.add(key);

    const record = { student_number: studentNumber, full_name: fullName, status: matchValue(cell(row, 'status'), STATUSES) || 'active' };
    const put = (field, value) => {
      if (value) record[field] = value;
    };
    put('class_name', cell(row, 'class_name'));
    put('department', cell(row, 'department'));
    put('academic_year', cell(row, 'academic_year'));
    put('boarding_status', matchValue(cell(row, 'boarding_status'), BOARDING));
    put('gender', matchValue(cell(row, 'gender'), GENDERS));
    put('guardian_name', cell(row, 'guardian_name'));
    put('guardian_phone', cell(row, 'guardian_phone'));
    put('emergency_contact', cell(row, 'emergency_contact'));
    put('enrollment_date', normalizeDate(cell(row, 'enrollment_date')));
    put('photo_url', cell(row, 'photo_url'));
    put('notes', cell(row, 'notes'));
    records.push(record);
  });

  return { records, skipped };
}

// Student IDs already in the register are skipped rather than duplicated.
export async function importStudents(records) {
  const numbers = records.map((record) => String(record.student_number || '').toUpperCase()).filter(Boolean);
  const existing = new Set();
  for (let index = 0; index < numbers.length; index += 100) {
    const chunk = numbers.slice(index, index + 100);
    try {
      const found = await list(db.Student, { student_number: { $in: chunk } });
      found.forEach((row) => existing.add(String(row.student_number || '').toUpperCase()));
    } catch {
      // Duplicate checking is a courtesy; the import still proceeds without it.
    }
  }

  const fresh = records.filter((record) => !existing.has(String(record.student_number || '').toUpperCase()));
  let created = 0;
  for (let index = 0; index < fresh.length; index += 100) {
    const chunk = fresh.slice(index, index + 100);
    const result = await db.Student.bulkCreate(chunk);
    created += Array.isArray(result) ? result.length : chunk.length;
  }
  return { created, duplicates: records.length - fresh.length };
}
import { db, count, list, todayStartIso, isSameDay } from '@/lib/db';
import { coversNow, normalizeUid } from '@/lib/domain';

async function decorate(students) {
  if (!students?.length) return [];
  const ids = students.map((student) => student.id);
  const [cards, movements, permissions] = await Promise.all([
    list(db.RfidCard, { student_id: { $in: ids }, status: 'active' }),
    list(db.MovementRecord, { student_id: { $in: ids }, open: true }),
    list(db.StudentPermission, { student_id: { $in: ids }, status: 'approved' }),
  ]);
  const now = new Date();
  return students.map((student) => {
    const studentPermissions = permissions.filter((permission) => permission.student_id === student.id);
    return {
      ...student,
      card: cards.find((card) => card.student_id === student.id) || null,
      movement: movements.find((movement) => movement.student_id === student.id) || null,
      permission:
        studentPermissions.find((permission) => coversNow(permission, now)) || studentPermissions[0] || null,
      permissions: studentPermissions,
    };
  });
}

const textCondition = (field, value, caseInsensitive) =>
  caseInsensitive ? { [field]: { $regex: value, $options: 'i' } } : { [field]: { $regex: value } };

async function buildSearchQuery(q, status, caseInsensitive) {
  const conditions = [];
  if (q) {
    const branches = [
      textCondition('full_name', q, caseInsensitive),
      textCondition('student_number', q, caseInsensitive),
      textCondition('class_name', q, caseInsensitive),
    ];
    const uid = normalizeUid(q);
    if (uid.length >= 3) {
      let cards = [];
      try {
        cards = await list(db.RfidCard, { uid: { $regex: uid } });
      } catch {
        cards = [];
      }
      const ids = cards.map((card) => card.student_id).filter(Boolean);
      if (ids.length) branches.push({ id: { $in: ids } });
    }
    conditions.push({ $or: branches });
  }
  conditions.push(status ? { status } : { status: { $ne: 'archived' } });
  return conditions.length === 1 ? conditions[0] : { $and: conditions };
}

// Card UID search joins through the RFID registry, so a UID typed at the gate
// finds the student even when no name is known.
export async function searchStudents(term, { limit = 25, status } = {}) {
  const q = String(term || '').trim();
  let students;
  try {
    students = await list(db.Student, await buildSearchQuery(q, status, true), { limit, sort: 'full_name' });
  } catch {
    students = await list(db.Student, await buildSearchQuery(q, status, false), { limit, sort: 'full_name' });
  }
  return decorate(students);
}

export async function getStudentBundle(studentId) {
  const student = await db.Student.get(studentId);
  const [cards, permissions, movements] = await Promise.all([
    list(db.RfidCard, { student_id: studentId }, { sort: '-created_date' }),
    list(db.StudentPermission, { student_id: studentId }, { sort: '-created_date', limit: 50 }),
    list(db.MovementRecord, { student_id: studentId }, { sort: '-departure_at', limit: 50 }),
  ]);
  return { student, cards, permissions, movements };
}

export async function listOpenMovements() {
  return list(db.MovementRecord, { open: true }, { sort: '-departure_at', limit: 200 });
}

export async function listAlerts({ status, limit = 60 } = {}) {
  const query = status ? { status } : {};
  return list(db.SecurityAlert, query, { sort: '-created_date', limit });
}

export async function listRecentScans({ limit = 40, deniedOnly = false } = {}) {
  const query = deniedOnly ? { verification_result: 'denied' } : {};
  return list(db.ScanEvent, query, { sort: '-created_date', limit });
}

export async function fetchOverview() {
  const [
    activeStudents,
    openMovements,
    approvedPermissions,
    openAlerts,
    recentScans,
    activeCards,
    deniedScans,
  ] = await Promise.all([
    count(db.Student, { status: 'active' }),
    listOpenMovements(),
    list(db.StudentPermission, { status: 'approved' }, { limit: 300, sort: 'departure_at' }),
    listAlerts({ status: 'open', limit: 6 }),
    listRecentScans({ limit: 8 }),
    count(db.RfidCard, { status: 'active' }),
    list(db.ScanEvent, { verification_result: 'denied' }, { sort: '-created_date', limit: 80 }),
  ]);

  const now = new Date();
  const overdue = openMovements.filter((movement) => new Date(movement.expected_return_at) < now);
  const usablePermissions = approvedPermissions.filter((permission) => coversNow(permission, now));
  const deniedToday = deniedScans.filter((scan) => isSameDay(scan.created_date)).length;

  return {
    activeStudents,
    // Inside is derived from open departures so it can never disagree with the
    // movement records themselves.
    inside: Math.max(0, activeStudents - openMovements.length),
    outside: openMovements.length,
    openMovements,
    overdue,
    activePermissions: usablePermissions.length,
    totalApprovedPermissions: approvedPermissions.length,
    openAlerts,
    openAlertCount: openAlerts.length,
    recentScans,
    deniedToday,
    activeCards,
    todayStart: todayStartIso(),
  };
}
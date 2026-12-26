export const normalizeUid = (raw) =>
  String(raw ?? '')
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '');

export const nowIso = () => new Date().toISOString();

export const PERMISSION_TYPE_LABEL = {
  short: 'Short permission',
  going_home: 'Going home',
  long_term: 'Long-term permission',
  emergency: 'Emergency permission',
  special: 'Special permission',
};

export function permissionCode() {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `PM-${stamp}${rand}`;
}

const timeOf = (value) => new Date(value).getTime();

export const coversNow = (permission, now = new Date()) => {
  if (!permission) return false;
  const from = timeOf(permission.departure_at);
  const to = timeOf(permission.expected_return_at);
  const t = now.getTime();
  return Number.isFinite(from) && Number.isFinite(to) && from <= t && t <= to;
};

// Single source of truth for whether a permission authorises a departure.
// `usedIds` holds permission ids already tied to a movement cycle.
export function evaluatePermission(permission, now = new Date(), usedIds = new Set()) {
  if (!permission) return { valid: false, reason: 'no_permission' };
  if (permission.status === 'revoked') return { valid: false, reason: 'permission_revoked' };
  if (permission.status === 'cancelled') return { valid: false, reason: 'no_permission' };
  if (usedIds.has(permission.id) || permission.status === 'completed')
    return { valid: false, reason: 'permission_already_used' };
  const departure = timeOf(permission.departure_at);
  const expectedReturn = timeOf(permission.expected_return_at);
  if (!Number.isFinite(departure) || !Number.isFinite(expectedReturn))
    return { valid: false, reason: 'no_permission' };
  if (now.getTime() < departure) return { valid: false, reason: 'permission_not_yet_valid' };
  if (now.getTime() > expectedReturn) return { valid: false, reason: 'permission_expired' };
  return { valid: true, reason: null };
}

export function denialReason(permissions = [], now = new Date(), usedIds = new Set()) {
  const withUsage = permissions.map((permission) => ({ permission, used: usedIds.has(permission.id) }));
  const revoked = withUsage.find(({ permission }) => permission.status === 'revoked' && coversNow(permission, now));
  if (revoked) return { reason: 'permission_revoked', permission: revoked.permission };
  const usedNow = withUsage.find(
    ({ permission, used: isUsed }) => (isUsed || permission.status === 'completed') && coversNow(permission, now),
  );
  if (usedNow) return { reason: 'permission_already_used', permission: usedNow.permission };
  const upcoming = withUsage
    .filter(({ permission }) => permission.status === 'approved' && timeOf(permission.departure_at) > now.getTime())
    .sort((a, b) => timeOf(a.permission.departure_at) - timeOf(b.permission.departure_at))[0];
  if (upcoming) return { reason: 'permission_not_yet_valid', permission: upcoming.permission };
  const expired = withUsage
    .filter(({ permission }) => timeOf(permission.expected_return_at) < now.getTime())
    .sort((a, b) => timeOf(b.permission.expected_return_at) - timeOf(a.permission.expected_return_at))[0];
  if (expired) return { reason: 'permission_expired', permission: expired.permission };
  const cancelled = withUsage.find(({ permission }) => permission.status === 'cancelled');
  if (cancelled) return { reason: 'no_permission', permission: cancelled.permission };
  return { reason: 'no_permission', permission: permissions[0] || null };
}

// Stored status only records decisions (approved / revoked / cancelled).
// Movement outcomes and elapsed time are derived so history stays truthful.
export function effectivePermissionStatus(permission, movements = [], now = new Date()) {
  if (!permission) return 'approved';
  if (permission.status === 'revoked') return 'revoked';
  if (permission.status === 'cancelled') return 'cancelled';
  const linked = movements.filter((movement) => movement.permission_id === permission.id);
  if (linked.some((movement) => movement.open !== false)) return 'approved';
  if (linked.length > 0) return 'completed';
  if (permission.status === 'completed') return 'completed';
  if (timeOf(permission.expected_return_at) < now.getTime()) return 'expired';
  return 'approved';
}

export const permissionTypeLabel = (permission) =>
  permission?.custom_type ||
  PERMISSION_TYPE_LABEL[permission?.permission_type] ||
  permission?.permission_type ||
  '—';

export function permissionSummary(permission) {
  if (!permission) return null;
  return {
    id: permission.id,
    permission_code: permission.permission_code,
    permission_type: permission.permission_type,
    custom_type: permission.custom_type,
    type_label: permissionTypeLabel(permission),
    reason: permission.reason,
    destination: permission.destination,
    departure_at: permission.departure_at,
    expected_return_at: permission.expected_return_at,
    status: permission.status,
    approved_by_name: permission.approved_by_name,
    approved_at: permission.approved_at,
    revoked_at: permission.revoked_at,
    revocation_reason: permission.revocation_reason,
    notes: permission.notes,
  };
}

// The live movement state is never stored on the student record: it is derived
// from the single open movement cycle, so a card scan can never leave the two
// out of step.
export function studentSummary(student, state) {
  if (!student) return null;
  return {
    id: student.id,
    full_name: student.full_name,
    student_number: student.student_number,
    class_name: student.class_name,
    department: student.department,
    photo_url: student.photo_url,
    status: student.status,
    current_state: state || 'inside',
    boarding_status: student.boarding_status,
    academic_year: student.academic_year,
    guardian_name: student.guardian_name,
    guardian_phone: student.guardian_phone,
    emergency_contact: student.emergency_contact,
    enrollment_date: student.enrollment_date,
    gender: student.gender,
    notes: student.notes,
    user_id: student.user_id,
  };
}

export function movementSummary(movement, now = new Date()) {
  if (!movement) return null;
  const overdueMinutes = movement.returned_at
    ? movement.overdue_minutes || 0
    : Math.max(0, Math.round((now.getTime() - timeOf(movement.expected_return_at)) / 60000));
  return {
    id: movement.id,
    student_id: movement.student_id,
    student_name: movement.student_name,
    student_number: movement.student_number,
    class_name: movement.class_name,
    photo_url: movement.photo_url,
    permission_id: movement.permission_id,
    permission_code: movement.permission_code,
    permission_type: movement.permission_type,
    destination: movement.destination,
    departure_at: movement.departure_at,
    expected_return_at: movement.expected_return_at,
    returned_at: movement.returned_at,
    open: movement.open !== false,
    overdue: !!movement.overdue || (!movement.returned_at && overdueMinutes > 0),
    overdue_minutes: overdueMinutes,
    departure_checkpoint_name: movement.departure_checkpoint_name,
    return_checkpoint_name: movement.return_checkpoint_name,
    departure_operator_name: movement.departure_operator_name,
    return_operator_name: movement.return_operator_name,
  };
}
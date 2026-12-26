import { db, list } from '@/lib/db';
import {
  denialReason,
  evaluatePermission,
  movementSummary,
  normalizeUid,
  permissionCode,
  permissionSummary,
  permissionTypeLabel,
  studentSummary,
} from '@/lib/domain';
import { raiseAlert, notifyStudent } from '@/lib/alerts';
import { writeAudit } from '@/lib/audit';
import { roleOf } from '@/lib/navigation';

const actorOf = (user) => ({
  id: user?.id || '',
  name: user?.full_name || user?.email || 'Unknown operator',
  role: roleOf(user),
});

const graceOf = (settings) => Number(settings?.overdue_grace_minutes || 0);

async function logScan(payload) {
  try {
    return await db.ScanEvent.create(payload);
  } catch (error) {
    console.error('Scan log failed:', error?.message || error);
    return null;
  }
}

async function safeStudent(studentId) {
  if (!studentId) return null;
  try {
    return await db.Student.get(studentId);
  } catch {
    return null;
  }
}

const BLOCKED_CARD_REASON = {
  lost: 'card_lost',
  disabled: 'card_disabled',
  revoked: 'card_revoked',
  replaced: 'card_disabled',
  unassigned: 'card_unassigned',
};

// Verifies one RFID scan. Writes a ScanEvent for every attempt, raises the
// matching security alert, and returns what the operator should see. Nothing
// about movement changes here — departure and return are committed separately
// after the operator confirms the physical movement.
export async function verifyScan({ rawUid, checkpoint, user, settings }) {
  const uid = normalizeUid(rawUid);
  const scannedAt = new Date();
  const scannedAtIso = scannedAt.toISOString();
  const actor = actorOf(user);
  const base = {
    uid,
    checkpoint_id: checkpoint?.id,
    checkpoint_name: checkpoint?.name,
    operator_id: actor.id,
    operator_name: actor.name,
  };

  if (!uid || uid.length < 3) {
    return { outcome: 'invalid_uid', uid, scanned_at: scannedAtIso, checkpoint };
  }

  if (!checkpoint) {
    return { outcome: 'no_checkpoint', uid, scanned_at: scannedAtIso };
  }

  const cards = await list(db.RfidCard, { uid });
  const card = cards[0];

  if (!card) {
    const scan = await logScan({
      ...base,
      event_type: 'unknown',
      outcome: 'unknown_uid',
      verification_result: 'denied',
      failure_reason: 'unknown_uid',
    });
    await raiseAlert({
      alert_type: 'unknown_card',
      title: 'Unknown RFID card presented',
      description: `An unregistered card (${uid}) was presented at ${checkpoint.name}.`,
      checkpoint,
      operator: actor,
    });
    return { outcome: 'unknown_uid', uid, scanned_at: scannedAtIso, scan_id: scan?.id, checkpoint };
  }

  const student = await safeStudent(card.student_id);

  if (card.status !== 'active') {
    const reason = BLOCKED_CARD_REASON[card.status] || 'card_disabled';
    const scan = await logScan({
      ...base,
      student_id: student?.id,
      student_name: student?.full_name,
      student_number: student?.student_number,
      class_name: student?.class_name,
      event_type: 'unknown',
      outcome: 'card_blocked',
      verification_result: 'denied',
      failure_reason: reason,
    });
    await raiseAlert({
      alert_type: card.status === 'lost' ? 'lost_card' : 'disabled_card',
      title: card.status === 'lost' ? 'Reported-lost card used' : 'Blocked RFID card used',
      description: `Card ${uid} is marked ${card.status} but was presented at ${checkpoint.name}.`,
      student,
      checkpoint,
      operator: actor,
    });
    return {
      outcome: 'card_blocked',
      reason,
      uid,
      scanned_at: scannedAtIso,
      scan_id: scan?.id,
      student: studentSummary(student),
      card,
      checkpoint,
    };
  }

  if (!student) {
    await logScan({ ...base, event_type: 'unknown', outcome: 'unknown_uid', verification_result: 'denied', failure_reason: 'unknown_uid' });
    return { outcome: 'unknown_uid', uid, scanned_at: scannedAtIso, checkpoint };
  }

  if (student.status !== 'active') {
    const scan = await logScan({
      ...base,
      student_id: student.id,
      student_name: student.full_name,
      student_number: student.student_number,
      class_name: student.class_name,
      event_type: 'unknown',
      outcome: 'student_inactive',
      verification_result: 'denied',
      failure_reason: 'student_inactive',
    });
    return {
      outcome: 'student_inactive',
      reason: 'student_inactive',
      uid,
      scanned_at: scannedAtIso,
      scan_id: scan?.id,
      student: studentSummary(student),
      card,
      checkpoint,
    };
  }

  const [movements, permissions] = await Promise.all([
    list(db.MovementRecord, { student_id: student.id }, { sort: '-departure_at', limit: 50 }),
    list(db.StudentPermission, { student_id: student.id }, { sort: '-departure_at', limit: 50 }),
  ]);
  const openMovement = movements.find((movement) => movement.open !== false) || null;
  const usedIds = new Set(movements.map((movement) => movement.permission_id).filter(Boolean));

  let intent = 'exit';
  if (checkpoint.type === 'exit') intent = 'exit';
  else if (checkpoint.type === 'entry') intent = 'entry';
  else intent = openMovement ? 'entry' : 'exit';

  const scanBase = {
    ...base,
    student_id: student.id,
    student_name: student.full_name,
    student_number: student.student_number,
    class_name: student.class_name,
  };

  if (intent === 'exit') {
    if (openMovement) {
      const scan = await logScan({
        ...scanBase,
        event_type: 'exit',
        outcome: 'already_outside',
        verification_result: 'denied',
        failure_reason: 'already_outside',
        movement_id: openMovement.id,
      });
      await raiseAlert({
        alert_type: 'duplicate_exit',
        title: 'Duplicate exit attempt',
        description: `${student.full_name} is already recorded outside since ${new Date(openMovement.departure_at).toLocaleString()}.`,
        student,
        checkpoint,
        operator: actor,
        movement_id: openMovement.id,
        category: 'manual_review',
      });
      return {
        outcome: 'already_outside',
        reason: 'already_outside',
        uid,
        scanned_at: scannedAtIso,
        scan_id: scan?.id,
        student: studentSummary(student),
        card,
        checkpoint,
        movement: movementSummary(openMovement, scannedAt),
      };
    }

    const valid = permissions.find((permission) => evaluatePermission(permission, scannedAt, usedIds).valid);

    if (valid) {
      const scan = await logScan({
        ...scanBase,
        event_type: 'exit',
        outcome: 'exit_authorized',
        verification_result: 'authorized',
        permission_id: valid.id,
      });
      return {
        outcome: 'exit_authorized',
        uid,
        scanned_at: scannedAtIso,
        scan_id: scan?.id,
        student: studentSummary(student),
        card,
        checkpoint,
        permission: permissionSummary(valid),
      };
    }

    const denial = denialReason(permissions, scannedAt, usedIds);
    const scan = await logScan({
      ...scanBase,
      event_type: 'exit',
      outcome: 'exit_denied',
      verification_result: 'denied',
      failure_reason: denial.reason,
      permission_id: denial.permission?.id,
    });
    await raiseAlert({
      alert_type:
        denial.reason === 'permission_revoked'
          ? 'revoked_permission_attempt'
          : denial.reason === 'permission_expired'
            ? 'expired_permission_attempt'
            : 'unauthorized_attempt',
      title:
        denial.reason === 'permission_revoked'
          ? 'Departure attempted with a revoked permission'
          : denial.reason === 'permission_expired'
            ? 'Departure attempted with an expired permission'
            : 'Departure attempted without a valid permission',
      description: `${student.full_name} (${student.student_number}) scanned at ${checkpoint.name}. Result: ${denial.reason}.`,
      student,
      checkpoint,
      operator: actor,
      permission_id: denial.permission?.id,
    });
    return {
      outcome: 'exit_denied',
      reason: denial.reason,
      uid,
      scanned_at: scannedAtIso,
      scan_id: scan?.id,
      student: studentSummary(student),
      card,
      checkpoint,
      permission: denial.permission ? permissionSummary(denial.permission) : null,
    };
  }

  if (!openMovement) {
    const scan = await logScan({
      ...scanBase,
      event_type: 'discrepancy',
      outcome: 'movement_discrepancy',
      verification_result: 'info',
      failure_reason: 'no_open_movement',
    });
    await raiseAlert({
      alert_type: 'movement_discrepancy',
      category: 'discrepancy',
      title: 'Movement discrepancy — arrival with no recorded departure',
      description: `${student.full_name} (${student.student_number}) scanned at ${checkpoint.name} while the system shows them inside school.`,
      student,
      checkpoint,
      operator: actor,
    });
    return {
      outcome: 'movement_discrepancy',
      reason: 'no_open_movement',
      uid,
      scanned_at: scannedAtIso,
      scan_id: scan?.id,
      student: studentSummary(student),
      card,
      checkpoint,
    };
  }

  const overdueMinutes = Math.max(
    0,
    Math.round((scannedAt.getTime() - new Date(openMovement.expected_return_at).getTime()) / 60000),
  );
  const overdue = overdueMinutes > graceOf(settings);
  const scan = await logScan({
    ...scanBase,
    event_type: 'entry',
    outcome: overdue ? 'entry_overdue' : 'entry_authorized',
    verification_result: 'authorized',
    movement_id: openMovement.id,
    permission_id: openMovement.permission_id,
  });

  return {
    outcome: overdue ? 'entry_overdue' : 'entry_authorized',
    uid,
    scanned_at: scannedAtIso,
    scan_id: scan?.id,
    student: studentSummary(student),
    card,
    checkpoint,
    movement: movementSummary(openMovement, scannedAt),
    overdue_minutes: overdueMinutes,
  };
}

export async function confirmExit({ verification, user }) {
  const actor = actorOf(user);
  const student = await db.Student.get(verification.student.id);

  const existingOpen = await list(db.MovementRecord, { student_id: student.id, open: true });
  if (existingOpen.length > 0) {
    throw new Error('This student is already recorded outside. Reload the gate before scanning again.');
  }

  const permission = await db.StudentPermission.get(verification.permission.id);
  const movements = await list(db.MovementRecord, { student_id: student.id });
  const usedIds = new Set(movements.map((movement) => movement.permission_id).filter(Boolean));
  const now = new Date();
  const verdict = evaluatePermission(permission, now, usedIds);
  if (!verdict.valid) {
    throw new Error('This permission is no longer valid, so the departure was not recorded.');
  }

  const movement = await db.MovementRecord.create({
    student_id: student.id,
    student_user_id: student.user_id || '',
    student_name: student.full_name,
    student_number: student.student_number,
    class_name: student.class_name,
    photo_url: student.photo_url || '',
    permission_id: permission.id,
    permission_code: permission.permission_code,
    permission_type: permissionTypeLabel(permission),
    destination: permission.destination || '',
    departure_at: now.toISOString(),
    expected_return_at: permission.expected_return_at,
    open: true,
    overdue: false,
    departure_checkpoint_id: verification.checkpoint.id,
    departure_checkpoint_name: verification.checkpoint.name,
    departure_operator_id: actor.id,
    departure_operator_name: actor.name,
  });

  // Two gates can confirm within the same second. Keep exactly one open cycle:
  // the earliest departure wins and any later duplicate is closed as void.
  const after = await list(db.MovementRecord, { student_id: student.id, open: true });
  let committed = movement;
  if (after.length > 1) {
    const sorted = [...after].sort((a, b) => new Date(a.departure_at) - new Date(b.departure_at));
    committed = sorted[0];
    for (const extra of sorted.slice(1)) {
      await db.MovementRecord.update(extra.id, { open: false, overdue: false, overdue_minutes: 0 });
    }
  }

  if (verification.scan_id) {
    try {
      await db.ScanEvent.update(verification.scan_id, { confirmed: true, movement_id: committed.id });
    } catch (error) {
      console.error('Could not flag scan as confirmed:', error?.message || error);
    }
  }
  await notifyStudent(student, {
    type: 'movement',
    title: 'Departure recorded',
    message: `Your exit at ${verification.checkpoint.name} was recorded. Expected back ${new Date(permission.expected_return_at).toLocaleString()}.`,
    link: '/portal',
  });
  await writeAudit(user, {
    action: 'check_out',
    entity_type: 'MovementRecord',
    entity_id: committed.id,
    entity_label: `${student.full_name} · ${student.student_number}`,
    new_values: {
      departure_at: committed.departure_at,
      checkpoint: verification.checkpoint.name,
      permission: permission.permission_code,
    },
  });

  return { movement: committed, student };
}

export async function confirmReturn({ verification, user, settings }) {
  const actor = actorOf(user);
  const movement = await db.MovementRecord.get(verification.movement.id);
  if (movement.open === false) {
    throw new Error('This return has already been recorded.');
  }

  const now = new Date();
  const overdueMinutes = Math.max(
    0,
    Math.round((now.getTime() - new Date(movement.expected_return_at).getTime()) / 60000),
  );
  const overdue = overdueMinutes > graceOf(settings);

  await db.MovementRecord.update(movement.id, {
    open: false,
    returned_at: now.toISOString(),
    overdue,
    overdue_minutes: overdueMinutes,
    return_checkpoint_id: verification.checkpoint.id,
    return_checkpoint_name: verification.checkpoint.name,
    return_operator_id: actor.id,
    return_operator_name: actor.name,
  });

  if (overdue) {
    await raiseAlert({
      alert_type: 'overdue_return',
      title: 'Overdue return recorded',
      description: `${movement.student_name} returned ${overdueMinutes} minutes after the expected return time.`,
      student: { id: movement.student_id, full_name: movement.student_name, student_number: movement.student_number },
      checkpoint: verification.checkpoint,
      operator: actor,
      movement_id: movement.id,
    });
  }

  if (movement.student_user_id) {
    await notifyStudent(
      { user_id: movement.student_user_id },
      {
        type: 'movement',
        title: 'Return recorded',
        message: `Your return at ${verification.checkpoint.name} was recorded.`,
        link: '/portal',
      },
    );
  }

  await writeAudit(user, {
    action: 'check_in',
    entity_type: 'MovementRecord',
    entity_id: movement.id,
    entity_label: `${movement.student_name} · ${movement.student_number}`,
    new_values: { returned_at: now.toISOString(), checkpoint: verification.checkpoint.name, overdue },
  });

  return { movement, overdue, overdue_minutes: overdueMinutes, permission_code: movement.permission_code };
}
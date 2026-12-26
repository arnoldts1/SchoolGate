import { CheckCircle2, XCircle, ShieldAlert, AlertTriangle, Clock, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fmtDateTime, fmtShort } from '@/lib/format';
import { DENIAL_REASON_LABEL } from '@/lib/status';

const OUTCOMES = {
  exit_authorized: { title: 'EXIT AUTHORIZED', tone: 'green', icon: CheckCircle2, hint: 'Confirm the physical departure to record the movement.' },
  exit_denied: { title: 'DEPARTURE NOT AUTHORIZED', tone: 'red', icon: XCircle, hint: 'Do not release the student. Follow the school security procedure.' },
  unknown_uid: { title: 'UNKNOWN CARD', tone: 'red', icon: ShieldAlert, hint: 'This card is not registered. Identify the student manually.' },
  card_blocked: { title: 'CARD BLOCKED', tone: 'red', icon: ShieldAlert, hint: 'This card cannot be used. Escort the student for manual verification.' },
  student_inactive: { title: 'STUDENT NOT ACTIVE', tone: 'red', icon: AlertTriangle, hint: 'The student record is not active in SchoolGate.' },
  already_outside: { title: 'ALREADY OUTSIDE', tone: 'amber', icon: AlertTriangle, hint: 'A departure is already open for this student — nothing new was recorded.' },
  entry_authorized: { title: 'RETURN VERIFIED', tone: 'green', icon: CheckCircle2, hint: 'Confirm the entry to close this movement.' },
  entry_overdue: { title: 'OVERDUE RETURN', tone: 'amber', icon: Clock, hint: 'Record the return. The lateness stays in the movement history.' },
  movement_discrepancy: { title: 'MOVEMENT DISCREPANCY', tone: 'amber', icon: AlertTriangle, hint: 'Arrival with no recorded departure. Flagged for review.' },
  invalid_uid: { title: 'CARD COULD NOT BE READ', tone: 'red', icon: Info, hint: 'Scan again, or enter the UID manually.' },
  no_checkpoint: { title: 'NO CHECKPOINT SELECTED', tone: 'amber', icon: Info, hint: 'Choose the checkpoint this terminal is operating.' },
};

const TONE = {
  green: {
    wrap: 'border-emerald-200 bg-emerald-50',
    banner: 'bg-emerald-600',
    title: 'text-emerald-950',
    body: 'text-emerald-900/80',
    ring: 'ring-emerald-600/20',
  },
  red: {
    wrap: 'border-rose-200 bg-rose-50',
    banner: 'bg-rose-600',
    title: 'text-rose-950',
    body: 'text-rose-900/80',
    ring: 'ring-rose-600/20',
  },
  amber: {
    wrap: 'border-amber-200 bg-amber-50',
    banner: 'bg-amber-500',
    title: 'text-amber-950',
    body: 'text-amber-900/80',
    ring: 'ring-amber-600/20',
  },
  blue: {
    wrap: 'border-sky-200 bg-sky-50',
    banner: 'bg-sky-600',
    title: 'text-sky-950',
    body: 'text-sky-900/80',
    ring: 'ring-sky-600/20',
  },
};

function Detail({ label, value }) {
  if (!value) return null;
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="truncate text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}

export default function ScanResult({ verification, busy, onConfirm, onDismiss }) {
  if (!verification) return null;
  const config = OUTCOMES[verification.outcome] || OUTCOMES.invalid_uid;
  const tone = TONE[config.tone] || TONE.blue;
  const Icon = config.icon;
  const student = verification.student;
  const permission = verification.permission;
  const movement = verification.movement;
  const canCommit = ['exit_authorized', 'entry_authorized', 'entry_overdue'].includes(verification.outcome);

  return (
    <div className={`overflow-hidden rounded-2xl border ${tone.wrap}`}>
      <div className={`flex items-center gap-3 px-5 py-4 ${tone.banner}`}>
        <Icon className="h-7 w-7 shrink-0 text-white" />
        <p className="font-heading text-xl font-bold uppercase tracking-wide text-white sm:text-2xl">{config.title}</p>
      </div>

      <div className="space-y-4 p-5">
        {student ? (
          <div className="flex items-start gap-4">
            <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white text-lg font-bold text-slate-400 ring-1 ring-slate-200">
              {student.photo_url ? (
                <img src={student.photo_url} alt="" className="h-full w-full object-cover" />
              ) : (
                (student.full_name || '?').slice(0, 2).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <p className={`font-heading text-xl font-bold leading-tight ${tone.title}`}>{student.full_name}</p>
              <p className={`text-sm ${tone.body}`}>
                {student.student_number} · {student.class_name || 'No class'} · {student.status}
              </p>
              <p className={`mt-1 text-xs ${tone.body}`}>{config.hint}</p>
            </div>
          </div>
        ) : (
          <div>
            <p className={`font-heading text-lg font-bold ${tone.title}`}>{verification.uid || 'Unreadable card'}</p>
            <p className={`text-sm ${tone.body}`}>{config.hint}</p>
          </div>
        )}

        {(permission || movement) && (
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-white/70 p-3 ring-1 ring-inset ring-white/60 sm:grid-cols-3">
            {permission && <Detail label="Permission" value={permission.type_label} />}
            {permission && <Detail label="Destination" value={permission.destination} />}
            {permission && <Detail label="Awarded by" value={permission.approved_by_name} />}
            {permission && <Detail label="Valid from" value={fmtShort(permission.departure_at)} />}
            {permission && <Detail label="Expected return" value={fmtShort(permission.expected_return_at)} />}
            {permission?.permission_code && <Detail label="Permission ID" value={permission.permission_code} />}
            {movement && <Detail label="Departed" value={fmtDateTime(movement.departure_at)} />}
            {movement && <Detail label="Due back" value={fmtDateTime(movement.expected_return_at)} />}
            {verification.overdue_minutes > 0 && (
              <Detail label="Overdue by" value={`${verification.overdue_minutes} min`} />
            )}
          </div>
        )}

        {verification.outcome === 'exit_denied' && (
          <div className="rounded-xl bg-white/70 p-3 ring-1 ring-inset ring-white/60">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Reason</p>
            <p className="text-sm font-semibold text-slate-900">
              {DENIAL_REASON_LABEL[verification.reason] || verification.reason}
            </p>
          </div>
        )}

        {verification.outcome === 'card_blocked' && (
          <div className="rounded-xl bg-white/70 p-3 ring-1 ring-inset ring-white/60">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Card status</p>
            <p className="text-sm font-semibold capitalize text-slate-900">{verification.card?.status}</p>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          {canCommit && (
            <Button
              onClick={onConfirm}
              disabled={busy}
              className="h-14 flex-1 bg-emerald-600 text-base font-bold uppercase tracking-wide hover:bg-emerald-700"
            >
              {verification.outcome === 'exit_authorized' ? 'Confirm departure' : 'Confirm entry'}
            </Button>
          )}
          <Button
            onClick={onDismiss}
            disabled={busy}
            variant="outline"
            className="h-14 flex-1 border-slate-300 bg-white text-base font-semibold text-slate-700 hover:bg-slate-50"
          >
            {canCommit ? 'Cancel — do not record' : 'Next card'}
          </Button>
        </div>
      </div>
    </div>
  );
}
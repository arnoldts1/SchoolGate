import { useState } from 'react';
import { BadgeCheck, ShieldQuestion, Loader2, Info } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import StatusBadge from '@/components/StatusBadge';
import StudentSearch from '@/components/students/StudentSearch';
import { getStudentBundle } from '@/lib/queries';
import { coversNow, effectivePermissionStatus, permissionTypeLabel } from '@/lib/domain';
import { fmtDateTime } from '@/lib/format';
import { PERMISSION_STATUS_TONE } from '@/lib/status';

function verdictOf(bundle) {
  const now = new Date();
  const openMovement = bundle.movements.find((movement) => movement.open !== false);
  const permission = openMovement
    ? bundle.permissions.find((item) => item.id === openMovement.permission_id) || null
    : bundle.permissions.find((item) => coversNow(item, now)) || null;

  if (!openMovement) {
    return {
      tone: 'blue',
      title: 'Student is inside school',
      detail: 'No departure is open, so there is nothing to verify at the gate.',
      permission,
      openMovement,
    };
  }

  const overdue = openMovement && new Date(openMovement.expected_return_at) < now;
  const status = permission ? effectivePermissionStatus(permission, bundle.movements, now) : null;

  if (overdue) {
    return {
      tone: 'amber',
      title: 'Outside school and overdue',
      detail: 'The departure was recorded officially, but the expected return time has passed.',
      permission,
      openMovement,
      overdue: true,
    };
  }

  if (permission && permission.status === 'revoked') {
    return {
      tone: 'red',
      title: 'Outside school with a revoked permission',
      detail: 'The departure was recorded, but the permission has since been revoked. Review required.',
      permission,
      openMovement,
    };
  }

  if (!permission) {
    return {
      tone: 'red',
      title: 'Outside school without a permission on file',
      detail: 'A departure was recorded but no permission is linked to it. Review required.',
      permission: null,
      openMovement,
    };
  }

  return {
    tone: 'green',
    title: 'Valid permission and recorded departure',
    detail: 'The student is outside under an approved permission and the exit was recorded at the gate.',
    permission,
    openMovement,
    status,
  };
}

const TONE_WRAP = {
  green: 'border-emerald-200 bg-emerald-50',
  red: 'border-rose-200 bg-rose-50',
  amber: 'border-amber-200 bg-amber-50',
  blue: 'border-sky-200 bg-sky-50',
};

export default function Verify() {
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const select = async (student) => {
    setLoading(true);
    setError(null);
    setBundle(null);
    try {
      setBundle(await getStudentBundle(student.id));
    } catch (err) {
      setError(err?.message || 'Could not load this student');
    } finally {
      setLoading(false);
    }
  };

  const verdict = bundle ? verdictOf(bundle) : null;
  const permission = verdict?.permission;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Verify a permission"
        description="Read-only check for a student who is outside school. Use it to confirm the exit was recorded and the permission is still valid."
      />

      <div className="card-surface p-4 sm:p-5">
        <StudentSearch
          placeholder="Search by name, student ID or RFID UID"
          onSelect={select}
        />
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Checking records…
        </div>
      )}
      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      {bundle && verdict && (
        <div className={`rounded-2xl border p-5 ${TONE_WRAP[verdict.tone] || TONE_WRAP.blue}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-heading text-lg font-semibold text-slate-900">{verdict.title}</p>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-700">{verdict.detail}</p>
            </div>
            {verdict.tone === 'green' ? <BadgeCheck className="h-8 w-8 text-emerald-600" /> : <ShieldQuestion className="h-8 w-8 text-slate-500" />}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-white/70 p-4 ring-1 ring-inset ring-white/60">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Student</p>
              <p className="mt-1 font-heading text-base font-semibold text-slate-900">{bundle.student.full_name}</p>
              <p className="text-sm text-slate-600">
                {bundle.student.student_number} · {bundle.student.class_name || 'No class'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <StatusBadge tone={verdict.openMovement ? 'amber' : 'green'}>
                  {verdict.openMovement ? 'Outside school' : 'Inside school'}
                </StatusBadge>
                {bundle.student.status !== 'active' && <StatusBadge tone="red">{bundle.student.status}</StatusBadge>}
              </div>
            </div>

            <div className="rounded-xl bg-white/70 p-4 ring-1 ring-inset ring-white/60">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Permission</p>
              {permission ? (
                <div className="mt-1 space-y-1 text-sm text-slate-700">
                  <p className="font-semibold text-slate-900">{permissionTypeLabel(permission)}</p>
                  <p>{permission.destination ? `Destination: ${permission.destination}` : 'No destination recorded'}</p>
                  <p>Valid {fmtDateTime(permission.departure_at)} → {fmtDateTime(permission.expected_return_at)}</p>
                  <p>Awarded by {permission.approved_by_name || '—'}</p>
                  <p className="text-xs text-slate-500">Permission ID {permission.permission_code || permission.id}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <StatusBadge tone={PERMISSION_STATUS_TONE[effectivePermissionStatus(permission, bundle.movements)] || 'gray'}>
                      {effectivePermissionStatus(permission, bundle.movements)}
                    </StatusBadge>
                    {permission.revoked_at && <StatusBadge tone="red">Revoked {fmtDateTime(permission.revoked_at)}</StatusBadge>}
                  </div>
                </div>
              ) : (
                <p className="mt-1 text-sm text-slate-600">No permission on file for this period.</p>
              )}
            </div>
          </div>

          {verdict.openMovement && (
            <div className="mt-4 grid gap-3 rounded-xl bg-white/70 p-4 ring-1 ring-inset ring-white/60 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Exit recorded</p>
                <p className="text-sm font-semibold text-slate-900">Yes</p>
                <p className="text-xs text-slate-600">{fmtDateTime(verdict.openMovement.departure_at)}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Expected return</p>
                <p className="text-sm font-semibold text-slate-900">{fmtDateTime(verdict.openMovement.expected_return_at)}</p>
                <p className="text-xs text-slate-600">Checkpoint {verdict.openMovement.departure_checkpoint_name || '—'}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Recorded by</p>
                <p className="text-sm font-semibold text-slate-900">{verdict.openMovement.departure_operator_name || '—'}</p>
              </div>
            </div>
          )}

          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            This screen is read-only. It cannot prove where a student physically is — only whether an exit was scanned and whether
            the permission is valid.
          </p>
        </div>
      )}
    </div>
  );
}
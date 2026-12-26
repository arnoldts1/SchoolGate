import { useEffect, useState } from 'react';
import { Loader2, ShieldCheck, ShieldX, CreditCard, Clock } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import StatusBadge from '@/components/StatusBadge';
import { getStudentBundle } from '@/lib/queries';
import { effectivePermissionStatus, permissionTypeLabel } from '@/lib/domain';
import { CARD_STATUS_TONE, PERMISSION_STATUS_TONE, STUDENT_STATUS_TONE } from '@/lib/status';
import { fmtDateTime, fmtShort } from '@/lib/format';

export default function StudentDrawer({ studentId, open, onOpenChange, onEdit, onGrant, onRevoke, onCard }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open || !studentId) return;
    setLoading(true);
    setError(null);
    getStudentBundle(studentId)
      .then(setData)
      .catch((err) => setError(err?.message || 'Could not load this student'))
      .finally(() => setLoading(false));
  }, [open, studentId]);

  const student = data?.student;
  const now = new Date();
  const openMovement = data?.movements?.find((movement) => movement.open !== false);
  const activeCard = data?.cards?.find((card) => card.status === 'active');

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle>Student profile</SheetTitle>
          <SheetDescription>Identity, RFID card, permissions and movement history.</SheetDescription>
        </SheetHeader>

        {loading && (
          <div className="flex items-center gap-2 px-5 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading record…
          </div>
        )}
        {error && <p className="px-5 py-6 text-sm text-rose-600">{error}</p>}

        {student && (
          <div className="space-y-5 px-5 py-5">
            <div className="flex items-start gap-4">
              <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-muted text-sm font-semibold text-muted-foreground">
                {student.photo_url ? (
                  <img src={student.photo_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  (student.full_name || '?').slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-heading text-lg font-semibold leading-tight text-foreground">{student.full_name}</p>
                <p className="text-sm text-muted-foreground">
                  {student.student_number} · {student.class_name || 'No class'}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <StatusBadge tone={STUDENT_STATUS_TONE[student.status] || 'gray'}>{student.status}</StatusBadge>
                  <StatusBadge tone={openMovement ? 'amber' : 'green'}>{openMovement ? 'Outside school' : 'Inside school'}</StatusBadge>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {onEdit && <Button size="sm" variant="outline" onClick={() => onEdit(student)}>Edit</Button>}
              {onGrant && <Button size="sm" onClick={() => onGrant(student)}>Grant permission</Button>}
              {onCard && <Button size="sm" variant="outline" onClick={() => onCard(student)}><CreditCard className="mr-1.5 h-4 w-4" />Card</Button>}
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted/60 p-3 text-sm">
              <div><p className="text-xs text-muted-foreground">Boarding</p><p className="font-medium capitalize">{student.boarding_status || '—'}</p></div>
              <div><p className="text-xs text-muted-foreground">Department</p><p className="font-medium">{student.department || '—'}</p></div>
              <div><p className="text-xs text-muted-foreground">Guardian</p><p className="font-medium">{student.guardian_name || '—'}</p></div>
              <div><p className="text-xs text-muted-foreground">Guardian phone</p><p className="font-medium">{student.guardian_phone || '—'}</p></div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">RFID card</p>
              {activeCard ? (
                <div className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5">
                  <div>
                    <p className="font-mono text-sm font-medium">{activeCard.uid}</p>
                    <p className="text-xs text-muted-foreground">Assigned {fmtShort(activeCard.assigned_at)}</p>
                  </div>
                  <StatusBadge tone={CARD_STATUS_TONE[activeCard.status] || 'gray'}>{activeCard.status}</StatusBadge>
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-border px-3 py-3 text-sm text-muted-foreground">
                  No active card assigned.
                </p>
              )}
            </div>

            {openMovement && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                  <Clock className="h-4 w-4" /> Currently outside
                </p>
                <p className="mt-1 text-xs text-amber-900/80">
                  Departed {fmtDateTime(openMovement.departure_at)} · expected back {fmtDateTime(openMovement.expected_return_at)}
                </p>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Permissions</p>
              <div className="space-y-2">
                {(data.permissions || []).length === 0 && (
                  <p className="text-sm text-muted-foreground">No permissions recorded yet.</p>
                )}
                {(data.permissions || []).slice(0, 6).map((permission) => {
                  const status = effectivePermissionStatus(permission, data.movements, now);
                  return (
                    <div key={permission.id} className="rounded-xl border border-border px-3 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{permissionTypeLabel(permission)}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {fmtShort(permission.departure_at)} → {fmtShort(permission.expected_return_at)}
                            {permission.destination ? ` · ${permission.destination}` : ''}
                          </p>
                        </div>
                        <StatusBadge tone={PERMISSION_STATUS_TONE[status] || 'gray'}>{status}</StatusBadge>
                      </div>
                      {status === 'approved' && onRevoke && (
                        <button
                          type="button"
                          onClick={() => onRevoke(permission)}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:underline"
                        >
                          <ShieldX className="h-3.5 w-3.5" /> Revoke
                        </button>
                      )}
                      {status !== 'approved' && permission.approved_by_name && (
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                          <ShieldCheck className="h-3 w-3" /> {permission.approved_by_name}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <Separator />

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Movement history</p>
              <div className="space-y-2">
                {(data.movements || []).length === 0 && (
                  <p className="text-sm text-muted-foreground">No movement recorded yet.</p>
                )}
                {(data.movements || []).slice(0, 8).map((movement) => (
                  <div key={movement.id} className="rounded-xl border border-border px-3 py-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium">Out {fmtShort(movement.departure_at)}</p>
                      {movement.returned_at ? (
                        <StatusBadge tone="blue">Returned</StatusBadge>
                      ) : (
                        <StatusBadge tone="amber">Outside</StatusBadge>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {movement.departure_checkpoint_name || '—'} · expected {fmtShort(movement.expected_return_at)}
                      {movement.returned_at ? ` · back ${fmtShort(movement.returned_at)}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
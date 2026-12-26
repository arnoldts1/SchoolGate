import { useEffect, useState } from 'react';
import { GraduationCap, CreditCard, Bell, LogOut, Loader2, ShieldCheck, Clock } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { db, list } from '@/lib/db';
import { effectivePermissionStatus, permissionTypeLabel } from '@/lib/domain';
import { fmtDateTime, fmtShort } from '@/lib/format';
import { CARD_STATUS_LABEL, CARD_STATUS_TONE, PERMISSION_STATUS_TONE } from '@/lib/status';
import StatusBadge from '@/components/StatusBadge';
import EmptyState from '@/components/EmptyState';
import useSettings from '@/hooks/useSettings';

export default function StudentPortal() {
  const { user, logout } = useAuth();
  const { data: settings } = useSettings();
  const [student, setStudent] = useState(null);
  const [card, setCard] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [movements, setMovements] = useState([]);
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const mine = await list(db.Student, { user_id: user.id });
        const me = mine[0] || null;
        if (alive) setStudent(me);
        if (me) {
          const [cards, permissionRows, movementRows] = await Promise.all([
            list(db.RfidCard, { student_id: me.id }, { sort: '-created_date' }),
            list(db.StudentPermission, { student_id: me.id }, { sort: '-departure_at', limit: 40 }),
            list(db.MovementRecord, { student_id: me.id }, { sort: '-departure_at', limit: 40 }),
          ]);
          if (!alive) return;
          setCard(cards.find((item) => item.status === 'active') || cards[0] || null);
          setPermissions(permissionRows);
          setMovements(movementRows);
        }
        const notificationRows = await list(db.Notification, { recipient_id: user.id }, { sort: '-created_date', limit: 30 });
        if (alive) setNotices(notificationRows);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user]);

  const markRead = async (notice) => {
    if (notice.read_at) return;
    await db.Notification.update(notice.id, { read_at: new Date().toISOString() });
    setNotices((prev) => prev.map((item) => (item.id === notice.id ? { ...item, read_at: new Date().toISOString() } : item)));
  };

  const now = new Date();
  const activePermission = permissions.find((permission) => effectivePermissionStatus(permission, movements, now) === 'approved');
  const outside = movements.find((movement) => movement.open !== false);
  const unread = notices.filter((notice) => !notice.read_at).length;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-10">
      <header className="bg-primary px-4 pb-12 pt-6 text-primary-foreground sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-white/10">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading text-sm font-semibold leading-none">{settings?.school_name || 'SchoolGate'}</p>
              <p className="mt-1 text-[11px] leading-none text-white/50">Student portal</p>
            </div>
          </div>
          <button onClick={() => logout()} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs text-white/70 hover:bg-white/10">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto -mt-8 max-w-3xl space-y-4 px-4 sm:px-6">
        {!student ? (
          <div className="card-surface">
            <EmptyState
              icon={GraduationCap}
              title="Your portal is not linked yet"
              description="Ask the school office to link this account to your student record. Once linked, your permissions and movement history appear here."
            />
          </div>
        ) : (
          <>
            <div className="card-surface p-5">
              <div className="flex items-start gap-4">
                <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-muted text-sm font-semibold text-muted-foreground">
                  {student.photo_url ? (
                    <img src={student.photo_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    (student.full_name || '?').slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-heading text-lg font-semibold text-foreground">{student.full_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {student.student_number} · {student.class_name || 'No class'}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <StatusBadge tone={outside ? 'amber' : 'green'}>{outside ? 'Outside school' : 'Inside school'}</StatusBadge>
                    {card && <StatusBadge tone={CARD_STATUS_TONE[card.status] || 'gray'}>{CARD_STATUS_LABEL[card.status]}</StatusBadge>}
                  </div>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-muted/70 px-3 py-2.5 text-xs text-muted-foreground">
                <CreditCard className="h-4 w-4" />
                {card ? `Card ${card.uid}` : 'No RFID card assigned yet — ask the school office.'}
              </div>
            </div>

            <div className="card-surface p-5">
              <p className="font-heading text-sm font-semibold text-foreground">Current permission</p>
              {activePermission ? (
                <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                  <p className="text-base font-semibold text-foreground">{permissionTypeLabel(activePermission)}</p>
                  <p>{activePermission.destination ? `Destination: ${activePermission.destination}` : 'No destination recorded'}</p>
                  <p>Valid {fmtDateTime(activePermission.departure_at)} → {fmtDateTime(activePermission.expected_return_at)}</p>
                  <p>Awarded by {activePermission.approved_by_name || '—'}</p>
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  No active permission. Permissions are granted in person by a school leader — you cannot request one here.
                </p>
              )}
            </div>

            {outside && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                  <Clock className="h-4 w-4" /> You are recorded as outside
                </p>
                <p className="mt-1 text-xs text-amber-900/80">
                  Departed {fmtDateTime(outside.departure_at)} · expected back {fmtDateTime(outside.expected_return_at)}
                </p>
              </div>
            )}

            <div className="card-surface p-5">
              <p className="font-heading text-sm font-semibold text-foreground">Permission history</p>
              <div className="mt-2 space-y-2">
                {permissions.length === 0 && <p className="text-sm text-muted-foreground">Nothing here yet.</p>}
                {permissions.map((permission) => {
                  const status = effectivePermissionStatus(permission, movements, now);
                  return (
                    <div key={permission.id} className="rounded-xl border border-border px-3 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{permissionTypeLabel(permission)}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {fmtShort(permission.departure_at)} → {fmtShort(permission.expected_return_at)}
                          </p>
                          {permission.revocation_reason && (
                            <p className="mt-1 text-[11px] text-rose-600">Revoked: {permission.revocation_reason}</p>
                          )}
                        </div>
                        <StatusBadge tone={PERMISSION_STATUS_TONE[status] || 'gray'}>{status}</StatusBadge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card-surface p-5">
              <p className="font-heading text-sm font-semibold text-foreground">Departures and returns</p>
              <div className="mt-2 space-y-2">
                {movements.length === 0 && <p className="text-sm text-muted-foreground">No movements recorded.</p>}
                {movements.map((movement) => (
                  <div key={movement.id} className="rounded-xl border border-border px-3 py-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium">Out {fmtShort(movement.departure_at)}</p>
                      <StatusBadge tone={movement.returned_at ? 'blue' : movement.overdue ? 'amber' : 'green'}>
                        {movement.returned_at ? 'Returned' : movement.overdue ? 'Overdue' : 'Outside'}
                      </StatusBadge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Expected back {fmtShort(movement.expected_return_at)}
                      {movement.returned_at ? ` · returned ${fmtShort(movement.returned_at)}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <p className="font-heading text-sm font-semibold text-foreground">Notices</p>
            {unread > 0 && <StatusBadge tone="blue">{unread} new</StatusBadge>}
          </div>
          <div className="mt-2 space-y-2">
            {notices.length === 0 && <p className="text-sm text-muted-foreground">No notices.</p>}
            {notices.map((notice) => (
              <button
                key={notice.id}
                onClick={() => markRead(notice)}
                className={`w-full rounded-xl border px-3 py-2.5 text-left ${
                  notice.read_at ? 'border-border bg-transparent' : 'border-sky-200 bg-sky-50'
                }`}
              >
                <div className="flex items-start gap-2">
                  <Bell className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{notice.title}</p>
                    {notice.message && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{notice.message}</p>}
                    <p className="mt-1 text-[11px] text-muted-foreground">{fmtShort(notice.created_date)}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
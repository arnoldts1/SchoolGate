import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, AlertTriangle, ShieldAlert, Plus, Eye, Loader2, Radar } from 'lucide-react';
import StatCard from '@/components/StatCard';
import StatusBadge from '@/components/StatusBadge';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import StudentSearch from '@/components/students/StudentSearch';
import StudentDrawer from '@/components/students/StudentDrawer';
import PermissionDialog from '@/components/permissions/PermissionDialog';
import RevokeDialog from '@/components/permissions/RevokeDialog';
import { fetchOverview } from '@/lib/queries';
import { fmtShort } from '@/lib/format';
import useSettings from '@/hooks/useSettings';

export default function LeaderDashboard() {
  const { data: settings } = useSettings();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [grantFor, setGrantFor] = useState(null);
  const [drawerId, setDrawerId] = useState(null);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = async () => {
    try {
      setData(await fetchOverview());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);

  // A failed load leaves data null, so the view reads from safe defaults
  // instead of crashing on properties of null.
  const view = data || {
    inside: '—',
    outside: '—',
    overdue: [],
    activePermissions: '—',
    openAlertCount: '—',
    openMovements: [],
  };

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl bg-primary px-5 py-6 text-primary-foreground sm:px-8 sm:py-7">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/50">School leader</p>
        <h2 className="mt-2 font-heading text-2xl font-semibold sm:text-3xl">{settings?.school_name || 'SchoolGate'}</h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/60">
          Find the student who came to see you, verify their identity, and award the permission. The gate picks it up immediately.
        </p>
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-white/10 px-3 py-2.5">
            <p className="text-[11px] text-white/50">Outside</p>
            <p className="font-heading text-xl font-semibold tabular-nums">{view.outside}</p>
          </div>
          <div className="rounded-xl bg-white/10 px-3 py-2.5">
            <p className="text-[11px] text-white/50">Overdue</p>
            <p className="font-heading text-xl font-semibold tabular-nums">{view.overdue.length}</p>
          </div>
          <div className="rounded-xl bg-white/10 px-3 py-2.5">
            <p className="text-[11px] text-white/50">Active permits</p>
            <p className="font-heading text-xl font-semibold tabular-nums">{view.activePermissions}</p>
          </div>
        </div>
      </section>

      <section className="card-surface p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="font-heading text-sm font-semibold">Find a student</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">Name, student ID or RFID UID</p>
          </div>
          <Link to="/permissions" className="text-xs font-medium text-primary hover:underline">All permissions</Link>
        </div>
        <StudentSearch
          key={refreshKey}
          autoFocus
          onSelect={(student) => setDrawerId(student.id)}
          renderActions={(student) => (
            <>
              <Button size="sm" onClick={() => setGrantFor(student)}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Grant
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDrawerId(student.id)}>
                <Eye className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        />
      </section>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Students inside" value={view.inside} icon={Radar} tone="green" />
        <StatCard label="Students outside" value={view.outside} icon={LogOut} tone="blue" to="/monitor" />
        <StatCard label="Overdue returns" value={view.overdue.length} icon={AlertTriangle} tone="amber" to="/monitor" />
        <StatCard label="Open alerts" value={view.openAlertCount} icon={ShieldAlert} tone="red" to="/alerts" />
      </section>

      <section className="card-surface">
        <div className="border-b border-border px-5 py-4">
          <h3 className="font-heading text-sm font-semibold">Students outside school</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">Check a student's permission before you rely on it</p>
        </div>
        {loading || !data ? (
          <div className="flex items-center gap-2 px-5 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading movements…
          </div>
        ) : view.openMovements.length === 0 ? (
          <EmptyState icon={LogOut} title="Everyone is inside" description="No student currently has an open departure." />
        ) : (
          <ul className="divide-y divide-border">
            {view.openMovements.slice(0, 8).map((movement) => {
              const overdue = new Date(movement.expected_return_at) < new Date();
              return (
                <li key={movement.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <button type="button" onClick={() => setDrawerId(movement.student_id)} className="min-w-0 flex-1 text-left">
                    <p className="truncate text-sm font-medium text-foreground">{movement.student_name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {movement.student_number} · {movement.class_name || 'No class'} · due {fmtShort(movement.expected_return_at)}
                    </p>
                  </button>
                  <StatusBadge tone={overdue ? 'amber' : 'blue'}>{overdue ? 'Overdue' : 'Outside'}</StatusBadge>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <PermissionDialog
        open={Boolean(grantFor)}
        onOpenChange={(value) => !value && setGrantFor(null)}
        student={grantFor}
        onSaved={() => {
          setRefreshKey((key) => key + 1);
          load();
        }}
      />
      <StudentDrawer
        open={Boolean(drawerId)}
        onOpenChange={(value) => !value && setDrawerId(null)}
        studentId={drawerId}
        onGrant={(student) => {
          setDrawerId(null);
          setGrantFor(student);
        }}
        onRevoke={(permission) => {
          setDrawerId(null);
          setRevokeTarget(permission);
        }}
      />
      <RevokeDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(value) => !value && setRevokeTarget(null)}
        permission={revokeTarget}
        onSaved={load}
      />
    </div>
  );
}
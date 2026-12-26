import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, LogOut, ClipboardList, AlertTriangle, ShieldAlert, ScanLine, ArrowUpRight, Loader2, CreditCard, RefreshCw } from 'lucide-react';
import StatCard from '@/components/StatCard';
import StatusBadge from '@/components/StatusBadge';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { fetchOverview } from '@/lib/queries';
import { DENIAL_REASON_LABEL } from '@/lib/status';
import { fmtShort } from '@/lib/format';
import useSettings from '@/hooks/useSettings';

export default function AdminDashboard() {
  const { data: settings } = useSettings();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    try {
      setData(await fetchOverview());
      setError(null);
    } catch (err) {
      setError(err?.message || 'Could not load the dashboard');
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
    activeStudents: '—',
    inside: '—',
    outside: '—',
    overdue: [],
    activePermissions: '—',
    deniedToday: '—',
    openAlertCount: '—',
    activeCards: '—',
    openMovements: [],
    openAlerts: [],
    recentScans: [],
  };

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl bg-primary px-5 py-6 text-primary-foreground sm:px-8 sm:py-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/50">Administrator</p>
            <h2 className="mt-2 font-heading text-2xl font-semibold sm:text-3xl">{settings?.school_name || 'SchoolGate'}</h2>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/60">
              {data
                ? `${data.inside} students inside · ${data.outside} outside · ${data.overdue.length} overdue`
                : 'Loading the live gate picture…'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/gate" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-primary">
              <ScanLine className="h-4 w-4" /> Gate mode
            </Link>
            <Link to="/verify" className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10">
              Verify permission
            </Link>
            <Link to="/permissions" className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10">
              Grant permission
            </Link>
          </div>
        </div>
      </section>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-rose-50 px-4 py-3">
          <p className="text-sm text-rose-700">{error}</p>
          <Button size="sm" variant="outline" onClick={load}>Try again</Button>
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Active students" value={view.activeStudents} icon={Users} tone="navy" to="/students" />
        <StatCard label="Students inside" value={view.inside} icon={Users} tone="green" />
        <StatCard label="Outside school" value={view.outside} icon={LogOut} tone="blue" to="/monitor" />
        <StatCard label="Overdue returns" value={view.overdue.length} icon={AlertTriangle} tone="amber" to="/monitor" />
        <StatCard label="Active permissions" value={view.activePermissions} icon={ClipboardList} tone="green" to="/permissions" />
        <StatCard label="Denied scans today" value={view.deniedToday} icon={ShieldAlert} tone="red" to="/alerts" />
        <StatCard label="Open alerts" value={view.openAlertCount} icon={ShieldAlert} tone="amber" to="/alerts" />
        <StatCard label="Active RFID cards" value={view.activeCards} icon={CreditCard} tone="navy" to="/cards" />
      </section>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="card-surface xl:col-span-2">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h3 className="font-heading text-sm font-semibold">Students currently outside</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">Open departures, newest first</p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="icon" variant="ghost" onClick={load} title="Refresh"><RefreshCw className="h-4 w-4" /></Button>
              <Link to="/monitor" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                View all <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
          {loading || !data ? (
            <div className="flex items-center gap-2 px-5 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading movements…
            </div>
          ) : view.openMovements.length === 0 ? (
            <EmptyState icon={LogOut} title="Everyone is inside" description="No student currently has an open departure." />
          ) : (
            <ul className="divide-y divide-border">
              {view.openMovements.slice(0, 6).map((movement) => {
                const overdue = new Date(movement.expected_return_at) < new Date();
                return (
                  <li key={movement.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{movement.student_name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {movement.student_number} · {movement.class_name || 'No class'} · {movement.destination || 'No destination'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-muted-foreground">Due back</p>
                      <p className="text-xs font-medium tabular-nums text-foreground">{fmtShort(movement.expected_return_at)}</p>
                    </div>
                    <StatusBadge tone={overdue ? 'amber' : 'blue'}>{overdue ? 'Overdue' : 'Outside'}</StatusBadge>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card-surface">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h3 className="font-heading text-sm font-semibold">Open security alerts</h3>
            <Link to="/alerts" className="text-xs font-medium text-primary hover:underline">All</Link>
          </div>
          {loading || !data ? (
            <p className="px-5 py-8 text-sm text-muted-foreground">Loading…</p>
          ) : view.openAlerts.length === 0 ? (
            <EmptyState icon={ShieldAlert} title="No open alerts" description="Nothing needs attention right now." />
          ) : (
            <ul className="divide-y divide-border">
              {view.openAlerts.map((alert) => (
                <li key={alert.id} className="px-5 py-3">
                  <div className="flex items-start gap-2.5">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${alert.severity === 'low' ? 'bg-sky-500' : alert.severity === 'medium' ? 'bg-amber-500' : 'bg-rose-500'}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-snug text-foreground">{alert.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {alert.student_name ? `${alert.student_name} · ` : ''}{fmtShort(alert.created_date)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card-surface">
        <div className="border-b border-border px-5 py-4">
          <h3 className="font-heading text-sm font-semibold">Recent gate activity</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">Every scan is logged, including denied attempts</p>
        </div>
        {loading || !data ? (
          <p className="px-5 py-8 text-sm text-muted-foreground">Loading…</p>
        ) : view.recentScans.length === 0 ? (
          <EmptyState icon={ScanLine} title="No scans yet" description="Scans appear here as soon as a gate terminal records one." />
        ) : (
          <ul className="divide-y divide-border">
            {view.recentScans.map((scan) => (
              <li key={scan.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{scan.student_name || 'Unknown card'}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {scan.outcome} · {scan.checkpoint_name || '—'} · {scan.operator_name || '—'} · {fmtShort(scan.created_date)}
                  </p>
                </div>
                <StatusBadge tone={scan.verification_result === 'denied' ? 'red' : scan.verification_result === 'authorized' ? 'green' : 'blue'} dot={false}>
                  {scan.failure_reason ? DENIAL_REASON_LABEL[scan.failure_reason] || scan.failure_reason : scan.verification_result}
                </StatusBadge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
import { useEffect, useState } from 'react';
import { ShieldAlert, RefreshCw, Check, Mail } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import StatusBadge from '@/components/StatusBadge';
import EmptyState from '@/components/EmptyState';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { db, list } from '@/lib/db';
import { writeAudit } from '@/lib/audit';
import { useAuth } from '@/lib/AuthContext';
import { roleOf } from '@/lib/navigation';
import { fmtDateTime } from '@/lib/format';
import { ALERT_SEVERITY_TONE, ALERT_STATUS_TONE } from '@/lib/status';

const EMAIL_LABEL = {
  sent: 'Email sent',
  partially_sent: 'Email partly sent',
  failed: 'Email failed',
  no_recipients: 'No recipients configured',
  disabled: 'Email disabled',
  pending: 'Email pending',
};

export default function Alerts() {
  const { user } = useAuth();
  const canAcknowledge = ['administrator', 'leader'].includes(roleOf(user));
  const [alerts, setAlerts] = useState([]);
  const [tab, setTab] = useState('open');
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      setAlerts(await list(db.SecurityAlert, {}, { sort: '-created_date', limit: 120 }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);

  const visible = alerts.filter((alert) => (tab === 'all' ? true : alert.status === tab));

  const acknowledge = async () => {
    if (!target) return;
    await db.SecurityAlert.update(target.id, {
      status: 'acknowledged',
      acknowledged_by: user.id,
      acknowledged_by_name: user.full_name || user.email,
      acknowledged_at: new Date().toISOString(),
    });
    await writeAudit(user, {
      action: 'alert.acknowledged',
      entity_type: 'SecurityAlert',
      entity_id: target.id,
      entity_label: target.title,
      previous_values: { status: target.status },
      new_values: { status: 'acknowledged' },
    });
    setTarget(null);
    load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Security alerts"
        description="Every denied scan, unknown card and movement discrepancy is recorded here with the real email delivery status."
      >
        <Button variant="outline" onClick={load}>
          <RefreshCw className="mr-1.5 h-4 w-4" /> Refresh
        </Button>
      </PageHeader>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="open">Open</TabsTrigger>
          <TabsTrigger value="acknowledged">Acknowledged</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="card-surface overflow-hidden">
        {loading ? (
          <p className="px-5 py-12 text-sm text-muted-foreground">Loading alerts…</p>
        ) : visible.length === 0 ? (
          <EmptyState icon={ShieldAlert} title="No alerts" description="The gate has not raised any security alert in this view." />
        ) : (
          <ul className="divide-y divide-border">
            {visible.map((alert) => (
              <li key={alert.id} className="px-4 py-3.5 sm:px-5">
                <div className="flex flex-wrap items-start gap-3">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      alert.severity === 'critical' || alert.severity === 'high'
                        ? 'bg-rose-500'
                        : alert.severity === 'medium'
                          ? 'bg-amber-500'
                          : 'bg-sky-500'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">{alert.title}</p>
                      <StatusBadge tone={ALERT_SEVERITY_TONE[alert.severity] || 'gray'} dot={false}>{alert.severity}</StatusBadge>
                      <StatusBadge tone={ALERT_STATUS_TONE[alert.status] || 'gray'}>{alert.status}</StatusBadge>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{alert.description}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {alert.student_name ? `${alert.student_name} · ${alert.student_number || ''} · ` : ''}
                      {alert.checkpoint_name ? `${alert.checkpoint_name} · ` : ''}
                      {alert.operator_name ? `operator ${alert.operator_name} · ` : ''}
                      {fmtDateTime(alert.created_date)}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Mail className="h-3 w-3" /> {EMAIL_LABEL[alert.email_status] || alert.email_status || 'Email pending'}
                    </p>
                  </div>
                  {canAcknowledge && alert.status === 'open' && (
                    <Button size="sm" variant="outline" onClick={() => setTarget(alert)}>
                      <Check className="mr-1 h-3.5 w-3.5" /> Acknowledge
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(value) => !value && setTarget(null)}
        title="Acknowledge this alert?"
        description="Acknowledging records who reviewed the alert. The alert and its history stay visible."
        confirmLabel="Acknowledge"
        onConfirm={acknowledge}
      />
    </div>
  );
}
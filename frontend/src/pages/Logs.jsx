import { useEffect, useMemo, useState } from 'react';
import { History, Download, RefreshCw } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import StatusBadge from '@/components/StatusBadge';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { db, list } from '@/lib/db';
import { exportCsv } from '@/lib/csv';
import { useAuth } from '@/lib/AuthContext';
import { writeAudit } from '@/lib/audit';
import { fmtDateTime } from '@/lib/format';
import { DENIAL_REASON_LABEL } from '@/lib/status';

const within = (value, from, to) => {
  if (!value) return false;
  const time = new Date(value).getTime();
  if (from && time < new Date(from).getTime()) return false;
  if (to && time > new Date(`${to}T23:59:59`).getTime()) return false;
  return true;
};

export default function Logs() {
  const { user } = useAuth();
  const [tab, setTab] = useState('movements');
  const [movements, setMovements] = useState([]);
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [movementRows, scanRows] = await Promise.all([
        list(db.MovementRecord, {}, { sort: '-departure_at', limit: 250 }),
        list(db.ScanEvent, {}, { sort: '-created_date', limit: 250 }),
      ]);
      setMovements(movementRows);
      setScans(scanRows);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredMovements = useMemo(
    () => movements.filter((row) => within(row.departure_at, from, to)),
    [movements, from, to],
  );
  const filteredScans = useMemo(() => scans.filter((row) => within(row.created_date, from, to)), [scans, from, to]);

  const exportCurrent = () => {
    if (tab === 'movements') {
      exportCsv(
        `schoolgate-movements-${new Date().toISOString().slice(0, 10)}`,
        [
          { key: 'student_name', label: 'Student' },
          { key: 'student_number', label: 'Student ID' },
          { key: 'permission_code', label: 'Permission ID' },
          { key: 'departure_at', label: 'Departed' },
          { key: 'expected_return_at', label: 'Expected return' },
          { key: 'returned_at', label: 'Returned', value: (row) => row.returned_at || 'not returned' },
          { key: 'departure_checkpoint_name', label: 'Exit checkpoint' },
          { key: 'departure_operator_name', label: 'Exit operator' },
          { key: 'return_operator_name', label: 'Return operator' },
          { key: 'overdue_minutes', label: 'Overdue minutes' },
        ],
        filteredMovements,
      );
    } else {
      exportCsv(
        `schoolgate-scan-events-${new Date().toISOString().slice(0, 10)}`,
        [
          { key: 'uid', label: 'RFID UID' },
          { key: 'student_name', label: 'Student' },
          { key: 'event_type', label: 'Event' },
          { key: 'outcome', label: 'Outcome' },
          { key: 'failure_reason', label: 'Reason', value: (row) => (row.failure_reason ? DENIAL_REASON_LABEL[row.failure_reason] || row.failure_reason : '') },
          { key: 'checkpoint_name', label: 'Checkpoint' },
          { key: 'operator_name', label: 'Operator' },
          { key: 'created_date', label: 'Time' },
        ],
        filteredScans,
      );
    }
    writeAudit(user, { action: 'report.exported', entity_type: tab === 'movements' ? 'MovementRecord' : 'ScanEvent', entity_label: `${tab} export` });
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Movement logs" description="Complete history of departures, returns and every scan attempt.">
        <Button variant="outline" onClick={load}><RefreshCw className="mr-1.5 h-4 w-4" /> Refresh</Button>
        <Button variant="outline" onClick={exportCurrent}><Download className="mr-1.5 h-4 w-4" /> Export CSV</Button>
      </PageHeader>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="movements">Movements</TabsTrigger>
          <TabsTrigger value="scans">Scan events</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Label htmlFor="from">From</Label>
          <Input id="from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </div>
        <div className="flex-1">
          <Label htmlFor="to">To</Label>
          <Input id="to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </div>
        {(from || to) && (
          <Button variant="ghost" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</Button>
        )}
      </div>

      <div className="card-surface overflow-hidden">
        {loading ? (
          <p className="px-5 py-12 text-sm text-muted-foreground">Loading records…</p>
        ) : tab === 'movements' ? (
          filteredMovements.length === 0 ? (
            <EmptyState icon={History} title="No movements in this range" description="Recorded departures and returns appear here." />
          ) : (
            <ul className="divide-y divide-border">
              {filteredMovements.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {row.student_name} <span className="font-normal text-muted-foreground">· {row.student_number}</span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      Out {fmtDateTime(row.departure_at)} · {row.returned_at ? `back ${fmtDateTime(row.returned_at)}` : 'not returned'}
                      {row.departure_checkpoint_name ? ` · ${row.departure_checkpoint_name}` : ''}
                    </p>
                  </div>
                  <StatusBadge tone={row.open === false ? 'blue' : row.overdue ? 'amber' : 'green'}>
                    {row.open === false ? (row.overdue ? 'Returned late' : 'Returned') : row.overdue ? 'Overdue' : 'Outside'}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          )
        ) : filteredScans.length === 0 ? (
          <EmptyState icon={History} title="No scan events in this range" description="Every card scan is recorded, including denied attempts." />
        ) : (
          <ul className="divide-y divide-border">
            {filteredScans.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {row.student_name || 'Unknown card'}{' '}
                    <span className="font-mono text-xs font-normal text-muted-foreground">{row.uid}</span>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {row.outcome} · {row.checkpoint_name || '—'} · {row.operator_name || '—'} · {fmtDateTime(row.created_date)}
                  </p>
                </div>
                <StatusBadge
                  tone={row.verification_result === 'denied' ? 'red' : row.verification_result === 'authorized' ? 'green' : 'blue'}
                  dot={false}
                >
                  {row.failure_reason ? DENIAL_REASON_LABEL[row.failure_reason] || row.failure_reason : row.verification_result}
                </StatusBadge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
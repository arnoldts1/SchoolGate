import { useEffect, useMemo, useState } from 'react';
import { Radar, RefreshCw, Search, Download } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import StatusBadge from '@/components/StatusBadge';
import StatCard from '@/components/StatCard';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { listOpenMovements } from '@/lib/queries';
import { exportCsv } from '@/lib/csv';
import { useAuth } from '@/lib/AuthContext';
import { writeAudit } from '@/lib/audit';
import { fmtDateTime, fmtRelative } from '@/lib/format';
import { Users, LogOut, AlertTriangle, ClipboardList } from 'lucide-react';

export default function Monitor() {
  const { user } = useAuth();
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [term, setTerm] = useState('');
  const [filter, setFilter] = useState('all');
  const [updatedAt, setUpdatedAt] = useState(new Date());

  const load = async () => {
    try {
      setMovements(await listOpenMovements());
      setUpdatedAt(new Date());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, []);

  const now = new Date();
  const rows = useMemo(() => {
    const q = term.trim().toLowerCase();
    return movements
      .map((movement) => ({ ...movement, isOverdue: new Date(movement.expected_return_at) < now }))
      .filter((movement) => (filter === 'overdue' ? movement.isOverdue : true))
      .filter((movement) =>
        !q
          ? true
          : [movement.student_name, movement.student_number, movement.class_name, movement.destination]
              .filter(Boolean)
              .some((value) => String(value).toLowerCase().includes(q)),
      );
  }, [movements, term, filter, now]);

  const overdueCount = movements.filter((movement) => new Date(movement.expected_return_at) < now).length;

  const exportList = () => {
    exportCsv(
      `schoolgate-outside-${new Date().toISOString().slice(0, 10)}`,
      [
        { key: 'student_name', label: 'Student' },
        { key: 'student_number', label: 'Student ID' },
        { key: 'class_name', label: 'Class' },
        { key: 'permission_type', label: 'Permission' },
        { key: 'destination', label: 'Destination' },
        { key: 'departure_at', label: 'Departed' },
        { key: 'expected_return_at', label: 'Expected return' },
        { key: 'departure_operator_name', label: 'Released by' },
        { key: 'isOverdue', label: 'Overdue', value: (row) => (row.isOverdue ? 'yes' : 'no') },
      ],
      rows,
    );
    writeAudit(user, { action: 'report.exported', entity_type: 'MovementRecord', entity_label: 'Students outside export' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Movement monitor"
        description="Every student with an open departure. Refreshes automatically every 20 seconds."
      >
        <Button variant="outline" onClick={load}>
          <RefreshCw className="mr-1.5 h-4 w-4" /> Refresh
        </Button>
        <Button variant="outline" onClick={exportList} disabled={!rows.length}>
          <Download className="mr-1.5 h-4 w-4" /> Export
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Students outside" value={movements.length} icon={LogOut} tone="blue" />
        <StatCard label="Overdue returns" value={overdueCount} icon={AlertTriangle} tone="amber" />
        <StatCard label="Records shown" value={rows.length} icon={ClipboardList} tone="navy" />
        <StatCard label="Students on record" value={movements.length} icon={Users} tone="navy" />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Filter by student, class or destination" className="h-10 pl-9" />
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="h-10 sm:w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All outside</SelectItem>
            <SelectItem value="overdue">Overdue only</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground sm:ml-2">Updated {fmtRelative(updatedAt)}</p>
      </div>

      <div className="card-surface overflow-hidden">
        {loading ? (
          <p className="px-5 py-12 text-sm text-muted-foreground">Loading movement records…</p>
        ) : rows.length === 0 ? (
          <EmptyState icon={Radar} title="No students outside" description="Every active student is recorded as inside school." />
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((movement) => (
              <li key={movement.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {movement.student_name} <span className="font-normal text-muted-foreground">· {movement.student_number}</span>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {movement.class_name || 'No class'} · {movement.permission_type || 'Permission'} · {movement.destination || 'No destination'}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    Out {fmtDateTime(movement.departure_at)} · due {fmtDateTime(movement.expected_return_at)}
                    {movement.departure_operator_name ? ` · released by ${movement.departure_operator_name}` : ''}
                  </p>
                </div>
                <StatusBadge tone={movement.isOverdue ? 'amber' : 'blue'}>
                  {movement.isOverdue ? 'Overdue' : 'Outside'}
                </StatusBadge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
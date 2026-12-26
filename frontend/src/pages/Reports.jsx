import { useState } from 'react';
import { BarChart3, Download, Play, Loader2 } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { db, list } from '@/lib/db';
import { exportCsv } from '@/lib/csv';
import { useAuth } from '@/lib/AuthContext';
import { writeAudit } from '@/lib/audit';
import { fmtShort } from '@/lib/format';
import { DENIAL_REASON_LABEL } from '@/lib/status';

const REPORTS = [
  { value: 'movements', label: 'Daily student movement' },
  { value: 'outside', label: 'Students currently outside' },
  { value: 'overdue', label: 'Overdue students' },
  { value: 'unauthorized', label: 'Unauthorised attempts' },
  { value: 'permissions', label: 'Permission history' },
  { value: 'cards', label: 'RFID card registry' },
  { value: 'operators', label: 'Gate operator activity' },
  { value: 'alerts', label: 'Security alert history' },
];

const inRange = (value, from, to) => {
  if (!value) return true;
  const time = new Date(value).getTime();
  if (from && time < new Date(from).getTime()) return false;
  if (to && time > new Date(`${to}T23:59:59`).getTime()) return false;
  return true;
};

export default function Reports() {
  const { user } = useAuth();
  const [type, setType] = useState('movements');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [rows, setRows] = useState([]);
  const [columns, setColumns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [ran, setRan] = useState(false);

  const run = async () => {
    setLoading(true);
    setRan(true);
    try {
      let data = [];
      let cols = [];
      if (type === 'movements') {
        const movements = await list(db.MovementRecord, {}, { sort: '-departure_at', limit: 300 });
        data = movements.filter((row) => inRange(row.departure_at, from, to));
        cols = [
          { key: 'student_name', label: 'Student' },
          { key: 'student_number', label: 'Student ID' },
          { key: 'class_name', label: 'Class' },
          { key: 'permission_type', label: 'Permission' },
          { key: 'departure_at', label: 'Departed', value: (row) => fmtShort(row.departure_at) },
          { key: 'returned_at', label: 'Returned', value: (row) => (row.returned_at ? fmtShort(row.returned_at) : 'not returned') },
          { key: 'departure_checkpoint_name', label: 'Gate' },
        ];
      } else if (type === 'outside' || type === 'overdue') {
        const movements = await list(db.MovementRecord, { open: true }, { sort: '-departure_at', limit: 300 });
        data = type === 'overdue' ? movements.filter((row) => new Date(row.expected_return_at) < new Date()) : movements;
        cols = [
          { key: 'student_name', label: 'Student' },
          { key: 'student_number', label: 'Student ID' },
          { key: 'class_name', label: 'Class' },
          { key: 'destination', label: 'Destination' },
          { key: 'departure_at', label: 'Departed', value: (row) => fmtShort(row.departure_at) },
          { key: 'expected_return_at', label: 'Expected return', value: (row) => fmtShort(row.expected_return_at) },
          { key: 'departure_operator_name', label: 'Released by' },
        ];
      } else if (type === 'unauthorized') {
        const scans = await list(db.ScanEvent, { verification_result: 'denied' }, { sort: '-created_date', limit: 300 });
        data = scans.filter((row) => inRange(row.created_date, from, to));
        cols = [
          { key: 'created_date', label: 'Time', value: (row) => fmtShort(row.created_date) },
          { key: 'student_name', label: 'Student' },
          { key: 'uid', label: 'RFID UID' },
          { key: 'failure_reason', label: 'Reason', value: (row) => DENIAL_REASON_LABEL[row.failure_reason] || row.failure_reason || '' },
          { key: 'checkpoint_name', label: 'Checkpoint' },
          { key: 'operator_name', label: 'Operator' },
        ];
      } else if (type === 'permissions') {
        const permissions = await list(db.StudentPermission, {}, { sort: '-departure_at', limit: 300 });
        data = permissions.filter((row) => inRange(row.departure_at, from, to));
        cols = [
          { key: 'permission_code', label: 'Permission ID' },
          { key: 'student_name', label: 'Student' },
          { key: 'permission_type', label: 'Type' },
          { key: 'destination', label: 'Destination' },
          { key: 'departure_at', label: 'From', value: (row) => fmtShort(row.departure_at) },
          { key: 'expected_return_at', label: 'Return', value: (row) => fmtShort(row.expected_return_at) },
          { key: 'status', label: 'Status' },
          { key: 'approved_by_name', label: 'Awarded by' },
        ];
      } else if (type === 'cards') {
        data = await list(db.RfidCard, {}, { sort: 'uid', limit: 300 });
        cols = [
          { key: 'uid', label: 'UID' },
          { key: 'student_name', label: 'Student' },
          { key: 'student_number', label: 'Student ID' },
          { key: 'status', label: 'Status' },
          { key: 'assigned_at', label: 'Assigned', value: (row) => (row.assigned_at ? fmtShort(row.assigned_at) : '') },
          { key: 'assigned_by_name', label: 'Assigned by' },
          { key: 'replaces_uid', label: 'Replaced' },
        ];
      } else if (type === 'operators') {
        const scans = await list(db.ScanEvent, {}, { sort: '-created_date', limit: 300 });
        const filtered = scans.filter((row) => inRange(row.created_date, from, to));
        const grouped = {};
        filtered.forEach((row) => {
          const key = row.operator_name || 'Unknown operator';
          grouped[key] = grouped[key] || { operator: key, scans: 0, authorized: 0, denied: 0 };
          grouped[key].scans += 1;
          if (row.verification_result === 'authorized') grouped[key].authorized += 1;
          if (row.verification_result === 'denied') grouped[key].denied += 1;
        });
        data = Object.values(grouped);
        cols = [
          { key: 'operator', label: 'Operator' },
          { key: 'scans', label: 'Scans' },
          { key: 'authorized', label: 'Authorised' },
          { key: 'denied', label: 'Denied' },
        ];
      } else {
        const alerts = await list(db.SecurityAlert, {}, { sort: '-created_date', limit: 300 });
        data = alerts.filter((row) => inRange(row.created_date, from, to));
        cols = [
          { key: 'created_date', label: 'Time', value: (row) => fmtShort(row.created_date) },
          { key: 'title', label: 'Alert' },
          { key: 'severity', label: 'Severity' },
          { key: 'student_name', label: 'Student' },
          { key: 'checkpoint_name', label: 'Checkpoint' },
          { key: 'status', label: 'Status' },
          { key: 'email_status', label: 'Email' },
        ];
      }
      setRows(data);
      setColumns(cols);
    } finally {
      setLoading(false);
    }
  };

  const exportReport = () => {
    exportCsv(
      `schoolgate-${type}-${new Date().toISOString().slice(0, 10)}`,
      columns,
      rows,
    );
    writeAudit(user, {
      action: 'report.exported',
      entity_type: 'Report',
      entity_label: REPORTS.find((report) => report.value === type)?.label || type,
      new_values: { from, to, rows: rows.length },
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Reports" description="Filter, review and export operational records. Every export is written to the audit log." />

      <div className="card-surface space-y-4 p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label>Report</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {REPORTS.map((report) => (
                  <SelectItem key={report.value} value={report.value}>{report.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="report_from">From</Label>
            <Input id="report_from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="report_to">To</Label>
            <Input id="report_to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={run} disabled={loading}>
            {loading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Play className="mr-1.5 h-4 w-4" />}
            Run report
          </Button>
          <Button variant="outline" onClick={exportReport} disabled={!rows.length}>
            <Download className="mr-1.5 h-4 w-4" /> Export CSV
          </Button>
        </div>
      </div>

      <div className="card-surface overflow-hidden">
        {!ran ? (
          <EmptyState icon={BarChart3} title="Choose a report" description="Pick a report and date range, then run it to see the records." />
        ) : loading ? (
          <p className="px-5 py-12 text-sm text-muted-foreground">Building report…</p>
        ) : rows.length === 0 ? (
          <EmptyState icon={BarChart3} title="No records" description="Nothing matched this report and date range." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  {columns.map((column) => (
                    <th key={column.key} className="whitespace-nowrap px-4 py-2.5 font-medium">{column.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.slice(0, 200).map((row, index) => (
                  <tr key={index}>
                    {columns.map((column) => (
                      <td key={column.key} className="whitespace-nowrap px-4 py-2.5 text-foreground">
                        {column.value ? column.value(row) : row[column.key] ?? '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 200 && (
              <p className="px-4 py-3 text-xs text-muted-foreground">Showing the first 200 of {rows.length} rows — export for the full set.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
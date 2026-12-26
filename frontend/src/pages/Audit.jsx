import { useEffect, useMemo, useState } from 'react';
import { ScrollText, Download, Search } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { db, list } from '@/lib/db';
import { exportCsv } from '@/lib/csv';
import { fmtDateTime } from '@/lib/format';

export default function Audit() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [term, setTerm] = useState('');

  useEffect(() => {
    list(db.AuditLog, {}, { sort: '-created_date', limit: 250 })
      .then(setRows)
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = term.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      [row.action, row.actor_name, row.entity_type, row.entity_label, row.reason]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [rows, term]);

  const exportLog = () => {
    exportCsv(
      `schoolgate-audit-${new Date().toISOString().slice(0, 10)}`,
      [
        { key: 'created_date', label: 'Time' },
        { key: 'actor_name', label: 'Actor' },
        { key: 'actor_role', label: 'Role' },
        { key: 'action', label: 'Action' },
        { key: 'entity_type', label: 'Entity' },
        { key: 'entity_label', label: 'Record' },
        { key: 'reason', label: 'Reason' },
      ],
      filtered,
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit log"
        description="Append-only record of sensitive operations. Entries cannot be edited or deleted from the app."
      >
        <Button variant="outline" onClick={exportLog} disabled={!filtered.length}>
          <Download className="mr-1.5 h-4 w-4" /> Export
        </Button>
      </PageHeader>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Filter by action, person or record" className="h-10 pl-9" />
      </div>

      <div className="card-surface overflow-hidden">
        {loading ? (
          <p className="px-5 py-12 text-sm text-muted-foreground">Loading audit entries…</p>
        ) : filtered.length === 0 ? (
          <EmptyState icon={ScrollText} title="No audit entries" description="Sensitive actions such as awarding or revoking permissions appear here." />
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((row) => (
              <li key={row.id} className="px-4 py-3 sm:px-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-medium text-foreground">{row.action}</p>
                  <p className="text-[11px] text-muted-foreground">{fmtDateTime(row.created_date)}</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {row.actor_name || 'System'} {row.actor_role ? `(${row.actor_role})` : ''} · {row.entity_type}
                  {row.entity_label ? ` · ${row.entity_label}` : ''}
                </p>
                {row.reason && <p className="mt-1 text-xs italic text-muted-foreground">“{row.reason}”</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
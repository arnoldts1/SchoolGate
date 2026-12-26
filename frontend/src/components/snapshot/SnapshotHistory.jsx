import { History } from 'lucide-react';
import { fmtDateTime } from '@/lib/format';
import { formatBytes } from '@/lib/zipWriter';

export default function SnapshotHistory({ history }) {
  return (
    <section className="card-surface p-5">
      <div className="flex items-center gap-2">
        <History className="h-4 w-4 text-muted-foreground" />
        <h3 className="font-heading text-sm font-semibold text-foreground">Previous bundles</h3>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Archives are built in the browser and not stored on the server, so this lists the source bundles each snapshot
        was built from. Older archives can be regenerated from their bundle only if it is still stored.
      </p>

      {!history?.length ? (
        <p className="mt-3 text-sm text-muted-foreground">No bundles recorded yet.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-[10px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="py-1.5 pr-3">Bundle generated</th>
                <th className="py-1.5 pr-3">Files</th>
                <th className="py-1.5 pr-3">Version</th>
                <th className="py-1.5">SHA-256</th>
              </tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.id} className="border-t border-border/60">
                  <td className="py-1.5 pr-3 text-foreground">{fmtDateTime(row.generated_at || row.created_date)}</td>
                  <td className="py-1.5 pr-3 text-muted-foreground">{row.file_count ?? '—'}</td>
                  <td className="py-1.5 pr-3 text-muted-foreground">
                    {row.project_version || '—'}
                    {row.total_bytes ? ` · ${formatBytes(row.total_bytes)}` : ''}
                  </td>
                  <td className="py-1.5 font-mono text-[11px] text-muted-foreground">
                    {row.bundle_sha256 ? `${row.bundle_sha256.slice(0, 16)}…` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
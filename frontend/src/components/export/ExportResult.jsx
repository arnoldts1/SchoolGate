import { Download, FileArchive } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fmtDateTime } from '@/lib/format';
import { formatBytes } from '@/lib/zipWriter';
import { cn } from '@/lib/utils';

const STATUS_TONE = {
  PASSED: 'bg-emerald-50 text-emerald-700',
  FAILED: 'bg-rose-50 text-rose-700',
  'NOT RUN': 'bg-slate-100 text-slate-600',
};

export default function ExportResult({ result, onDownload }) {
  if (!result) return null;
  const failed = result.validation.filter((row) => row.status === 'FAILED').length;
  const notRun = result.validation.filter((row) => row.status === 'NOT RUN').length;

  return (
    <section className="card-surface overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
            <FileArchive className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3 className="font-heading text-sm font-semibold text-foreground">Archive ready</h3>
            <p className="mt-0.5 break-all text-xs text-muted-foreground">{result.filename}</p>
          </div>
        </div>
        <Button onClick={onDownload}>
          <Download className="mr-1 h-4 w-4" /> Download ZIP
        </Button>
      </div>

      <dl className="grid gap-x-6 gap-y-3 px-5 py-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Archive size', formatBytes(result.size)],
          ['Export timestamp', fmtDateTime(result.generatedAt)],
          ['Entries in the archive', result.entryCount],
          ['Verification', failed ? `${failed} check(s) failed` : 'Integrity verified'],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="border-t border-border px-5 py-4">
        <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">SHA-256</p>
        <p className="mt-1 break-all font-mono text-xs text-foreground">{result.sha256}</p>
      </div>

      <div className="border-t border-border px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-heading text-sm font-semibold text-foreground">Validation report</h4>
          <p className="text-xs text-muted-foreground">
            {result.validation.length - failed - notRun} passed · {failed} failed · {notRun} not run
          </p>
        </div>
        <ul className="mt-3 space-y-2">
          {result.validation.map((row) => (
            <li key={row.name} className="flex flex-wrap items-start gap-2 text-sm">
              <span
                className={cn(
                  'shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                  STATUS_TONE[row.status] || STATUS_TONE['NOT RUN'],
                )}
              >
                {row.status}
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-medium text-foreground">{row.name}</span>
                {row.detail && <span className="ml-2 text-xs text-muted-foreground">{row.detail}</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {result.dataBackup?.length > 0 && (
        <div className="border-t border-border px-5 py-4">
          <h4 className="font-heading text-sm font-semibold text-foreground">Data backup included</h4>
          <p className="mt-1 text-xs text-muted-foreground">
            {result.dataBackup.map((row) => `${row.name}: ${row.count}`).join(' · ')}
          </p>
        </div>
      )}
    </section>
  );
}
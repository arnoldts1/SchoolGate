import { AlertTriangle, CheckCircle2, Download, FileArchive, FileText, FolderTree, ListTree, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fmtDateTime } from '@/lib/format';
import { formatBytes } from '@/lib/zipWriter';
import { cn } from '@/lib/utils';

const STATUS_TONE = {
  PASSED: 'bg-emerald-50 text-emerald-700',
  FAILED: 'bg-rose-50 text-rose-700',
  'NOT RUN': 'bg-slate-100 text-slate-600',
  OPEN: 'bg-amber-50 text-amber-700',
};

export default function SnapshotResult({
  snapshot,
  docsZip,
  onDownloadArchive,
  onDownloadSchema,
  onDownloadRls,
  onDownloadMigrationReport,
  onDownloadDocs,
  onDownloadManifest,
  onViewFiles,
  onViewVerification,
  onViewOutstanding,
}) {
  const failed = snapshot.verification.filter((row) => row.status === 'FAILED').length;
  const notRun = snapshot.verification.filter((row) => row.status === 'NOT RUN').length;
  const passed = snapshot.verification.filter((row) => row.status === 'PASSED').length;

  const secondary = [
    { label: 'Database schema', hint: 'schema.sql', icon: ListTree, onClick: onDownloadSchema },
    { label: 'RLS policies', hint: 'rls_policies.sql', icon: ShieldCheck, onClick: onDownloadRls },
    { label: 'Migration report', hint: 'MIGRATION_REPORT.md', icon: FileText, onClick: onDownloadMigrationReport },
    { label: 'Documentation', hint: `${docsZip?.count || 0} files · ZIP`, icon: FolderTree, onClick: onDownloadDocs },
    { label: 'Manifest', hint: 'MANIFEST.json', icon: ListTree, onClick: onDownloadManifest },
  ];

  return (
    <section className="space-y-4">
      <div className="card-surface overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
              <FileArchive className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-heading text-sm font-semibold text-foreground">Snapshot verified</h3>
              <p className="mt-0.5 break-all text-xs text-muted-foreground">{snapshot.filename}</p>
            </div>
          </div>
          <Button onClick={onDownloadArchive}>
            <Download className="mr-1 h-4 w-4" /> Download complete ZIP
          </Button>
        </div>

        <dl className="grid gap-x-6 gap-y-3 px-5 py-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Archive size', formatBytes(snapshot.size)],
            ['Generated', fmtDateTime(snapshot.generatedAt || new Date().toISOString())],
            ['Files', snapshot.stats.files],
            ['Entries in the ZIP', snapshot.entryCount],
            ['Tables', snapshot.stats.tables],
            ['RLS policies', snapshot.stats.policies],
            ['Pages / components', `${snapshot.stats.pages} / ${snapshot.stats.components}`],
            ['Checks', `${passed} passed · ${failed} failed · ${notRun} not run`],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-foreground">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="border-t border-border px-5 py-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">SHA-256</p>
          <p className="mt-1 break-all font-mono text-xs text-foreground">{snapshot.sha256}</p>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-border px-5 py-4">
          {secondary.map(({ label, hint, icon: Icon, onClick }) => (
            <Button key={label} variant="outline" size="sm" onClick={onClick}>
              <Icon className="mr-1 h-4 w-4" /> {label}
              <span className="ml-1 text-[11px] text-muted-foreground">{hint}</span>
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-border px-5 py-3">
          <Button variant="ghost" size="sm" onClick={onViewFiles}>
            <ListTree className="mr-1 h-4 w-4" /> View manifest
          </Button>
          <Button variant="ghost" size="sm" onClick={onViewVerification}>
            <ShieldCheck className="mr-1 h-4 w-4" /> View verification
          </Button>
          <Button variant="ghost" size="sm" onClick={onViewOutstanding}>
            <AlertTriangle className="mr-1 h-4 w-4" /> Missing files & dependencies
          </Button>
        </div>
      </div>

      <div className="card-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-heading text-sm font-semibold text-foreground">Verification report</h4>
          <p className="text-xs text-muted-foreground">{passed} passed · {failed} failed · {notRun} not run</p>
        </div>
        <ul className="mt-3 space-y-2">
          {snapshot.verification.map((row) => (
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
                <span className="block text-foreground">{row.name}</span>
                <span className="block text-xs text-muted-foreground">{row.detail}</span>
              </span>
              {row.status === 'PASSED' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
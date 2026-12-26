import { useState } from 'react';
import { AlertTriangle, Database, Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { formatBytes } from '@/lib/zipWriter';
import { downloadBytes, runDataExport } from '@/lib/snapshot/runSnapshot';

export default function DataExportCard({ user }) {
  const [confirmed, setConfirmed] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleExport = async () => {
    setRunning(true);
    setError('');
    setResult(null);
    try {
      const data = await runDataExport({ user, onStep: (detail) => setProgress(detail) });
      setResult(data);
    } catch (failure) {
      setError(failure?.message || 'The records export failed.');
    } finally {
      setRunning(false);
      setProgress('');
    }
  };

  return (
    <section className="card-surface p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
          <AlertTriangle className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <h3 className="font-heading text-sm font-semibold text-foreground">Authorised records export</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            The project archive above contains no student data. This separate export writes the live records — student
            names, guardian contacts, card UIDs and movement history — as one JSON file per collection. It is
            confidential personal data, it is recorded in the audit log, and it must be deleted once the migration is
            verified.
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2">
        <Checkbox
          id="confirm-data-export"
          checked={confirmed}
          onCheckedChange={(value) => setConfirmed(Boolean(value))}
          disabled={running}
        />
        <Label htmlFor="confirm-data-export" className="text-xs leading-relaxed text-amber-900">
          I am authorised to export live student records and I will store this archive securely.
        </Label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={handleExport} disabled={!confirmed || running}>
          {running ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Database className="mr-1 h-4 w-4" />}
          {running ? progress || 'Reading records…' : 'Export records'}
        </Button>
        {result && (
          <Button
            size="sm"
            onClick={() => downloadBytes(result.archive, result.filename, 'application/zip')}
          >
            <Download className="mr-1 h-4 w-4" /> Download {formatBytes(result.size)}
          </Button>
        )}
        {result && (
          <span className="text-xs text-muted-foreground">
            {result.records} records · {result.counts.length} collections
          </span>
        )}
      </div>

      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
    </section>
  );
}
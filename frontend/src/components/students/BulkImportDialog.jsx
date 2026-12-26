import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { writeAudit } from '@/lib/audit';
import useSettings from '@/hooks/useSettings';
import { nextStudentId, normalizePrefix } from '@/lib/studentId';
import { parseSpreadsheetText } from '@/lib/csvParse';
import { buildStudentRecords, guessMapping, importStudents } from '@/lib/studentImport';
import ImportGuide from './import/ImportGuide';
import ColumnMapper from './import/ColumnMapper';
import ImportPreview from './import/ImportPreview';

export default function BulkImportDialog({ open, onOpenChange, onImported }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: settings } = useSettings();
  const fileRef = useRef(null);
  const [step, setStep] = useState('guide');
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [startNumber, setStartNumber] = useState(1);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const prefix = normalizePrefix(settings?.student_id_prefix);
  const digits = settings?.student_id_digits ?? 5;

  const preview = useMemo(
    () => buildStudentRecords(rows, mapping, { prefix, digits, startNumber }),
    [rows, mapping, prefix, digits, startNumber],
  );

  const reset = () => {
    setStep('guide');
    setFileName('');
    setHeaders([]);
    setRows([]);
    setMapping({});
    setStartNumber(1);
    setBusy(false);
    setResult(null);
  };

  const handleOpenChange = (value) => {
    if (!value) reset();
    onOpenChange(value);
  };

  const pickFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const parsed = parseSpreadsheetText(await file.text());
      if (!parsed.headers.length || !parsed.rows.length) {
        toast({
          title: 'That file has no students',
          description: 'The first row must hold your column titles, followed by at least one student.',
          variant: 'destructive',
        });
        return;
      }
      if (parsed.rows.length > 1000) {
        toast({ title: 'Too many rows', description: 'Import up to 1,000 students at a time.', variant: 'destructive' });
        return;
      }
      let seed = 1;
      if (prefix) {
        const nextId = await nextStudentId(prefix, digits);
        seed = parseInt(String(nextId).slice(prefix.length), 10) || 1;
      }
      setFileName(file.name);
      setHeaders(parsed.headers);
      setRows(parsed.rows);
      setMapping(guessMapping(parsed.headers));
      setStartNumber(seed);
      setResult(null);
      setStep('map');
    } catch (error) {
      toast({ title: 'Could not read that file', description: error?.message, variant: 'destructive' });
    }
  };

  const runImport = async () => {
    setBusy(true);
    try {
      const outcome = await importStudents(preview.records);
      await writeAudit(user, {
        action: 'student.bulk_imported',
        entity_type: 'Student',
        entity_label: `${outcome.created} students from ${fileName}`,
        new_values: { created: outcome.created, duplicates: outcome.duplicates, skipped: preview.skipped.length, file: fileName },
      });
      setResult({ ...outcome, skipped: preview.skipped.length });
      toast({ title: `${outcome.created} students imported` });
      onImported?.();
    } catch (error) {
      toast({ title: 'Import failed', description: error?.message, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const canImport = preview.records.length > 0 && mapping.full_name !== '' && !busy;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{result ? 'Import finished' : step === 'guide' ? 'Bulk upload students' : 'Match your columns'}</DialogTitle>
          <DialogDescription>
            {step === 'guide'
              ? 'Check what the sheet needs, then choose the file. Nothing is saved until you confirm the import.'
              : result
                ? 'Review the outcome below.'
                : `${fileName} · ${rows.length} rows found. Tell the system which column holds each field.`}
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="flex items-center gap-2 font-heading text-sm font-semibold text-emerald-900">
              <CheckCircle2 className="h-4 w-4" /> {result.created} students added
            </p>
            <ul className="mt-2 space-y-1 text-xs leading-relaxed text-emerald-900">
              {result.created === 0 && <li>No new records were created.</li>}
              {result.duplicates > 0 && <li>{result.duplicates} skipped because that student ID already exists in the register.</li>}
              {result.skipped > 0 && <li>{result.skipped} rows skipped for missing data — the reasons were listed before the import.</li>}
            </ul>
          </div>
        ) : step === 'guide' ? (
          <ImportGuide prefix={prefix} onChoose={() => fileRef.current?.click()} />
        ) : (
          <div className="space-y-4">
            <ColumnMapper headers={headers} mapping={mapping} onChange={(key, value) => setMapping((prev) => ({ ...prev, [key]: value }))} />
            <ImportPreview records={preview.records} skipped={preview.skipped} />
          </div>
        )}

        <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={pickFile} />

        <DialogFooter>
          {result ? (
            <Button onClick={() => handleOpenChange(false)}>Done</Button>
          ) : step === 'guide' ? (
            <Button variant="outline" onClick={() => handleOpenChange(false)}>Cancel</Button>
          ) : (
            <>
              <Button variant="outline" onClick={reset} disabled={busy}>Back</Button>
              <Button onClick={runImport} disabled={!canImport}>
                {busy ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Importing…
                  </>
                ) : (
                  `Import ${preview.records.length} students`
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
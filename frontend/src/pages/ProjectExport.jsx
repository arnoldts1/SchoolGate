import { useEffect, useState } from 'react';
import { AlertCircle, Download, Loader2, RefreshCw, Rocket } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { formatBytes } from '@/lib/zipWriter';
import {
  DEFAULT_OPTION_ID,
  EXPORT_OPTIONS,
  buildMigrationPackage,
  downloadArchive,
  loadExportSource,
  optionById,
  runExport,
  stepsForOption,
} from '@/lib/exportArchive';
import OverviewGrid from '@/components/export/OverviewGrid';
import OptionPicker from '@/components/export/OptionPicker';
import ProgressList from '@/components/export/ProgressList';
import ExportResult from '@/components/export/ExportResult';

const emptySteps = (option) =>
  stepsForOption(option).map((step) => ({ ...step, status: 'pending', detail: '' }));

export default function ProjectExport() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [artifact, setArtifact] = useState(null);
  const [manifest, setManifest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [optionId, setOptionId] = useState(DEFAULT_OPTION_ID);
  const [confirmed, setConfirmed] = useState(false);
  const [steps, setSteps] = useState([]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [migration, setMigration] = useState(null);
  const [migrationRunning, setMigrationRunning] = useState(false);

  const option = optionById(optionId);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadExportSource()
      .then((source) => {
        if (!active) return;
        setArtifact(source.artifact);
        setManifest(source.manifest);
        setLoadError('');
      })
      .catch((loadFailure) => {
        if (!active) return;
        setArtifact(null);
        setLoadError(loadFailure?.message || 'The project bundle could not be opened.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    setSteps(emptySteps(optionById(optionId)));
    setResult(null);
    setError('');
  }, [optionId]);

  const handleExport = async () => {
    setRunning(true);
    setError('');
    setResult(null);
    setSteps(emptySteps(option));
    try {
      const data = await runExport({
        artifact,
        option,
        user,
        onStep: (id, status, detail) =>
          setSteps((current) => current.map((step) => (step.id === id ? { ...step, status, detail } : step))),
      });
      setResult(data);
      toast({ title: 'Archive ready', description: `${data.filename} · ${formatBytes(data.size)}` });
    } catch (exportFailure) {
      const message = exportFailure?.message || 'The export failed.';
      setError(message);
      setSteps((current) =>
        current.map((step) => (step.status === 'active' ? { ...step, status: 'failed', detail: message } : step)),
      );
      toast({ variant: 'destructive', title: 'Export failed', description: message });
    } finally {
      setRunning(false);
    }
  };

  const handleMigration = async () => {
    setMigrationRunning(true);
    try {
      const data = await buildMigrationPackage({ artifact, user });
      setMigration(data);
      toast({ title: 'Migration package ready', description: `${data.filename} · ${formatBytes(data.size)}` });
    } catch (packageFailure) {
      toast({
        variant: 'destructive',
        title: 'Migration package failed',
        description: packageFailure?.message || 'The package could not be built.',
      });
    } finally {
      setMigrationRunning(false);
    }
  };

  const needsConfirmation = option.includes.data && !confirmed;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Full project export"
        description="Build a downloadable archive of this application: the real source code, the database schema and migrations, the environment template and the documentation. The archive is assembled from a stored snapshot of the project and verified before it is handed over."
      >
        <Button variant="outline" onClick={() => setReloadKey((key) => key + 1)} disabled={loading || running}>
          <RefreshCw className="mr-1 h-4 w-4" /> Refresh snapshot
        </Button>
      </PageHeader>

      {loading && (
        <section className="card-surface flex items-center gap-3 px-5 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Opening the stored project snapshot…
        </section>
      )}

      {!loading && loadError && (
        <section className="card-surface px-5 py-8">
          <p className="flex items-start gap-2 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {loadError}
          </p>
          <Button className="mt-4" variant="outline" onClick={() => setReloadKey((key) => key + 1)}>
            Try again
          </Button>
        </section>
      )}

      {!loading && !loadError && !artifact && (
        <section className="card-surface px-5 py-8">
          <h3 className="font-heading text-sm font-semibold text-foreground">No project snapshot is stored yet</h3>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            The export needs a source bundle generated from the project and stored privately. Until one is
            registered, this page will not offer a download rather than hand you an incomplete archive.
          </p>
        </section>
      )}

      {!loading && !loadError && artifact && (
        <>
          <OverviewGrid manifest={manifest} artifact={artifact} />

          <section className="card-surface p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="font-heading text-sm font-semibold text-foreground">Export options</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Default is the complete project with documentation.
                </p>
              </div>
              <Button size="lg" onClick={handleExport} disabled={running || needsConfirmation}>
                {running ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                Export complete project (.zip)
              </Button>
            </div>
            <div className="mt-4">
              <OptionPicker
                options={EXPORT_OPTIONS}
                value={optionId}
                onChange={setOptionId}
                confirmed={confirmed}
                onConfirmedChange={setConfirmed}
                disabled={running}
              />
            </div>
          </section>

          {(running || steps.some((step) => step.status !== 'pending')) && <ProgressList steps={steps} />}

          {error && (
            <section className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </section>
          )}

          <ExportResult result={result} onDownload={() => downloadArchive(result.archive, result.filename)} />

          <section className="card-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <h3 className="font-heading text-sm font-semibold text-foreground">Generate migration package</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  A smaller archive with the deployment documentation, the database migrations, the
                  environment template and a step-by-step checklist for moving to Vercel, Netlify, plain
                  Node hosting or Docker. Nothing is deployed and the live application is untouched.
                </p>
              </div>
              <Button variant="outline" onClick={handleMigration} disabled={migrationRunning}>
                {migrationRunning ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Rocket className="mr-2 h-4 w-4" />
                )}
                Generate migration package
              </Button>
            </div>
            {migration && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
                <div className="min-w-0">
                  <p className="break-all text-sm font-medium text-foreground">{migration.filename}</p>
                  <p className="text-xs text-muted-foreground">
                    {migration.fileCount} files · {formatBytes(migration.size)}
                  </p>
                </div>
                <Button size="sm" onClick={() => downloadArchive(migration.archive, migration.filename)}>
                  <Download className="mr-1 h-4 w-4" /> Download
                </Button>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-border bg-card px-4 py-3">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Every export and download is written to the audit log with the archive checksum. The source
              bundle lives in private storage and is served to this page through a signed link that expires
              after ten minutes.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
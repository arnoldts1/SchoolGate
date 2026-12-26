import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Download, FileArchive, Loader2, RefreshCw } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { entities } from '@/api/supabase';
import { list } from '@/lib/db';
import { formatBytes } from '@/lib/zipWriter';
import { loadExportSource } from '@/lib/exportArchive';
import {
  docsArchive,
  downloadBytes,
  downloadText,
  emptySteps,
  runSnapshot,
} from '@/lib/snapshot/runSnapshot';
import FactsGrid from '@/components/snapshot/FactsGrid';
import SectionCards from '@/components/snapshot/SectionCards';
import SnapshotProgress from '@/components/snapshot/SnapshotProgress';
import SnapshotResult from '@/components/snapshot/SnapshotResult';
import SnapshotDialogs from '@/components/snapshot/SnapshotDialogs';
import DataExportCard from '@/components/snapshot/DataExportCard';
import SnapshotHistory from '@/components/snapshot/SnapshotHistory';

export default function ProjectSnapshot() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [artifact, setArtifact] = useState(null);
  const [manifest, setManifest] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [steps, setSteps] = useState([]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      loadExportSource(),
      list(entities.ExportArtifact, {}, { sort: '-created_date', limit: 8 }).catch(() => []),
    ])
      .then(([source, rows]) => {
        if (!active) return;
        setArtifact(source.artifact);
        setManifest(source.manifest);
        setHistory(rows);
        setLoadError('');
      })
      .catch((failure) => {
        if (!active) return;
        setLoadError(failure?.message || 'The project bundle could not be opened.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const docsZip = useMemo(() => (result ? docsArchive(result) : null), [result]);

  const handleGenerate = async () => {
    if (!artifact) return;
    setRunning(true);
    setError('');
    setResult(null);
    setSteps(emptySteps());
    try {
      const snapshot = await runSnapshot({
        artifact,
        user,
        onStep: (id, status, detail) =>
          setSteps((previous) => previous.map((step) => (step.id === id ? { ...step, status, detail } : step))),
      });
      setResult(snapshot);
      toast({
        title: 'Snapshot verified',
        description: `${snapshot.stats.files} files · ${formatBytes(snapshot.size)} · ${snapshot.stats.tables} tables`,
      });
    } catch (failure) {
      setError(failure?.message || 'The snapshot could not be generated.');
    } finally {
      setRunning(false);
    }
  };

  const download = (data, filename, mime) => downloadBytes(data, filename, mime);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Snapshot & migration centre"
        description="Audit the running project, generate a complete portable archive with a Supabase schema, and verify it before it leaves the building."
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setReloadKey((key) => key + 1)} disabled={running}>
            <RefreshCw className="mr-1 h-4 w-4" /> Refresh
          </Button>
          <Button size="sm" onClick={handleGenerate} disabled={running || !artifact || loading}>
            {running ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileArchive className="mr-1 h-4 w-4" />}
            {running ? 'Generating…' : 'Generate new snapshot'}
          </Button>
        </div>
      </PageHeader>

      {loading && (
        <div className="card-surface flex items-center gap-3 p-5 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Reading the stored project bundle…
        </div>
      )}

      {!loading && loadError && (
        <div className="card-surface flex items-start gap-3 border-rose-200 bg-rose-50/60 p-5 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">The project bundle could not be read.</p>
            <p className="mt-1">{loadError}</p>
          </div>
        </div>
      )}

      {!loading && !loadError && !artifact && (
        <div className="card-surface p-6 text-sm text-muted-foreground">
          No project bundle is stored for this app yet, so there is nothing to snapshot. The bundle is produced from
          the project source and stored privately; once it exists this page builds and verifies the archive from it.
        </div>
      )}

      {artifact && (
        <>
          <FactsGrid facts={result?.facts} manifest={manifest} artifact={artifact} />

          <SectionCards snapshot={result} manifest={manifest} />

          {(running || steps.length > 0) && <SnapshotProgress steps={steps} running={running} />}

          {error && (
            <div className="card-surface flex items-start gap-3 border-rose-200 bg-rose-50/60 p-5 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">The snapshot was not produced.</p>
                <p className="mt-1">{error}</p>
              </div>
            </div>
          )}

          {result && (
            <SnapshotResult
              snapshot={result}
              docsZip={docsZip}
              onDownloadArchive={() => download(result.archive, result.filename, 'application/zip')}
              onDownloadSchema={() => downloadText(result.schemaSql, 'schoolgate_schema.sql', 'application/sql')}
              onDownloadRls={() => downloadText(result.rlsSql, 'schoolgate_rls_policies.sql', 'application/sql')}
              onDownloadMigrationReport={() =>
                downloadText(result.docs['docs/MIGRATION_REPORT.md'], 'MIGRATION_REPORT.md', 'text/markdown')
              }
              onDownloadDocs={() => download(docsZip.archive, 'SCHOOLGATE_DOCUMENTATION.zip', 'application/zip')}
              onDownloadManifest={() => downloadText(result.manifestJson, 'MANIFEST.json', 'application/json')}
              onViewFiles={() => setDialog('files')}
              onViewVerification={() => setDialog('verification')}
              onViewOutstanding={() => setDialog('outstanding')}
            />
          )}

          <DataExportCard user={user} />

          <SnapshotHistory history={history} />
        </>
      )}

      <SnapshotDialogs
        open={dialog}
        onOpenChange={setDialog}
        snapshot={result}
        onDownloadManifest={() => result && downloadText(result.manifestJson, 'MANIFEST.json', 'application/json')}
      />

      <p className="flex items-start gap-2 pb-2 text-xs text-muted-foreground">
        <Download className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Archives are generated in this browser from the private bundle, verified by reading the archive back, and
        recorded in the audit log. Nothing is uploaded anywhere.
      </p>
    </div>
  );
}
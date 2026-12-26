import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatBytes } from '@/lib/zipWriter';

const CATEGORY_ORDER = ['frontend', 'database', 'backend', 'docs', 'scripts', 'tests', 'config', 'assets'];

export default function SnapshotDialogs({ open, onOpenChange, snapshot, onDownloadManifest }) {
  const manifest = snapshot?.manifest;

  return (
    <Dialog open={Boolean(open)} onOpenChange={(value) => onOpenChange(value ? open : '')}>
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-hidden">
        <DialogHeader>
          <DialogTitle>Snapshot details</DialogTitle>
          <DialogDescription>
            {manifest
              ? `${manifest.files.length} files · ${formatBytes(manifest.totals.bytes)} · generated ${manifest.generated_at}`
              : 'Generate a snapshot to inspect its manifest.'}
          </DialogDescription>
        </DialogHeader>

        {!snapshot ? (
          <p className="text-sm text-muted-foreground">Nothing to show yet.</p>
        ) : (
          <Tabs defaultValue={open || 'files'} className="min-h-0">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="files">Files</TabsTrigger>
              <TabsTrigger value="verification">Verification</TabsTrigger>
              <TabsTrigger value="outstanding">Outstanding</TabsTrigger>
            </TabsList>

            <TabsContent value="files" className="mt-3">
              <div className="flex items-center justify-between gap-2 pb-2">
                <p className="text-xs text-muted-foreground">
                  {manifest.totals.generated} generated · {manifest.totals.copied} copied from the project
                </p>
                <Button variant="outline" size="sm" onClick={onDownloadManifest}>
                  <Download className="mr-1 h-3.5 w-3.5" /> MANIFEST.json
                </Button>
              </div>
              <div className="max-h-[46vh] overflow-y-auto rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-secondary/80 text-[10px] uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Path</th>
                      <th className="px-3 py-2 text-right">Size</th>
                      <th className="px-3 py-2">Category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CATEGORY_ORDER.map((category) =>
                      manifest.files
                        .filter((file) => file.category === category)
                        .map((file) => (
                          <tr key={file.path} className="border-t border-border/60">
                            <td className="break-all px-3 py-1.5 font-mono text-[11px] text-foreground">{file.path}</td>
                            <td className="whitespace-nowrap px-3 py-1.5 text-right text-muted-foreground">
                              {formatBytes(file.bytes)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-1.5 text-muted-foreground">{file.category}</td>
                          </tr>
                        )),
                    )}
                  </tbody>
                </table>
              </div>
            </TabsContent>

            <TabsContent value="verification" className="mt-3">
              <div className="max-h-[52vh] space-y-2 overflow-y-auto pr-1">
                {snapshot.verification.map((row) => (
                  <div key={row.name} className="rounded-lg border border-border px-3 py-2 text-sm">
                    <p className="font-medium text-foreground">
                      <span className="mr-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {row.status}
                      </span>
                      {row.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{row.detail}</p>
                  </div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="outstanding" className="mt-3">
              <div className="max-h-[52vh] space-y-2 overflow-y-auto pr-1">
                <p className="text-xs text-muted-foreground">
                  Everything below still depends on the platform. The archive documents each one; none of them is
                  silently claimed as migrated.
                </p>
                {snapshot.outstanding.map((row) => (
                  <div key={row.item} className="rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 text-sm">
                    <p className="font-medium text-foreground">{row.item}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{row.detail}</p>
                    <p className="mt-1 text-xs font-medium text-amber-800">{row.required}</p>
                  </div>
                ))}
                <div className="rounded-lg border border-border px-3 py-2 text-sm">
                  <p className="font-medium text-foreground">Not accessible from the app runtime</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    The platform's server-side code, secrets, private storage contents and node_modules are documented
                    rather than exported. Binary assets: the repository stores none.
                  </p>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
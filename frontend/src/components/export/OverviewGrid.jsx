import { Database, Layers, ShieldCheck, Boxes } from 'lucide-react';
import { fmtDateTime } from '@/lib/format';
import { formatBytes } from '@/lib/zipWriter';

const FACT_TONE = 'grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/5 text-primary';

function Fact({ label, value, icon: Icon }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3">
      {Icon && (
        <span className={FACT_TONE}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
        <p className="mt-0.5 break-words text-sm font-medium text-foreground">{value}</p>
      </div>
    </div>
  );
}

export default function OverviewGrid({ manifest, artifact }) {
  const project = manifest?.project || {};
  const counts = project.counts || {};
  const files = manifest?.files || [];
  const bytes = files.reduce((sum, file) => sum + (file.size || 0), 0);

  return (
    <section className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Fact label="Project" value={project.name || 'SchoolGate'} icon={Boxes} />
        <Fact label="Application version" value={project.version || '—'} icon={Layers} />
        <Fact label="Export snapshot" value={manifest?.generated_at ? fmtDateTime(manifest.generated_at) : '—'} icon={ShieldCheck} />
        <Fact label="Database tables" value={counts.tables ?? '—'} icon={Database} />
        <Fact label="Application modules" value={counts.modules ?? '—'} />
        <Fact label="Database relationships" value={counts.relationships ?? '—'} />
        <Fact label="Supported integrations" value={counts.integrations ?? '—'} />
        <Fact label="Files in the bundle" value={`${files.length} · ${formatBytes(bytes)}`} />
      </div>

      <div className="card-surface p-5">
        <h3 className="font-heading text-sm font-semibold text-foreground">Current project architecture</h3>
        <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {[
            ['Architecture', project.architecture],
            ['Frontend framework', project.frontend],
            ['Backend technology', project.backend],
            ['Database provider', project.database],
            ['Authentication provider', project.authentication],
            ['Storage provider', project.storage],
            ['Node.js target', project.node_version ? `Node ${project.node_version} LTS` : null],
            ['Integrations', (project.integrations || []).join(', ') || 'None'],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 break-words text-foreground">{value || '—'}</dd>
            </div>
          ))}
        </dl>
        {artifact?.generated_at && (
          <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
            Bundle generated {fmtDateTime(artifact.generated_at)}
            {artifact.bundle_sha256 ? ` · sha256 ${artifact.bundle_sha256.slice(0, 16)}…` : ''}
          </p>
        )}
      </div>
    </section>
  );
}
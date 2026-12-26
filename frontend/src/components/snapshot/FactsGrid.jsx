import { Boxes, Database, FileCode2, Layers, Puzzle, ShieldCheck } from 'lucide-react';
import { fmtDateTime } from '@/lib/format';
import { formatBytes } from '@/lib/zipWriter';

const TONE = 'grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/5 text-primary';

function Fact({ label, value, icon: Icon }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3">
      {Icon && (
        <span className={TONE}>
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

export default function FactsGrid({ facts, manifest, artifact }) {
  const project = facts?.project || manifest?.project || {};
  const counts = facts?.counts || manifest?.project?.counts || manifest?.counts || {};
  const files = facts?.counts?.files ?? manifest?.files?.length;
  const bytes = facts?.counts?.bytes ?? (manifest?.files || []).reduce((sum, file) => sum + (file.size || 0), 0);
  const generatedAt = manifest?.generated_at || artifact?.generated_at;

  return (
    <section className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Fact label="Project" value={`${project.name || 'SchoolGate'} ${project.version || ''}`.trim()} icon={Boxes} />
        <Fact label="Bundle generated" value={generatedAt ? fmtDateTime(generatedAt) : '—'} icon={ShieldCheck} />
        <Fact label="Pages" value={counts.pages ?? '—'} icon={FileCode2} />
        <Fact label="Components" value={counts.components ?? '—'} icon={Puzzle} />
        <Fact label="Database tables" value={counts.tables ?? '—'} icon={Database} />
        <Fact label="Relationships" value={counts.relationships ?? '—'} icon={Layers} />
        <Fact label="Integrations" value={counts.integrations ?? '—'} icon={Puzzle} />
        <Fact
          label="Source in the bundle"
          value={files ? `${files} files · ${formatBytes(bytes)}` : '—'}
          icon={FileCode2}
        />
      </div>

      <div className="card-surface p-5">
        <h3 className="font-heading text-sm font-semibold text-foreground">Current architecture</h3>
        <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {[
            ['Architecture', project.architecture],
            ['Frontend', project.frontend],
            ['Backend', project.backend],
            ['Database', project.database],
            ['Authentication', project.authentication],
            ['Storage', project.storage],
            ['Modules / hooks', facts ? `${facts.counts.libModules} / ${facts.counts.hooks}` : '—'],
            ['Files calling the platform SDK', facts ? facts.filesUsingSdk.length : '—'],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 break-words text-foreground">{value || '—'}</dd>
            </div>
          ))}
        </dl>
        {artifact?.bundle_sha256 && (
          <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
            Bundle sha256 {artifact.bundle_sha256.slice(0, 20)}…
          </p>
        )}
      </div>
    </section>
  );
}
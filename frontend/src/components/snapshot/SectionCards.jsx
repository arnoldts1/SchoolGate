import { Cloud, Database, FileCode2, FolderTree, Lock, Server, TerminalSquare } from 'lucide-react';

const CARD_TONE = 'grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary';

function Section({ icon: Icon, title, lines, note, status }) {
  return (
    <div className="card-surface flex flex-col p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <span className={CARD_TONE}>
            <Icon className="h-[18px] w-[18px]" />
          </span>
          <h3 className="mt-1.5 font-heading text-sm font-semibold text-foreground">{title}</h3>
        </div>
        <span className="mt-1 shrink-0 rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {status}
        </span>
      </div>
      <ul className="mt-3 space-y-1 text-sm text-foreground">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {note && <p className="mt-3 border-t border-border pt-2 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

export default function SectionCards({ snapshot, manifest }) {
  const counts = snapshot?.facts?.counts || manifest?.project?.counts || {};
  const stats = snapshot?.stats;
  const done = snapshot ? 'Included' : 'Planned';

  return (
    <section>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <Section
          icon={FileCode2}
          title="Source code"
          status={done}
          lines={[
            `${counts.pages ?? '—'} pages · ${counts.components ?? '—'} components`,
            `${counts.libModules ?? '—'} domain modules · ${counts.hooks ?? '—'} hooks`,
            'Stylesheets, configs, assets and tests',
          ]}
          note="Every file of the running project is mapped in, not a reconstruction of the pages."
        />
        <Section
          icon={Database}
          title="Database"
          status={done}
          lines={[
            stats ? `${stats.tables} tables · ${stats.policies} RLS policies` : `${counts.tables ?? '—'} entity schemas`,
            'Primary keys, enum checks, indexes, triggers',
            'Supabase migrations + schema.sql + rls_policies.sql',
          ]}
          note="Generated from the entity definitions, including the access rules."
        />
        <Section
          icon={Server}
          title="Backend & integrations"
          status={done}
          lines={[
            snapshot ? `${snapshot.facts.backendFunctions.length} server functions` : '— server functions',
            snapshot ? `${snapshot.facts.integrations.length} platform integrations` : '— integrations',
            'Replacement path documented per call',
          ]}
          note="This project has no server-side functions: the gate logic runs in the browser and RLS guards the data."
        />
        <Section
          icon={Lock}
          title="Storage"
          status={done}
          lines={['No student files are stored', 'One private project bundle', 'Photographs are external URLs']}
          note="Bucket configuration and the signed-URL replacement are documented, not invented."
        />
        <Section
          icon={TerminalSquare}
          title="Environment"
          status={done}
          lines={['.env.example with names only', 'Supabase URL + anon key required', 'Server secrets listed separately']}
          note="No value, key or token is written into the archive."
        />
        <Section
          icon={FolderTree}
          title="Documentation"
          status={done}
          lines={[
            'Installation, deployment, database, security',
            'Feature inventory and dependency register',
            'Migration report and verification report',
          ]}
          note="Generated from the same audit that builds the archive, so the numbers match it."
        />
        <Section
          icon={Cloud}
          title="Hosting readiness"
          status={done}
          lines={['vercel.json with SPA rewrites', 'Root + frontend package manifests', 'GitHub guide included']}
          note="Build and test commands are NOT RUN here: run them after unzipping."
        />
      </div>
    </section>
  );
}
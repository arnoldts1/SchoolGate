import { Check, Circle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const TONE = {
  pending: 'text-muted-foreground',
  active: 'text-primary',
  done: 'text-emerald-600',
  failed: 'text-rose-600',
};

export default function SnapshotProgress({ steps, running }) {
  if (!steps?.length) return null;

  return (
    <section className="card-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-heading text-sm font-semibold text-foreground">Export progress</h3>
        <p className="text-xs text-muted-foreground">
          {running ? 'Working…' : `${steps.filter((step) => step.status === 'done').length} of ${steps.length} steps`}
        </p>
      </div>
      <ul className="mt-3 space-y-2">
        {steps.map((step) => (
          <li key={step.id} className="flex items-start gap-2 text-sm">
            <span className={cn('mt-0.5 shrink-0', TONE[step.status] || TONE.pending)}>
              {step.status === 'done' && <Check className="h-4 w-4" />}
              {step.status === 'active' && <Loader2 className="h-4 w-4 animate-spin" />}
              {(step.status === 'pending' || !step.status) && <Circle className="h-3.5 w-3.5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block', step.status === 'pending' ? 'text-muted-foreground' : 'text-foreground')}>
                {step.label}
              </span>
              {step.detail && <span className="block text-xs text-muted-foreground">{step.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
import { AlertCircle, CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const ICONS = {
  pending: Circle,
  active: Loader2,
  done: CheckCircle2,
  failed: AlertCircle,
};

const TONE = {
  pending: 'text-muted-foreground/60',
  active: 'text-primary',
  done: 'text-emerald-600',
  failed: 'text-rose-600',
};

export default function ProgressList({ steps }) {
  if (!steps.length) return null;

  return (
    <section className="card-surface p-5">
      <h3 className="font-heading text-sm font-semibold text-foreground">Export progress</h3>
      <ul className="mt-3 space-y-2">
        {steps.map((step) => {
          const Icon = ICONS[step.status] || Circle;
          return (
            <li key={step.id} className="flex items-center gap-3 text-sm">
              <Icon className={cn('h-4 w-4 shrink-0', TONE[step.status], step.status === 'active' && 'animate-spin')} />
              <span className={cn('flex-1', step.status === 'pending' ? 'text-muted-foreground' : 'text-foreground')}>
                {step.label}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{step.detail}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
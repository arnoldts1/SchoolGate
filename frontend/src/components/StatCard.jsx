import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

const TONES = {
  navy: 'bg-primary/5 text-primary',
  green: 'bg-emerald-50 text-emerald-600',
  red: 'bg-rose-50 text-rose-600',
  amber: 'bg-amber-50 text-amber-600',
  blue: 'bg-sky-50 text-sky-600',
};

export default function StatCard({ label, value, hint, icon: Icon, tone = 'navy', to, className }) {
  const body = (
    <div
      className={cn(
        'card-surface group flex h-full flex-col justify-between gap-4 p-5 transition-shadow',
        to && 'hover:shadow-[0_4px_18px_rgba(15,32,53,0.08)]',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium leading-snug text-muted-foreground">{label}</p>
        {Icon && (
          <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', TONES[tone] || TONES.navy)}>
            <Icon className="h-[18px] w-[18px]" />
          </span>
        )}
      </div>
      <div>
        <p className="font-heading text-3xl font-semibold leading-none tracking-tight text-foreground tabular-nums">
          {value}
        </p>
        {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block h-full">
        {body}
      </Link>
    );
  }
  return body;
}
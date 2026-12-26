import { AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function OptionPicker({ options, value, onChange, confirmed, onConfirmedChange, disabled }) {
  const selected = options.find((option) => option.id === value);

  return (
    <div className="space-y-3">
      <div className="grid gap-2 lg:grid-cols-2">
        {options.map((option) => {
          const active = option.id === value;
          return (
            <button
              key={option.id}
              type="button"
              disabled={disabled}
              onClick={() => onChange(option.id)}
              className={cn(
                'rounded-xl border px-4 py-3 text-left transition-colors disabled:opacity-60',
                active ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-accent',
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                    active ? 'border-primary' : 'border-muted-foreground/50',
                  )}
                >
                  {active && <span className="h-2 w-2 rounded-full bg-primary" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-foreground">{option.label}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{option.hint}</span>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {selected?.includes.data && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="flex items-start gap-2 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              A data backup copies live records: student names, guardian contacts, movement history and
              scan logs. Passwords, tokens and keys are excluded automatically. Only continue if you are
              authorised to take this copy.
            </span>
          </p>
          <label className="mt-3 flex items-start gap-2 text-sm font-medium text-amber-900">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-amber-400"
              checked={confirmed}
              disabled={disabled}
              onChange={(event) => onConfirmedChange(event.target.checked)}
            />
            I am authorised to export this school's records.
          </label>
        </div>
      )}
    </div>
  );
}
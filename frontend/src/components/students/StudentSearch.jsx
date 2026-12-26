import { useMemo, useState } from 'react';
import { Search, Loader2, UserX } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { searchStudents } from '@/lib/queries';
import StatusBadge from '@/components/StatusBadge';
import { STUDENT_STATUS_TONE } from '@/lib/status';
import { fmtShort } from '@/lib/format';

export default function StudentSearch({ placeholder = 'Search by name, student ID or RFID UID', onSelect, renderActions, autoFocus }) {
  const [term, setTerm] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState(null);

  const run = async (value) => {
    const query = value.trim();
    if (!query) {
      setResults([]);
      setSearched(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const items = await searchStudents(query);
      setResults(items);
      setSearched(true);
    } catch (err) {
      setError(err?.message || 'Search failed');
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = (event) => {
    event.preventDefault();
    run(term);
  };

  const empty = useMemo(() => searched && !loading && results.length === 0, [searched, loading, results.length]);

  return (
    <div className="space-y-3">
      <form onSubmit={onSubmit} className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={term}
          autoFocus={autoFocus}
          onChange={(event) => {
            setTerm(event.target.value);
            if (event.target.value.length >= 2) run(event.target.value);
            else if (!event.target.value) setResults([]);
          }}
          placeholder={placeholder}
          className="h-11 pl-9 pr-24"
        />
        <button
          type="submit"
          className="absolute right-1.5 top-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Search'}
        </button>
      </form>

      {error && <p className="text-sm text-rose-600">{error}</p>}

      {empty && (
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
          <UserX className="h-4 w-4" /> No student matched “{term}”.
        </div>
      )}

      {results.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {results.map((student) => (
            <li key={student.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <button type="button" onClick={() => onSelect?.(student)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                  {student.photo_url ? (
                    <img src={student.photo_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    (student.full_name || '?').slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{student.full_name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {student.student_number} · {student.class_name || 'No class'}
                    {student.card ? ` · Card ${student.card.uid}` : ' · No active card'}
                  </p>
                </div>
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone={student.movement ? 'amber' : 'green'}>
                  {student.movement ? 'Outside' : 'Inside'}
                </StatusBadge>
                <StatusBadge tone={STUDENT_STATUS_TONE[student.status] || 'gray'} dot={false}>
                  {student.status}
                </StatusBadge>
                {student.permission && (
                  <span className="text-[11px] text-muted-foreground">
                    Back {fmtShort(student.permission.expected_return_at)}
                  </span>
                )}
                {renderActions?.(student)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
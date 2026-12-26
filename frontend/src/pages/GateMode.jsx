import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ScanLine, ShieldCheck, LogOut, Radio, Search, ShieldAlert, ArrowLeft, Loader2, Wifi } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/lib/AuthContext';
import { db, list } from '@/lib/db';
import { normalizeUid } from '@/lib/domain';
import { verifyScan, confirmExit, confirmReturn } from '@/lib/gateEngine';
import { fmtShort } from '@/lib/format';
import { DENIAL_REASON_LABEL } from '@/lib/status';
import ScanResult from '@/components/gate/ScanResult';
import useSettings from '@/hooks/useSettings';

const playTone = (ok, enabled) => {
  if (!enabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.value = ok ? 950 : 260;
    gain.gain.setValueAtTime(0.09, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.12 : 0.32));
  } catch {
    /* audio is a convenience only */
  }
};

export default function GateMode() {
  const { user, logout } = useAuth();
  const { data: settings } = useSettings();
  const inputRef = useRef(null);
  const lastScan = useRef({ uid: '', at: 0 });
  const [checkpoints, setCheckpoints] = useState([]);
  const [checkpointId, setCheckpointId] = useState(() => localStorage.getItem('schoolgate.checkpoint') || '');
  const [uid, setUid] = useState('');
  const [verification, setVerification] = useState(null);
  const [committed, setCommitted] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [recent, setRecent] = useState([]);
  const [now, setNow] = useState(new Date());
  const [online, setOnline] = useState(navigator.onLine);

  const checkpoint = checkpoints.find((item) => item.id === checkpointId) || null;

  const loadRecent = async () => {
    try {
      setRecent(await list(db.ScanEvent, {}, { sort: '-created_date', limit: 6 }));
    } catch {
      setRecent([]);
    }
  };

  useEffect(() => {
    list(db.Checkpoint, { status: 'active' }, { sort: 'name' })
      .then((rows) => {
        const email = (user?.email || '').toLowerCase();
        const allowed = rows.filter(
          (item) => !item.assigned_operators?.length || item.assigned_operators.map((value) => String(value).toLowerCase()).includes(email),
        );
        const usable = allowed.length ? allowed : rows;
        setCheckpoints(usable);
        setCheckpointId((current) => {
          if (current && usable.some((item) => item.id === current)) return current;
          return usable[0]?.id || '';
        });
      })
      .catch(() => setCheckpoints([]));
    loadRecent();
  }, []);

  useEffect(() => {
    if (checkpointId) localStorage.setItem('schoolgate.checkpoint', checkpointId);
  }, [checkpointId]);

  useEffect(() => {
    const clock = setInterval(() => setNow(new Date()), 1000);
    const connectivity = () => setOnline(navigator.onLine);
    window.addEventListener('online', connectivity);
    window.addEventListener('offline', connectivity);
    return () => {
      clearInterval(clock);
      window.removeEventListener('online', connectivity);
      window.removeEventListener('offline', connectivity);
    };
  }, []);

  // The scan field must stay ready: whenever focus falls back to the page body
  // it is returned to the input, so a card tap is never swallowed.
  useEffect(() => {
    const keepFocus = setInterval(() => {
      if (verification || committed) return;
      const active = document.activeElement;
      if (!active || active === document.body) inputRef.current?.focus();
    }, 1200);
    return () => clearInterval(keepFocus);
  }, [verification, committed]);

  useEffect(() => {
    if (!verification && !committed) inputRef.current?.focus();
  }, [verification, committed]);

  const submitScan = async (rawValue) => {
    const raw = String(rawValue || '').trim();
    const normalized = normalizeUid(raw);
    if (!normalized) return;
    if (lastScan.current.uid === normalized && Date.now() - lastScan.current.at < 2500) {
      setUid('');
      return;
    }
    lastScan.current = { uid: normalized, at: Date.now() };
    setUid('');
    setError(null);
    setBusy(true);
    try {
      const result = await verifyScan({ rawUid: raw, checkpoint, user, settings });
      setVerification(result);
      setCommitted(null);
      playTone(['exit_authorized', 'entry_authorized', 'entry_overdue'].includes(result.outcome), settings?.scanner_sound);
      loadRecent();
    } catch (err) {
      setError(err?.message || 'Verification failed. Check the connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const commit = async () => {
    if (!verification) return;
    setBusy(true);
    setError(null);
    try {
      if (verification.outcome === 'exit_authorized') {
        const result = await confirmExit({ verification, user });
        setCommitted({
          kind: 'exit',
          student: result.student,
          at: result.movement.departure_at,
          expected: result.movement.expected_return_at,
          reference: verification.permission?.permission_code,
        });
      } else {
        const result = await confirmReturn({ verification, user, settings });
        setCommitted({
          kind: 'return',
          student: result.movement,
          at: new Date().toISOString(),
          overdue: result.overdue,
          overdue_minutes: result.overdue_minutes,
        });
      }
      setVerification(null);
      playTone(true, settings?.scanner_sound);
      loadRecent();
    } catch (err) {
      setError(err?.message || 'Could not record the movement.');
    } finally {
      setBusy(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submitScan(uid);
    }
    if (event.key === 'Escape') {
      setVerification(null);
      setCommitted(null);
    }
  };

  const handleChange = (event) => {
    const value = event.target.value;
    setUid(value);
    // Scanners that do not send a terminator: submit once the buffer looks complete.
    if (settings?.scanner_terminator === 'none') {
      const min = Number(settings?.scanner_min_length || 4);
      if (normalizeUid(value).length >= min) {
        setTimeout(() => submitScan(value), 140);
      }
    }
  };

  const nextStudent = () => {
    setCommitted(null);
    setVerification(null);
    setError(null);
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  return (
    <div className="min-h-screen bg-primary text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-white/10">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading text-sm font-semibold leading-none">SchoolGate</p>
              <p className="mt-1 text-[11px] leading-none text-white/50">Gate mode</p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${online ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/20 text-rose-200'}`}>
              <Wifi className="h-3.5 w-3.5" />
              {online ? 'Connected' : 'Offline'}
            </div>
            <div className="hidden rounded-lg bg-white/10 px-3 py-1.5 font-mono text-sm tabular-nums sm:block">
              {now.toLocaleTimeString()}
            </div>
            <Link to="/verify" className="hidden items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium hover:bg-white/15 sm:flex">
              <Search className="h-3.5 w-3.5" /> Verify
            </Link>
            <Link to="/alerts" className="hidden items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium hover:bg-white/15 sm:flex">
              <ShieldAlert className="h-3.5 w-3.5" /> Alerts
            </Link>
            <Button variant="ghost" size="sm" onClick={() => logout()} className="text-white/70 hover:bg-white/10 hover:text-white">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1400px] gap-4 px-4 py-4 sm:px-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className="space-y-4">
          <div className="rounded-2xl bg-white p-4 text-slate-900 shadow-xl sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Checkpoint</label>
                <Select value={checkpointId} onValueChange={setCheckpointId}>
                  <SelectTrigger className="mt-1 h-10">
                    <SelectValue placeholder="Select checkpoint" />
                  </SelectTrigger>
                  <SelectContent>
                    {checkpoints.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name} · {item.type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Operator</p>
                <p className="text-sm font-semibold">{user?.full_name || user?.email}</p>
                <p className="text-[11px] text-slate-500">{checkpoint ? checkpoint.location || checkpoint.name : 'No checkpoint'}</p>
              </div>
            </div>

            <div className="mt-4">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Scan the student card
              </label>
              <div className="relative mt-1">
                <ScanLine className="pointer-events-none absolute left-4 top-1/2 h-6 w-6 -translate-y-1/2 text-slate-400" />
                <input
                  ref={inputRef}
                  value={uid}
                  onChange={handleChange}
                  onKeyDown={handleKeyDown}
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  inputMode="text"
                  placeholder="Tap card or type UID, then press Enter"
                  className="h-16 w-full rounded-xl border-2 border-primary/20 bg-slate-50 pl-14 pr-4 font-mono text-lg font-semibold uppercase tracking-[0.15em] text-slate-900 outline-none transition-colors focus:border-primary focus:bg-white"
                />
                {busy && <Loader2 className="absolute right-4 top-1/2 h-6 w-6 -translate-y-1/2 animate-spin text-primary" />}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Radio className="h-3.5 w-3.5 text-emerald-500" />
                  Scanner input ready · terminator: {settings?.scanner_terminator || 'enter'}
                </span>
                <span>UIDs are normalised (uppercase, separators removed).</span>
              </div>
            </div>

            {error && (
              <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{error}</p>
            )}

            {!online && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
                This terminal is offline. SchoolGate cannot verify permissions or record movements — use the school's manual
                security procedure until the connection returns.
              </p>
            )}

            {checkpoints.length === 0 && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
                No active checkpoint is assigned to you. Ask an administrator to configure one.
              </p>
            )}
          </div>

          {committed && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-emerald-950">
              <p className="font-heading text-xl font-bold uppercase tracking-wide">
                {committed.kind === 'exit' ? 'Departure recorded' : 'Return recorded'}
              </p>
              <p className="mt-1 text-sm">
                {committed.student?.full_name || committed.student?.student_name}
                {committed.kind === 'exit'
                  ? ` is now recorded outside. Expected back ${fmtShort(committed.expected)}.`
                  : ` is now recorded inside${committed.overdue ? ` — returned ${committed.overdue_minutes} min late.` : '.'}`}
              </p>
              <Button onClick={nextStudent} className="mt-4 h-12 w-full bg-emerald-600 text-base font-semibold hover:bg-emerald-700 sm:w-auto sm:px-8">
                Next student
              </Button>
            </div>
          )}

          {!committed && (
            verification ? (
              <ScanResult verification={verification} busy={busy} onConfirm={commit} onDismiss={nextStudent} />
            ) : (
              <div className="rounded-2xl border border-dashed border-white/20 px-6 py-14 text-center">
                <ScanLine className="mx-auto h-10 w-10 text-white/30" />
                <p className="mt-3 font-heading text-lg font-semibold text-white/80">Waiting for a card</p>
                <p className="mt-1 text-sm text-white/45">
                  The result appears here automatically. Nothing is recorded until you confirm the physical movement.
                </p>
              </div>
            )
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl bg-white/5 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-white/50">Recent scans</p>
            <ul className="mt-3 space-y-2.5">
              {recent.length === 0 && <li className="text-sm text-white/40">No scans yet at this terminal.</li>}
              {recent.map((scan) => (
                <li key={scan.id} className="flex items-start gap-2 text-xs">
                  <span
                    className={
                      scan.verification_result === 'denied'
                        ? 'mt-1 h-2 w-2 shrink-0 rounded-full bg-rose-400'
                        : scan.verification_result === 'authorized'
                          ? 'mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-400'
                          : 'mt-1 h-2 w-2 shrink-0 rounded-full bg-sky-400'
                    }
                  />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white/85">
                      {scan.student_name || scan.uid || 'Unknown card'} · {scan.outcome}
                    </p>
                    <p className="truncate text-white/45">
                      {DENIAL_REASON_LABEL[scan.failure_reason] || scan.checkpoint_name || ''} · {fmtShort(scan.created_date)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {user && ['administrator', 'leader'].includes(user.staff_role || (user.role === 'admin' ? 'administrator' : '')) && (
            <Link
              to="/"
              className="flex items-center gap-2 rounded-2xl bg-white/5 px-4 py-3 text-sm text-white/70 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" /> Back to the staff dashboard
            </Link>
          )}

          <p className="px-1 text-[11px] leading-relaxed text-white/35">
            RFID UIDs identify a card; they do not prove it cannot be cloned. For higher assurance use cards with
            cryptographic authentication and matching readers.
          </p>
        </aside>
      </main>
    </div>
  );
}
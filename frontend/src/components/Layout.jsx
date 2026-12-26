import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { ROLE_LABEL, navForRole, roleOf } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import useSettings from '@/hooks/useSettings';
import useIdleLogout from '@/hooks/useIdleLogout';

function useClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function Brand() {
  return (
    <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
      <div className="grid h-9 w-9 place-items-center rounded-xl bg-white/10">
        <ShieldCheck className="h-5 w-5 text-white" />
      </div>
      <div className="min-w-0">
        <p className="font-heading text-[15px] font-semibold leading-none text-white">SchoolGate</p>
        <p className="mt-1 text-[11px] leading-none text-white/45">Access control</p>
      </div>
    </div>
  );
}

function NavList({ items, onNavigate }) {
  return (
    <nav className="scroll-thin flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
              isActive ? 'bg-white/12 text-white' : 'text-white/65 hover:bg-white/8 hover:text-white',
            )
          }
        >
          <item.icon className="h-[18px] w-[18px] shrink-0" />
          <span className="truncate">{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { data: settings } = useSettings();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const now = useClock();
  useIdleLogout(settings?.session_timeout_minutes);
  const role = roleOf(user);
  const items = navForRole(role);
  const current = items.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
  );
  const primaryItems = items.slice(0, 4);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-sidebar lg:flex">
        <Brand />
        <NavList items={items} />
        <div className="border-t border-white/10 p-3">
          <div className="rounded-xl bg-white/5 px-3 py-2.5">
            <p className="truncate text-sm font-medium text-white">{user?.full_name || 'Signed in'}</p>
            <p className="truncate text-xs text-white/45">{ROLE_LABEL[role]}</p>
          </div>
          <button
            onClick={() => logout()}
            className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/60 transition-colors hover:bg-white/8 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-border bg-white/85 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              onClick={() => setDrawerOpen(true)}
              className="grid h-10 w-10 place-items-center rounded-xl border border-border text-foreground lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="hidden text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground sm:block">
                SchoolGate
              </p>
              <h1 className="truncate font-heading text-[15px] font-semibold text-foreground sm:text-base">
                {current?.label || 'Dashboard'}
              </h1>
            </div>
            <div className="hidden items-center gap-2 rounded-lg border border-border bg-white px-3 py-1.5 sm:flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              <span className="text-xs font-medium tabular-nums text-slate-600">
                {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <div className="hidden text-right md:block">
              <p className="max-w-[170px] truncate text-sm font-medium text-foreground">{user?.full_name}</p>
              <p className="text-xs text-muted-foreground">{ROLE_LABEL[role]}</p>
            </div>
          </div>
        </header>

        <main className="px-4 pb-28 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pb-10">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-flow-col auto-cols-fr border-t border-border bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {primaryItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-1 px-1 py-2.5 text-[10px] font-medium transition-colors',
                isActive ? 'text-primary' : 'text-muted-foreground',
              )
            }
          >
            <item.icon className="h-5 w-5" />
            <span className="max-w-full truncate">{item.label}</span>
          </NavLink>
        ))}
        <button
          onClick={() => setDrawerOpen(true)}
          className="flex flex-col items-center gap-1 px-1 py-2.5 text-[10px] font-medium text-muted-foreground"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col bg-sidebar shadow-2xl">
            <div className="relative">
              <Brand />
              <button
                onClick={() => setDrawerOpen(false)}
                className="absolute right-3 top-4 grid h-9 w-9 place-items-center rounded-lg text-white/70 hover:bg-white/10"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavList items={items} onNavigate={() => setDrawerOpen(false)} />
            <div className="border-t border-white/10 p-3">
              <p className="truncate px-3 pb-2 text-xs text-white/45">
                {user?.full_name} · {ROLE_LABEL[role]}
              </p>
              <button
                onClick={() => logout()}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/70 hover:bg-white/8"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
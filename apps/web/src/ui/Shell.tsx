import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Lock, Menu, Settings } from 'lucide-react';
import { modules } from '../modules';
import { useSession } from '../core/session';

const pathFor = (id: string) => (id === 'overview' ? '/' : `/${id}`);

export function Shell() {
  const { lock } = useSession();
  // Re-render the current screen when another device's changes arrive, unless you're typing.
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const on = () => {
      if (!document.activeElement?.matches('input, textarea, select')) setRev((n) => n + 1);
    };
    window.addEventListener('lyfe:remote-change', on);
    return () => window.removeEventListener('lyfe:remote-change', on);
  }, []);
  const primary = modules.filter((m) => m.primary);

  return (
    <div className="flex min-h-full">
      {/* Desktop sidebar */}
      <aside className="pt-safe-4 sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-white/5 bg-bg px-4 pb-4 md:flex">
        <div className="mb-6 flex items-center gap-2 px-2 text-lg font-bold">
          <img src="/icon.svg" alt="" className="size-7" /> Lyfe
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {modules.map((m) => (
            <NavLink
              key={m.id}
              to={pathFor(m.id)}
              end
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${isActive ? 'bg-surface font-semibold text-ink' : 'text-ink-2 hover:bg-surface'}`
              }
            >
              <m.icon className="size-4" style={{ color: m.tint }} />
              {m.name}
            </NavLink>
          ))}
        </nav>
        <NavLink to="/settings" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink-2 hover:bg-surface">
          <Settings className="size-4" /> Settings
        </NavLink>
        <button onClick={lock} className="flex items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-ink-2 hover:bg-surface">
          <Lock className="size-4" /> Lock now
        </button>
      </aside>

      <main className="pt-safe-6 min-w-0 flex-1 px-4 pb-28 md:px-10 md:pb-10">
        <div className="mx-auto w-full max-w-3xl">
          <Outlet key={rev} />
        </div>
      </main>

      {/* Phone bottom bar */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 border-t border-white/5 bg-bg/85 backdrop-blur-xl md:hidden">
        <div className="grid grid-cols-5">
          {primary.slice(0, 4).map((m) => (
            <NavLink
              key={m.id}
              to={pathFor(m.id)}
              end
              className={({ isActive }) =>
                `relative flex h-14 flex-col items-center justify-center gap-1 text-[10px] font-semibold tracking-wide uppercase ${isActive ? 'text-ink' : 'text-ink-2'}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute top-0 h-0.5 w-8 rounded-full" style={{ background: m.tint }} />}
                  <m.icon className="size-[22px]" strokeWidth={isActive ? 2.4 : 1.8} style={{ color: isActive ? m.tint : undefined }} />
                  {m.shortName}
                </>
              )}
            </NavLink>
          ))}
          <NavLink
            to="/more"
            className={({ isActive }) =>
              `relative flex h-14 flex-col items-center justify-center gap-1 text-[10px] font-semibold tracking-wide uppercase ${isActive ? 'text-ink' : 'text-ink-2'}`
            }
          >
            <Menu className="size-[22px]" strokeWidth={1.8} /> More
          </NavLink>
        </div>
      </nav>
    </div>
  );
}

export { pathFor };

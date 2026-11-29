import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Lock, Menu, Settings, X } from 'lucide-react';
import { dailyPrompt, nutritionPrompt, trainingPrompt } from '../lib/coach';
import { AskClaude } from './AskClaude';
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
  const { pathname } = useLocation();
  const [coach, setCoach] = useState(false);
  useEffect(() => {
    const open = () => setCoach(true);
    window.addEventListener('lyfe:coach', open);
    return () => window.removeEventListener('lyfe:coach', open);
  }, []);
  const tabs = [
    ...primary.slice(0, 4).map((m) => ({ to: pathFor(m.id), icon: m.icon, label: m.shortName })),
    { to: '/more', icon: Menu, label: 'More' },
  ];
  const active = tabs.findIndex((t) => t.to === pathname);
  useEffect(() => {
    window.scrollTo(0, 0);
    setCoach(false);
  }, [pathname]);

  return (
    <div className="flex min-h-full">
      {/* Desktop sidebar */}
      <aside className="pt-safe-4 sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-white/5 bg-black/20 px-4 pb-4 md:flex">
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
              <m.icon className="size-4" />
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

      <main className="pt-safe-6 min-w-0 flex-1 touch-pan-y px-4 pb-32 md:px-10 md:pb-10">
        <div id="sheet-slot" className="mx-auto w-full max-w-3xl" />
        <div key={pathname} className="page enter mx-auto w-full max-w-3xl">
          <Outlet key={rev} />
        </div>
      </main>

      {/* Phone bottom bar: one floating bar; the highlight slides to the current tab. */}
      <div className="pb-safe pointer-events-none fixed inset-x-0 bottom-0 z-20 md:hidden">
        <nav className="pointer-events-auto relative mx-4 mb-2 grid h-[60px] grid-cols-5 rounded-[22px] border border-white/[0.08] bg-[#161b20]/85 p-1.5 shadow-[0_10px_30px_rgb(0_0_0/0.45)] backdrop-blur-xl">
          {active >= 0 && (
            <span
              aria-hidden
              className="absolute top-1.5 bottom-1.5 left-1.5 rounded-[16px] bg-white/[0.09] transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
              style={{ width: 'calc((100% - 12px) / 5)', transform: `translateX(${active * 100}%)` }}
            />
          )}
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${isActive ? 'text-ink' : 'text-ink-2'}`
              }
            >
              {({ isActive }) => (
                <>
                  <t.icon className="size-[21px]" strokeWidth={isActive ? 2.2 : 1.7} />
                  {t.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
      {coach && <CoachSheet onClose={() => setCoach(false)} />}
    </div>
  );
}

/** Bottom sheet with the free coaching shortcuts. Each opens a prefilled Claude chat after you check it. */
function CoachSheet({ onClose }: { onClose(): void }) {
  return (
    <div className="fixed inset-0 z-30" role="dialog" aria-label="Ask Claude">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/50" />
      <div className="sheet pb-safe-4 absolute inset-x-0 bottom-0 mx-auto max-h-[85vh] max-w-lg overflow-y-auto rounded-t-3xl border-t border-white/10 bg-[#1b2126] px-4 pt-3">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
        <header className="mb-3 flex items-center justify-between">
          <h2 className="display text-[22px] font-semibold">Ask Claude</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="-m-2 p-2 text-ink-2">
            <X className="size-5" />
          </button>
        </header>
        <div className="space-y-2 pb-4">
          <AskClaude label="Daily outlook" build={dailyPrompt} />
          <AskClaude label="Training coach" build={trainingPrompt} tint="var(--train)" />
          <AskClaude label="Nutrition coach" build={nutritionPrompt} tint="var(--food)" />
        </div>
      </div>
    </div>
  );
}

export { pathFor };

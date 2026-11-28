import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Apple, HeartPulse, Plus, Sparkles, Sun, UserRound, Waves, X } from 'lucide-react';
import type { LyfeModule } from '../../core/modules';
import { dailyPrompt } from '../../lib/coach';
import { AskClaude } from '../../ui/AskClaude';
import { BackupNudge } from '../../ui/BackupCard';
import { List } from '../../ui/List';
import { modules } from '../index';
import { StreakChip, TodayActivities, TodayDials, TodayTiles, useStreak } from './TodayDials';

const QUICK = [
  { to: '/nutrition', icon: Apple, colour: 'var(--food)', label: 'Log food' },
  { to: '/health', icon: HeartPulse, colour: 'var(--health)', label: 'Check in' },
  { to: '/training', icon: Waves, colour: 'var(--train)', label: 'Log a session' },
];

function MyDay() {
  const [open, setOpen] = useState(false);
  return (
    <section className="space-y-3">
      <header className="flex items-center justify-between">
        <h2 className="display text-[24px] font-semibold">My Day</h2>
        <button
          type="button"
          aria-label={open ? 'Close quick actions' : 'Quick actions'}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="press grid size-9 place-items-center rounded-[10px] bg-ink text-bg"
        >
          {open ? <X className="size-5" strokeWidth={2.5} /> : <Plus className="size-5" strokeWidth={2.5} />}
        </button>
      </header>
      {open && (
        <div className="enter grid grid-cols-3 gap-2">
          {QUICK.map((q) => (
            <Link key={q.to} to={q.to} className="panel press flex flex-col items-center gap-2 py-3 text-[13px] font-medium">
              <q.icon className="size-5" style={{ color: q.colour }} />
              {q.label}
            </Link>
          ))}
        </div>
      )}
      <AskClaude
        label="Daily outlook"
        build={dailyPrompt}
        trigger={(go) => (
          <button
            type="button"
            onClick={go}
            className="press relative flex w-full items-center gap-3 overflow-hidden rounded-2xl px-4 py-4 text-left"
            style={{ background: 'linear-gradient(100deg, #6b5a48 0%, #4a4a48 45%, #2f383f 100%)' }}
          >
            <span className="min-w-0 flex-1">
              <span className="display block text-[19px] font-semibold">Daily outlook</span>
              <span className="block text-[13px] text-white/70">Ask Claude how to play today</span>
            </span>
            <Sparkles className="size-6 shrink-0 text-white/80" />
          </button>
        )}
      />
      <TodayActivities />
    </section>
  );
}

function OverviewScreen() {
  const rows = modules.filter((m) => m.OverviewCard);
  const days = useStreak();
  const now = new Date();
  return (
    <>
      <header className="mb-6 grid grid-cols-[1fr_auto_1fr] items-center">
        <div className="flex items-center gap-2">
          <Link to="/settings" aria-label="Settings" className="press grid size-9 place-items-center rounded-full bg-white/10">
            <UserRound className="size-[18px]" />
          </Link>
          <StreakChip n={days} />
        </div>
        <div
          className="flex h-9 items-center rounded-full bg-white/8 px-4"
          title={now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
        >
          <span className="caps num text-ink">{now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
        </div>
        <span className="display justify-self-end text-[15px] font-bold tracking-[0.3em] text-ink/90">LYFE</span>
      </header>
      <div className="space-y-6">
        <TodayDials />
        <TodayTiles />
        <BackupNudge />
        <MyDay />
        <List title="Today">
          {rows.map((m) => {
            const C = m.OverviewCard!;
            return <C key={m.id} />;
          })}
        </List>
      </div>
    </>
  );
}

export const overview: LyfeModule = {
  id: 'overview',
  name: 'Today',
  shortName: 'Home',
  icon: Sun,
  tint: 'var(--ember)',
  phase: 1,
  primary: true,
  Screen: OverviewScreen,
};

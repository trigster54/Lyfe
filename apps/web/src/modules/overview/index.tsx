import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Apple, ChevronRight, HeartPulse, Plus, Sparkles, Sun, UserRound, Waves, X } from 'lucide-react';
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

function greeting(h = new Date().getHours()) {
  return h < 5 ? 'Still up?' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function MyDay() {
  const [open, setOpen] = useState(false);
  return (
    <section className="space-y-3">
      <header className="flex items-center justify-between">
        <h2 className="text-[20px] font-semibold">Your day</h2>
        <button
          type="button"
          aria-label={open ? 'Close quick actions' : 'Quick actions'}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="press flex h-8 items-center gap-1 rounded-full border border-white/15 px-3 text-[13px] font-semibold"
        >
          {open ? <X className="size-4" /> : <Plus className="size-4" />} Log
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
          <button type="button" onClick={go} className="panel press flex w-full items-center gap-3 p-4 text-left">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ember/15 text-ember">
              <Sparkles className="size-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">Plan today with Claude</span>
              <span className="block text-[13px] text-ink-2">Your recovery, sessions and food, ready to send</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-ink-2" />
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
      <header className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-ink-2">
            {now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h1 className="display text-[30px] leading-tight font-semibold">{greeting()}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2 pt-1">
          <StreakChip n={days} />
          <button
            type="button"
            aria-label="Ask Claude"
            onClick={() => window.dispatchEvent(new Event('lyfe:coach'))}
            className="press grid size-9 place-items-center rounded-full bg-white/[0.08] text-ember"
          >
            <Sparkles className="size-[18px]" />
          </button>
          <Link to="/settings" aria-label="Settings" className="press grid size-9 place-items-center rounded-full bg-white/[0.08]">
            <UserRound className="size-[18px]" />
          </Link>
        </div>
      </header>
      <div className="space-y-5">
        <TodayDials />
        <TodayTiles />
        <BackupNudge />
        <MyDay />
        <List title="Shortcuts">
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
  shortName: 'Today',
  icon: Sun,
  tint: 'var(--ember)',
  phase: 1,
  primary: true,
  Screen: OverviewScreen,
};

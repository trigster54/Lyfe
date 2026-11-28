import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Dumbbell, Flame, Moon, Waves } from 'lucide-react';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import { CHECKIN } from '../health/checkin';
import { recoveryBand } from '../health/whoop';
import { useWhoop } from '../health/WhoopPanel';
import { useNutrition } from '../nutrition';
import { addDays } from '../nutrition/pantry';
import { load, matchWorkout, sessionsOn } from '../training/club';
import { useClub } from '../training/Club';
import { Dial } from '../../ui/Dial';
import { balance } from '../nutrition/targets';

const BAND = { green: 'var(--health)', yellow: 'var(--food)', red: 'var(--danger)' } as const;

/** Monday-to-Sunday dates of the week containing `today`. */
export function weekOf(today: string): string[] {
  const dow = (new Date(`${today}T12:00:00`).getDay() + 6) % 7;
  const mon = addDays(today, -dow);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

/** Days in a row with a check-in, counting back from today (or yesterday if today isn't done yet). */
export function streak(dates: Set<string>, today: string): number {
  let d = dates.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (dates.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function useStreak() {
  const vault = useVault();
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    vault.list(CHECKIN).then((rows) => setN(streak(new Set(rows.map((r) => r.id)), todayId())));
  }, [vault]);
  return n;
}

function Big({ value, unit, size = 30 }: { value: ReactNode; unit?: string; size?: number }) {
  return (
    <span className="display num leading-none font-semibold" style={{ fontSize: size }}>
      {value}
      {unit && <span className="ml-0.5 text-[0.5em] font-semibold text-ink-2">{unit}</span>}
    </span>
  );
}

function Meter({
  label,
  value,
  pct,
  colour,
  note,
}: {
  label: string;
  value: ReactNode;
  pct: number | null;
  colour: string;
  note?: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] text-ink-2">{label}</span>
        <span className="display num text-[19px] font-semibold">{value}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out"
          style={{ width: `${Math.max(0, Math.min(1, pct ?? 0)) * 100}%`, background: colour }}
        />
      </div>
      {note && <div className="mt-1 text-[11px] text-ink-2">{note}</div>}
    </div>
  );
}

/** Today's readiness: recovery as Lyfe's arc dial, with sleep and strain as meters beside it. */
export function TodayDials() {
  const { state, cache } = useWhoop();
  const day = state === 'connected' ? cache?.days[0] : undefined;
  const rec = day?.recovery;
  const band = rec != null ? recoveryBand(rec) : undefined;
  const colour = band ? BAND[band] : 'var(--line)';
  useEffect(() => {
    if (band) document.documentElement.style.setProperty('--aura', BAND[band]);
    return () => {
      document.documentElement.style.removeProperty('--aura');
    };
  }, [band]);
  if (state !== 'connected' && state !== 'loading')
    return (
      <Link to="/health" className="panel press flex items-center gap-3 p-4">
        <Dial pct={null} colour="var(--line)" size={64} label="Recovery unknown" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">Connect WHOOP</span>
          <span className="block text-[13px] text-ink-2">See recovery, sleep and strain here every morning.</span>
        </span>
        <ChevronRight className="size-4 text-ink-2" />
      </Link>
    );
  return (
    <Link to="/health" className="panel press flex items-center gap-5 p-4" aria-label="Readiness">
      <div className="flex flex-col items-center">
        <Dial pct={rec != null ? rec / 100 : null} colour={colour} size={128} stroke={10} label={`Recovery ${rec ?? 'unknown'}%`}>
          {rec != null ? <Big value={rec} unit="%" size={40} /> : <Big value="–" size={40} />}
          <span className="-mb-3 mt-1 text-[12px] font-medium text-ink-2">Recovery</span>
        </Dial>
      </div>
      <div className="min-w-0 flex-1 space-y-3.5">
        <Meter
          label="Sleep"
          value={day?.sleepPerformance != null ? `${day.sleepPerformance}%` : '–'}
          pct={day?.sleepPerformance != null ? day.sleepPerformance / 100 : null}
          colour="var(--sleep)"
          note={day?.sleepHours != null ? `${hhmm(day.sleepHours)} asleep` : undefined}
        />
        <Meter
          label="Strain"
          value={day?.strain != null ? day.strain.toFixed(1) : '–'}
          pct={day?.strain != null ? day.strain / 21 : null}
          colour="var(--train)"
          note={day?.hrv != null ? `HRV ${day.hrv} ms · RHR ${day.restingHr ?? '–'}` : undefined}
        />
      </div>
    </Link>
  );
}

const hhmm = (h: number) => `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m`;

function Tile({ to, title, children, foot }: { to: string; title: string; children: ReactNode; foot: ReactNode }) {
  return (
    <Link to={to} className="panel press flex min-h-[116px] flex-col p-4">
      <span className="flex items-center justify-between text-[13px] font-medium text-ink-2">
        {title} <ChevronRight className="size-3.5" />
      </span>
      <span className="mt-auto pt-3">{children}</span>
      <span className="mt-1.5 block text-[12px] text-ink-2">{foot}</span>
    </Link>
  );
}

const BAL = { deficit: 'var(--health)', 'on-track': 'var(--food)', surplus: 'var(--danger)' } as const;

/** Fuel and training: the two tiles under readiness. */
export function TodayTiles() {
  const { date, targets, eaten } = useNutrition();
  const { club, logs } = useClub();
  const week = weekOf(date);
  const planned = club ? week.reduce((n, d) => n + sessionsOn(club, d).length, 0) : 0;
  const weekLogs = Object.entries(logs).filter(([k]) => week.includes(k.slice(0, 10)));
  const done = weekLogs.filter(([, l]) => l.status === 'done').length;
  const weekLoad = weekLogs.reduce((n, [, l]) => n + load(l), 0);
  const bal = targets ? balance(targets, eaten) : null;
  const left = targets ? Math.round(targets.kcal - eaten.kcal) : null;
  return (
    <div className="grid grid-cols-2 gap-3">
      <Tile
        to="/nutrition"
        title="Fuel"
        foot={
          bal ? (
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full" style={{ background: BAL[bal.state] }} />
              {bal.state === 'deficit' ? 'In a deficit' : bal.state === 'on-track' ? 'Over target, still a deficit' : 'Over your burn'}
            </span>
          ) : (
            'Set your targets'
          )
        }
      >
        <Big
          value={left != null ? Math.abs(left).toLocaleString('en-GB') : '–'}
          unit={left != null ? (left >= 0 ? ' kcal left' : ' kcal over') : undefined}
        />
      </Tile>
      <Tile to="/training" title="Training" foot={weekLoad ? `Load ${weekLoad} this week` : 'Sessions this week'}>
        <Big value={done} unit={` of ${planned}`} />
        <span className="mt-2 flex gap-1" aria-hidden>
          {Array.from({ length: Math.min(planned, 10) }, (_, i) => (
            <span
              key={i}
              className="h-1 flex-1 rounded-full"
              style={{ background: i < done ? 'var(--train)' : 'rgb(255 255 255 / 0.1)' }}
            />
          ))}
        </span>
      </Tile>
    </div>
  );
}

const hm = (ms: number) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function Activity({
  icon,
  colour,
  title,
  value,
  time,
  last,
}: {
  icon: ReactNode;
  colour: string;
  title: string;
  value: string;
  time?: string;
  last?: boolean;
}) {
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      {!last && <span className="absolute top-8 bottom-0 left-[15px] w-px bg-white/10" aria-hidden />}
      <span
        className="grid size-8 shrink-0 place-items-center rounded-full"
        style={{ background: `color-mix(in srgb, ${colour} 18%, transparent)`, color: colour }}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1 pt-0.5">
        <span className="block truncate text-[15px] font-medium">{title}</span>
        {time && <span className="num block text-[12px] text-ink-2">{time}</span>}
      </span>
      <span className="display num pt-1 text-[17px] font-semibold">{value}</span>
    </li>
  );
}

/** Last night's sleep, today's club sessions and any WHOOP workouts, as a timeline. */
export function TodayActivities() {
  const { state, cache } = useWhoop();
  const { club, logs } = useClub();
  const today = todayId();
  const day = state === 'connected' ? cache?.days[0] : undefined;
  const sessions = club ? sessionsOn(club, today) : [];
  const workouts = (cache?.workouts ?? []).filter((w) => new Date(w.start).toLocaleDateString('en-CA') === today);
  type Item = { at: string; icon: ReactNode; colour: string; title: string; value: string; time?: string };
  const items: Item[] = [];
  if (day?.sleepHours != null && day.date === today)
    items.push({
      at: '00:00',
      icon: <Moon className="size-4" />,
      colour: 'var(--sleep)',
      title: 'Sleep',
      value: hhmm(day.sleepHours),
      time: 'Last night',
    });
  const used = new Set(Object.values(logs).map((l) => l.whoop?.workoutId));
  for (const s of sessions) {
    const l = logs[`${today}:${s.id}`];
    const seen = l ? undefined : matchWorkout(s, today, workouts);
    if (seen) used.add(seen.id);
    const strain = l?.whoop?.strain ?? seen?.strain;
    items.push({
      at: s.start,
      icon: <Waves className="size-4" />,
      colour: l?.status === 'done' || seen ? 'var(--train)' : 'var(--ink-2)',
      title: s.name,
      value: strain != null ? strain.toFixed(1) : l?.status === 'done' ? 'Done' : l?.status === 'missed' ? 'Missed' : 'Planned',
      time: `${s.start}–${s.end}`,
    });
  }
  for (const w of workouts) {
    if (used.has(w.id)) continue;
    items.push({
      at: hm(w.start),
      icon: <Dumbbell className="size-4" />,
      colour: 'var(--train)',
      title: w.sport ?? 'Workout',
      value: w.strain.toFixed(1),
      time: `${hm(w.start)}–${hm(w.end)}`,
    });
  }
  items.sort((a, b) => a.at.localeCompare(b.at));
  return (
    <section className="panel p-4" aria-label="Today's activities">
      <h2 className="mb-3 text-[13px] font-medium text-ink-2">Timeline</h2>
      {items.length ? (
        <ul>
          {items.map((i, n) => (
            <Activity key={n} {...i} last={n === items.length - 1} />
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-ink-2">Nothing on today. A rest day counts too.</p>
      )}
    </section>
  );
}

export function StreakChip({ n }: { n: number | null }) {
  return (
    <Link
      to="/health"
      aria-label={`${n ?? 0} day check-in streak`}
      className="press flex h-9 items-center gap-1 rounded-full bg-white/[0.08] px-3 text-[14px] font-semibold"
    >
      <Flame className="size-4" style={{ color: n ? 'var(--ember)' : 'var(--ink-2)' }} />
      <span className="display num">{n ?? 0}</span>
    </Link>
  );
}

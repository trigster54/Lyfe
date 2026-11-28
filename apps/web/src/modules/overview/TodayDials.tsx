import { Fragment, useEffect, useState, type ReactNode } from 'react';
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
import { Ring } from '../../ui/Ring';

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

function Big({ value, unit }: { value: ReactNode; unit?: string }) {
  return (
    <span className="display num text-[30px] leading-none font-semibold">
      {value}
      {unit && <span className="ml-px text-[15px] font-semibold">{unit}</span>}
    </span>
  );
}

function RingStat({ to, title, children }: { to: string; title: string; children: ReactNode }) {
  return (
    <Link to={to} className="press flex flex-col items-center gap-2">
      {children}
      <span className="caps flex items-center gap-0.5 text-ink">
        {title} <ChevronRight className="size-3.5 text-ink-2" strokeWidth={2.5} />
      </span>
    </Link>
  );
}

/** Sleep, recovery and strain, the three rings at the top of Today. */
export function TodayDials() {
  const { state, cache } = useWhoop();
  const day = state === 'connected' ? cache?.days[0] : undefined;
  const sleep = day?.sleepPerformance;
  const rec = day?.recovery;
  const strain = day?.strain;
  const none = <Big value="–" />;
  return (
    <section className="grid grid-cols-3 pt-1" aria-label="Today at a glance">
      <RingStat to="/health" title="Sleep">
        <Ring pct={sleep != null ? sleep / 100 : null} colour="var(--sleep)" label={`Sleep ${sleep ?? 'unknown'}%`}>
          {sleep != null ? <Big value={sleep} unit="%" /> : none}
        </Ring>
      </RingStat>
      <RingStat to="/health" title="Recovery">
        <Ring
          pct={rec != null ? rec / 100 : null}
          colour={rec != null ? BAND[recoveryBand(rec)] : 'var(--line)'}
          label={`Recovery ${rec ?? 'unknown'}%`}
        >
          {rec != null ? <Big value={rec} unit="%" /> : none}
        </Ring>
      </RingStat>
      <RingStat to="/health" title="Strain">
        <Ring pct={strain != null ? strain / 21 : null} colour="var(--train)" label={`Strain ${strain ?? 'unknown'}`}>
          {strain != null ? <Big value={strain.toFixed(1)} /> : none}
        </Ring>
      </RingStat>
      {state !== 'connected' && state !== 'loading' && (
        <Link to="/health" className="col-span-3 mt-3 text-center text-[13px] text-ink-2 underline-offset-2 hover:underline">
          Connect WHOOP to fill these in
        </Link>
      )}
    </section>
  );
}

function Tile({ to, title, children, foot }: { to: string; title: string; children: ReactNode; foot: ReactNode }) {
  return (
    <Link to={to} className="panel press flex min-h-[112px] flex-col p-4">
      <span className="caps flex items-center justify-between text-ink">
        {title} <ChevronRight className="size-3.5 text-ink-2" strokeWidth={2.5} />
      </span>
      <span className="mt-auto pt-3">{children}</span>
      <span className="mt-1 block text-[12px] text-ink-2">{foot}</span>
    </Link>
  );
}

/** Fuel and training: the two tiles under the rings. */
export function TodayTiles() {
  const { date, targets, eaten } = useNutrition();
  const { club, logs } = useClub();
  const week = weekOf(date);
  const planned = club ? week.reduce((n, d) => n + sessionsOn(club, d).length, 0) : 0;
  const weekLogs = Object.entries(logs).filter(([k]) => week.includes(k.slice(0, 10)));
  const done = weekLogs.filter(([, l]) => l.status === 'done').length;
  const weekLoad = weekLogs.reduce((n, [, l]) => n + load(l), 0);
  const left = targets ? Math.round(targets.kcal - eaten.kcal) : null;
  const pct = targets ? Math.min(1, eaten.kcal / targets.kcal) : 0;
  return (
    <div className="grid grid-cols-2 gap-3">
      <Tile
        to="/nutrition"
        title="Fuel"
        foot={targets ? `${Math.round(eaten.protein)} / ${targets.protein} g protein` : 'Set your targets'}
      >
        <Big value={targets ? Math.round(eaten.kcal) : '–'} unit={targets ? ' kcal' : undefined} />
        <span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/10">
          <span
            className="block h-full rounded-full transition-[width] duration-700"
            style={{ width: `${pct * 100}%`, background: left != null && left < -100 ? 'var(--danger)' : 'var(--food)' }}
          />
        </span>
      </Tile>
      <Tile to="/training" title="Training" foot={weekLoad ? `Load ${weekLoad} this week` : 'Sessions this week'}>
        <Big value={done} unit={` / ${planned}`} />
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

function Activity({ icon, colour, title, value, time }: { icon: ReactNode; colour: string; title: string; value: string; time?: string }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="flex h-11 w-[84px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-bg" style={{ background: colour }}>
        {icon}
        <span className="display num text-[17px] font-bold">{value}</span>
      </span>
      <span className="caps min-w-0 flex-1 truncate text-ink">{title}</span>
      {time && <span className="num shrink-0 text-[13px] text-ink-2">{time}</span>}
    </li>
  );
}

/** Last night's sleep, today's club sessions and any WHOOP workouts, in time order. */
export function TodayActivities() {
  const { state, cache } = useWhoop();
  const { club, logs } = useClub();
  const today = todayId();
  const day = state === 'connected' ? cache?.days[0] : undefined;
  const sessions = club ? sessionsOn(club, today) : [];
  const workouts = (cache?.workouts ?? []).filter((w) => new Date(w.start).toLocaleDateString('en-CA') === today);
  const items: { at: string; node: ReactNode }[] = [];
  if (day?.sleepHours != null && day.date === today)
    items.push({
      at: '00:00',
      node: (
        <Activity
          icon={<Moon className="size-4" />}
          colour="var(--sleep)"
          title="Sleep"
          value={`${Math.floor(day.sleepHours)}:${String(Math.round((day.sleepHours % 1) * 60)).padStart(2, '0')}`}
        />
      ),
    });
  const used = new Set(Object.values(logs).map((l) => l.whoop?.workoutId));
  for (const s of sessions) {
    const l = logs[`${today}:${s.id}`];
    const seen = l ? undefined : matchWorkout(s, today, workouts);
    if (seen) used.add(seen.id);
    const strain = l?.whoop?.strain ?? seen?.strain;
    items.push({
      at: s.start,
      node: (
        <Activity
          icon={<Waves className="size-4" />}
          colour={l?.status === 'done' || seen ? 'var(--train)' : 'rgb(255 255 255 / 0.16)'}
          title={s.name}
          value={strain != null ? strain.toFixed(1) : l?.status === 'done' ? 'Done' : 'Plan'}
          time={`${s.start}–${s.end}`}
        />
      ),
    });
  }
  for (const w of workouts) {
    if (used.has(w.id)) continue;
    items.push({
      at: hm(w.start),
      node: (
        <Activity
          icon={<Dumbbell className="size-4" />}
          colour="var(--train)"
          title={w.sport ?? 'Workout'}
          value={w.strain.toFixed(1)}
          time={`${hm(w.start)}–${hm(w.end)}`}
        />
      ),
    });
  }
  items.sort((a, b) => a.at.localeCompare(b.at));
  return (
    <section className="panel p-4" aria-label="Today's activities">
      <h2 className="caps mb-1 text-ink">Today's activities</h2>
      {items.length ? (
        <ul className="divide-y divide-white/5">
          {items.map((i, n) => (
            <Fragment key={n}>{i.node}</Fragment>
          ))}
        </ul>
      ) : (
        <p className="py-2 text-[13px] text-ink-2">Nothing on today. A rest day counts too.</p>
      )}
    </section>
  );
}

export function StreakChip({ n }: { n: number | null }) {
  return (
    <Link
      to="/health"
      aria-label={`${n ?? 0} day check-in streak`}
      className="press flex h-9 items-center gap-1 rounded-full bg-white/8 px-3 text-[14px] font-semibold"
    >
      <Flame className="size-4" style={{ color: n ? 'var(--ember)' : 'var(--ink-2)' }} />
      <span className="display num">{n ?? 0}</span>
    </Link>
  );
}

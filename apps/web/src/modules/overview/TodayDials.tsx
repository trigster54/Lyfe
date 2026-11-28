import { Link } from 'react-router-dom';
import { recoveryBand } from '../health/whoop';
import { useWhoop } from '../health/WhoopPanel';
import { useNutrition } from '../nutrition';
import { addDays } from '../nutrition/pantry';
import { sessionsOn } from '../training/club';
import { useClub } from '../training/Club';
import { Dial } from '../../ui/Dial';

const BAND = { green: 'var(--health)', yellow: 'var(--food)', red: 'var(--danger)' } as const;

/** Monday-to-Sunday dates of the week containing `today`. */
function weekOf(today: string): string[] {
  const dow = (new Date(`${today}T12:00:00`).getDay() + 6) % 7;
  const mon = addDays(today, -dow);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

function Stat({ to, title, sub, children }: { to: string; title: string; sub: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="flex flex-col items-center gap-1.5 rounded-3xl py-1 active:opacity-70">
      {children}
      <span className="label !text-ink">{title}</span>
      <span className="-mt-1 text-[11px] text-ink-2">{sub}</span>
    </Link>
  );
}

/** The three numbers that matter today, side by side at the top of the overview. */
export function TodayDials() {
  const { state, cache } = useWhoop();
  const { date, targets, eaten } = useNutrition();
  const { club, logs } = useClub();
  const day = cache?.days[0];
  const rec = state === 'connected' ? day?.recovery : undefined;

  const week = weekOf(date);
  const planned = club ? week.reduce((n, d) => n + sessionsOn(club, d).length, 0) : 0;
  const done = Object.entries(logs).filter(([k, l]) => week.includes(k.slice(0, 10)) && l.status === 'done').length;
  const fuel = targets ? eaten.kcal / targets.kcal : null;

  return (
    <section className="rounded-3xl bg-surface px-2 pt-5 pb-4 ring-1 ring-white/[0.04] md:col-span-2" aria-label="Today at a glance">
      <div className="grid grid-cols-3">
        <Stat
          to="/health"
          title="Recovery"
          sub={rec != null ? `${day?.sleepHours ?? '–'} h sleep` : state === 'connected' ? 'Waiting for WHOOP' : 'Connect WHOOP'}
        >
          <Dial
            pct={rec != null ? rec / 100 : null}
            colour={rec != null ? BAND[recoveryBand(rec)] : 'var(--line)'}
            size={92}
            label={`Recovery ${rec ?? 'unknown'}%`}
          >
            <span className="num text-[22px] font-extrabold">{rec != null ? `${rec}%` : '–'}</span>
          </Dial>
        </Stat>
        <Stat to="/nutrition" title="Fuel" sub={targets ? `of ${targets.kcal} kcal` : 'Set targets'}>
          <Dial
            pct={fuel}
            colour={fuel != null && fuel > 1.05 ? 'var(--danger)' : 'var(--food)'}
            size={92}
            label={`${Math.round(eaten.kcal)} kcal eaten`}
          >
            <span className="num text-[22px] font-extrabold">{targets ? Math.round(eaten.kcal) : '–'}</span>
          </Dial>
        </Stat>
        <Stat to="/training" title="Training" sub="sessions this week">
          <Dial pct={planned ? done / planned : null} colour="var(--train)" size={92} label={`${done} of ${planned} sessions this week`}>
            <span className="num text-[22px] font-extrabold">
              {done}
              <span className="text-sm text-ink-2">/{planned}</span>
            </span>
          </Dial>
        </Stat>
      </div>
    </section>
  );
}

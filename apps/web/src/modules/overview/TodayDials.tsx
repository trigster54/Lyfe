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
    <Link to={to} className="press flex flex-col items-center rounded-2xl py-1">
      {children}
      <span className="-mt-2 text-[13px] font-semibold">{title}</span>
      <span className="text-[12px] text-ink-2">{sub}</span>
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
    <section className="rounded-2xl bg-surface px-1 pt-4 pb-4" aria-label="Today at a glance">
      <div className="grid grid-cols-3">
        <Stat
          to="/health"
          title="Recovery"
          sub={rec != null ? `${day?.sleepHours ?? '–'} h sleep` : state === 'connected' ? 'Not scored yet' : 'Connect WHOOP'}
        >
          <Dial
            pct={rec != null ? rec / 100 : null}
            colour={rec != null ? BAND[recoveryBand(rec)] : 'var(--line)'}
            size={96}
            label={`Recovery ${rec ?? 'unknown'}%`}
          >
            <span className="num text-[24px] font-bold">{rec != null ? `${rec}%` : '–'}</span>
          </Dial>
        </Stat>
        <Stat to="/nutrition" title="Fuel" sub={targets ? `of ${targets.kcal} kcal` : 'Set targets'}>
          <Dial
            pct={fuel}
            colour={fuel != null && fuel > 1.05 ? 'var(--danger)' : 'var(--food)'}
            size={96}
            label={`${Math.round(eaten.kcal)} kcal eaten`}
          >
            <span className="num text-[24px] font-bold">{targets ? Math.round(eaten.kcal) : '–'}</span>
          </Dial>
        </Stat>
        <Stat to="/training" title="Sessions" sub="this week">
          <Dial pct={planned ? done / planned : null} colour="var(--train)" size={96} label={`${done} of ${planned} sessions this week`}>
            <span className="num text-[24px] font-bold">
              {done}
              <span className="text-sm text-ink-2">/{planned}</span>
            </span>
          </Dial>
        </Stat>
      </div>
    </section>
  );
}

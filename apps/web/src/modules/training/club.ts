// Club training (pool, SERCs and other fixed weekly sessions) and training load.

import { addDays } from '../nutrition/pantry';
import { weekdayOf, type Band } from './program';

export type Kind = 'pool' | 'dry' | 'gym' | 'other';
export const KINDS: { id: Kind; label: string }[] = [
  { id: 'pool', label: 'Pool' },
  { id: 'dry', label: 'Dry / land' },
  { id: 'gym', label: 'Gym' },
  { id: 'other', label: 'Other' },
];

export interface ClubSession {
  id: string;
  name: string;
  kind: Kind;
  weekday: number; // 0 = Monday
  start: string; // HH:MM, 24h
  end: string;
}

export type LogStatus = 'done' | 'missed' | 'cancelled';

/** What WHOOP recorded for a session. */
export interface WhoopEffort {
  workoutId: string;
  strain: number;
  minutes: number;
  avgHr?: number;
}

export interface ClubLog {
  status: LogStatus;
  /** Your own effort rating, 1–10. When set it overrides WHOOP. */
  rpe?: number;
  whoop?: WhoopEffort;
  minutes?: number;
  note?: string;
}

const s = (id: string, weekday: number, start: string, end: string, name: string, kind: Kind): ClubSession => ({
  id,
  name,
  kind,
  weekday,
  start,
  end,
});

/** Sam's AU Lifesaving week, as given on 28 Nov 2026 (evenings, except Saturday morning). */
export const DEFAULT_CLUB: ClubSession[] = [
  s('mon-dry', 0, '18:30', '20:30', 'Dry SERCs', 'dry'),
  s('mon-wet', 0, '20:30', '21:30', 'Wet SERCs', 'pool'),
  s('tue-aero', 1, '18:00', '19:00', 'Performance aero', 'pool'),
  s('wed-skills', 2, '18:30', '20:00', 'Skills', 'pool'),
  s('thu-speed', 3, '19:00', '20:00', 'Performance speed', 'pool'),
  s('fri-dry', 4, '18:00', '20:00', 'Dry SERCs', 'dry'),
  s('sat-hypoxic', 5, '05:15', '06:30', 'Hypoxic or varied', 'pool'),
  s('sun-speeds', 6, '14:30', '16:00', 'Speeds', 'pool'),
];

export const minutesBetween = (start: string, end: string) => {
  const [h1, m1] = start.split(':').map(Number);
  const [h2, m2] = end.split(':').map(Number);
  return Math.max(0, h2! * 60 + m2! - (h1! * 60 + m1!));
};

export const sessionsOn = (club: ClubSession[], date: string) =>
  club.filter((c) => c.weekday === weekdayOf(date)).sort((a, b) => a.start.localeCompare(b.start));

export const logKey = (date: string, id: string) => `${date}:${id}`;

/**
 * WHOOP strain (0–21, logarithmic) as a 1–10 effort. Roughly: light under 10 is 1–4,
 * moderate 10–13 is 5–6, strenuous 14–17 is 7–8, all out 18+ is 9–10.
 */
export const strainToEffort = (strain: number) => Math.min(10, Math.max(1, Math.round(strain / 2.1)));

/** The effort a session counts as: your own rating if you gave one, otherwise WHOOP's. */
export function effort(l: ClubLog): { value: number; source: 'you' | 'whoop' } | null {
  if (l.rpe) return { value: l.rpe, source: 'you' };
  if (l.whoop) return { value: strainToEffort(l.whoop.strain), source: 'whoop' };
  return null;
}

/** Session load (effort × minutes, Foster's sRPE method). WHOOP's measured minutes win unless you rated it yourself. */
export function load(l: ClubLog): number {
  if (l.status !== 'done') return 0;
  const e = effort(l);
  const minutes = e?.source === 'whoop' ? l.whoop!.minutes : l.minutes;
  return e && minutes ? e.value * minutes : 0;
}

/** The WHOOP workout that best overlaps a scheduled session (45 minutes either side allowed). */
export function matchWorkout<W extends { start: number; end: number }>(session: ClubSession, date: string, workouts: W[]): W | undefined {
  const at = (t: string) => new Date(`${date}T${t}:00`).getTime();
  const from = at(session.start) - 45 * 60_000;
  const to = at(session.end) + 45 * 60_000;
  let best: W | undefined;
  let bestOverlap = 10 * 60_000; // at least 10 minutes inside the window
  for (const w of workouts) {
    const overlap = Math.min(w.end, to) - Math.max(w.start, from);
    if (overlap >= bestOverlap) {
      best = w;
      bestOverlap = overlap;
    }
  }
  return best;
}

export function whoopEffort(w: { id: string; start: number; end: number; strain: number; avgHr?: number }): WhoopEffort {
  return { workoutId: w.id, strain: w.strain, minutes: Math.round((w.end - w.start) / 60_000), avgHr: w.avgHr };
}

/** Total load for the `days` days ending on `today` (inclusive). Gym sessions can be added as extra loads. */
export function loadOver(logs: Record<string, ClubLog>, today: string, days: number, extra: Record<string, number> = {}): number {
  const from = addDays(today, -(days - 1));
  let total = 0;
  for (const [k, l] of Object.entries(logs)) {
    const d = k.slice(0, 10);
    if (d >= from && d <= today) total += load(l);
  }
  for (const [d, v] of Object.entries(extra)) if (d >= from && d <= today) total += v;
  return total;
}

/**
 * Acute:chronic workload ratio: last 7 days against the weekly average of the last 28.
 * Needs at least 3 weeks of history to mean much, so returns null until then.
 */
export function acwr(
  logs: Record<string, ClubLog>,
  today: string,
  firstLog: string | undefined,
  extra: Record<string, number> = {},
): number | null {
  if (!firstLog || firstLog > addDays(today, -20)) return null;
  const chronic = loadOver(logs, today, 28, extra) / 4;
  if (!chronic) return null;
  return Math.round((loadOver(logs, today, 7, extra) / chronic) * 100) / 100;
}

export function loadAdvice(ratio: number | null): string | null {
  if (ratio == null) return null;
  if (ratio > 1.5)
    return 'This week is well above your usual load. That is when injuries and illness creep in, so keep an easy session easy.';
  if (ratio > 1.3) return 'Load is climbing faster than usual. Fine for a week, but watch sleep and recovery.';
  if (ratio < 0.8) return 'A lighter week than usual. Good for recovery, or room to build back up.';
  return 'Load is in a steady range compared with your last month.';
}

/** Recovery advice for a club session, with a breath-hold safety note for hypoxic work. */
export function clubAdvice(session: ClubSession, b?: Band): string | null {
  const hypoxic = /hypoxic|breath/i.test(session.name);
  if (b === 'red') {
    return hypoxic
      ? 'Recovery is red: skip breath-hold sets today and tell your coach. Hypoxic work on a low day is not worth the risk.'
      : session.kind === 'pool'
        ? 'Recovery is red: go steady, keep the speed work controlled, and tell your coach if you need to drop sets.'
        : 'Recovery is red: take part, but keep the intensity down.';
  }
  if (hypoxic) return 'Never do breath-hold work alone, and stop at the first sign of light-headedness.';
  if (b === 'green' && /speed|performance/i.test(session.name)) return 'Recovery is green: a good day to go for it.';
  return null;
}

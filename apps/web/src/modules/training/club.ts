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

export interface ClubLog {
  status: LogStatus;
  /** Session RPE, 1–10. */
  rpe?: number;
  minutes?: number;
  note?: string;
}

const s = (id: string, weekday: number, start: string, end: string, name: string, kind: Kind): ClubSession => ({ id, name, kind, weekday, start, end });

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

/** Session load (RPE × minutes, Foster's sRPE method). */
export const load = (l: ClubLog) => (l.status === 'done' && l.rpe && l.minutes ? l.rpe * l.minutes : 0);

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
export function acwr(logs: Record<string, ClubLog>, today: string, firstLog: string | undefined, extra: Record<string, number> = {}): number | null {
  if (!firstLog || firstLog > addDays(today, -20)) return null;
  const chronic = loadOver(logs, today, 28, extra) / 4;
  if (!chronic) return null;
  return Math.round((loadOver(logs, today, 7, extra) / chronic) * 100) / 100;
}

export function loadAdvice(ratio: number | null): string | null {
  if (ratio == null) return null;
  if (ratio > 1.5) return 'This week is well above your usual load. That is when injuries and illness creep in, so keep an easy session easy.';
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

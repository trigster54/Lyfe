// Training programmes, progression and recovery-based coaching. Pure logic, no storage.

export interface ExerciseSpec {
  name: string;
  sets: number;
  repMin: number;
  repMax: number;
  /** Weight step in kg when progressing; 0 for bodyweight. */
  step: number;
}

export interface DayTemplate {
  id: string;
  name: string;
  exercises: ExerciseSpec[];
}

export interface Template {
  id: string;
  name: string;
  summary: string;
  daysPerWeek: number;
  days: DayTemplate[];
}

const ex = (name: string, sets: number, repMin: number, repMax: number, step: number): ExerciseSpec => ({ name, sets, repMin, repMax, step });

export const TEMPLATES: Template[] = [
  {
    id: 'fullbody',
    name: 'Full body, 3 days',
    summary: 'Two alternating whole-body sessions. A strong start for building muscle while losing fat.',
    daysPerWeek: 3,
    days: [
      {
        id: 'A',
        name: 'Full body A',
        exercises: [ex('Back squat', 3, 6, 8, 2.5), ex('Bench press', 3, 6, 8, 2.5), ex('Barbell row', 3, 8, 10, 2.5), ex('Romanian deadlift', 2, 8, 10, 2.5), ex('Plank (seconds)', 3, 30, 60, 0)],
      },
      {
        id: 'B',
        name: 'Full body B',
        exercises: [ex('Deadlift', 3, 5, 6, 5), ex('Overhead press', 3, 6, 8, 2.5), ex('Lat pulldown', 3, 8, 12, 2.5), ex('Walking lunge', 2, 10, 12, 2), ex('Cable crunch', 3, 10, 15, 2.5)],
      },
    ],
  },
  {
    id: 'upperlower',
    name: 'Upper / lower, 4 days',
    summary: 'More volume per muscle. Good once you can train four times a week.',
    daysPerWeek: 4,
    days: [
      { id: 'U1', name: 'Upper 1', exercises: [ex('Bench press', 4, 6, 8, 2.5), ex('Barbell row', 4, 6, 8, 2.5), ex('Overhead press', 3, 8, 10, 2.5), ex('Lat pulldown', 3, 10, 12, 2.5), ex('Bicep curl', 2, 10, 12, 1)] },
      { id: 'L1', name: 'Lower 1', exercises: [ex('Back squat', 4, 6, 8, 2.5), ex('Romanian deadlift', 3, 8, 10, 2.5), ex('Leg curl', 3, 10, 12, 2.5), ex('Calf raise', 3, 10, 15, 2.5)] },
      { id: 'U2', name: 'Upper 2', exercises: [ex('Incline dumbbell press', 4, 8, 10, 2), ex('Pull-up', 4, 5, 10, 0), ex('Seated cable row', 3, 10, 12, 2.5), ex('Lateral raise', 3, 12, 15, 1), ex('Tricep pushdown', 2, 10, 12, 2.5)] },
      { id: 'L2', name: 'Lower 2', exercises: [ex('Deadlift', 3, 5, 6, 5), ex('Leg press', 3, 10, 12, 5), ex('Walking lunge', 3, 10, 12, 2), ex('Plank (seconds)', 3, 30, 60, 0)] },
    ],
  },
  {
    id: 'ppl',
    name: 'Push / pull / legs, 3 or 6 days',
    summary: 'Classic split. Run it three days a week, or twice through for six.',
    daysPerWeek: 3,
    days: [
      { id: 'P', name: 'Push', exercises: [ex('Bench press', 4, 6, 8, 2.5), ex('Overhead press', 3, 8, 10, 2.5), ex('Incline dumbbell press', 3, 10, 12, 2), ex('Lateral raise', 3, 12, 15, 1), ex('Tricep pushdown', 3, 10, 12, 2.5)] },
      { id: 'Pu', name: 'Pull', exercises: [ex('Deadlift', 3, 5, 6, 5), ex('Pull-up', 4, 5, 10, 0), ex('Barbell row', 3, 8, 10, 2.5), ex('Face pull', 3, 12, 15, 2.5), ex('Bicep curl', 3, 10, 12, 1)] },
      { id: 'Le', name: 'Legs', exercises: [ex('Back squat', 4, 6, 8, 2.5), ex('Romanian deadlift', 3, 8, 10, 2.5), ex('Leg press', 3, 10, 12, 5), ex('Leg curl', 3, 10, 12, 2.5), ex('Calf raise', 3, 10, 15, 2.5)] },
    ],
  },
];

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export interface Programme {
  templateId: string;
  /** Training weekdays, 0 = Monday. */
  weekdays: number[];
  startedAt: string;
}

export interface SetLog {
  weight: number;
  reps: number;
  done: boolean;
}

export interface ExerciseLog {
  name: string;
  repMin: number;
  repMax: number;
  sets: SetLog[];
}

export interface Session {
  id: string;
  date: string;
  dayId: string;
  dayName: string;
  exercises: ExerciseLog[];
  finishedAt?: number;
  recovery?: number;
}

export const weekdayOf = (date: string) => (new Date(`${date}T12:00:00`).getDay() + 6) % 7;

/** Which template day is next: rotate through the days after the last finished session. */
export function nextDay(t: Template, history: Session[]): DayTemplate {
  const last = history.find((s) => s.finishedAt && t.days.some((d) => d.id === s.dayId));
  if (!last) return t.days[0]!;
  const i = t.days.findIndex((d) => d.id === last.dayId);
  return t.days[(i + 1) % t.days.length]!;
}

export const isTrainingDay = (p: Programme, date: string) => p.weekdays.includes(weekdayOf(date));

export type Band = 'green' | 'yellow' | 'red';
export const band = (recovery?: number): Band | undefined =>
  recovery == null ? undefined : recovery >= 67 ? 'green' : recovery >= 34 ? 'yellow' : 'red';

export const COACH: Record<Band, { title: string; text: string }> = {
  green: { title: 'Green light', text: 'Recovery is high. Go for the progression, and push the last set close to failure.' },
  yellow: { title: 'Train as planned', text: 'Recovery is moderate. Hit the planned weights but leave a rep or two in reserve.' },
  red: { title: 'Take it easier', text: 'Recovery is low. Weights are dropped by about 10% and one set comes off each lift. A walk or mobility work is a fine swap too.' },
};

const roundTo = (n: number, step: number) => (step > 0 ? Math.round(n / step) * step : Math.round(n));

/**
 * Double progression. Each set aims for the top of the rep range; once every set of the
 * last session hit it, add one weight step and drop back to the bottom of the range. Two
 * sessions in a row below the bottom of the range bring a 10% deload.
 */
export function suggest(spec: ExerciseSpec, history: ExerciseLog[], recovery?: number): { sets: SetLog[]; note: string } {
  const [last, prev] = history;
  let weight = 0;
  let reps = spec.repMin;
  let note = history.length ? '' : spec.step > 0 ? 'First time: pick a weight you could lift for a few more reps.' : 'First time: stop a little short of your limit.';

  if (last) {
    const done = last.sets.filter((s) => s.done);
    const top = Math.max(0, ...done.map((s) => s.weight));
    const atTop = done.filter((s) => s.weight === top);
    weight = top;
    const allHitTop = done.length >= spec.sets && atTop.every((s) => s.reps >= spec.repMax);
    const missed = (l?: ExerciseLog) => !!l && l.sets.some((s) => s.done && s.reps < spec.repMin);
    if (spec.step > 0 && allHitTop) {
      weight = top + spec.step;
      reps = spec.repMin;
      note = `+${spec.step} kg: you hit ${spec.repMax} on every set last time.`;
    } else if (spec.step > 0 && missed(last) && missed(prev)) {
      weight = roundTo(top * 0.9, spec.step);
      reps = spec.repMax;
      note = 'Deload: below the rep range twice running, so lighter and build back up.';
    } else {
      const best = Math.min(...atTop.map((s) => s.reps));
      reps = Math.min(spec.repMax, Math.max(spec.repMin, best + 1));
      note = spec.step === 0 && allHitTop ? 'Top of the range: add a slower tempo or a weight.' : `Aim for ${reps} reps.`;
    }
  }

  let sets = spec.sets;
  if (band(recovery) === 'red') {
    weight = roundTo(weight * 0.9, spec.step || 1);
    sets = Math.max(1, sets - 1);
    note = 'Low recovery: lighter and one set fewer today.';
  }
  return { sets: Array.from({ length: sets }, () => ({ weight, reps, done: false })), note };
}

/** Estimated one-rep max (Epley). */
export const e1rm = (weight: number, reps: number) => (reps <= 1 ? weight : Math.round(weight * (1 + reps / 30) * 10) / 10);

/** Best estimated 1RM per exercise across sessions. */
export function personalBests(sessions: Session[]): { name: string; e1rm: number; weight: number; reps: number; date: string }[] {
  const best = new Map<string, { name: string; e1rm: number; weight: number; reps: number; date: string }>();
  for (const s of sessions)
    for (const e of s.exercises)
      for (const set of e.sets) {
        if (!set.done || set.weight <= 0) continue;
        const v = e1rm(set.weight, set.reps);
        if (!best.has(e.name) || v > best.get(e.name)!.e1rm) best.set(e.name, { name: e.name, e1rm: v, weight: set.weight, reps: set.reps, date: s.date });
      }
  return [...best.values()].sort((a, b) => b.e1rm - a.e1rm);
}

export const volume = (s: Session) => s.exercises.reduce((t, e) => t + e.sets.filter((x) => x.done).reduce((a, x) => a + x.weight * x.reps, 0), 0);

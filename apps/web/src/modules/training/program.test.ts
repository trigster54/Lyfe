import { describe, expect, it } from 'vitest';
import { TEMPLATES, e1rm, nextDay, personalBests, suggest, weekdayOf, type ExerciseLog, type Session } from './program';

const bench = { name: 'Bench press', sets: 3, repMin: 6, repMax: 8, step: 2.5 };
const log = (weight: number, reps: number[]): ExerciseLog => ({ name: 'Bench press', repMin: 6, repMax: 8, sets: reps.map((r) => ({ weight, reps: r, done: true })) });

describe('progression', () => {
  it('starts empty with a hint', () => {
    const s = suggest(bench, []);
    expect(s.sets).toHaveLength(3);
    expect(s.sets[0]).toMatchObject({ weight: 0, reps: 6 });
  });

  it('adds a step when every set hit the top of the range', () => {
    const s = suggest(bench, [log(60, [8, 8, 8])]);
    expect(s.sets[0]).toMatchObject({ weight: 62.5, reps: 6 });
  });

  it('adds a rep otherwise', () => {
    expect(suggest(bench, [log(60, [8, 7, 6])]).sets[0]).toMatchObject({ weight: 60, reps: 7 });
  });

  it('deloads after two sessions below the range', () => {
    expect(suggest(bench, [log(60, [6, 5, 5]), log(60, [6, 5, 4])]).sets[0]).toMatchObject({ weight: 55, reps: 8 });
  });

  it('eases off on red recovery', () => {
    const s = suggest(bench, [log(60, [8, 7, 6])], 25);
    expect(s.sets).toHaveLength(2);
    expect(s.sets[0]!.weight).toBe(55);
  });
});

describe('schedule and records', () => {
  it('rotates template days and maps weekdays from Monday', () => {
    const t = TEMPLATES[0]!;
    expect(nextDay(t, []).id).toBe('A');
    const done = { id: '1', date: '2026-11-27', dayId: 'A', dayName: 'Full body A', exercises: [], finishedAt: 1 } as Session;
    expect(nextDay(t, [done]).id).toBe('B');
    expect(weekdayOf('2026-11-30')).toBe(0); // Monday
    expect(weekdayOf('2026-11-29')).toBe(6); // Sunday
  });

  it('finds personal bests by estimated 1RM', () => {
    expect(e1rm(100, 5)).toBe(116.7);
    const s = (date: string, w: number, r: number): Session => ({ id: date, date, dayId: 'A', dayName: 'A', exercises: [{ name: 'Squat', repMin: 5, repMax: 8, sets: [{ weight: w, reps: r, done: true }] }] });
    expect(personalBests([s('a', 100, 5), s('b', 105, 3)])[0]).toMatchObject({ weight: 100, reps: 5 });
  });
});

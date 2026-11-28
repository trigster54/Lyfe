import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CLUB,
  acwr,
  clubAdvice,
  effort,
  load,
  loadAdvice,
  loadOver,
  logKey,
  matchWorkout,
  minutesBetween,
  sessionsOn,
  strainToEffort,
  whoopEffort,
  type ClubLog,
} from './club';

describe('club schedule', () => {
  it('has Sam’s week, Monday with two sessions in order', () => {
    expect(sessionsOn(DEFAULT_CLUB, '2026-11-30').map((s) => s.name)).toEqual(['Dry SERCs', 'Wet SERCs']);
    expect(sessionsOn(DEFAULT_CLUB, '2026-11-29').map((s) => s.name)).toEqual(['Speeds']);
    expect(minutesBetween('18:30', '20:30')).toBe(120);
  });

  it('works out load and the acute:chronic ratio', () => {
    const logs: Record<string, ClubLog> = {};
    // four steady weeks of 7 × 60 min at RPE 5, then a heavy last week at RPE 8
    for (let d = 0; d < 28; d++) {
      const date = new Date(Date.UTC(2026, 10, 1 + d)).toISOString().slice(0, 10);
      logs[logKey(date, 'x')] = { status: 'done', rpe: d >= 21 ? 8 : 5, minutes: 60 };
    }
    logs[logKey('2026-11-27', 'y')] = { status: 'missed' };
    expect(load({ status: 'done', rpe: 6, minutes: 90 })).toBe(540);
    expect(loadOver(logs, '2026-11-28', 7)).toBe(7 * 480);
    const r = acwr(logs, '2026-11-28', '2026-11-01')!;
    expect(r).toBeCloseTo(1.4, 1);
    expect(loadAdvice(r)).toMatch(/climbing/);
    expect(acwr(logs, '2026-11-28', '2026-11-20')).toBeNull();
  });

  it('gives a breath-hold safety note, stronger on red recovery', () => {
    const hyp = DEFAULT_CLUB.find((s) => s.name.startsWith('Hypoxic'))!;
    expect(clubAdvice(hyp, 'red')).toMatch(/skip breath-hold/);
    expect(clubAdvice(hyp)).toMatch(/Never do breath-hold work alone/);
  });
});

describe('WHOOP effort', () => {
  const sat = DEFAULT_CLUB.find((c) => c.id === 'sat-hypoxic')!; // 05:15–06:30
  const at = (t: string) => new Date(`2026-11-28T${t}:00`).getTime();
  const w = (id: string, from: string, to: string, strain = 12) => ({ id, start: at(from), end: at(to), strain });

  it('maps strain to a 1–10 effort', () => {
    expect(strainToEffort(0)).toBe(1);
    expect(strainToEffort(9)).toBe(4);
    expect(strainToEffort(14.2)).toBe(7);
    expect(strainToEffort(21)).toBe(10);
  });

  it('matches the workout that best overlaps the session', () => {
    const ws = [w('gym', '08:00', '09:00'), w('pool', '05:10', '06:35'), w('walk', '06:20', '06:50')];
    expect(matchWorkout(sat, '2026-11-28', ws)?.id).toBe('pool');
    expect(matchWorkout(sat, '2026-11-28', [w('gym', '08:00', '09:00')])).toBeUndefined();
    expect(matchWorkout(sat, '2026-11-27', ws)).toBeUndefined();
  });

  it('uses WHOOP for load unless you rated it yourself', () => {
    const whoop = whoopEffort(w('pool', '05:15', '06:27', 14.2));
    expect(whoop.minutes).toBe(72);
    const l: ClubLog = { status: 'done', minutes: 75, whoop };
    expect(effort(l)).toEqual({ value: 7, source: 'whoop' });
    expect(load(l)).toBe(7 * 72);
    expect(load({ ...l, rpe: 5 })).toBe(5 * 75);
    expect(effort({ ...l, rpe: 5 })?.source).toBe('you');
    expect(load({ status: 'done', minutes: 60 })).toBe(0);
  });
});

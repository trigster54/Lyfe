import { describe, expect, it } from 'vitest';
import { DEFAULT_CLUB, acwr, clubAdvice, load, loadAdvice, loadOver, logKey, minutesBetween, sessionsOn, type ClubLog } from './club';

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

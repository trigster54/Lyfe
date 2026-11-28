import { describe, expect, it } from 'vitest';
import { PCL5_ITEMS, describePcl5, insights, pcl5Due, scorePcl5, topTriggers, type DayEntry } from './ptsd';
import type { WhoopDay } from './whoop';

const day = (date: string, intensity: number, extra: Partial<DayEntry['log']> = {}): DayEntry => ({
  date,
  log: { intensity, symptoms: [], triggers: [], coping: [], ...extra },
});

describe('PCL-5', () => {
  it('has 20 items and scores totals and clusters', () => {
    expect(PCL5_ITEMS).toHaveLength(20);
    const answers = [4, 4, 4, 4, 4, 1, 1, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2];
    const r = scorePcl5(answers);
    expect(r.total).toBe(34);
    expect(r.clusters).toEqual({ B: 20, C: 2, D: 0, E: 12 });
  });

  it('rejects incomplete or out-of-range answers', () => {
    expect(() => scorePcl5([1, 2])).toThrow();
    expect(() => scorePcl5(Array(20).fill(5))).toThrow();
  });

  it('describes level and meaningful change', () => {
    expect(describePcl5(40)).toMatch(/look more closely/);
    expect(describePcl5(31)).toMatch(/at or above/);
    expect(describePcl5(10, 25)).toMatch(/Down 15 points/);
    expect(describePcl5(22, 18)).toMatch(/broadly steady/);
  });

  it('is due weekly', () => {
    expect(pcl5Due(undefined, '2026-11-28')).toBe(true);
    expect(pcl5Due('2026-11-25', '2026-11-28')).toBe(false);
    expect(pcl5Due('2026-11-21', '2026-11-28')).toBe(true);
  });
});

describe('patterns', () => {
  it('ranks triggers', () => {
    const t = topTriggers([day('a', 5, { triggers: ['Crowds', 'Noise'] }), day('b', 5, { triggers: ['Crowds'] })]);
    expect(t[0]).toEqual({ name: 'Crowds', count: 2 });
  });

  it('links harder days and nightmares to WHOOP data only with enough days', () => {
    const entries = [
      day('2026-11-01', 8, { nightmare: { intensity: 4 } }),
      day('2026-11-02', 7, { nightmare: { intensity: 3 } }),
      day('2026-11-03', 6, { nightmare: { intensity: 2 } }),
      day('2026-11-04', 2),
      day('2026-11-05', 1),
      day('2026-11-06', 3),
    ];
    const whoop: WhoopDay[] = entries.map((e, i) => ({ date: e.date, recovery: i < 3 ? 40 : 70, sleepHours: i < 3 ? 6 : 7.5, hrv: i < 3 ? 40 : 60 }));
    const out = insights(entries, whoop);
    expect(out).toHaveLength(3);
    expect(out[0]).toMatch(/40%.*70%/);
    expect(insights(entries.slice(0, 4), whoop)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { balance, computeTargets, estimateBurn, restingPerHour, suggestions, whoopBurn, type Profile } from './targets';

const sam: Profile = { sex: 'male', age: 22, heightCm: 180, weightKg: 80, goal: 'maintain' };
const days = [
  { date: '2026-11-28', calories: 900 }, // today, still running
  { date: '2026-11-27', calories: 3000 },
  { date: '2026-11-26', calories: 2800 },
  { date: '2026-11-25', calories: 2600 },
];

describe('targets', () => {
  it('estimates burn with Mifflin-St Jeor', () => {
    expect(estimateBurn(sam)).toBe(Math.round((800 + 1125 - 110 + 5) * 1.45));
  });

  it('averages completed WHOOP days only, needing at least three', () => {
    expect(whoopBurn(days, '2026-11-28')).toEqual({ burn: 2800, days: 3 });
    expect(whoopBurn(days.slice(0, 3), '2026-11-28')).toBeNull();
  });

  it('applies the goal and splits macros', () => {
    const t = computeTargets(sam, days, '2026-11-28', 8);
    expect(t).toMatchObject({ kcal: 2800, protein: 144, fat: 64, basis: 'whoop', days: 3 });
    expect(t.carbs).toBe(Math.round((2800 - 144 * 4 - 64 * 9) / 4));
    expect(computeTargets({ ...sam, goal: 'cut' }, days, '2026-11-28').kcal).toBe(2380);
    const r = computeTargets({ ...sam, goal: 'recomp' }, days, '2026-11-28');
    expect(r.kcal).toBe(2520);
    expect(r.protein).toBe(Math.round(sam.weightKg * 2.2));
    expect(computeTargets({ ...sam, goal: 'bulk' }, [], '2026-11-28').basis).toBe('estimate');
  });

  it('raises the target when today is burning faster than average', () => {
    const big = [{ date: '2026-11-28', calories: 2600 }, ...days.slice(1)];
    const t = computeTargets({ ...sam, goal: 'recomp' }, big, '2026-11-28', 18);
    expect(t.burnedSoFar).toBe(2600);
    expect(t.projected).toBe(Math.round(2600 + 6 * restingPerHour(sam)));
    expect(t.kcal).toBe(Math.round((t.projected * 0.9) / 10) * 10);
    // A quiet day never drops below the average.
    expect(computeTargets(sam, days, '2026-11-28', 8).projected).toBe(2800);
  });

  it('reports the deficit against WHOOP burn', () => {
    const t = computeTargets({ ...sam, goal: 'recomp' }, days, '2026-11-28', 12);
    expect(balance(t, { kcal: 1500, protein: 0, carbs: 0, fat: 0 })).toEqual({ now: 600, endOfDay: -1300, planned: 280, state: 'deficit' });
    expect(balance(t, { kcal: 2600, protein: 0, carbs: 0, fat: 0 }).state).toBe('on-track');
    expect(balance(t, { kcal: 2900, protein: 0, carbs: 0, fat: 0 }).state).toBe('surplus');
  });

  it('suggests based on recovery and what is left', () => {
    const t = computeTargets(sam, days, '2026-11-28');
    const s = suggestions(t, { kcal: 1000, protein: 40, carbs: 100, fat: 30 }, { date: '2026-11-28', recovery: 20 }, 21);
    expect(s.join(' ')).toMatch(/Recovery is low/);
    expect(s.join(' ')).toMatch(/protein to go/);
    expect(s.join(' ')).toMatch(/under target/);
  });
});

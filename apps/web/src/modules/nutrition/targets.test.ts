import { describe, expect, it } from 'vitest';
import { computeTargets, estimateBurn, suggestions, whoopBurn, type Profile } from './targets';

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
    const t = computeTargets(sam, days, '2026-11-28');
    expect(t).toMatchObject({ kcal: 2800, protein: 144, fat: 64, basis: 'whoop', days: 3 });
    expect(t.carbs).toBe(Math.round((2800 - 144 * 4 - 64 * 9) / 4));
    expect(computeTargets({ ...sam, goal: 'cut' }, days, '2026-11-28').kcal).toBe(2380);
    const r = computeTargets({ ...sam, goal: 'recomp' }, days, '2026-11-28');
    expect(r.kcal).toBe(2520);
    expect(r.protein).toBe(Math.round(sam.weightKg * 2.2));
    expect(computeTargets({ ...sam, goal: 'bulk' }, [], '2026-11-28').basis).toBe('estimate');
  });

  it('suggests based on recovery and what is left', () => {
    const t = computeTargets(sam, days, '2026-11-28');
    const s = suggestions(t, { kcal: 1000, protein: 40, carbs: 100, fat: 30 }, { date: '2026-11-28', recovery: 20 }, 21);
    expect(s.join(' ')).toMatch(/Recovery is low/);
    expect(s.join(' ')).toMatch(/protein to go/);
    expect(s.join(' ')).toMatch(/under target/);
  });
});

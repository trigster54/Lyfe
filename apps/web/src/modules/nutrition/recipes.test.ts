import { describe, expect, it } from 'vitest';
import type { PantryItem } from './pantry';
import { STARTER_RECIPES, ideas, matches, shoppingFromPlan } from './recipes';

const T = '2026-11-28';
const p = (name: string, bestBefore?: string): PantryItem => ({ id: name, name, qty: 1, location: 'fridge', bestBefore, addedAt: 0 });

describe('recipes', () => {
  it('starter macros roughly add up (4/4/9 rule within 10%)', () => {
    for (const r of STARTER_RECIPES) {
      const { kcal, protein, carbs, fat } = r.perServing;
      const est = protein * 4 + carbs * 4 + fat * 9;
      expect(Math.abs(est - kcal) / kcal, r.name).toBeLessThan(0.1);
    }
  });

  it('matches ingredients to pantry names loosely', () => {
    expect(matches('greek yogurt', p('Fage Greek Style Yogurt'))).toBe(true);
    expect(matches('eggs', p('Free range egg'))).toBe(true);
    expect(matches('chopped tomatoes', p('Chopped tomato'))).toBe(true);
    expect(matches('berries', p('Mixed berry'))).toBe(true);
    expect(matches('chicken breast', p('Chicken thighs'))).toBe(false);
  });

  it('ranks recipes that use expiring food first', () => {
    const pantry = [p('Chicken breast fillets', '2026-11-29'), p('Rice'), p('Broccoli', '2026-12-10')];
    const top = ideas(STARTER_RECIPES, pantry, T)[0]!;
    expect(top.recipe.name).toBe('Chicken, rice and greens bowl');
    expect(top.usesUp.map((x) => x.name)).toEqual(['Chicken breast fillets']);
    expect(top.missing).toEqual(['soy sauce', 'olive oil']);
  });

  it('builds a shopping list from the next 7 days, skipping pantry and duplicates', () => {
    let n = 0;
    const list = shoppingFromPlan(
      { [T]: { breakfast: 'starter-yogurt' }, '2026-11-30': { breakfast: 'starter-oats' }, '2026-12-10': { dinner: 'starter-chilli' } },
      STARTER_RECIPES,
      [p('Greek yogurt')],
      [{ id: 'x', name: 'Honey', done: false }],
      T,
      () => `id${n++}`,
    );
    expect(list.map((l) => l.name)).toEqual(['berries', 'oats', 'milk']);
  });
});

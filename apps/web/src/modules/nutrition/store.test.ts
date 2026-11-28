import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createDataKey } from '../../lib/crypto';
import { Vault } from '../../lib/vault';
import { addEntry, getRecent, mealForNow, portion, removeEntry, totals, type Food } from './store';

const oats: Food = { code: '1', name: 'Oats', per100: { kcal: 375, protein: 12.5, carbs: 60, fat: 8 }, servingG: 40 };

describe('nutrition store', () => {
  it('scales portions', () => {
    expect(portion(oats, 40)).toEqual({ kcal: 150, protein: 5, carbs: 24, fat: 3.2 });
  });

  it('picks a meal from the time of day', () => {
    expect([8, 12, 18, 22].map(mealForNow)).toEqual(['breakfast', 'lunch', 'dinner', 'snack']);
  });

  it('logs, totals, removes and remembers recent foods', async () => {
    const { key } = await createDataKey('1234', 1_000);
    const v = new Vault(key);
    const e = { id: 'a', name: 'Oats', meal: 'breakfast' as const, at: 0, grams: 80, ...portion(oats, 80) };
    let day = await addEntry(v, '2026-11-28', e, oats);
    day = await addEntry(v, '2026-11-28', { ...e, id: 'b' }, oats);
    expect(totals(day.entries)).toEqual({ kcal: 600, protein: 20, carbs: 96, fat: 13 });
    expect((await getRecent(v)).map((f) => f.code)).toEqual(['1']);
    day = await removeEntry(v, '2026-11-28', 'a');
    expect(day.entries.map((x) => x.id)).toEqual(['b']);
  });
});

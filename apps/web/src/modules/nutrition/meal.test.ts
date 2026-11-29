import { describe, expect, it } from 'vitest';
import { analyse, matchGeneric, mealName, parseLine, perServing, resolveFood, resolveGeneric, sum } from './meal';

describe('typed meals', () => {
  it('reads amounts in different shapes', () => {
    expect(parseLine('150g chicken breast')).toMatchObject({ name: 'chicken breast', grams: 150 });
    expect(parseLine('rice 75 g')).toMatchObject({ name: 'rice', grams: 75 });
    expect(parseLine('1 tbsp olive oil')).toMatchObject({ name: 'olive oil', grams: 15 });
    expect(parseLine('200ml of semi skimmed milk')).toMatchObject({ name: 'semi skimmed milk', grams: 200 });
    expect(parseLine('0.5kg potatoes')).toMatchObject({ grams: 500 });
    expect(parseLine('3 eggs')).toMatchObject({ name: 'eggs', count: 3 });
    expect(parseLine('toast x2')).toMatchObject({ name: 'toast', count: 2 });
    expect(parseLine('½ avocado')).toMatchObject({ name: 'avocado', count: 0.5 });
    expect(parseLine('banana')).toMatchObject({ name: 'banana', count: 1 });
    expect(parseLine('   ')).toBeNull();
  });

  it('picks the most specific built-in food', () => {
    expect(matchGeneric('cooked rice')?.name).toBe('White rice, cooked');
    expect(matchGeneric('rice')?.name).toBe('White rice, dry');
    expect(matchGeneric('fat free greek yogurt')?.name).toBe('Greek yogurt, 0%');
    expect(matchGeneric('Greek yogurt')?.name).toBe('Greek yogurt');
    expect(matchGeneric('dragon fruit')).toBeUndefined();
  });

  it('works out a meal', () => {
    const lines = ['150g chicken breast', '75g rice', '100g broccoli', '1 tsp olive oil', '2 eggs'].map(
      (l) => resolveGeneric(parseLine(l)!)!,
    );
    expect(lines.map((l) => l.grams)).toEqual([150, 75, 100, 5, 100]);
    expect(lines[0]!.totals).toEqual({ kcal: 159, protein: 36, carbs: 0, fat: 1.65 });
    const t = sum(lines.map((l) => l.totals));
    expect(t.kcal).toBe(159 + 263 + 34 + 44 + 131);
    expect(mealName(lines)).toBe('Chicken breast, white rice & broccoli');
  });

  it('uses a found product per 100 g, or its serving for counts', () => {
    const food = { code: '1', name: 'Protein bar', per100: { kcal: 350, protein: 30, carbs: 35, fat: 10 }, servingG: 60 };
    expect(resolveFood(parseLine('1 protein bar')!, food).grams).toBe(60);
    expect(resolveFood(parseLine('30g protein bar')!, food).totals.kcal).toBe(105);
  });
});

describe('analyse', () => {
  it('uses built-in foods, falls back to search, and splits per serving', async () => {
    const search = async (q: string) =>
      q.includes('bar') ? [{ code: '1', name: 'Bar', per100: { kcal: 400, protein: 30, carbs: 40, fat: 10 }, servingG: 50 }] : [];
    const items = await analyse('200g chicken breast\n1 protein bar\nmystery thing', search);
    expect(items.map((i) => i.source)).toEqual(['built-in', 'open-food-facts', 'unknown']);
    expect(
      perServing(
        items.filter((i) => i.source !== 'unknown'),
        2,
      ),
    ).toEqual({ kcal: Math.round((212 + 200) / 2), protein: Math.round((48 + 15) / 2), carbs: 10, fat: Math.round((2.2 + 5) / 2) });
  });
});

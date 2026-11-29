import { describe, expect, it } from 'vitest';
import { findBrand, rankFoods, resolveMeal, searchQuery, splitMeal } from './paragraph';
import { parseLine } from './meal';
import type { Food } from './store';

const food = (name: string, brand: string | undefined, kcal: number, servingG?: number): Food => ({
  code: `${name}-${brand}`,
  name,
  brand,
  per100: { kcal, protein: 10, carbs: 10, fat: 5 },
  servingG,
});

describe('free-text meals', () => {
  it('splits a paragraph into items', () => {
    expect(splitMeal('200g Tesco chicken breast, 1 Warburtons bagel, 30g Philadelphia light')).toEqual([
      '200g Tesco chicken breast',
      '1 Warburtons bagel',
      '30g Philadelphia light',
    ]);
    expect(splitMeal('For lunch I had a bagel with 30g cream cheese and two eggs.')).toEqual(['1 bagel', '30g cream cheese', '2 eggs']);
    expect(splitMeal('half an avocado on 2 slices of toast')).toEqual(['0.5 avocado', '2 slices of toast']);
    expect(splitMeal('chicken and rice')).toEqual(['chicken', 'rice']);
    expect(splitMeal('a bag of salt and vinegar crisps')).toEqual(['1 bag of salt and vinegar crisps']);
    expect(splitMeal("a tub of Ben & Jerry's and a banana")).toEqual(["1 tub of Ben & Jerry's", '1 banana']);
    expect(splitMeal('Breakfast was 50g oats, 250ml milk. Then a handful of almonds')).toEqual(['50g oats', '250ml milk', '1 handful of almonds']);
    expect(splitMeal('1,5 kg potatoes')).toEqual(['1,5 kg potatoes']);
    expect(splitMeal('150g chicken\n75g rice\n100g broccoli')).toEqual(['150g chicken', '75g rice', '100g broccoli']);
  });

  it('reads the new amounts', () => {
    expect(parseLine('1 handful of almonds')).toMatchObject({ name: 'almonds', grams: 30 });
    expect(parseLine('1 pint of milk')).toMatchObject({ grams: 568 });
  });

  it('spots brands', () => {
    expect(findBrand('200g Tesco chicken breast')).toBe('tesco');
    expect(findBrand('30g philadelphia light')).toBe('philadelphia');
    expect(findBrand('sainsburys hummus')).toBe('sainsburys');
    expect(findBrand('chicken breast')).toBeUndefined();
    expect(findBrand('boosted oats')).toBeUndefined();
  });

  it('builds a clean search', () => {
    expect(searchQuery(parseLine('2 slices of Warburtons toastie')!)).toBe('warburtons toastie');
  });

  it('prefers the product that matches the words and brand', () => {
    const foods = [
      food('Bagels plain', 'New York Bakery', 250),
      food('Chocolate chip bagel thins', 'Warburtons', 260),
      food('Plain Bagels', 'Warburtons', 262, 85),
      food('Crisps', 'Walkers', 520),
    ];
    const r = rankFoods('warburtons bagel', foods);
    expect(r[0]!.name).toBe('Plain Bagels');
    expect(r.map((f) => f.name)).not.toContain('Crisps');
  });

  it('works out a paragraph with brands and generics', async () => {
    const calls: string[] = [];
    const search = async (q: string) => {
      calls.push(q);
      if (q.includes('warburtons')) return [food('Plain Bagels', 'Warburtons', 262, 85)];
      if (q.includes('philadelphia')) return [food('Philadelphia Light', 'Philadelphia', 147)];
      return [];
    };
    const r = await resolveMeal('200g Tesco chicken breast, 1 Warburtons bagel, 30g Philadelphia light and 2 eggs', search);
    expect(r.map((i) => [i.name, i.grams, i.source])).toEqual([
      ['Chicken breast', 200, 'built-in'],
      ['Warburtons Plain Bagels', 85, 'open-food-facts'],
      ['Philadelphia Light', 30, 'open-food-facts'],
      ['Egg', 100, 'built-in'],
    ]);
    expect(r[0]!.note).toMatch(/Tesco/);
    expect(calls).not.toContain('eggs');
  });

  it('keeps going offline and flags what it could not find', async () => {
    const r = await resolveMeal('1 Warburtons bagel, 100g dragon fruit', async () => {
      throw new Error('offline');
    });
    expect(r[0]).toMatchObject({ name: 'Bagel', grams: 85, source: 'built-in' });
    expect(r[1]).toMatchObject({ source: 'unknown' });
  });
});

describe('meal names', () => {
  it('uses the words you typed for products', async () => {
    const { mealName, nameParts } = await import('./meal');
    const r = await resolveMeal('1 Warburtons bagel, 30g Philadelphia light, 2 eggs', async (q) =>
      q.includes('warburtons') ? [food('Plain Bagels', 'Warburtons', 262, 85)] : [food('Philadelphia Light', 'Philadelphia', 147)],
    );
    expect(mealName(nameParts(r))).toBe('Warburtons bagel, Philadelphia light & egg');
  });
});

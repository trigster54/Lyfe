import { describe, expect, it } from 'vitest';
import { lookupBarcode, normalise, searchFoods } from './food';

const yogurt = {
  code: '5000000000001',
  product_name: 'Greek Style Yogurt',
  brands: 'Brand A, Brand B',
  serving_quantity: '150',
  serving_size: '150 g',
  nutriments: { 'energy-kcal_100g': 97, proteins_100g: 9.04, carbohydrates_100g: 4.1, fat_100g: 5 },
};

describe('normalise', () => {
  it('maps Open Food Facts fields to per-100 g values', () => {
    expect(normalise(yogurt)).toEqual({
      code: '5000000000001',
      name: 'Greek Style Yogurt',
      brand: 'Brand A',
      per100: { kcal: 97, protein: 9, carbs: 4.1, fat: 5 },
      servingG: 150,
      servingLabel: '150 g',
    });
  });

  it('falls back to kJ and drops products without energy or name', () => {
    expect(normalise({ code: '1', product_name: 'Oats', nutriments: { 'energy-kj_100g': 1569 } })?.per100.kcal).toBe(375);
    expect(normalise({ code: '1', product_name: 'Mystery', nutriments: {} })).toBeNull();
    expect(normalise({ code: '1', nutriments: { 'energy-kcal_100g': 10 } })).toBeNull();
  });
});

describe('requests', () => {
  it('searches and looks up barcodes', async () => {
    const urls: string[] = [];
    const fakeFetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      if (url.includes('search.pl')) return Response.json({ products: [yogurt, { code: '2', product_name: 'x' }] });
      if (url.includes('/0000000000000.json')) return Response.json({ status: 0 });
      return Response.json({ status: 1, product: yogurt });
    }) as typeof fetch;
    expect((await searchFoods('greek yogurt', fakeFetch)).map((f) => f.name)).toEqual(['Greek Style Yogurt']);
    expect(urls[0]).toContain('search_terms=greek+yogurt');
    expect((await lookupBarcode('5000000000001', fakeFetch))?.per100.kcal).toBe(97);
    expect(await lookupBarcode('0000000000000', fakeFetch)).toBeNull();
  });
});

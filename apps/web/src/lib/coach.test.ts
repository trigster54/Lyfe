import { describe, expect, it } from 'vitest';
import { foodChatPrompt, type FoodContext } from './coach';

describe('food chat message', () => {
  const ctx: FoodContext = {
    profile: { goal: 'recomp', age: 19, sex: 'male', heightCm: 180, weightKg: 78 } as FoodContext['profile'],
    targets: { kcal: 2400, protein: 160, carbs: 260, fat: 70, projected: 2900, basis: 'whoop' } as FoodContext['targets'],
    eaten: { kcal: 900, protein: 60, carbs: 100, fat: 30 },
    foods: ['Porridge'],
    training: ['18:30–20:30 Dry SERCs (coming up)'],
    recovery: 64,
    strain: 8.1,
    useSoon: ['spinach'],
    stock: [],
  };

  it('puts the question first, then what is left and what is in', () => {
    const m = foodChatPrompt(ctx, 'Snack idea?', 'eggs\nfeta');
    expect(m.split('\n')[0]).toBe('Snack idea?');
    expect(m).toContain('Left today: 1500 kcal, 100 g protein, 160 g carbs, 40 g fat.');
    expect(m).toContain("What I've got in: eggs, feta.");
    expect(m).toContain('Needs using up soon: spinach.');
    expect(m).toContain('Training today: 18:30–20:30 Dry SERCs (coming up).');
    expect(m).toContain('lose fat while building muscle');
  });

  it('has a default question', () => {
    expect(foodChatPrompt({ ...ctx, targets: undefined }, ' ', '').split('\n')[0]).toBe('What should I eat next?');
  });
});

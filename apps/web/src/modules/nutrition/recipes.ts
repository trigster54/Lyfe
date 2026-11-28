import type { Vault } from '../../lib/vault';
import { addDays, daysLeft, status, type PantryItem } from './pantry';
import type { Meal } from './store';
import type { Totals } from './targets';

export const RECIPES = 'nutrition.recipes';
export const PLAN = 'nutrition.plan';
export const SHOPPING = 'nutrition.shopping';

export interface Ingredient {
  name: string;
  qty?: string;
}

export interface Recipe {
  id: string;
  name: string;
  serves: number;
  ingredients: Ingredient[];
  perServing: Totals;
  method?: string;
  starter?: boolean;
}

/** One day's plan: a recipe id per meal slot. */
export type DayPlan = Partial<Record<Meal, string>>;

export interface ShoppingItem {
  id: string;
  name: string;
  qty?: string;
  done: boolean;
}

const i = (name: string, qty?: string): Ingredient => ({ name, qty });

/** Simple, high-protein starter recipes. Macros are per serving and approximate. */
export const STARTER_RECIPES: Recipe[] = [
  {
    id: 'starter-oats',
    name: 'Overnight protein oats',
    serves: 1,
    ingredients: [i('oats', '50 g'), i('greek yogurt', '150 g'), i('milk', '100 ml'), i('berries', '80 g')],
    perServing: { kcal: 370, protein: 26, carbs: 48, fat: 6 },
    method: 'Stir everything together in a jar and leave in the fridge overnight.',
  },
  {
    id: 'starter-eggs',
    name: 'Scrambled eggs on toast',
    serves: 1,
    ingredients: [i('eggs', '3'), i('bread', '2 slices'), i('spinach', 'handful')],
    perServing: { kcal: 410, protein: 27, carbs: 33, fat: 17 },
    method: 'Wilt the spinach, scramble the eggs gently over a low heat, and serve on toast.',
  },
  {
    id: 'starter-chicken-bowl',
    name: 'Chicken, rice and greens bowl',
    serves: 1,
    ingredients: [i('chicken breast', '150 g'), i('rice', '75 g dry'), i('broccoli', '100 g'), i('soy sauce', '1 tbsp'), i('olive oil', '1 tsp')],
    perServing: { kcal: 510, protein: 43, carbs: 64, fat: 8 },
    method: 'Cook the rice. Fry the sliced chicken in the oil, add the broccoli and a splash of water, then the soy sauce.',
  },
  {
    id: 'starter-chilli',
    name: 'Turkey chilli',
    serves: 4,
    ingredients: [
      i('turkey mince', '500 g'),
      i('kidney beans', '400 g tin'),
      i('chopped tomatoes', '400 g tin'),
      i('onion', '1'),
      i('pepper', '2'),
      i('chilli powder', '2 tsp'),
    ],
    perServing: { kcal: 280, protein: 31, carbs: 20, fat: 7 },
    method: 'Soften the onion and peppers, brown the mince with the spices, add the tomatoes and beans and simmer for 20 minutes. Freezes well.',
  },
  {
    id: 'starter-salmon',
    name: 'Salmon, new potatoes and green beans',
    serves: 1,
    ingredients: [i('salmon', '1 fillet'), i('new potatoes', '200 g'), i('green beans', '100 g'), i('lemon', '½')],
    perServing: { kcal: 430, protein: 30, carbs: 38, fat: 16 },
    method: 'Boil the potatoes for 15 minutes, adding the beans for the last 4. Bake the salmon at 200 °C for 12 to 15 minutes.',
  },
  {
    id: 'starter-tuna-pasta',
    name: 'Tuna and sweetcorn pasta',
    serves: 1,
    ingredients: [i('pasta', '75 g dry'), i('tuna', '1 tin'), i('sweetcorn', '50 g'), i('light mayonnaise', '1 tbsp')],
    perServing: { kcal: 455, protein: 36, carbs: 61, fat: 7 },
    method: 'Cook the pasta, then mix with the drained tuna, sweetcorn and mayo. Good cold for lunch the next day.',
  },
  {
    id: 'starter-tofu',
    name: 'Tofu and noodle stir-fry',
    serves: 1,
    ingredients: [i('tofu', '150 g'), i('noodles', '60 g dry'), i('stir fry vegetables', '150 g'), i('soy sauce', '1 tbsp'), i('olive oil', '1 tsp')],
    perServing: { kcal: 495, protein: 30, carbs: 53, fat: 17 },
    method: 'Press and cube the tofu and fry until golden. Add the vegetables, then the cooked noodles and soy sauce.',
  },
  {
    id: 'starter-yogurt',
    name: 'Greek yogurt, berries and honey',
    serves: 1,
    ingredients: [i('greek yogurt', '200 g'), i('berries', '80 g'), i('honey', '1 tsp')],
    perServing: { kcal: 170, protein: 20, carbs: 21, fat: 1 },
  },
  {
    id: 'starter-shake',
    name: 'Banana protein shake',
    serves: 1,
    ingredients: [i('whey protein', '30 g'), i('milk', '250 ml'), i('banana', '1')],
    perServing: { kcal: 325, protein: 34, carbs: 38, fat: 6 },
    method: 'Blend until smooth. Handy straight after training.',
  },
].map((r) => ({ ...r, starter: true }));

// --- Matching ingredients to pantry items ----------------------------------------------

function singular(w: string): string {
  if (w.length <= 3) return w;
  if (w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.endsWith('oes')) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

export const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(singular);

/** True when every word of the ingredient appears in the pantry item's name or brand. */
export function matches(ingredient: string, item: Pick<PantryItem, 'name' | 'brand'>): boolean {
  const have = new Set(words(`${item.name} ${item.brand ?? ''}`));
  const need = words(ingredient);
  return need.length > 0 && need.every((w) => have.has(w));
}

export const inPantry = (ingredient: string, pantry: PantryItem[]) => pantry.find((p) => matches(ingredient, p));

export interface Idea {
  recipe: Recipe;
  score: number;
  usesUp: PantryItem[];
  missing: string[];
}

/**
 * Ranks recipes by how well they use the pantry: items expiring within 3 days
 * count most, anything else in stock helps, and each missing ingredient costs a little.
 */
export function ideas(recipes: Recipe[], pantry: PantryItem[], today: string): Idea[] {
  return recipes
    .map((recipe) => {
      let score = 0;
      const usesUp: PantryItem[] = [];
      const missing: string[] = [];
      for (const ing of recipe.ingredients) {
        const hit = inPantry(ing.name, pantry);
        if (!hit) {
          missing.push(ing.name);
          score -= 0.5;
        } else if (['expired', 'today', 'soon'].includes(status(hit, today))) {
          usesUp.push(hit);
          score += 3 + Math.max(0, 3 - daysLeft(hit.bestBefore!, today));
        } else score += 1;
      }
      return { recipe, score, usesUp, missing };
    })
    .sort((a, b) => b.score - a.score || a.recipe.name.localeCompare(b.recipe.name));
}

/** Ingredients for the next 7 days of plans that aren't in the pantry or already on the list. */
export function shoppingFromPlan(
  plans: Record<string, DayPlan>,
  recipes: Recipe[],
  pantry: PantryItem[],
  list: ShoppingItem[],
  today: string,
  newId: () => string,
): ShoppingItem[] {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const seen = new Set(list.map((l) => words(l.name).join(' ')));
  const out: ShoppingItem[] = [];
  for (let d = 0; d < 7; d++) {
    const plan = plans[addDays(today, d)] ?? {};
    for (const id of Object.values(plan)) {
      const r = id && byId.get(id);
      if (!r) continue;
      for (const ing of r.ingredients) {
        const key = words(ing.name).join(' ');
        if (seen.has(key) || inPantry(ing.name, pantry)) continue;
        seen.add(key);
        out.push({ id: newId(), name: ing.name, qty: ing.qty, done: false });
      }
    }
  }
  return out;
}

// --- storage -----------------------------------------------------------------------

export async function listRecipes(v: Vault): Promise<Recipe[]> {
  const mine = (await v.list<Recipe>(RECIPES)).map((r) => r.value);
  const hidden = new Set(mine.filter((r) => r.serves === 0).map((r) => r.id));
  return [...mine.filter((r) => r.serves > 0), ...STARTER_RECIPES.filter((r) => !hidden.has(r.id) && !mine.some((m) => m.id === r.id))].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

export const saveRecipe = (v: Vault, r: Recipe) => v.put(RECIPES, r.id, r);

/** Deleting a starter recipe stores a hidden marker so it doesn't come back. */
export const deleteRecipe = (v: Vault, r: Recipe) =>
  r.starter ? v.put(RECIPES, r.id, { ...r, serves: 0 }) : v.delete(RECIPES, r.id);

export async function getPlans(v: Vault, from: string, days = 7): Promise<Record<string, DayPlan>> {
  const dates = Array.from({ length: days }, (_, n) => addDays(from, n));
  const plans = await Promise.all(dates.map((d) => v.get<DayPlan>(PLAN, d)));
  return Object.fromEntries(dates.map((d, n) => [d, plans[n] ?? {}]));
}

export const savePlan = (v: Vault, date: string, p: DayPlan) => v.put(PLAN, date, p);

export const getShopping = async (v: Vault) => (await v.get<ShoppingItem[]>(SHOPPING, 'list')) ?? [];
export const saveShopping = (v: Vault, items: ShoppingItem[]) => v.put(SHOPPING, 'list', items);

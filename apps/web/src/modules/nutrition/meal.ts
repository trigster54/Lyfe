// Typed meals: one ingredient per line with an amount ("150g chicken breast", "2 eggs",
// "1 tbsp olive oil"). Common whole foods are matched against a built-in table of UK
// reference values (per 100 g, as weighed: raw unless the name says cooked); anything else
// is looked up on Open Food Facts and shown for you to check.

import type { Food } from './store';
import type { Totals } from './targets';

export interface Generic {
  name: string;
  /** Lower-case words that identify it; the longest match wins. */
  match: string[];
  per100: Totals;
  /** Grams in one "each" (an egg, a slice, a banana). */
  each?: number;
}

const g = (name: string, match: string[], kcal: number, protein: number, carbs: number, fat: number, each?: number): Generic => ({
  name,
  match,
  per100: { kcal, protein, carbs, fat },
  each,
});

/** Approximate per-100 g values from UK composition tables (CoFID) and typical supermarket labels. */
export const GENERIC: Generic[] = [
  // Protein
  g('Chicken breast', ['chicken breast', 'chicken'], 106, 24, 0, 1.1, 150),
  g('Chicken breast, cooked', ['cooked chicken', 'chicken breast cooked', 'grilled chicken', 'roast chicken'], 153, 32, 0, 2.2),
  g('Chicken thigh', ['chicken thigh', 'thighs'], 177, 18, 0, 11.6, 90),
  g('Turkey mince', ['turkey mince', 'turkey'], 125, 20, 0, 5),
  g('Beef mince 5%', ['lean mince', 'beef mince 5', 'mince 5'], 124, 21, 0, 5),
  g('Beef mince 10%', ['beef mince', 'mince'], 176, 20, 0, 10.5),
  g('Steak', ['steak', 'sirloin', 'rump'], 160, 22, 0, 8),
  g('Pork loin', ['pork loin', 'pork chop', 'pork'], 175, 21, 0, 10),
  g('Bacon', ['bacon'], 215, 17, 0.5, 16, 25),
  g('Ham', ['ham'], 107, 18, 1, 3.5, 15),
  g('Salmon', ['salmon'], 208, 20, 0, 14, 120),
  g('Tuna, tinned in water', ['tuna'], 105, 25, 0, 0.6, 112),
  g('Cod', ['cod', 'white fish', 'haddock'], 80, 18, 0, 0.7, 120),
  g('Prawns', ['prawns', 'prawn', 'shrimp'], 70, 15, 0, 0.9),
  g('Egg', ['eggs', 'egg'], 131, 12.6, 0.2, 9, 50),
  g('Egg white', ['egg white', 'egg whites'], 48, 10.9, 0, 0.2, 33),
  g('Tofu', ['tofu'], 120, 13, 1.5, 7),
  g('Whey protein', ['whey', 'protein powder', 'scoop'], 390, 78, 6, 6, 30),
  // Dairy
  g('Greek yogurt, 0%', ['greek yogurt 0', 'fat free greek', '0% yogurt'], 57, 10, 4, 0.2),
  g('Greek yogurt', ['greek yogurt', 'greek yoghurt', 'yogurt', 'yoghurt'], 97, 9, 4, 5),
  g('Skyr', ['skyr'], 64, 11, 4, 0.2),
  g('Cottage cheese', ['cottage cheese'], 98, 11, 3.4, 4.3),
  g('Cheddar', ['cheddar', 'cheese'], 416, 25, 0.1, 35, 30),
  g('Mozzarella', ['mozzarella'], 254, 18, 1, 20, 125),
  g('Semi-skimmed milk', ['semi skimmed milk', 'semi-skimmed', 'milk'], 47, 3.6, 4.8, 1.7),
  g('Skimmed milk', ['skimmed milk', 'skim milk'], 34, 3.5, 5, 0.1),
  g('Whole milk', ['whole milk'], 64, 3.4, 4.7, 3.6),
  g('Oat milk', ['oat milk'], 45, 1, 6.6, 1.5),
  g('Butter', ['butter'], 737, 0.6, 0.6, 82, 10),
  // Carbs
  g('Oats', ['oats', 'porridge oats', 'oat'], 375, 11, 60, 8),
  g('White rice, dry', ['rice', 'white rice', 'basmati', 'jasmine rice'], 350, 7.5, 78, 0.9),
  g('White rice, cooked', ['cooked rice', 'rice cooked', 'boiled rice', 'microwave rice'], 140, 2.8, 31, 0.4),
  g('Brown rice, dry', ['brown rice'], 357, 7.5, 76, 2.7),
  g('Pasta, dry', ['pasta', 'spaghetti', 'penne', 'fusilli'], 355, 12.5, 71, 1.5),
  g('Pasta, cooked', ['cooked pasta', 'pasta cooked'], 158, 5.8, 31, 0.9),
  g('Noodles, dry', ['noodles'], 350, 11, 72, 1.5),
  g('Bread', ['bread', 'toast', 'slice', 'slices'], 247, 9.4, 44, 2.6, 36),
  g('Wholemeal bread', ['wholemeal bread', 'wholemeal', 'brown bread'], 231, 10, 39, 2.9, 36),
  g('Bagel', ['bagel'], 260, 10, 49, 1.7, 85),
  g('Wrap', ['wrap', 'tortilla'], 300, 8.5, 50, 7, 62),
  g('Potato', ['potato', 'potatoes'], 77, 2, 17, 0.1, 175),
  g('Sweet potato', ['sweet potato'], 87, 1.6, 20, 0.1, 150),
  g('Granola', ['granola'], 450, 9, 62, 17),
  g('Cornflakes', ['cornflakes', 'cereal'], 378, 7, 84, 0.9),
  // Fruit and veg
  g('Banana', ['banana', 'bananas'], 95, 1.2, 23, 0.3, 118),
  g('Apple', ['apple', 'apples'], 52, 0.3, 14, 0.2, 180),
  g('Berries', ['berries', 'blueberries', 'strawberries', 'raspberries'], 45, 0.8, 9, 0.3),
  g('Orange', ['orange'], 47, 0.9, 12, 0.1, 150),
  g('Broccoli', ['broccoli'], 34, 2.8, 7, 0.4),
  g('Spinach', ['spinach'], 23, 2.9, 3.6, 0.4),
  g('Peppers', ['pepper', 'peppers'], 31, 1, 6, 0.3, 160),
  g('Onion', ['onion', 'onions'], 40, 1.1, 9, 0.1, 150),
  g('Tomato', ['tomato', 'tomatoes'], 18, 0.9, 3.9, 0.2, 85),
  g('Chopped tomatoes, tinned', ['chopped tomatoes', 'tinned tomatoes', 'passata'], 22, 1.2, 3.8, 0.2),
  g('Mixed veg', ['veg', 'vegetables', 'mixed veg', 'stir fry veg'], 40, 2.5, 6, 0.5),
  g('Salad leaves', ['salad', 'lettuce', 'leaves'], 15, 1.2, 2, 0.2),
  g('Avocado', ['avocado'], 160, 2, 8.5, 14.7, 150),
  g('Mushrooms', ['mushroom', 'mushrooms'], 22, 3.1, 3.3, 0.3),
  g('Kidney beans, tinned', ['kidney beans', 'beans'], 100, 7, 15, 0.6),
  g('Baked beans', ['baked beans'], 78, 4.7, 13, 0.4),
  g('Chickpeas, tinned', ['chickpeas'], 120, 7, 16, 2.5),
  g('Lentils, dry', ['lentils'], 330, 24, 52, 1.5),
  // Fats, sauces, extras
  g('Olive oil', ['olive oil', 'oil', 'vegetable oil'], 884, 0, 0, 100),
  g('Peanut butter', ['peanut butter', 'pb'], 600, 25, 14, 50),
  g('Almonds', ['almonds', 'nuts'], 600, 21, 7, 52),
  g('Honey', ['honey'], 304, 0.3, 82, 0),
  g('Jam', ['jam'], 250, 0.4, 62, 0.1),
  g('Soy sauce', ['soy sauce', 'soy'], 60, 8, 6, 0.1),
  g('Pesto', ['pesto'], 450, 5, 6, 45),
  g('Mayonnaise', ['mayo', 'mayonnaise'], 680, 1, 1.5, 75),
  g('Ketchup', ['ketchup'], 110, 1.2, 25, 0.1),
  g('Dark chocolate', ['dark chocolate', 'chocolate'], 550, 7, 46, 36),
  // More everyday foods, so free-text meals need Open Food Facts less often
  g('Cream cheese, light', ['light cream cheese', 'cream cheese light', 'soft cheese light', 'light soft cheese', 'philadelphia light'], 150, 7.5, 4.5, 11),
  g('Cream cheese', ['cream cheese', 'soft cheese', 'philadelphia'], 235, 5.5, 3.5, 22),
  g('Feta', ['feta'], 265, 15, 1.5, 22),
  g('Halloumi', ['halloumi'], 320, 21, 2, 25),
  g('Sausage, pork', ['sausage', 'sausages'], 280, 13, 9, 21, 57),
  g('Chorizo', ['chorizo'], 450, 24, 2, 38),
  g('Salmon fillet, smoked', ['smoked salmon'], 180, 23, 0, 10),
  g('Hummus', ['hummus', 'houmous'], 300, 7, 12, 25),
  g('Crumpet', ['crumpet', 'crumpets'], 190, 6, 38, 0.8, 55),
  g('English muffin', ['english muffin'], 230, 9.5, 43, 2, 65),
  g('Pitta', ['pitta', 'pita'], 255, 9, 51, 1.2, 60),
  g('Naan', ['naan'], 285, 8.5, 50, 6, 130),
  g('Couscous, dry', ['couscous'], 360, 13, 72, 2),
  g('Quinoa, dry', ['quinoa'], 368, 14, 64, 6),
  g('Chips, oven', ['chips', 'oven chips', 'fries'], 160, 2.7, 26, 5),
  g('Crisps', ['crisps'], 530, 6, 52, 33, 25),
  g('Protein bar', ['protein bar'], 360, 32, 35, 12, 60),
  g('Flapjack', ['flapjack'], 450, 6, 60, 20, 70),
  g('Rice cake', ['rice cake', 'rice cakes'], 390, 8, 82, 3, 8),
  g('Grapes', ['grapes'], 67, 0.6, 16, 0.1),
  g('Pear', ['pear', 'pears'], 57, 0.4, 15, 0.1, 170),
  g('Carrot', ['carrot', 'carrots'], 41, 0.9, 10, 0.2, 60),
  g('Sweetcorn', ['sweetcorn', 'corn'], 86, 3.2, 19, 1.2),
  g('Peas', ['peas'], 80, 5.4, 14, 0.4),
  g('Green beans', ['green beans'], 31, 1.8, 7, 0.1),
  g('Cucumber', ['cucumber'], 15, 0.7, 3.6, 0.1),
  g('Edamame', ['edamame'], 121, 12, 9, 5),
  g('Orange juice', ['orange juice', 'oj', 'juice'], 45, 0.7, 10, 0.2),
  g('Coffee with milk', ['latte', 'flat white', 'cappuccino'], 55, 3.4, 5, 2, 300),
  g('Sugar', ['sugar'], 400, 0, 100, 0, 4),
  g('Granola bar', ['granola bar', 'cereal bar'], 430, 7, 64, 16, 35),
  g('Ice cream', ['ice cream'], 210, 3.5, 25, 11),
  g('Pizza', ['pizza'], 260, 11, 32, 10),
  g('Burrito', ['burrito'], 200, 9, 25, 7, 350),
  g('Sushi', ['sushi'], 150, 6, 28, 1.5, 30),
];

/** Grams per unit. Spoons are level household measures; ml are treated as grams. */
const UNITS: Record<string, number> = {
  g: 1,
  gram: 1,
  grams: 1,
  gr: 1,
  kg: 1000,
  ml: 1,
  l: 1000,
  litre: 1000,
  tbsp: 15,
  tablespoon: 15,
  tablespoons: 15,
  tsp: 5,
  teaspoon: 5,
  teaspoons: 5,
  cup: 240,
  cups: 240,
  oz: 28.35,
  pint: 568,
  pints: 568,
  handful: 30,
  handfuls: 30,
  scoop: 30,
  scoops: 30,
};

export interface ParsedLine {
  raw: string;
  /** The food words with the amount removed. */
  name: string;
  /** Grams, if the amount was a weight or volume. */
  grams?: number;
  /** A count ("2 eggs"), resolved to grams once the food is known. */
  count?: number;
}

const NUM = String.raw`(\d+(?:[.,]\d+)?|\d+\/\d+|½|¼|¾)`;
const toNum = (s: string) =>
  s === '½'
    ? 0.5
    : s === '¼'
      ? 0.25
      : s === '¾'
        ? 0.75
        : s.includes('/')
          ? Number(s.split('/')[0]) / Number(s.split('/')[1])
          : Number(s.replace(',', '.'));

/** Pull the amount out of one line, wherever it is ("150g chicken", "chicken 150 g", "2 eggs", "chicken x2"). */
export function parseLine(raw: string): ParsedLine | null {
  let s = raw.trim().replace(/^[-•*]\s*/, '');
  if (!s) return null;
  const unit = new RegExp(String.raw`${NUM}\s*(${Object.keys(UNITS).join('|')})\b\.?(\s+of\b)?`, 'i');
  const m = s.match(unit);
  if (m) {
    const grams = Math.round(toNum(m[1]!) * UNITS[m[2]!.toLowerCase()]!);
    const name = (s.slice(0, m.index) + ' ' + s.slice(m.index! + m[0].length)).replace(/\s+/g, ' ').trim();
    return { raw, name: name || s, grams };
  }
  const count = s.match(new RegExp(String.raw`^${NUM}\s*x?\s+|\s+x\s*${NUM}$`, 'i'));
  if (count) {
    const n = toNum((count[1] ?? count[2])!);
    s = s.replace(count[0], ' ').trim();
    return { raw, name: s, count: n };
  }
  return { raw, name: s, count: 1 };
}

const words = (s: string) =>
  ` ${s
    .toLowerCase()
    .replace(/[^a-z0-9% ]/g, ' ')
    .replace(/\s+/g, ' ')} `;

/** The built-in food whose longest matching phrase appears in `name`. */
export function matchGeneric(name: string): Generic | undefined {
  const w = words(name);
  let best: { f: Generic; len: number } | undefined;
  for (const f of GENERIC) for (const m of f.match) if (w.includes(` ${m} `) && (!best || m.length > best.len)) best = { f, len: m.length };
  return best?.f;
}

export interface Resolved {
  line: ParsedLine;
  name: string;
  grams: number;
  totals: Totals;
  per100: Totals;
  source: 'built-in' | 'open-food-facts' | 'manual' | 'unknown';
  /** Why this one needs a look, shown under it. */
  note?: string;
  /** Other products that fit what was typed, to swap to. */
  alts?: Food[];
}

export const scale = (per100: Totals, grams: number): Totals => ({
  kcal: Math.round((per100.kcal * grams) / 100),
  protein: Math.round(per100.protein * grams) / 100,
  carbs: Math.round(per100.carbs * grams) / 100,
  fat: Math.round(per100.fat * grams) / 100,
});

/** Grams for a line given the food: weights as written, counts × the food's usual size (or its serving). */
function gramsFor(line: ParsedLine, each?: number): number | undefined {
  if (line.grams != null) return line.grams;
  if (each) return Math.round((line.count ?? 1) * each);
  return undefined;
}

export function resolveGeneric(line: ParsedLine): Resolved | null {
  const f = matchGeneric(line.name);
  if (!f) return null;
  const grams = gramsFor(line, f.each) ?? 100;
  return { line, name: f.name, grams, totals: scale(f.per100, grams), per100: f.per100, source: 'built-in' };
}

export function resolveFood(line: ParsedLine, food: Food, alts?: Food[]): Resolved {
  // "1 Warburtons bagel": the pack's serving, or else the usual size of that kind of food.
  const grams = gramsFor(line, food.servingG ?? matchGeneric(line.name)?.each) ?? 100;
  return {
    line,
    name: food.brand && !food.name.toLowerCase().includes(food.brand.toLowerCase()) ? `${food.brand} ${food.name}` : food.name,
    grams,
    totals: scale(food.per100, grams),
    per100: food.per100,
    source: 'open-food-facts',
    alts,
  };
}

export function sum(items: Totals[]): Totals {
  const t = items.reduce(
    (a, x) => ({ kcal: a.kcal + x.kcal, protein: a.protein + x.protein, carbs: a.carbs + x.carbs, fat: a.fat + x.fat }),
    {
      kcal: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    },
  );
  return { kcal: Math.round(t.kcal), protein: Math.round(t.protein), carbs: Math.round(t.carbs), fat: Math.round(t.fat) };
}

/** For naming a meal: products keep the words you typed ("Warburtons bagel"), not the pack's full title. */
export const nameParts = (items: Resolved[]) =>
  items
    .filter((i) => i.source !== 'unknown')
    .map((i) =>
      i.source === 'open-food-facts' || i.source === 'manual'
        ? { name: i.line.name.replace(/^(of\s+)/i, '').replace(/^./, (c) => c.toUpperCase()), keepCase: true }
        : { name: i.name },
    );

/** A short name for the meal from its first ingredients, e.g. "Chicken breast, rice & broccoli". */
export function mealName(items: { name: string; keepCase?: boolean }[]): string {
  const first = (s: string) => (s.split(',')[0] ?? s).replace(/\s*\(.*\)$/, '');
  const n = items.slice(0, 3).map((i, k) => (k === 0 || i.keepCase ? first(i.name) : first(i.name).toLowerCase()));
  return n.length <= 1 ? (n[0] ?? 'Meal') : `${n.slice(0, -1).join(', ')} & ${n[n.length - 1]}`;
}

/** A line nothing matched: kept at zero so you can see it and fix or remove it. */
export const unknown = (line: ParsedLine): Resolved => {
  const z = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  return { line, name: line.name, grams: line.grams ?? 0, totals: z, per100: z, source: 'unknown' };
};

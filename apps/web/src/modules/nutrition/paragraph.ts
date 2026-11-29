// Free-text meals: "For lunch I had 200g Tesco chicken breast, a Warburtons bagel with 30g
// Philadelphia light and 2 eggs." Splits the paragraph into items, turns number words into
// amounts, spots brands so those go to Open Food Facts first, and picks the closest product.

import { matchGeneric, parseLine, resolveFood, resolveGeneric, unknown, type ParsedLine, type Resolved } from './meal';
import type { Food } from './store';

/** UK supermarkets and brands Sam is likely to type. Lower case; matched as whole words. */
export const BRANDS = [
  'tesco', 'sainsburys', "sainsbury's", 'asda', 'aldi', 'lidl', 'morrisons', 'waitrose', 'm&s', 'marks and spencer', 'co-op', 'coop',
  'iceland', 'ocado', 'warburtons', 'hovis', 'kingsmill', 'new york bakery', 'philadelphia', 'heinz', 'muller', 'müller', 'fage',
  'alpro', 'oatly', 'arla', 'danone', 'activia', 'yeo valley', 'onken', 'ehrmann', 'lindahls', 'graze', 'nature valley', 'grenade',
  'myprotein', 'my protein', 'huel', 'fuel10k', 'quaker', 'kelloggs', "kellogg's", 'weetabix', 'nestle', 'lurpak', 'flora',
  'cathedral city', 'pilgrims choice', 'cadbury', 'walkers', 'pringles', 'doritos', 'mcvities', "mcvitie's", 'nakd', 'eat natural',
  'bens original', "ben's original", 'uncle bens', 'tilda', 'napolina', 'dolmio', 'old el paso', 'innocent', 'tropicana', 'richmond',
  'birds eye', 'young\'s', 'youngs', 'john west', 'princes', 'linda mccartney', 'quorn', 'pip & nut', 'whole earth', 'skippy',
  'bonne maman', 'nutella', 'jordans', 'dorset cereals', 'special k', 'nando\'s', 'nandos', 'greggs', 'pret', 'subway', 'mcdonalds',
  "mcdonald's", 'costa', 'starbucks', 'wagamama', 'itsu', 'leon', 'boost', 'monster', 'red bull', 'lucozade', 'robinsons', 'yazoo',
  'frijj', 'surf', 'bol', 'gu', 'magnum', 'ben & jerrys', "ben & jerry's", 'halo top', 'oykos', 'skyr', 'light & free',
];

const BRAND_RE = new RegExp(
  `(^|[^a-z0-9])(${[...BRANDS]
    .sort((a, b) => b.length - a.length)
    .map((b) => b.replace(/[.*+?^${}()|[\]\\&']/g, (c) => (c === "'" ? "'?" : `\\${c}`)))
    .join('|')})(?=$|[^a-z0-9])`,
  'i',
);

const BRAND_RE_ALL = new RegExp(BRAND_RE.source, 'gi');

/** The brand named in `s`, if any. */
export function findBrand(s: string): string | undefined {
  return s.match(BRAND_RE)?.[2]?.toLowerCase();
}

const NUMBER_WORDS: Record<string, string> = {
  a: '1', an: '1', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  ten: '10', eleven: '11', twelve: '12', half: '0.5', 'a half': '0.5', 'half a': '0.5', 'half an': '0.5', 'a couple of': '2',
  'a couple': '2', couple: '2', 'a few': '3', few: '3', 'a dozen': '12', dozen: '12',
};
const NUM_WORD_RE = new RegExp(
  `^(${Object.keys(NUMBER_WORDS)
    .sort((a, b) => b.length - a.length)
    .join('|')})\\s+(of\\s+)?`,
  'i',
);

/** Words that start a quantity, so "and"/"with" before them begins a new item. */
const QTY_START = /^(\d|½|¼|¾|(a|an|one|two|three|four|five|six|seven|eight|nine|ten|half|some|couple|few|handful|dozen)\b)/i;

const FILLER =
  /^(and|with|plus|then|also|alongside|on top|topped with|i had|i ate|i've had|ive had|had|ate|for (breakfast|lunch|dinner|tea|supper|a snack|snack|pudding|dessert),?|breakfast was|lunch was|dinner was|some|about|around|roughly|approx\.?|approximately|like|~)\s+/i;

function tidy(s: string): string {
  let t = s
    .trim()
    .replace(/^[-•*]\s*/, '')
    .replace(/[.!?]+$/, '')
    .trim();
  for (let prev = ''; prev !== t; ) {
    prev = t;
    t = t.replace(FILLER, '').trim();
  }
  // "half an avocado" → "0.5 avocado", "a bagel" → "1 bagel"
  t = t.replace(NUM_WORD_RE, (_m, w: string) => `${NUMBER_WORDS[w.toLowerCase()]} `);
  return t.trim();
}

/** Split on "and"/"with"/"plus"/"&" only where a new food starts, so "salt and vinegar crisps" stays whole. */
function splitJoins(part: string): string[] {
  const join = /\s+(and|with|plus|&|then|on|alongside)\s+/gi;
  const out: string[] = [];
  let start = 0;
  for (const m of part.matchAll(join)) {
    const left = part.slice(start, m.index);
    const right = part.slice(m.index! + m[0].length);
    const isOn = m[1]!.toLowerCase() === 'on';
    const qty = QTY_START.test(right.trim());
    // "chicken and rice": both sides are foods on their own, and together they aren't one food.
    const bothFoods = !isOn && !!matchGeneric(left) && !!matchGeneric(right.split(/\s+(?:and|with|plus|&)\s+/i)[0]!);
    // "beans on toast", "peanut butter on 2 slices of toast"
    const onFood = isOn && !!matchGeneric(right.split(/\s+(?:and|with|plus|&)\s+/i)[0]!);
    if (qty || bothFoods || onFood) {
      out.push(left);
      start = m.index! + m[0].length;
    }
  }
  out.push(part.slice(start));
  return out;
}

/** One paragraph (or a list, one per line) into separate ingredient phrases. */
export function splitMeal(text: string): string[] {
  // Keep brand names like "Ben & Jerry's" and "Marks and Spencer" in one piece while splitting.
  const masked = text.replace(BRAND_RE_ALL, (m) => m.replace(/\s+(and|&)\s+/gi, (j) => j.replace(/\s/g, '\u0001')));
  return masked
    .split(/\n|;|\+|(?<!\d),|,(?!\d)|\.\s+(?=[A-Za-z0-9])/)
    .flatMap(splitJoins)
    .map((s) => tidy(s.replace(/\u0001/g, ' ')))
    .filter((s) => s.length > 1 && !/^(and|with|plus|then|also|for)$/i.test(s));
}

/** Words that describe the amount, not the food: dropped before searching. */
const STOP = new Set([
  'of', 'a', 'an', 'the', 'some', 'slice', 'slices', 'piece', 'pieces', 'portion', 'portions', 'serving', 'servings', 'pack', 'packet',
  'bag', 'tin', 'can', 'pot', 'bowl', 'plate', 'bar', 'bottle', 'glass', 'mug', 'cup', 'my', 'x', 'roughly', 'about', 'and', 'with',
]);
const tokens = (s: string) =>
  s
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9%& ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w));

/** The words to send to Open Food Facts for a line, e.g. "2 slices of Warburtons toastie" → "warburtons toastie". */
export const searchQuery = (line: ParsedLine) => tokens(line.name).join(' ');

/**
 * Score Open Food Facts results against what was typed: the share of typed words found in the
 * product's name and brand, with a bonus when the brand matches. Best first; weak matches dropped.
 */
export function rankFoods(query: string, foods: Food[], brand = findBrand(query)): Food[] {
  const q = tokens(query).map((w) => w.replace(/s$/, ''));
  if (!q.length) return [];
  const scored = foods.map((f, i) => {
    const hay = ` ${tokens(`${f.name} ${f.brand ?? ''}`)
      .map((w) => w.replace(/s$/, ''))
      .join(' ')} `;
    const hit = q.filter((w) => hay.includes(` ${w} `) || hay.includes(` ${w}`)).length / q.length;
    const brandHit = brand && tokens(`${f.brand ?? ''} ${f.name}`).join(' ').includes(tokens(brand).join(' ')) ? 0.35 : 0;
    // Short names are usually the plain product rather than a variant; keep the API's order as a tie-break.
    const extra = Math.max(0, tokens(f.name).length - q.length) * 0.02;
    return { f, score: hit + brandHit - extra - i * 0.001 };
  });
  return scored
    .filter((s) => s.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .map((s) => s.f);
}

/**
 * Work out one phrase. Branded items go to Open Food Facts first (the built-in table only knows
 * generic foods); everything else uses the built-in table and only searches when it isn't there.
 */
export async function resolvePhrase(phrase: string, search: (q: string) => Promise<Food[]>): Promise<Resolved | null> {
  const line = parseLine(phrase);
  if (!line) return null;
  const brand = findBrand(line.name);
  const generic = resolveGeneric(line);
  if (generic && !brand) return generic;
  const q = searchQuery(line);
  let found: Food[] = [];
  try {
    found = q.length > 1 ? rankFoods(q, await search(q), brand) : [];
  } catch {
    // Offline or the database is down: fall back to the built-in values.
  }
  if (found[0]) return resolveFood(line, found[0], found.slice(1, 6));
  if (generic) return { ...generic, note: `Typical values: couldn't find the ${titleCase(brand!)} product` };
  return unknown(line);
}

const titleCase = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** Work out a whole paragraph, keeping the order it was typed in. */
export async function resolveMeal(text: string, search: (q: string) => Promise<Food[]>): Promise<Resolved[]> {
  const out = await Promise.all(splitMeal(text).map((p) => resolvePhrase(p, search)));
  return out.filter((r): r is Resolved => r !== null);
}


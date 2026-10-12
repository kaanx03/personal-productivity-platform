import { microsFromOff, type Micros } from './micros';
import type { MealEntry, MealMap, MealSlot } from './types';

/**
 * Foods: found, weighed, and turned into what was eaten.
 *
 * Two places a food comes from. The USDA's FoodData Central, kept in the app
 * (`assets/foods.json`, built by `pnpm foods`): about 13,000 foods as bought and as eaten,
 * public domain, searched here with nothing leaving the computer. And Open Food Facts,
 * online, for packaged products by brand (`lib/openFoodFacts.ts`); only the words searched
 * go out. Every value is per 100 g; a measure says how many grams it is.
 */

/** A household measure: "1 large", "1 cup, chopped", and its weight in grams. */
export type Measure = { label: string; grams: number };

export type Food = {
  /** `usda:<FoodData Central id>` or `off:<barcode>`. */
  id: string;
  name: string;
  brand?: string;
  /** Per 100 g. */
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  measures: Measure[];
  /**
   * Its vitamins and minerals, per 100 g, when they came with it (a product from Open Food
   * Facts). A kept food's are in a file of their own, read when it is opened (`useMicros`).
   */
  micros?: Micros;
};

/** The compact list `pnpm foods` writes: [id, name, kcal, protein, fat, carbs, measures?]. */
export type FoodRow = [number, string, number, number, number, number, [string, number][]?];

export const foodFromRow = ([id, name, kcal, protein, fat, carbs, measures]: FoodRow): Food => ({
  id: `usda:${id}`,
  name,
  kcal,
  protein,
  fat,
  carbs,
  measures: (measures ?? []).map(([label, grams]) => ({ label, grams })),
});

/** Lower case, accents gone, anything not a letter or digit a space. */
const fold = (s: string): string =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export type SearchIndex = { food: Food; words: string[]; head: string }[];

/** The list made searchable once: each name's words, and its first part ("Egg, whole" → egg). */
export const indexFoods = (foods: readonly Food[]): SearchIndex =>
  foods.map((food) => {
    const folded = fold(food.name);
    return { food, words: folded.split(' '), head: fold(food.name.split(',')[0]) };
  });

/**
 * The foods whose names hold every word typed, each as the start of a word ("chick bre"
 * finds "Chicken breast"; "egg" finds "Eggs"), best first: a name whose first part is
 * what was typed ("Egg, whole, raw" for "egg"), then one that begins with it, then the
 * shorter names, which are the plainer foods ("Banana, raw" before "Banana split").
 */
export function searchFoods(index: SearchIndex, query: string, limit = 40): Food[] {
  const q = fold(query);
  if (!q) return [];
  const terms = q.split(' ');
  const scored: { food: Food; score: number }[] = [];
  for (const item of index) {
    if (!terms.every((t) => item.words.some((w) => w.startsWith(t)))) continue;
    const head = item.head === q || item.head === `${q}s` ? 0 : item.head.startsWith(q) ? 1 : 2;
    const first = item.words[0].startsWith(terms[0]) ? 0 : 1;
    scored.push({ food: item.food, score: head * 1000 + first * 500 + item.words.length });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.food.name.length - b.food.name.length)
    .slice(0, limit)
    .map((s) => s.food);
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
};

const round1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * A product from Open Food Facts as a food, or null when it does not say its calories.
 * Energy in kilojoules only is turned into kilocalories (4.184 to one); a serving that says
 * its grams becomes a measure.
 */
export function foodFromOff(p: unknown): Food | null {
  if (!p || typeof p !== 'object') return null;
  const r = p as Record<string, unknown>;
  const n = (r.nutriments ?? {}) as Record<string, unknown>;
  const kj = num(n['energy-kj_100g'] ?? n.energy_100g);
  const kcal = num(n['energy-kcal_100g']) ?? (kj !== null ? kj / 4.184 : null);
  const name = typeof r.product_name === 'string' ? r.product_name.trim() : '';
  const code = typeof r.code === 'string' ? r.code : '';
  if (kcal === null || !name || !code) return null;
  const brands = Array.isArray(r.brands) ? r.brands.join(', ') : r.brands;
  const brand = typeof brands === 'string' ? brands.split(',')[0].trim() : '';
  const serving = num(r.serving_quantity);
  const servingLabel = typeof r.serving_size === 'string' ? r.serving_size.trim() : '';
  const micros = microsFromOff(n);
  return {
    id: `off:${code}`,
    name,
    ...(brand ? { brand } : {}),
    kcal: Math.round(kcal),
    protein: round1(num(n.proteins_100g) ?? 0),
    fat: round1(num(n.fat_100g) ?? 0),
    carbs: round1(num(n.carbohydrates_100g) ?? 0),
    measures:
      serving && serving > 0 ? [{ label: servingLabel || `${serving} g`, grams: serving }] : [],
    ...(Object.keys(micros).length ? { micros } : {}),
  };
}

/** What `grams` of a food comes to: whole kilocalories, grams to a tenth. */
export function amountOf(
  food: Pick<Food, 'kcal' | 'protein' | 'fat' | 'carbs'>,
  grams: number,
): { kcal: number; protein: number; fat: number; carbs: number } {
  const f = Math.max(0, grams) / 100;
  return {
    kcal: Math.round(food.kcal * f),
    protein: round1(food.protein * f),
    fat: round1(food.fat * f),
    carbs: round1(food.carbs * f),
  };
}

/** The meal a time of day most likely is: breakfast before 11, lunch to 16, dinner to 21. */
export function slotAt(hour: number): MealSlot {
  if (hour >= 4 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 16 && hour < 21) return 'dinner';
  return 'snack';
}

/** An entry's meal: an older entry, from before meals, sits under Snacks. */
export const slotOf = (e: MealEntry): MealSlot => e.slot ?? 'snack';

/**
 * Foods eaten lately, newest first, each once (by its food, else its name), as they were
 * last eaten: to add again in one press. Quick adds, which name nothing, are left out.
 */
export function recentEntries(meals: MealMap, limit = 8): MealEntry[] {
  const out: MealEntry[] = [];
  const seen = new Set<string>();
  for (const key of Object.keys(meals).sort().reverse()) {
    for (const e of [...meals[key]].reverse()) {
      const id = e.food ?? e.label.trim().toLowerCase();
      if (!e.label.trim() || seen.has(id)) continue;
      seen.add(id);
      out.push(e);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

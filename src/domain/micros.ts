/**
 * The vitamins and minerals in a food, beyond its calories and three macros (the owner
 * wanted magnesium, B12 and the like shown, October 2026).
 *
 * Every figure is per 100 g, in the unit the USDA gives it: grams for fibre, sugar and
 * saturated fat, milligrams or micrograms for the rest. The daily values are the US FDA's
 * for an adult (the ones on a Nutrition Facts label), so a percentage reads as a label's
 * does. Sugar has none: the FDA's 50 g is for added sugar, and these are all sugars.
 */

export type MicroGroup = 'vitamin' | 'mineral' | 'extra';
export type MicroUnit = 'g' | 'mg' | 'µg';

/** In the order `pnpm foods` writes them; `food-micros.json` names the order as `keys`. */
export const MICROS = [
  { key: 'fiber', unit: 'g', dv: 28, group: 'extra' },
  { key: 'sugar', unit: 'g', dv: null, group: 'extra' },
  { key: 'saturated', unit: 'g', dv: 20, group: 'extra' },
  { key: 'sodium', unit: 'mg', dv: 2300, group: 'mineral' },
  { key: 'potassium', unit: 'mg', dv: 4700, group: 'mineral' },
  { key: 'calcium', unit: 'mg', dv: 1300, group: 'mineral' },
  { key: 'iron', unit: 'mg', dv: 18, group: 'mineral' },
  { key: 'magnesium', unit: 'mg', dv: 420, group: 'mineral' },
  { key: 'zinc', unit: 'mg', dv: 11, group: 'mineral' },
  { key: 'vitaminA', unit: 'µg', dv: 900, group: 'vitamin' },
  { key: 'vitaminC', unit: 'mg', dv: 90, group: 'vitamin' },
  { key: 'vitaminD', unit: 'µg', dv: 20, group: 'vitamin' },
  { key: 'vitaminE', unit: 'mg', dv: 15, group: 'vitamin' },
  { key: 'vitaminK', unit: 'µg', dv: 120, group: 'vitamin' },
  { key: 'b6', unit: 'mg', dv: 1.7, group: 'vitamin' },
  { key: 'folate', unit: 'µg', dv: 400, group: 'vitamin' },
  { key: 'b12', unit: 'µg', dv: 2.4, group: 'vitamin' },
] as const satisfies readonly {
  key: string;
  unit: MicroUnit;
  dv: number | null;
  group: MicroGroup;
}[];

export type MicroKey = (typeof MICROS)[number]['key'];

/** A food's vitamins and minerals per 100 g; a missing one is not known, not nought. */
export type Micros = Partial<Record<MicroKey, number>>;

const clean = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
};

/** One food's row from `food-micros.json`, read by the file's own `keys`. */
export function microsFromRow(keys: readonly string[], row: readonly (number | null)[]): Micros {
  const out: Micros = {};
  keys.forEach((key, i) => {
    const v = clean(row[i]);
    if (v !== null && MICROS.some((m) => m.key === key)) out[key as MicroKey] = v;
  });
  return out;
}

/**
 * Open Food Facts gives every `_100g` figure in grams; each is turned into the unit used
 * here. Its key for a nutrient, and how many of our unit make one of its grams.
 */
const OFF: Record<MicroKey, [string, number]> = {
  fiber: ['fiber_100g', 1],
  sugar: ['sugars_100g', 1],
  saturated: ['saturated-fat_100g', 1],
  sodium: ['sodium_100g', 1e3],
  potassium: ['potassium_100g', 1e3],
  calcium: ['calcium_100g', 1e3],
  iron: ['iron_100g', 1e3],
  magnesium: ['magnesium_100g', 1e3],
  zinc: ['zinc_100g', 1e3],
  vitaminA: ['vitamin-a_100g', 1e6],
  vitaminC: ['vitamin-c_100g', 1e3],
  vitaminD: ['vitamin-d_100g', 1e6],
  vitaminE: ['vitamin-e_100g', 1e3],
  vitaminK: ['vitamin-k_100g', 1e6],
  b6: ['vitamin-b6_100g', 1e3],
  folate: ['vitamin-b9_100g', 1e6],
  b12: ['vitamin-b12_100g', 1e6],
};

/**
 * A product's vitamins and minerals from Open Food Facts' `nutriments`. Anything more than
 * a hundred grams in a hundred is a typing slip on the product page, and is left out.
 */
export function microsFromOff(nutriments: Record<string, unknown>): Micros {
  const out: Micros = {};
  for (const m of MICROS) {
    const [field, factor] = OFF[m.key];
    const grams = clean(nutriments[field]);
    if (grams === null || grams > 100) continue;
    out[m.key] = round(grams * factor);
  }
  return out;
}

/** Two decimals below one (B12 in µg), one below a hundred, whole above. */
export const round = (v: number): number =>
  v >= 100 ? Math.round(v) : v >= 1 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100;

export type MicroAmount = {
  key: MicroKey;
  unit: MicroUnit;
  group: MicroGroup;
  amount: number;
  /** Of the adult daily value, whole; null where there is none. */
  pct: number | null;
};

/**
 * What `grams` of a food holds: each known vitamin and mineral that is there at all, in the
 * order of `MICROS`. A trace that rounds to nothing is left out, as a label leaves it.
 */
export function microsFor(micros: Micros, grams: number): MicroAmount[] {
  const f = Math.max(0, grams) / 100;
  const out: MicroAmount[] = [];
  for (const m of MICROS) {
    const per100 = micros[m.key];
    if (per100 === undefined) continue;
    const amount = round(per100 * f);
    if (amount <= 0) continue;
    out.push({
      key: m.key,
      unit: m.unit,
      group: m.group,
      amount,
      pct: m.dv ? Math.round((amount / m.dv) * 100) : null,
    });
  }
  return out;
}

/**
 * A figure as it is shown: as many decimals as `round` keeps and no trailing nought
 * ("0.89", "29", "1.3"). `num` keeps one at most, which turned B12's 0.89 µg into 0.9.
 */
export const microText = (v: number): string =>
  MICRO_DIGITS[v >= 100 ? 0 : v >= 1 ? 1 : 2].format(v);

/** Made once, one per precision: a formatter built per figure is slow on a phone. */
const MICRO_DIGITS = [0, 1, 2].map(
  (d) => new Intl.NumberFormat('en-US', { maximumFractionDigits: d }),
);

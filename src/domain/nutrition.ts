import { addDays, dkey } from './dates';
import { weekStart } from './focus';
import type { MealEntry, MealMap, WeightMap } from './types';

/**
 * Calories and weight.
 *
 * Both are logs, not habits: there is no streak and no ramp here. Eating has a daily goal,
 * split into protein, fat and carbohydrate (`macroTargets` in `plan.ts`), but a day short
 * of it is not a red day — the number is the number, and the judgement is the user's.
 *
 * Calories burned are no longer counted (the owner's call, October 2026): what a day burns
 * cannot be known well enough to be worth the logging. An older record's burns stay in it
 * (`burned`), unshown.
 */

/** One entry: whole calories, and never a day's worth of typing slips. */
export const KCAL_ENTRY_LIMITS = { min: 1, max: 5000 } as const;

/** Most grams of one food in one entry: a kilo and a half. */
export const GRAMS_LIMITS = { min: 1, max: 1500 } as const;

export type KcalDay = {
  key: string;
  date: Date;
  eaten: number;
  current: boolean;
  future: boolean;
};

/** The seven days of the week `today` falls in, Monday first: what was eaten. */
export function kcalWeek(meals: MealMap, today: Date): KcalDay[] {
  const start = weekStart(today);
  const todayKey = dkey(today);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const key = dkey(date);
    return {
      key,
      date,
      eaten: kcalOn(meals, key),
      current: key === todayKey,
      future: key > todayKey,
    };
  });
}

/** Calories and grams of protein, fat and carbohydrate. */
export type Totals = { kcal: number; protein: number; fat: number; carbs: number };

/**
 * What a list of entries comes to. A quick add, or an entry from before foods were weighed,
 * counts its calories and nothing toward the grams: they were never known.
 */
export function totalsOf(entries: readonly MealEntry[]): Totals {
  const t = { kcal: 0, protein: 0, fat: 0, carbs: 0 };
  for (const e of entries) {
    t.kcal += Number.isFinite(e.kcal) ? e.kcal : 0;
    t.protein += e.protein ?? 0;
    t.fat += e.fat ?? 0;
    t.carbs += e.carbs ?? 0;
  }
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return { kcal: Math.round(t.kcal), protein: r1(t.protein), fat: r1(t.fat), carbs: r1(t.carbs) };
}

/** The average eaten over the days of a week that have anything logged. */
export function eatenAverage(days: KcalDay[]): number {
  const logged = days.filter((d) => d.eaten > 0);
  return logged.length ? Math.round(logged.reduce((n, d) => n + d.eaten, 0) / logged.length) : 0;
}

export const mealTotal = (entries: MealEntry[]): number =>
  entries.reduce((sum, e) => sum + (Number.isFinite(e.kcal) ? e.kcal : 0), 0);

export const mealsOn = (meals: MealMap, key: string): MealEntry[] => meals[key] ?? [];

export const kcalOn = (meals: MealMap, key: string): number => mealTotal(mealsOn(meals, key));

/**
 * How far a day has come toward a goal, calories or grams. `filled` is the bar, 0 to 1 and
 * full at the goal; `toGo` is what is still short of it and `over` what is past it, so at
 * most one of them is ever non-zero.
 *
 * Eating is a goal to reach, not an allowance to stay under: this replaced a single target
 * that a burn was netted against, which read "1,000 over" on a day of simply eating.
 */
export function kcalGoal(
  value: number,
  target: number,
): { filled: number; toGo: number; over: number } {
  const v = Math.max(0, value);
  return {
    filled: target > 0 ? Math.min(1, v / target) : 0,
    toGo: Math.max(0, target - v),
    over: Math.max(0, v - target),
  };
}

export type WeightPoint = { key: string; date: Date; kg: number };

/**
 * The weigh-ins from the last `days` days, oldest first.
 *
 * Only the days actually weighed: nobody steps on a scale every morning, and carrying the
 * last reading forward would draw a flat line through a week of not knowing.
 */
export function weightSeries(weights: WeightMap, today: Date, days = 30): WeightPoint[] {
  const out: WeightPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    const key = dkey(date);
    const kg = weights[key];
    if (typeof kg === 'number' && Number.isFinite(kg)) out.push({ key, date, kg });
  }
  return out;
}

export const latestWeight = (series: WeightPoint[]): WeightPoint | undefined =>
  series[series.length - 1];

/**
 * How much the weight has moved across the series — last minus first.
 *
 * Undefined rather than zero when there is only one reading: "no change" and "nothing to
 * compare against" are different answers, and the second one should not look like progress.
 */
export function weightChange(series: WeightPoint[]): number | undefined {
  if (series.length < 2) return undefined;
  return series[series.length - 1].kg - series[0].kg;
}

/** The range to plot, padded so a flat-ish series is not drawn as a jagged cliff. */
export function weightBounds(series: WeightPoint[]): { min: number; max: number } {
  if (!series.length) return { min: 0, max: 1 };
  const values = series.map((p) => p.kg);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  // At least a 2 kg window: a 300 g wobble across a month is noise, and stretching it to
  // fill the card would turn noise into a story.
  const pad = Math.max(1, (hi - lo) * 0.25);
  return { min: lo - pad, max: hi + pad };
}

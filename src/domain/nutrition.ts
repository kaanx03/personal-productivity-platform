import { addDays, dkey } from './dates';
import type { BurnMap, MealEntry, MealMap, WeightMap } from './types';

/**
 * Calories and weight.
 *
 * Both are logs, not habits: there is no streak and no ramp here. Calories eaten and burned
 * each have a daily goal, but a day short of one is not a red day — the number is the
 * number, and the judgement is the user's.
 */

export const mealTotal = (entries: MealEntry[]): number =>
  entries.reduce((sum, e) => sum + (Number.isFinite(e.kcal) ? e.kcal : 0), 0);

export const mealsOn = (meals: MealMap, key: string): MealEntry[] => meals[key] ?? [];

export const kcalOn = (meals: MealMap, key: string): number => mealTotal(mealsOn(meals, key));

/** Calories burned: the same shape as meals, so the same sum. */
export const burnedOn = (burned: BurnMap, key: string): number => mealTotal(burned[key] ?? []);

/** Eaten minus burned — what the day actually came to. */
export const netKcal = (meals: MealMap, burned: BurnMap, key: string): number =>
  kcalOn(meals, key) - burnedOn(burned, key);

/**
 * How far a day has come toward a calorie goal — eating and burning each have their own,
 * counted separately. `filled` is the bar, 0 to 1 and full at the goal; `toGo` is what is
 * still short of it and `over` what is past it, so at most one of them is ever non-zero.
 *
 * Eating is a goal to reach, not an allowance to stay under: this replaced a single target
 * that the burn was netted against, which read "1,000 over" on a day of simply eating.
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

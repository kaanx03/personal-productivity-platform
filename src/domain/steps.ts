import { addDays, dkey } from './dates';
import { weekStart } from './focus';
import { habitsLinkedTo, linkOf } from './links';
import type { Habit, LogMap, StepsMap } from './types';

/**
 * Steps walked, one count a day.
 *
 * A total the phone or the watch already counted, typed in once — so a day's count is set,
 * not added to, and typing it again corrects it. A log, not a habit: no ramp here. A habit
 * counted in steps reads this (`links.ts`), so the Walk card and the Gym page never ask
 * for the same number twice.
 */

/** Whole steps only; more than a hundred thousand in a day is a typing slip. */
export const STEPS_LIMITS = { min: 0, max: 100_000 } as const;

/** A count as it may be kept: a whole number in the limits, anything else as 0. */
export const cleanSteps = (n: number): number =>
  Number.isFinite(n)
    ? Math.round(Math.min(STEPS_LIMITS.max, Math.max(STEPS_LIMITS.min, n)))
    : STEPS_LIMITS.min;

export const stepsOn = (steps: StepsMap, key: string): number => steps[key] ?? 0;

/**
 * The steps as the Gym page should see them: the counts kept, with a steps habit's own
 * entry for a day folded in where it is larger — the other half of `effectiveLogs`, which
 * shows the habit the larger of the two. A walk habit's count typed before it read the
 * page, or set on its card before its card wrote the page, was on Today and nowhere on Gym
 * (the owner: "it says it counts the steps, but Gym should go up with it"). Now both show
 * one number. A view: the stored counts are not touched. The same object comes back when
 * nothing is folded in.
 */
export function effectiveSteps(steps: StepsMap, logs: LogMap, habits: readonly Habit[]): StepsMap {
  const walks = habits.filter((h) => linkOf(h) === 'steps');
  if (!walks.length) return steps;
  let out: StepsMap | null = null;
  for (const [key, day] of Object.entries(logs)) {
    for (const h of walks) {
      const manual = cleanSteps(day?.[h.id] ?? 0);
      if (manual > ((out ?? steps)[key] ?? 0)) (out ??= { ...steps })[key] = manual;
    }
  }
  return out ?? steps;
}

export type StepsDay = {
  key: string;
  date: Date;
  count: number;
  current: boolean;
  /** Later this week — empty because it has not happened, not because it was missed. */
  future: boolean;
};

/** The seven days of the week `today` falls in, Monday first. */
export function stepsWeek(steps: StepsMap, today: Date): StepsDay[] {
  const start = weekStart(today);
  const todayKey = dkey(today);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const key = dkey(date);
    return {
      key,
      date,
      count: stepsOn(steps, key),
      current: key === todayKey,
      future: key > todayKey,
    };
  });
}

/** The days of a week that have a count — what an average is taken over. */
export function stepsAverage(days: StepsDay[]): number {
  const counted = days.filter((d) => d.count > 0);
  return counted.length ? Math.round(counted.reduce((n, d) => n + d.count, 0) / counted.length) : 0;
}

/**
 * The day's step goal, if there is one: the largest target among the habits counted in
 * steps. The page has no goal of its own — the habit is the goal.
 */
export function stepsGoal(habits: readonly Habit[]): number | null {
  const targets = habitsLinkedTo(habits, 'steps').map((h) => h.target);
  return targets.length ? Math.max(...targets) : null;
}

/** The kept counts, read back safely: whole, in the limits, by a real day key. */
export function normalizeSteps(raw: unknown): StepsMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: StepsMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || typeof v !== 'number' || !Number.isFinite(v)) continue;
    const n = cleanSteps(v);
    if (n > 0) out[k] = n;
  }
  return out;
}

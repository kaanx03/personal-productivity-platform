import { addDays, dkey, pkey } from './dates';
import type { Habit, LogMap, Weekday } from './types';

/**
 * Ported verbatim from the original prototype (`aura-design.html`, now only in git history).
 * The quirks are load-bearing — read the comments before "simplifying" any of these.
 *
 * Every function takes `today` explicitly so it stays pure and testable.
 */

/** Guard against a runaway loop on corrupt data. Matches the prototype. */
const MAX_LOOKBACK = 800;

/** `isSched` — scheduled on this weekday, and not before the habit existed. */
export const isScheduled = (habit: Habit, date: Date): boolean =>
  habit.days.includes(date.getDay() as Weekday) && dkey(date) >= habit.created;

/** `val` — logged value, 0 when nothing is logged. */
export const habitValue = (logs: LogMap, habit: Habit, dateKey: string): number =>
  logs[dateKey]?.[habit.id] || 0;

/** `done` — the target has been reached. */
export const isDone = (logs: LogMap, habit: Habit, dateKey: string): boolean =>
  habitValue(logs, habit, dateKey) >= habit.target;

/**
 * `hStreak` — consecutive scheduled days completed, counting back from today.
 *
 * If today is not done yet the count starts at yesterday, so an unfinished day does not
 * zero out a live streak. Unscheduled days are skipped rather than breaking the run.
 */
export function streak(logs: LogMap, habit: Habit, today: Date): number {
  let d = today;
  let n = 0;
  if (!isDone(logs, habit, dkey(d))) d = addDays(d, -1);
  for (let i = 0; i < MAX_LOOKBACK && dkey(d) >= habit.created; i++, d = addDays(d, -1)) {
    if (!isScheduled(habit, d)) continue;
    if (isDone(logs, habit, dkey(d))) n++;
    else break;
  }
  return n;
}

/**
 * `hBest` — longest run of completed scheduled days since the habit was created.
 *
 * Today never breaks the run: an unfinished today is not yet a miss.
 */
export function bestStreak(logs: LogMap, habit: Habit, today: Date): number {
  let best = 0;
  let current = 0;
  const todayKey = dkey(today);
  for (let d = pkey(habit.created); d <= today; d = addDays(d, 1)) {
    if (!isScheduled(habit, d)) continue;
    if (isDone(logs, habit, dkey(d))) {
      current++;
      best = Math.max(best, current);
    } else if (dkey(d) !== todayKey) {
      current = 0;
    }
  }
  return best;
}

/** `hRate` — percent of scheduled days completed over the last `days` days, today included. */
export function rate(logs: LogMap, habit: Habit, today: Date, days = 30): number {
  let scheduled = 0;
  let completed = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(today, -i);
    if (!isScheduled(habit, d)) continue;
    scheduled++;
    if (isDone(logs, habit, dkey(d))) completed++;
  }
  return scheduled ? Math.round((completed / scheduled) * 100) : 0;
}

/**
 * `ratio` — fraction of that day's scheduled habits that were completed.
 * `null` means nothing was scheduled, which is different from "scheduled and all missed".
 */
export function dayRatio(logs: LogMap, habits: Habit[], date: Date): number | null {
  const scheduled = habits.filter((h) => isScheduled(h, date));
  if (!scheduled.length) return null;
  const k = dkey(date);
  return scheduled.filter((h) => isDone(logs, h, k)).length / scheduled.length;
}

/** A day counts toward the consistency streak at or above this completion ratio. */
const CONSISTENCY_THRESHOLD = 0.75;

/**
 * `consistency` — the run of days at or above 75% completion.
 *
 * As with `streak`, a today that has not yet cleared the threshold does not break the run.
 * Days with nothing scheduled are skipped; the walk stops once it is past every habit's
 * creation date.
 */
export function consistency(
  logs: LogMap,
  habits: Habit[],
  today: Date,
): { current: number; best: number } {
  let current = 0;
  let d = today;
  if ((dayRatio(logs, habits, today) ?? 0) < CONSISTENCY_THRESHOLD) d = addDays(today, -1);
  for (let i = 0; i < MAX_LOOKBACK; i++, d = addDays(d, -1)) {
    const r = dayRatio(logs, habits, d);
    if (r === null) {
      // Nothing scheduled. Keep walking, unless we are now before every habit existed.
      if (!habits.some((h) => dkey(d) >= h.created)) break;
      continue;
    }
    if (r >= CONSISTENCY_THRESHOLD) current++;
    else break;
  }

  let best = 0;
  let run = 0;
  for (let i = MAX_LOOKBACK; i >= 0; i--) {
    const r = dayRatio(logs, habits, addDays(today, -i));
    if (r === null) continue;
    if (r >= CONSISTENCY_THRESHOLD) {
      run++;
      best = Math.max(best, run);
    } else if (i > 0) {
      run = 0;
    }
  }
  return { current, best: Math.max(best, current) };
}

/** `setVal` — clamp at zero and round to 2dp, the way the design file stores values. */
export const normalizeValue = (value: number): number => Math.max(0, Math.round(value * 100) / 100);

/** The largest target a habit may have — a hundred thousand steps, or anything short of it. */
export const TARGET_MAX = 100_000;

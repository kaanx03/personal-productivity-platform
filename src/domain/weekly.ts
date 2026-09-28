import { addDays, dkey } from './dates';
import { weekStart } from './focus';
import { isDone, isScheduled } from './habits';
import type { Habit, LogMap } from './types';

/**
 * "Times a week, any days" habits.
 *
 * A habit on set days is due on those days and missed if they pass. A weekly habit is due
 * `perWeek` times in each Monday-first week, on whichever days suit: the gym four times,
 * not "Monday, Tuesday, Thursday, Friday". It sits on the wall every day until the week's
 * number is reached, then steps aside for the rest of the week — except on a day it was
 * done, which keeps its earned card.
 *
 * Kept apart from `habits.ts` on purpose: those are ported one-to-one and their quirks are
 * load-bearing (CLAUDE.md, rule 4).
 */

export const PER_WEEK_LIMITS = { min: 1, max: 6 } as const;

export const isWeekly = (h: Pick<Habit, 'perWeek'>): boolean =>
  typeof h.perWeek === 'number' && h.perWeek >= PER_WEEK_LIMITS.min;

/** The seven days of the week `date` is in, Monday first, as keys. */
function weekKeys(date: Date): string[] {
  const start = weekStart(date);
  return Array.from({ length: 7 }, (_, i) => dkey(addDays(start, i)));
}

/**
 * Done days in the week `date` falls in, up to and including `date` — a later day of the
 * week has not happened when "so far" is asked on a Wednesday.
 */
export function weekDone(logs: LogMap, h: Habit, date: Date): number {
  const upTo = dkey(date);
  return weekKeys(date).filter((k) => k <= upTo && k >= h.created && isDone(logs, h, k)).length;
}

/** Whether that week reached the habit's number — by its last day, or already. */
export function weekMet(logs: LogMap, h: Habit, anyDayOfWeek: Date): boolean {
  const days = weekKeys(anyDayOfWeek);
  const done = days.filter((k) => k >= h.created && isDone(logs, h, k)).length;
  return done >= (h.perWeek ?? 7);
}

/**
 * Whether the habit belongs on the wall on `date`. Set-day habits keep their own rule
 * (the caller's `isScheduled`); a weekly one is there until its number is reached, and
 * after that only on a day it was done.
 */
export function showsOn(logs: LogMap, h: Habit, date: Date): boolean {
  if (dkey(date) < h.created) return false;
  if (!isWeekly(h)) return true;
  const key = dkey(date);
  if (isDone(logs, h, key)) return true;
  // Done days before today this week — today is still open.
  const before = weekKeys(date).filter(
    (k) => k < key && k >= h.created && isDone(logs, h, k),
  ).length;
  return before < (h.perWeek ?? 7);
}

/**
 * Consecutive weeks that reached the number, counting back from this one. The current
 * week counts once it is met; while it is still open it neither adds nor breaks the run,
 * the same courtesy `streak` gives an unfinished today. A week before the habit existed
 * ends the walk.
 */
export function weeklyStreak(logs: LogMap, h: Habit, today: Date): number {
  let n = 0;
  let week = weekStart(today);
  if (weekMet(logs, h, week)) n++;
  week = addDays(week, -7);
  // A week that ended before the habit was created cannot have been missed.
  for (let i = 0; i < 520 && dkey(addDays(week, 6)) >= h.created; i++, week = addDays(week, -7)) {
    if (weekMet(logs, h, week)) n++;
    else break;
  }
  return n;
}

/** Habits still in use — an archived one keeps its history but leaves every view of today. */
export const activeHabits = (habits: readonly Habit[]): Habit[] =>
  habits.filter((h) => !h.archived);

/**
 * Whether a habit is due on the wall on `date`: not archived, on one of its days, and — for
 * a weekly habit — still short of the week's number (or done that day).
 */
export const dueOn = (logs: LogMap, h: Habit, date: Date): boolean =>
  !h.archived && isScheduled(h, date) && showsOn(logs, h, date);

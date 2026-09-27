import { addDays, dkey } from './dates';
import type { FocusMap } from './types';

/**
 * Focus minutes, summed by day.
 *
 * This is deliberately not the habit ramp's business: focus time is a total, not progress
 * toward a goal, so nothing here returns a band or a colour. See CLAUDE.md — the ramp
 * belongs to habits.
 */

export const focusOn = (focus: FocusMap, key: string): number => focus[key] ?? 0;

/**
 * Monday of the week `d` falls in. The product shows weeks Monday-first (`WEEK`), and
 * `getDay()` counts from Sunday, hence the shift.
 */
export function weekStart(d: Date): Date {
  return addDays(d, -((d.getDay() + 6) % 7));
}

export type FocusDay = {
  key: string;
  date: Date;
  minutes: number;
  /** Today, so the chart can mark where "so far" ends. */
  current: boolean;
  /** Later this week — empty because it has not happened, not because it was missed. */
  future: boolean;
};

/** The seven days of the week `today` falls in, Monday first. */
export function focusWeek(focus: FocusMap, today: Date): FocusDay[] {
  const start = weekStart(today);
  const todayKey = dkey(today);

  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const key = dkey(date);
    return {
      key,
      date,
      minutes: focusOn(focus, key),
      current: key === todayKey,
      future: date.getTime() > today.getTime(),
    };
  });
}

export const focusTotal = (days: FocusDay[]): number => days.reduce((sum, d) => sum + d.minutes, 0);

/**
 * The daily average for the week so far.
 *
 * Divided by the days that have actually happened, not by seven: on a Tuesday, dividing
 * two days of work across a whole week reports a figure that is wrong in the direction
 * that discourages people.
 */
export function focusAverage(days: FocusDay[]): number {
  const elapsed = days.filter((d) => !d.future).length;
  return elapsed ? focusTotal(days) / elapsed : 0;
}

/** The tallest bar the chart has to draw, with a floor so an empty week is not a flat line. */
export const focusPeak = (days: FocusDay[], floor = 60): number =>
  Math.max(floor, ...days.map((d) => d.minutes));

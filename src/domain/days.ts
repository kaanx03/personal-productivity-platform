import { addDays, dkey, pkey } from './dates';
import { SCALE } from './scale';
import type { DayEntry, DayMap, DayRating } from './types';

/**
 * Closing the day: a rating out of five and a journal entry.
 *
 * The rating borrows the ramp's five colours — red, orange, yellow, green, deep green —
 * because it is the same sentence at a different scale: how close the day came to a good
 * one. Each step is named as well, so it never relies on colour alone.
 */

export const RATINGS: readonly DayRating[] = [1, 2, 3, 4, 5];

export const RATING_LABEL: Record<DayRating, string> = {
  1: 'Bad',
  2: 'Poor',
  3: 'Okay',
  4: 'Good',
  5: 'Great',
};

/** The ramp step a rating wears: 1 → red … 5 → deep green. */
export const ratingColor = (r: DayRating): string => SCALE[r].color;

/** Text that clears contrast on `ratingColor`. */
export const ratingOn = (r: DayRating): string => SCALE[r].on;

export const isRating = (n: unknown): n is DayRating =>
  typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5;

/** Around two hundred words is the aim; fewer than this and the day cannot be closed. */
export const JOURNAL_TARGET_WORDS = 200;
export const JOURNAL_MIN_WORDS = 150;

/** From this hour the day can be closed, and Today asks for it. */
export const DAY_CLOSE_HOUR = 20;

/**
 * Words, as a person would count them: runs of anything that has a letter or a digit in
 * it. Punctuation on its own is not a word, and neither is an emoji or a dash.
 */
export function wordCount(text: string): number {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export const canClose = (rating: DayRating | null, text: string): boolean =>
  rating !== null && wordCount(text) >= JOURNAL_MIN_WORDS;

export const isEvening = (now: Date): boolean => now.getHours() >= DAY_CLOSE_HOUR;

/**
 * The day that has to be closed before anything else, if any: yesterday, when it was left
 * open. Only from `since` onwards — the day the app was first used — so a fresh install
 * never demands an entry for a day it was not there for. Older gaps are not chased: a
 * week away should cost one entry on return, not seven.
 */
export function pendingDay(days: DayMap, today: Date, since: string): string | null {
  const y = dkey(addDays(today, -1));
  if (y < since) return null;
  return days[y] ? null : y;
}

export type RatedDay = { key: string; date: Date; rating?: DayRating; current: boolean };

/** The last `n` days, oldest first, ending today — rated or not. */
export function ratingSeries(days: DayMap, today: Date, n = 30): RatedDay[] {
  const todayKey = dkey(today);
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, i - (n - 1));
    const key = dkey(date);
    return { key, date, rating: days[key]?.rating, current: key === todayKey };
  });
}

export type RatingStats = {
  rated: number;
  /** Undefined when nothing is rated — an average of nothing is not zero. */
  average?: number;
  /** How many days got each rating, index 0 = rating 1. */
  counts: [number, number, number, number, number];
};

export function ratingStats(series: RatedDay[]): RatingStats {
  const counts: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  let sum = 0;
  let rated = 0;
  for (const d of series) {
    if (!d.rating) continue;
    counts[d.rating - 1] += 1;
    sum += d.rating;
    rated += 1;
  }
  return { rated, average: rated ? Math.round((sum / rated) * 10) / 10 : undefined, counts };
}

/** Every closed day, newest first. */
export function journalEntries(days: DayMap): { key: string; date: Date; entry: DayEntry }[] {
  return Object.keys(days)
    .filter((k) => isRating(days[k]?.rating))
    .sort((a, b) => (a < b ? 1 : -1))
    .map((key) => ({ key, date: pkey(key), entry: days[key] }));
}

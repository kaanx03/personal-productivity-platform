import { addDays as addDaysFns, format, startOfDay } from 'date-fns';
import { enUS } from 'date-fns/locale';

/** Milliseconds in a day. */
export const DAY = 86_400_000;

/**
 * Week order used everywhere in the UI: Monday first, Sunday last.
 * Values are JS `getDay()` indices (0 = Sunday … 6 = Saturday).
 */
export const WEEK = [1, 2, 3, 4, 5, 6, 0] as const;

const pad2 = (n: number): string => (n < 10 ? `0${n}` : String(n));

/**
 * Local calendar day key, `YYYY-MM-DD`. Never UTC — the user's day is what counts.
 *
 * Built by hand rather than with date-fns `format`: it is inside every walk through the
 * history (streaks, weeks, records, insights), and `format` parses its pattern on each
 * call — about 40 times slower. The output is the same; a test holds it to `format`.
 */
export const dkey = (d: Date): string =>
  `${String(d.getFullYear()).padStart(4, '0')}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** Parse a `YYYY-MM-DD` key back into a local midnight Date. */
export const pkey = (k: string): Date => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Today at local midnight. */
export const today = (): Date => startOfDay(new Date());

export const addDays = (d: Date, n: number): Date => addDaysFns(d, n);

/** A day a count can be put right on: its key, its date, and whether it is today. */
export type RecentDay = { key: string; date: Date; current: boolean };

/**
 * The last `n` days, oldest first, ending today: the days steps or a weight can be entered
 * for afterwards. A rolling week rather than this one, so the morning after a Sunday can
 * still put Sunday right (this week, on a Monday, is today alone).
 */
export function recentDays(today: Date, n = 7): RecentDay[] {
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, i - (n - 1));
    return { key: dkey(date), date, current: i === n - 1 };
  });
}

/** Whole days from `a` to `b` (`YYYY-MM-DD`); rounded, so a clock change cannot shift it. */
export const daysFrom = (a: string, b: string): number =>
  Math.round((pkey(b).getTime() - pkey(a).getTime()) / DAY);

/** `Monday, 26 September` — the header date. */
export const longDate = (d: Date): string => format(d, 'EEEE, d MMMM', { locale: enUS });

/** `26 Sep` — compact date for lists. */
export const shortDate = (ts: number): string => format(new Date(ts), 'd MMM', { locale: enUS });

/** `September 2026` — a calendar's month. */
export const monthYear = (d: Date): string => format(d, 'LLLL yyyy', { locale: enUS });

/** Which hero photograph the clock calls for. See images/README.md. */
export type TimeOfDay = 'morning' | 'daytime' | 'afternoon' | 'night';

export function timeOfDay(d: Date): TimeOfDay {
  const h = d.getHours();
  if (h >= 5 && h < 8) return 'morning';
  if (h >= 8 && h < 15) return 'daytime';
  if (h >= 15 && h < 19) return 'afternoon';
  return 'night';
}

export type DayPart = 'morning' | 'afternoon' | 'evening';

/**
 * Which greeting the hour calls for. Only three — "good night" is a goodbye, and the app
 * is opened after dark far more often than it is closed. The words are the interface's.
 */
export function dayPart(d: Date): DayPart {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  return 'evening';
}

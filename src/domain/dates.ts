import { addDays as addDaysFns, format, startOfDay } from 'date-fns';
import { enUS } from 'date-fns/locale';

/** Milliseconds in a day. */
export const DAY = 86_400_000;

/**
 * Week order used everywhere in the UI: Monday first, Sunday last.
 * Values are JS `getDay()` indices (0 = Sunday … 6 = Saturday).
 */
export const WEEK = [1, 2, 3, 4, 5, 6, 0] as const;

/** Local calendar day key, `YYYY-MM-DD`. Never UTC — the user's day is what counts. */
export const dkey = (d: Date): string => format(d, 'yyyy-MM-dd');

/** Parse a `YYYY-MM-DD` key back into a local midnight Date. */
export const pkey = (k: string): Date => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Today at local midnight. */
export const today = (): Date => startOfDay(new Date());

export const addDays = (d: Date, n: number): Date => addDaysFns(d, n);

/** `Monday, 26 September` — the header date. */
export const longDate = (d: Date): string => format(d, 'EEEE, d MMMM', { locale: enUS });

/** `26 Sep` — compact date for lists. */
export const shortDate = (ts: number): string => format(new Date(ts), 'd MMM', { locale: enUS });

/** Which hero photograph the clock calls for. See images/README.md. */
export type TimeOfDay = 'morning' | 'daytime' | 'afternoon' | 'night';

export function timeOfDay(d: Date): TimeOfDay {
  const h = d.getHours();
  if (h >= 5 && h < 8) return 'morning';
  if (h >= 8 && h < 15) return 'daytime';
  if (h >= 15 && h < 19) return 'afternoon';
  return 'night';
}

/**
 * The greeting on Today, by the hour. Only three — "good night" is a goodbye, and the app
 * is opened after dark far more often than it is closed.
 */
export function greeting(d: Date): string {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  return 'Good evening';
}

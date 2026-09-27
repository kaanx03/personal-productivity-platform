/**
 * Time as a single unit.
 *
 * Offering "minutes" and "hours" as separate choices forces a decision that does not
 * exist: a study goal is six hours, a stretch is ten minutes, and both are the same kind
 * of thing. So there is one unit — `time` — stored in minutes and displayed in whatever
 * reads naturally: `45m`, `1h 30m`, `6h`.
 */

export const TIME_UNIT = 'time';

export const isTimeUnit = (unit: string): boolean => unit.trim().toLowerCase() === TIME_UNIT;

/** `45m`, `1h 30m`, `6h`. Never `6h 0m`, and never `0h 45m`. */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m}m`;
  if (!m) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * One press of a time stepper. A quarter hour up to two hours, then half hours — the
 * granularity people actually plan in.
 */
export const timeIncrement = (minutes: number): number => (Math.abs(minutes) < 120 ? 15 : 30);

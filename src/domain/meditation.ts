import { addDays, dkey } from './dates';
import { focusFactor, linkOf } from './links';
import type { Habit, LogMap, MeditationMap } from './types';

/**
 * Meditation: minutes sat, one total a day, and the sitting under way.
 *
 * A log like focus time and steps, not progress toward a goal, so nothing here returns a
 * band or a colour. A habit with the meditation photo reads it (`links.ts`), so the card on
 * Today and the Meditation page never ask for the same minutes twice.
 */

/** The lengths offered, in minutes. */
export const MEDITATION_LENGTHS = [5, 10, 15, 20, 30] as const;
export const DEFAULT_LENGTH = 10;

/** A length as it may be kept: one that is offered, anything else the usual one. */
export const cleanLength = (v: unknown): number =>
  (MEDITATION_LENGTHS as readonly unknown[]).includes(v) ? (v as number) : DEFAULT_LENGTH;

/** Whole minutes, and never more than the day has. */
export const MEDITATION_LIMITS = { min: 0, max: 24 * 60 } as const;

/** A day's minutes as they may be kept: whole, in the limits, anything else as 0. */
export const cleanMeditation = (n: number): number =>
  Number.isFinite(n)
    ? Math.round(Math.min(MEDITATION_LIMITS.max, Math.max(MEDITATION_LIMITS.min, n)))
    : MEDITATION_LIMITS.min;

export const meditationOn = (map: MeditationMap, key: string): number => map[key] ?? 0;

/**
 * The minutes as the Meditation page should see them: the ones kept, with a timed
 * meditation habit's own entry for a day folded in where it is larger, as `effectiveSteps`
 * does for a walk. A habit logged by hand before there was a page is then on the page too.
 * A "just do it" habit says only that it was done, never how long, so it adds nothing. A
 * view: what is stored is not touched, and the same object comes back when nothing is added.
 */
export function effectiveMeditation(
  map: MeditationMap,
  logs: LogMap,
  habits: readonly Habit[],
): MeditationMap {
  const timed = habits.filter((h) => h.type === 'count' && linkOf(h) === 'meditation');
  if (!timed.length) return map;
  let out: MeditationMap | null = null;
  for (const [key, day] of Object.entries(logs)) {
    for (const h of timed) {
      const manual = cleanMeditation((day?.[h.id] ?? 0) / (focusFactor(h) ?? 1));
      if (manual > ((out ?? map)[key] ?? 0)) (out ??= { ...map })[key] = manual;
    }
  }
  return out ?? map;
}

export type MeditationDay = { key: string; date: Date; minutes: number; current: boolean };

/** The last `n` days, oldest first, ending today. */
export function meditationDays(map: MeditationMap, today: Date, n = 30): MeditationDay[] {
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, i - (n - 1));
    const key = dkey(date);
    return { key, date, minutes: meditationOn(map, key), current: i === n - 1 };
  });
}

/** What a stretch of days adds up to: the minutes, the days with any, the longest day. */
export function meditationStats(days: readonly MeditationDay[]) {
  return {
    total: days.reduce((sum, d) => sum + d.minutes, 0),
    days: days.filter((d) => d.minutes > 0).length,
    longest: Math.max(0, ...days.map((d) => d.minutes)),
  };
}

/** The kept minutes, read back safely: whole, in the limits, by a real day key. */
export function normalizeMeditation(raw: unknown): MeditationMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: MeditationMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || typeof v !== 'number' || !Number.isFinite(v)) continue;
    const n = cleanMeditation(v);
    if (n > 0) out[k] = n;
  }
  return out;
}

// ── The sitting ──────────────────────────────────────────────────────────

/**
 * A meditation under way. Running holds a deadline and paused what was left, as the focus
 * timer does, so a phone that slept cannot lose minutes. `key` is the day it began: one
 * that crosses midnight belongs to the evening it was sat down in.
 */
export type Sitting = {
  key: string;
  lengthMs: number;
  /** When it ends; null while paused. */
  endsAt: number | null;
  /** What was left when it was paused. */
  leftMs: number;
};

export function startSitting(minutes: number, now: number): Sitting {
  const lengthMs = cleanLength(minutes) * 60_000;
  return { key: dkey(new Date(now)), lengthMs, endsAt: now + lengthMs, leftMs: lengthMs };
}

/** What is left at `now`, never less than nothing. */
export const sittingLeft = (s: Sitting, now: number): number =>
  s.endsAt === null ? s.leftMs : Math.min(s.lengthMs, Math.max(0, s.endsAt - now));

export const pauseSitting = (s: Sitting, now: number): Sitting =>
  s.endsAt === null ? s : { ...s, endsAt: null, leftMs: sittingLeft(s, now) };

export const resumeSitting = (s: Sitting, now: number): Sitting =>
  s.endsAt === null ? { ...s, endsAt: now + s.leftMs } : s;

/** The whole minutes sat by `now`: what is kept, whether it ran out or was ended early. */
export const sittingMinutes = (s: Sitting, now: number): number =>
  Math.floor((s.lengthMs - sittingLeft(s, now)) / 60_000);

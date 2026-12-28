import { addDays, dkey } from './dates';
import { dayRatio, isDone, isScheduled } from './habits';
import type { DayMap, FocusMap, Habit, LogMap, MeditationMap, Workout } from './types';

/**
 * What goes with a good day.
 *
 * For each thing the app records — training, focus time, meditation, the habits —
 * the rated days are split into those with it and those without, and the two averages
 * compared. Only differences with enough days on both sides are kept, and only ones large
 * enough to mean something; the rest is noise, and saying nothing beats saying something
 * untrue. It is a correlation, and the wording never claims more.
 */

export type Insight = {
  id: string;
  /** "you trained", "you did Reading" — what the day had. */
  what: string;
  withAvg: number;
  withoutAvg: number;
  withDays: number;
  withoutDays: number;
  /** `withAvg − withoutAvg`, one decimal. */
  diff: number;
};

export type BestWeekday = { weekday: number; avg: number; days: number };

export type InsightInput = {
  days: DayMap;
  habits: readonly Habit[];
  /** The effective logs — a linked habit counts on the days its page filled. */
  logs: LogMap;
  focus: FocusMap;
  workouts: readonly Workout[];
  meditation: MeditationMap;
};

/** Days needed on each side before a comparison is worth stating. */
const MIN_DAYS = 3;
/** The smallest difference in average rating that is said at all. */
const MIN_DIFF = 0.3;
/** Focus time that counts as a real study day. */
const FOCUS_DAY_MINUTES = 120;

const round1 = (n: number): number => Math.round(n * 10) / 10;
const avg = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

type Factor = { id: string; what: string; has: (key: string, date: Date) => boolean | null };

/** The rated days in the window, oldest first. */
function ratedDays(days: DayMap, today: Date, window: number) {
  const out: { key: string; date: Date; rating: number }[] = [];
  for (let i = window - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    const key = dkey(date);
    const r = days[key]?.rating;
    if (r) out.push({ key, date, rating: r });
  }
  return out;
}

/**
 * The comparisons worth stating over the last `window` days, largest difference first, at
 * most `limit`. A factor that returns `null` for a day leaves that day out of it — a habit
 * is not "skipped" on a day it was not due.
 */
export function insights(input: InsightInput, today: Date, window = 90, limit = 4): Insight[] {
  const rated = ratedDays(input.days, today, window);
  if (rated.length < MIN_DAYS * 2) return [];

  const trained = new Set(input.workouts.map((w) => w.date));
  const active = input.habits.filter((h) => !h.archived);
  const factors: Factor[] = [
    { id: 'trained', what: 'you trained', has: (k) => trained.has(k) },
    {
      id: 'focus',
      what: 'you focused two hours or more',
      has: (k) => (input.focus[k] ?? 0) >= FOCUS_DAY_MINUTES,
    },
    {
      id: 'meditated',
      what: 'you meditated',
      has: (k) => (input.meditation[k] ?? 0) >= 1,
    },
    {
      id: 'habits',
      what: 'you did most of your habits',
      has: (_k, d) => {
        const r = dayRatio(input.logs, active, d);
        return r === null ? null : r >= 0.75;
      },
    },
    ...active.map<Factor>((h) => ({
      id: `habit:${h.id}`,
      what: `you did ${h.name}`,
      has: (k, d) => (isScheduled(h, d) ? isDone(input.logs, h, k) : null),
    })),
  ];

  const out: Insight[] = [];
  // Two factors that split the days the same way are one finding — a gym habit filled by
  // the workouts says exactly what "you trained" says. The first one named is kept.
  const splits = new Set<string>();
  for (const f of factors) {
    const yes: number[] = [];
    const no: number[] = [];
    const split: string[] = [];
    for (const d of rated) {
      const has = f.has(d.key, d.date);
      if (has === null) continue;
      (has ? yes : no).push(d.rating);
      split.push(`${d.key}${has ? '+' : '-'}`);
    }
    if (yes.length < MIN_DAYS || no.length < MIN_DAYS) continue;
    const sig = split.join(',');
    if (splits.has(sig)) continue;
    splits.add(sig);
    const withAvg = round1(avg(yes));
    const withoutAvg = round1(avg(no));
    const diff = round1(avg(yes) - avg(no));
    if (Math.abs(diff) < MIN_DIFF) continue;
    out.push({
      id: f.id,
      what: f.what,
      withAvg,
      withoutAvg,
      withDays: yes.length,
      withoutDays: no.length,
      diff,
    });
  }
  return out.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff)).slice(0, limit);
}

/**
 * The weekday rated best on average, when it stands out — at least two rated days of it,
 * and `MIN_DIFF` above the average of all rated days.
 */
export function bestWeekday(days: DayMap, today: Date, window = 90): BestWeekday | undefined {
  const rated = ratedDays(days, today, window);
  if (rated.length < MIN_DAYS * 2) return undefined;
  const overall = avg(rated.map((d) => d.rating));
  let best: BestWeekday | undefined;
  for (let w = 0; w < 7; w++) {
    const rs = rated.filter((d) => d.date.getDay() === w).map((d) => d.rating);
    if (rs.length < 2) continue;
    const a = avg(rs);
    if (a - overall < MIN_DIFF) continue;
    if (!best || a > best.avg) best = { weekday: w, avg: round1(a), days: rs.length };
  }
  return best;
}

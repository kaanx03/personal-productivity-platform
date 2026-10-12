import { daysFrom, dkey } from './dates';
import { QUIT_KINDS, type Quit, type QuitKind, type QuitReset } from './types';

/**
 * What was given up: the days since, the longest run, how many tries it has taken, and —
 * when a daily cost was given — what not spending it has saved.
 *
 * A slip does not erase anything. The run that ended is kept (`QuitReset`), so the longest
 * run and the tries stay true, and the saving counts every day of every run: money not
 * spent in a run that ended was still not spent.
 *
 * Deliberately plain: no cravings log, no milestone seals, no currency setting — the old
 * quitting feature had all three and the owner had them removed. The cost is a number in
 * whatever money the person thinks in.
 */

export const isQuitKind = (v: unknown): v is QuitKind =>
  typeof v === 'string' && (QUIT_KINDS as readonly string[]).includes(v);

/** Most days back a quit can be dated — ten years. */
export const SINCE_MAX_DAYS = 3650;
/** Most a day can have cost. */
export const COST_MAX = 100_000;

export type Run = { started: string; ended: string; days: number };

export type QuitStats = {
  /** Days of the current run: 0 on the day it starts. */
  days: number;
  /** The longest run, the current one included. */
  best: number;
  /** Runs so far: 1 until the first slip. */
  tries: number;
  /** Cost times every day of every run; null without a cost. */
  saved: number | null;
  /** The runs that ended, newest first. */
  runs: Run[];
};

export function quitStats(q: Quit, resets: readonly QuitReset[], today: Date): QuitStats {
  const days = Math.max(0, daysFrom(q.since, dkey(today)));
  const runs = resets
    .filter((r) => r.quitId === q.id)
    .map((r) => ({
      started: r.started,
      ended: r.ended,
      days: Math.max(0, daysFrom(r.started, r.ended)),
    }))
    .sort((a, b) => (a.ended < b.ended ? 1 : a.ended > b.ended ? -1 : 0));
  const past = runs.reduce((n, r) => n + r.days, 0);
  return {
    days,
    best: Math.max(days, ...runs.map((r) => r.days)),
    tries: runs.length + 1,
    saved: q.dailyCost ? Math.round(q.dailyCost * (days + past) * 100) / 100 : null,
    runs,
  };
}

/**
 * A slip: the run that ends today is kept, and the count starts again from today. On the
 * first day too — a run of nought days is still a try, and a slip that could not be marked
 * the day a quit began left the count saying something untrue.
 */
export function slip(q: Quit, today: Date, makeId: () => string): { quit: Quit; reset: QuitReset } {
  const key = dkey(today);
  return {
    quit: { ...q, since: key },
    reset: { id: makeId(), quitId: q.id, started: q.since, ended: key },
  };
}

/** A cost as kept: positive and to the cent, or null for none. */
export const cleanCost = (v: number | null | undefined): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v > 0
    ? Math.round(Math.min(COST_MAX, v) * 100) / 100
    : null;

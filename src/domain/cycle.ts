import { addDays, daysFrom, dkey, pkey } from './dates';
import type { CycleEntry, CycleMap } from './types';

/**
 * The menstrual cycle, read from a day-by-day log: when each period was, how long the
 * cycles run, which day of the cycle today is, and when the next period is likely.
 *
 * Basic and honest on purpose. It predicts the next period from the average of recent
 * cycles and nothing more — no fertile window, no ovulation day: those need more than a
 * calendar, and a confident guess there does harm. With nothing logged it says nothing;
 * with one period it uses the usual 28 days and says so.
 */

/** Flow on a day: none · spotting · light · medium · heavy. */
export const FLOWS = [0, 1, 2, 3, 4] as const;
export type Flow = CycleEntry['flow'];

/** What a day may have besides flow. Stored by these ids; the words are in `src/i18n`. */
export const SYMPTOMS = [
  'cramps',
  'headache',
  'bloating',
  'fatigue',
  'acne',
  'tenderness',
  'mood',
  'backache',
  'nausea',
  'cravings',
] as const;
export type Symptom = (typeof SYMPTOMS)[number];

/** What is assumed until the log says otherwise. */
export const DEFAULT_CYCLE = 28;
export const DEFAULT_PERIOD = 5;
/** A "cycle" outside these is a missed log or a pause, not a cycle — it is left out. */
const CYCLE_LIMITS = { min: 15, max: 60 } as const;
/** How many recent cycles the averages use: the body changes, old ones stop saying much. */
const RECENT = 6;
/** Flow from which a day is a period day; spotting alone never starts one. */
const BLEEDING: Flow = 2;

export type Period = {
  /** `YYYY-MM-DD` of the first light-or-heavier day. */
  start: string;
  /** `YYYY-MM-DD` of the last day with any flow. */
  end: string;
  /** Days from start to end, both counted. */
  days: number;
};

/**
 * The periods in the log, oldest first.
 *
 * Days with any flow are joined into runs, bridging a single day with nothing logged — one
 * forgotten day does not split a period in two. A run is a period only if it has a day of
 * light flow or more; it starts on the first such day (spotting before it is not the
 * period yet) and ends on its last day with any flow.
 */
export function periods(log: CycleMap): Period[] {
  const days = Object.keys(log)
    .filter((k) => log[k].flow > 0)
    .sort();
  const out: Period[] = [];
  let run: string[] = [];
  const close = () => {
    const start = run.find((k) => log[k].flow >= BLEEDING);
    if (start) {
      const end = run[run.length - 1];
      out.push({ start, end, days: daysFrom(start, end) + 1 });
    }
    run = [];
  };
  for (const k of days) {
    if (run.length && daysFrom(run[run.length - 1], k) > 2) close();
    run.push(k);
  }
  if (run.length) close();
  return out;
}

const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

export type CycleStats = {
  /** Start to start, in days, oldest first — only the plausible ones, the last `RECENT`. */
  lengths: number[];
  cycle: number;
  period: number;
  /** Whether `cycle` comes from the log (two or more periods) or is the usual 28. */
  measured: boolean;
};

/**
 * Average cycle and period length. A period that may still be going (it ends today or
 * yesterday) is left out of the period average while there are others to use.
 */
export function cycleStats(log: CycleMap, today: Date): CycleStats {
  const ps = periods(log);
  const lengths = ps
    .slice(1)
    .map((p, i) => daysFrom(ps[i].start, p.start))
    .filter((n) => n >= CYCLE_LIMITS.min && n <= CYCLE_LIMITS.max)
    .slice(-RECENT);
  const recent = daysFrom(ps[ps.length - 1]?.end ?? '1970-01-01', dkey(today)) <= 1;
  const done = recent && ps.length > 1 ? ps.slice(0, -1) : ps;
  const periodDays = done.slice(-RECENT).map((p) => p.days);
  return {
    lengths,
    cycle: lengths.length ? Math.round(mean(lengths)) : DEFAULT_CYCLE,
    period: periodDays.length ? Math.round(mean(periodDays)) : DEFAULT_PERIOD,
    measured: lengths.length > 0,
  };
}

export type CycleNow = {
  /** `YYYY-MM-DD` the last period began. */
  lastStart: string;
  /** `YYYY-MM-DD` the next period was due by the average — in the past when late. */
  due: string;
  /** Day of the current cycle, 1 on the first day of the last period. */
  day: number;
  /** Day of the period, while in one; null otherwise. */
  periodDay: number | null;
  /** `YYYY-MM-DD` the next period is expected — today at the earliest. */
  next: string;
  /** Days until `next`; 0 when it is due today or late. */
  until: number;
  /** Days past the expected start with no period logged; 0 when not late. */
  late: number;
  stats: CycleStats;
};

/**
 * Where today sits: the cycle day, the period day if in one, and the next period. Null
 * with no period logged — there is nothing to count from.
 */
export function cycleNow(log: CycleMap, today: Date): CycleNow | null {
  const key = dkey(today);
  const past = periods(log).filter((p) => p.start <= key);
  const last = past[past.length - 1];
  if (!last) return null;
  const stats = cycleStats(log, today);
  const day = daysFrom(last.start, key) + 1;
  // In the period while its logged days reach today or yesterday and it is not yet past
  // its usual length — so the morning after the last logged day still reads as the period.
  const ongoing = daysFrom(last.end, key) <= 1 && day <= Math.max(stats.period, last.days);
  const due = dkey(addDays(pkey(last.start), stats.cycle));
  const late = Math.max(0, daysFrom(due, key));
  return {
    lastStart: last.start,
    due,
    day,
    periodDay: ongoing ? day : null,
    next: late > 0 ? key : due,
    until: Math.max(0, daysFrom(key, due)),
    late,
    stats,
  };
}

/**
 * The days a period is expected over the next `count` cycles, as `YYYY-MM-DD` — for the
 * calendar's outlines. Counted from the expected start (today, when late), so a late
 * period moves the outlines with it rather than leaving them in the past.
 */
export function predictedDays(log: CycleMap, today: Date, count = 2): Set<string> {
  const now = cycleNow(log, today);
  const out = new Set<string>();
  if (!now) return out;
  const first = pkey(now.next);
  for (let c = 0; c < count; c++) {
    for (let d = 0; d < now.stats.period; d++) {
      out.add(dkey(addDays(first, c * now.stats.cycle + d)));
    }
  }
  return out;
}

/** A day's entry with a change applied — null when nothing is left to keep. */
export function withDay(
  current: CycleEntry | undefined,
  patch: { flow?: Flow; symptom?: Symptom },
): CycleEntry | null {
  const flow = patch.flow ?? current?.flow ?? 0;
  let symptoms = current?.symptoms ?? [];
  if (patch.symptom) {
    symptoms = symptoms.includes(patch.symptom)
      ? symptoms.filter((s) => s !== patch.symptom)
      : [...symptoms, patch.symptom];
  }
  return flow || symptoms.length ? { flow, symptoms } : null;
}

/** A finished cycle for the list: its period and how long it ran to the next one. */
export type PastCycle = { period: Period; length: number | null };

/** Every cycle, newest first; the current one has no length yet. */
export function pastCycles(log: CycleMap): PastCycle[] {
  const ps = periods(log);
  return ps
    .map((p, i) => ({ period: p, length: ps[i + 1] ? daysFrom(p.start, ps[i + 1].start) : null }))
    .reverse();
}

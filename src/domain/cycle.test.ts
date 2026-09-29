import { describe, expect, it } from 'vitest';
import { addDays, daysFrom, dkey, pkey } from './dates';
import {
  DEFAULT_CYCLE,
  DEFAULT_PERIOD,
  cycleNow,
  cycleStats,
  pastCycles,
  periods,
  predictedDays,
  withDay,
  type Flow,
} from './cycle';
import type { CycleMap } from './types';

/** A period of `days` days of `flow` from `start`, added to `log`. */
function bleed(log: CycleMap, start: string, days: number, flow: Flow = 3): CycleMap {
  for (let i = 0; i < days; i++) log[dkey(addDays(pkey(start), i))] = { flow, symptoms: [] };
  return log;
}

const at = (k: string) => pkey(k);

describe('periods', () => {
  it('joins consecutive days of flow into one period', () => {
    expect(periods(bleed({}, '2026-09-01', 5))).toEqual([
      { start: '2026-09-01', end: '2026-09-05', days: 5 },
    ]);
  });

  it('bridges one forgotten day, but not two', () => {
    const one = bleed(bleed({}, '2026-09-01', 2), '2026-09-04', 2);
    expect(periods(one)).toHaveLength(1);
    const two = bleed(bleed({}, '2026-09-01', 2), '2026-09-05', 2);
    expect(periods(two)).toHaveLength(2);
  });

  it('never starts a period on spotting alone', () => {
    expect(periods(bleed({}, '2026-09-01', 3, 1))).toEqual([]);
    // Spotting before the flow is not the period yet; spotting after it still is.
    const log = bleed({}, '2026-09-01', 1, 1);
    bleed(log, '2026-09-02', 4, 3);
    bleed(log, '2026-09-06', 1, 1);
    expect(periods(log)).toEqual([{ start: '2026-09-02', end: '2026-09-06', days: 5 }]);
  });

  it('ignores days that only have symptoms', () => {
    expect(periods({ '2026-09-01': { flow: 0, symptoms: ['cramps'] } })).toEqual([]);
  });
});

describe('cycleStats', () => {
  it('averages the recent cycles and periods', () => {
    const log = bleed({}, '2026-06-01', 5);
    bleed(log, '2026-06-29', 4); // 28
    bleed(log, '2026-07-29', 6); // 30
    bleed(log, '2026-08-27', 5); // 29
    const s = cycleStats(log, at('2026-09-10'));
    expect(s.lengths).toEqual([28, 30, 29]);
    expect(s.cycle).toBe(29);
    expect(s.period).toBe(5);
    expect(s.measured).toBe(true);
  });

  it('leaves out a gap that cannot be one cycle', () => {
    const log = bleed({}, '2026-03-01', 5);
    bleed(log, '2026-05-15', 5); // 75 days: a missed log, not a cycle
    bleed(log, '2026-06-12', 5); // 28
    expect(cycleStats(log, at('2026-06-20')).lengths).toEqual([28]);
  });

  it('assumes the usual until there is a cycle to measure', () => {
    const s = cycleStats(bleed({}, '2026-09-01', 7), at('2026-09-20'));
    expect(s).toMatchObject({ cycle: DEFAULT_CYCLE, period: 7, measured: false });
    expect(cycleStats({}, at('2026-09-20'))).toMatchObject({
      cycle: DEFAULT_CYCLE,
      period: DEFAULT_PERIOD,
    });
  });

  it('keeps a period still going out of the period average', () => {
    const log = bleed({}, '2026-08-01', 5);
    bleed(log, '2026-08-29', 2); // day 2 of this one is today
    expect(cycleStats(log, at('2026-08-30')).period).toBe(5);
  });
});

describe('cycleNow', () => {
  const log = bleed(bleed({}, '2026-08-04', 5), '2026-09-01', 5);

  it('has nothing to say with nothing logged', () => {
    expect(cycleNow({}, at('2026-09-29'))).toBeNull();
  });

  it('counts the cycle day and the next period', () => {
    const now = cycleNow(log, at('2026-09-12'))!;
    expect(now.day).toBe(12);
    expect(now.periodDay).toBeNull();
    // 28 days from 1 September.
    expect(now.next).toBe('2026-09-29');
    expect(now.until).toBe(17);
    expect(now.late).toBe(0);
  });

  it('knows the period day, the morning after a logged day too', () => {
    expect(cycleNow(log, at('2026-09-03'))!.periodDay).toBe(3);
    const partial = bleed(bleed({}, '2026-08-04', 5), '2026-09-01', 2);
    expect(cycleNow(partial, at('2026-09-03'))!.periodDay).toBe(3);
    expect(cycleNow(partial, at('2026-09-05'))!.periodDay).toBeNull();
  });

  it('says how late, and expects it from today', () => {
    const now = cycleNow(log, at('2026-10-02'))!;
    expect(now.due).toBe('2026-09-29');
    expect(now.lastStart).toBe('2026-09-01');
    expect(now.late).toBe(3);
    expect(now.until).toBe(0);
    expect(now.next).toBe('2026-10-02');
  });
});

describe('predictedDays', () => {
  it('outlines the next periods at the usual length', () => {
    const log = bleed(bleed({}, '2026-08-04', 5), '2026-09-01', 5);
    const days = [...predictedDays(log, at('2026-09-12'))].sort();
    expect(days).toHaveLength(10);
    expect(days[0]).toBe('2026-09-29');
    expect(days[5]).toBe(dkey(addDays(at('2026-09-29'), 28)));
  });

  it('is empty with nothing logged', () => {
    expect(predictedDays({}, at('2026-09-12')).size).toBe(0);
  });
});

describe('withDay', () => {
  it('sets the flow and toggles a symptom', () => {
    const a = withDay(undefined, { flow: 2 });
    expect(a).toEqual({ flow: 2, symptoms: [] });
    const b = withDay(a!, { symptom: 'cramps' });
    expect(b).toEqual({ flow: 2, symptoms: ['cramps'] });
    expect(withDay(b!, { symptom: 'cramps' })).toEqual({ flow: 2, symptoms: [] });
  });

  it('keeps nothing when nothing is left', () => {
    expect(withDay({ flow: 2, symptoms: [] }, { flow: 0 })).toBeNull();
    expect(withDay({ flow: 0, symptoms: ['acne'] }, { symptom: 'acne' })).toBeNull();
  });
});

describe('pastCycles', () => {
  it('lists every cycle newest first, the current one without a length', () => {
    const log = bleed(bleed({}, '2026-08-04', 5), '2026-09-01', 5);
    const list = pastCycles(log);
    expect(list.map((c) => c.period.start)).toEqual(['2026-09-01', '2026-08-04']);
    expect(list.map((c) => c.length)).toEqual([null, 28]);
  });
});

describe('daysFrom', () => {
  it('counts across a clock change', () => {
    expect(daysFrom('2026-10-24', '2026-10-26')).toBe(2);
    expect(daysFrom('2026-03-28', '2026-03-30')).toBe(2);
  });
});

import { describe, expect, it } from 'vitest';
import { addDays, dkey, pkey } from './dates';
import {
  bestStreak,
  consistency,
  dayRatio,
  habitValue,
  isDone,
  isScheduled,
  normalizeValue,
  rate,
  streak,
} from './habits';
import type { Habit, LogMap, Weekday } from './types';

const TODAY = pkey('2026-09-26'); // a Saturday
const ALL_DAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

function habit(over: Partial<Habit> = {}): Habit {
  return {
    id: 'h',
    name: 'Read',
    category: 'reading',
    type: 'count',
    target: 10,
    unit: 'pages',
    step: 1,
    days: ALL_DAYS,
    created: dkey(addDays(TODAY, -365)),
    ...over,
  };
}

/** Build logs from day offsets: `{ -1: 10 }` means "yesterday, value 10". */
function logsFor(h: Habit, byOffset: Record<number, number>): LogMap {
  const logs: LogMap = {};
  for (const [offset, value] of Object.entries(byOffset)) {
    logs[dkey(addDays(TODAY, Number(offset)))] = { [h.id]: value };
  }
  return logs;
}

describe('isScheduled', () => {
  it('is false on a weekday the habit does not run', () => {
    const h = habit({ days: [1, 3, 5] }); // Mon, Wed, Fri
    expect(isScheduled(h, TODAY)).toBe(false); // Saturday
    expect(isScheduled(h, addDays(TODAY, -1))).toBe(true); // Friday
  });

  it('is false before the habit was created', () => {
    const h = habit({ created: dkey(TODAY) });
    expect(isScheduled(h, TODAY)).toBe(true);
    expect(isScheduled(h, addDays(TODAY, -1))).toBe(false);
  });
});

describe('habitValue / isDone', () => {
  it('reads 0 when nothing is logged', () => {
    const h = habit();
    expect(habitValue({}, h, dkey(TODAY))).toBe(0);
    expect(isDone({}, h, dkey(TODAY))).toBe(false);
  });

  it('counts as done at or above the target', () => {
    const h = habit({ target: 10 });
    expect(isDone(logsFor(h, { 0: 9 }), h, dkey(TODAY))).toBe(false);
    expect(isDone(logsFor(h, { 0: 10 }), h, dkey(TODAY))).toBe(true);
    expect(isDone(logsFor(h, { 0: 11 }), h, dkey(TODAY))).toBe(true);
  });
});

describe('streak', () => {
  it('counts back from today when today is done', () => {
    const h = habit();
    expect(streak(logsFor(h, { 0: 10, [-1]: 10, [-2]: 10 }), h, TODAY)).toBe(3);
  });

  it('does not break when today is merely unfinished', () => {
    const h = habit();
    // Today is at 4 of 10 — yesterday's streak must survive.
    expect(streak(logsFor(h, { 0: 4, [-1]: 10, [-2]: 10 }), h, TODAY)).toBe(2);
  });

  it('is zero when yesterday was missed and today is unfinished', () => {
    const h = habit();
    expect(streak(logsFor(h, { 0: 4, [-2]: 10 }), h, TODAY)).toBe(0);
  });

  it('skips unscheduled days instead of breaking on them', () => {
    // Mon/Wed/Fri only. Walking back from Friday, Sat/Sun/Tue/Thu must be skipped.
    const h = habit({ days: [1, 3, 5] });
    const logs = logsFor(h, { [-1]: 10, [-3]: 10, [-5]: 10 }); // Fri, Wed, Mon
    expect(streak(logs, h, TODAY)).toBe(3);
  });

  it('stops at the creation date rather than running off the end', () => {
    const h = habit({ created: dkey(addDays(TODAY, -2)) });
    expect(streak(logsFor(h, { 0: 10, [-1]: 10, [-2]: 10, [-3]: 10 }), h, TODAY)).toBe(3);
  });
});

describe('bestStreak', () => {
  it('finds the longest run, not the current one', () => {
    const h = habit({ created: dkey(addDays(TODAY, -10)) });
    const logs = logsFor(h, {
      [-10]: 10,
      [-9]: 10,
      [-8]: 10,
      [-7]: 10, // run of 4
      [-5]: 10,
      [-4]: 10, // run of 2
      0: 10, // run of 1
    });
    expect(bestStreak(logs, h, TODAY)).toBe(4);
  });

  it('does not let an unfinished today end the run', () => {
    const h = habit({ created: dkey(addDays(TODAY, -3)) });
    const logs = logsFor(h, { [-3]: 10, [-2]: 10, [-1]: 10, 0: 2 });
    expect(bestStreak(logs, h, TODAY)).toBe(3);
  });

  it('is zero for a habit that was never completed', () => {
    const h = habit({ created: dkey(addDays(TODAY, -3)) });
    expect(bestStreak({}, h, TODAY)).toBe(0);
  });
});

describe('rate', () => {
  it('is a percentage of scheduled days only', () => {
    // Mon/Wed/Fri over 7 days ending today (Sat): Mon, Wed, Fri are scheduled.
    const h = habit({ days: [1, 3, 5] });
    const logs = logsFor(h, { [-1]: 10, [-3]: 10 }); // Fri and Wed done, Mon missed
    expect(rate(logs, h, TODAY, 7)).toBe(67);
  });

  it('is 0 when nothing was scheduled in the window', () => {
    const h = habit({ days: [0] }); // Sundays only
    expect(rate({}, h, TODAY, 3)).toBe(0); // Sat, Fri, Thu
  });

  it('is 100 when every scheduled day is done', () => {
    const h = habit();
    expect(rate(logsFor(h, { 0: 10, [-1]: 10, [-2]: 10 }), h, TODAY, 3)).toBe(100);
  });
});

describe('dayRatio', () => {
  const a = habit({ id: 'a' });
  const b = habit({ id: 'b' });

  it('is null when nothing is scheduled', () => {
    const sundayOnly = habit({ id: 'a', days: [0] });
    expect(dayRatio({}, [sundayOnly], TODAY)).toBeNull();
  });

  it('is the completed fraction of scheduled habits', () => {
    const logs: LogMap = { [dkey(TODAY)]: { a: 10 } };
    expect(dayRatio(logs, [a, b], TODAY)).toBe(0.5);
  });

  it('separates "nothing scheduled" from "all missed"', () => {
    expect(dayRatio({}, [a, b], TODAY)).toBe(0);
  });
});

describe('consistency', () => {
  const a = habit({ id: 'a', created: dkey(addDays(TODAY, -10)) });
  const b = habit({ id: 'b', created: dkey(addDays(TODAY, -10)) });
  const c = habit({ id: 'c', created: dkey(addDays(TODAY, -10)) });
  const d = habit({ id: 'd', created: dkey(addDays(TODAY, -10)) });

  /** All four habits at `value` on the given day offsets. */
  function dayLogs(offsets: number[], done: number): LogMap {
    const ids = ['a', 'b', 'c', 'd'].slice(0, done);
    const logs: LogMap = {};
    for (const o of offsets) {
      logs[dkey(addDays(TODAY, o))] = Object.fromEntries(ids.map((id) => [id, 10]));
    }
    return logs;
  }

  it('counts a day at exactly the 75% threshold', () => {
    // 3 of 4 is 0.75 — at the threshold, so it counts.
    const logs = dayLogs([0, -1], 3);
    expect(consistency(logs, [a, b, c, d], TODAY).current).toBe(2);
  });

  it('does not count a day below the threshold', () => {
    // 2 of 4 is 0.5 today, so the walk starts at yesterday, which is also 0.5.
    const logs = dayLogs([0, -1], 2);
    expect(consistency(logs, [a, b, c, d], TODAY).current).toBe(0);
  });

  it('does not let an under-threshold today break the run', () => {
    const logs = { ...dayLogs([-1, -2, -3], 4), ...dayLogs([0], 1) };
    expect(consistency(logs, [a, b, c, d], TODAY).current).toBe(3);
  });

  it('reports the best run even after it has ended', () => {
    const logs = { ...dayLogs([-8, -7, -6, -5], 4), ...dayLogs([-1, 0], 4) };
    const { current, best } = consistency(logs, [a, b, c, d], TODAY);
    expect(current).toBe(2);
    expect(best).toBe(4);
  });

  it('never reports a best below the current run', () => {
    const logs = dayLogs([0, -1, -2], 4);
    const { current, best } = consistency(logs, [a, b, c, d], TODAY);
    expect(best).toBeGreaterThanOrEqual(current);
  });

  it('is zero with no habits at all', () => {
    expect(consistency({}, [], TODAY)).toEqual({ current: 0, best: 0 });
  });

  it('walks over rest days without breaking the run', () => {
    // Weekday-only habits. Walking back from Friday, the weekends in between have nothing
    // scheduled and must be skipped rather than counted or treated as a miss.
    const weekday = ['a', 'b', 'c', 'd'].map((id) =>
      habit({ id, days: [1, 2, 3, 4, 5], created: dkey(addDays(TODAY, -20)) }),
    );
    const logs: LogMap = {};
    for (let o = -1; o >= -12; o--) {
      const d = addDays(TODAY, o);
      if (d.getDay() === 0 || d.getDay() === 6) continue;
      logs[dkey(d)] = { a: 10, b: 10, c: 10, d: 10 };
    }
    // Ten logged weekdays across two weeks; the walk stops at the first unlogged Friday.
    expect(consistency(logs, weekday, TODAY).current).toBe(10);
  });

  it('stops walking once it is past every habit creation date', () => {
    // Created three days ago and cleared every day since. The walk must stop at creation
    // rather than counting the empty days before it.
    const young = ['a', 'b', 'c', 'd'].map((id) =>
      habit({ id, created: dkey(addDays(TODAY, -2)) }),
    );
    const logs: LogMap = {};
    for (const o of [0, -1, -2]) {
      logs[dkey(addDays(TODAY, o))] = { a: 10, b: 10, c: 10, d: 10 };
    }
    expect(consistency(logs, young, TODAY).current).toBe(3);
  });
});

describe('normalizeValue', () => {
  it('clamps below zero', () => {
    expect(normalizeValue(-5)).toBe(0);
  });

  it('rounds to two decimals', () => {
    expect(normalizeValue(1.234)).toBe(1.23);
    expect(normalizeValue(1.236)).toBe(1.24);
  });

  it('absorbs float drift from repeated += step', () => {
    expect(normalizeValue(0.1 + 0.2)).toBe(0.3);
  });

  it('rounds half-up only where the float allows it', () => {
    // 1.005 * 100 is 100.49999999999999, so this lands on 1.00, not 1.01.
    // Ported behavior from aura-design.html — the UI never shows a third decimal either way.
    expect(normalizeValue(1.005)).toBe(1);
    // 1.125 is exactly representable, so its half does round up.
    expect(normalizeValue(1.125)).toBe(1.13);
  });
});

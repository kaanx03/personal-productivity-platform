import { describe, expect, it } from 'vitest';
import {
  STEPS_LIMITS,
  cleanSteps,
  effectiveSteps,
  normalizeSteps,
  stepsAverage,
  stepsGoal,
  stepsOn,
  stepsWeek,
} from './steps';
import type { Habit } from './types';

const habit = (over: Partial<Habit> = {}): Habit => ({
  id: 'h1',
  name: 'Walk',
  type: 'count',
  target: 10000,
  unit: 'steps',
  step: 500,
  days: [0, 1, 2, 3, 4, 5, 6],
  created: '2026-01-01',
  category: 'steps',
  ...over,
});

describe('cleanSteps', () => {
  it('keeps whole steps within the limits', () => {
    expect(cleanSteps(8432.6)).toBe(8433);
    expect(cleanSteps(-100)).toBe(0);
    expect(cleanSteps(5_000_000)).toBe(STEPS_LIMITS.max);
    expect(cleanSteps(Number.NaN)).toBe(0);
  });
});

describe('stepsWeek', () => {
  // Thursday 1 October 2026: the week runs Monday 28 September to Sunday 4 October.
  const today = new Date(2026, 9, 1);
  const steps = { '2026-09-28': 6000, '2026-09-30': 9000, '2026-10-01': 3000 };

  it('is the week today falls in, Monday first', () => {
    const week = stepsWeek(steps, today);
    expect(week.map((d) => d.key)).toEqual([
      '2026-09-28',
      '2026-09-29',
      '2026-09-30',
      '2026-10-01',
      '2026-10-02',
      '2026-10-03',
      '2026-10-04',
    ]);
    expect(week.map((d) => d.count)).toEqual([6000, 0, 9000, 3000, 0, 0, 0]);
    expect(week.filter((d) => d.current).map((d) => d.key)).toEqual(['2026-10-01']);
    expect(week.filter((d) => d.future)).toHaveLength(3);
  });

  it('averages only the days with a count', () => {
    expect(stepsAverage(stepsWeek(steps, today))).toBe(6000);
    expect(stepsAverage(stepsWeek({}, today))).toBe(0);
  });

  it('reads nothing as zero', () => {
    expect(stepsOn(steps, '2026-09-29')).toBe(0);
  });
});

describe('stepsGoal', () => {
  it('is the largest target among the habits counted in steps', () => {
    expect(stepsGoal([habit(), habit({ id: 'h2', target: 12000 })])).toBe(12000);
  });

  it('is none without one, or with only an archived one', () => {
    expect(stepsGoal([habit({ unit: 'km', target: 5 })])).toBeNull();
    expect(stepsGoal([habit({ archived: true })])).toBeNull();
  });
});

describe('normalizeSteps', () => {
  it('keeps real days with whole counts and drops the rest', () => {
    expect(
      normalizeSteps({
        '2026-09-30': 9000.4,
        '2026-10-01': -5,
        yesterday: 400,
        '2026-10-02': '800',
        '2026-10-03': 0,
      }),
    ).toEqual({ '2026-09-30': 9000 });
    expect(normalizeSteps(null)).toEqual({});
    expect(normalizeSteps([1, 2])).toEqual({});
  });
});

describe('effectiveSteps', () => {
  it("takes a walk habit's own entry where it is larger than the count", () => {
    const steps = { '2026-10-12': 9000, '2026-10-13': 3000 };
    const logs = {
      '2026-10-11': { h1: 4000 },
      '2026-10-12': { h1: 5000 },
      '2026-10-13': { h1: 7240 },
    };
    expect(effectiveSteps(steps, logs, [habit()])).toEqual({
      '2026-10-11': 4000,
      '2026-10-12': 9000,
      '2026-10-13': 7240,
    });
    // A view: what is kept is not changed.
    expect(steps).toEqual({ '2026-10-12': 9000, '2026-10-13': 3000 });
  });

  it('hands back the same counts when there is nothing to fold in', () => {
    const steps = { '2026-10-13': 3000 };
    expect(effectiveSteps(steps, { '2026-10-13': { h1: 2000 } }, [habit()])).toBe(steps);
    expect(effectiveSteps(steps, { '2026-10-13': { h2: 9000 } }, [habit()])).toBe(steps);
    // A habit not counted in steps is not a walk.
    const pages = habit({ id: 'h2', unit: 'pages', category: 'reading' });
    expect(effectiveSteps(steps, { '2026-10-13': { h2: 9000 } }, [pages])).toBe(steps);
  });
});

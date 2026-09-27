import { describe, expect, it } from 'vitest';
import { dkey } from './dates';
import { focusAverage, focusPeak, focusTotal, focusWeek, weekStart } from './focus';
import type { FocusMap } from './types';

// Wednesday 24 September 2025.
const WED = new Date(2025, 8, 24);
const SUN = new Date(2025, 8, 28);
const MON = new Date(2025, 8, 22);

describe('weekStart', () => {
  it('finds the Monday of the week', () => {
    expect(dkey(weekStart(WED))).toBe('2025-09-22');
  });

  it('treats Sunday as the last day, not the first', () => {
    expect(dkey(weekStart(SUN))).toBe('2025-09-22');
  });

  it('leaves a Monday where it is', () => {
    expect(dkey(weekStart(MON))).toBe('2025-09-22');
  });
});

describe('focusWeek', () => {
  const focus: FocusMap = { '2025-09-22': 50, '2025-09-24': 120 };

  it('returns seven days, Monday first', () => {
    const week = focusWeek(focus, WED);
    expect(week).toHaveLength(7);
    expect(week[0].key).toBe('2025-09-22');
    expect(week[6].key).toBe('2025-09-28');
  });

  it('reads minutes for the days that have them and zero for the rest', () => {
    expect(focusWeek(focus, WED).map((d) => d.minutes)).toEqual([50, 0, 120, 0, 0, 0, 0]);
  });

  it('marks today and the days still to come', () => {
    const week = focusWeek(focus, WED);
    expect(week.filter((d) => d.current).map((d) => d.key)).toEqual(['2025-09-24']);
    expect(week.filter((d) => d.future).map((d) => d.key)).toEqual([
      '2025-09-25',
      '2025-09-26',
      '2025-09-27',
      '2025-09-28',
    ]);
  });

  it('has no future left on a Sunday', () => {
    expect(focusWeek(focus, SUN).some((d) => d.future)).toBe(false);
  });
});

describe('focusTotal', () => {
  it('sums the week', () => {
    expect(focusTotal(focusWeek({ '2025-09-22': 50, '2025-09-24': 120 }, WED))).toBe(170);
  });

  it('is zero for an empty week', () => {
    expect(focusTotal(focusWeek({}, WED))).toBe(0);
  });
});

describe('focusAverage', () => {
  it('divides by the days that have happened, not by seven', () => {
    // Mon 60 + Wed 120 over three elapsed days (Mon, Tue, Wed).
    const week = focusWeek({ '2025-09-22': 60, '2025-09-24': 120 }, WED);
    expect(focusAverage(week)).toBe(60);
  });

  it('divides by seven once the week is over', () => {
    const week = focusWeek({ '2025-09-22': 70 }, SUN);
    expect(focusAverage(week)).toBe(10);
  });

  it('is zero rather than NaN when nothing has been logged', () => {
    expect(focusAverage(focusWeek({}, WED))).toBe(0);
  });
});

describe('focusPeak', () => {
  it('keeps an empty week off the floor so the chart has a scale', () => {
    expect(focusPeak(focusWeek({}, WED))).toBe(60);
  });

  it('rises to the tallest day', () => {
    expect(focusPeak(focusWeek({ '2025-09-24': 280 }, WED))).toBe(280);
  });
});

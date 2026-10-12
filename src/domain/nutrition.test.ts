import { describe, expect, it } from 'vitest';
import {
  eatenAverage,
  kcalGoal,
  kcalWeek,
  kcalOn,
  latestWeight,
  mealTotal,
  mealsOn,
  totalsOf,
  weightBounds,
  weightChange,
  weightSeries,
} from './nutrition';
import type { MealEntry, MealMap, WeightMap } from './types';

const entry = (kcal: number, label = ''): MealEntry => ({ id: String(kcal), label, kcal });

describe('mealTotal', () => {
  it('adds the day up', () => {
    expect(mealTotal([entry(420), entry(310), entry(95)])).toBe(825);
  });

  it('is zero for a day with nothing on it', () => {
    expect(mealTotal([])).toBe(0);
  });

  it('ignores an entry that somehow holds a non-number', () => {
    expect(mealTotal([entry(400), { id: 'x', label: 'bad', kcal: NaN }])).toBe(400);
  });
});

describe('mealsOn / kcalOn', () => {
  const meals: MealMap = { '2025-09-27': [entry(500), entry(250)] };

  it('reads a day that has entries', () => {
    expect(mealsOn(meals, '2025-09-27')).toHaveLength(2);
    expect(kcalOn(meals, '2025-09-27')).toBe(750);
  });

  it('gives an empty day rather than undefined', () => {
    expect(mealsOn(meals, '2025-09-26')).toEqual([]);
    expect(kcalOn(meals, '2025-09-26')).toBe(0);
  });
});

describe('kcalGoal', () => {
  it('fills toward the goal and says what is still to go', () => {
    expect(kcalGoal(1500, 2000)).toEqual({ filled: 0.75, toGo: 500, over: 0 });
  });

  it('is full at the goal, with nothing to go and nothing over', () => {
    expect(kcalGoal(2000, 2000)).toEqual({ filled: 1, toGo: 0, over: 0 });
  });

  it('stops the bar at full and counts what is past it', () => {
    expect(kcalGoal(2300, 2000)).toEqual({ filled: 1, toGo: 0, over: 300 });
  });

  it('starts empty, and a zero or broken target draws nothing', () => {
    expect(kcalGoal(0, 500)).toEqual({ filled: 0, toGo: 500, over: 0 });
    expect(kcalGoal(300, 0).filled).toBe(0);
    expect(kcalGoal(-50, 500).toGo).toBe(500);
  });
});

describe('weightSeries', () => {
  const today = new Date(2025, 8, 27);
  const weights: WeightMap = {
    '2025-09-27': 78.2,
    '2025-09-24': 78.9,
    '2025-09-20': 79.4,
    '2025-07-01': 82, // outside the window
  };

  it('returns only the days actually weighed, oldest first', () => {
    const s = weightSeries(weights, today, 30);
    expect(s.map((p) => p.kg)).toEqual([79.4, 78.9, 78.2]);
  });

  it('leaves out readings older than the window', () => {
    expect(weightSeries(weights, today, 30).some((p) => p.key === '2025-07-01')).toBe(false);
  });

  it('is empty when nothing has been weighed', () => {
    expect(weightSeries({}, today)).toEqual([]);
  });

  it('includes today', () => {
    expect(latestWeight(weightSeries(weights, today))?.key).toBe('2025-09-27');
  });
});

describe('weightChange', () => {
  const today = new Date(2025, 8, 27);

  it('is last minus first', () => {
    const s = weightSeries({ '2025-09-20': 80, '2025-09-27': 78.5 }, today);
    expect(weightChange(s)).toBeCloseTo(-1.5, 6);
  });

  it('is undefined with a single reading, not zero', () => {
    const s = weightSeries({ '2025-09-27': 78.5 }, today);
    expect(weightChange(s)).toBeUndefined();
  });

  it('is undefined with no readings at all', () => {
    expect(weightChange([])).toBeUndefined();
  });
});

describe('weightBounds', () => {
  const today = new Date(2025, 8, 27);

  it('always contains the data', () => {
    const s = weightSeries({ '2025-09-20': 80, '2025-09-27': 76 }, today);
    const b = weightBounds(s);
    expect(b.min).toBeLessThan(76);
    expect(b.max).toBeGreaterThan(80);
  });

  it('keeps a window around a nearly flat month, so noise is not drawn as a cliff', () => {
    const s = weightSeries({ '2025-09-20': 78.1, '2025-09-27': 78.3 }, today);
    const b = weightBounds(s);
    expect(b.max - b.min).toBeGreaterThanOrEqual(2);
  });

  it('survives an empty series rather than returning an inverted range', () => {
    const b = weightBounds([]);
    expect(b.max).toBeGreaterThan(b.min);
  });
});

describe('totalsOf', () => {
  it('adds calories and grams; a quick add counts its calories alone', () => {
    const day: MealEntry[] = [
      { id: 'a', label: 'Egg', kcal: 72, protein: 6.2, fat: 5, carbs: 0.5, grams: 50 },
      { id: 'b', label: 'Rice', kcal: 205, protein: 4.3, fat: 0.4, carbs: 44.5, grams: 158 },
      { id: 'c', label: '', kcal: 300 },
    ];
    expect(totalsOf(day)).toEqual({ kcal: 577, protein: 10.5, fat: 5.4, carbs: 45 });
    expect(totalsOf([])).toEqual({ kcal: 0, protein: 0, fat: 0, carbs: 0 });
  });
});

describe('kcalWeek', () => {
  // Thursday 1 October 2026.
  const today = new Date(2026, 9, 1);
  const meals: MealMap = { '2026-09-28': [entry(2000)], '2026-10-01': [entry(900), entry(600)] };

  it('is the week, Monday first', () => {
    const week = kcalWeek(meals, today);
    expect(week[0]).toMatchObject({ key: '2026-09-28', eaten: 2000 });
    expect(week[2]).toMatchObject({ key: '2026-09-30', eaten: 0 });
    expect(week[3]).toMatchObject({ key: '2026-10-01', eaten: 1500, current: true });
    expect(week[4].future).toBe(true);
  });

  it('averages the days something was eaten', () => {
    expect(eatenAverage(kcalWeek(meals, today))).toBe(1750);
  });
});

import { describe, expect, it } from 'vitest';
import { addDays, dkey } from './dates';
import { bestWeekday, insights, type InsightInput } from './insights';
import type { DayMap, Workout } from './types';

const TODAY = new Date(2026, 8, 28);
const key = (i: number) => dkey(addDays(TODAY, -i));

/** Twenty rated days: even days are gym days rated 5, odd days rated 3. */
function base(): InsightInput {
  const days: DayMap = {};
  const workouts: Workout[] = [];
  for (let i = 0; i < 20; i++) {
    const gym = i % 2 === 0;
    days[key(i)] = { rating: gym ? 5 : 3, text: '', closedAt: 0 };
    if (gym) workouts.push({ id: `w${i}`, date: key(i), name: 'Push', exercises: [], savedAt: 0 });
  }
  return { days, habits: [], logs: {}, focus: {}, workouts, meditation: {} };
}

describe('insights', () => {
  it('says nothing without enough rated days', () => {
    const input = base();
    input.days = { [key(0)]: { rating: 5, text: '', closedAt: 0 } };
    expect(insights(input, TODAY)).toEqual([]);
  });

  it('finds that training days are rated higher', () => {
    const [first] = insights(base(), TODAY);
    expect(first.id).toBe('trained');
    expect(first.withAvg).toBe(5);
    expect(first.withoutAvg).toBe(3);
    expect(first.diff).toBe(2);
    expect(first.withDays).toBe(10);
    expect(first.withoutDays).toBe(10);
  });

  it('weighs the days meditated against the rest', () => {
    const input = base();
    input.workouts = [];
    for (let i = 0; i < 20; i += 2) input.meditation[key(i)] = 10;
    const [first] = insights(input, TODAY);
    expect(first).toMatchObject({ id: 'meditated', diff: 2, withDays: 10 });
  });

  it('leaves out a factor with too few days on one side', () => {
    const input = base();
    // Focus on only two days: not enough to compare.
    input.focus = { [key(0)]: 180, [key(2)]: 180 };
    expect(insights(input, TODAY).some((x) => x.id === 'focus')).toBe(false);
  });

  it('drops differences too small to mean anything', () => {
    const input = base();
    for (const k of Object.keys(input.days)) input.days[k].rating = 4;
    expect(insights(input, TODAY)).toEqual([]);
  });

  it('skips a habit on days it was not due, and archived habits entirely', () => {
    const input = base();
    input.habits = [
      {
        id: 'r',
        name: 'Reading',
        type: 'check',
        target: 1,
        unit: '',
        step: 1,
        days: [0, 1, 2, 3, 4, 5, 6],
        created: '2026-01-01',
        category: 'reading',
      },
      {
        id: 'x',
        name: 'Old',
        type: 'check',
        target: 1,
        unit: '',
        step: 1,
        days: [0, 1, 2, 3, 4, 5, 6],
        created: '2026-01-01',
        category: 'default',
        archived: true,
      },
    ];
    input.logs = Object.fromEntries(
      // Mostly the training days, and one other — its own split, not a copy of "trained".
      Array.from({ length: 20 }, (_, i) => [
        key(i),
        { r: (i % 2 === 0 && i <= 10) || i === 1 ? 1 : 0, x: 1 },
      ]),
    );
    const ids = insights(input, TODAY, 90, 10).map((x) => x.id);
    // With one active habit, "most of your habits" is that habit — the same split, said once.
    expect(ids).toContain('habits');
    expect(ids).not.toContain('habit:r');
    expect(ids).not.toContain('habit:x');
  });
});

describe('bestWeekday', () => {
  it('names a weekday that stands out', () => {
    const days: DayMap = {};
    for (let i = 0; i < 28; i++) {
      const d = addDays(TODAY, -i);
      days[dkey(d)] = { rating: d.getDay() === 6 ? 5 : 3, text: '', closedAt: 0 };
    }
    expect(bestWeekday(days, TODAY)).toEqual({ weekday: 6, avg: 5, days: 4 });
  });

  it('stays quiet when every day is alike', () => {
    const days: DayMap = {};
    for (let i = 0; i < 28; i++) days[key(i)] = { rating: 4, text: '', closedAt: 0 };
    expect(bestWeekday(days, TODAY)).toBeUndefined();
  });
});

describe('insights, duplicates', () => {
  it('states a split once, however many factors share it', () => {
    const input = base();
    // A habit done exactly on the training days says what "you trained" says.
    input.habits = [
      {
        id: 'g',
        name: 'Gym',
        type: 'check',
        target: 1,
        unit: '',
        step: 1,
        days: [0, 1, 2, 3, 4, 5, 6],
        created: '2026-01-01',
        category: 'strength',
      },
    ];
    input.logs = Object.fromEntries(
      Array.from({ length: 20 }, (_, i) => [key(i), { g: i % 2 === 0 ? 1 : 0 }]),
    );
    const ids = insights(input, TODAY, 90, 10).map((x) => x.id);
    expect(ids).toEqual(['trained']);
  });
});

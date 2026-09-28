import { describe, expect, it } from 'vitest';
import { isWeekly, showsOn, weekDone, weekMet, weeklyStreak } from './weekly';
import type { Habit, LogMap } from './types';

// 2026-09-28 is a Monday.
const MON = new Date(2026, 8, 28);
const at = (day: number) => new Date(2026, 8, 28 + day);
const key = (day: number) => {
  const d = at(day);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const gym: Habit = {
  id: 'g',
  name: 'Gym',
  type: 'check',
  target: 1,
  unit: '',
  step: 1,
  days: [0, 1, 2, 3, 4, 5, 6],
  created: '2026-01-01',
  category: 'strength',
  perWeek: 3,
};

const done = (...days: number[]): LogMap => Object.fromEntries(days.map((d) => [key(d), { g: 1 }]));

describe('isWeekly', () => {
  it('needs a number of times', () => {
    expect(isWeekly(gym)).toBe(true);
    expect(isWeekly({ perWeek: undefined })).toBe(false);
    expect(isWeekly({ perWeek: 0 })).toBe(false);
  });
});

describe('weekDone and weekMet', () => {
  it('counts done days of the week so far', () => {
    const logs = done(0, 2, 5);
    expect(weekDone(logs, gym, at(1))).toBe(1);
    expect(weekDone(logs, gym, at(6))).toBe(3);
  });
  it('knows when a week reached its number, and keeps weeks apart', () => {
    expect(weekMet(done(0, 2, 5), gym, MON)).toBe(true);
    expect(weekMet(done(0, 2), gym, MON)).toBe(false);
    // Sunday of the previous week does not count toward this one.
    expect(weekDone(done(-1, 0), gym, at(0))).toBe(1);
  });
});

describe('showsOn', () => {
  it('is on the wall every day until the number is reached', () => {
    const logs = done(0, 1);
    expect(showsOn(logs, gym, at(2))).toBe(true);
  });
  it('steps aside for the rest of the week once met, except on a done day', () => {
    const logs = done(0, 1, 2);
    expect(showsOn(logs, gym, at(2))).toBe(true); // done that day — keeps its card
    expect(showsOn(logs, gym, at(3))).toBe(false);
    expect(showsOn(logs, gym, at(7))).toBe(true); // a new week
  });
  it('is never shown before the habit existed', () => {
    expect(showsOn({}, { ...gym, created: key(3) }, at(2))).toBe(false);
  });
  it('always shows a set-day habit (the caller checks its days)', () => {
    expect(showsOn({}, { ...gym, perWeek: undefined }, at(2))).toBe(true);
  });
});

describe('weeklyStreak', () => {
  it('counts met weeks back from this one', () => {
    const logs = done(-14, -13, -12, -7, -6, -5, 0, 1, 2);
    expect(weeklyStreak(logs, gym, at(3))).toBe(3);
  });
  it('lets an open week neither add nor break the run', () => {
    const logs = done(-7, -6, -5, 0);
    expect(weeklyStreak(logs, gym, at(1))).toBe(1);
  });
  it('stops at a missed week', () => {
    const logs = done(-14, -13, -12, -7, 0, 1, 2);
    expect(weeklyStreak(logs, gym, at(4))).toBe(1);
  });
  it('does not count weeks before the habit existed as misses', () => {
    const fresh = { ...gym, created: key(-7) };
    const logs = done(-7, -6, -5, 0, 1, 2);
    expect(weeklyStreak(logs, fresh, at(4))).toBe(2);
  });
});

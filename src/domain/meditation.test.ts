import { describe, expect, it } from 'vitest';
import {
  cleanLength,
  cleanMeditation,
  DEFAULT_LENGTH,
  effectiveMeditation,
  meditationDays,
  meditationStats,
  normalizeMeditation,
  pauseSitting,
  resumeSitting,
  sittingLeft,
  sittingMinutes,
  startSitting,
} from './meditation';
import type { Habit } from './types';

const habit = (over: Partial<Habit> = {}): Habit => ({
  id: 'm',
  name: 'Meditate',
  type: 'count',
  target: 10,
  unit: 'time',
  step: 5,
  days: [0, 1, 2, 3, 4, 5, 6],
  created: '2026-12-01',
  category: 'meditate',
  ...over,
});

const TODAY = new Date(2026, 11, 28);
const MIN = 60_000;

describe('the minutes kept', () => {
  it('keeps whole minutes within a day, and only an offered length', () => {
    expect(cleanMeditation(12.6)).toBe(13);
    expect(cleanMeditation(-4)).toBe(0);
    expect(cleanMeditation(99_999)).toBe(1440);
    expect(cleanMeditation(NaN)).toBe(0);
    expect(cleanLength(20)).toBe(20);
    expect(cleanLength(7)).toBe(DEFAULT_LENGTH);
    expect(cleanLength('20')).toBe(DEFAULT_LENGTH);
  });

  it('reads a kept record back safely', () => {
    expect(
      normalizeMeditation({
        '2026-12-27': 12.4,
        '2026-12-26': 0,
        '2026-12-25': 'ten',
        yesterday: 10,
      }),
    ).toEqual({ '2026-12-27': 12 });
    expect(normalizeMeditation(null)).toEqual({});
    expect(normalizeMeditation([5])).toEqual({});
  });

  it('gives the last thirty days, oldest first, and what they add up to', () => {
    const days = meditationDays(
      { '2026-12-28': 10, '2026-12-20': 25, '2026-11-29': 5, '2026-11-28': 60 },
      TODAY,
    );
    expect(days).toHaveLength(30);
    expect(days[0].key).toBe('2026-11-29');
    expect(days[29]).toMatchObject({ key: '2026-12-28', minutes: 10, current: true });
    expect(meditationStats(days)).toEqual({ total: 40, days: 3, longest: 25 });
    expect(meditationStats([])).toEqual({ total: 0, days: 0, longest: 0 });
  });
});

describe('effectiveMeditation', () => {
  it("folds in a timed habit's own entry where it is larger", () => {
    const map = { '2026-12-27': 20, '2026-12-28': 5 };
    const logs = { '2026-12-26': { m: 10 }, '2026-12-27': { m: 10 }, '2026-12-28': { m: 15 } };
    expect(effectiveMeditation(map, logs, [habit()])).toEqual({
      '2026-12-26': 10,
      '2026-12-27': 20,
      '2026-12-28': 15,
    });
  });

  it('reads a habit counted in hours as minutes', () => {
    const logs = { '2026-12-26': { m: 0.5 } };
    expect(effectiveMeditation({}, logs, [habit({ unit: 'hours' })])).toEqual({
      '2026-12-26': 30,
    });
  });

  it('takes no time from a habit that is only ticked, and gives the same object back', () => {
    const map = { '2026-12-27': 20 };
    const logs = { '2026-12-26': { m: 1 } };
    const tick = habit({ type: 'check', unit: '', target: 1 });
    expect(effectiveMeditation(map, logs, [tick])).toBe(map);
    expect(effectiveMeditation(map, logs, [])).toBe(map);
  });
});

describe('a sitting', () => {
  const at = new Date(2026, 11, 28, 23, 55).getTime();

  it('counts down to its deadline and belongs to the day it began', () => {
    const s = startSitting(10, at);
    expect(s.key).toBe('2026-12-28');
    expect(sittingLeft(s, at)).toBe(10 * MIN);
    expect(sittingLeft(s, at + 4 * MIN)).toBe(6 * MIN);
    expect(sittingLeft(s, at + 60 * MIN)).toBe(0);
    expect(sittingMinutes(s, at + 60 * MIN)).toBe(10);
  });

  it('holds what was left while paused, however long the pause', () => {
    const paused = pauseSitting(startSitting(10, at), at + 3 * MIN);
    expect(sittingLeft(paused, at + 50 * MIN)).toBe(7 * MIN);
    expect(pauseSitting(paused, at + 60 * MIN)).toBe(paused);
    const on = resumeSitting(paused, at + 50 * MIN);
    expect(sittingLeft(on, at + 52 * MIN)).toBe(5 * MIN);
    expect(resumeSitting(on, at + 53 * MIN)).toBe(on);
    expect(sittingMinutes(on, at + 52 * MIN)).toBe(5);
  });

  it('keeps whole minutes only when it is ended early', () => {
    const s = startSitting(10, at);
    expect(sittingMinutes(s, at + 59_000)).toBe(0);
    expect(sittingMinutes(s, at + 2 * MIN + 30_000)).toBe(2);
  });

  it('never shows more than its length when the clock is set back', () => {
    expect(sittingLeft(startSitting(5, at), at - 60 * MIN)).toBe(5 * MIN);
  });
});

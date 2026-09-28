import { describe, expect, it } from 'vitest';
import {
  addDays,
  DAY,
  dkey,
  greeting,
  longDate,
  pkey,
  shortDate,
  timeOfDay,
  today,
  WEEK,
} from './dates';

describe('dates', () => {
  it('formats a local calendar key', () => {
    expect(dkey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('round-trips a key through pkey', () => {
    const k = '2026-09-26';
    expect(dkey(pkey(k))).toBe(k);
  });

  it('keeps the key local across a DST-style late hour', () => {
    // 23:30 local must still belong to the same calendar day, not to the next UTC day.
    expect(dkey(new Date(2026, 2, 29, 23, 30))).toBe('2026-03-29');
  });

  it('starts today at local midnight', () => {
    const t = today();
    expect([t.getHours(), t.getMinutes(), t.getSeconds(), t.getMilliseconds()]).toEqual([
      0, 0, 0, 0,
    ]);
  });

  it('shifts days in both directions', () => {
    expect(dkey(addDays(pkey('2026-03-01'), -1))).toBe('2026-02-28');
    expect(dkey(addDays(pkey('2026-12-31'), 1))).toBe('2027-01-01');
  });

  it('orders the week Monday-first with JS getDay indices', () => {
    expect(WEEK).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it('renders the header date in English', () => {
    expect(longDate(new Date(2026, 8, 26))).toBe('Saturday, 26 September');
  });

  it('renders a compact date', () => {
    expect(shortDate(new Date(2026, 8, 26).getTime())).toBe('26 Sep');
  });

  it('has a day in milliseconds', () => {
    expect(DAY).toBe(24 * 60 * 60 * 1000);
  });
});

describe('timeOfDay', () => {
  it('picks the hero photo for each window', () => {
    const at = (h: number) => timeOfDay(new Date(2026, 8, 26, h));
    expect(at(5)).toBe('morning');
    expect(at(7)).toBe('morning');
    expect(at(8)).toBe('daytime');
    expect(at(14)).toBe('daytime');
    expect(at(15)).toBe('afternoon');
    expect(at(18)).toBe('afternoon');
    expect(at(19)).toBe('night');
    expect(at(23)).toBe('night');
    expect(at(4)).toBe('night');
  });
});

describe('greeting', () => {
  const at = (h: number) => greeting(new Date(2026, 8, 28, h));
  it('says morning from five until noon', () => {
    expect(at(5)).toBe('Good morning');
    expect(at(11)).toBe('Good morning');
  });
  it('says afternoon until five, and evening through the night', () => {
    expect(at(12)).toBe('Good afternoon');
    expect(at(16)).toBe('Good afternoon');
    expect(at(17)).toBe('Good evening');
    expect(at(23)).toBe('Good evening');
    expect(at(3)).toBe('Good evening');
  });
});

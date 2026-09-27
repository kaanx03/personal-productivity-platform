import { describe, expect, it } from 'vitest';
import { TIME_UNIT, formatDuration, isTimeUnit, timeIncrement } from './duration';

describe('formatDuration', () => {
  it('reads as minutes below an hour', () => {
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(5)).toBe('5m');
  });

  it('drops the minutes when there are none', () => {
    expect(formatDuration(360)).toBe('6h');
    expect(formatDuration(60)).toBe('1h');
  });

  it('drops the hours when there are none', () => {
    expect(formatDuration(0)).toBe('0m');
  });

  it('shows both when both are there', () => {
    expect(formatDuration(90)).toBe('1h 30m');
    expect(formatDuration(135)).toBe('2h 15m');
  });

  it('never renders a negative duration', () => {
    expect(formatDuration(-30)).toBe('0m');
  });

  it('rounds rather than showing a fraction of a minute', () => {
    expect(formatDuration(89.6)).toBe('1h 30m');
  });
});

describe('isTimeUnit', () => {
  it('matches the unit regardless of case and spacing', () => {
    expect(isTimeUnit(TIME_UNIT)).toBe(true);
    expect(isTimeUnit(' Time ')).toBe(true);
  });

  it('does not match anything else', () => {
    expect(isTimeUnit('hours')).toBe(false);
    expect(isTimeUnit('')).toBe(false);
  });
});

describe('timeIncrement', () => {
  it('moves in quarter hours up to two hours', () => {
    expect(timeIncrement(0)).toBe(15);
    expect(timeIncrement(45)).toBe(15);
    expect(timeIncrement(119)).toBe(15);
  });

  it('moves in half hours beyond that', () => {
    expect(timeIncrement(120)).toBe(30);
    expect(timeIncrement(360)).toBe(30);
  });
});

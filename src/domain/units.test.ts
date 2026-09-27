import { describe, expect, it } from 'vitest';
import { TIME_UNIT } from './duration';
import { UNIT_PRESETS, presetFor, targetIncrement } from './units';

describe('unit presets', () => {
  it('offers the units the app actually seeds habits with', () => {
    const units = UNIT_PRESETS.map((p) => p.unit);
    for (const expected of ['steps', TIME_UNIT, 'km', 'pages', 'glasses']) {
      expect(units).toContain(expected);
    }
  });

  it('offers one unit for time instead of making you choose minutes or hours', () => {
    const units = UNIT_PRESETS.map((p) => p.unit);
    expect(units).not.toContain('minutes');
    expect(units).not.toContain('hours');
    expect(units).not.toContain('reps');
    expect(units).not.toContain('sets');
  });

  it('gives every preset a step that divides into a whole-ish target', () => {
    for (const p of UNIT_PRESETS) {
      expect(p.step).toBeGreaterThan(0);
      expect(p.target).toBeGreaterThanOrEqual(p.step);
    }
  });

  it('looks presets up case- and space-insensitively', () => {
    expect(presetFor('Time')?.step).toBe(15);
    expect(presetFor('  steps ')?.target).toBe(10000);
  });

  it('returns nothing for a unit the user invented', () => {
    expect(presetFor('bananas')).toBeUndefined();
  });
});

describe('targetIncrement', () => {
  it('grows with the magnitude', () => {
    expect(targetIncrement(5)).toBe(1);
    expect(targetIncrement(30)).toBe(5);
    expect(targetIncrement(200)).toBe(25);
    expect(targetIncrement(1000)).toBe(100);
    expect(targetIncrement(5000)).toBe(500);
    expect(targetIncrement(20000)).toBe(1000);
  });

  it('stays roughly proportional, so nudging feels the same at every scale', () => {
    for (const v of [20, 50, 100, 400, 1000, 1999, 6000, 10000, 50000]) {
      const share = targetIncrement(v) / v;
      expect(share).toBeGreaterThan(0.01);
      expect(share).toBeLessThanOrEqual(0.25);
    }
  });

  it('never moves further than the value itself', () => {
    for (const v of [1, 5, 19, 25, 99, 120]) {
      expect(targetIncrement(v)).toBeLessThanOrEqual(Math.max(1, v));
    }
  });

  it('is never zero, so a press always moves', () => {
    for (const v of [0, 1, 9.5, 49, 199, 999, 4999]) {
      expect(targetIncrement(v)).toBeGreaterThan(0);
    }
  });

  it('moves time in quarter and half hours rather than percentages', () => {
    expect(targetIncrement(60, TIME_UNIT)).toBe(15);
    expect(targetIncrement(360, TIME_UNIT)).toBe(30);
    expect(targetIncrement(360, ' Time ')).toBe(30);
    // Without the unit, 360 is just a number and takes the magnitude table.
    expect(targetIncrement(360)).toBe(25);
  });

  it('lands the presets on their own targets in a few presses', () => {
    // What actually happens: pick a unit, then nudge. Ten presses either way is plenty.
    for (const start of [10000, 6, 30, 8]) {
      let value = start;
      for (let i = 0; i < 10; i++) value += targetIncrement(value);
      expect(value).toBeGreaterThan(start);
      expect(value).toBeLessThan(start * 2.5 + 10);
    }
  });
});

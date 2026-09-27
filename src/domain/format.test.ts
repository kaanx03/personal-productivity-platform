import { describe, expect, it } from 'vitest';
import { decimalsForStep, num, pct, plural } from './format';

describe('num', () => {
  it('groups thousands', () => {
    expect(num(1234)).toBe('1,234');
  });

  it('keeps at most one decimal', () => {
    expect(num(3.14159)).toBe('3.1');
    expect(num(5)).toBe('5');
  });
});

describe('pct', () => {
  it('rounds to a whole percent', () => {
    expect(pct(1, 3)).toBe(33);
  });

  it('caps at 100 when the target is exceeded', () => {
    expect(pct(15, 10)).toBe(100);
  });

  it('is 0 for a zero or negative target rather than Infinity', () => {
    expect(pct(5, 0)).toBe(0);
    expect(pct(5, -1)).toBe(0);
  });
});

describe('plural', () => {
  it('pluralizes only above one', () => {
    expect(plural(0, 'day')).toBe('0 days');
    expect(plural(1, 'day')).toBe('1 day');
    expect(plural(2, 'day')).toBe('2 days');
  });
});

describe('decimalsForStep', () => {
  it('shows whole numbers for whole steps', () => {
    expect(decimalsForStep(1)).toBe(0);
    expect(decimalsForStep(500)).toBe(0);
  });

  it('keeps one decimal for a half step', () => {
    expect(decimalsForStep(0.5)).toBe(1);
    expect(decimalsForStep(2.5)).toBe(1);
  });

  it('keeps two for a hundredth, and no more', () => {
    expect(decimalsForStep(0.25)).toBe(2);
    expect(decimalsForStep(0.125)).toBe(2);
  });

  it('falls back to whole numbers for nonsense input', () => {
    expect(decimalsForStep(0)).toBe(0);
    expect(decimalsForStep(-1)).toBe(0);
    expect(decimalsForStep(Number.NaN)).toBe(0);
  });
});

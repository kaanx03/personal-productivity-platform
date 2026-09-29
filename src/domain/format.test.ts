import { describe, expect, it } from 'vitest';
import { decimalsForStep, money, moneySign, num, pct } from './format';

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

describe('money', () => {
  it('marks each currency its own way, in whole units', () => {
    expect(money(3000.75, 'TRY')).toBe('₺3,000');
    expect(money(3000, 'PLN')).toBe('3,000 zł');
    expect(money(3000, 'USD')).toBe('$3,000');
    expect(money(12, 'EUR')).toBe('€12');
    expect(moneySign('PLN')).toBe('zł');
  });
});

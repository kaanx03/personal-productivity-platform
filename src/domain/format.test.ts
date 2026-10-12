import { describe, expect, it } from 'vitest';
import {
  decimalsForStep,
  digitsFor,
  money,
  moneySign,
  num,
  numberDraft,
  numberFrom,
  pct,
} from './format';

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

describe('numberDraft', () => {
  it('keeps digits only where a field takes whole numbers', () => {
    expect(numberDraft('8432', 0)).toBe('8432');
    expect(numberDraft('-100', 0)).toBe('100');
    expect(numberDraft('5.5', 0)).toBe('55');
    expect(numberDraft('1e5', 0)).toBe('15');
    expect(numberDraft(' 12 abc ', 0)).toBe('12');
  });

  it('takes one separator and no more decimals than the field keeps', () => {
    expect(numberDraft('72.35', 1)).toBe('72.3');
    expect(numberDraft('72,5', 1)).toBe('72.5');
    expect(numberDraft('1.2.3', 2)).toBe('1.23');
    expect(numberDraft('.5', 1)).toBe('0.5');
    expect(numberDraft('-2.5', 2)).toBe('2.5');
  });

  it('caps the whole part', () => {
    expect(numberDraft('1234567', 0, 6)).toBe('123456');
    expect(numberDraft('999.99', 1, 2)).toBe('99.9');
  });
});

describe('digitsFor', () => {
  it('counts the whole digits of the largest value', () => {
    expect(digitsFor(100_000)).toBe(6);
    expect(digitsFor(40)).toBe(2);
    expect(digitsFor(Number.POSITIVE_INFINITY)).toBe(9);
  });
});

describe('numberFrom', () => {
  const field = { decimals: 1, min: 30, max: 300 };

  it('rounds to the field and holds it in range', () => {
    expect(numberFrom('72.34', field)).toBe(72.3);
    expect(numberFrom('5', field)).toBe(30);
    expect(numberFrom('900', field)).toBe(300);
    expect(numberFrom('8432.6', { decimals: 0, min: 0, max: 100_000 })).toBe(8433);
  });

  it('gives nothing for nothing typed', () => {
    expect(numberFrom('', field)).toBeNull();
    expect(numberFrom('.', field)).toBeNull();
  });
});

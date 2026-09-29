import type { Currency } from './types';

/** Display formatting. */

/** `num` — up to one decimal, thousands separated: `1,234.5`. */
export const num = (v: number): string => v.toLocaleString('en-US', { maximumFractionDigits: 1 });

/** How each money is marked: its sign, and whether it goes before the figure or after. */
const MONEY: Record<Currency, { sign: string; after: boolean }> = {
  TRY: { sign: '₺', after: false },
  PLN: { sign: 'zł', after: true },
  USD: { sign: '$', after: false },
  EUR: { sign: '€', after: false },
};

/** The sign of a money on its own — `₺`, `zł`, `$`, `€`. */
export const moneySign = (currency: Currency): string => MONEY[currency].sign;

/**
 * An amount of money, whole units, grouped: `₺3,000`, `3,000 zł`, `$3,000`. Cents are
 * noise for what a habit cost or saved.
 */
export function money(v: number, currency: Currency): string {
  const figure = Math.floor(v).toLocaleString('en-US', { maximumFractionDigits: 0 });
  const { sign, after } = MONEY[currency];
  return after ? `${figure} ${sign}` : `${sign}${figure}`;
}

/** Percent, clamped to 0–100 and rounded — every progress indicator goes through this. */
export const pct = (value: number, target: number): number =>
  target <= 0 ? 0 : Math.min(100, Math.round((value / target) * 100));

/**
 * How many decimals a step implies. A step of 1 or 500 means whole numbers; 0.5 means one.
 *
 * This is the rule that keeps a counter honest: never show a precision the user cannot
 * enter. Without it an animated figure drifts through 10.1, 10.2 on its way from 10 to 11.
 */
export function decimalsForStep(step: number): number {
  if (!Number.isFinite(step) || step <= 0 || Number.isInteger(step)) return 0;
  const tail = String(step).split('.')[1];
  return tail ? Math.min(tail.length, 2) : 0;
}

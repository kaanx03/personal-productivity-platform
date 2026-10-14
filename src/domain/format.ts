import type { Currency } from './types';

/**
 * Display formatting.
 *
 * Each formatter is made once and kept: `toLocaleString` with options builds a new one on
 * every call, and a page draws hundreds of figures. On a slow phone that was 40 to 90 ms of
 * every page change (measured, October 2026).
 */

const ONE_DECIMAL = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const FIXED = new Map<number, Intl.NumberFormat>();

/** `num` — up to one decimal, thousands separated: `1,234.5`. */
export const num = (v: number): string => ONE_DECIMAL.format(v);

/** Exactly `digits` decimals, thousands separated: a weight reads `81.0`. */
export function fixedDigits(v: number, digits: number): string {
  let f = FIXED.get(digits);
  if (!f) {
    f = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    FIXED.set(digits, f);
  }
  return f.format(v);
}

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
  const figure = WHOLE.format(Math.floor(v));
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

/** Digits in the whole part of the largest value a field takes; nine when there is no end. */
export const digitsFor = (max: number): number =>
  Number.isFinite(max) && max > 0 ? String(Math.floor(max)).length : 9;

/**
 * What a number field may hold while it is typed: digits, and — where the field takes
 * decimals — one separator (a comma reads as a point) with at most `decimals` digits after
 * it. No sign, no exponent, no spaces, no letters: every number the app asks for is zero
 * or more, so a minus is not a character it accepts. The whole part is capped at
 * `maxDigits`. A paste goes through the same filter, so nothing else can get in.
 */
export function numberDraft(text: string, decimals: number, maxDigits = 9): string {
  let out = '';
  let whole = 0;
  let frac = 0;
  let separated = false;
  for (const ch of text) {
    if (ch >= '0' && ch <= '9') {
      if (separated) {
        if (frac < decimals) {
          out += ch;
          frac++;
        }
      } else if (whole < maxDigits) {
        out += ch;
        whole++;
      }
    } else if ((ch === '.' || ch === ',') && decimals > 0 && !separated) {
      out += whole ? '.' : '0.';
      separated = true;
    }
  }
  return out;
}

/**
 * A typed number made fit to keep: rounded to `decimals`, then held within the field's
 * range. Null when nothing usable was typed, so the old value stands.
 */
export function numberFrom(
  draft: string,
  { decimals, min, max }: { decimals: number; min: number; max: number },
): number | null {
  if (!/\d/.test(draft)) return null;
  const n = Number(draft);
  if (!Number.isFinite(n)) return null;
  const f = 10 ** decimals;
  return Math.min(max, Math.max(min, Math.round(n * f) / f));
}

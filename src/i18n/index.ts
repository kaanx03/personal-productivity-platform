import { enUS } from 'date-fns/locale';
import { longDate, monthYear, shortDate } from '../domain/dates';
import { formatDuration } from '../domain/duration';
import { num } from '../domain/format';
import { en, type MessageKey } from './en';

/**
 * Every piece of text the interface shows, in one place — a key in `en.ts` — and the
 * formatting the pages share: numbers, durations, dates and weekday names.
 *
 * `{name}` in a message is filled from `vars`; a number there is written with its
 * grouping (`1,290`). A counted message comes in a `.one` / `.other` pair (`tn`).
 */

export type { MessageKey };
export type Vars = Record<string, string | number>;

/** A message with `{name}` filled from `vars`. */
export function t(key: MessageKey, vars?: Vars): string {
  const text = en[key] ?? key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const v = vars[name];
    return v === undefined ? whole : typeof v === 'number' ? num(v) : v;
  });
}

/** A counted message: `key.one` for one, `key.other` otherwise; `{n}` is the count. */
export function tn(key: string, n: number, vars?: Vars): string {
  const which = (n === 1 ? `${key}.one` : `${key}.other`) as MessageKey;
  return t(which, { n, ...vars });
}

/** How wide a weekday is written: `M`, `Mon`, `Monday`. */
export type DayWidth = 'min' | 'abbr' | 'full';

export type I18n = {
  t: (key: MessageKey, vars?: Vars) => string;
  /** A counted message — `tn('count.day', 3)` → "3 days". */
  tn: (key: string, n: number, vars?: Vars) => string;
  num: (v: number) => string;
  /** A number with exactly `digits` decimals — a weight reads `81.0`. */
  fixed: (v: number, digits: number) => string;
  duration: (minutes: number) => string;
  longDate: (d: Date) => string;
  shortDate: (ts: number) => string;
  /** `September 2026`. */
  monthYear: (d: Date) => string;
  /** A weekday by its JS `getDay()` number. */
  day: (index: number, width: DayWidth) => string;
};

const WIDTH = { min: 'narrow', abbr: 'abbreviated', full: 'wide' } as const;

const TEXT: I18n = {
  t,
  tn,
  num,
  fixed: (v, digits) =>
    v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }),
  duration: formatDuration,
  longDate,
  shortDate,
  monthYear,
  day: (index, width) =>
    enUS.localize.day(index as 0 | 1 | 2 | 3 | 4 | 5 | 6, { width: WIDTH[width] }),
};

/** The text and formatting, for a component. */
export const useI18n = (): I18n => TEXT;

/** The same, outside a component — a toast, a notification. */
export const i18n = (): I18n => TEXT;

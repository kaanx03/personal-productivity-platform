import { describe, expect, it } from 'vitest';
import { en, type MessageKey } from './en';
import { t, tn } from './index';

const keys = Object.keys(en) as MessageKey[];

describe('the messages', () => {
  it('leave nothing empty', () => {
    expect(keys.filter((k) => !en[k].trim())).toEqual([]);
  });

  // `Documents\Aura` needs its backslash doubled in the source; single, it reads DocumentsAura.
  it('keep the backslash in the export folder', () => {
    expect(keys.filter((k) => /DocumentsAura/.test(en[k]))).toEqual([]);
  });
});

describe('counted messages', () => {
  it('come in pairs', () => {
    const ones = keys.filter((k) => k.endsWith('.one')).map((k) => k.slice(0, -4));
    const others = keys.filter((k) => k.endsWith('.other')).map((k) => k.slice(0, -6));
    expect(ones.sort()).toEqual(others.sort());
  });

  it('pick the form by the count', () => {
    expect(tn('count.day', 1)).toBe('1 day');
    expect(tn('count.day', 3)).toBe('3 days');
  });
});

describe('t', () => {
  it('fills placeholders, a number with its grouping', () => {
    expect(t('mood.average', { n: 3.5 })).toBe('3.5 average');
    expect(t('kcal.over', { n: 1290 })).toBe('1,290 over');
  });

  it('leaves a placeholder with no value as it is', () => {
    expect(t('app.habitDeleted')).toBe('{name} deleted.');
  });
});

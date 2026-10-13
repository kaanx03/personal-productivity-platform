import { describe, expect, it } from 'vitest';
import type { AppState } from '../domain/types';
import { emptyState } from '../store/seed';
import { copyText, parseCopy } from './copy';

const withHabit = (): AppState => ({
  ...emptyState(),
  habits: [
    {
      id: 'h1',
      name: 'Walk',
      type: 'check',
      target: 1,
      unit: '',
      step: 1,
      days: [1, 3, 5],
      created: '2026-10-01',
      category: 'steps',
    },
  ],
  logs: { '2026-10-12': { h1: 1 } },
});

describe('a copy as a file', () => {
  it('reads back what was saved', () => {
    const parsed = parseCopy(copyText(withHabit(), new Date('2026-10-13T08:00:00Z')));
    expect(parsed.status).toBe('read');
    if (parsed.status !== 'read') return;
    expect(parsed.state.habits.map((h) => h.name)).toEqual(['Walk']);
    expect(parsed.state.logs['2026-10-12']).toEqual({ h1: 1 });
  });

  it('refuses what is not an Aura copy', () => {
    expect(parseCopy('not json').status).toBe('notACopy');
    expect(parseCopy('{"app":"other","tables":{}}').status).toBe('notACopy');
    expect(parseCopy('{"app":"aura","tables":{"habits":"no"}}').status).toBe('notACopy');
    // No meta row: not a record at all.
    expect(parseCopy('{"app":"aura","tables":{"habits":[]}}').status).toBe('notACopy');
  });

  it('refuses a copy with nothing in it', () => {
    expect(parseCopy(copyText(emptyState(), new Date())).status).toBe('empty');
  });

  it('keeps only text, numbers and nothing from a row', () => {
    const text = copyText(withHabit(), new Date());
    const raw = JSON.parse(text) as { tables: { habits: Record<string, unknown>[] } };
    raw.tables.habits[0].name = { evil: true };
    raw.tables.habits[0].target = Number.POSITIVE_INFINITY;
    const parsed = parseCopy(JSON.stringify(raw));
    expect(parsed.status).toBe('read');
    if (parsed.status !== 'read') return;
    const h = parsed.state.habits[0];
    expect(typeof h?.name === 'string' || h === undefined).toBe(true);
  });
});

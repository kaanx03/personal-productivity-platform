import { describe, expect, it } from 'vitest';
import { diffRows, rowsToState, stateToRows } from '../db/rows';
import type { AppState } from '../domain/types';
import { emptyState } from '../store/seed';
import {
  SentLately,
  alreadyIn,
  applyToMirror,
  cloneMirror,
  mirrorOf,
  mirrorTables,
  opFromChange,
  replaceEqualDeep,
  sameRow,
} from './mirror';

const base = (): AppState => ({
  ...emptyState(),
  habits: [
    {
      id: 'h1',
      name: 'Read',
      type: 'count',
      target: 20,
      unit: 'pages',
      step: 5,
      days: [0, 1, 2, 3, 4, 5, 6],
      created: '2026-10-01',
      category: 'reading',
    },
  ],
  logs: { '2026-10-11': { h1: 10 }, '2026-10-12': { h1: 20 } },
});

describe('the mirror', () => {
  it('turns tables into maps by key and back', () => {
    const tables = stateToRows(base());
    const m = mirrorOf(tables);
    expect(m.habit_logs.size).toBe(2);
    expect(mirrorTables(m).habit_logs).toHaveLength(2);
  });

  it('applies upserts and deletes in order', () => {
    const m = mirrorOf(stateToRows(base()));
    applyToMirror(m, [
      { table: 'habit_logs', kind: 'delete', key: { date: '2026-10-11', habit_id: 'h1' } },
      {
        table: 'habit_logs',
        kind: 'upsert',
        row: { date: '2026-10-13', habit_id: 'h1', value: 5 },
      },
    ]);
    expect([...m.habit_logs.values()].map((r) => r.date).sort()).toEqual([
      '2026-10-12',
      '2026-10-13',
    ]);
  });

  it('copies without sharing the maps', () => {
    const m = mirrorOf(stateToRows(base()));
    const c = cloneMirror(m);
    applyToMirror(c, [
      { table: 'habit_logs', kind: 'delete', key: { date: '2026-10-12', habit_id: 'h1' } },
    ]);
    expect(m.habit_logs.size).toBe(2);
    expect(c.habit_logs.size).toBe(1);
  });

  it('knows a change it already holds', () => {
    const m = mirrorOf(stateToRows(base()));
    const row = { date: '2026-10-12', habit_id: 'h1', value: 20 };
    expect(alreadyIn(m, { table: 'habit_logs', kind: 'upsert', row })).toBe(true);
    expect(alreadyIn(m, { table: 'habit_logs', kind: 'upsert', row: { ...row, value: 21 } })).toBe(
      false,
    );
    expect(
      alreadyIn(m, {
        table: 'habit_logs',
        kind: 'delete',
        key: { date: '2000-01-01', habit_id: 'h1' },
      }),
    ).toBe(true);
  });

  it('treats a missing value and a NULL alike', () => {
    expect(sameRow({ a: 1, b: null }, { a: 1 })).toBe(true);
    expect(sameRow({ a: 1 }, { a: 2 })).toBe(false);
  });
});

describe('a change from Realtime', () => {
  it('drops the owner column and keeps the row', () => {
    const op = opFromChange({
      table: 'steps',
      eventType: 'INSERT',
      new: { user_id: 'u', date: '2026-10-12', count: 8000 },
      old: {},
    });
    expect(op).toEqual({
      table: 'steps',
      kind: 'upsert',
      row: { date: '2026-10-12', count: 8000 },
    });
  });

  it('reads a delete by its key alone', () => {
    const op = opFromChange({
      table: 'habit_logs',
      eventType: 'DELETE',
      new: {},
      old: { user_id: 'u', date: '2026-10-12', habit_id: 'h1' },
    });
    expect(op).toEqual({
      table: 'habit_logs',
      kind: 'delete',
      key: { date: '2026-10-12', habit_id: 'h1' },
    });
  });

  it('ignores a table the app does not keep, and a delete without its whole key', () => {
    expect(
      opFromChange({ table: 'other', eventType: 'INSERT', new: { id: 1 }, old: {} }),
    ).toBeNull();
    expect(
      opFromChange({ table: 'habit_logs', eventType: 'DELETE', new: {}, old: { date: 'x' } }),
    ).toBeNull();
  });
});

describe('echoes of what was sent', () => {
  const row = (value: number) => ({ date: '2026-10-12', habit_id: 'h1', value });
  const up = (value: number) => ({
    table: 'habit_logs' as const,
    kind: 'upsert' as const,
    row: row(value),
  });

  it('recognises a late echo of an earlier write to the same row', () => {
    const sent = new SentLately(30_000);
    sent.note([up(1)], 0);
    sent.note([up(2)], 100);
    expect(sent.isEcho(up(1), 300)).toBe(true);
    expect(sent.isEcho(up(3), 300)).toBe(false);
  });

  it('forgets after its window', () => {
    const sent = new SentLately(30_000);
    sent.note([up(1)], 0);
    expect(sent.isEcho(up(1), 31_000)).toBe(false);
  });

  it('tells a delete from an upsert of the same key', () => {
    const sent = new SentLately();
    sent.note(
      [{ table: 'habit_logs', kind: 'delete', key: { date: '2026-10-12', habit_id: 'h1' } }],
      0,
    );
    expect(sent.isEcho(up(1), 10)).toBe(false);
    expect(
      sent.isEcho(
        { table: 'habit_logs', kind: 'delete', key: { date: '2026-10-12', habit_id: 'h1' } },
        10,
      ),
    ).toBe(true);
  });
});

describe('replaceEqualDeep', () => {
  it('returns the old object when nothing changed', () => {
    const a = { x: [1, 2], y: { z: 'a' } };
    expect(replaceEqualDeep(a, { x: [1, 2], y: { z: 'a' } })).toBe(a);
  });

  it('keeps the unchanged parts and replaces the changed ones', () => {
    const a = { x: [1, 2], y: { z: 'a' } };
    const b = replaceEqualDeep(a, { x: [1, 2], y: { z: 'b' } });
    expect(b).not.toBe(a);
    expect(b.x).toBe(a.x);
    expect(b.y).toEqual({ z: 'b' });
  });

  it('sees a removed key as a change', () => {
    const a: Record<string, number> = { x: 1, y: 2 };
    expect(replaceEqualDeep(a, { x: 1 })).toEqual({ x: 1 });
  });
});

describe('rebuilding from the mirror', () => {
  it('lays unsent changes over a change from another device', () => {
    const written = rowsToState(stateToRows(base()));
    // Here, unsent: today's log raised to 25.
    const mine = { ...written, logs: { ...written.logs, '2026-10-12': { h1: 25 } } };
    // Another device: yesterday's log removed.
    const m = mirrorOf(stateToRows(written));
    applyToMirror(m, [
      { table: 'habit_logs', kind: 'delete', key: { date: '2026-10-11', habit_id: 'h1' } },
    ]);
    const pending = diffRows(written, mine);
    const merged = cloneMirror(m);
    applyToMirror(merged, pending);
    const next = replaceEqualDeep(mine, rowsToState(mirrorTables(merged)));
    expect(next.logs).toEqual({ '2026-10-12': { h1: 25 } });
    // Untouched slices stay the very same objects, so nothing else re-renders.
    expect(next.habits).toBe(mine.habits);
  });
});

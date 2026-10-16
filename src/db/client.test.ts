import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyOps } from './client';
import type { Op } from './rows';

/** The SQL plugin, faked: every statement is kept to be looked at. */
const sql = vi.hoisted(() => ({ statements: [] as { query: string; values: unknown[] }[] }));

vi.mock('@tauri-apps/plugin-sql', () => ({
  default: {
    load: () =>
      Promise.resolve({
        execute: (query: string, values: unknown[] = []) => {
          sql.statements.push({ query, values });
          return Promise.resolve({ rowsAffected: 0 });
        },
        select: () => Promise.resolve([]),
      }),
  },
}));

const log = (date: string, habit_id: string, value: number): Op => ({
  table: 'habit_logs',
  kind: 'upsert',
  row: { date, habit_id, value },
});

beforeEach(() => {
  sql.statements = [];
});

describe('applyOps', () => {
  it('writes a run of upserts as one statement per sixty rows', async () => {
    const ops = Array.from({ length: 130 }, (_, i) => log('2026-10-16', `h${i}`, i));
    await applyOps(ops);
    const writes = sql.statements.filter((s) => s.query.startsWith('INSERT INTO habit_logs'));
    expect(writes.map((s) => s.values.length / 3)).toEqual([60, 60, 10]);
    expect(writes[0].query).toContain(
      'ON CONFLICT (date, habit_id) DO UPDATE SET value = excluded.value',
    );
    // Bound, never written into the text: the values are parameters.
    expect(writes[0].query).not.toContain('h0');
    expect(writes[0].values.slice(0, 3)).toEqual(['2026-10-16', 'h0', 0]);
  });

  it('keeps the order: a delete between upserts splits the run', async () => {
    await applyOps([
      log('2026-10-16', 'a', 1),
      { table: 'habit_logs', kind: 'delete', key: { date: '2026-10-16', habit_id: 'b' } },
      log('2026-10-16', 'c', 2),
    ]);
    const kinds = sql.statements
      .filter((s) => !s.query.startsWith('PRAGMA'))
      .map((s) => s.query.split(' ')[0]);
    expect(kinds).toEqual(['INSERT', 'DELETE', 'INSERT']);
    const del = sql.statements.find((s) => s.query.startsWith('DELETE'))!;
    expect(del.query).toBe('DELETE FROM habit_logs WHERE date = $1 AND habit_id = $2');
    expect(del.values).toEqual(['2026-10-16', 'b']);
  });
});

import { describe, expect, it } from 'vitest';
import { seed, emptyState } from '../store/seed';
import { normalizeState } from '../store/useAppStore';
import { PRIMARY_KEY, diffRows, isEmpty, rowsToState, stateToRows } from './rows';

describe('stateToRows / rowsToState', () => {
  it('round-trips the sample data unchanged', () => {
    const s = normalizeState(seed());
    const back = rowsToState(stateToRows(s));
    expect(back).toEqual(s);
  });

    const s = normalizeState({
      ...emptyState(),
      habits: [
        {
          id: 'g',
          name: 'Gym',
          type: 'check',
          target: 1,
          unit: '',
          step: 1,
          days: [0, 1, 2, 3, 4, 5, 6],
          created: '2026-09-01',
          category: 'strength',
          perWeek: 4,
        },
        {
          id: 'o',
          name: 'Old',
          type: 'count',
          target: 8,
          unit: 'glasses',
          step: 1,
          days: [1],
          created: '2026-01-01',
          category: 'water',
          archived: true,
        },
      ],
      },
    });
    const back = rowsToState(stateToRows(s));
    expect(back.habits).toEqual(s.habits);
  });

  it('reads an empty database as a clean state', () => {
    const back = rowsToState({});
    expect(back.habits).toEqual([]);
    expect(isEmpty({})).toBe(true);
    expect(isEmpty(stateToRows(back))).toBe(false);
  });
});

describe('diffRows', () => {
  const base = normalizeState(seed());

  it('writes nothing when nothing changed', () => {
    expect(diffRows(base, base)).toEqual([]);
  });

  it('writes only the day that changed', () => {
    const key = Object.keys(base.logs)[0];
    const next = { ...base, logs: { ...base.logs, [key]: { ...base.logs[key], extra: 3 } } };
    const ops = diffRows(base, next);
    expect(ops).toEqual([
      { table: 'habit_logs', kind: 'upsert', row: { date: key, habit_id: 'extra', value: 3 } },
    ]);
  });

  it('deletes a row that is gone', () => {
    const key = Object.keys(base.focus)[0];
    const focus = { ...base.focus };
    delete focus[key];
    expect(diffRows(base, { ...base, focus })).toEqual([
      { table: 'focus_log', kind: 'delete', key: { date: key } },
    ]);
  });

  it('rewrites only the sort of habits that moved', () => {
    const [a, b, ...rest] = base.habits;
    const ops = diffRows(base, { ...base, habits: [b, a, ...rest] });
    expect(ops.map((o) => (o.kind === 'upsert' ? o.row.id : null))).toEqual([b.id, a.id]);
  });

  it('writes a changed single value as its meta row', () => {
    const ops = diffRows(base, { ...base, activeTopic: null });
    expect(ops).toEqual([
      { table: 'meta', kind: 'upsert', row: { key: 'activeTopic', value: 'null' } },
    ]);
  });

  it('applying the diff to the old rows gives the new rows', () => {
    const next = normalizeState({
      ...base,
      habits: base.habits.slice(1),
      weights: { ...base.weights, '2026-12-31': 70 },
    });
    const tables = stateToRows(base);
    for (const op of diffRows(base, next)) {
      const rows = tables[op.table];
      const key = op.kind === 'delete' ? op.key : op.row;
      const match = (r: Record<string, unknown>) =>
        PRIMARY_KEY[op.table].every((k) => r[k] === key[k]);
      const i = rows.findIndex(match);
      if (op.kind === 'delete') rows.splice(i, 1);
      else if (i >= 0) rows[i] = op.row;
      else rows.push(op.row);
    }
    expect(rowsToState(tables)).toEqual(next);
  });
});

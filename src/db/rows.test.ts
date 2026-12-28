import { describe, expect, it } from 'vitest';
import { seed, emptyState } from '../store/seed';
import { normalizeState } from '../store/normalize';
import { PRIMARY_KEY, diffRows, isEmpty, isKnownRow, rowsToState, stateToRows } from './rows';

describe('stateToRows / rowsToState', () => {
  it('round-trips the sample data unchanged', () => {
    const s = normalizeState(seed());
    const back = rowsToState(stateToRows(s));
    expect(back).toEqual(s);
  });

  it('round-trips the new fields: weekly, archived, meditation', () => {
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
      meditation: { '2026-12-27': 10, '2026-12-28': 25 },
    });
    const back = rowsToState(stateToRows(s));
    expect(back.habits).toEqual(s.habits);
    expect(back.meditation).toEqual({ '2026-12-27': 10, '2026-12-28': 25 });
  });

  it('round-trips the person, sections, goals, cycle and quits', () => {
    const s = normalizeState({
      ...emptyState(),
      profile: {
        firstName: 'Ayşe',
        lastName: 'Yılmaz',
        sex: 'female',
        birthYear: 1998,
        heightCm: 168,
        activity: 'light',
        goal: 'lose',
        targetKg: 61.5,
        setupDone: true,
      },
      sections: { meditation: false, study: true, gym: true, mood: true, cycle: true, quit: true },
      goals: { eat: 1750, burn: 400 },
      cycle: {
        '2026-09-01': { flow: 3, symptoms: ['cramps', 'fatigue'] },
        '2026-09-02': { flow: 2, symptoms: [] },
      },
      quits: [
        {
          id: 'q1',
          name: 'Smoking',
          since: '2026-08-10',
          dailyCost: 12.5,
          created: '2026-06-01',
          kind: 'smoking',
        },
        {
          id: 'q2',
          name: 'Sugar',
          since: '2026-09-20',
          dailyCost: null,
          created: '2026-09-20',
          kind: null,
        },
      ],
      quitResets: [{ id: 'r1', quitId: 'q1', started: '2026-06-01', ended: '2026-08-10' }],
    });
    const back = rowsToState(stateToRows(s));
    expect(back.profile).toEqual(s.profile);
    expect(back.sections).toEqual(s.sections);
    expect(back.goals).toEqual(s.goals);
    expect(back.cycle).toEqual(s.cycle);
    expect(back.quits).toEqual(s.quits);
    expect(back.quitResets).toEqual(s.quitResets);
  });

  it('reads a database from before the person was added with the defaults', () => {
    const old = stateToRows(normalizeState(emptyState()));
    old.meta = old.meta.filter((r) => !['profile', 'sections', 'goals'].includes(String(r.key)));
    const back = rowsToState({ ...old, cycle_log: [], quits: [], quit_resets: [] });
    expect(back.profile.setupDone).toBe(false);
    expect(back.sections.meditation).toBe(true);
    expect(back.sections.cycle).toBe(false);
    expect(back.goals).toEqual({ eat: 2200, burn: 500 });
  });

  it('reads an empty database as a clean state', () => {
    const back = rowsToState({});
    expect(back.habits).toEqual([]);
    expect(back.meditation).toEqual({});
    expect(isEmpty({})).toBe(true);
    expect(isEmpty(stateToRows(back))).toBe(false);
  });
});

describe('isKnownRow', () => {
  it('knows the tables and the single values in use, and nothing else', () => {
    expect(isKnownRow('meditation_log', { date: '2026-12-28', minutes: 10 })).toBe(true);
    expect(isKnownRow('meta', { key: 'since', value: '""' })).toBe(true);
    expect(isKnownRow('meta', { key: 'gone', value: '""' })).toBe(false);
    expect(isKnownRow('gone_log', { date: '2026-12-28' })).toBe(false);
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

  it('leaves out a row that is not a number, and still writes the rest', () => {
    const key = Object.keys(base.logs)[0];
    const day = { ...base.logs[key], broken: Number.NaN, fine: 2, endless: Infinity };
    const ops = diffRows(base, { ...base, logs: { ...base.logs, [key]: day } });
    expect(ops).toEqual([
      { table: 'habit_logs', kind: 'upsert', row: { date: key, habit_id: 'fine', value: 2 } },
    ]);
    const all = stateToRows({ ...base, focus: { ...base.focus, '2026-01-06': Number.NaN } });
    expect(all.focus_log.some((r) => r.date === '2026-01-06')).toBe(false);
  });

  it('deletes a row that is gone', () => {
    // A day of its own: the sample's focus is the week so far, which on a Monday can be empty.
    const key = '2026-01-05';
    const before = { ...base, focus: { ...base.focus, [key]: 30 } };
    expect(diffRows(before, { ...before, focus: base.focus })).toEqual([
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

  it('writes a changed section as the sections row, and a cycle day as its own row', () => {
    const next = {
      ...base,
      sections: { ...base.sections, meditation: false },
      cycle: { ...base.cycle, '2026-09-29': { flow: 2 as const, symptoms: ['cramps'] } },
    };
    expect(diffRows(base, next)).toEqual([
      {
        table: 'cycle_log',
        kind: 'upsert',
        row: { date: '2026-09-29', flow: 2, symptoms: '["cramps"]' },
      },
      {
        table: 'meta',
        kind: 'upsert',
        row: { key: 'sections', value: JSON.stringify(next.sections) },
      },
    ]);
  });

  it('applying the diff to the old rows gives the new rows', () => {
    const next = normalizeState({
      ...base,
      habits: base.habits.slice(1),
      weights: { ...base.weights, '2026-12-31': 70 },
      meditation: { ...base.meditation, '2026-12-31': 15 },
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

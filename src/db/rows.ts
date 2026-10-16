import type { AppState } from '../domain/types';
import { normalizeState } from '../store/normalize';

/**
 * The record as rows, and back.
 *
 * The app works on one in-memory `AppState` (the store). SQLite holds the same thing as
 * tables (`src-tauri/migrations`). These pure functions translate between the two, and
 * `diffRows` finds the rows a change touched — the store is immutable, so a slice or a
 * day that is the same object as before is skipped without looking inside. That keeps a
 * write proportional to what changed, not to years of history.
 *
 * No Tauri here: the database calls are in `client.ts`, so all of this is tested with
 * Vitest.
 */

export type Value = string | number | null;
export type Row = Record<string, Value>;

export const TABLES = [
  'habits',
  'habit_logs',
  'focus_log',
  'topics',
  'meals',
  'burns',
  'weights',
  'exercises',
  'programs',
  'workouts',
  'days',
  'cycle_log',
  'quits',
  'quit_resets',
  'steps',
  'meta',
] as const;

export type Table = (typeof TABLES)[number];
export type Tables = Record<Table, Row[]>;

/** Each table's primary key — what an upsert conflicts on and a delete matches. */
export const PRIMARY_KEY: Record<Table, string[]> = {
  habits: ['id'],
  habit_logs: ['date', 'habit_id'],
  focus_log: ['date'],
  topics: ['id'],
  meals: ['id'],
  burns: ['id'],
  weights: ['date'],
  exercises: ['id'],
  programs: ['id'],
  workouts: ['id'],
  days: ['date'],
  cycle_log: ['date'],
  quits: ['id'],
  quit_resets: ['id'],
  steps: ['date'],
  meta: ['key'],
};

export type Op =
  { table: Table; kind: 'upsert'; row: Row } | { table: Table; kind: 'delete'; key: Row };

const json = (v: unknown): string => JSON.stringify(v);
const parse = <T>(v: Value, fallback: T): T => {
  if (typeof v !== 'string') return fallback;
  try {
    return JSON.parse(v) as T;
  } catch {
    return fallback;
  }
};

// ── State → rows, slice by slice ────────────────────────────────────────

/**
 * How one part of the state becomes rows. A `keyed` slice is a map by day whose entries
 * are replaced, never mutated, so a day that is the same object is skipped; the others are
 * compared whole.
 */
type Slice =
  | { table: Table; pick: (s: AppState) => unknown; rows: (v: never) => Row[] }
  | {
      table: Table;
      pick: (s: AppState) => Record<string, unknown>;
      keyed: true;
      rowsFor: (key: string, v: never) => Row[];
    };

const SLICES: Slice[] = [
  {
    table: 'habits',
    pick: (s) => s.habits,
    rows: (hs: AppState['habits']) =>
      hs.map((h, i) => ({
        id: h.id,
        name: h.name,
        type: h.type,
        target: h.target,
        unit: h.unit,
        step: h.step,
        days: json(h.days),
        created: h.created,
        category: h.category,
        per_week: h.perWeek ?? null,
        archived: h.archived ? 1 : 0,
        sort: i,
      })),
  },
  {
    table: 'habit_logs',
    pick: (s) => s.logs,
    keyed: true,
    rowsFor: (date, day: Record<string, number>) =>
      Object.entries(day ?? {}).map(([habit_id, value]) => ({ date, habit_id, value })),
  },
  {
    table: 'focus_log',
    pick: (s) => s.focus,
    keyed: true,
    rowsFor: (date, minutes: number) => (typeof minutes === 'number' ? [{ date, minutes }] : []),
  },
  {
    keyed: true,
  },
  {
    keyed: true,
  },
  {
      ds.map((d, sort) => ({
        id: d.id,
        name: d.name,
        target: d.target,
        created: d.created,
        sort,
        category: d.category,
        days: json(d.days),
        note: d.note,
      })),
  },
  {
    table: 'topics',
    pick: (s) => s.topics,
    rows: (ts: AppState['topics']) =>
      ts.map((t, sort) => ({
        id: t.id,
        subject: t.subject,
        name: t.name,
        status: t.status,
        minutes: t.minutes,
        created: t.created,
        done_on: t.doneOn ?? null,
        sort,
      })),
  },
  {
    table: 'meals',
    pick: (s) => s.meals,
    keyed: true,
    // Every column on every row, absent ones as NULL: a run of upserts is one statement only
    // while its rows share their columns.
    rowsFor: (date, list: AppState['meals'][string]) =>
      (list ?? []).map((m, sort) => ({
        id: m.id,
        date,
        label: m.label,
        kcal: m.kcal,
        protein: m.protein ?? null,
        fat: m.fat ?? null,
        carbs: m.carbs ?? null,
        grams: m.grams ?? null,
        portion: m.portion ?? null,
        food: m.food ?? null,
        slot: m.slot ?? null,
        sort,
      })),
  },
  {
    table: 'burns',
    pick: (s) => s.burned,
    keyed: true,
    rowsFor: (date, list: AppState['burned'][string]) =>
      (list ?? []).map((m, sort) => ({ id: m.id, date, label: m.label, kcal: m.kcal, sort })),
  },
  {
    table: 'weights',
    pick: (s) => s.weights,
    keyed: true,
    rowsFor: (date, kg: number) => (typeof kg === 'number' ? [{ date, kg }] : []),
  },
  {
    table: 'exercises',
    pick: (s) => s.exercises,
    rows: (es: AppState['exercises']) =>
      es.map((e, sort) => ({ id: e.id, name: e.name, muscle: e.muscle, sort })),
  },
  {
    table: 'programs',
    pick: (s) => s.programs,
    rows: (ps: AppState['programs']) =>
      ps.map((p, sort) => ({ id: p.id, name: p.name, exercise_ids: json(p.exerciseIds), sort })),
  },
  {
    table: 'workouts',
    pick: (s) => s.workouts,
    rows: (ws: AppState['workouts']) =>
      ws.map((w) => ({
        id: w.id,
        date: w.date,
        name: w.name,
        saved_at: w.savedAt,
        exercises: json(w.exercises),
      })),
  },
  {
    table: 'days',
    pick: (s) => s.days,
    keyed: true,
    rowsFor: (date, d: AppState['days'][string]) =>
      d ? [{ date, rating: d.rating, text: d.text, closed_at: d.closedAt }] : [],
  },
  {
      ),
    ],
  },
  {
      ks.map((k, i) => ({ number: i + 1, started: k.started, finished: k.finished })),
  },
  {
    table: 'cycle_log',
    pick: (s) => s.cycle,
    keyed: true,
    rowsFor: (date, e: AppState['cycle'][string]) =>
      e ? [{ date, flow: e.flow, symptoms: json(e.symptoms) }] : [],
  },
  {
    table: 'quits',
    pick: (s) => s.quits,
    rows: (qs: AppState['quits']) =>
      qs.map((q, sort) => ({
        id: q.id,
        name: q.name,
        since: q.since,
        daily_cost: q.dailyCost,
        created: q.created,
        kind: q.kind,
        sort,
      })),
  },
  {
    table: 'quit_resets',
    pick: (s) => s.quitResets,
    rows: (rs: AppState['quitResets']) =>
      rs.map((r) => ({ id: r.id, quit_id: r.quitId, started: r.started, ended: r.ended })),
  },
  {
    table: 'steps',
    pick: (s) => s.steps,
    keyed: true,
    rowsFor: (date, count: number) => (typeof count === 'number' ? [{ date, count }] : []),
  },
];

/** The single values, as `meta` rows. Each is compared on its own. */
const META: { key: string; pick: (s: AppState) => unknown }[] = [
  { key: 'v', pick: (s) => s.v },
  { key: 'since', pick: (s) => s.since },
  { key: 'activeTopic', pick: (s) => s.activeTopic },
  { key: 'workoutDraft', pick: (s) => s.workoutDraft },
  { key: 'sample', pick: (s) => Boolean(s.sample) },
  { key: 'lastBackup', pick: (s) => s.lastBackup },
  { key: 'profile', pick: (s) => s.profile },
  { key: 'sections', pick: (s) => s.sections },
  { key: 'goals', pick: (s) => s.goals },
  { key: 'currency', pick: (s) => s.currency },
  { key: 'prefs', pick: (s) => s.prefs },
];

const metaRows = (s: AppState): Row[] => META.map((m) => ({ key: m.key, value: json(m.pick(s)) }));

function sliceRows(slice: Slice, s: AppState): Row[] {
  const v = slice.pick(s);
  if ('keyed' in slice) {
    return Object.entries(v as Record<string, unknown>).flatMap(([k, x]) =>
      slice.rowsFor(k, x as never),
    );
  }
  return slice.rows(v as never);
}

/** Every row of a state that can be written — for the first import into an empty database. */
export function stateToRows(s: AppState): Tables {
  const out = Object.fromEntries(TABLES.map((t) => [t, [] as Row[]])) as Tables;
  for (const slice of SLICES) out[slice.table].push(...sliceRows(slice, s).filter(writable));
  out.meta = metaRows(s);
  return out;
}

// ── The change between two states ───────────────────────────────────────

/** A row's primary key as one string, to find it in a map. */
export const keyOf = (table: Table, row: Row): string =>
  PRIMARY_KEY[table].map((k) => String(row[k])).join('\u0000');

export const pickKey = (table: Table, row: Row): Row =>
  Object.fromEntries(PRIMARY_KEY[table].map((k) => [k, row[k]]));

const same = (a: Row, b: Row): boolean => {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
};

/**
 * Whether every number in a row can be written. NaN and Infinity have no JSON form: they go
 * as NULL, which a NOT NULL column refuses, and since a failed write is sent again whole,
 * one such row once held back every save after it, on the desktop and to the account.
 */
const writable = (row: Row): boolean =>
  Object.values(row).every((v) => typeof v !== 'number' || Number.isFinite(v));

/**
 * Upserts for rows that are new or different, deletes for rows that are gone. A row that
 * cannot be written is left out (and said so in the console): what is stored stays as it
 * was, and everything else is saved.
 */
function diffList(table: Table, before: Row[], after: Row[], out: Op[]): void {
  const prev = new Map(before.map((r) => [keyOf(table, r), r]));
  const seen = new Set<string>();
  for (const row of after) {
    const k = keyOf(table, row);
    seen.add(k);
    const old = prev.get(k);
    if (old && same(old, row)) continue;
    if (!writable(row)) {
      console.error(`Aura: a ${table} row with a value that is not a number was not saved`, row);
      continue;
    }
    out.push({ table, kind: 'upsert', row });
  }
  for (const [k, row] of prev) {
    if (!seen.has(k)) out.push({ table, kind: 'delete', key: pickKey(table, row) });
  }
}

/**
 * The writes that turn `prev`'s rows into `next`'s. A slice that is the same object is
 * skipped; in a map by day, so is each day that is. Deletes come before upserts within a
 * table, so a row that moved key cannot collide with itself.
 */
export function diffRows(prev: AppState, next: AppState): Op[] {
  const ops: Op[] = [];
  for (const slice of SLICES) {
    const a = slice.pick(prev);
    const b = slice.pick(next);
    if (a === b) continue;
    const out: Op[] = [];
    if ('keyed' in slice) {
      const ma = a as Record<string, unknown>;
      const mb = b as Record<string, unknown>;
      for (const k of new Set([...Object.keys(ma), ...Object.keys(mb)])) {
        if (ma[k] === mb[k]) continue;
        diffList(
          slice.table,
          k in ma ? slice.rowsFor(k, ma[k] as never) : [],
          k in mb ? slice.rowsFor(k, mb[k] as never) : [],
          out,
        );
      }
    } else {
      diffList(slice.table, sliceRows(slice, prev), sliceRows(slice, next), out);
    }
    ops.push(...out.filter((o) => o.kind === 'delete'), ...out.filter((o) => o.kind === 'upsert'));
  }
  diffList('meta', metaRows(prev), metaRows(next), ops);
  return ops;
}

// ── Rows → state ────────────────────────────────────────────────────────

const bySort = (a: Row, b: Row) => Number(a.sort ?? 0) - Number(b.sort ?? 0);
const str = (v: Value): string => (v === null ? '' : String(v));
const n = (v: Value): number => Number(v ?? 0);

/** The named columns a row has a value in, read by `read`: NULL ones are left out. */
function optional<T>(r: Row, cols: string[], read: (v: Value) => T): Record<string, T> {
  return Object.fromEntries(
    cols.filter((c) => r[c] !== null && r[c] !== undefined).map((c) => [c, read(r[c])]),
  );
}

function groupByDate<T>(rows: Row[], make: (r: Row) => T): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const r of [...rows].sort(bySort)) (out[str(r.date)] ??= []).push(make(r));
  return out;
}

/**
 * The state the tables hold, made whole by `normalizeState` — so a database written by an
 * older version, with a table empty or a field missing, still reads.
 */
export function rowsToState(t: Partial<Tables>): AppState {
  const rows = (name: Table) => t[name] ?? [];
  const meta = Object.fromEntries(rows('meta').map((r) => [str(r.key), parse(r.value, null)]));

  const logs: Record<string, Record<string, number>> = {};
  for (const r of rows('habit_logs')) (logs[str(r.date)] ??= {})[str(r.habit_id)] = n(r.value);

    .sort((a, b) => n(a.number) - n(b.number))
    .map((k) => ({
      started: str(k.started),
      finished: str(k.finished),
      ),
    }));

  const raw = {
    v: meta.v ?? 3,
    sample: meta.sample ?? false,
    habits: [...rows('habits')].sort(bySort).map((h) => ({
      id: str(h.id),
      name: str(h.name),
      type: str(h.type),
      target: n(h.target),
      unit: str(h.unit),
      step: n(h.step),
      days: parse(h.days, [0, 1, 2, 3, 4, 5, 6]),
      created: str(h.created),
      category: str(h.category),
      ...(h.per_week !== null && h.per_week !== undefined ? { perWeek: n(h.per_week) } : {}),
      ...(n(h.archived) ? { archived: true } : {}),
    })),
    logs,
    focus: Object.fromEntries(rows('focus_log').map((r) => [str(r.date), n(r.minutes)])),
    meals: groupByDate(rows('meals'), (r) => ({
      id: str(r.id),
      label: str(r.label),
      kcal: n(r.kcal),
      ...optional(r, ['protein', 'fat', 'carbs', 'grams'], n),
      ...optional(r, ['portion', 'food', 'slot'], str),
    })),
    weights: Object.fromEntries(rows('weights').map((r) => [str(r.date), n(r.kg)])),
    burned: groupByDate(rows('burns'), (r) => ({
      id: str(r.id),
      label: str(r.label),
      kcal: n(r.kcal),
    })),
      id: str(r.id),
      kind: str(r.kind),
    })),
      id: str(d.id),
      name: str(d.name),
      target: n(d.target),
      created: str(d.created),
      category: d.category ?? undefined,
      days: parse(d.days ?? null, []),
      note: d.note ?? '',
    })),
    topics: [...rows('topics')].sort(bySort).map((x) => ({
      id: str(x.id),
      subject: str(x.subject),
      name: str(x.name),
      status: str(x.status),
      minutes: n(x.minutes),
      created: str(x.created),
      ...(x.done_on ? { doneOn: str(x.done_on) } : {}),
    })),
    activeTopic: meta.activeTopic ?? null,
    exercises: [...rows('exercises')]
      .sort(bySort)
      .map((e) => ({ id: str(e.id), name: str(e.name), muscle: str(e.muscle) })),
    programs: [...rows('programs')]
      .sort(bySort)
      .map((p) => ({ id: str(p.id), name: str(p.name), exerciseIds: parse(p.exercise_ids, []) })),
    workouts: rows('workouts').map((w) => ({
      id: str(w.id),
      date: str(w.date),
      name: str(w.name),
      savedAt: n(w.saved_at),
      exercises: parse(w.exercises, []),
    })),
    workoutDraft: meta.workoutDraft ?? null,
    days: Object.fromEntries(
      rows('days').map((d) => [
        str(d.date),
        { rating: n(d.rating), text: str(d.text), closedAt: n(d.closed_at) },
      ]),
    ),
      ),
    },
    since: meta.since,
    lastBackup: meta.lastBackup ?? null,
    profile: meta.profile,
    sections: meta.sections,
    goals: meta.goals,
    currency: meta.currency,
    prefs: meta.prefs,
    cycle: Object.fromEntries(
      rows('cycle_log').map((r) => [
        str(r.date),
        { flow: n(r.flow), symptoms: parse(r.symptoms, []) },
      ]),
    ),
    quits: [...rows('quits')].sort(bySort).map((q) => ({
      id: str(q.id),
      name: str(q.name),
      since: str(q.since),
      dailyCost: q.daily_cost === null || q.daily_cost === undefined ? null : n(q.daily_cost),
      created: str(q.created),
      kind: q.kind ?? null,
    })),
    quitResets: rows('quit_resets').map((r) => ({
      id: str(r.id),
      quitId: str(r.quit_id),
      started: str(r.started),
      ended: str(r.ended),
    })),
    steps: Object.fromEntries(rows('steps').map((r) => [str(r.date), n(r.count)])),
  };
  return normalizeState(raw);
}

/** One single value as the tables hold it, or undefined when there is no such row. */
export function metaValue(t: Partial<Tables>, key: string): unknown {
  const row = (t.meta ?? []).find((r) => r.key === key);
  return row ? parse(row.value, undefined) : undefined;
}

/** Whether the database has never been written — no `meta.v` row yet. */
export const isEmpty = (t: Partial<Tables>): boolean => !(t.meta ?? []).some((r) => r.key === 'v');

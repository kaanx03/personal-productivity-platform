import {
  PRIMARY_KEY,
  TABLES,
  keyOf,
  pickKey,
  type Op,
  type Row,
  type Table,
  type Tables,
} from '../db/rows';

/**
 * What the server holds, as far as this device knows: every table as a map by primary key.
 *
 * The store is the app's state; the mirror is the database's. Writes this device makes are
 * applied to it once sent, and changes from another device as they arrive, so the app can
 * be rebuilt from it with this device's unsent changes laid on top (`sync.ts`). Pure, and
 * tested: nothing here talks to Supabase.
 */
export type Mirror = Record<Table, Map<string, Row>>;

const isTable = (t: string): t is Table => (TABLES as readonly string[]).includes(t);

export function mirrorOf(tables: Partial<Tables>): Mirror {
  const m = {} as Mirror;
  for (const t of TABLES) m[t] = new Map((tables[t] ?? []).map((r) => [keyOf(t, r), r]));
  return m;
}

export function mirrorTables(m: Mirror): Tables {
  const out = {} as Tables;
  for (const t of TABLES) out[t] = [...m[t].values()];
  return out;
}

export function cloneMirror(m: Mirror): Mirror {
  const out = {} as Mirror;
  for (const t of TABLES) out[t] = new Map(m[t]);
  return out;
}

/** Applies writes to a mirror, in order, in place. */
export function applyToMirror(m: Mirror, ops: Op[]): void {
  for (const op of ops) {
    if (op.kind === 'upsert') m[op.table].set(keyOf(op.table, op.row), op.row);
    else m[op.table].delete(keyOf(op.table, op.key));
  }
}

/** A missing value and a NULL are the same thing to the database. */
const norm = (v: unknown) => (v === undefined ? null : v);

export function sameRow(a: Row, b: Row): boolean {
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (norm(a[k]) !== norm(b[k])) return false;
  }
  return true;
}

/** Whether the mirror already says what `op` says: then it changes nothing. */
export function alreadyIn(m: Mirror, op: Op): boolean {
  const have = m[op.table].get(keyOf(op.table, op.kind === 'upsert' ? op.row : op.key));
  return op.kind === 'upsert' ? have !== undefined && sameRow(have, op.row) : have === undefined;
}

/** A row as the app knows it: without the owner column every table carries. */
function withoutOwner(row: Record<string, unknown>): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    if (k !== 'user_id') out[k] = v === undefined ? null : (v as Row[string]);
  }
  return out;
}

/** One change as Supabase Realtime reports it (`postgres_changes`). */
export interface Change {
  table: string;
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new: Record<string, unknown>;
  old: Record<string, unknown>;
}

/**
 * The write a change to one of the record's own tables amounts to, or null for a table the
 * app does not keep. The server's tables were these until the record was sealed (October
 * 2026); a change now arrives as a sealed row of `records`, which `record.ts` opens
 * (`opFromRecordChange`). This stays as that change's shape once open, for the tests.
 */
export function opFromChange(c: Change): Op | null {
  if (!isTable(c.table)) return null;
  if (c.eventType === 'DELETE') {
    const key = withoutOwner(c.old ?? {});
    // A delete carries only the primary key; without all of it there is nothing to match.
    if (!PRIMARY_KEY[c.table].every((k) => k in key)) return null;
    return { table: c.table, kind: 'delete', key: pickKey(c.table, key) };
  }
  return { table: c.table, kind: 'upsert', row: withoutOwner(c.new ?? {}) };
}

/**
 * The writes this device sent lately, so their echoes are known for what they are.
 *
 * Every write comes back over Realtime. Most echoes match the mirror and change nothing;
 * but two quick writes to one row (a stepper pressed twice) can have the first echo arrive
 * after the second write, and taking it for news would set the row back for a moment. An
 * echo is a change that matches something sent in the last half-minute.
 */
export class SentLately {
  private sent = new Map<string, { op: Op; at: number }[]>();
  constructor(private windowMs = 30_000) {}

  private keyOf(op: Op): string {
    return `${op.table}\u0001${keyOf(op.table, op.kind === 'upsert' ? op.row : op.key)}`;
  }

  note(ops: Op[], now: number): void {
    this.prune(now);
    for (const op of ops) {
      const k = this.keyOf(op);
      const list = this.sent.get(k) ?? [];
      list.push({ op, at: now });
      this.sent.set(k, list);
    }
  }

  isEcho(op: Op, now: number): boolean {
    const list = this.sent.get(this.keyOf(op));
    if (!list) return false;
    return list.some(
      (s) =>
        now - s.at <= this.windowMs &&
        s.op.kind === op.kind &&
        (op.kind === 'delete' || sameRow((s.op as typeof op).row, op.row)),
    );
  }

  private prune(now: number): void {
    for (const [k, list] of this.sent) {
      const kept = list.filter((s) => now - s.at <= this.windowMs);
      if (kept.length) this.sent.set(k, kept);
      else this.sent.delete(k);
    }
  }
}

const isPlain = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && Object.getPrototypeOf(v) === Object.prototype;

/**
 * `next`, keeping every part of `prev` that is equal to it as the same object.
 *
 * A state rebuilt from the mirror is all new objects, even where nothing changed: every
 * page would re-render, and `diffRows`, which skips a slice or a day that is the same
 * object, would have to compare everything. Shared back, only what changed is new.
 */
export function replaceEqualDeep<T>(prev: T, next: T): T {
  if (Object.is(prev, next)) return prev;
  const arrays = Array.isArray(prev) && Array.isArray(next);
  if (!arrays && !(isPlain(prev) && isPlain(next))) return next;
  const a = prev as Record<string, unknown>;
  const b = next as Record<string, unknown>;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  const out: Record<string, unknown> | unknown[] = arrays ? [] : {};
  let same = keysA.length === keysB.length;
  for (const k of keysB) {
    const v = replaceEqualDeep(a[k], b[k]);
    (out as Record<string, unknown>)[k] = v;
    if (v !== a[k] || !(k in a)) same = false;
  }
  return same ? prev : (out as T);
}

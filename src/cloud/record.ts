import { PRIMARY_KEY, TABLES, type Op, type Row, type Table, type Tables } from '../db/rows';
import { cloud } from './supabase';

/**
 * The record in Supabase, read whole and written by difference: the cloud's `loadTables`
 * and `applyOps` (`db/client.ts` has the SQLite ones). The tables are the SQLite file's,
 * with a `user_id` on every row; the app never sees that column.
 */

/** PostgREST answers at most this many rows at a time (`max_rows`), so reads are paged. */
const PAGE = 1000;

async function fetchTable(table: Table): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = cloud().from(table).select('*');
    // A stable order, or a page could repeat a row and skip another.
    for (const k of PRIMARY_KEY[table]) q = q.order(k, { ascending: true });
    const { data, error } = await q.range(from, from + PAGE - 1);
    if (error) throw error;
    for (const r of data as Record<string, unknown>[]) {
      const row = { ...r };
      delete row.user_id;
      out.push(row as Row);
    }
    if (data.length < PAGE) return out;
  }
}

/** Every table, whole. */
export async function fetchTables(): Promise<Tables> {
  const lists = await Promise.all(TABLES.map(fetchTable));
  return Object.fromEntries(TABLES.map((t, i) => [t, lists[i]])) as Tables;
}

/** Rows per request: well inside PostgREST's limits on a body or a query string. */
const UPSERT_BATCH = 500;
const DELETE_BATCH = 100;

async function upsertMany(table: Table, rows: Row[], owner: string): Promise<void> {
  const onConflict = ['user_id', ...PRIMARY_KEY[table]].join(',');
  for (let i = 0; i < rows.length; i += UPSERT_BATCH) {
    const chunk = rows.slice(i, i + UPSERT_BATCH).map((r) => ({ ...r, user_id: owner }));
    const { error } = await cloud().from(table).upsert(chunk, { onConflict });
    if (error) throw error;
  }
}

/**
 * Deletes by key. Every key here is one or two columns: rows that share all but the last
 * go as one request (`date = … and habit_id in (…)`), so a day cleared is not a request a row.
 */
async function deleteMany(table: Table, keys: Row[], owner: string): Promise<void> {
  const pk = PRIMARY_KEY[table];
  const last = pk[pk.length - 1];
  const groups = new Map<string, { prefix: Row; values: Row[string][] }>();
  for (const key of keys) {
    const prefix = Object.fromEntries(pk.slice(0, -1).map((k) => [k, key[k]]));
    const id = JSON.stringify(prefix);
    const g = groups.get(id) ?? { prefix, values: [] };
    g.values.push(key[last]);
    groups.set(id, g);
  }
  for (const { prefix, values } of groups.values()) {
    for (let i = 0; i < values.length; i += DELETE_BATCH) {
      let q = cloud().from(table).delete().eq('user_id', owner);
      for (const [k, v] of Object.entries(prefix)) q = q.eq(k, v);
      const { error } = await q.in(last, values.slice(i, i + DELETE_BATCH));
      if (error) throw error;
    }
  }
}

/**
 * Carries out a list of writes, in order. A run of upserts to one table with the same
 * columns goes as one request, as does a run of deletes. Every write is idempotent, so a
 * list that fails half-way is simply sent again.
 */
export async function sendOps(ops: Op[], owner: string): Promise<void> {
  let i = 0;
  while (i < ops.length) {
    const op = ops[i];
    if (op.kind === 'delete') {
      const keys: Row[] = [];
      while (i < ops.length && ops[i].kind === 'delete' && ops[i].table === op.table) {
        keys.push((ops[i] as Extract<Op, { kind: 'delete' }>).key);
        i++;
      }
      await deleteMany(op.table, keys, owner);
      continue;
    }
    const cols = Object.keys(op.row).join(',');
    const run: Row[] = [];
    while (i < ops.length) {
      const next = ops[i];
      if (next.kind !== 'upsert' || next.table !== op.table) break;
      if (Object.keys(next.row).join(',') !== cols) break;
      run.push(next.row);
      i++;
    }
    await upsertMany(op.table, run, owner);
  }
}

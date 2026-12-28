import { TABLES, pickKey, type Op, type Row, type Table, type Tables } from '../db/rows';
import { UnknownRowError, openRow, rowId, sealRow, type RecordKeys } from './crypto';
import type { Change } from './mirror';
import { cloud } from './supabase';

/**
 * The record in Supabase, read whole and written by difference: the cloud's `loadTables`
 * and `applyOps` (`db/client.ts` has the SQLite ones). End-to-end encrypted (October 2026):
 * every row is one row of `records`, its name an HMAC of its table and key and its contents
 * sealed (`crypto.ts`), so the server holds nothing it can read. The tables the app works
 * with are rebuilt here, on the device, as the SQLite file has them.
 */

let keys: RecordKeys | null = null;
/** Which row each name on the server is: a delete over Realtime carries the name alone. */
const names = new Map<string, { table: Table; key: Row }>();
/**
 * Rows of pages the app no longer has. They stay as they are, unread, until the person
 * starts over (`removeLeftovers`): taking a page away is no reason to delete what was kept
 * on it, and starting over is a promise that nothing is left.
 */
const leftovers = new Set<string>();

/** The keys the record is sealed with, once it is opened (`vault.ts`); null when locked. */
export function setRecordKeys(next: RecordKeys | null): void {
  keys = next;
  names.clear();
  leftovers.clear();
}

export const recordKeysNow = (): RecordKeys | null => keys;

function need(): RecordKeys {
  if (!keys) throw new Error('The record is locked.');
  return keys;
}

/** Every row failed to open: the key in hand is not this record's. */
export class WrongKeyError extends Error {}

/** PostgREST answers at most this many rows at a time (`max_rows`), so reads are paged. */
const PAGE = 1000;

/** Every table, whole, opened. A row that will not open is left out and said so. */
export async function fetchTables(): Promise<Tables> {
  const k = need();
  const out = Object.fromEntries(TABLES.map((t) => [t, [] as Row[]])) as Tables;
  let total = 0;
  let failed = 0;
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await cloud()
      .from('records')
      .select('id,data')
      // A stable order, or a page could repeat a row and skip another.
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    const rows = data as { id: string; data: string }[];
    const opened = await Promise.all(
      rows.map((r) =>
        openRow(k, r.id, r.data).then(
          (o) => ({ id: r.id, ...o }),
          (e: unknown) => {
            if (!(e instanceof UnknownRowError)) return null;
            leftovers.add(r.id);
            return 'leftover' as const;
          },
        ),
      ),
    );
    for (const o of opened) {
      total++;
      if (!o) {
        failed++;
        continue;
      }
      if (o === 'leftover') continue;
      out[o.table].push(o.row);
      names.set(o.id, { table: o.table, key: pickKey(o.table, o.row) });
    }
    if (rows.length < PAGE) break;
  }
  if (total > 0 && failed === total) throw new WrongKeyError('No row opens with this key.');
  if (failed) console.error(`Aura: ${failed} of ${total} rows could not be opened`);
  return out;
}

/** Rows per request: well inside PostgREST's limits on a body or a query string. */
const UPSERT_BATCH = 500;
const DELETE_BATCH = 100;

/**
 * Carries out a list of writes, in order: a run of upserts as one request, a run of deletes
 * as another. Every write is idempotent, so a list that fails half-way is simply sent again.
 */
export async function sendOps(ops: Op[], owner: string): Promise<void> {
  const k = need();
  let i = 0;
  while (i < ops.length) {
    const kind = ops[i].kind;
    const run: Op[] = [];
    while (i < ops.length && ops[i].kind === kind) run.push(ops[i++]);

    if (kind === 'upsert') {
      const sealed = await Promise.all(
        run.map(async (op) => {
          const row = (op as Extract<Op, { kind: 'upsert' }>).row;
          const s = await sealRow(k, op.table, row);
          names.set(s.id, { table: op.table, key: pickKey(op.table, row) });
          return s;
        }),
      );
      // One write per name: Postgres refuses an upsert that touches a row twice.
      const last = [...new Map(sealed.map((s) => [s.id, s])).values()];
      for (let j = 0; j < last.length; j += UPSERT_BATCH) {
        const { error } = await cloud()
          .from('records')
          .upsert(last.slice(j, j + UPSERT_BATCH), { onConflict: 'user_id,id' });
        if (error) throw error;
      }
    } else {
      const ids = await Promise.all(
        run.map((op) => rowId(k, op.table, (op as Extract<Op, { kind: 'delete' }>).key)),
      );
      await removeRows(ids, owner);
    }
  }
}

async function removeRows(ids: string[], owner: string): Promise<void> {
  for (let j = 0; j < ids.length; j += DELETE_BATCH) {
    const { error } = await cloud()
      .from('records')
      .delete()
      .eq('user_id', owner)
      .in('id', ids.slice(j, j + DELETE_BATCH));
    if (error) throw error;
  }
}

/** What is left of pages the app no longer has, gone: for starting over. */
export async function removeLeftovers(owner: string): Promise<void> {
  await removeRows([...leftovers], owner);
  leftovers.clear();
}

/**
 * The write a change reported by Realtime amounts to, opened; null for one that is not the
 * record's, does not open, or deletes a row this device never knew.
 */
export async function opFromRecordChange(c: Change): Promise<Op | null> {
  const k = keys;
  if (!k || c.table !== 'records') return null;
  if (c.eventType === 'DELETE') {
    const id = c.old?.id;
    const known = typeof id === 'string' ? names.get(id) : undefined;
    return known ? { table: known.table, kind: 'delete', key: known.key } : null;
  }
  const { id, data } = c.new ?? {};
  if (typeof id !== 'string' || typeof data !== 'string') return null;
  try {
    const { table, row } = await openRow(k, id, data);
    names.set(id, { table, key: pickKey(table, row) });
    return { table, kind: 'upsert', row };
  } catch {
    return null;
  }
}

/** Every row of the record, gone: for a person starting again without their recovery key. */
export async function removeAllRecords(owner: string): Promise<void> {
  const { error } = await cloud().from('records').delete().eq('user_id', owner);
  if (error) throw error;
  names.clear();
}

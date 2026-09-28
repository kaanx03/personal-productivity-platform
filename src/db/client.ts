import Database from '@tauri-apps/plugin-sql';
import { dkey, today } from '../domain/dates';
import type { AppState } from '../domain/types';
import { backupDatabase, broadcastChanged } from '../lib/platform';
import { useAppStore } from '../store/useAppStore';
import { PRIMARY_KEY, TABLES, diffRows, stateToRows, type Op, type Row, type Tables } from './rows';

/**
 * The database, as the app uses it: open, read everything once, then write what changes.
 *
 * Only this module and `boot.ts` touch the SQL plugin (CLAUDE.md, rule 5). The file is
 * `aura.db` in the app's config folder; the schema is `src-tauri/migrations`, applied by
 * the plugin when it opens.
 */

let db: Database | null = null;

export async function openDb(): Promise<Database> {
  if (!db) {
    db = await Database.load('sqlite:aura.db');
    // Readers (the widgets) do not block the writer, and a crash mid-write cannot tear
    // the file.
    await db.execute('PRAGMA journal_mode = WAL');
  }
  return db;
}

/** Every table, whole. Read once at start — and by a widget whenever the record changes. */
export async function loadTables(): Promise<Tables> {
  const d = await openDb();
  const out = {} as Tables;
  for (const t of TABLES) out[t] = await d.select<Row[]>(`SELECT * FROM ${t}`);
  return out;
}

/** Rows per statement: well under SQLite's limit on bound values even for wide tables. */
const BATCH = 60;

async function upsertMany(d: Database, table: Op['table'], rows: Row[]): Promise<void> {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const pk = PRIMARY_KEY[table];
  const rest = cols.filter((c) => !pk.includes(c));
  const onConflict = rest.length
    ? `DO UPDATE SET ${rest.map((c) => `${c} = excluded.${c}`).join(', ')}`
    : 'DO NOTHING';
  for (let i = 0; i < rows.length; i += BATCH) {
    const chunk = rows.slice(i, i + BATCH);
    const values = chunk
      .map((_, r) => `(${cols.map((_, c) => `$${r * cols.length + c + 1}`).join(', ')})`)
      .join(', ');
    await d.execute(
      `INSERT INTO ${table} (${cols.join(', ')}) VALUES ${values} ON CONFLICT (${pk.join(', ')}) ${onConflict}`,
      chunk.flatMap((row) => cols.map((c) => row[c])),
    );
  }
}

/**
 * Carries out a list of writes. Consecutive upserts to one table go as one statement per
 * batch — the first import writes thousands of rows, and one call each would take
 * seconds. Every write is idempotent, so a list that fails half-way is simply sent again.
 */
export async function applyOps(ops: Op[]): Promise<void> {
  const d = await openDb();
  let i = 0;
  while (i < ops.length) {
    const op = ops[i];
    if (op.kind === 'delete') {
      const cols = Object.keys(op.key);
      await d.execute(
        `DELETE FROM ${op.table} WHERE ${cols.map((c, j) => `${c} = $${j + 1}`).join(' AND ')}`,
        cols.map((c) => op.key[c]),
      );
      i++;
      continue;
    }
    // Gather the run of upserts to the same table with the same columns.
    const cols = Object.keys(op.row).join(',');
    const run: Row[] = [];
    while (i < ops.length) {
      const next = ops[i];
      if (next.kind !== 'upsert' || next.table !== op.table) break;
      if (Object.keys(next.row).join(',') !== cols) break;
      run.push(next.row);
      i++;
    }
    await upsertMany(d, op.table, run);
  }
}

/** Every row of a state as upserts — the first import into an empty database. */
export function allUpserts(state: AppState): Op[] {
  const tables = stateToRows(state);
  return TABLES.flatMap((t) =>
    tables[t].map((row) => ({ table: t, kind: 'upsert' as const, row })),
  );
}

// ── The writer ──────────────────────────────────────────────────────────

let written: AppState | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let chain: Promise<void> = Promise.resolve();

/**
 * Writes what changed since the last write. Queued, so two flushes never interleave; on a
 * failure `written` stays where it was and the next flush sends the difference again.
 */
export function flush(): Promise<void> {
  clearTimeout(timer);
  chain = chain
    .then(async () => {
      const next = useAppStore.getState().data;
      if (!written || next === written) return;
      const ops = diffRows(written, next);
      if (ops.length) await applyOps(ops);
      written = next;
      if (ops.length) await broadcastChanged();
    })
    .catch((e: unknown) => console.error('Aura: could not save', e));
  return chain;
}

/**
 * From here on, every change to the store is written a quarter-second after it settles —
 * a burst of presses on a stepper becomes one write, not twenty.
 */
export function startWriter(initial: AppState): void {
  written = initial;
  useAppStore.subscribe((s, prev) => {
    if (s.data === prev.data) return;
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), 250);
  });
  // A reload or a closed widget host should not lose the last quarter-second.
  window.addEventListener('beforeunload', () => void flush());
}

// ── Backups ─────────────────────────────────────────────────────────────

const BACKUP_KEY = 'aura.lastBackupDay';

/**
 * Once a day, on the first start: the write-ahead log is folded into the file and the
 * file copied to `backups/aura-<weekday>.db`. Seven rotating copies, no settings.
 */
export async function dailyBackup(force = false): Promise<void> {
  const day = dkey(today());
  try {
    if (!force && localStorage.getItem(BACKUP_KEY) === day) return;
    const d = await openDb();
    await d.execute('PRAGMA wal_checkpoint(TRUNCATE)');
    if (await backupDatabase()) localStorage.setItem(BACKUP_KEY, day);
  } catch (e) {
    console.error('Aura: backup failed', e);
  }
}

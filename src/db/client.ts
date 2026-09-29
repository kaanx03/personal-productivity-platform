import Database from '@tauri-apps/plugin-sql';
import { dkey, today } from '../domain/dates';
import type { AppState } from '../domain/types';
import {
  backupDatabase,
  exportDatabase,
  restartApp,
  restoreDatabase,
  type CopyInfo,
} from '../lib/platform';
import { t } from '../i18n';
import { toast } from '../lib/toast';
import { useAppStore } from '../store/useAppStore';
import { PRIMARY_KEY, TABLES, diffRows, stateToRows, type Op, type Row, type Tables } from './rows';

/**
 * The database, as the app uses it: open, read everything once, then write what changes.
 *
 * Only this module and `boot.ts` touch the SQL plugin (CLAUDE.md, rule 5). The file is
 * `aura.db` in the app's config folder; the schema is `src-tauri/migrations`, applied by
 * the plugin when it opens.
 */

const DB_URL = 'sqlite:aura.db';

let db: Database | null = null;

export async function openDb(): Promise<Database> {
  if (!db) {
    db = await Database.load(DB_URL);
    // A crash mid-write cannot tear the file.
    await db.execute('PRAGMA journal_mode = WAL');
  }
  return db;
}

/** Every table, whole. Read once at start. */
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
 * A failed write is tried again by itself — 2, 4, 8, 16 and 32 seconds later — and then
 * waits for the next change (or Quit) rather than retrying forever. While it is failing
 * the user is told, once, and the notice stays until a write goes through: a save that
 * fails quietly is a journal that is not there tomorrow.
 */
const RETRY_DELAYS = [2_000, 4_000, 8_000, 16_000, 32_000];
let failures = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let failNotice: number | null = null;

function saved() {
  failures = 0;
  clearTimeout(retryTimer);
  if (failNotice !== null) toast.dismiss(failNotice);
  failNotice = null;
}

function failed(e: unknown) {
  console.error('Aura: could not save', e);
  if (failNotice === null || !toast.showing(failNotice)) {
    failNotice = toast.stuck(t('app.saveFailed'));
  }
  const delay = RETRY_DELAYS[failures];
  failures++;
  clearTimeout(retryTimer);
  if (delay !== undefined) retryTimer = setTimeout(() => void flush(), delay);
}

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
      saved();
    })
    .catch(failed);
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
    // A change starts the retries over: it is a new chance for the write to go through.
    failures = 0;
    timer = setTimeout(() => void flush(), 250);
  });
  // A reload should not lose the last quarter-second.
  window.addEventListener('beforeunload', () => void flush());
  // The app lives in the tray for days at a time; "once a day on start" would mean no
  // backups at all for as long as it stays open. Checked hourly — still one copy a day.
  setInterval(() => void dailyBackup(), 60 * 60 * 1000);
}

// ── Backups ─────────────────────────────────────────────────────────────

const BACKUP_KEY = 'aura.lastBackupDay';

/**
 * Once a day: the write-ahead log is folded into the file and the file copied to
 * `backups/aura-<weekday>.db`. Seven rotating copies, no settings. Says whether a copy was
 * made (or had already been made today).
 */
export async function dailyBackup(force = false): Promise<boolean> {
  const day = dkey(today());
  try {
    if (!force && localStorage.getItem(BACKUP_KEY) === day) return true;
    const d = await openDb();
    await d.execute('PRAGMA wal_checkpoint(TRUNCATE)');
    if (!(await backupDatabase())) return false;
  } catch (e) {
    console.error('Aura: backup failed', e);
    return false;
  }
  try {
    localStorage.setItem(BACKUP_KEY, day);
  } catch {
    // Not remembered: at worst another copy is made on the next check.
  }
  return true;
}

// ── Copies you keep yourself ────────────────────────────────────────────

/**
 * A copy of the record in `Documents\Aura`, named for today. It stays when the app is
 * uninstalled — even with its data — and can be restored here or on another computer.
 * Returns where it was written, or null.
 */
export async function exportRecord(): Promise<string | null> {
  try {
    await flush();
    const d = await openDb();
    await d.execute('PRAGMA wal_checkpoint(TRUNCATE)');
    return await exportDatabase(dkey(today()));
  } catch (e) {
    console.error('Aura: export failed', e);
    return null;
  }
}

/**
 * Replaces the record with a copy and starts the app again on it. What is replaced is kept
 * as `backups/aura-before-restore.db`. Pending writes go first; then the database is
 * closed, so nothing is written to the file while it is swapped. If the swap fails, the
 * database is opened again and the record carries on as it was.
 */
export async function restoreRecord(copy: Pick<CopyInfo, 'folder' | 'name'>): Promise<boolean> {
  try {
    await flush();
    const d = await openDb();
    await d.execute('PRAGMA wal_checkpoint(TRUNCATE)');
    await d.close();
    db = null;
  } catch (e) {
    console.error('Aura: could not close the record for a restore', e);
    return false;
  }
  try {
    await restoreDatabase(copy);
  } catch (e) {
    console.error('Aura: restore failed', e);
    await openDb();
    return false;
  }
  await restartApp();
  return true;
}

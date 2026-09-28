import { isTauri, onChanged } from '../lib/platform';
import { normalizeState, useAppStore } from '../store/useAppStore';
import { allUpserts, applyOps, dailyBackup, loadTables, openDb, startWriter } from './client';
import { isEmpty, rowsToState } from './rows';

/** Where the record was kept before SQLite, and where that copy is kept afterwards. */
const LEGACY_KEY = 'aura.data';
const LEGACY_BACKUP_KEY = 'aura.data.backup';

export const widgetName = (): string | null =>
  typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('widget');

/** The record saved in `localStorage` by earlier versions, if there is one. */
function legacyState() {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: { data?: unknown } };
    return { raw, state: normalizeState(parsed.state?.data) };
  } catch {
    return null;
  }
}

/**
 * Loads the record before the first render.
 *
 * - **In the desktop app** the record is the SQLite file. A database that has never been
 *   written takes what earlier versions kept in `localStorage` — imported once, and the
 *   old copy kept aside as `aura.data.backup` rather than deleted. From then on the store
 *   is written back as it changes (`startWriter`), and a copy is made once a day.
 * - **A widget window** reads the same file but never writes it: it loads, and loads again
 *   whenever the main window says the record changed. Its actions go to the main window.
 * - **In a browser** (`pnpm dev`, the tests) nothing changes: the store keeps itself in
 *   `localStorage`, and a second tab — a widget preview — follows the first.
 */
export async function boot(): Promise<void> {
  if (!isTauri()) {
    window.addEventListener('storage', (e) => {
      if (e.key === LEGACY_KEY) void useAppStore.persist.rehydrate();
    });
    return;
  }

  await openDb();

  if (widgetName()) {
    const reload = async () => useAppStore.setState({ data: rowsToState(await loadTables()) });
    await reload();
    await onChanged(() => void reload());
    return;
  }

  let tables = await loadTables();
  if (isEmpty(tables)) {
    const legacy = legacyState();
    await applyOps(allUpserts(legacy?.state ?? useAppStore.getState().data));
    if (legacy) {
      localStorage.setItem(LEGACY_BACKUP_KEY, legacy.raw);
      localStorage.removeItem(LEGACY_KEY);
    }
    tables = await loadTables();
  }
  const state = rowsToState(tables);
  useAppStore.setState({ data: state });
  startWriter(state);
  void dailyBackup();
}

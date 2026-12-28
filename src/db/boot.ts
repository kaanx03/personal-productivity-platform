import { useDailyPref } from '../lib/dailyPref';
import { isTauri } from '../lib/platform';
import { useProfile } from '../lib/profilePref';
import { mergeLegacyPrefs, type LegacyPrefs } from '../store/legacyPrefs';
import { normalizeState } from '../store/normalize';
import { useAppStore } from '../store/useAppStore';
import { withDevicePrefs } from '../domain/prefs';
import type { AppState } from '../domain/types';
import { forgetDevicePrefs, takeDevicePrefs } from '../lib/devicePrefs';
import { allUpserts, applyOps, dailyBackup, loadTables, openDb, startWriter } from './client';
import { isEmpty, metaValue, rowsToState } from './rows';

/** Where the record was kept before SQLite, and where that copy is kept afterwards. */
const LEGACY_KEY = 'aura.data';
const LEGACY_BACKUP_KEY = 'aura.data.backup';

/** The name and calorie goals as earlier versions kept them, on this device. */
function legacyPrefs(): LegacyPrefs {
  const { eatTarget, burnTarget } = useDailyPref.getState().pref;
  return { name: useProfile.getState().profile.name, eat: eatTarget, burn: burnTarget };
}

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
 * - **In a browser** (`pnpm dev`, the tests) nothing changes: the store keeps itself in
 *   `localStorage`, and a second tab follows the first.
 */
export async function boot(): Promise<void> {
  if (!isTauri()) {
    // The store has already read itself back from `localStorage`; bring the old device
    // preferences in where the saved record has no values of its own.
    const saved = (() => {
      try {
        const raw = localStorage.getItem(LEGACY_KEY);
        return raw ? ((JSON.parse(raw) as { state?: { data?: object } }).state?.data ?? {}) : {};
      } catch {
        return {};
      }
    })();
    const now = useAppStore.getState().data;
    const merged = withOwnChoices(
      mergeLegacyPrefs(now, (k) => k in saved, legacyPrefs()),
      (saved as { prefs?: unknown }).prefs,
    );
    if (merged !== now) useAppStore.setState({ data: merged });
    window.addEventListener('storage', (e) => {
      if (e.key === LEGACY_KEY) void useAppStore.persist.rehydrate();
    });
    return;
  }

  await openDb();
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
  // Set after the writer starts, so what is brought over is written to the file.
  const inRecord = new Set((tables.meta ?? []).map((r) => String(r.key)));
  const merged = withOwnChoices(
    mergeLegacyPrefs(state, (k) => inRecord.has(k), legacyPrefs()),
    metaValue(tables, 'prefs'),
  );
  if (merged !== state) useAppStore.setState({ data: merged });
  void dailyBackup();
}

/**
 * The choices this device kept for itself (the theme, the timer, the Study picture) moved
 * into the record in October 2026: whatever the record does not have yet is taken from the
 * device, which then forgets them.
 */
function withOwnChoices(state: AppState, stored: unknown): AppState {
  const device = takeDevicePrefs();
  if (!Object.keys(device).length) return state;
  forgetDevicePrefs();
  return { ...state, prefs: withDevicePrefs(stored, device) };
}

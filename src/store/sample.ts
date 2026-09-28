import { dailyBackup } from '../db/client';
import { isTauri } from '../lib/platform';
import { useAppStore } from './useAppStore';

/** Where your own record waits while the sample is shown. */
const STASH_KEY = 'aura.data.before-sample';

/**
 * Swaps in the sample data to look around — every page filled, every feature in use —
 * with your own record set aside first, to come back with `restoreData`. In the desktop
 * app a copy of the database is saved as well, so even a stash that cannot be kept does
 * not cost anything. Returns false, and changes nothing, if the record could not be set
 * aside at all.
 */
export async function loadSampleData(): Promise<boolean> {
  const current = useAppStore.getState().data;
  // Loading the sample over the sample keeps the stash that is already there.
  if (!current.sample) {
    try {
      localStorage.setItem(STASH_KEY, JSON.stringify(current));
    } catch {
      if (!isTauri()) return false;
    }
  }
  if (isTauri()) await dailyBackup(true);
  useAppStore.getState().loadSample();
  return true;
}

export const hasStash = (): boolean => {
  try {
    return localStorage.getItem(STASH_KEY) !== null;
  } catch {
    return false;
  }
};

/** Puts your own record back and drops the sample. */
export function restoreData(): boolean {
  try {
    const raw = localStorage.getItem(STASH_KEY);
    if (!raw) return false;
    useAppStore.getState().replaceAll(JSON.parse(raw) as never);
    localStorage.removeItem(STASH_KEY);
    return true;
  } catch {
    return false;
  }
}

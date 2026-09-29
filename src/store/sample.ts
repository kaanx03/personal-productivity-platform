import { dailyBackup, exportRecord } from '../db/client';
import { isTauri } from '../lib/platform';
import { useProfile } from '../lib/profilePref';
import { useAppStore } from './useAppStore';

/** Where your own record waits while the sample is shown. */
const STASH_KEY = 'aura.data.before-sample';

/**
 * Swaps in the sample data to look around — every page filled, every feature in use —
 * with your own record set aside first, to come back with `restoreData`. In the desktop
 * app a copy of the database is saved as well. Returns false, and changes nothing, if the
 * record could not be set aside.
 *
 * The stash is required everywhere, the desktop included: it is the only thing Restore can
 * bring back. Going ahead on the database copy alone left no Restore button, and the
 * weekday's copy was overwritten a week later — the record gone without a word.
 *
 * Whether to stash is decided by the stash, not by the record's `sample` flag. A record
 * that grew out of the sample — habits added while looking around — still carries the
 * flag, and trusting it once replaced such a record with no stash to bring it back.
 */
export async function loadSampleData(): Promise<boolean> {
  const current = useAppStore.getState().data;
  // Loading the sample over the sample keeps the stash that is already there.
  if (!hasStash()) {
    try {
      localStorage.setItem(STASH_KEY, JSON.stringify(current));
    } catch {
      return false;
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

/**
 * Empties a record shown as sample data when there is nothing to restore — the stash was
 * lost, or the record grew out of the sample. The flag cannot tell sample data from a
 * person's own entries made on top of it, so in the desktop app a copy is exported to
 * `Documents\Aura` first, as Start over does, and nothing is removed if that fails.
 */
export async function clearSample(): Promise<boolean> {
  if (isTauri() && !(await exportRecord())) return false;
  useAppStore.getState().wipe();
  return true;
}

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

/**
 * The copies of the record kept outside the database: the stash above, the pre-SQLite
 * record kept aside on the first run (`aura.data.backup`, see `db/boot.ts`), and unsaved
 * journal drafts (`aura.journal-draft.<day>`). "Delete everything" means these too — each
 * is plain text of the journal.
 */
function forgetLocalCopies(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k === STASH_KEY || k === 'aura.data.backup' || k.startsWith('aura.journal-draft.')))
        keys.push(k);
    }
    for (const k of keys) localStorage.removeItem(k);
  } catch {
    // Storage unavailable: nothing is kept there either.
  }
}

/**
 * Starts over: everything recorded is removed — with the person, so the first-run questions
 * are asked again — and so are the plain-text copies outside the database. In the desktop
 * app a copy is exported to `Documents\Aura` first, and if that fails nothing is removed.
 */
export async function startOver(): Promise<boolean> {
  if (isTauri() && !(await exportRecord())) return false;
  useAppStore.getState().wipe();
  forgetLocalCopies();
  // The name kept before it moved into the record, so it is not brought back on the next start.
  useProfile.getState().set({ name: '' });
  return true;
}

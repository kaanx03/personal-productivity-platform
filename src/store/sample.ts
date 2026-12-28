import { isCloud } from '../cloud/config';
import { forgetLeftovers } from '../cloud/sync';
import { clearLeftovers, exportRecord } from '../db/client';
import { isBlankRecord } from '../domain/record';
import { isTauri } from '../lib/platform';
import { useProfile } from '../lib/profilePref';
import { useAppStore } from './useAppStore';

/**
 * Where your own record waited while the sample was shown. Settings no longer loads the
 * sample (removed at the owner's request, October 2026); what is here is for a record an
 * earlier version left showing it: `restoreData` brings yours back, `clearSample` empties it.
 */
const STASH_KEY = 'aura.data.before-sample';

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
  // Connected, the record is the account's: there is no file here to copy.
  if (isTauri() && !isCloud() && !(await exportRecord())) return false;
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
 * are asked again — and so are the plain-text copies outside the database, and whatever is
 * still kept of pages the app no longer has. In the desktop app a copy is exported to
 * `Documents\Aura` first. If either fails, the record is left as it is.
 */
export async function startOver(): Promise<boolean> {
  // A blank record has nothing to lose, and a copy of it would only sit in the list as a
  // trap (see `isBlankRecord`).
  const blank = isBlankRecord(useAppStore.getState().data);
  if (isTauri() && !isCloud() && !blank && !(await exportRecord())) return false;
  try {
    if (isCloud()) await forgetLeftovers();
    else if (isTauri()) await clearLeftovers();
  } catch (e) {
    console.error('Aura: could not start over', e);
    return false;
  }
  useAppStore.getState().wipe();
  forgetLocalCopies();
  // The name kept before it moved into the record, so it is not brought back on the next start.
  useProfile.getState().set({ name: '' });
  return true;
}

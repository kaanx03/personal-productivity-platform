import { isCloud } from '../cloud/config';

/**
 * Where the app keeps the few small things that belong to one device rather than to the
 * record: a journal entry being typed, the focus timer's running session.
 *
 * Without an account (the desktop app on its own file, a browser in development) that is
 * the browser's storage, as before, so they survive a restart. With the record in the
 * account nothing of it may stay on the device: they are held in memory, and go when the
 * app closes. Each caller already copes with finding nothing.
 */
const memory = new Map<string, string>();
const inMemory = isCloud();

export const deviceStore = {
  get(key: string): string | null {
    if (inMemory) return memory.get(key) ?? null;
    try {
      return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    if (inMemory) {
      memory.set(key, value);
      return;
    }
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage full or blocked: it lasts as long as the window, as in memory.
    }
  },
  remove(key: string): void {
    memory.delete(key);
    if (inMemory) return;
    try {
      localStorage.removeItem(key);
    } catch {
      // Nothing kept to remove.
    }
  },
};

/**
 * What earlier versions kept in this browser's storage and the account now holds or no
 * longer wants: removed once the record is open from the account, so nothing of it stays
 * on the device. The session (`aura.session`) is the one key left.
 */
const LEFT_BEHIND = [
  'aura.data',
  'aura.data.backup',
  'aura.data.before-sample',
  'aura.timetable',
  'aura.reminded',
  'aura.remind',
  'aura.timer.session',
  'aura.lastBackupDay',
  'aura.profile',
  'aura.daily',
];

export function clearLeftBehind(): void {
  if (!inMemory) return;
  try {
    for (const k of Object.keys(localStorage)) {
      if (LEFT_BEHIND.includes(k) || k.startsWith('aura.journal-draft.'))
        localStorage.removeItem(k);
    }
  } catch {
    // Storage unavailable: nothing is kept there either.
  }
}

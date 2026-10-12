import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification';

/**
 * Everything the app asks of the desktop shell, in one place (CLAUDE.md, rule 5).
 *
 * Every function works in a plain browser too — `pnpm dev`, the tests, the audit — where
 * it falls back to the nearest web equivalent or does nothing. Components never import
 * Tauri; they call these.
 */

/** Whether the page is running inside the Tauri shell rather than a browser tab. */
export const isTauri = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

// ── Commands ────────────────────────────────────────────────────────────

/** The folder the database lives in, or null in a browser. */
export async function dataDir(): Promise<string | null> {
  if (!isTauri()) return null;
  try {
    return await invoke<string>('data_dir');
  } catch {
    return null;
  }
}

/** Copies the database into the rotating daily backups. The caller checkpoints first. */
export async function backupDatabase(): Promise<string | null> {
  if (!isTauri()) return null;
  try {
    return await invoke<string>('backup_db');
  } catch {
    return null;
  }
}

/** Leaves the app — used by the tray's Quit once pending writes are done. */
export async function quitApp(): Promise<void> {
  if (isTauri()) await invoke('quit');
}

/** The app's folders: the record, its daily backups, and the copies exported to Documents. */
export type CopyFolder = 'backups' | 'exports';

/** A copy of the record there is to go back to. */
export type CopyInfo = { folder: CopyFolder; name: string; modified: number; bytes: number };

/** Opens a folder of the app's in the file manager. */
export async function openFolder(folder: CopyFolder | 'data'): Promise<boolean> {
  if (!isTauri()) return false;
  try {
    await invoke('open_folder', { folder });
    return true;
  } catch {
    return false;
  }
}

/** Copies the record to `Documents\Aura\aura-<day>.db`; the caller checkpoints first. */
export async function exportDatabase(day: string): Promise<string | null> {
  if (!isTauri()) return null;
  try {
    return await invoke<string>('export_copy', { day });
  } catch {
    return null;
  }
}

/** The daily backups and exported copies, newest first. Empty in a browser. */
export async function listCopies(): Promise<CopyInfo[]> {
  if (!isTauri()) return [];
  try {
    return await invoke<CopyInfo[]>('list_copies');
  } catch {
    return [];
  }
}

/**
 * Lays a kept copy out as `restore.db`, beside the record, for the page to read. The record
 * itself is not touched. Rejects with `'not a copy'` for a file that is not a database.
 */
export async function stageCopy(copy: Pick<CopyInfo, 'folder' | 'name'>): Promise<void> {
  await invoke('stage_copy', { folder: copy.folder, name: copy.name });
}

/** The same for a file picked on the page: its bytes go over, never its path. */
export async function stageFile(bytes: Uint8Array): Promise<void> {
  await invoke('stage_file', bytes);
}

/** Removes the laid-out copy once it has been read and closed. */
export async function dropStage(): Promise<void> {
  try {
    await invoke('drop_stage');
  } catch {
    // Left behind, it is replaced by the next copy read.
  }
}

/** Keeps the record as it is now as `backups/aura-before-restore.db`; checkpoint first. */
export async function keepBeforeRestore(): Promise<void> {
  await invoke('keep_before_restore');
}

// ── The tray ──────────────────────────────────────────────────────────

/** The tray menu's Quit, sent to the page so it can write what is pending first. */
export async function onTray(run: (id: string) => void): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  return listen<string>('aura:tray', (e) => run(e.payload));
}

// ── Notifications ───────────────────────────────────────────────────────

/**
 * A system notification. In a browser it uses the web Notification API when that has been
 * allowed, and reports `false` otherwise so the caller can fall back to a toast.
 */
export async function notify(title: string, body: string): Promise<boolean> {
  try {
    if (isTauri()) {
      let granted = await isPermissionGranted();
      if (!granted) granted = (await requestPermission()) === 'granted';
      if (!granted) return false;
      sendNotification({ title, body });
      return true;
    }
    if (typeof Notification === 'undefined') return false;
    if (Notification.permission === 'default') await Notification.requestPermission();
    if (Notification.permission !== 'granted') return false;
    new Notification(title, { body });
    return true;
  } catch {
    return false;
  }
}

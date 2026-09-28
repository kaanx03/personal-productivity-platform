import { invoke } from '@tauri-apps/api/core';
import { emit, emitTo, listen, type UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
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

// ── Events between the main window and the widgets ─────────────────────

/** Tells every window the record changed, so the widgets read it again. */
export async function broadcastChanged(): Promise<void> {
  if (isTauri()) await emit('aura:changed');
}

export async function onChanged(run: () => void): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  return listen('aura:changed', run);
}

/** A widget's request, carried out by the main window — the one that writes. */
export type WidgetAction =
  | { type: 'toggleComplete'; habitId: string }
  | { type: 'addValue'; habitId: string; delta: number };

export async function sendAction(action: WidgetAction): Promise<void> {
  if (isTauri()) await emitTo('main', 'aura:action', action);
}

export async function onAction(run: (action: WidgetAction) => void): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  return listen<WidgetAction>('aura:action', (e) => run(e.payload));
}

/** The tray menu: `quit`, or `widget:<name>` to open or close a widget. */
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

// ── Windows ─────────────────────────────────────────────────────────────

/** The window's own backdrop, shown for a frame before the page paints — follows the theme. */
export async function setWindowBackground(color: [number, number, number]): Promise<void> {
  if (!isTauri()) return;
  try {
    await getCurrentWindow().setBackgroundColor([...color, 255]);
  } catch {
    // Older webviews cannot; the page paints over it a frame later anyway.
  }
}


export const WIDGET_SIZE: Record<WidgetName, { width: number; height: number }> = {
  habits: { width: 300, height: 340 },
  focus: { width: 240, height: 196 },
};

const POS_KEY = (name: WidgetName) => `aura.widget.pos.${name}`;

function savedPosition(name: WidgetName): { x: number; y: number } | null {
  try {
    const raw = localStorage.getItem(POS_KEY(name));
    const p = raw ? (JSON.parse(raw) as { x?: unknown; y?: unknown }) : null;
    return p && typeof p.x === 'number' && typeof p.y === 'number' ? { x: p.x, y: p.y } : null;
  } catch {
    return null;
  }
}

/**
 * Opens a widget on the desktop: frameless, transparent, kept below other windows and out
 * of the taskbar, where it was last left. In a browser it opens the widget's page in a
 * small window instead, for development.
 */
export async function openWidget(name: WidgetName): Promise<void> {
  const size = WIDGET_SIZE[name];
  const url = `index.html?widget=${name}`;
  if (!isTauri()) {
    window.open(`/?widget=${name}`, `aura-${name}`, `width=${size.width},height=${size.height}`);
    return;
  }
  const label = `widget-${name}`;
  const existing = await WebviewWindow.getByLabel(label);
  if (existing) {
    await existing.show();
    return;
  }
  const pos = savedPosition(name);
  new WebviewWindow(label, {
    url,
    title: `Aura — ${name}`,
    ...size,
    ...(pos ?? {}),
    decorations: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    alwaysOnBottom: true,
    shadow: false,
    focus: false,
  });
}

export async function closeWidget(name: WidgetName): Promise<void> {
  if (!isTauri()) return;
  const w = await WebviewWindow.getByLabel(`widget-${name}`);
  await w?.close();
}

/** Inside a widget window: remembers where it is dragged to, for the next time it opens. */
export async function rememberWidgetPosition(name: WidgetName): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  const win = getCurrentWindow();
  const factor = await win.scaleFactor();
  return win.onMoved(({ payload }) => {
    const p = payload.toLogical(factor);
    try {
      localStorage.setItem(POS_KEY(name), JSON.stringify({ x: p.x, y: p.y }));
    } catch {
      // Not remembered this time; it still stays where it was put.
    }
  });
}

/** Inside a widget window: begins dragging it with the pointer. */
export async function dragWindow(): Promise<void> {
  if (isTauri()) await getCurrentWindow().startDragging();
}

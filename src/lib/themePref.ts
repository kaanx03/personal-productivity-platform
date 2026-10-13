import { useEffect, useState } from 'react';
import { readMode } from '../domain/prefs';
import type { ThemeMode } from '../domain/types';
import { useAppStore } from '../store/useAppStore';

export { readMode };
export type { ThemeMode };

/**
 * Light, dark, or whatever the system is set to.
 *
 * Dark is the night theme, the same warm neutrals inverted, on every page. The choice is
 * kept with the record (`prefs.theme`), so it follows the person to every device; until
 * the record is open (the sign-in screens) the system's preference is followed.
 */

/** Whether a mode comes out dark, given what the system prefers. */
export const isDarkMode = (mode: ThemeMode, systemDark: boolean): boolean =>
  mode === 'dark' || (mode === 'system' && systemDark);

const DARK_QUERY = '(prefers-color-scheme: dark)';

export const systemPrefersDark = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(DARK_QUERY).matches
    : false;

type View = { mode: ThemeMode; set: (mode: ThemeMode) => void };

const set = (theme: ThemeMode) => useAppStore.getState().setPrefs({ theme });

/** The chosen mode and its setter, as a selector over the record. */
export function useThemeMode<T>(select: (v: View) => T): T {
  return useAppStore((s) => select({ mode: s.data.prefs.theme, set }));
}

/** Whether the app is dark right now: the chosen mode, or the system's while it follows it. */
export function useDarkMode(): boolean {
  const mode = useThemeMode((s) => s.mode);
  const [systemDark, setSystemDark] = useState(systemPrefersDark);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const m = window.matchMedia(DARK_QUERY);
    const on = () => setSystemDark(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return isDarkMode(mode, systemDark);
}

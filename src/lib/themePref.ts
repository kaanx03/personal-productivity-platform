import { useEffect, useState } from 'react';
import { create } from 'zustand';

const KEY = 'aura.theme';

/**
 * Light, dark, or whatever the system is set to.
 *
 * Dark is the night theme — the same warm neutrals inverted — on every page, the Gym
 * included (it used to be night-dark in either mode). A device preference, in
 * `localStorage`: it describes this machine, not what you have done.
 */
export type ThemeMode = 'light' | 'dark' | 'system';

const THEME_MODES: readonly ThemeMode[] = ['light', 'dark', 'system'];

export const readMode = (raw: unknown): ThemeMode =>
  THEME_MODES.includes(raw as ThemeMode) ? (raw as ThemeMode) : 'system';

/** Whether a mode comes out dark, given what the system prefers. */
export const isDarkMode = (mode: ThemeMode, systemDark: boolean): boolean =>
  mode === 'dark' || (mode === 'system' && systemDark);

export const storedMode = (): ThemeMode => {
  try {
    return readMode(typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null);
  } catch {
    return 'system';
  }
};

const DARK_QUERY = '(prefers-color-scheme: dark)';

export const systemPrefersDark = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(DARK_QUERY).matches
    : false;

type Store = { mode: ThemeMode; set: (mode: ThemeMode) => void };

export const useThemeMode = create<Store>((set) => ({
  mode: storedMode(),
  set: (mode) => {
    try {
      localStorage.setItem(KEY, mode);
    } catch {
      // Storage blocked: the mode still applies for this session.
    }
    set({ mode });
  },
}));

// Another tab of the app (in a browser) changed the mode.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) useThemeMode.setState({ mode: readMode(e.newValue) });
  });
}

/** Whether the app is dark right now — the chosen mode, or the system's while it follows it. */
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

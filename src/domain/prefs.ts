import { cleanLength, DEFAULT_LENGTH } from './meditation';
import { DEFAULT_TIMER, clampSettings } from './pomodoro';
import type { Prefs, ThemeMode } from './types';

/**
 * The choices kept with the record (`AppState.prefs`): read back safely, each on its own,
 * since a copy or an older record may have any of them missing or wrong. Pure, and tested.
 */

export const THEME_MODES: readonly ThemeMode[] = ['light', 'dark', 'system'];

export const readMode = (raw: unknown): ThemeMode =>
  THEME_MODES.includes(raw as ThemeMode) ? (raw as ThemeMode) : 'system';

export const DEFAULT_PREFS: Prefs = {
  haptics: true,
  bell: true,
  meditationMinutes: DEFAULT_LENGTH,
  theme: 'system',
  timer: DEFAULT_TIMER,
  studyPicture: null,
};

/** A Study picture's name: a built-in one's number, or `own-<id>`. */
const PICTURE_NAME = /^[\w-]{1,40}$/;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const num = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

export function normalizePrefs(raw: unknown): Prefs {
  const p = isObject(raw) ? raw : {};
  const t = isObject(p.timer) ? p.timer : {};
  return {
    haptics: typeof p.haptics === 'boolean' ? p.haptics : DEFAULT_PREFS.haptics,
    bell: typeof p.bell === 'boolean' ? p.bell : DEFAULT_PREFS.bell,
    meditationMinutes: cleanLength(p.meditationMinutes),
    theme: readMode(p.theme),
    // Clamped, not trusted: a phase of nought minutes is a timer that never ends.
    timer: clampSettings({
      focus: num(t.focus, DEFAULT_TIMER.focus),
      short: num(t.short, DEFAULT_TIMER.short),
      long: num(t.long, DEFAULT_TIMER.long),
      interval: num(t.interval, DEFAULT_TIMER.interval),
      autoStartBreaks:
        typeof t.autoStartBreaks === 'boolean' ? t.autoStartBreaks : DEFAULT_TIMER.autoStartBreaks,
    }),
    studyPicture:
      typeof p.studyPicture === 'string' && PICTURE_NAME.test(p.studyPicture)
        ? p.studyPicture
        : null,
  };
}

/**
 * The record's choices, with any it does not have yet taken from what this device kept
 * for itself before they moved into the record. What the record has always wins: another
 * device may already have brought its own.
 */
export function withDevicePrefs(
  stored: unknown,
  device: Partial<Record<keyof Prefs, unknown>>,
): Prefs {
  const s = isObject(stored) ? stored : {};
  return normalizePrefs({ ...device, ...s });
}

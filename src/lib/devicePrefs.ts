import type { Prefs } from '../domain/types';

/**
 * The choices each device used to keep for itself in its browser storage, before they moved
 * into the record (October 2026): read once when the record opens, to fill what it does not
 * have yet (`withDevicePrefs`), and then removed from the device.
 */
const KEYS = {
  theme: 'aura.theme',
  timer: 'aura.timer',
  studyPicture: 'aura.study.bg',
} as const;

/** What this device had; each value is checked when it reaches the record (`normalizePrefs`). */
export function takeDevicePrefs(): Partial<Record<keyof Prefs, unknown>> {
  const out: Partial<Record<keyof Prefs, unknown>> = {};
  try {
    if (typeof localStorage === 'undefined') return out;
    const theme = localStorage.getItem(KEYS.theme);
    if (theme) out.theme = theme;
    const timer = localStorage.getItem(KEYS.timer);
    if (timer) out.timer = JSON.parse(timer);
    const picture = localStorage.getItem(KEYS.studyPicture);
    if (picture) out.studyPicture = picture;
  } catch {
    // Unreadable: the record's own choices, or the defaults, stand.
  }
  return out;
}

export function forgetDevicePrefs(): void {
  try {
    for (const k of Object.values(KEYS)) localStorage.removeItem(k);
  } catch {
    // Nothing kept to remove.
  }
}

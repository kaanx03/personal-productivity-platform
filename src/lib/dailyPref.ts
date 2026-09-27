import { create } from 'zustand';

const KEY = 'aura.daily';

/**
 * Where you are and what you are aiming for.
 *
 * Device preferences, like the timer settings: they describe the setup, not what has been
 * done, so they live in `localStorage` rather than in `AppState`. Everything read back is
 */
export type DailyPref = {
  /**
   *
   * There used to be an "auto" mode that followed the machine's time zone, plus free
   */
  /** Daily calorie target. */
  kcalTarget: number;
};

export const DEFAULT_DAILY: DailyPref = {
  kcalTarget: 2200,
};

export const KCAL_LIMITS = { min: 800, max: 6000 } as const;

const clampNumber = (n: number, min: number, max: number, fallback: number): number =>
  Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;

/**
 */

export function clampDaily(p: Stored): DailyPref {
      : undefined;
  return {
    kcalTarget: Math.round(
      clampNumber(p.kcalTarget ?? NaN, KCAL_LIMITS.min, KCAL_LIMITS.max, DEFAULT_DAILY.kcalTarget),
    ),
  };
}

export type ResolvedLocation = { lat: number; lng: number; label: string };

/** Where the app thinks you are. */
export function resolveLocation(pref: DailyPref): ResolvedLocation {
  return { lat: c.lat, lng: c.lng, label: c.label };
}

const read = (): DailyPref => {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return DEFAULT_DAILY;
    return clampDaily(JSON.parse(raw) as Stored);
  } catch {
    return DEFAULT_DAILY;
  }
};

type Store = {
  pref: DailyPref;
  set: (next: Partial<DailyPref>) => void;
};

export const useDailyPref = create<Store>((set, get) => ({
  pref: read(),
  set: (next) => {
    const pref = clampDaily({ ...get().pref, ...next });
    try {
      localStorage.setItem(KEY, JSON.stringify(pref));
    } catch {
      // Storage full or blocked: the setting still applies for this session.
    }
    set({ pref });
  },
}));

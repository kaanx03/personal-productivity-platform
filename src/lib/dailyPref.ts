import { create } from 'zustand';

const KEY = 'aura.daily';

/**
 * Where you are and what you are aiming for.
 *
 * Device preferences, like the animation and timer settings: they describe the setup, not
 * what has been done, so they live in `localStorage` rather than in `AppState` and never
 * appear in a backup. Everything read back is clamped — storage is editable, and a
 */
export type DailyPref = {
  /**
   * Follow this machine's time zone instead of the stored coordinates.
   *
   * times stay perfectly plausible and are silently an hour or two out. Following the zone
   * means the app is wrong only in the window between landing and the machine noticing.
   */
  lat: number;
  lng: number;
  method: string;
  /** Daily calorie target. */
  kcalTarget: number;
};

const HOME = guessCity();

export const DEFAULT_DAILY: DailyPref = {
  lat: HOME.lat,
  lng: HOME.lng,
  kcalTarget: 2200,
};

export const KCAL_LIMITS = { min: 800, max: 6000 } as const;

const clampNumber = (n: number, min: number, max: number, fallback: number): number =>
  Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;

export function clampDaily(p: DailyPref): DailyPref {
  return {
    lat: clampNumber(p.lat, -90, 90, DEFAULT_DAILY.lat),
    lng: clampNumber(p.lng, -180, 180, DEFAULT_DAILY.lng),
    method: methodById(p.method).id,
    kcalTarget: Math.round(
      clampNumber(p.kcalTarget, KCAL_LIMITS.min, KCAL_LIMITS.max, DEFAULT_DAILY.kcalTarget),
    ),
  };
}

export type ResolvedLocation = Location & {
  label: string;
  auto: boolean;
};

/**
 * Where the app thinks you are, right now.
 *
 * change the operating system picks up mid-session moves the times without a restart.
 */
export function resolveLocation(pref: DailyPref): ResolvedLocation {
    const here = guessCity();
    return { lat: here.lat, lng: here.lng, label: here.label, auto: true };
  }
  return {
    lat: pref.lat,
    lng: pref.lng,
    label: pinned?.label ?? `${pref.lat.toFixed(1)}°, ${pref.lng.toFixed(1)}°`,
    auto: false,
  };
}

const read = (): DailyPref => {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return DEFAULT_DAILY;
    return clampDaily({ ...DEFAULT_DAILY, ...(JSON.parse(raw) as Partial<DailyPref>) });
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
    localStorage.setItem(KEY, JSON.stringify(pref));
    set({ pref });
  },
}));

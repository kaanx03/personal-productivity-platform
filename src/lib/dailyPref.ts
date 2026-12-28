import { create } from 'zustand';
import { BURN_LIMITS, EAT_LIMITS } from '../domain/profile';

const KEY = 'aura.daily';

/**
 * What you are aiming for, as earlier versions kept it.
 *
 * Device preferences, like the timer settings: they describe the setup, not what has been
 * done, so they live in `localStorage` rather than in `AppState`. Everything read back is
 * checked: storage is editable.
 */
export type DailyPref = {
  /**
   * Calories to eat in a day — a goal to reach, not a ceiling. It used to be one target
   * that the burn was netted against; the owner wanted eating and burning as two goals.
   */
  eatTarget: number;
  /** Calories to burn in a day, counted on their own. */
  burnTarget: number;
};

export const DEFAULT_DAILY: DailyPref = {
  eatTarget: 2200,
  burnTarget: 500,
};

const clampNumber = (n: number, min: number, max: number, fallback: number): number =>
  Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;

/**
 * An older copy of this preference had a single calorie target, `kcalTarget`, which becomes
 * the eating target.
 */
type Stored = Partial<DailyPref> & {
  kcalTarget?: number;
};

export function clampDaily(p: Stored): DailyPref {
  return {
    eatTarget: Math.round(
      clampNumber(
        p.eatTarget ?? p.kcalTarget ?? NaN,
        EAT_LIMITS.min,
        EAT_LIMITS.max,
        DEFAULT_DAILY.eatTarget,
      ),
    ),
    burnTarget: Math.round(
      clampNumber(p.burnTarget ?? NaN, BURN_LIMITS.min, BURN_LIMITS.max, DEFAULT_DAILY.burnTarget),
    ),
  };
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

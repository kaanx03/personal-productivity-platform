import { create } from 'zustand';
import { DEFAULT_TIMER, clampSettings, type TimerSettings } from '../domain/pomodoro';

const KEY = 'aura.timer';

/**
 * How long each phase of the focus timer runs.
 *
 * A device preference, like the animation setting — it lives in `localStorage` rather than
 * in `AppState`, because it describes how you work here, not what you have done. Anything
 * read back is clamped: storage is editable, and a phase of zero minutes is a timer that
 * never ends.
 */
const read = (): TimerSettings => {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return DEFAULT_TIMER;
    return clampSettings({ ...DEFAULT_TIMER, ...(JSON.parse(raw) as Partial<TimerSettings>) });
  } catch {
    return DEFAULT_TIMER;
  }
};

type Store = {
  settings: TimerSettings;
  set: (next: TimerSettings) => void;
  reset: () => void;
};

export const useTimerSettings = create<Store>((set) => ({
  settings: read(),
  set: (next) => {
    const settings = clampSettings(next);
    localStorage.setItem(KEY, JSON.stringify(settings));
    set({ settings });
  },
  reset: () => {
    localStorage.removeItem(KEY);
    set({ settings: DEFAULT_TIMER });
  },
}));

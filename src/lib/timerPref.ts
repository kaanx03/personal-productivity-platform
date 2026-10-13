import { DEFAULT_TIMER, type TimerSettings } from '../domain/pomodoro';
import { useAppStore } from '../store/useAppStore';

/**
 * How long each phase of the focus timer runs. Kept with the record (`prefs.timer`) since
 * October 2026, so the phone and the computer time the same; clamped when set and when
 * read back (`normalizePrefs`).
 */
type View = {
  settings: TimerSettings;
  set: (next: TimerSettings) => void;
  reset: () => void;
};

// The same functions every time: a selector that returned new ones would never settle.
const set = (timer: TimerSettings) => useAppStore.getState().setPrefs({ timer });
const reset = () => useAppStore.getState().setPrefs({ timer: DEFAULT_TIMER });

export function useTimerSettings<T>(select: (v: View) => T): T {
  return useAppStore((s) => select({ settings: s.data.prefs.timer, set, reset }));
}

/** Outside React: the settings now (the timer's engine). */
useTimerSettings.getState = (): View => ({
  settings: useAppStore.getState().data.prefs.timer,
  set,
  reset,
});

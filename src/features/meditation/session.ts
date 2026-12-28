import { create } from 'zustand';
import {
  pauseSitting,
  resumeSitting,
  sittingMinutes,
  startSitting,
  type Sitting,
} from '../../domain/meditation';
import { ringBell } from '../../lib/bell';
import { END_PATTERN, SHORT_MS, vibrate } from '../../lib/haptics';
import { useAppStore } from '../../store/useAppStore';

/**
 * The meditation under way: in memory, above the pages, so the date turning over or a page
 * changing under it does not end it. Only its minutes are kept, on the day it began.
 */
type MeditationSession = {
  /** Whether the screen is up. */
  open: boolean;
  sitting: Sitting | null;
  /** The minutes a meditation that ran its time added; null while it is under way. */
  finished: number | null;
  begin: (minutes: number) => void;
  pause: () => void;
  resume: () => void;
  /** The time is up. */
  finish: () => void;
  /** Leaves: one still under way keeps the whole minutes sat. Returns how many. */
  close: () => number;
};

const prefs = () => useAppStore.getState().data.prefs;

export const useMeditation = create<MeditationSession>((set, get) => ({
  open: false,
  sitting: null,
  finished: null,

  begin: (minutes) => {
    const { bell, haptics } = prefs();
    if (bell) ringBell();
    if (haptics) vibrate(SHORT_MS);
    set({ open: true, sitting: startSitting(minutes, Date.now()), finished: null });
  },

  pause: () => set((s) => (s.sitting ? { sitting: pauseSitting(s.sitting, Date.now()) } : {})),
  resume: () => set((s) => (s.sitting ? { sitting: resumeSitting(s.sitting, Date.now()) } : {})),

  finish: () => {
    const { sitting, finished } = get();
    if (!sitting || finished !== null) return;
    const minutes = sittingMinutes(sitting, Date.now());
    set({ finished: minutes });
    const { bell, haptics } = prefs();
    if (bell) ringBell();
    if (haptics) vibrate(END_PATTERN);
    useAppStore.getState().logMeditation(minutes, sitting.key);
  },

  close: () => {
    const { sitting, finished } = get();
    const kept = sitting && finished === null ? sittingMinutes(sitting, Date.now()) : 0;
    set({ open: false, sitting: null, finished: null });
    if (sitting && kept > 0) useAppStore.getState().logMeditation(kept, sitting.key);
    return kept;
  },
}));

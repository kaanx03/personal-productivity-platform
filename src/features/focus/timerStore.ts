import { create } from 'zustand';
import {
  IDLE_SESSION,
  nextPhase,
  phaseMs,
  readSession,
  sessionLeft,
  type PomodoroPhase,
  type TimerSession,
} from '../../domain/pomodoro';
import { isCloud } from '../../cloud/config';
import { deviceStore } from '../../lib/deviceStore';
import { useTimerSettings } from '../../lib/timerPref';
import { t } from '../../i18n';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';

const KEY = 'aura.timer.session';

/**
 * The focus timer's session, held above the pages.
 *
 * It used to live in the Study page's component, so going to Today to tick a habit ended
 * a running session — and the minutes already spent were never credited. Now the session
 * is app state: it runs on whatever page is open. Without an account it is kept in the
 * browser's storage, so even closing the window does not lose it (a focus session that ran
 * out while the app was closed is credited when it opens); with one it is held in memory
 * (`deviceStore`), and closing the page mid-focus asks first.
 *
 * The rules are the ones the timer always had (see `useFocusTimer`): the deadline is the
 * state, not a counter; finishing and skipping credit the whole session, resetting or
 * switching phase by hand banks only the minutes that elapsed.
 */
type Store = TimerSession & {
  start: () => void;
  pause: () => void;
  reset: () => void;
  skip: () => void;
  choose: (next: PomodoroPhase) => void;
  /** Ends a phase whose deadline has passed. Called by the engine in `App`. */
  tick: (now: number) => void;
};

const read = (): TimerSession => {
  try {
    const raw = deviceStore.get(KEY);
    return raw ? readSession(JSON.parse(raw)) : IDLE_SESSION;
  } catch {
    return IDLE_SESSION;
  }
};

const settings = () => useTimerSettings.getState().settings;
const totalOf = (phase: PomodoroPhase) => phaseMs(settings(), phase);

/** Minutes spent in a focus phase count toward the day (and the active topic). */
function bank(phase: PomodoroPhase, elapsedMs: number) {
  if (phase !== 'focus' || elapsedMs <= 0) return;
  useAppStore.getState().logFocus(elapsedMs / 60_000);
}

/** The deadline already handled, so a phase is never banked twice. */
let settled: number | null = null;

export const useFocusSession = create<Store>((set, get) => {
  /** Finish the current phase — crediting `elapsedMs` — and move to the next one. */
  function advance(elapsedMs: number) {
    const { phase, rounds } = get();
    bank(phase, elapsedMs);
    const done = phase === 'focus' ? rounds + 1 : rounds;
    const next = nextPhase(phase, done, settings().interval);
    // Breaks may start themselves; coming back to focus is always a decision.
    if (settings().autoStartBreaks && next !== 'focus') {
      set({ phase: next, rounds: done, status: 'running', endsAt: Date.now() + totalOf(next) });
    } else {
      set({ phase: next, rounds: done, status: 'idle', endsAt: null, pausedMs: 0 });
    }
  }

  const left = () => sessionLeft(get(), totalOf(get().phase), Date.now());

  return {
    ...read(),

    start: () => {
      const rest = left();
      const ms = rest > 0 ? rest : totalOf(get().phase);
      set({ status: 'running', endsAt: Date.now() + ms, pausedMs: 0 });
    },

    pause: () => set({ status: 'paused', pausedMs: left(), endsAt: null }),

    reset: () => {
      bank(get().phase, totalOf(get().phase) - left());
      set({ status: 'idle', endsAt: null, pausedMs: 0 });
    },

    // The session counts in full, not just the part that ran.
    skip: () => advance(totalOf(get().phase)),

    choose: (next) => {
      if (next === get().phase) return;
      bank(get().phase, totalOf(get().phase) - left());
      set({ phase: next, status: 'idle', endsAt: null, pausedMs: 0 });
    },

    tick: (now) => {
      const s = get();
      if (s.status !== 'running' || s.endsAt === null || now < s.endsAt) return;
      if (settled === s.endsAt) return;
      settled = s.endsAt;
      const from = s.phase;
      advance(totalOf(from));
      toast(
        from === 'focus' ? t('timer.sessionDone') : t('timer.breakOver'),
        from === 'focus' ? 'success' : 'neutral',
        from === 'focus' ? 'check_circle' : 'play_circle',
      );
    },
  };
});

if (typeof window !== 'undefined') {
  // Another tab of the app (in a browser, without an account) started or paused the timer.
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) useFocusSession.setState(read());
  });
  // With the record in the account the session is in memory only, so closing the page in
  // the middle of a focus phase would lose it: the browser asks first.
  window.addEventListener('beforeunload', (e) => {
    if (!isCloud()) return;
    const s = useFocusSession.getState();
    if (s.phase === 'focus' && s.status !== 'idle') {
      e.preventDefault();
      e.returnValue = '';
    }
  });
}

// Kept across restarts where the device may keep it (`deviceStore`). Only the session is
// written, never the actions.
useFocusSession.subscribe((s) => {
  const { phase, rounds, status, endsAt, pausedMs } = s;
  deviceStore.set(KEY, JSON.stringify({ phase, rounds, status, endsAt, pausedMs }));
});

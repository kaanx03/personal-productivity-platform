import { useEffect, useState } from 'react';
import {
  PHASE_LABEL,
  clock,
  phaseProgress,
  sessionLeft,
  sessionLength,
  type TimerStatus,
} from '../../domain/pomodoro';
import { useTimerSettings } from '../../lib/timerPref';
import { useFocusSession } from './timerStore';

export type { TimerStatus };

/**
 * Re-renders when the displayed second changes, while the timer runs toward `endsAt`.
 *
 * It used to re-render four times a second so that no second was shown stale — the clock,
 * the ring and the header chip, three of every four renders showing the same thing. Each
 * render now waits for the moment the countdown's second turns (`clock` rounds up, so that
 * is when the time left crosses a whole second), which is once a second and never late.
 */
export function useNow(endsAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endsAt === null) return;
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      const left = endsAt - t;
      if (left <= 0) return;
      // A few milliseconds past the turn, so the timeout never lands just before it.
      id = setTimeout(tick, ((left - 1) % 1000) + 1 + 8);
    };
    tick();
    return () => clearTimeout(id);
  }, [endsAt]);
  return now;
}

/**
 * The focus timer, as a view of the session in `timerStore`.
 *
 * Two decisions carry it:
 *
 *  - **The deadline is the state, not a counter.** Running holds an `endsAt` timestamp and
 *    the display is derived from `Date.now()`. A `setInterval` that decremented a number
 *    would drift, and would lose minutes outright whenever the machine slept or the
 *    window was throttled in the background — which is exactly when a 25-minute timer is
 *    left alone.
 *  - **Focus time counts.** Finishing and skipping both credit the whole session: Skip
 *    means "I am done with this one", not "throw this one away". Leaving a focus phase any
 *    other way — resetting, or switching phase by hand — banks only the minutes that
 *    actually elapsed, because those are abandonments rather than finishes.
 *
 * The session itself lives above the pages, so it keeps running when this one is not on
 * screen; the phase ends there too, in `useTimerEngine`.
 */
export function useFocusTimer() {
  const settings = useTimerSettings((s) => s.settings);
  const session = useFocusSession();
  const running = session.status === 'running';
  const now = useNow(running ? session.endsAt : null);
  // The phase's own length once started, so the ring and the clock agree with the deadline
  // even when the settings were changed while it ran.
  const total = sessionLength(session, settings);
  const leftMs = sessionLeft(session, total, now);

  return {
    phase: session.phase,
    status: session.status,
    running,
    rounds: session.rounds,
    leftMs,
    totalMs: total,
    label: clock(leftMs),
    progress: phaseProgress(total, leftMs),
    interval: settings.interval,
    start: session.start,
    pause: session.pause,
    reset: session.reset,
    skip: session.skip,
    choose: session.choose,
  };
}

/**
 * Ends each phase on time whichever page is open, and carries the countdown in the window
 * title — the one place a background timer can still be read. Mounted once, in `App`.
 *
 * Watched rather than scheduled, so a phase that ran out while the machine was asleep (or
 * the app closed) ends the moment it is noticed, not `n` minutes late.
 */
export function useTimerEngine(): void {
  const status = useFocusSession((s) => s.status);
  const endsAt = useFocusSession((s) => s.endsAt);
  const phase = useFocusSession((s) => s.phase);
  const tick = useFocusSession((s) => s.tick);

  useEffect(() => {
    if (status !== 'running' || endsAt === null) {
      document.title = 'Aura';
      return;
    }
    const run = () => {
      const now = Date.now();
      const title = `${clock(Math.max(0, endsAt - now))} · ${PHASE_LABEL[phase]} · Aura`;
      // Checked four times a second so a phase ends on time; the title only changes once.
      if (document.title !== title) document.title = title;
      tick(now);
    };
    run();
    const id = setInterval(run, 250);
    return () => clearInterval(id);
  }, [status, endsAt, phase, tick]);
}

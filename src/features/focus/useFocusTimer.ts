import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PHASE_LABEL,
  clock,
  nextPhase,
  phaseMs,
  phaseProgress,
  type PomodoroPhase,
} from '../../domain/pomodoro';
import { useTimerSettings } from '../../lib/timerPref';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';

export type TimerStatus = 'idle' | 'running' | 'paused';

/**
 * The focus timer.
 *
 * Two decisions carry this:
 *
 *  - **The deadline is the state, not a counter.** Running holds an `endsAt` timestamp and
 *    the display is derived from `Date.now()`. A `setInterval` that decremented a number
 *    would drift, and would lose minutes outright whenever the machine slept or the
 *    window was throttled in the background — which is exactly when a 25-minute timer is
 *    left alone.
 *  - **Focus time counts.** Finishing and skipping both credit the whole session: Skip
 *    means "I am done with this one", not "throw this one away". Leaving a focus phase any
 *    other way — resetting, or switching phase by hand — banks only the minutes that
 *    actually elapsed, because those are abandonments rather than finishes. A timer that
 *    credited nothing unless the bell rang would quietly throw away real work.
 */
export function useFocusTimer() {
  const settings = useTimerSettings((s) => s.settings);
  const logFocus = useAppStore((s) => s.logFocus);

  const [phase, setPhase] = useState<PomodoroPhase>('focus');
  /** Focus sessions finished since the app opened — drives the long-break interval. */
  const [rounds, setRounds] = useState(0);
  const [status, setStatus] = useState<TimerStatus>('idle');
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [leftMs, setLeftMs] = useState(() => phaseMs(settings, 'focus'));

  const total = phaseMs(settings, phase);
  const running = status === 'running';

  // A changed phase length only reaches a timer that is not mid-session: editing the
  // settings while paused must not silently rewrite how much of the session is left.
  useEffect(() => {
    if (status === 'idle') setLeftMs(total);
  }, [total, status]);

  useEffect(() => {
    if (status !== 'running' || endsAt === null) return;
    const tick = () => setLeftMs(Math.max(0, endsAt - Date.now()));
    tick();
    // Four times a second: fine enough that the displayed second is never stale, cheap
    // enough to be free. The ring's own CSS transition smooths the gaps.
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [status, endsAt]);

  const startWith = useCallback((ms: number) => {
    setLeftMs(ms);
    setEndsAt(Date.now() + ms);
    setStatus('running');
  }, []);

  /** Minutes spent in the current phase are only worth banking if this is a focus phase. */
  const bank = useCallback(
    (elapsedMs: number) => {
      if (phase !== 'focus' || elapsedMs <= 0) return;
      logFocus(elapsedMs / 60_000);
    },
    [phase, logFocus],
  );

  /** Finish the current phase and move to whatever follows it. */
  const advance = useCallback(
    (elapsedMs: number) => {
      bank(elapsedMs);
      const done = phase === 'focus' ? rounds + 1 : rounds;
      const next = nextPhase(phase, done, settings.interval);
      const nextTotal = phaseMs(settings, next);

      setRounds(done);
      setPhase(next);

      // Breaks may start themselves; coming back to focus is always a decision.
      if (settings.autoStartBreaks && next !== 'focus') {
        startWith(nextTotal);
      } else {
        setEndsAt(null);
        setStatus('idle');
        setLeftMs(nextTotal);
      }
      return next;
    },
    [bank, phase, rounds, settings, startWith],
  );

  // Completion. Watched rather than scheduled, so a phase that ran out while the machine
  // was asleep ends the moment the tick above notices, not `n` minutes late.
  //
  // `settled` remembers which deadline has already been handled: the effect is keyed on
  // state that React may re-run (StrictMode replays effects in development), and a
  // session must not be banked twice.
  const settled = useRef<number | null>(null);
  const latest = useRef({ advance, phase, total });
  latest.current = { advance, phase, total };

  useEffect(() => {
    if (status !== 'running' || endsAt === null || leftMs > 0) return;
    if (settled.current === endsAt) return;
    settled.current = endsAt;

    const { advance: run, phase: from, total: spent } = latest.current;
    run(spent);
    toast(
      from === 'focus' ? 'Session done.' : 'Break over.',
      from === 'focus' ? 'success' : 'neutral',
      from === 'focus' ? 'check_circle' : 'play_circle',
    );
  }, [status, endsAt, leftMs]);

  // The window title is the one place a background timer can still be read, so it carries
  // the countdown while running and nothing at all when it is not.
  useEffect(() => {
    document.title = running ? `${clock(leftMs)} · ${PHASE_LABEL[phase]} — Aura` : 'Aura';
    return () => {
      document.title = 'Aura';
    };
  }, [running, leftMs, phase]);

  const start = useCallback(
    () => startWith(leftMs > 0 ? leftMs : total),
    [leftMs, total, startWith],
  );

  const pause = useCallback(() => {
    setLeftMs(endsAt === null ? leftMs : Math.max(0, endsAt - Date.now()));
    setEndsAt(null);
    setStatus('paused');
  }, [endsAt, leftMs]);

  const reset = useCallback(() => {
    bank(total - leftMs);
    setEndsAt(null);
    setStatus('idle');
    setLeftMs(total);
  }, [bank, total, leftMs]);

  // The session counts in full, not just the part that ran — see the note at the top.
  const skip = useCallback(() => {
    advance(total);
  }, [advance, total]);

  /** Picking a phase by hand abandons the current one — its minutes still count. */
  const choose = useCallback(
    (next: PomodoroPhase) => {
      if (next === phase) return;
      bank(total - leftMs);
      setEndsAt(null);
      setStatus('idle');
      setPhase(next);
      setLeftMs(phaseMs(settings, next));
    },
    [bank, phase, total, leftMs, settings],
  );

  return {
    phase,
    status,
    running,
    rounds,
    leftMs,
    totalMs: total,
    label: clock(leftMs),
    progress: phaseProgress(total, leftMs),
    interval: settings.interval,
    start,
    pause,
    reset,
    skip,
    choose,
  };
}

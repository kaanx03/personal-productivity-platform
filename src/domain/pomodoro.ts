/**
 * The focus timer's rules, with no clock and no React in them.
 *
 * A pomodoro is three phases on a loop: focus, a short break, and — every few rounds — a
 * long one. Everything here is a pure function of the settings and the round count, so the
 * only thing the component owns is "what time is it".
 */

export type PomodoroPhase = 'focus' | 'short' | 'long';

const PHASES: readonly PomodoroPhase[] = ['focus', 'short', 'long'];

export const PHASE_LABEL: Record<PomodoroPhase, string> = {
  focus: 'Focus',
  short: 'Short break',
  long: 'Long break',
};

export type TimerSettings = {
  /** Minutes. */
  focus: number;
  short: number;
  long: number;
  /** A long break follows every this many focus sessions. */
  interval: number;
  /** Breaks start by themselves; coming back to focus is always a decision. */
  autoStartBreaks: boolean;
};

export const DEFAULT_TIMER: TimerSettings = {
  focus: 25,
  short: 5,
  long: 15,
  interval: 4,
  autoStartBreaks: true,
};

/**
 * Bounds for the settings form. A timer is the one control where a typo has no visible
 * consequence until much later, so the numbers are clamped rather than trusted.
 */
export const TIMER_LIMITS = {
  focus: { min: 1, max: 180 },
  short: { min: 1, max: 60 },
  long: { min: 1, max: 90 },
  interval: { min: 2, max: 12 },
} as const;

const clamp = (n: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, Math.round(n)));

/** Anything read back from storage or typed into the form goes through this first. */
export function clampSettings(s: TimerSettings): TimerSettings {
  return {
    focus: clamp(s.focus, TIMER_LIMITS.focus.min, TIMER_LIMITS.focus.max),
    short: clamp(s.short, TIMER_LIMITS.short.min, TIMER_LIMITS.short.max),
    long: clamp(s.long, TIMER_LIMITS.long.min, TIMER_LIMITS.long.max),
    interval: clamp(s.interval, TIMER_LIMITS.interval.min, TIMER_LIMITS.interval.max),
    autoStartBreaks: Boolean(s.autoStartBreaks),
  };
}

const phaseMinutes = (s: TimerSettings, p: PomodoroPhase): number =>
  p === 'focus' ? s.focus : p === 'short' ? s.short : s.long;

export const phaseMs = (s: TimerSettings, p: PomodoroPhase): number => phaseMinutes(s, p) * 60_000;

/**
 * What follows the phase that just ended.
 *
 * A break always hands back to focus. A focus session hands to the long break on every
 * `interval`-th round and to a short one otherwise — `rounds` is the total finished, so
 * the fourth, eighth and twelfth all earn the long one.
 */
export function nextPhase(phase: PomodoroPhase, rounds: number, interval: number): PomodoroPhase {
  if (phase !== 'focus') return 'focus';
  const every = Math.max(1, Math.round(interval));
  return rounds > 0 && rounds % every === 0 ? 'long' : 'short';
}

/**
 * `25:00`. Minutes never roll up into hours here — a ninety-minute session reads `90:00`
 * and counts down through `84:07`, because that is the number being watched.
 *
 * Rounds up, so a timer that has just started shows its full length rather than one
 * second less.
 */
export function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** How far through a phase, 0–1. Used for the ring, which fills as the phase is spent. */
export const phaseProgress = (totalMs: number, leftMs: number): number =>
  totalMs <= 0 ? 0 : Math.min(1, Math.max(0, (totalMs - leftMs) / totalMs));

/** Where this round sits in the cycle, 1-based — the dots under the timer. */
export const roundInCycle = (rounds: number, interval: number): number => {
  const every = Math.max(1, Math.round(interval));
  return (rounds % every) + 1;
};

// ── The session ─────────────────────────────────────────────────────────

export type TimerStatus = 'idle' | 'running' | 'paused';

/**
 * Where the timer is, as stored. Running holds a deadline (`endsAt`), paused holds what
 * was left; idle holds neither, since an idle timer shows its whole phase.
 *
 * A started phase keeps its own length (`lengthMs`). The settings can be changed while it
 * runs, and they were read again when it ended: a 25-minute focus with the setting moved to
 * 60 on the way was credited as 60 minutes, and moved to 10, the minutes spent were lost.
 * Null while idle, and on a session stored before it was kept: then the settings' length.
 */
export type TimerSession = {
  phase: PomodoroPhase;
  /** Focus sessions finished — drives the long-break interval. */
  rounds: number;
  status: TimerStatus;
  endsAt: number | null;
  pausedMs: number;
  lengthMs: number | null;
};

export const IDLE_SESSION: TimerSession = {
  phase: 'focus',
  rounds: 0,
  status: 'idle',
  endsAt: null,
  pausedMs: 0,
  lengthMs: null,
};

/**
 * A stored session, checked. Storage is editable and outlives versions: anything malformed
 * starts idle rather than running a timer with no deadline.
 */
export function readSession(raw: unknown): TimerSession {
  if (!raw || typeof raw !== 'object') return IDLE_SESSION;
  const s = raw as Partial<TimerSession>;
  const phase = PHASES.includes(s.phase as PomodoroPhase) ? (s.phase as PomodoroPhase) : 'focus';
  const rounds =
    typeof s.rounds === 'number' && Number.isFinite(s.rounds)
      ? Math.max(0, Math.floor(s.rounds))
      : 0;
  const lengthMs =
    typeof s.lengthMs === 'number' && Number.isFinite(s.lengthMs) && s.lengthMs > 0
      ? s.lengthMs
      : null;
  if (s.status === 'running' && typeof s.endsAt === 'number' && Number.isFinite(s.endsAt)) {
    return { phase, rounds, status: 'running', endsAt: s.endsAt, pausedMs: 0, lengthMs };
  }
  if (s.status === 'paused' && typeof s.pausedMs === 'number' && s.pausedMs > 0) {
    return { phase, rounds, status: 'paused', endsAt: null, pausedMs: s.pausedMs, lengthMs };
  }
  return { ...IDLE_SESSION, phase, rounds };
}

/**
 * How long the session's phase is: its own once started, whatever the settings say now;
 * the settings' while idle (or for a session kept before phases kept their length).
 */
export const sessionLength = (s: TimerSession, settings: TimerSettings): number =>
  s.status !== 'idle' && s.lengthMs !== null ? s.lengthMs : phaseMs(settings, s.phase);

/** What is left of the phase at `now`: the deadline's distance, the paused rest, or all of it. */
export function sessionLeft(s: TimerSession, totalMs: number, now: number): number {
  if (s.status === 'running' && s.endsAt !== null) return Math.max(0, s.endsAt - now);
  if (s.status === 'paused') return Math.min(totalMs, s.pausedMs);
  return totalMs;
}

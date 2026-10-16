import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TIMER,
  IDLE_SESSION,
  TIMER_LIMITS,
  clampSettings,
  clock,
  nextPhase,
  phaseMs,
  phaseProgress,
  readSession,
  roundInCycle,
  sessionLeft,
  sessionLength,
} from './pomodoro';

describe('clock', () => {
  it('pads both halves', () => {
    expect(clock(25 * 60_000)).toBe('25:00');
    expect(clock(61_000)).toBe('01:01');
    expect(clock(9_000)).toBe('00:09');
  });

  it('keeps counting in minutes past an hour', () => {
    expect(clock(90 * 60_000)).toBe('90:00');
    expect(clock(84 * 60_000 + 7_000)).toBe('84:07');
  });

  it('rounds up, so a timer shows its full length the moment it starts', () => {
    expect(clock(24 * 60_000 + 59_500)).toBe('25:00');
  });

  it('never goes below zero', () => {
    expect(clock(0)).toBe('00:00');
    expect(clock(-5_000)).toBe('00:00');
  });
});

describe('nextPhase', () => {
  it('always hands a break back to focus', () => {
    expect(nextPhase('short', 3, 4)).toBe('focus');
    expect(nextPhase('long', 4, 4)).toBe('focus');
  });

  it('gives the long break on every interval-th round', () => {
    const cycle = [1, 2, 3, 4, 5, 6, 7, 8].map((r) => nextPhase('focus', r, 4));
    expect(cycle).toEqual(['short', 'short', 'short', 'long', 'short', 'short', 'short', 'long']);
  });

  it('survives a nonsense interval rather than dividing by zero', () => {
    expect(nextPhase('focus', 1, 0)).toBe('long');
  });
});

describe('roundInCycle', () => {
  it('counts 1-based and wraps at the interval', () => {
    expect([0, 1, 2, 3, 4].map((r) => roundInCycle(r, 4))).toEqual([1, 2, 3, 4, 1]);
  });
});

describe('phaseProgress', () => {
  it('fills as the phase is spent', () => {
    expect(phaseProgress(1000, 1000)).toBe(0);
    expect(phaseProgress(1000, 500)).toBe(0.5);
    expect(phaseProgress(1000, 0)).toBe(1);
  });

  it('stays inside 0–1 whatever it is handed', () => {
    expect(phaseProgress(1000, 2000)).toBe(0);
    expect(phaseProgress(1000, -50)).toBe(1);
    expect(phaseProgress(0, 0)).toBe(0);
  });
});

describe('phaseMs', () => {
  it('reads the right field per phase', () => {
    expect(phaseMs(DEFAULT_TIMER, 'focus')).toBe(25 * 60_000);
    expect(phaseMs(DEFAULT_TIMER, 'short')).toBe(5 * 60_000);
    expect(phaseMs(DEFAULT_TIMER, 'long')).toBe(15 * 60_000);
  });
});

describe('clampSettings', () => {
  it('leaves sane settings alone', () => {
    expect(clampSettings(DEFAULT_TIMER)).toEqual(DEFAULT_TIMER);
  });

  it('pulls every field back inside its bounds', () => {
    const wild = clampSettings({
      focus: 9999,
      short: 0,
      long: -4,
      interval: 1,
      autoStartBreaks: true,
    });
    expect(wild.focus).toBe(TIMER_LIMITS.focus.max);
    expect(wild.short).toBe(TIMER_LIMITS.short.min);
    expect(wild.long).toBe(TIMER_LIMITS.long.min);
    expect(wild.interval).toBe(TIMER_LIMITS.interval.min);
  });

  it('never produces a phase of zero length', () => {
    const zeroed = clampSettings({
      focus: 0,
      short: 0,
      long: 0,
      interval: 0,
      autoStartBreaks: false,
    });
    for (const p of ['focus', 'short', 'long'] as const) {
      expect(phaseMs(zeroed, p)).toBeGreaterThan(0);
    }
  });

  it('rounds fractional minutes to whole ones', () => {
    expect(clampSettings({ ...DEFAULT_TIMER, focus: 25.6 }).focus).toBe(26);
  });
});

describe('readSession', () => {
  it('keeps a running session with its deadline', () => {
    expect(readSession({ phase: 'short', rounds: 2, status: 'running', endsAt: 1000 })).toEqual({
      phase: 'short',
      rounds: 2,
      status: 'running',
      endsAt: 1000,
      pausedMs: 0,
      lengthMs: null,
    });
  });

  it('keeps a started phase its own length, and an idle one none', () => {
    const run = { phase: 'focus', status: 'running', endsAt: 1000, lengthMs: 25 * 60_000 };
    expect(readSession(run).lengthMs).toBe(25 * 60_000);
    const paused = { phase: 'focus', status: 'paused', pausedMs: 5_000, lengthMs: 600_000 };
    expect(readSession(paused).lengthMs).toBe(600_000);
    expect(readSession({ phase: 'focus', status: 'idle', lengthMs: 600_000 }).lengthMs).toBeNull();
    expect(readSession({ ...run, lengthMs: -1 }).lengthMs).toBeNull();
    expect(readSession({ ...run, lengthMs: 'long' }).lengthMs).toBeNull();
  });

  it('keeps a paused session with what was left', () => {
    const s = readSession({ phase: 'focus', rounds: 1, status: 'paused', pausedMs: 60_000 });
    expect(s.status).toBe('paused');
    expect(s.pausedMs).toBe(60_000);
  });

  it('starts idle when the shape is wrong', () => {
    expect(readSession(null)).toEqual(IDLE_SESSION);
    expect(readSession({ status: 'running' }).status).toBe('idle');
    expect(readSession({ phase: 'nap', rounds: -3 })).toEqual(IDLE_SESSION);
  });
});

describe('sessionLeft', () => {
  const total = 25 * 60_000;
  it('counts down to the deadline and stops at zero', () => {
    const s = { ...IDLE_SESSION, status: 'running' as const, endsAt: 10_000 };
    expect(sessionLeft(s, total, 4_000)).toBe(6_000);
    expect(sessionLeft(s, total, 20_000)).toBe(0);
  });
  it('holds while paused and is the whole phase when idle', () => {
    expect(sessionLeft({ ...IDLE_SESSION, status: 'paused', pausedMs: 5_000 }, total, 0)).toBe(
      5_000,
    );
    expect(sessionLeft(IDLE_SESSION, total, 0)).toBe(total);
  });
});

describe('sessionLength', () => {
  const longer = { ...DEFAULT_TIMER, focus: 60 };
  it("is a started phase's own length, whatever the settings now say", () => {
    const s = { ...IDLE_SESSION, status: 'running' as const, endsAt: 10, lengthMs: 25 * 60_000 };
    expect(sessionLength(s, longer)).toBe(25 * 60_000);
    expect(sessionLength({ ...s, status: 'paused', pausedMs: 1 }, longer)).toBe(25 * 60_000);
  });
  it("is the settings' length while idle, or for a session kept without one", () => {
    expect(sessionLength(IDLE_SESSION, longer)).toBe(60 * 60_000);
    const old = { ...IDLE_SESSION, status: 'running' as const, endsAt: 10 };
    expect(sessionLength(old, longer)).toBe(60 * 60_000);
  });
});

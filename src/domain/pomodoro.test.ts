import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TIMER,
  TIMER_LIMITS,
  clampSettings,
  clock,
  nextPhase,
  phaseMs,
  phaseProgress,
  roundInCycle,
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

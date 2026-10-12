import { describe, expect, it } from 'vitest';
import { pkey } from './dates';
import { cleanCost, isQuitKind, quitStats, slip } from './quit';
import type { Quit, QuitReset } from './types';

const smoking: Quit = {
  id: 'q1',
  name: 'Smoking',
  since: '2026-09-01',
  dailyCost: 20,
  created: '2026-07-01',
  kind: 'smoking',
};
const today = pkey('2026-09-29');

describe('quit kinds', () => {
  it('only kinds pass', () => {
    expect(isQuitKind('porn')).toBe(true);
    expect(isQuitKind('chocolate')).toBe(false);
    expect(isQuitKind(null)).toBe(false);
  });
});

describe('quitStats', () => {
  it('counts the days of the current run', () => {
    const s = quitStats(smoking, [], today);
    expect(s).toMatchObject({ days: 28, best: 28, tries: 1, runs: [] });
  });

  it('starts at nought on the first day', () => {
    expect(quitStats({ ...smoking, since: '2026-09-29' }, [], today).days).toBe(0);
  });

  it('keeps the longest run and the tries across slips', () => {
    const resets: QuitReset[] = [
      { id: 'r1', quitId: 'q1', started: '2026-07-01', ended: '2026-08-10' }, // 40
      { id: 'r2', quitId: 'q1', started: '2026-08-10', ended: '2026-09-01' }, // 22
      { id: 'r3', quitId: 'other', started: '2026-01-01', ended: '2026-06-01' },
    ];
    const s = quitStats(smoking, resets, today);
    expect(s.best).toBe(40);
    expect(s.tries).toBe(3);
    expect(s.runs.map((r) => r.days)).toEqual([22, 40]);
  });

  it('counts the saving over every run, and only with a cost', () => {
    const resets: QuitReset[] = [
      { id: 'r1', quitId: 'q1', started: '2026-08-22', ended: '2026-09-01' }, // 10
    ];
    expect(quitStats(smoking, resets, today).saved).toBe(20 * 38);
    expect(quitStats({ ...smoking, dailyCost: null }, resets, today).saved).toBeNull();
  });
});

describe('slip', () => {
  it('ends the run today and starts again', () => {
    const { quit, reset } = slip(smoking, today, () => 'r9');
    expect(quit.since).toBe('2026-09-29');
    expect(reset).toEqual({ id: 'r9', quitId: 'q1', started: '2026-09-01', ended: '2026-09-29' });
  });

  it('counts a slip on the first day as a try of nought days', () => {
    const first = { ...smoking, since: '2026-09-29' };
    const { quit, reset } = slip(first, today, () => 'r9');
    expect(quit.since).toBe('2026-09-29');
    expect(reset).toEqual({ id: 'r9', quitId: 'q1', started: '2026-09-29', ended: '2026-09-29' });
    expect(quitStats(quit, [reset], today)).toMatchObject({ days: 0, best: 0, tries: 2 });
  });
});

describe('cleanCost', () => {
  it('keeps a positive cost to the cent', () => {
    expect(cleanCost(12.345)).toBe(12.35);
    expect(cleanCost(0)).toBeNull();
    expect(cleanCost(-3)).toBeNull();
    expect(cleanCost(Number.NaN)).toBeNull();
    expect(cleanCost(null)).toBeNull();
  });
});

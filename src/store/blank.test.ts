import { describe, expect, it } from 'vitest';
import { isBlankRecord } from '../domain/record';
import { emptyState, seed } from './seed';

describe('isBlankRecord', () => {
  it('a fresh install is blank', () => {
    expect(isBlankRecord(emptyState())).toBe(true);
  });

  it('a name, the setup or a single habit is not', () => {
    const s = emptyState();
    expect(isBlankRecord({ ...s, profile: { ...s.profile, firstName: 'Kaan' } })).toBe(false);
    expect(isBlankRecord({ ...s, profile: { ...s.profile, setupDone: true } })).toBe(false);
    expect(isBlankRecord({ ...s, habits: seed().habits.slice(0, 1) })).toBe(false);
  });

  // A record from before the setup existed has no setup and maybe no name, but its logs.
  it('anything entered on a page is not', () => {
    const s = emptyState();
    expect(isBlankRecord({ ...s, meditation: { '2026-10-05': 10 } })).toBe(false);
    expect(isBlankRecord({ ...s, steps: { '2026-10-05': 4000 } })).toBe(false);
    expect(isBlankRecord({ ...s, weights: { '2026-10-05': 75 } })).toBe(false);
  });

  it('the sample is not', () => {
    expect(isBlankRecord(seed())).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { mergeLegacyPrefs, type LegacyPrefs } from './legacyPrefs';
import { emptyState } from './seed';

const legacy: LegacyPrefs = { name: 'Kaan', eat: 2400, burn: 450 };

describe('mergeLegacyPrefs', () => {
  it('brings the old name and goals into a record that has none', () => {
    const s = mergeLegacyPrefs(emptyState(), () => false, legacy);
    expect(s.profile.firstName).toBe('Kaan');
    expect(s.goals).toEqual({ eat: 2400, burn: 450 });
  });

  it('never overwrites what the record already holds', () => {
    const own = {
      ...emptyState(),
      goals: { eat: 1800, burn: 300 },
    };
    const s = mergeLegacyPrefs(own, () => true, legacy);
    expect(s).toBe(own);
  });

  it('returns the same state when there is nothing new to bring', () => {
    const base = emptyState();
    const none: LegacyPrefs = { name: '', eat: base.goals.eat, burn: base.goals.burn };
    expect(mergeLegacyPrefs(base, () => false, none)).toBe(base);
  });
});

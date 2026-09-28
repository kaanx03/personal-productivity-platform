import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, NAME_MAX, clampProfile } from './profilePref';

describe('clampProfile', () => {
  it('starts with no name and the welcome not yet seen', () => {
    expect(clampProfile(undefined)).toEqual(DEFAULT_PROFILE);
    expect(clampProfile(null)).toEqual({ name: '', welcomed: false });
  });

  it('folds whitespace and caps the length', () => {
    expect(clampProfile({ name: '  Mustafa   Kaan ' }).name).toBe('Mustafa Kaan');
    expect(clampProfile({ name: 'x'.repeat(80) }).name).toHaveLength(NAME_MAX);
  });

  it('ignores the wrong shapes', () => {
    expect(
      clampProfile({ name: 42 as unknown as string, welcomed: 'yes' as unknown as boolean }),
    ).toEqual(DEFAULT_PROFILE);
  });
});

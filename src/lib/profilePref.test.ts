import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, NAME_MAX, clampProfile } from './profilePref';

describe('clampProfile', () => {
  it('starts with no name', () => {
    expect(clampProfile(undefined)).toEqual(DEFAULT_PROFILE);
    expect(clampProfile(null)).toEqual({ name: '' });
  });

  it('folds whitespace and caps the length', () => {
    expect(clampProfile({ name: '  Mustafa   Kaan ' }).name).toBe('Mustafa Kaan');
    expect(clampProfile({ name: 'x'.repeat(80) }).name).toHaveLength(NAME_MAX);
  });

  it('ignores the wrong shapes', () => {
    expect(clampProfile({ name: 42 as unknown as string })).toEqual(DEFAULT_PROFILE);
  });
});

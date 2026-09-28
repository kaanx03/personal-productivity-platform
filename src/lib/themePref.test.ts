import { describe, expect, it } from 'vitest';
import { isDarkMode, readMode } from './themePref';

describe('readMode', () => {
  it('keeps the three modes and falls back to following the system', () => {
    expect(readMode('light')).toBe('light');
    expect(readMode('dark')).toBe('dark');
    expect(readMode('system')).toBe('system');
    expect(readMode('night')).toBe('system');
    expect(readMode(null)).toBe('system');
  });
});

describe('isDarkMode', () => {
  it('is dark when chosen, or when following a dark system', () => {
    expect(isDarkMode('dark', false)).toBe(true);
    expect(isDarkMode('light', true)).toBe(false);
    expect(isDarkMode('system', true)).toBe(true);
    expect(isDarkMode('system', false)).toBe(false);
  });
});

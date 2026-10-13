import { describe, expect, it } from 'vitest';
import { DEFAULT_TIMER } from './pomodoro';
import { DEFAULT_PREFS, normalizePrefs, readMode, withDevicePrefs } from './prefs';

describe('prefs', () => {
  it('reads nothing as the defaults', () => {
    expect(normalizePrefs(undefined)).toEqual(DEFAULT_PREFS);
    expect(normalizePrefs('junk')).toEqual(DEFAULT_PREFS);
  });

  it('keeps each good value and drops each bad one on its own', () => {
    const p = normalizePrefs({
      haptics: false,
      theme: 'purple',
      timer: { focus: 0, short: 'x', long: 20, interval: 99 },
      studyPicture: '../../etc',
    });
    expect(p.haptics).toBe(false);
    expect(p.theme).toBe('system');
    expect(p.timer).toEqual({ ...DEFAULT_TIMER, focus: 1, long: 20, interval: 12 });
    expect(p.studyPicture).toBeNull();
    expect(normalizePrefs({ studyPicture: 'own-ab12' }).studyPicture).toBe('own-ab12');
  });

  it('reads a theme mode', () => {
    expect(readMode('dark')).toBe('dark');
    expect(readMode(null)).toBe('system');
  });

  it('fills what the record lacks from the device, and never overrides the record', () => {
    expect(p.theme).toBe('light');
    expect(p.haptics).toBe(false);
  });
});

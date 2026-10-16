import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dkey, today } from '../../domain/dates';
import { DEFAULT_TIMER, IDLE_SESSION } from '../../domain/pomodoro';
import { emptyState } from '../../store/seed';
import { useAppStore } from '../../store/useAppStore';
import { useFocusSession } from './timerStore';

const MIN = 60_000;
const setFocus = (focus: number) =>
  useAppStore.getState().setPrefs({ timer: { ...DEFAULT_TIMER, focus } });
const focusToday = () => useAppStore.getState().data.focus[dkey(today())] ?? 0;
const session = () => useFocusSession.getState();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 9, 16, 9, 0));
  useAppStore.setState({ data: emptyState() });
  useFocusSession.setState({ ...IDLE_SESSION });
  setFocus(25);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a focus phase keeps its own length when the settings change', () => {
  it('credits the 25 minutes that ran, not the 60 the setting moved to', () => {
    session().start();
    setFocus(60);
    vi.advanceTimersByTime(25 * MIN);
    session().tick(Date.now());
    expect(focusToday()).toBe(25);
  });

  it('banks the minutes spent on a reset after the setting moved to 10', () => {
    session().start();
    setFocus(10);
    vi.advanceTimersByTime(15 * MIN);
    session().reset();
    expect(focusToday()).toBe(15);
  });

  it('keeps its length through a pause, and a skip credits that length', () => {
    session().start();
    vi.advanceTimersByTime(5 * MIN);
    session().pause();
    setFocus(45);
    session().start();
    expect(session().endsAt).toBe(Date.now() + 20 * MIN);
    session().skip();
    expect(focusToday()).toBe(25);
  });

  it('the next phase started takes the setting as it is then', () => {
    setFocus(50);
    session().start();
    expect(session().lengthMs).toBe(50 * MIN);
    expect(session().endsAt).toBe(Date.now() + 50 * MIN);
  });
});

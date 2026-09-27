import { beforeEach, describe, expect, it } from 'vitest';
import { dkey, today } from '../domain/dates';
import { EXERCISE_LIBRARY } from '../domain/gym';
import { emptyState } from './seed';
import { normalizeState, useAppStore } from './useAppStore';

const k = () => dkey(today());

beforeEach(() => {
  useAppStore.setState({ data: emptyState() });
});

describe('normalizeState', () => {
  it('starts clean from nothing, with the exercise library and since = today', () => {
    const s = normalizeState(undefined);
    expect(s.habits).toEqual([]);
    expect(s.exercises).toHaveLength(EXERCISE_LIBRARY.length);
    expect(s.since).toBe(k());
  });

  it('fills in every field an older save does not have, and keeps what it does', () => {
    const s = normalizeState({
      v: 3,
      habits: [],
      logs: { '2025-01-01': { a: 1 } },
      since: '2025-01-01',
    });
    expect(s.logs).toEqual({ '2025-01-01': { a: 1 } });
    expect(s.days).toEqual({});
    expect(s.lifts).toEqual({});
    expect(s.activeTopic).toBeNull();
    expect(s.since).toBe('2025-01-01');
  });

  it('throws away fields of the wrong shape rather than crashing on them', () => {
    const s = normalizeState({ habits: 'nope', days: [], since: 'yesterday', activeTopic: 5 });
    expect(s.habits).toEqual([]);
    expect(s.days).toEqual({});
    expect(s.since).toBe(k());
    expect(s.activeTopic).toBeNull();
  });
});

describe('focus and topics', () => {
  it('credits focus minutes to the day and to the active topic', () => {
    const st = useAppStore.getState();
    st.addTopic('Java', 'Generics');
    const id = useAppStore.getState().data.topics[0].id;
    st.setActiveTopic(id);
    st.logFocus(25);
    const d = useAppStore.getState().data;
    expect(d.focus[k()]).toBe(25);
    expect(d.topics[0].minutes).toBe(25);
  });

  it('stops crediting a topic once it is done', () => {
    const st = useAppStore.getState();
    st.addTopic('Java', 'Streams');
    const id = useAppStore.getState().data.topics[0].id;
    st.setActiveTopic(id);
    st.setTopicStatus(id, 'done');
    expect(useAppStore.getState().data.activeTopic).toBeNull();
    expect(useAppStore.getState().data.topics[0].doneOn).toBe(k());
  });
});

  it('counts up, and never below zero', () => {
    const st = useAppStore.getState();
  });
});

describe('lifts', () => {
  it('normalizes a line before storing it', () => {
    useAppStore.getState().addLift('bench-press', 3.4, 8, 81.1);
    expect(useAppStore.getState().data.lifts[k()][0]).toMatchObject({ sets: 3, reps: 8, kg: 81 });
  });

  it('finds an existing exercise by name instead of adding a duplicate', () => {
    const id = useAppStore.getState().addExercise('bench PRESS', 'chest');
    expect(id).toBe('bench-press');
    expect(useAppStore.getState().data.exercises).toHaveLength(EXERCISE_LIBRARY.length);
  });
});

describe('closeDay', () => {
  it('stores a rating and the trimmed text, and refuses a rating out of range', () => {
    const st = useAppStore.getState();
    st.closeDay('2025-09-24', 4, '  a good day  ');
    expect(useAppStore.getState().data.days['2025-09-24']).toMatchObject({
      rating: 4,
      text: 'a good day',
    });
    st.closeDay('2025-09-25', 7 as never, 'x');
    expect(useAppStore.getState().data.days['2025-09-25']).toBeUndefined();
  });
});

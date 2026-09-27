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
    expect(s.workouts).toEqual([]);
    expect(s.workoutDraft).toBeNull();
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

  it('turns an older save’s logged sets into saved workouts', () => {
    const s = normalizeState({
      programs: [{ id: 'p', name: 'Push', exerciseIds: ['bench-press'] }],
      lifts: {
        '2025-09-01': [{ id: 'a', exerciseId: 'bench-press', sets: 3, reps: 8, kg: 80 }],
      },
    });
    expect(s.workouts).toHaveLength(1);
    expect(s.workouts[0]).toMatchObject({ date: '2025-09-01', name: 'Push' });
    expect(s.workouts[0].exercises[0].sets).toHaveLength(3);
  });

  it('gives an older exercise list what the library has added since', () => {
    const s = normalizeState({ exercises: [{ id: 'mine', name: 'Sled push', muscle: 'legs' }] });
    expect(s.exercises).toHaveLength(EXERCISE_LIBRARY.length + 1);
  });

  it('drops workouts and a draft of the wrong shape', () => {
    const s = normalizeState({
      workouts: [{ id: 'w', date: '2025-09-01', name: 'A', exercises: 'no' }, 5],
      workoutDraft: { name: 'x' },
    });
    expect(s.workouts).toEqual([]);
    expect(s.workoutDraft).toBeNull();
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

describe('workouts', () => {
  const data = () => useAppStore.getState().data;

  it('enters a workout as a draft and records it only when saved', () => {
    const st = useAppStore.getState();
    st.startWorkout('Upper', ['bench-press', 'barbell-row']);
    st.addDraftSet('bench-press', 81.1, 8);
    expect(data().workouts).toEqual([]);
    expect(data().workoutDraft?.exercises[0].sets[0]).toMatchObject({ kg: 81, reps: 8 });

    const saved = st.saveDraft();
    expect(saved).toMatchObject({ date: k(), name: 'Upper' });
    expect(data().workouts).toHaveLength(1);
    expect(data().workoutDraft).toBeNull();
    // The list is kept as a plan, skipped exercise included.
    expect(data().programs).toEqual([
      expect.objectContaining({ name: 'Upper', exerciseIds: ['bench-press', 'barbell-row'] }),
    ]);
  });

  it('edits a saved workout and discards an edit without touching it', () => {
    const st = useAppStore.getState();
    st.startWorkout('Legs', ['squat']);
    st.addDraftSet('squat', 100, 5);
    const id = st.saveDraft()!.id;

    st.editWorkout(id);
    const setId = data().workoutDraft!.exercises[0].sets[0].id;
    st.updateDraftSet('squat', setId, { kg: 105 });
    st.discardDraft();
    expect(data().workouts[0].exercises[0].sets[0].kg).toBe(100);

    st.editWorkout(id);
    st.updateDraftSet('squat', data().workoutDraft!.exercises[0].sets[0].id, { kg: 105 });
    st.saveDraft();
    expect(data().workouts).toHaveLength(1);
    expect(data().workouts[0].exercises[0].sets[0].kg).toBe(105);

    st.removeWorkout(id);
    expect(data().workouts).toEqual([]);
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

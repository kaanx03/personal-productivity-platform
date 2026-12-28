import { beforeEach, describe, expect, it } from 'vitest';
import { dkey, today } from '../domain/dates';
import { EXERCISE_LIBRARY } from '../domain/gym';
import type { Habit } from '../domain/types';
import { emptyState } from './seed';
import { normalizeState } from './normalize';
import { useAppStore } from './useAppStore';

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
    expect(s.meditation).toEqual({});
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

  it('gives a habit whose photograph is gone the plain one, and leaves the rest alone', () => {
    const habit = { id: 'a', name: 'A', category: 'reading' };
    const s = normalizeState({ habits: [habit, { id: 'b', name: 'B', category: 'gone' }] });
    expect(s.habits[0]).toBe(habit);
    expect(s.habits[1]).toMatchObject({ id: 'b', name: 'B', category: 'default' });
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
  it('credits focus minutes to the day and to the topic being studied', () => {
    const st = useAppStore.getState();
    st.addTopic('Java', 'Generics');
    const id = useAppStore.getState().data.topics[0].id;
    st.setTopicStatus(id, 'doing');
    st.logFocus(25);
    const d = useAppStore.getState().data;
    expect(d.activeTopic).toBe(id);
    expect(d.focus[k()]).toBe(25);
    expect(d.topics[0].minutes).toBe(25);
  });

  it('credits no topic while none is studied', () => {
    const st = useAppStore.getState();
    st.addTopic('Java', 'Generics');
    st.logFocus(25);
    const d = useAppStore.getState().data;
    expect(d.activeTopic).toBeNull();
    expect(d.focus[k()]).toBe(25);
    expect(d.topics[0].minutes).toBe(0);
  });

  it('studies one topic at a time: the one before goes back to To study, keeping its time', () => {
    const st = useAppStore.getState();
    st.addTopic('Java', 'Generics');
    st.addTopic('Java', 'Streams');
    const [a, b] = useAppStore.getState().data.topics.map((t) => t.id);
    st.setTopicStatus(a, 'doing');
    st.logFocus(25);
    st.setTopicStatus(b, 'doing');
    st.logFocus(10);
    const d = useAppStore.getState().data;
    expect(d.activeTopic).toBe(b);
    expect(d.topics.map((t) => [t.status, t.minutes])).toEqual([
      ['todo', 25],
      ['doing', 10],
    ]);
  });

  it('stops crediting a topic once it is done, or back to To study', () => {
    const st = useAppStore.getState();
    st.addTopic('Java', 'Streams');
    const id = useAppStore.getState().data.topics[0].id;
    st.setTopicStatus(id, 'doing');
    st.setTopicStatus(id, 'done');
    expect(useAppStore.getState().data.activeTopic).toBeNull();
    expect(useAppStore.getState().data.topics[0].doneOn).toBe(k());
    st.setTopicStatus(id, 'doing');
    st.setTopicStatus(id, 'todo');
    expect(useAppStore.getState().data.activeTopic).toBeNull();
  });

  it('corrects a day credited by mistake, down to nothing, and leaves the topics alone', () => {
    const st = useAppStore.getState();
    st.addTopic('Java', 'Generics');
    st.setTopicStatus(useAppStore.getState().data.topics[0].id, 'doing');
    st.logFocus(25);
    st.setFocusOn(k(), 0);
    expect(useAppStore.getState().data.focus[k()]).toBe(0);
    st.setFocusOn('2026-09-21', 40);
    expect(useAppStore.getState().data.focus['2026-09-21']).toBe(40);
    st.setFocusOn(k(), -10);
    expect(useAppStore.getState().data.focus[k()]).toBe(0);
    expect(useAppStore.getState().data.topics[0].minutes).toBe(25);
  });
});

describe('meditation', () => {
  const sit = {
    id: 'm',
    name: 'Meditate',
    type: 'count' as const,
    target: 10,
    unit: 'time',
    step: 5,
    days: [0, 1, 2, 3, 4, 5, 6] as Habit['days'],
    created: '2026-01-01',
    category: 'meditate' as const,
  };
  const tick = { ...sit, id: 't', type: 'check' as const, target: 1, unit: '' };
  const data = () => useAppStore.getState().data;

  it('adds what was sat to the day, and to the day it began', () => {
    const st = useAppStore.getState();
    st.logMeditation(10);
    st.logMeditation(5);
    expect(data().meditation[k()]).toBe(15);
    st.logMeditation(20, '2026-01-05');
    expect(data().meditation['2026-01-05']).toBe(20);
    st.logMeditation(0);
    st.logMeditation(Number.NaN);
    expect(data().meditation[k()]).toBe(15);
  });

  it('sets a day outright, and zero clears it', () => {
    const st = useAppStore.getState();
    st.setMeditation(12.4);
    expect(data().meditation[k()]).toBe(12);
    st.setMeditation(0);
    expect(k() in data().meditation).toBe(false);
  });

  it("counts on from a timed habit's own entry, and leaves a tick made by hand", () => {
    useAppStore.setState({
      data: { ...emptyState(), habits: [sit, tick], logs: { [k()]: { m: 10, t: 1 } } },
    });
    useAppStore.getState().logMeditation(5);
    expect(data().meditation[k()]).toBe(15);
    expect(data().logs[k()]).toEqual({ m: 0, t: 1 });
  });

  it('keeps the vibration choice with the record', () => {
    useAppStore.getState().setPrefs({ haptics: false });
    expect(useAppStore.getState().data.prefs.haptics).toBe(false);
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

describe('values that are not numbers', () => {
  it('change nothing: no NaN or Infinity reaches the record', () => {
    const st = useAppStore.getState();
    st.setValue('h', '2026-10-01', 3);
    st.setValue('h', '2026-10-01', Number.NaN);
    st.setValue('h', '2026-10-01', Infinity);
    expect(useAppStore.getState().data.logs['2026-10-01']).toEqual({ h: 3 });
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

describe('the cycle', () => {
  it('sets a day, toggles a symptom, and forgets a day left empty', () => {
    const st = useAppStore.getState();
    st.setCycleDay('2026-09-10', { flow: 3 });
    st.setCycleDay('2026-09-10', { symptom: 'cramps' });
    expect(useAppStore.getState().data.cycle['2026-09-10']).toEqual({
      flow: 3,
      symptoms: ['cramps'],
    });
    st.setCycleDay('2026-09-10', { flow: 0 });
    st.setCycleDay('2026-09-10', { symptom: 'cramps' });
    expect(useAppStore.getState().data.cycle['2026-09-10']).toBeUndefined();
  });
});

describe('quits', () => {
  it('adds, edits, slips and removes, keeping each run', () => {
    const st = useAppStore.getState();
    const before = useAppStore.getState().data.quits.length;
    st.addQuit({ name: '  Smoking ', since: '2026-01-01', dailyCost: 12.345 });
    st.addQuit({ name: '   ', since: '2026-01-01', dailyCost: null });
    let quits = useAppStore.getState().data.quits;
    expect(quits).toHaveLength(before + 1);
    const q = quits[quits.length - 1];
    expect(q).toMatchObject({ name: 'Smoking', since: '2026-01-01', dailyCost: 12.35 });

    // A day after today is not a day it stopped.
    st.updateQuit(q.id, { name: 'Cigarettes', since: '2999-01-01', dailyCost: null });
    quits = useAppStore.getState().data.quits;
    expect(quits.find((x) => x.id === q.id)).toMatchObject({ name: 'Cigarettes', dailyCost: null });
    expect(quits.find((x) => x.id === q.id)!.since <= dkey(today())).toBe(true);

    st.updateQuit(q.id, { name: 'Cigarettes', since: '2026-01-01', dailyCost: null });
    const run = st.slipQuit(q.id);
    expect(run).toMatchObject({ quitId: q.id, started: '2026-01-01', ended: dkey(today()) });
    expect(useAppStore.getState().data.quits.find((x) => x.id === q.id)!.since).toBe(dkey(today()));
    // A slip on the first day is still a try.
    expect(st.slipQuit(q.id)).toMatchObject({ started: dkey(today()), ended: dkey(today()) });
    expect(st.slipQuit('no such quit')).toBeNull();

    st.removeQuit(q.id);
    const d = useAppStore.getState().data;
    expect(d.quits.find((x) => x.id === q.id)).toBeUndefined();
    expect(d.quitResets.filter((r) => r.quitId === q.id)).toEqual([]);
  });
});

describe('the person, sections and goals', () => {
  it('sets each through the same checks the record is read with', () => {
    const st = useAppStore.getState();
    st.setProfile({ firstName: '  Ayşe ', heightCm: 20, sex: 'female' });
    st.setSections({ meditation: false, cycle: true });
    st.setGoals({ eat: 100 });
    const d = useAppStore.getState().data;
    expect(d.profile.firstName).toBe('Ayşe');
    expect(d.profile.heightCm).toBeNull();
    expect(d.profile.sex).toBe('female');
    expect(d.sections).toMatchObject({ meditation: false, study: true, cycle: true, quit: false });
    expect(d.goals.eat).toBe(800);
  });

  it('never keeps the cycle on for a man', () => {
    const st = useAppStore.getState();
    st.setProfile({ sex: 'female' });
    st.setSections({ cycle: true });
    expect(useAppStore.getState().data.sections.cycle).toBe(true);
    st.setProfile({ sex: 'male' });
    expect(useAppStore.getState().data.sections.cycle).toBe(false);
    st.setSections({ cycle: true });
    expect(useAppStore.getState().data.sections.cycle).toBe(false);
  });

  it('starting over clears the person too, so the setup is asked again', () => {
    const st = useAppStore.getState();
    st.setProfile({ firstName: 'Kaan', setupDone: true });
    st.setSections({ gym: false });
    st.wipe();
    const d = useAppStore.getState().data;
    expect(d.profile.firstName).toBe('');
    expect(d.profile.setupDone).toBe(false);
    expect(d.sections.gym).toBe(true);
  });
});

describe('steps', () => {
  it('sets the day, whole and within the limits; zero clears it', () => {
    const st = useAppStore.getState();
    st.setSteps(8432.4);
    expect(useAppStore.getState().data.steps[k()]).toBe(8432);
    st.setSteps(-50);
    expect(useAppStore.getState().data.steps[k()]).toBeUndefined();
    st.setSteps(9_999_999, '2026-09-30');
    expect(useAppStore.getState().data.steps['2026-09-30']).toBe(100_000);
  });

  it("clears every walk's own entry for the day, from its card or from Gym alike", () => {
    const walk = {
      id: 'w',
      name: 'Walk',
      type: 'count' as const,
      target: 10000,
      unit: 'steps',
      step: 500,
      days: [0, 1, 2, 3, 4, 5, 6] as Habit['days'],
      created: k(),
      category: 'steps' as const,
    };
    const read = { ...walk, id: 'r', name: 'Read', unit: 'pages', category: 'reading' as const };
    useAppStore.setState({
      data: { ...emptyState(), habits: [walk, read], logs: { [k()]: { w: 12000, r: 20 } } },
    });
    useAppStore.getState().setSteps(6000);
    const d = useAppStore.getState().data;
    expect(d.steps[k()]).toBe(6000);
    expect(d.logs[k()].w).toBe(0);
    // A habit that is not a walk keeps its entry.
    expect(d.logs[k()].r).toBe(20);
  });
});

describe('calorie entries', () => {
  it('are whole and never past what one entry can be', () => {
    const st = useAppStore.getState();
    st.addMeal({ label: '', kcal: 450.6, slot: 'lunch' });
    st.addMeal({ label: 'Everything', kcal: 99_999, slot: 'dinner' });
    const d = useAppStore.getState().data;
    expect(d.meals[k()][0]).toMatchObject({ kcal: 451, slot: 'lunch' });
    expect(d.meals[k()][1].kcal).toBe(5000);
  });

  it('keep a weighed food: grams to a tenth, its measure and source, never a bad slot', () => {
    useAppStore.getState().addMeal({
      label: ' Egg, whole, boiled ',
      kcal: 143,
      protein: 12.44,
      fat: 10,
      carbs: -1,
      grams: 100,
      portion: '2 × 1 egg',
      food: 'usda:2707154',
      slot: 'brunch' as never,
    });
    const { id, ...kept } = useAppStore.getState().data.meals[k()][0];
    expect(typeof id).toBe('string');
    expect(kept).toEqual({
      label: 'Egg, whole, boiled',
      kcal: 143,
      protein: 12.4,
      fat: 10,
      carbs: 0,
      grams: 100,
      portion: '2 × 1 egg',
      food: 'usda:2707154',
      slot: 'snack',
    });
  });

  it('take nothing of no calories, and no source that is not a known one', () => {
    const st = useAppStore.getState();
    st.addMeal({ label: 'Water', kcal: 0, slot: 'lunch' });
    st.addMeal({ label: 'Toast', kcal: 80, food: 'javascript:alert(1)', slot: 'breakfast' });
    const day = useAppStore.getState().data.meals[k()];
    expect(day).toHaveLength(1);
    expect(day[0].food).toBeUndefined();
  });

  it('go on a day before when one is given, and are taken off it there', () => {
    const st = useAppStore.getState();
    st.addMeal({ label: 'Dinner out', kcal: 900, slot: 'dinner' }, '2026-01-04');
    const kept = useAppStore.getState().data.meals['2026-01-04'];
    expect(kept).toHaveLength(1);
    expect(useAppStore.getState().data.meals[k()]).toBeUndefined();
    st.removeMeal(kept[0].id, '2026-01-04');
    expect(useAppStore.getState().data.meals['2026-01-04']).toEqual([]);
  });

  it('never go on a day still to come, or on something that is not a day', () => {
    const st = useAppStore.getState();
    st.addMeal({ label: 'Later', kcal: 100, slot: 'snack' }, '2999-01-01');
    st.addMeal({ label: 'Nonsense', kcal: 100, slot: 'snack' }, 'tomorrow');
    const d = useAppStore.getState().data.meals;
    expect(d['2999-01-01']).toBeUndefined();
    expect(d[k()]).toHaveLength(2);
  });
});

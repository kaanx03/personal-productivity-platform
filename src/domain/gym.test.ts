import { describe, expect, it } from 'vitest';
import {
  EXERCISE_LIBRARY,
  WORKOUT_TEMPLATES,
  addDraftSet,
  commitDraft,
  draftFromWorkout,
  lastDone,
  lastWorkout,
  liftsOf,
  mergeLibrary,
  moveItem,
  newDraft,
  nextProgram,
  expandSets,
  matchProgram,
  programOf,
  removeDraftSet,
  setLabel,
  updateDraftSet,
  latestBest,
  newBests,
  trainedDays,
  weekPlan,
  withExercises,
  workoutSets,
  workoutVolume,
  workoutsFromLifts,
  workoutsOn,
  byExercise,
  entryLabel,
  entryVolume,
  kgLabel,
  lastEntry,
  normalizeLift,
  paddedBounds,
  progressOf,
  sessionsOf,
  setsOf,
  signedKg,
  trainingWeek,
  volumeOf,
} from './gym';
import { MUSCLES, type LiftEntry, type LiftMap, type Program, type Workout } from './types';

const line = (
  id: string,
  exerciseId: string,
  sets: number,
  reps: number,
  kg: number,
): LiftEntry => ({
  id,
  exerciseId,
  sets,
  reps,
  kg,
});

const lifts: LiftMap = {
  '2025-09-01': [line('a', 'bench-press', 4, 8, 70), line('b', 'squat', 3, 5, 100)],
  '2025-09-08': [line('c', 'bench-press', 1, 3, 80), line('d', 'bench-press', 3, 8, 72.5)],
  '2025-09-15': [line('e', 'squat', 5, 5, 105)],
  '2025-09-22': [line('f', 'bench-press', 4, 8, 75)],
};

describe('library', () => {
  it('has unique ids and unique names', () => {
    expect(new Set(EXERCISE_LIBRARY.map((e) => e.id)).size).toBe(EXERCISE_LIBRARY.length);
    expect(new Set(EXERCISE_LIBRARY.map((e) => e.name.toLowerCase())).size).toBe(
      EXERCISE_LIBRARY.length,
    );
  });

  it('has at least twenty exercises for every muscle', () => {
    for (const m of MUSCLES) {
      expect(EXERCISE_LIBRARY.filter((e) => e.muscle === m).length).toBeGreaterThanOrEqual(20);
    }
  });
});

describe('mergeLibrary', () => {
  it('brings an older list up to the library, keeping saved copies and own exercises', () => {
    const merged = mergeLibrary([
      { id: 'bench-press', name: 'Bench', muscle: 'chest' },
      { id: 'mine', name: 'Sled push', muscle: 'legs' },
    ]);
    expect(merged).toHaveLength(EXERCISE_LIBRARY.length + 1);
    expect(merged.find((e) => e.id === 'bench-press')?.name).toBe('Bench');
    expect(merged[merged.length - 1].id).toBe('mine');
  });

  it('does not add a library exercise the user already created by name', () => {
    const merged = mergeLibrary([{ id: 'x1', name: 'Pec deck', muscle: 'chest' }]);
    expect(merged.filter((e) => e.name.toLowerCase() === 'pec deck')).toHaveLength(1);
    expect(merged.some((e) => e.id === 'pec-deck')).toBe(false);
  });
});

describe('normalizeLift', () => {
  it('rounds sets and reps to whole numbers and weight to the quarter kilo', () => {
    expect(normalizeLift(3.6, 7.2, 81.1)).toEqual({ sets: 4, reps: 7, kg: 81 });
    expect(normalizeLift(3, 8, 81.2)).toEqual({ sets: 3, reps: 8, kg: 81.25 });
  });

  it('keeps bodyweight at zero and clamps nonsense', () => {
    expect(normalizeLift(0, 0, -5)).toEqual({ sets: 1, reps: 1, kg: 0 });
    expect(normalizeLift(NaN, Infinity, NaN)).toEqual({ sets: 1, reps: 1, kg: 0 });
    expect(normalizeLift(99, 999, 5000)).toEqual({ sets: 20, reps: 100, kg: 1000 });
  });
});

describe('volume and sets', () => {
  it('multiplies sets, reps and weight', () => {
    expect(entryVolume(line('x', 'squat', 3, 5, 100))).toBe(1500);
    expect(volumeOf(lifts['2025-09-01'])).toBe(4 * 8 * 70 + 3 * 5 * 100);
    expect(setsOf(lifts['2025-09-08'])).toBe(4);
  });
});

describe('byExercise', () => {
  it('groups a day by exercise in the order each first appears', () => {
    const day = [
      line('1', 'squat', 1, 1, 1),
      line('2', 'bench-press', 1, 1, 1),
      line('3', 'squat', 1, 1, 1),
    ];
    const groups = byExercise(day);
    expect(groups.map((g) => g.exerciseId)).toEqual(['squat', 'bench-press']);
    expect(groups[0].entries.map((e) => e.id)).toEqual(['1', '3']);
  });
});

describe('sessionsOf', () => {
  it('lists the days an exercise was trained, oldest first, with the day summed', () => {
    const bench = sessionsOf(lifts, 'bench-press');
    expect(bench.map((s) => s.key)).toEqual(['2025-09-01', '2025-09-08', '2025-09-22']);
    expect(bench[1].topKg).toBe(80);
    expect(bench[1].sets).toBe(4);
    expect(bench[1].volume).toBe(240 + 1740);
  });

  it('is empty for an exercise never done', () => {
    expect(sessionsOf(lifts, 'deadlift')).toEqual([]);
  });
});

describe('progressOf', () => {
  it('compares the latest top weight with the first and finds the heaviest', () => {
    const p = progressOf(sessionsOf(lifts, 'bench-press'));
    expect(p.sessions).toBe(3);
    expect(p.change).toBe(5);
    expect(p.best).toEqual({ kg: 80, key: '2025-09-08' });
  });

  it('finds the session that moved the most in all, the earlier one when tied', () => {
    // 4×8×70 = 2240, then 240 + 1740 = 1980, then 4×8×75 = 2400.
    expect(progressOf(sessionsOf(lifts, 'bench-press')).mostVolume).toEqual({
      kg: 2400,
      key: '2025-09-22',
    });
    const tied = progressOf(
      sessionsOf(
        {
          '2025-09-01': [line('a', 'squat', 3, 5, 100)],
          '2025-09-08': [line('b', 'squat', 5, 3, 100)],
        },
        'squat',
      ),
    );
    expect(tied.mostVolume).toEqual({ kg: 1500, key: '2025-09-01' });
  });

  it('says nothing about change with a single session', () => {
    const p = progressOf(sessionsOf({ '2025-09-01': [line('a', 'squat', 3, 5, 100)] }, 'squat'));
    expect(p.change).toBeUndefined();
    expect(p.best?.kg).toBe(100);
    expect(p.mostVolume).toEqual({ kg: 1500, key: '2025-09-01' });
  });

  it('handles no sessions at all', () => {
    expect(progressOf([])).toEqual({ sessions: 0 });
  });
});

describe('lastEntry', () => {
  it('finds the most recent line, even within a day', () => {
    expect(lastEntry(lifts, 'bench-press')?.id).toBe('f');
    expect(lastEntry(lifts, 'squat')?.id).toBe('e');
    expect(lastEntry({ '2025-09-08': lifts['2025-09-08'] }, 'bench-press')?.id).toBe('d');
    expect(lastEntry(lifts, 'deadlift')).toBeUndefined();
  });
});

describe('trainingWeek', () => {
  it('marks the days trained in the Monday-first week', () => {
    const week = trainingWeek(lifts, new Date(2025, 8, 24)); // Wednesday
    expect(week).toHaveLength(7);
    expect(week[0]).toEqual({ key: '2025-09-22', trained: true });
    expect(week.filter((d) => d.trained)).toHaveLength(1);
  });
});

describe('labels', () => {
  it('writes weights and lines the way a lifter reads them', () => {
    expect(kgLabel(80)).toBe('80 kg');
    expect(kgLabel(82.5)).toBe('82.5 kg');
    expect(kgLabel(0)).toBe('BW');
    expect(entryLabel(line('x', 'squat', 4, 8, 80))).toBe('4 × 8 @ 80 kg');
  });

  it('signs a change with a real minus, and calls no change no change', () => {
    expect(signedKg(12.5)).toBe('+12.5 kg');
    expect(signedKg(-2.5)).toBe('−2.5 kg');
    expect(signedKg(0)).toBe('±0 kg');
  });
});

describe('paddedBounds', () => {
  it('pads a flat run to a readable window and never below zero', () => {
    expect(paddedBounds([80, 80])).toEqual({ min: 75, max: 85 });
    expect(paddedBounds([2])).toEqual({ min: 0, max: 7 });
  });

  it('pads a wide range by a fifth either side', () => {
    expect(paddedBounds([100, 150])).toEqual({ min: 90, max: 160 });
  });

  it('has something to draw with no values', () => {
    expect(paddedBounds([])).toEqual({ min: 0, max: 1 });
  });
});

describe('set by set', () => {
  it('unrolls lines into single sets', () => {
    const rows = expandSets([line('a', 'squat', 2, 5, 100), line('b', 'squat', 1, 3, 110)]);
    expect(rows).toEqual([
      { entryId: 'a', kg: 100, reps: 5 },
      { entryId: 'a', kg: 100, reps: 5 },
      { entryId: 'b', kg: 110, reps: 3 },
    ]);
  });

  it('labels a set, bodyweight included', () => {
    expect(setLabel(82.5, 8)).toBe('82.5 × 8');
    expect(setLabel(0, 12)).toBe('BW × 12');
  });
});

describe('weekPlan', () => {
  // Monday 5 October 2026 to Sunday 11; trained Monday and Tuesday; today is Wednesday.
  const week = trainingWeek(
    {
      '2026-10-05': [line('x', 'squat', 1, 5, 100)],
      '2026-10-06': [line('y', 'squat', 1, 5, 100)],
    },
    new Date(2026, 9, 7),
  );

  it('counts training on the planned days only', () => {
    // Planned Monday, Wednesday, Friday: only Monday's training counts.
    expect(weekPlan(week, new Set([1, 3, 5]), null)).toEqual({ done: 1, total: 3 });
  });

  it('counts every day against a number a week', () => {
    expect(weekPlan(week, new Set(), 4)).toEqual({ done: 2, total: 4 });
  });

  it('has no total without a plan', () => {
    expect(weekPlan(week, new Set(), 0)).toEqual({ done: 2, total: null });
    expect(weekPlan(week, new Set(), null)).toEqual({ done: 2, total: null });
  });
});

describe('trainedDays', () => {
  it('counts the days with lifting in a span, both ends included', () => {
    const l: LiftMap = {
      '2026-09-30': [line('a', 'squat', 1, 5, 100)],
      '2026-10-01': [line('b', 'squat', 1, 5, 100)],
      '2026-10-03': [],
      '2026-10-05': [line('c', 'squat', 1, 5, 100)],
    };
    expect(trainedDays(l, '2026-10-01', '2026-10-05')).toBe(2);
    expect(trainedDays(l, '2026-09-01', '2026-09-30')).toBe(1);
    expect(trainedDays(l, '2026-11-01', '2026-11-30')).toBe(0);
  });
});

describe('latestBest', () => {
  it('is the most recent day a lift beat every day before it', () => {
    const l: LiftMap = {
      '2026-09-21': [line('a', 'bench-press', 3, 8, 70), line('b', 'squat', 3, 5, 100)],
      '2026-09-28': [line('c', 'bench-press', 1, 5, 75), line('d', 'squat', 3, 5, 95)],
      // Squat back to 100 is not more than 100; bench at 72.5 is not a best either.
      '2026-10-05': [line('e', 'squat', 3, 5, 100), line('f', 'bench-press', 3, 8, 72.5)],
    };
    expect(latestBest(l)).toEqual({ exerciseId: 'bench-press', kg: 75, key: '2026-09-28' });
  });

  it('takes the heavier of two on one day, and is nothing without one', () => {
    const l: LiftMap = {
      '2026-09-28': [line('a', 'bench-press', 3, 8, 70), line('b', 'squat', 3, 5, 100)],
      '2026-10-05': [line('c', 'bench-press', 1, 5, 75), line('d', 'squat', 1, 3, 110)],
    };
    expect(latestBest(l)).toEqual({ exerciseId: 'squat', kg: 110, key: '2026-10-05' });
    expect(latestBest({ '2026-10-05': [line('x', 'squat', 1, 5, 100)] })).toBeUndefined();
    expect(latestBest({})).toBeUndefined();
  });
});

describe('newBests', () => {
  it('finds the lifts that beat every earlier day, heaviest first', () => {
    const l: LiftMap = {
      '2026-09-28': [line('a', 'bench-press', 3, 8, 70), line('b', 'squat', 3, 5, 100)],
      '2026-10-05': [line('c', 'bench-press', 1, 5, 75), line('d', 'squat', 3, 5, 100)],
      '2026-10-06': [line('e', 'deadlift', 1, 5, 140), line('f', 'squat', 1, 3, 105)],
    };
    expect(newBests(l, '2026-10-05')).toEqual([
      { exerciseId: 'squat', kg: 105, key: '2026-10-06' },
      { exerciseId: 'bench-press', kg: 75, key: '2026-10-05' },
    ]);
  });

  it('a first session and a bodyweight set are not bests', () => {
    const l: LiftMap = {
      '2026-09-28': [line('a', 'pull-up', 3, 8, 0)],
      '2026-10-05': [line('b', 'pull-up', 3, 10, 0), line('c', 'squat', 3, 5, 100)],
    };
    expect(newBests(l, '2026-10-05')).toEqual([]);
  });
});

describe('moveItem', () => {
  it('swaps with a neighbour and ignores a move off either end', () => {
    expect(moveItem(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
    expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(moveItem(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });
});

// ── Workouts ──

const upper: Program = { id: 'u', name: 'Upper', exerciseIds: ['bench-press', 'barbell-row'] };
const lower: Program = { id: 'l', name: 'Lower', exerciseIds: ['squat', 'leg-press'] };

const workout = (id: string, date: string, name: string, savedAt = 0): Workout => ({
  id,
  date,
  name,
  savedAt,
  exercises: [
    {
      exerciseId: name === 'Lower' ? 'squat' : 'bench-press',
      sets: [
        { kg: 80, reps: 8 },
        { kg: 85, reps: 5 },
      ],
    },
  ],
});

describe('liftsOf', () => {
  it('turns saved workouts into one line per set, by day, in the order saved', () => {
    const out = liftsOf([
      workout('b', '2025-09-22', 'Upper', 2),
      workout('a', '2025-09-22', 'Lower', 1),
      workout('c', '2025-09-20', 'Upper'),
    ]);
    expect(Object.keys(out).sort()).toEqual(['2025-09-20', '2025-09-22']);
    expect(out['2025-09-22'].map((l) => l.exerciseId)).toEqual([
      'squat',
      'squat',
      'bench-press',
      'bench-press',
    ]);
    expect(out['2025-09-22'][3]).toMatchObject({ sets: 1, reps: 5, kg: 85 });
    // Progress reads the derived lines exactly as it read the stored ones.
    expect(sessionsOf(out, 'bench-press').map((s) => s.topKg)).toEqual([85, 85]);
  });
});

describe('workout figures', () => {
  it('counts sets and volume, finds a day, and the last workout', () => {
    const w = workout('a', '2025-09-22', 'Upper');
    expect(workoutSets(w)).toBe(2);
    expect(workoutVolume(w)).toBe(80 * 8 + 85 * 5);
    const all = [w, workout('b', '2025-09-24', 'Lower'), workout('c', '2025-09-22', 'Lower', 5)];
    expect(workoutsOn(all, '2025-09-22').map((x) => x.id)).toEqual(['a', 'c']);
    expect(lastWorkout(all)?.id).toBe('b');
    expect(lastWorkout(all, '2025-09-24')?.id).toBe('c');
    expect(lastWorkout([])).toBeUndefined();
  });
});

describe('workoutsFromLifts', () => {
  it('makes one workout per day of an older save, named after the plan it matches', () => {
    const out = workoutsFromLifts(lifts, [upper, lower]);
    expect(out.map((w) => w.date)).toEqual([
      '2025-09-01',
      '2025-09-08',
      '2025-09-15',
      '2025-09-22',
    ]);
    expect(out[0].name).toBe('Upper'); // bench and squat tie; the first plan wins
    expect(out[2].name).toBe('Lower');
    // A 3 × 8 line comes back as three sets.
    expect(out[1].exercises[0].sets).toHaveLength(4);
    expect(workoutsFromLifts({ '2025-09-01': [] }, [])).toEqual([]);
    expect(
      workoutsFromLifts({ '2025-09-01': [line('x', 'deadlift', 1, 5, 150)] }, [])[0].name,
    ).toBe('Workout');
  });
});

describe('plans', () => {
  it('matches exercises to the plan they share most with', () => {
    const programs = [
      { id: 'push', name: 'Push', exerciseIds: ['bench-press', 'overhead-press'] },
      { id: 'legs', name: 'Legs', exerciseIds: ['squat', 'leg-press'] },
    ];
    expect(matchProgram(programs, ['squat', 'bench-press', 'leg-press'])?.id).toBe('legs');
    expect(matchProgram(programs, ['bench-press', 'squat'])?.id).toBe('push');
    expect(matchProgram(programs, ['deadlift'])).toBeUndefined();
  });

  it('knows a workout’s plan by name first, then by its exercises', () => {
    expect(programOf([upper, lower], workout('a', '2025-09-22', 'lower'))?.id).toBe('l');
    expect(programOf([upper, lower], workout('a', '2025-09-22', 'Chest day'))?.id).toBe('u');
  });

  it('knows when a plan was last done', () => {
    const all = [workout('a', '2025-09-20', 'Upper'), workout('b', '2025-09-22', 'Lower')];
    expect(lastDone([upper, lower], all, 'u')).toBe('2025-09-20');
    expect(lastDone([upper, lower], all, 'l')).toBe('2025-09-22');
    expect(lastDone([upper, lower], [], 'u')).toBeUndefined();
  });

  it('suggests the plan after the last one done, wrapping round', () => {
    expect(nextProgram([upper, lower], [workout('a', '2025-09-22', 'Upper')])?.id).toBe('l');
    expect(nextProgram([upper, lower], [workout('a', '2025-09-22', 'Lower')])?.id).toBe('u');
    expect(nextProgram([upper, lower], [])?.id).toBe('u');
    expect(nextProgram([], [])).toBeUndefined();
  });

  it('has templates made only of library exercises', () => {
    const ids = new Set(EXERCISE_LIBRARY.map((e) => e.id));
    for (const t of WORKOUT_TEMPLATES) {
      expect(t.name).not.toBe('');
      for (const id of t.exerciseIds) expect(ids.has(id)).toBe(true);
    }
  });
});

describe('the draft', () => {
  let n = 0;
  const makeId = () => `id${n++}`;
  const opts = { now: 1000, makeId };

  it('starts with the plan’s exercises and no sets', () => {
    const d = newDraft('2025-09-22', '  Upper ', upper.exerciseIds, 'u');
    expect(d).toMatchObject({ workoutId: null, programId: 'u', name: 'Upper' });
    expect(d.exercises).toEqual([
      { exerciseId: 'bench-press', sets: [] },
      { exerciseId: 'barbell-row', sets: [] },
    ]);
  });

  it('adds, corrects and removes sets, cleaning the numbers like any line', () => {
    let d = newDraft('2025-09-22', 'Upper', ['bench-press']);
    d = addDraftSet(d, 'bench-press', { id: 's1', kg: 81.1, reps: 8.4 });
    d = addDraftSet(d, 'bench-press', { id: 's2', kg: 80, reps: 8 });
    expect(d.exercises[0].sets).toEqual([
      { id: 's1', kg: 81, reps: 8 },
      { id: 's2', kg: 80, reps: 8 },
    ]);
    d = updateDraftSet(d, 'bench-press', 's2', { kg: 82.5 });
    expect(d.exercises[0].sets[1]).toEqual({ id: 's2', kg: 82.5, reps: 8 });
    d = removeDraftSet(d, 'bench-press', 's1');
    expect(d.exercises[0].sets.map((s) => s.id)).toEqual(['s2']);
  });

  it('keeps an exercise’s sets through a reorder and drops them with the exercise', () => {
    let d = newDraft('2025-09-22', 'Upper', ['bench-press', 'barbell-row']);
    d = addDraftSet(d, 'barbell-row', { id: 's1', kg: 70, reps: 8 });
    d = withExercises(d, ['barbell-row', 'bench-press', 'squat']);
    expect(d.exercises.map((e) => e.exerciseId)).toEqual(['barbell-row', 'bench-press', 'squat']);
    expect(d.exercises[0].sets).toHaveLength(1);
    d = withExercises(d, ['bench-press']);
    expect(d.exercises).toEqual([{ exerciseId: 'bench-press', sets: [] }]);
  });

  it('saves only what was done, and keeps the whole list as the plan', () => {
    let d = newDraft('2025-09-22', 'Upper', ['bench-press', 'barbell-row', 'squat'], 'u');
    d = addDraftSet(d, 'bench-press', { id: 's1', kg: 80, reps: 8 });
    const out = commitDraft(d, [], [upper, lower], opts);
    expect(out.workout).toMatchObject({ date: '2025-09-22', name: 'Upper', savedAt: 1000 });
    expect(out.workout!.exercises).toEqual([
      { exerciseId: 'bench-press', sets: [{ kg: 80, reps: 8 }] },
    ]);
    expect(out.workouts).toEqual([out.workout]);
    expect(out.programs.find((p) => p.id === 'u')?.exerciseIds).toEqual([
      'bench-press',
      'barbell-row',
      'squat',
    ]);
    expect(out.programs).toHaveLength(2);
  });

  it('saves a new name as a new plan, and an existing name updates that plan', () => {
    const arms = commitDraft(newDraft('2025-09-22', 'Arms', ['barbell-curl']), [], [upper], opts);
    expect(arms.programs.map((p) => p.name)).toEqual(['Upper', 'Arms']);
    // Renamed from Upper to "lower": the Lower plan is the one updated.
    const renamed = commitDraft(
      newDraft('2025-09-22', 'lower', ['squat'], 'u'),
      [],
      [upper, lower],
      opts,
    );
    expect(renamed.programs.find((p) => p.id === 'u')).toEqual(upper);
    expect(renamed.programs.find((p) => p.id === 'l')).toMatchObject({
      name: 'lower',
      exerciseIds: ['squat'],
    });
  });

  it('with no sets, saves the plan and logs nothing', () => {
    const out = commitDraft(newDraft('2025-09-22', 'Arms', ['barbell-curl']), [], [], opts);
    expect(out.workout).toBeNull();
    expect(out.workouts).toEqual([]);
    expect(out.programs).toHaveLength(1);
    // And an empty draft with nothing in it saves nothing at all.
    expect(commitDraft(newDraft('2025-09-22', 'X', []), [], [], opts).programs).toEqual([]);
  });

  it('edits a saved workout in place, never touching the plan', () => {
    const saved = workout('w1', '2025-09-20', 'Upper', 50);
    let d = draftFromWorkout(saved, makeId);
    expect(d).toMatchObject({ workoutId: 'w1', date: '2025-09-20', name: 'Upper' });
    d = updateDraftSet(d, 'bench-press', d.exercises[0].sets[0].id, { reps: 10 });
    const out = commitDraft(d, [saved], [upper], opts);
    expect(out.workouts).toHaveLength(1);
    expect(out.workouts[0]).toMatchObject({ id: 'w1', date: '2025-09-20', savedAt: 50 });
    expect(out.workouts[0].exercises[0].sets[0]).toEqual({ kg: 80, reps: 10 });
    expect(out.programs).toEqual([upper]);
  });

  it('removes a saved workout edited down to no sets', () => {
    const saved = workout('w1', '2025-09-20', 'Upper');
    const d = withExercises(draftFromWorkout(saved, makeId), []);
    const out = commitDraft(d, [saved], [upper], opts);
    expect(out.workout).toBeNull();
    expect(out.workouts).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import body from '../assets/body.json';
import { EXERCISE_LIBRARY } from './gym';
import {
  BODY_MUSCLES,
  EXERCISE_MUSCLES,
  SILHOUETTE,
  muscleLevels,
  muscleLoad,
  musclesOf,
  periodStart,
  rankedMuscles,
} from './muscles';
import type { Exercise, LiftMap } from './types';

const ex = (id: string, name: string, muscle: Exercise['muscle']): Exercise => ({
  id,
  name,
  muscle,
});

describe('musclesOf', () => {
  it('names the muscles of every exercise in the library, none of them guessed', () => {
    expect(EXERCISE_LIBRARY.filter((e) => !EXERCISE_MUSCLES[e.id]).map((e) => e.id)).toEqual([]);
    expect(
      Object.keys(EXERCISE_MUSCLES).filter((id) => !EXERCISE_LIBRARY.some((e) => e.id === id)),
    ).toEqual([]);
    // The library entries are listed one by one: a name read as a fallback would do for
    // most, but a deadlift is not a row.
    expect(musclesOf(EXERCISE_LIBRARY.find((e) => e.id === 'deadlift')!).main).toEqual([
      'hamstring',
      'gluteal',
      'lower-back',
    ]);
  });

  it('works the chest with the bench press, and the triceps and shoulders a step less', () => {
    expect(musclesOf(ex('bench-press', 'Bench press', 'chest'))).toEqual({
      main: ['chest'],
      helping: ['triceps', 'deltoids'],
    });
  });

  it('reads an exercise of your own from its name within its group', () => {
    expect(musclesOf(ex('x1', 'Cable kickback', 'arms')).main).toEqual(['triceps']);
    expect(musclesOf(ex('x2', 'Single-leg curl', 'legs')).main).toEqual(['hamstring']);
    expect(musclesOf(ex('x3', 'Donkey calf raise', 'legs')).main).toEqual(['calves']);
    expect(musclesOf(ex('x4', 'Wide-grip lat pull', 'back')).main).toEqual(['upper-back']);
    expect(musclesOf(ex('x5', 'Oblique crunch', 'core')).main).toEqual(['obliques']);
    expect(musclesOf(ex('x6', 'Something', 'legs')).main).toEqual(['quadriceps', 'gluteal']);
  });

  it('only ever names muscles the drawing has', () => {
    const drawn = new Set(BODY_MUSCLES);
    for (const e of EXERCISE_LIBRARY) {
      const { main, helping } = musclesOf(e);
      for (const m of [...main, ...helping]) expect(drawn.has(m), `${e.id}: ${m}`).toBe(true);
    }
  });
});

describe('the drawing', () => {
  it('has every muscle in at least one view of each body, and every part is a known one', () => {
    const known = new Set<string>([...BODY_MUSCLES, ...SILHOUETTE]);
    for (const sex of ['male', 'female'] as const) {
      const front = body[sex].front.parts as Record<string, string[]>;
      const back = body[sex].back.parts as Record<string, string[]>;
      for (const m of BODY_MUSCLES) {
        expect((front[m]?.length ?? 0) + (back[m]?.length ?? 0), `${sex} ${m}`).toBeGreaterThan(0);
      }
      for (const part of [...Object.keys(front), ...Object.keys(back)]) {
        expect(known.has(part), `${sex} ${part}`).toBe(true);
      }
    }
  });

  it('carries the MIT notice it was given under', () => {
    expect(body.license).toContain('MIT License');
    expect(body.license).toContain('Melih Colpan');
  });
});

describe('muscleLoad', () => {
  const exercises = [ex('bench-press', 'Bench press', 'chest'), ex('squat', 'Squat', 'legs')];
  const set = (exerciseId: string, n = 1) =>
    Array.from({ length: n }, (_, i) => ({
      id: `${exerciseId}${i}`,
      exerciseId,
      sets: 1,
      reps: 5,
      kg: 60,
    }));
  const lifts: LiftMap = {
    '2026-09-28': [...set('bench-press', 4)],
    '2026-10-01': [...set('squat', 3), ...set('gone', 2)],
    '2026-08-01': [...set('bench-press', 10)],
  };

  it('counts a set in full for a main muscle and as half for a helping one', () => {
    const load = muscleLoad(lifts, exercises, '2026-09-28', '2026-10-04');
    expect(load.chest).toBe(4);
    expect(load.triceps).toBe(2);
    expect(load.quadriceps).toBe(3);
    expect(load.adductors).toBe(1.5);
  });

  it('keeps to the period, and leaves out sets of an exercise no longer listed', () => {
    expect(muscleLoad(lifts, exercises, '2026-10-01', '2026-10-04').chest).toBeUndefined();
    expect(muscleLoad(lifts, exercises, null, '2026-10-04').chest).toBe(14);
  });
});

describe('muscleLevels and rankedMuscles', () => {
  it('shades against the most-worked muscle, and leaves the rest unshaded', () => {
    const levels = muscleLevels({ chest: 12, triceps: 6, deltoids: 1 });
    expect(levels).toEqual({ chest: 3, triceps: 2, deltoids: 1 });
    expect(muscleLevels({})).toEqual({});
  });

  it('lists the worked muscles, most first', () => {
    expect(rankedMuscles({ triceps: 6, chest: 12 }).map((r) => r.muscle)).toEqual([
      'chest',
      'triceps',
    ]);
  });
});

describe('periodStart', () => {
  // Thursday 1 October 2026, and Wednesday 21 October.
  const today = new Date(2026, 9, 1);
  const later = new Date(2026, 9, 21);
  it('is today, the week from Monday, and the calendar month', () => {
    expect(periodStart('day', today)).toBe('2026-10-01');
    expect(periodStart('week', today)).toBe('2026-09-28');
    expect(periodStart('month', today)).toBe('2026-10-01');
    expect(periodStart('week', later)).toBe('2026-10-19');
    expect(periodStart('month', later)).toBe('2026-10-01');
  });
});

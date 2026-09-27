import { describe, expect, it } from 'vitest';
import {
  EXERCISE_LIBRARY,
  PROGRAM_TEMPLATES,
  moveItem,
  nextProgram,
  expandSets,
  matchProgram,
  previousSession,
  programLastDone,
  setLabel,
  weekVolume,
  workoutDays,
  byExercise,
  e1rm,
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
import type { LiftEntry, LiftMap } from './types';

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
  it('has unique ids', () => {
    expect(new Set(EXERCISE_LIBRARY.map((e) => e.id)).size).toBe(EXERCISE_LIBRARY.length);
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

describe('e1rm', () => {
  it('uses Epley', () => {
    expect(e1rm(100, 5)).toBe(116.7);
    expect(e1rm(80, 8)).toBe(101.3);
  });

  it('takes a single as it is, and gives nothing for bodyweight or no reps', () => {
    expect(e1rm(140, 1)).toBe(140);
    expect(e1rm(0, 10)).toBe(0);
    expect(e1rm(60, 0)).toBe(0);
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
    // The single at 80 is the best estimate that day, not the heavier-volume back-offs.
    expect(bench[1].bestE1rm).toBe(Math.max(e1rm(80, 3), e1rm(72.5, 8)));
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

  it('says nothing about change with a single session', () => {
    const p = progressOf(sessionsOf({ '2025-09-01': [line('a', 'squat', 3, 5, 100)] }, 'squat'));
    expect(p.change).toBeUndefined();
    expect(p.e1rmChange).toBeUndefined();
    expect(p.best?.kg).toBe(100);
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

  it('finds the previous session, never today', () => {
    expect(previousSession(lifts, 'bench-press', '2025-09-22')?.key).toBe('2025-09-08');
    expect(previousSession(lifts, 'bench-press', '2025-09-23')?.key).toBe('2025-09-22');
    expect(previousSession(lifts, 'bench-press', '2025-09-01')).toBeUndefined();
  });
});

describe('workoutDays', () => {
  it('lists training days newest first, summed', () => {
    const days = workoutDays(lifts);
    expect(days.map((d) => d.key)).toEqual([
      '2025-09-22',
      '2025-09-15',
      '2025-09-08',
      '2025-09-01',
    ]);
    expect(days[3].exerciseIds).toEqual(['bench-press', 'squat']);
    expect(days[3].sets).toBe(7);
    expect(workoutDays(lifts, 2)).toHaveLength(2);
  });

  it('skips a day whose lines were all removed', () => {
    expect(workoutDays({ '2025-09-01': [] })).toEqual([]);
  });
});

describe('programs', () => {
  const programs = [
    { id: 'push', name: 'Push', exerciseIds: ['bench-press', 'overhead-press'] },
    { id: 'legs', name: 'Legs', exerciseIds: ['squat', 'leg-press'] },
  ];

  it('matches a day to the program it shares most with', () => {
    expect(matchProgram(programs, ['squat', 'bench-press', 'leg-press'])?.id).toBe('legs');
    expect(matchProgram(programs, ['bench-press', 'squat'])?.id).toBe('push');
    expect(matchProgram(programs, ['deadlift'])).toBeUndefined();
  });

  it('knows when a program was last done', () => {
    expect(programLastDone(programs, lifts, 'push')).toBe('2025-09-22');
    expect(programLastDone(programs, lifts, 'legs')).toBe('2025-09-15');
  });
});

describe('weekVolume', () => {
  it('sums the Monday-first week', () => {
    expect(weekVolume(lifts, new Date(2025, 8, 24))).toBe(4 * 8 * 75);
    expect(weekVolume(lifts, new Date(2025, 8, 30))).toBe(0);
  });
});

describe('templates', () => {
  it('only uses exercises from the library, and gives every day a name', () => {
    const ids = new Set(EXERCISE_LIBRARY.map((e) => e.id));
    for (const t of PROGRAM_TEMPLATES) {
      for (const d of t.days) {
        expect(d.name).not.toBe('');
        for (const id of d.exerciseIds) expect(ids.has(id)).toBe(true);
      }
    }
  });
});

describe('nextProgram', () => {
  const upper = { id: 'u', name: 'Upper', exerciseIds: ['bench-press', 'barbell-row'] };
  const lower = { id: 'l', name: 'Lower', exerciseIds: ['squat', 'leg-press'] };
  const programs = [upper, lower];

  it('opens on the day today already belongs to', () => {
    const lifts = { '2025-09-24': [line('a', 'squat', 1, 5, 100)] };
    expect(nextProgram(programs, lifts, '2025-09-24')?.id).toBe('l');
  });

  it('otherwise takes the day after the last one trained, wrapping round', () => {
    expect(
      nextProgram(programs, { '2025-09-22': [line('a', 'bench-press', 1, 5, 80)] }, '2025-09-24')
        ?.id,
    ).toBe('l');
    expect(
      nextProgram(programs, { '2025-09-22': [line('a', 'squat', 1, 5, 80)] }, '2025-09-24')?.id,
    ).toBe('u');
  });

  it('starts at the first day with no history, and has nothing with no program', () => {
    expect(nextProgram(programs, {}, '2025-09-24')?.id).toBe('u');
    expect(nextProgram([], {}, '2025-09-24')).toBeUndefined();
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

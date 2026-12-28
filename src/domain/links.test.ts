import { describe, expect, it } from 'vitest';
import { isDone, streak } from './habits';
import {
  doneByLink,
  effectiveLogs,
  entryMax,
  focusFactor,
  linkOf,
  linkedValue,
  type LinkSources,
} from './links';
import type { Habit, Weekday, Workout, WorkoutDraft } from './types';

const ALL: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
const D = '2026-09-28';

function habit(over: Partial<Habit> = {}): Habit {
  return {
    id: 'h',
    name: 'Habit',
    type: 'count',
    target: 1,
    unit: '',
    step: 1,
    days: ALL,
    created: '2026-01-01',
    category: 'default',
    ...over,
  };
}

const workout = (date: string, sets: number, id = `w-${date}`): Workout => ({
  id,
  date,
  name: 'Push',
  savedAt: 1,
  exercises: [
    { exerciseId: 'bench', sets: Array.from({ length: sets }, () => ({ kg: 60, reps: 8 })) },
  ],
});

const draft = (date: string, sets: number, workoutId: string | null = null): WorkoutDraft => ({
  workoutId,
  programId: null,
  date,
  name: 'Pull',
  exercises: [
    {
      exerciseId: 'row',
      sets: Array.from({ length: sets }, (_, i) => ({ id: `s${i}`, kg: 50, reps: 10 })),
    },
  ],
});

const src = (over: Partial<LinkSources> = {}): LinkSources => ({
  focus: {},
  workouts: [],
  workoutDraft: null,
  days: {},
  steps: {},
  meditation: {},
  ...over,
});

describe('linkOf', () => {
  it('reads the Study timer for the studying photo measured in time', () => {
    expect(linkOf(habit({ category: 'studying', unit: 'time', target: 360 }))).toBe('focus');
    expect(linkOf(habit({ category: 'studying', unit: 'minutes' }))).toBe('focus');
    expect(linkOf(habit({ category: 'studying', unit: 'Hours' }))).toBe('focus');
    expect(linkOf(habit({ category: 'studying', type: 'check' }))).toBe('focus');
  });

  it('leaves the deep work photo manual — deep work is not always study', () => {
    expect(linkOf(habit({ category: 'focus', unit: 'minutes' }))).toBeNull();
    expect(linkOf(habit({ category: 'focus', unit: 'time' }))).toBeNull();
    expect(linkOf(habit({ category: 'focus', type: 'check' }))).toBeNull();
  });

  it('leaves a study habit counted in something a timer cannot measure alone', () => {
    expect(linkOf(habit({ category: 'studying', unit: 'pages' }))).toBeNull();
  });

  it('reads the Gym page for the strength photo', () => {
    expect(linkOf(habit({ category: 'strength', type: 'check' }))).toBe('gym');
    expect(linkOf(habit({ category: 'strength', unit: 'sets' }))).toBe('gym');
    expect(linkOf(habit({ category: 'strength', unit: 'workouts' }))).toBe('gym');
    expect(linkOf(habit({ category: 'strength', unit: 'kg' }))).toBeNull();
  });

  it('reads the day close for the journal photo', () => {
    expect(linkOf(habit({ category: 'journal', type: 'check' }))).toBe('journal');
    expect(linkOf(habit({ category: 'journal', unit: 'words' }))).toBe('journal');
    expect(linkOf(habit({ category: 'journal', unit: 'pages' }))).toBeNull();
  });

  it('keeps every other photo manual', () => {
    expect(linkOf(habit({ category: 'run', unit: 'time' }))).toBeNull();
    expect(linkOf(habit({ category: 'reading', type: 'check' }))).toBeNull();
  });
});

describe('focusFactor', () => {
  it('is minutes for time and minutes, a sixtieth for a typed hours', () => {
    expect(focusFactor(habit({ unit: 'time' }))).toBe(1);
    expect(focusFactor(habit({ unit: 'min' }))).toBe(1);
    expect(focusFactor(habit({ unit: ' hours ' }))).toBeCloseTo(1 / 60);
    expect(focusFactor(habit({ unit: 'pages' }))).toBeNull();
  });
});

describe('entryMax', () => {
  it('lets a walk go past its goal, up to the most steps a day keeps', () => {
    expect(entryMax(habit({ unit: 'steps', target: 10_000, category: 'steps' }))).toBe(100_000);
  });

  it('holds a study habit to a day of focus, in its own units', () => {
    const study = { category: 'studying' as const, target: 120 };
    expect(entryMax(habit({ ...study, unit: 'time' }))).toBe(24 * 60);
    expect(entryMax(habit({ ...study, unit: 'hours', target: 2 }))).toBe(24);
  });

  it('lets any other count go past its target', () => {
    expect(entryMax(habit({ unit: 'glasses', target: 8 }))).toBe(100_000);
    // A deep-work habit counted in time is not linked: the largest target, not a day.
    expect(entryMax(habit({ unit: 'time', target: 90, category: 'focus' }))).toBe(100_000);
  });
});

describe('linkedValue', () => {
  it('turns focus minutes into the habit unit', () => {
    const s = src({ focus: { [D]: 150 } });
    expect(linkedValue(habit({ category: 'studying', unit: 'time', target: 360 }), s, D)).toBe(150);
    expect(linkedValue(habit({ category: 'studying', unit: 'hours', target: 6 }), s, D)).toBe(2.5);
  });

  it('counts a just-do-it study habit on any focused day', () => {
    const h = habit({ category: 'studying', type: 'check', target: 1 });
    expect(linkedValue(h, src({ focus: { [D]: 25 } }), D)).toBe(1);
    expect(linkedValue(h, src({ focus: { [D]: 0.4 } }), D)).toBe(0);
    expect(linkedValue(h, src(), D)).toBe(0);
  });

  it('counts a saved workout, or an open one with a set in it', () => {
    const h = habit({ category: 'strength', type: 'check', target: 1 });
    expect(linkedValue(h, src({ workouts: [workout(D, 3)] }), D)).toBe(1);
    expect(linkedValue(h, src({ workoutDraft: draft(D, 1) }), D)).toBe(1);
    expect(linkedValue(h, src({ workoutDraft: draft(D, 0) }), D)).toBe(0);
    expect(linkedValue(h, src({ workouts: [workout('2026-09-27', 3)] }), D)).toBe(0);
  });

  it('counts sets and workouts, without counting an edited workout twice', () => {
    const sets = habit({ category: 'strength', unit: 'sets', target: 12 });
    const count = habit({ category: 'strength', unit: 'workouts', target: 1 });
    const s = src({ workouts: [workout(D, 4, 'a'), workout(D, 5, 'b')] });
    expect(linkedValue(sets, s, D)).toBe(9);
    expect(linkedValue(count, s, D)).toBe(2);
    // Editing workout "a" (4 sets) into 6: the draft replaces it.
    const editing = { ...s, workoutDraft: draft(D, 6, 'a') };
    expect(linkedValue(sets, editing, D)).toBe(11);
    expect(linkedValue(count, editing, D)).toBe(2);
  });

  it('reads the journal: done once something is written, or its word count', () => {
    const days = { [D]: { rating: 4 as const, text: 'one two three four', closedAt: 1 } };
    expect(linkedValue(habit({ category: 'journal', type: 'check' }), src({ days }), D)).toBe(1);
    expect(
      linkedValue(habit({ category: 'journal', unit: 'words', target: 200 }), src({ days }), D),
    ).toBe(4);
    expect(linkedValue(habit({ category: 'journal', type: 'check' }), src(), D)).toBe(0);
    // A day closed on its rating alone has nothing written.
    const rated = { [D]: { rating: 4 as const, text: '  ', closedAt: 1 } };
    expect(
      linkedValue(habit({ category: 'journal', type: 'check' }), src({ days: rated }), D),
    ).toBe(0);
  });

  it('counts a rewritten entry afresh, not from the count kept for the old one', () => {
    const words = habit({ category: 'journal', unit: 'words', target: 200 });
    const first = { [D]: { rating: 4 as const, text: 'one two', closedAt: 1 } };
    expect(linkedValue(words, src({ days: first }), D)).toBe(2);
    expect(linkedValue(words, src({ days: first }), D)).toBe(2);
    // Saving again replaces the entry with a new object, as `closeDay` does.
    const again = { [D]: { ...first[D], text: 'one two three' } };
    expect(linkedValue(words, src({ days: again }), D)).toBe(3);
  });

  it("reads the day's steps for a habit counted in steps, whatever its photo", () => {
    const walk = habit({ category: 'steps', unit: 'steps', target: 10000 });
    expect(linkOf(walk)).toBe('steps');
    expect(linkOf(habit({ category: 'run', unit: 'Steps' }))).toBe('steps');
    expect(linkedValue(walk, src({ steps: { [D]: 8432 } }), D)).toBe(8432);
    expect(linkedValue(walk, src(), D)).toBe(0);
    // A walk to tick off, not a count, stays manual.
    expect(linkOf(habit({ category: 'steps', type: 'check', unit: '' }))).toBeNull();
  });

  it('reads the minutes meditated for the meditation photo', () => {
    const sit = habit({ category: 'meditate', unit: 'time', target: 10 });
    expect(linkOf(sit)).toBe('meditation');
    expect(linkedValue(sit, src({ meditation: { [D]: 12 } }), D)).toBe(12);
    expect(linkedValue(sit, src({ focus: { [D]: 90 } }), D)).toBe(0);
    expect(entryMax(sit)).toBe(1440);
    // To tick off: done on a day with any of it.
    const tick = habit({ category: 'meditate', type: 'check' });
    expect(linkedValue(tick, src({ meditation: { [D]: 5 } }), D)).toBe(1);
    expect(doneByLink(tick, src(), D)).toBe(false);
    // Counted in something a timer cannot give, it stays manual.
    expect(linkOf(habit({ category: 'meditate', unit: 'breaths' }))).toBeNull();
    const logs = effectiveLogs({}, [sit], src({ meditation: { [D]: 10 } }));
    expect(isDone(logs, sit, D)).toBe(true);
  });

  it('is zero for a manual habit', () => {
    expect(linkedValue(habit({ category: 'reading' }), src({ focus: { [D]: 90 } }), D)).toBe(0);
  });
});

describe('effectiveLogs', () => {
  const study = habit({ id: 's', category: 'studying', unit: 'time', target: 360 });

  it('fills a linked habit from its page', () => {
    const logs = effectiveLogs({}, [study], src({ focus: { [D]: 360 } }));
    expect(logs[D].s).toBe(360);
    expect(isDone(logs, study, D)).toBe(true);
  });

  it('takes the larger of the manual entry and the page, never the sum', () => {
    const s = src({ focus: { [D]: 120 } });
    expect(effectiveLogs({ [D]: { s: 90 } }, [study], s)[D].s).toBe(120);
    expect(effectiveLogs({ [D]: { s: 200 } }, [study], s)[D].s).toBe(200);
  });

  it('keeps the other habits and does not touch the stored logs', () => {
    const stored = { [D]: { other: 3 } };
    const out = effectiveLogs(stored, [study], src({ focus: { [D]: 30 } }));
    expect(out[D]).toEqual({ other: 3, s: 30 });
    expect(stored[D]).toEqual({ other: 3 });
  });

  it('fills a walk from the steps, the larger of it and the card', () => {
    const walk = habit({ id: 'w', category: 'steps', unit: 'steps', target: 10000 });
    const s = src({ steps: { [D]: 10400 } });
    expect(effectiveLogs({}, [walk], s)[D].w).toBe(10400);
    expect(effectiveLogs({ [D]: { w: 12000 } }, [walk], s)[D].w).toBe(12000);
    expect(doneByLink(walk, s, D)).toBe(true);
  });

  it('returns the same logs when nothing is linked', () => {
    const stored = { [D]: { r: 1 } };
    expect(effectiveLogs(stored, [habit({ id: 'r', category: 'reading' })], src())).toBe(stored);
  });

  it('carries streaks: a gym habit on four days, done by the workouts', () => {
    // Mon, Tue, Thu, Fri — the week of 2026-09-21.
    const gym = habit({ id: 'g', category: 'strength', type: 'check', days: [1, 2, 4, 5] });
    const workouts = ['2026-09-21', '2026-09-22', '2026-09-24', '2026-09-25'].map((d) =>
      workout(d, 3),
    );
    const logs = effectiveLogs({}, [gym], src({ workouts }));
    expect(streak(logs, gym, new Date(2026, 8, 27))).toBe(4);
  });
});

describe('doneByLink', () => {
  it('says whether the page alone reached the target', () => {
    const study = habit({ category: 'studying', unit: 'hours', target: 6 });
    expect(doneByLink(study, src({ focus: { [D]: 360 } }), D)).toBe(true);
    expect(doneByLink(study, src({ focus: { [D]: 300 } }), D)).toBe(false);
    expect(doneByLink(habit({ category: 'reading' }), src(), D)).toBe(false);
  });
});

describe('reading', () => {
  it('stays manual, whatever it is counted in', () => {
    expect(linkOf(habit({ category: 'reading', type: 'check' }))).toBeNull();
    expect(linkOf(habit({ category: 'reading', unit: 'pages' }))).toBeNull();
  });
});

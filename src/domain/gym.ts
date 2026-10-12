import { addDays, dkey, pkey } from './dates';
import { weekStart } from './focus';
import { cleanName } from './study';
import type {
  DraftSet,
  Exercise,
  LiftEntry,
  LiftMap,
  Muscle,
  Program,
  Workout,
  WorkoutDraft,
  WorkoutSet,
} from './types';

/**
 * Lifting: what was moved, and whether it is going up.
 *
 * Not a habit and not on the ramp. A heavier bench is progress, but not toward a goal the
 * app knows about, so the numbers are stated — "+12.5 kg since 3 Aug" — and never
 * coloured.
 */

const lib = (muscle: Muscle, items: [id: string, name: string][]): Exercise[] =>
  items.map(([id, name]) => ({ id, name, muscle }));

/**
 * The starting library: at least twenty per muscle, barbell, dumbbell, cable and machine.
 * Ids are stable slugs so history survives a rename of the label, and so a wipe that
 * restores the library points old backups at the same lifts. Within a muscle the big
 * compound lifts come first — the picker lists them in this order.
 *
 * An older save keeps its own copy of the library; `mergeLibrary` adds what is new here.
 */
export const EXERCISE_LIBRARY: readonly Exercise[] = [
  ...lib('chest', [
    ['bench-press', 'Bench press'],
    ['incline-bench-press', 'Incline bench press'],
    ['decline-bench-press', 'Decline bench press'],
    ['db-bench-press', 'Dumbbell bench press'],
    ['incline-db-press', 'Incline dumbbell press'],
    ['decline-db-press', 'Decline dumbbell press'],
    ['db-floor-press', 'Dumbbell floor press'],
    ['machine-chest-press', 'Machine chest press'],
    ['incline-machine-press', 'Incline machine press'],
    ['decline-machine-press', 'Decline machine press'],
    ['smith-bench-press', 'Smith machine bench press'],
    ['smith-incline-press', 'Smith machine incline press'],
    ['db-fly', 'Dumbbell fly'],
    ['incline-db-fly', 'Incline dumbbell fly'],
    ['chest-fly', 'Cable fly'],
    ['low-cable-fly', 'Low-to-high cable fly'],
    ['high-cable-fly', 'High-to-low cable fly'],
    ['pec-deck', 'Pec deck'],
    ['dips', 'Dips'],
    ['push-up', 'Push-up'],
    ['db-pullover', 'Dumbbell pullover'],
    ['svend-press', 'Plate squeeze press'],
  ]),
  ...lib('back', [
    ['deadlift', 'Deadlift'],
    ['barbell-row', 'Barbell row'],
    ['pendlay-row', 'Pendlay row'],
    ['db-row', 'One-arm dumbbell row'],
    ['chest-supported-row', 'Chest-supported dumbbell row'],
    ['t-bar-row', 'T-bar row'],
    ['seal-row', 'Seal row'],
    ['meadows-row', 'Meadows row'],
    ['seated-row', 'Seated cable row'],
    ['machine-row', 'Machine row'],
    ['machine-high-row', 'Machine high row'],
    ['pull-up', 'Pull-up'],
    ['chin-up', 'Chin-up'],
    ['assisted-pull-up', 'Assisted pull-up'],
    ['lat-pulldown', 'Lat pulldown'],
    ['close-grip-pulldown', 'Close-grip pulldown'],
    ['single-arm-pulldown', 'Single-arm cable pulldown'],
    ['straight-arm-pulldown', 'Straight-arm pulldown'],
    ['inverted-row', 'Inverted row'],
    ['rack-pull', 'Rack pull'],
    ['back-extension', 'Back extension'],
    ['barbell-shrug', 'Barbell shrug'],
    ['db-shrug', 'Dumbbell shrug'],
  ]),
  ...lib('shoulders', [
    ['overhead-press', 'Overhead press'],
    ['push-press', 'Push press'],
    ['seated-db-press', 'Seated dumbbell press'],
    ['standing-db-press', 'Standing dumbbell press'],
    ['arnold-press', 'Arnold press'],
    ['machine-shoulder-press', 'Machine shoulder press'],
    ['smith-shoulder-press', 'Smith machine shoulder press'],
    ['landmine-press', 'Landmine press'],
    ['z-press', 'Z press'],
    ['lateral-raise', 'Lateral raise'],
    ['seated-lateral-raise', 'Seated lateral raise'],
    ['cable-lateral-raise', 'Cable lateral raise'],
    ['machine-lateral-raise', 'Machine lateral raise'],
    ['front-raise', 'Dumbbell front raise'],
    ['cable-front-raise', 'Cable front raise'],
    ['plate-front-raise', 'Plate front raise'],
    ['rear-delt-fly', 'Rear delt fly'],
    ['cable-rear-delt-fly', 'Cable rear delt fly'],
    ['reverse-pec-deck', 'Reverse pec deck'],
    ['face-pull', 'Face pull'],
    ['upright-row', 'Upright row'],
    ['cable-upright-row', 'Cable upright row'],
  ]),
  ...lib('arms', [
    ['barbell-curl', 'Barbell curl'],
    ['ez-bar-curl', 'EZ-bar curl'],
    ['db-curl', 'Dumbbell curl'],
    ['hammer-curl', 'Hammer curl'],
    ['incline-db-curl', 'Incline dumbbell curl'],
    ['preacher-curl', 'Preacher curl'],
    ['machine-preacher-curl', 'Machine preacher curl'],
    ['concentration-curl', 'Concentration curl'],
    ['cable-curl', 'Cable curl'],
    ['bayesian-curl', 'Bayesian cable curl'],
    ['spider-curl', 'Spider curl'],
    ['rope-hammer-curl', 'Rope hammer curl'],
    ['reverse-curl', 'Reverse curl'],
    ['wrist-curl', 'Wrist curl'],
    ['close-grip-bench', 'Close-grip bench press'],
    ['tricep-pushdown', 'Tricep pushdown'],
    ['rope-pushdown', 'Rope pushdown'],
    ['single-arm-pushdown', 'Single-arm pushdown'],
    ['overhead-cable-extension', 'Overhead cable extension'],
    ['db-overhead-extension', 'Dumbbell overhead extension'],
    ['skull-crusher', 'Skull crusher'],
    ['db-kickback', 'Dumbbell kickback'],
    ['machine-dip', 'Machine dip'],
    ['bench-dip', 'Bench dip'],
  ]),
  ...lib('legs', [
    ['squat', 'Squat'],
    ['front-squat', 'Front squat'],
    ['hack-squat', 'Hack squat'],
    ['smith-squat', 'Smith machine squat'],
    ['pendulum-squat', 'Pendulum squat'],
    ['goblet-squat', 'Goblet squat'],
    ['leg-press', 'Leg press'],
    ['bulgarian-split-squat', 'Bulgarian split squat'],
    ['db-lunge', 'Dumbbell lunge'],
    ['walking-lunge', 'Walking lunge'],
    ['step-up', 'Dumbbell step-up'],
    ['romanian-deadlift', 'Romanian deadlift'],
    ['db-rdl', 'Dumbbell Romanian deadlift'],
    ['sumo-deadlift', 'Sumo deadlift'],
    ['good-morning', 'Good morning'],
    ['leg-curl', 'Leg curl'],
    ['seated-leg-curl', 'Seated leg curl'],
    ['nordic-curl', 'Nordic curl'],
    ['leg-extension', 'Leg extension'],
    ['hip-thrust', 'Hip thrust'],
    ['glute-kickback', 'Cable glute kickback'],
    ['hip-abduction', 'Hip abduction machine'],
    ['hip-adduction', 'Hip adduction machine'],
    ['calf-raise', 'Calf raise'],
    ['seated-calf-raise', 'Seated calf raise'],
    ['leg-press-calf-raise', 'Leg press calf raise'],
  ]),
  ...lib('core', [
    ['cable-crunch', 'Cable crunch'],
    ['machine-crunch', 'Machine crunch'],
    ['crunch', 'Crunch'],
    ['decline-crunch', 'Decline crunch'],
    ['reverse-crunch', 'Reverse crunch'],
    ['bicycle-crunch', 'Bicycle crunch'],
    ['sit-up', 'Sit-up'],
    ['decline-sit-up', 'Decline sit-up'],
    ['hanging-leg-raise', 'Hanging leg raise'],
    ['hanging-knee-raise', 'Hanging knee raise'],
    ['captains-chair', 'Captain’s chair leg raise'],
    ['lying-leg-raise', 'Lying leg raise'],
    ['toes-to-bar', 'Toes to bar'],
    ['v-up', 'V-up'],
    ['ab-wheel', 'Ab wheel rollout'],
    ['russian-twist', 'Russian twist'],
    ['cable-woodchop', 'Cable woodchop'],
    ['pallof-press', 'Pallof press'],
    ['db-side-bend', 'Dumbbell side bend'],
    ['rotary-torso', 'Rotary torso machine'],
    ['landmine-rotation', 'Landmine rotation'],
    ['dragon-flag', 'Dragon flag'],
    ['dead-bug', 'Dead bug'],
  ]),
];

/**
 * A saved exercise list brought up to the current library: the library in its own order
 * (the saved copy of each, where there is one), then everything the user created. A
 * library entry whose name the user already created is left out rather than doubled.
 */
export function mergeLibrary(saved: readonly Exercise[]): Exercise[] {
  const byId = new Map(saved.map((e) => [e.id, e]));
  const libraryIds = new Set(EXERCISE_LIBRARY.map((e) => e.id));
  const own = saved.filter((e) => !libraryIds.has(e.id));
  const ownNames = new Set(own.map((e) => e.name.toLowerCase()));
  return [
    ...EXERCISE_LIBRARY.filter((e) => byId.has(e.id) || !ownNames.has(e.name.toLowerCase())).map(
      (e) => byId.get(e.id) ?? { ...e },
    ),
    ...own,
  ];
}

/** What a line may hold. Zero kilograms is allowed — pull-ups and dips are bodyweight. */
export const LIFT_LIMITS = {
  sets: { min: 1, max: 20 },
  reps: { min: 1, max: 100 },
  kg: { min: 0, max: 1000 },
} as const;

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** Whole sets and reps, kilograms to the quarter — plates do not come smaller. */
export function normalizeLift(sets: number, reps: number, kg: number) {
  const ok = (n: number) => Number.isFinite(n);
  return {
    sets: Math.round(clamp(ok(sets) ? sets : 1, LIFT_LIMITS.sets.min, LIFT_LIMITS.sets.max)),
    reps: Math.round(clamp(ok(reps) ? reps : 1, LIFT_LIMITS.reps.min, LIFT_LIMITS.reps.max)),
    kg: Math.round(clamp(ok(kg) ? kg : 0, LIFT_LIMITS.kg.min, LIFT_LIMITS.kg.max) * 4) / 4,
  };
}

/**
 * Estimated one-rep max, Epley: `kg × (1 + reps / 30)`.
 *
 * Lets a set of 8 and a set of 3 be compared on one scale. A single is taken as it is —
 * the formula would inflate it by a thirtieth — and anything past 12 reps is a poor
 * predictor, which is why the progress figure leads with the heaviest weight instead.
 */
export function e1rm(kg: number, reps: number): number {
  if (!(kg > 0) || !(reps > 0)) return 0;
  if (reps === 1) return kg;
  return Math.round(kg * (1 + reps / 30) * 10) / 10;
}

export const entryVolume = (e: LiftEntry): number => e.sets * e.reps * e.kg;

export const volumeOf = (entries: LiftEntry[]): number =>
  entries.reduce((sum, e) => sum + entryVolume(e), 0);

export const setsOf = (entries: LiftEntry[]): number => entries.reduce((sum, e) => sum + e.sets, 0);

export const liftsOn = (lifts: LiftMap, key: string): LiftEntry[] => lifts[key] ?? [];

/** A day's lines grouped by exercise, in the order each exercise was first logged. */
export function byExercise(entries: LiftEntry[]): { exerciseId: string; entries: LiftEntry[] }[] {
  const out: { exerciseId: string; entries: LiftEntry[] }[] = [];
  for (const e of entries) {
    const group = out.find((g) => g.exerciseId === e.exerciseId);
    if (group) group.entries.push(e);
    else out.push({ exerciseId: e.exerciseId, entries: [e] });
  }
  return out;
}

export type Session = {
  key: string;
  date: Date;
  entries: LiftEntry[];
  /** The heaviest weight moved for at least one rep. */
  topKg: number;
  bestE1rm: number;
  volume: number;
  sets: number;
};

/** Every day an exercise was trained, oldest first. */
export function sessionsOf(lifts: LiftMap, exerciseId: string): Session[] {
  return Object.keys(lifts)
    .sort()
    .flatMap((key) => {
      const entries = lifts[key].filter((e) => e.exerciseId === exerciseId);
      if (!entries.length) return [];
      return [
        {
          key,
          date: pkey(key),
          entries,
          topKg: Math.max(...entries.map((e) => e.kg)),
          bestE1rm: Math.max(...entries.map((e) => e1rm(e.kg, e.reps))),
          volume: volumeOf(entries),
          sets: setsOf(entries),
        },
      ];
    });
}

export type Progress = {
  sessions: number;
  first?: Session;
  latest?: Session;
  /** Heaviest weight ever, and when. */
  best?: { kg: number; key: string };
  /**
   * Latest top weight minus the first. Undefined with fewer than two sessions — "no
   * change" and "nothing to compare with" are different answers.
   */
  change?: number;
  /** The same, for the estimated one-rep max. */
  e1rmChange?: number;
};

export function progressOf(sessions: Session[]): Progress {
  if (!sessions.length) return { sessions: 0 };
  const first = sessions[0];
  const latest = sessions[sessions.length - 1];
  let best = { kg: first.topKg, key: first.key };
  for (const s of sessions) if (s.topKg > best.kg) best = { kg: s.topKg, key: s.key };
  const two = sessions.length > 1;
  return {
    sessions: sessions.length,
    first,
    latest,
    best,
    change: two ? latest.topKg - first.topKg : undefined,
    e1rmChange: two ? Math.round((latest.bestE1rm - first.bestE1rm) * 10) / 10 : undefined,
  };
}

/**
 * The last line logged for an exercise, to start the next one from. Beating last time is
 * the whole game, so the form opens on it rather than on zero.
 */
export function lastEntry(lifts: LiftMap, exerciseId: string): LiftEntry | undefined {
  const keys = Object.keys(lifts).sort();
  for (let i = keys.length - 1; i >= 0; i--) {
    const day = lifts[keys[i]];
    for (let j = day.length - 1; j >= 0; j--) if (day[j].exerciseId === exerciseId) return day[j];
  }
  return undefined;
}

/** The Monday-first week `today` is in: which days had any lifting. */
export function trainingWeek(lifts: LiftMap, today: Date): { key: string; trained: boolean }[] {
  const start = weekStart(today);
  return Array.from({ length: 7 }, (_, i) => {
    const key = dkey(addDays(start, i));
    return { key, trained: liftsOn(lifts, key).length > 0 };
  });
}

/**
 * A weight to two decimals — plates go to the quarter kilo, so `num` would show 50.25 as
 * 50.3.
 */
export const kgFigure = (kg: number): string =>
  kg.toLocaleString('en-US', { maximumFractionDigits: 2 });

/** Bodyweight, where a set has no load. */
export const BODYWEIGHT = 'BW';

/** `80 kg`, `82.5 kg`, or `BW` for a bodyweight line. */
export const kgLabel = (kg: number): string => (kg > 0 ? `${kgFigure(kg)} kg` : BODYWEIGHT);

/** `4 × 8 @ 80 kg`. */
export const entryLabel = (e: LiftEntry): string => `${e.sets} × ${e.reps} @ ${kgLabel(e.kg)}`;

/** `+12.5 kg`, `−2.5 kg`, `±0 kg` — a change, signed, with a real minus. */
export function signedKg(n: number): string {
  const r = Math.round(n * 100) / 100;
  if (r === 0) return '±0 kg';
  return `${r > 0 ? '+' : '−'}${kgFigure(Math.abs(r))} kg`;
}

/**
 * The range to plot a lift across, padded so a flat run is not drawn as a cliff. At least
 * a `minWindow`-kilogram window: a 2.5 kg jump should look like a step, not a wall.
 */
export function paddedBounds(values: number[], minWindow = 10): { min: number; max: number } {
  if (!values.length) return { min: 0, max: 1 };
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max(minWindow / 2, (hi - lo) * 0.2);
  return { min: Math.max(0, lo - pad), max: hi + pad };
}

// ── Set by set ─────────────────────────────────────────────────────────────

/** One set as it is shown: a row of weight and reps. */
export type SetRow = { entryId: string; kg: number; reps: number };

/**
 * Lines unrolled into single sets, in order. Saved workouts are one set per line; a line
 * of `3 × 8` from an older save still reads back as three rows.
 */
export function expandSets(entries: LiftEntry[]): SetRow[] {
  return entries.flatMap((e) =>
    Array.from({ length: Math.max(1, e.sets) }, () => ({ entryId: e.id, kg: e.kg, reps: e.reps })),
  );
}

/** `80 × 8`, or `BW × 12` for bodyweight. */
export const setLabel = (kg: number, reps: number): string =>
  `${kg > 0 ? kgFigure(kg) : BODYWEIGHT} × ${reps}`;

// ── The week, against the plan ─────────────────────────────────────────────
//
// The Gym hero used to lead with today's sets and kilos and the week's kilos; the owner
// found them meaningless. It now says how the week stands against the plan (the gym habit's
// days or count) and the latest lift that went heavier than ever. A count of weeks in a
// row on plan came and went: it read 0 for weeks at the start and said little.

/** How the week stands against the plan. `total` is null without one. */
export type WeekPlan = { done: number; total: number | null };

/**
 * The week (`trainingWeek`) against the gym plan: set weekdays (`days`, `getDay()`), else a
 * number a week (`perWeek`), else none. With set days, only training on them counts toward
 * the plan.
 */
export function weekPlan(
  week: readonly { key: string; trained: boolean }[],
  days: ReadonlySet<number>,
  perWeek: number | null,
): WeekPlan {
  const trained = week.filter((d) => d.trained).length;
  if (days.size) {
    const planned = week.filter((d) => days.has(pkey(d.key).getDay()));
    return { done: planned.filter((d) => d.trained).length, total: planned.length };
  }
  return { done: trained, total: perWeek || null };
}

/** Days with any lifting from `from` to `to`, both included (`YYYY-MM-DD`). */
export const trainedDays = (lifts: LiftMap, from: string, to: string): number =>
  Object.keys(lifts).filter((k) => k >= from && k <= to && lifts[k].length > 0).length;

/** A lift whose heaviest weight since `from` beat every day before it. */
export type NewBest = { exerciseId: string; kg: number; key: string };

/**
 * The lifts that went heavier than ever from `from` on, heaviest first. A lift trained for
 * the first time has nothing to beat, and a bodyweight set (0 kg) is not a weight.
 */
export function newBests(lifts: LiftMap, from: string): NewBest[] {
  const ids = new Set(Object.values(lifts).flatMap((day) => day.map((e) => e.exerciseId)));
  const out: NewBest[] = [];
  for (const id of ids) {
    const sessions = sessionsOf(lifts, id);
    const before = sessions.filter((s) => s.key < from);
    const since = sessions.filter((s) => s.key >= from);
    if (!before.length || !since.length) continue;
    const old = Math.max(...before.map((s) => s.topKg));
    const top = since.reduce((a, b) => (b.topKg > a.topKg ? b : a));
    if (top.topKg > 0 && top.topKg > old) out.push({ exerciseId: id, kg: top.topKg, key: top.key });
  }
  return out.sort((a, b) => b.kg - a.kg);
}

/**
 * The most recent day a lift went heavier than on every day before it, if one ever did;
 * the heavier of two on the same day. As `newBests`, a first session has nothing to beat.
 */
export function latestBest(lifts: LiftMap): NewBest | undefined {
  const ids = new Set(Object.values(lifts).flatMap((day) => day.map((e) => e.exerciseId)));
  let out: NewBest | undefined;
  for (const id of ids) {
    let top: number | null = null;
    for (const s of sessionsOf(lifts, id)) {
      if (top !== null && s.topKg > top && s.topKg > 0) {
        if (!out || s.key > out.key || (s.key === out.key && s.topKg > out.kg)) {
          out = { exerciseId: id, kg: s.topKg, key: s.key };
        }
      }
      top = top === null ? s.topKg : Math.max(top, s.topKg);
    }
  }
  return out;
}

// ── Workouts ───────────────────────────────────────────────────────────────

const byTime = (a: Workout, b: Workout): number =>
  a.date < b.date ? -1 : a.date > b.date ? 1 : a.savedAt - b.savedAt;

/**
 * Every saved set as a line, by day — the shape the stats, the week and progress read.
 * Derived, never stored: the saved workouts are the record.
 */
export function liftsOf(workouts: readonly Workout[]): LiftMap {
  const out: LiftMap = {};
  for (const w of [...workouts].sort(byTime)) {
    const day = (out[w.date] ??= []);
    w.exercises.forEach((ex, i) =>
      ex.sets.forEach((s, j) =>
        day.push({
          id: `${w.id}.${i}.${j}`,
          exerciseId: ex.exerciseId,
          sets: 1,
          reps: s.reps,
          kg: s.kg,
        }),
      ),
    );
  }
  return out;
}

/** A day's saved workouts, in the order they were saved. */
export const workoutsOn = (workouts: readonly Workout[], key: string): Workout[] =>
  workouts.filter((w) => w.date === key).sort(byTime);

/** The most recent saved workout, or the most recent one before `beforeKey`. */
export function lastWorkout(workouts: readonly Workout[], beforeKey?: string): Workout | undefined {
  return workouts
    .filter((w) => beforeKey === undefined || w.date < beforeKey)
    .sort(byTime)
    .pop();
}

export const workoutSets = (w: Pick<Workout, 'exercises'>): number =>
  w.exercises.reduce((n, e) => n + e.sets.length, 0);

export const workoutVolume = (w: Pick<Workout, 'exercises'>): number =>
  w.exercises.reduce((n, e) => n + e.sets.reduce((m, s) => m + s.kg * s.reps, 0), 0);

/**
 * Older saves logged sets straight into the day, with no workout around them. Each such
 * day becomes one saved workout, named after the plan it shares most exercises with.
 */
export function workoutsFromLifts(lifts: LiftMap, programs: Program[]): Workout[] {
  return Object.keys(lifts)
    .sort()
    .filter((key) => Array.isArray(lifts[key]) && lifts[key].length > 0)
    .map((key) => {
      const groups = byExercise(lifts[key]);
      return {
        id: `w-${key}`,
        date: key,
        name:
          matchProgram(
            programs,
            groups.map((g) => g.exerciseId),
          )?.name ?? 'Workout',
        exercises: groups.map((g) => ({
          exerciseId: g.exerciseId,
          sets: expandSets(g.entries).map(({ kg, reps }) => ({ kg, reps })),
        })),
        savedAt: pkey(key).getTime() + 18 * 3_600_000,
      };
    });
}

// ── Plans ──────────────────────────────────────────────────────────────────

/**
 * Which plan a set of exercises belongs to: the one sharing the most with it. Ties go to
 * the plan listed first; no overlap at all is no plan.
 */
export function matchProgram(programs: Program[], exerciseIds: string[]): Program | undefined {
  let best: Program | undefined;
  let score = 0;
  for (const p of programs) {
    const n = p.exerciseIds.filter((id) => exerciseIds.includes(id)).length;
    if (n > score) {
      best = p;
      score = n;
    }
  }
  return best;
}

/** The plan a workout was: the one with its name, else the one it shares most with. */
export function programOf(programs: Program[], w: Workout): Program | undefined {
  const name = w.name.toLowerCase();
  return (
    programs.find((p) => p.name.toLowerCase() === name) ??
    matchProgram(
      programs,
      w.exercises.map((e) => e.exerciseId),
    )
  );
}

/** The day a plan was last done, if it ever was. */
export function lastDone(
  programs: Program[],
  workouts: readonly Workout[],
  programId: string,
): string | undefined {
  return [...workouts]
    .sort(byTime)
    .reverse()
    .find((w) => programOf(programs, w)?.id === programId)?.date;
}

/**
 * Which plan comes next: the one after the last workout's, in the order the plans were
 * saved — Upper last time, so Lower now. With no history, or none that matches, the first.
 */
export function nextProgram(
  programs: Program[],
  workouts: readonly Workout[],
): Program | undefined {
  if (!programs.length) return undefined;
  const last = lastWorkout(workouts);
  const match = last ? programOf(programs, last) : undefined;
  if (!match) return programs[0];
  return programs[(programs.indexOf(match) + 1) % programs.length];
}

export type WorkoutTemplate = { name: string; exerciseIds: string[] };

/**
 * Ready-made workouts, offered when starting one, so a first plan is one press rather
 * than a form. Every exercise here is in the library. Saved once, a template is the
 * user's own plan and is offered by its name from then on.
 */
export const WORKOUT_TEMPLATES: readonly WorkoutTemplate[] = [
  {
    name: 'Upper',
    exerciseIds: [
      'bench-press',
      'barbell-row',
      'overhead-press',
      'lat-pulldown',
      'barbell-curl',
      'tricep-pushdown',
    ],
  },
  {
    name: 'Lower',
    exerciseIds: [
      'squat',
      'romanian-deadlift',
      'leg-press',
      'leg-curl',
      'calf-raise',
      'cable-crunch',
    ],
  },
  {
    name: 'Push',
    exerciseIds: [
      'bench-press',
      'incline-db-press',
      'overhead-press',
      'lateral-raise',
      'tricep-pushdown',
    ],
  },
  {
    name: 'Pull',
    exerciseIds: ['deadlift', 'barbell-row', 'lat-pulldown', 'face-pull', 'barbell-curl'],
  },
  {
    name: 'Legs',
    exerciseIds: ['squat', 'leg-press', 'romanian-deadlift', 'leg-curl', 'calf-raise'],
  },
  {
    name: 'Full body',
    exerciseIds: ['squat', 'bench-press', 'barbell-row', 'overhead-press', 'romanian-deadlift'],
  },
];

/** An exercise moved one place up or down a list; out of range changes nothing. */
export function moveItem<T>(list: readonly T[], index: number, by: -1 | 1): T[] {
  const to = index + by;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return [...list];
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

// ── The draft ──────────────────────────────────────────────────────────────

type MakeId = () => string;

/** A new workout, from a plan or from nothing: its exercises listed, no sets yet. */
export function newDraft(
  date: string,
  name: string,
  exerciseIds: string[],
  programId: string | null = null,
): WorkoutDraft {
  return {
    workoutId: null,
    programId,
    date,
    name: cleanName(name),
    exercises: [...new Set(exerciseIds)].map((exerciseId) => ({ exerciseId, sets: [] })),
  };
}

/** A saved workout, opened to be changed. */
export function draftFromWorkout(w: Workout, makeId: MakeId): WorkoutDraft {
  return {
    workoutId: w.id,
    programId: null,
    date: w.date,
    name: w.name,
    exercises: w.exercises.map((e) => ({
      exerciseId: e.exerciseId,
      sets: e.sets.map((s) => ({ id: makeId(), kg: s.kg, reps: s.reps })),
    })),
  };
}

/**
 * The draft with this exercise list, in this order. An exercise that stays keeps its
 * sets; a new one starts empty.
 */
export function withExercises(draft: WorkoutDraft, ids: string[]): WorkoutDraft {
  const had = new Map(draft.exercises.map((e) => [e.exerciseId, e]));
  return {
    ...draft,
    exercises: [...new Set(ids)].map((id) => had.get(id) ?? { exerciseId: id, sets: [] }),
  };
}

const cleanSet = (kg: number, reps: number): WorkoutSet => {
  const n = normalizeLift(1, reps, kg);
  return { kg: n.kg, reps: n.reps };
};

function mapExercise(
  draft: WorkoutDraft,
  exerciseId: string,
  fn: (e: WorkoutDraft['exercises'][number]) => WorkoutDraft['exercises'][number],
): WorkoutDraft {
  return {
    ...draft,
    exercises: draft.exercises.map((e) => (e.exerciseId === exerciseId ? fn(e) : e)),
  };
}

/** A set added after the exercise's last one, weight and reps cleaned like any line. */
export const addDraftSet = (draft: WorkoutDraft, exerciseId: string, set: DraftSet): WorkoutDraft =>
  mapExercise(draft, exerciseId, (e) => ({
    ...e,
    sets: [...e.sets, { id: set.id, ...cleanSet(set.kg, set.reps) }],
  }));

export const updateDraftSet = (
  draft: WorkoutDraft,
  exerciseId: string,
  setId: string,
  patch: Partial<WorkoutSet>,
): WorkoutDraft =>
  mapExercise(draft, exerciseId, (e) => ({
    ...e,
    sets: e.sets.map((s) =>
      s.id === setId ? { id: s.id, ...cleanSet(patch.kg ?? s.kg, patch.reps ?? s.reps) } : s,
    ),
  }));

export const removeDraftSet = (
  draft: WorkoutDraft,
  exerciseId: string,
  setId: string,
): WorkoutDraft =>
  mapExercise(draft, exerciseId, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== setId) }));

export type Commit = {
  workouts: Workout[];
  programs: Program[];
  /** What was recorded — null when there were no sets to record. */
  workout: Workout | null;
};

/**
 * Saving a draft.
 *
 * The workout keeps only the exercises that have sets: a planned lift that was skipped is
 * not part of what was done. The plan — for a new workout only — takes the whole list,
 * skipped lifts included, because that list is what the next "Upper" should load. It is
 * found by name first, so renaming the title to another plan's name updates that plan,
 * then by the plan the draft was started from; failing both, a new plan is saved.
 *
 * Editing a saved workout leaves the plans alone: the workout holds only what was done
 * that day, and copying it back would quietly shrink the plan.
 *
 * A new workout with no sets saves its plan and records nothing. An edit left with no
 * sets removes the workout.
 */
export function commitDraft(
  draft: WorkoutDraft,
  workouts: Workout[],
  programs: Program[],
  { now, makeId }: { now: number; makeId: MakeId },
): Commit {
  const name = cleanName(draft.name) || 'Workout';
  const exercises = draft.exercises
    .filter((e) => e.sets.length > 0)
    .map((e) => ({
      exerciseId: e.exerciseId,
      sets: e.sets.map(({ kg, reps }) => ({ kg, reps })),
    }));

  if (draft.workoutId) {
    const id = draft.workoutId;
    const old = workouts.find((w) => w.id === id);
    if (!exercises.length) {
      return { workouts: workouts.filter((w) => w.id !== id), programs, workout: null };
    }
    const workout: Workout = {
      id,
      date: draft.date,
      name,
      exercises,
      savedAt: old?.savedAt ?? now,
    };
    return {
      workouts: old ? workouts.map((w) => (w.id === id ? workout : w)) : [...workouts, workout],
      programs,
      workout,
    };
  }

  const ids = draft.exercises.map((e) => e.exerciseId);
  const lower = name.toLowerCase();
  const plan =
    programs.find((p) => p.name.toLowerCase() === lower) ??
    programs.find((p) => p.id === draft.programId);
  const nextPrograms = !ids.length
    ? programs
    : plan
      ? programs.map((p) => (p.id === plan.id ? { ...p, name, exerciseIds: ids } : p))
      : [...programs, { id: makeId(), name, exerciseIds: ids }];

  const workout: Workout | null = exercises.length
    ? { id: makeId(), date: draft.date, name, exercises, savedAt: now }
    : null;
  return {
    workouts: workout ? [...workouts, workout] : workouts,
    programs: nextPrograms,
    workout,
  };
}

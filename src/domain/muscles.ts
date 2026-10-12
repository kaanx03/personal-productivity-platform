import { dkey } from './dates';
import { weekStart } from './focus';
import type { Exercise, LiftMap, Muscle } from './types';

/**
 * Which muscles the training worked — the data behind the body map on the Gym page.
 *
 * The exercise library groups lifts by six broad muscles (chest, back, shoulders, arms,
 * legs, core); the map draws eighteen. Each library exercise names the muscles it trains
 * as a lifter would — the main one or two, and those that help — and an exercise of your
 * own is read from its name and its group. A set counts in full for a main muscle and as
 * half for a helping one, so a week of bench presses lights the chest, and the triceps and
 * shoulders a step less.
 */

/** The muscles the map can shade, head to toe — also the order any list of them takes. */
export const BODY_MUSCLES = [
  'trapezius',
  'deltoids',
  'chest',
  'serratus',
  'upper-back',
  'biceps',
  'triceps',
  'forearm',
  'abs',
  'obliques',
  'lower-back',
  'gluteal',
  'hip-flexors',
  'quadriceps',
  'hamstring',
  'adductors',
  'calves',
  'tibialis',
] as const;

export type BodyMuscle = (typeof BODY_MUSCLES)[number];

/** Parts of the drawing that carry no load: drawn as the silhouette, never shaded. */
export const SILHOUETTE = ['head', 'hair', 'neck', 'hands', 'feet', 'knees', 'ankles'] as const;

export type Worked = { main: BodyMuscle[]; helping: BodyMuscle[] };

const w = (main: BodyMuscle[], helping: BodyMuscle[] = []): Worked => ({ main, helping });

const PRESS = w(['chest'], ['triceps', 'deltoids']);
const INCLINE = w(['chest', 'deltoids'], ['triceps']);
const FLY = w(['chest'], ['deltoids']);
const ROW = w(['upper-back'], ['biceps', 'deltoids', 'forearm']);
const PULL = w(['upper-back'], ['biceps', 'forearm']);
const OVERHEAD = w(['deltoids'], ['triceps', 'trapezius']);
const LATERAL = w(['deltoids'], ['trapezius']);
const REAR = w(['deltoids'], ['upper-back']);
const CURL = w(['biceps'], ['forearm']);
const HAMMER = w(['biceps', 'forearm']);
const TRICEPS = w(['triceps']);
const SQUAT = w(['quadriceps', 'gluteal'], ['adductors', 'hamstring']);
const HINGE = w(['hamstring', 'gluteal'], ['lower-back']);
const CRUNCH = w(['abs']);
const RAISE = w(['abs'], ['hip-flexors']);
const TWIST = w(['obliques'], ['abs']);

/** The library, exercise by exercise (ids from `EXERCISE_LIBRARY`). */
export const EXERCISE_MUSCLES: Readonly<Record<string, Worked>> = {
  // Chest
  'bench-press': PRESS,
  'decline-bench-press': PRESS,
  'db-bench-press': PRESS,
  'decline-db-press': PRESS,
  'db-floor-press': PRESS,
  'machine-chest-press': PRESS,
  'decline-machine-press': PRESS,
  'smith-bench-press': PRESS,
  'svend-press': PRESS,
  'incline-bench-press': INCLINE,
  'incline-db-press': INCLINE,
  'incline-machine-press': INCLINE,
  'smith-incline-press': INCLINE,
  'db-fly': FLY,
  'incline-db-fly': FLY,
  'chest-fly': FLY,
  'low-cable-fly': FLY,
  'high-cable-fly': FLY,
  'pec-deck': FLY,
  dips: w(['chest', 'triceps'], ['deltoids']),
  'push-up': w(['chest'], ['triceps', 'deltoids', 'abs']),
  'db-pullover': w(['chest', 'upper-back'], ['triceps', 'serratus']),
  // Back
  deadlift: w(
    ['hamstring', 'gluteal', 'lower-back'],
    ['upper-back', 'trapezius', 'quadriceps', 'forearm'],
  ),
  'barbell-row': w(['upper-back'], ['biceps', 'deltoids', 'lower-back', 'forearm']),
  'pendlay-row': w(['upper-back'], ['biceps', 'deltoids', 'lower-back', 'forearm']),
  'db-row': ROW,
  'chest-supported-row': ROW,
  't-bar-row': ROW,
  'seal-row': ROW,
  'meadows-row': ROW,
  'seated-row': ROW,
  'machine-row': ROW,
  'machine-high-row': ROW,
  'inverted-row': ROW,
  'pull-up': PULL,
  'assisted-pull-up': PULL,
  'lat-pulldown': PULL,
  'close-grip-pulldown': PULL,
  'single-arm-pulldown': PULL,
  'chin-up': w(['upper-back', 'biceps'], ['forearm']),
  'straight-arm-pulldown': w(['upper-back'], ['triceps']),
  'rack-pull': w(['lower-back', 'upper-back', 'trapezius'], ['gluteal', 'hamstring', 'forearm']),
  'back-extension': w(['lower-back'], ['gluteal', 'hamstring']),
  'barbell-shrug': w(['trapezius'], ['forearm']),
  'db-shrug': w(['trapezius'], ['forearm']),
  // Shoulders
  'overhead-press': OVERHEAD,
  'push-press': w(['deltoids'], ['triceps', 'trapezius', 'quadriceps']),
  'seated-db-press': OVERHEAD,
  'standing-db-press': OVERHEAD,
  'arnold-press': OVERHEAD,
  'machine-shoulder-press': OVERHEAD,
  'smith-shoulder-press': OVERHEAD,
  'landmine-press': w(['deltoids', 'chest'], ['triceps']),
  'z-press': w(['deltoids'], ['triceps', 'trapezius', 'abs']),
  'lateral-raise': LATERAL,
  'seated-lateral-raise': LATERAL,
  'cable-lateral-raise': LATERAL,
  'machine-lateral-raise': LATERAL,
  'front-raise': w(['deltoids']),
  'cable-front-raise': w(['deltoids']),
  'plate-front-raise': w(['deltoids']),
  'rear-delt-fly': REAR,
  'cable-rear-delt-fly': REAR,
  'reverse-pec-deck': REAR,
  'face-pull': w(['deltoids', 'upper-back'], ['trapezius']),
  'upright-row': w(['deltoids', 'trapezius'], ['biceps']),
  'cable-upright-row': w(['deltoids', 'trapezius'], ['biceps']),
  // Arms
  'barbell-curl': CURL,
  'ez-bar-curl': CURL,
  'db-curl': CURL,
  'incline-db-curl': CURL,
  'preacher-curl': CURL,
  'machine-preacher-curl': CURL,
  'concentration-curl': CURL,
  'cable-curl': CURL,
  'bayesian-curl': CURL,
  'spider-curl': CURL,
  'hammer-curl': HAMMER,
  'rope-hammer-curl': HAMMER,
  'reverse-curl': HAMMER,
  'wrist-curl': w(['forearm']),
  'close-grip-bench': w(['triceps'], ['chest', 'deltoids']),
  'tricep-pushdown': TRICEPS,
  'rope-pushdown': TRICEPS,
  'single-arm-pushdown': TRICEPS,
  'overhead-cable-extension': TRICEPS,
  'db-overhead-extension': TRICEPS,
  'skull-crusher': TRICEPS,
  'db-kickback': TRICEPS,
  'machine-dip': w(['triceps'], ['chest', 'deltoids']),
  'bench-dip': w(['triceps'], ['chest', 'deltoids']),
  // Legs
  squat: SQUAT,
  'front-squat': SQUAT,
  'hack-squat': SQUAT,
  'smith-squat': SQUAT,
  'pendulum-squat': SQUAT,
  'goblet-squat': SQUAT,
  'leg-press': SQUAT,
  'bulgarian-split-squat': SQUAT,
  'db-lunge': SQUAT,
  'walking-lunge': SQUAT,
  'step-up': SQUAT,
  'romanian-deadlift': HINGE,
  'db-rdl': HINGE,
  'good-morning': HINGE,
  'sumo-deadlift': w(
    ['gluteal', 'quadriceps', 'adductors', 'hamstring'],
    ['lower-back', 'trapezius'],
  ),
  'leg-curl': w(['hamstring'], ['calves']),
  'seated-leg-curl': w(['hamstring'], ['calves']),
  'nordic-curl': w(['hamstring'], ['calves']),
  'leg-extension': w(['quadriceps']),
  'hip-thrust': w(['gluteal'], ['hamstring']),
  'glute-kickback': w(['gluteal'], ['hamstring']),
  'hip-abduction': w(['gluteal']),
  'hip-adduction': w(['adductors']),
  'calf-raise': w(['calves']),
  'seated-calf-raise': w(['calves']),
  'leg-press-calf-raise': w(['calves']),
  // Core
  'cable-crunch': CRUNCH,
  'machine-crunch': CRUNCH,
  crunch: CRUNCH,
  'decline-crunch': CRUNCH,
  'reverse-crunch': RAISE,
  'bicycle-crunch': w(['abs', 'obliques']),
  'sit-up': RAISE,
  'decline-sit-up': RAISE,
  'hanging-leg-raise': w(['abs'], ['hip-flexors', 'forearm']),
  'hanging-knee-raise': w(['abs'], ['hip-flexors', 'forearm']),
  'captains-chair': RAISE,
  'lying-leg-raise': RAISE,
  'toes-to-bar': w(['abs'], ['hip-flexors', 'forearm']),
  'v-up': RAISE,
  'ab-wheel': w(['abs'], ['upper-back', 'serratus']),
  'russian-twist': TWIST,
  'cable-woodchop': TWIST,
  'pallof-press': w(['obliques', 'abs']),
  'db-side-bend': TWIST,
  'rotary-torso': TWIST,
  'landmine-rotation': TWIST,
  'dragon-flag': RAISE,
  'dead-bug': CRUNCH,
};

/**
 * An exercise of your own, read from its name within its group — "Cable kickback" in arms
 * is triceps, "Single-leg curl" in legs is hamstrings. A name that says nothing more gives
 * the group's own main muscle.
 */
function fromName(name: string, group: Muscle): Worked {
  const n = name.toLowerCase();
  const has = (re: RegExp) => re.test(n);
  switch (group) {
    case 'chest':
      return has(/fly|flye|pec deck|crossover/) ? FLY : has(/incline/) ? INCLINE : PRESS;
    case 'back':
      if (has(/shrug/)) return w(['trapezius'], ['forearm']);
      if (has(/deadlift|rack pull/)) return EXERCISE_MUSCLES.deadlift;
      if (has(/extension|hyper|good morning/)) return EXERCISE_MUSCLES['back-extension'];
      return has(/pull|chin|lat/) ? PULL : ROW;
    case 'shoulders':
      if (has(/rear|reverse|face pull/)) return REAR;
      if (has(/lateral|side/)) return LATERAL;
      if (has(/shrug/)) return w(['trapezius']);
      return has(/raise/) ? w(['deltoids']) : OVERHEAD;
    case 'arms':
      if (has(/wrist|grip|forearm/)) return w(['forearm']);
      if (has(/tricep|pushdown|push-down|extension|skull|kickback|dip|close.grip/)) return TRICEPS;
      if (has(/hammer|reverse/)) return HAMMER;
      return CURL;
    case 'legs':
      if (has(/calf|calves/)) return w(['calves']);
      if (has(/adduct/)) return w(['adductors']);
      if (has(/abduct|glute|hip thrust|bridge|kickback/)) return w(['gluteal'], ['hamstring']);
      if (has(/curl|nordic/)) return w(['hamstring']);
      if (has(/deadlift|rdl|romanian|good morning|hinge/)) return HINGE;
      if (has(/extension/)) return w(['quadriceps']);
      if (has(/tibialis|toe raise|shin/)) return w(['tibialis']);
      return SQUAT;
    case 'core':
      return has(/twist|side|oblique|woodchop|wood chop|rotation|pallof/) ? TWIST : CRUNCH;
  }
}

/** The muscles an exercise works: the library's own list, or read from its name. */
export const musclesOf = (ex: Pick<Exercise, 'id' | 'name' | 'muscle'>): Worked =>
  EXERCISE_MUSCLES[ex.id] ?? fromName(ex.name, ex.muscle);

/**
 * Daily, weekly, monthly, as the owner asked (October 2026); it was this week, 30 days,
 * 90 days and ever. The week is the calendar week, so the month is the calendar month.
 */
export const MUSCLE_PERIODS = ['day', 'week', 'month'] as const;
export type MusclePeriod = (typeof MUSCLE_PERIODS)[number];

/** The first day of a period ending today: today, this week from Monday, this month. */
export function periodStart(period: MusclePeriod, today: Date): string {
  if (period === 'day') return dkey(today);
  if (period === 'week') return dkey(weekStart(today));
  return dkey(new Date(today.getFullYear(), today.getMonth(), 1));
}

export type MuscleLoad = Partial<Record<BodyMuscle, number>>;

/**
 * Sets per muscle from `from` (inclusive; null for ever) to `to`: a full set for each
 * main muscle of the exercise, half for each helping one. A set of an exercise no longer
 * in the list is left out — there is nothing to say what it worked.
 */
export function muscleLoad(
  lifts: LiftMap,
  exercises: readonly Exercise[],
  from: string | null,
  to: string,
): MuscleLoad {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const out: MuscleLoad = {};
  for (const [day, entries] of Object.entries(lifts)) {
    if ((from && day < from) || day > to) continue;
    for (const entry of entries) {
      const ex = byId.get(entry.exerciseId);
      if (!ex || !(entry.sets > 0)) continue;
      const { main, helping } = musclesOf(ex);
      for (const m of main) out[m] = (out[m] ?? 0) + entry.sets;
      for (const m of helping) if (!main.includes(m)) out[m] = (out[m] ?? 0) + entry.sets / 2;
    }
  }
  return out;
}

/** How deep a worked muscle is shaded: 1 a little, 3 the most this period. */
export type MuscleLevel = 1 | 2 | 3;

/**
 * Each worked muscle's shade, against the most-worked one of the period — the map shows
 * the balance between muscles, so the busiest is always the deepest and a muscle with no
 * sets is not shaded at all.
 */
export function muscleLevels(load: MuscleLoad): Partial<Record<BodyMuscle, MuscleLevel>> {
  const top = Math.max(0, ...Object.values(load).map((v) => v ?? 0));
  const out: Partial<Record<BodyMuscle, MuscleLevel>> = {};
  if (!(top > 0)) return out;
  for (const m of BODY_MUSCLES) {
    const v = load[m] ?? 0;
    if (v > 0) out[m] = Math.max(1, Math.min(3, Math.ceil((3 * v) / top))) as MuscleLevel;
  }
  return out;
}

/** The worked muscles, most sets first — what the map says in words under the figures. */
export function rankedMuscles(load: MuscleLoad): { muscle: BodyMuscle; sets: number }[] {
  return BODY_MUSCLES.filter((m) => (load[m] ?? 0) > 0)
    .map((m) => ({ muscle: m, sets: load[m]! }))
    .sort((a, b) => b.sets - a.sets);
}

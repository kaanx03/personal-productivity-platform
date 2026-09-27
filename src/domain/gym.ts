import { addDays, dkey, pkey } from './dates';
import { weekStart } from './focus';
import type { Exercise, LiftEntry, LiftMap, Muscle } from './types';

/**
 * Lifting: what was moved, and whether it is going up.
 *
 * Not a habit and not on the ramp. A heavier bench is progress, but not toward a goal the
 * app knows about, so the numbers are stated — "+12.5 kg since 3 Aug" — and never
 * coloured.
 */

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  arms: 'Arms',
  legs: 'Legs',
  core: 'Core',
};

/**
 * The starting library. Ids are stable slugs so history survives a rename of the label,
 * and so a wipe that restores the library points old backups at the same lifts.
 */
export const EXERCISE_LIBRARY: readonly Exercise[] = [
  { id: 'bench-press', name: 'Bench press', muscle: 'chest' },
  { id: 'incline-db-press', name: 'Incline dumbbell press', muscle: 'chest' },
  { id: 'chest-fly', name: 'Cable fly', muscle: 'chest' },
  { id: 'dips', name: 'Dips', muscle: 'chest' },
  { id: 'deadlift', name: 'Deadlift', muscle: 'back' },
  { id: 'barbell-row', name: 'Barbell row', muscle: 'back' },
  { id: 'pull-up', name: 'Pull-up', muscle: 'back' },
  { id: 'lat-pulldown', name: 'Lat pulldown', muscle: 'back' },
  { id: 'seated-row', name: 'Seated cable row', muscle: 'back' },
  { id: 'overhead-press', name: 'Overhead press', muscle: 'shoulders' },
  { id: 'lateral-raise', name: 'Lateral raise', muscle: 'shoulders' },
  { id: 'face-pull', name: 'Face pull', muscle: 'shoulders' },
  { id: 'barbell-curl', name: 'Barbell curl', muscle: 'arms' },
  { id: 'hammer-curl', name: 'Hammer curl', muscle: 'arms' },
  { id: 'tricep-pushdown', name: 'Tricep pushdown', muscle: 'arms' },
  { id: 'skull-crusher', name: 'Skull crusher', muscle: 'arms' },
  { id: 'squat', name: 'Squat', muscle: 'legs' },
  { id: 'leg-press', name: 'Leg press', muscle: 'legs' },
  { id: 'romanian-deadlift', name: 'Romanian deadlift', muscle: 'legs' },
  { id: 'leg-curl', name: 'Leg curl', muscle: 'legs' },
  { id: 'leg-extension', name: 'Leg extension', muscle: 'legs' },
  { id: 'calf-raise', name: 'Calf raise', muscle: 'legs' },
  { id: 'hip-thrust', name: 'Hip thrust', muscle: 'legs' },
  { id: 'cable-crunch', name: 'Cable crunch', muscle: 'core' },
  { id: 'hanging-leg-raise', name: 'Hanging leg raise', muscle: 'core' },
];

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

/** `80 kg`, `82.5 kg`, or `BW` for a bodyweight line. */
export const kgLabel = (kg: number): string =>
  kg > 0 ? `${kg.toLocaleString('en-US', { maximumFractionDigits: 2 })} kg` : 'BW';

/** `4 × 8 @ 80 kg`. */
export const entryLabel = (e: LiftEntry): string => `${e.sets} × ${e.reps} @ ${kgLabel(e.kg)}`;

/** `+12.5 kg`, `−2.5 kg`, `±0 kg` — a change, signed, with a real minus. */
export function signedKg(n: number): string {
  const r = Math.round(n * 100) / 100;
  if (r === 0) return '±0 kg';
  const abs = Math.abs(r).toLocaleString('en-US', { maximumFractionDigits: 2 });
  return `${r > 0 ? '+' : '−'}${abs} kg`;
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

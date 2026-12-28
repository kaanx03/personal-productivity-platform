import { mergeLibrary, workoutsFromLifts } from '../domain/gym';
import { normalizeMeditation } from '../domain/meditation';
import { normalizePrefs } from '../domain/prefs';
import {
  normalizeCurrency,
  normalizeCycle,
  normalizeGoals,
  normalizeProfile,
  normalizeQuitResets,
  normalizeQuits,
  normalizeSections,
} from '../domain/profile';
import { normalizeSteps } from '../domain/steps';
import { studiedTopic } from '../domain/study';
import {
  CATEGORIES,
  type AppState,
  type Habit,
  type LiftMap,
  type Workout,
  type WorkoutDraft,
} from '../domain/types';
import { emptyState } from './seed';

/**
 * A record read back, made whole: from the SQLite file, from the account, from a copy, or
 * from an older version's save. Apart from the store (`useAppStore`), so what reads a record
 * (`db/rows.ts`, `db/boot.ts`) does not have to load the store to do it.
 */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** Every exercise a list of sets — the workout card maps over both without asking. */
const hasExercises = (v: Record<string, unknown>): boolean =>
  Array.isArray(v.exercises) &&
  v.exercises.every(
    (e: unknown) => isRecord(e) && typeof e.exerciseId === 'string' && Array.isArray(e.sets),
  );

const isWorkout = (v: unknown): v is Workout =>
  isRecord(v) &&
  typeof v.id === 'string' &&
  typeof v.date === 'string' &&
  typeof v.name === 'string' &&
  hasExercises(v);

const isDraft = (v: unknown): v is WorkoutDraft =>
  isRecord(v) && typeof v.date === 'string' && typeof v.name === 'string' && hasExercises(v);

/**
 * A habit whose photograph the app no longer has takes the plain one. A habit that needs
 * nothing keeps its own object, so what did not change is not written again.
 */
const withPhoto = (h: Habit): Habit =>
  (CATEGORIES as readonly string[]).includes(h.category) ? h : { ...h, category: 'default' };

/**
 * Whatever came back from storage, made whole.
 *
 * Every field added after the first save is filled with its empty value, so an older save
 * reads back with no history for it rather than crashing on `undefined`. Anything that is
 * not the right shape at all starts clean.
 */
export function normalizeState(raw: unknown): AppState {
  const base = emptyState();
  if (!raw || typeof raw !== 'object') return base;
  const s = raw as Partial<AppState>;
  const obj = <T>(v: T | undefined, fallback: T): T =>
    v && typeof v === 'object' && !Array.isArray(v) ? v : fallback;
  const arr = <T>(v: T[] | undefined, fallback: T[]): T[] => (Array.isArray(v) ? v : fallback);
  const programs = arr(s.programs, base.programs);
  const topics = arr(s.topics, base.topics);
  // Before workouts were saved as a whole, sets went straight into `lifts[day]`.
  const lifts = (raw as { lifts?: LiftMap }).lifts;
  return {
    v: 3,
    sample: Boolean(s.sample),
    habits: arr(s.habits, base.habits).map(withPhoto),
    logs: obj(s.logs, base.logs),
    focus: obj(s.focus, base.focus),
    meals: obj(s.meals, base.meals),
    weights: obj(s.weights, base.weights),
    burned: obj(s.burned, base.burned),
    topics,
    activeTopic: studiedTopic(topics, s.activeTopic),
    // An older save has no exercises at all and gets the library; one with an older
    // library gets what has been added to it since.
    exercises: arr(s.exercises, []).length ? mergeLibrary(s.exercises!) : base.exercises,
    programs,
    workouts: Array.isArray(s.workouts)
      ? s.workouts.filter(isWorkout)
      : workoutsFromLifts(obj(lifts, {}), programs),
    workoutDraft: isDraft(s.workoutDraft) ? s.workoutDraft : null,
    days: obj(s.days, base.days),
    since:
      typeof s.since === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.since) ? s.since : base.since,
    lastBackup: typeof s.lastBackup === 'number' ? s.lastBackup : null,
    profile: normalizeProfile(s.profile),
    sections: normalizeSections(s.sections),
    goals: normalizeGoals(s.goals),
    currency: normalizeCurrency(s.currency),
    cycle: normalizeCycle(s.cycle),
    quits: normalizeQuits(s.quits),
    quitResets: normalizeQuitResets(s.quitResets),
    steps: normalizeSteps(s.steps),
    meditation: normalizeMeditation(s.meditation),
    prefs: normalizePrefs(s.prefs),
  };
}

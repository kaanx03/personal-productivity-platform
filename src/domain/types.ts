/** `check` is done/not done; `count` accumulates toward a numeric target. */
export type HabitType = 'check' | 'count';

/** JS `getDay()` index: 0 = Sunday … 6 = Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Category key — also the background image's file name.
 *
 * Every key here has a photograph in `src/assets/backgrounds/categories`, produced by
 * `pnpm images`. Adding a key without adding its image falls back to `default`.
 */
export const CATEGORIES = [
  'run',
  'steps',
  'strength',
  'cycle',
  'stretch',
  'studying',
  'focus',
  'reading',
  'journal',
  'meditate',
  'sleep',
  'water',
  'nutrition',
  'default',
] as const;

export type HabitCategory = (typeof CATEGORIES)[number];

export type Habit = {
  id: string;
  name: string;
  type: HabitType;
  /** Always 1 for `check` habits. */
  target: number;
  /** Empty for `check` habits. */
  unit: string;
  /** How much one press of the stepper moves the value. */
  step: number;
  /** Which weekdays this habit is scheduled on. */
  days: Weekday[];
  /** `YYYY-MM-DD`. Days before this do not count against the habit. */
  created: string;
  /** Picks the card's photograph. */
  category: HabitCategory;
  /**
   * "Times a week, any days": the habit wants this many done days in each Monday-first week
   * and does not mind which. `days` is then all seven. Absent for a habit on set days.
   */
  perWeek?: number;
  /** Off the wall and out of the day's count, with its history kept. Restored from Settings. */
  archived?: boolean;
};

/** `logs[dateKey][habitId] = value`. */
export type LogMap = Record<string, Record<string, number>>;

/** `focus[dateKey] = minutes`. Focus-timer time, not habit progress. */
export type FocusMap = Record<string, number>;


/** One thing eaten. The label is free text; an empty one is fine and common. */
export type MealEntry = { id: string; label: string; kcal: number };

/** `meals[dateKey] = [...]`, in the order they were added. */
export type MealMap = Record<string, MealEntry[]>;

/** `weights[dateKey] = kilograms`. One reading per day; a second one replaces it. */
export type WeightMap = Record<string, number>;

/** A day's calories burned — a workout, a walk. Same shape as a meal, counted the other way. */
export type BurnEntry = { id: string; label: string; kcal: number };

/** `burned[dateKey] = [...]`. */
export type BurnMap = Record<string, BurnEntry[]>;


  'tarawih',
  'nafl',
] as const;







// ── Study ────────────────────────────────────────────────────────────────

export type TopicStatus = 'todo' | 'doing' | 'done';

/**
 * Something being studied, under a subject ("Java" → "Generics"). Focus minutes are
 * credited to the active topic as well as to the day.
 */
export type Topic = {
  id: string;
  subject: string;
  name: string;
  status: TopicStatus;
  /** Focus-timer minutes spent on it. */
  minutes: number;
  created: string;
  /** `YYYY-MM-DD` it was marked done. */
  doneOn?: string;
};

// ── Gym ──────────────────────────────────────────────────────────────────

export const MUSCLES = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core'] as const;
export type Muscle = (typeof MUSCLES)[number];

export type Exercise = { id: string; name: string; muscle: Muscle };

/**
 * A saved workout plan — "Upper", "Legs" — and its exercises, in order. Starting a workout
 * with this name loads the list; saving a new one under this name updates it.
 */
export type Program = { id: string; name: string; exerciseIds: string[] };

/** One set: weight and reps. Zero kilograms is a bodyweight set. */
export type WorkoutSet = { kg: number; reps: number };

/** An exercise in a workout, with its sets in the order they were done. */
export type WorkoutExercise = { exerciseId: string; sets: WorkoutSet[] };

/**
 * A saved workout: its title, the day it was done, and every set in it. Only saved
 * workouts count — the week, the stats and progress are all read from these.
 */
export type Workout = {
  id: string;
  /** `YYYY-MM-DD`. */
  date: string;
  name: string;
  exercises: WorkoutExercise[];
  savedAt: number;
};

/** A set in the draft carries an id, so removing one leaves the others where they are. */
export type DraftSet = WorkoutSet & { id: string };

/**
 * The workout being entered, or a saved one being edited. Persisted with everything else:
 * a set typed in at the gym must survive a change of page or a closed window. Nothing in
 * it counts until it is saved.
 */
export type WorkoutDraft = {
  /** The saved workout this edits; null for a new one. */
  workoutId: string | null;
  /** The plan it was started from, which takes its exercise list on save. */
  programId: string | null;
  date: string;
  name: string;
  exercises: { exerciseId: string; sets: DraftSet[] }[];
};

/**
 * One set as a line: `sets × reps @ kg`. Derived from saved workouts (`liftsOf`), always
 * one set per line now; older saves logged `3 × 8` lines, which `expandSets` unrolls.
 */
export type LiftEntry = { id: string; exerciseId: string; sets: number; reps: number; kg: number };

/** `lifts[dateKey] = [...]`, in the order logged. */
export type LiftMap = Record<string, LiftEntry[]>;

// ── The day itself ───────────────────────────────────────────────────────

export type DayRating = 1 | 2 | 3 | 4 | 5;



/**
 */
};

/** How the day went, 1–5, and the journal written when it was closed. */
export type DayEntry = { rating: DayRating; text: string; closedAt: number };

/** `days[dateKey] = { rating, text }`. */
export type DayMap = Record<string, DayEntry>;

/**
 * The whole persisted state.
 *
 * Everything after `weights` was added later. Each is additive — state saved without one
 * reads back empty rather than failing — so the version has not moved.
 */
export type AppState = {
  v: number;
  sample?: boolean;
  habits: Habit[];
  logs: LogMap;
  focus: FocusMap;
  meals: MealMap;
  weights: WeightMap;
  burned: BurnMap;
  topics: Topic[];
  /** The topic focus minutes are currently credited to, if any. */
  activeTopic: string | null;
  exercises: Exercise[];
  programs: Program[];
  workouts: Workout[];
  workoutDraft: WorkoutDraft | null;
  days: DayMap;
  /**
   * The first day this app was used. Journals are only ever asked for from here on — a
   * fresh install must not demand an entry for the day before it existed.
   */
  since: string;
  lastBackup: number | null;
};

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

/** A named routine — "Push", "Legs" — and the exercises in it, in order. */
export type Program = { id: string; name: string; exerciseIds: string[] };

/**
 * One line of a workout: `sets × reps @ kg`. Several lines for one exercise on one day are
 * fine — a heavy top set and lighter back-off sets are two lines.
 */
export type LiftEntry = { id: string; exerciseId: string; sets: number; reps: number; kg: number };

/** `lifts[dateKey] = [...]`, in the order logged. */
export type LiftMap = Record<string, LiftEntry[]>;

// ── The day itself ───────────────────────────────────────────────────────

export type DayRating = 1 | 2 | 3 | 4 | 5;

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
  lifts: LiftMap;
  days: DayMap;
  /**
   * The first day this app was used. Journals are only ever asked for from here on — a
   * fresh install must not demand an entry for the day before it existed.
   */
  since: string;
  lastBackup: number | null;
};

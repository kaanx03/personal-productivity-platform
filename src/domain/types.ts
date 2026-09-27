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

/**
 * The whole persisted state, and the shape of a backup file.
 *
 * additive — a backup written without one reads back empty rather than failing — so the
 * version has not moved.
 */
export type AppState = {
  v: number;
  sample?: boolean;
  habits: Habit[];
  logs: LogMap;
  focus: FocusMap;
  meals: MealMap;
  weights: WeightMap;
  lastBackup: number | null;
};

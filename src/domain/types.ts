import type { TimerSettings } from './pomodoro';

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
  /**
   * Off the wall and out of the day's count, with its history kept. Restored from the
   * archived habits under the wall (`ArchivedPanel`).
   */
  archived?: boolean;
};

/** `logs[dateKey][habitId] = value`. */
export type LogMap = Record<string, Record<string, number>>;

/** `focus[dateKey] = minutes`. Focus-timer time, not habit progress. */
export type FocusMap = Record<string, number>;


/** The four parts of a day's eating, as a food diary keeps them. */
export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

/**
 * Something eaten. From October 2026 a food is searched and weighed (the owner wanted the
 * page to work like FatSecret): the entry keeps the food's name, how much (`grams`, and the
 * measure it was picked as, "2 × 1 large egg"), its calories and grams of protein, fat and
 * carbohydrate, where the food came from, and the meal it belongs to. A quick add is
 * calories alone. Every field after `kcal` is absent on older entries and quick adds.
 */
export type MealEntry = {
  id: string;
  /** Free text; an empty one is fine and common (a quick add names nothing). */
  label: string;
  kcal: number;
  protein?: number;
  fat?: number;
  carbs?: number;
  grams?: number;
  portion?: string;
  /** `usda:<FoodData Central id>` or `off:<barcode>` (Open Food Facts). */
  food?: string;
  /** Absent on an older entry, which shows under Snacks. */
  slot?: MealSlot;
};

/** `meals[dateKey] = [...]`, in the order they were added. */
export type MealMap = Record<string, MealEntry[]>;

/** `weights[dateKey] = kilograms`. One reading per day; a second one replaces it. */
export type WeightMap = Record<string, number>;

/** `steps[dateKey] = steps walked`. One count per day, set rather than added to. */
export type StepsMap = Record<string, number>;

/**
 * A day's calories burned — an activity. Same shape as a meal, counted the other way; the
 * label says what it was ("Running · 30 min"), or is empty for a figure typed as is.
 */
export type BurnEntry = { id: string; label: string; kcal: number };

/** `burned[dateKey] = [...]`. */
export type BurnMap = Record<string, BurnEntry[]>;


  'tarawih',
  'nafl',
] as const;







/**
 */
  id: string;
  /** The words, or a name for them. */
  name: string;
  target: number;
  created: string;
  /**
   * a count for the whole week. Kept so an older record (and its column) still reads.
   */
  days: Weekday[];
  /** Anything to remember while saying it; empty when none. */
  note: string;
};

/**
 * ticked once its count is met, so it is plain which are said. Only one day is ever held;
 * the next day starts with none, and no earlier day is kept.
 */

/**
 * is a number said over the week, on any days, not a daily one on chosen days. `week` is
 * the Monday it began; only this week is ever held, so no earlier week can be read back.
 */

/**
 * carries on from there next time rather than starting again (October 2026, the owner's
 */

/** Light, dark, or whatever the system is set to. */
export type ThemeMode = 'light' | 'dark' | 'system';

/**
 * Choices about the app itself, kept with the record so they follow the person from device
 * to device (October 2026). They were each device's own, in its browser storage; the first
 * start on this version brings what a device had over (`withDevicePrefs`).
 */
export type Prefs = {
  haptics: boolean;
  theme: ThemeMode;
  /** The focus timer's phases. */
  timer: TimerSettings;
  /** The picture behind the Study page, by name, or none. */
  studyPicture: string | null;
};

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

export type Sex = 'female' | 'male';
export const ACTIVITY_LEVELS = ['sedentary', 'light', 'moderate', 'active', 'very'] as const;
export type Activity = (typeof ACTIVITY_LEVELS)[number];
export const BODY_GOALS = ['lose', 'maintain', 'gain'] as const;
export type BodyGoal = (typeof BODY_GOALS)[number];

/**
 * Who uses the app, as the first-run setup asks it: a name, and what the plan is built
 * from. Every field but the name may stay unanswered. Kept in the record, not in device
 * preferences, so a backup or an exported copy carries the whole person with it.
 */
export type Profile = {
  firstName: string;
  lastName: string;
  sex: Sex | null;
  birthYear: number | null;
  heightCm: number | null;
  activity: Activity | null;
  goal: BodyGoal | null;
  targetKg: number | null;
  /** Weeks to reach `targetKg` in, as the setup asked; null for the usual pace. */
  targetWeeks: number | null;
  /** The first-run setup was finished or skipped; it is not shown again. */
  setupDone: boolean;
};

/** The parts of the app a person uses. Today is always there; the rest can be turned off. */
export type Section = (typeof SECTIONS)[number];
export type Sections = Record<Section, boolean>;

/**
 * id. The name and the line under it are kept with it, so the strip can print the place
 * without the full list of places loaded. Coordinates and a time zone are known only for
 * machine's clock — the place picked is where you are — and nothing can be computed offline.
 */
export type Place = {
  name: string;
  /** Where it is, in one line: "İstanbul · Türkiye", "Poland". */
  area: string;
  lat?: number;
  lng?: number;
  zone?: string;
};

/** Calories to eat and to burn in a day — goals to reach, never netted against each other. */
export type Goals = { eat: number; burn: number };

/** A day of the cycle: flow 0 none · 1 spotting · 2 light · 3 medium · 4 heavy. */
export type CycleEntry = { flow: 0 | 1 | 2 | 3 | 4; symptoms: string[] };
export type CycleMap = Record<string, CycleEntry>;

/**
 * The money a daily cost is written in — Turkish lira unless changed. One for the record,
 * not one per quit: a person thinks in one money.
 */
export const CURRENCIES = ['TRY', 'PLN', 'USD', 'EUR'] as const;
export type Currency = (typeof CURRENCIES)[number];

/**
 * The common things people give up, picked from photographs on the sheet (the owner's
 * request, October 2026); anything else is typed. The kind names a quit until the person
 * names it otherwise. Each has its own photograph (`quitPhoto` in `assets/backgrounds`).
 */
export const QUIT_KINDS = [
  'smoking',
  'vaping',
  'alcohol',
  'porn',
  'masturbation',
  'socialMedia',
  'gambling',
  'sugar',
  'caffeine',
  'cannabis',
  'gaming',
] as const;
export type QuitKind = (typeof QUIT_KINDS)[number];

/** Something given up, counted from `since` (the start of the current run). */
export type Quit = {
  id: string;
  name: string;
  since: string;
  /** What it cost in a day, to count what was saved; null when not given. */
  dailyCost: number | null;
  created: string;
  /**
   * Which of the common kinds it is, for its photograph; null for one typed by hand. Added
   * October 2026; an older quit reads back null.
   */
  kind: QuitKind | null;
};

/** A run that ended with a slip — kept, so the longest run and the attempts are known. */
export type QuitReset = { id: string; quitId: string; started: string; ended: string };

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
  /** September 2026, all additive: the person, their sections and goals, cycle, quits. */
  profile: Profile;
  sections: Sections;
  goals: Goals;
  /**
   */
  cycle: CycleMap;
  quits: Quit[];
  quitResets: QuitReset[];
  /** The money the quits' daily costs are in. */
  currency: Currency;
  /** September 2026, additive: steps walked, one count a day (shown on Gym). */
  steps: StepsMap;
  /** October 2026, additive: choices kept with the record rather than on one device. */
  prefs: Prefs;
};

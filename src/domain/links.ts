import { wordCount } from './days';
import { isTimeUnit } from './duration';
import { workoutSets } from './gym';
import { TARGET_MAX } from './habits';
import type {
  DayEntry,
  DayMap,
  FocusMap,
  Habit,
  LogMap,
  MeditationMap,
  Section,
  StepsMap,
  Workout,
  WorkoutDraft,
} from './types';

/**
 * Habits that fill themselves from the pages.
 *
 * A habit and a page often describe the same thing — "study six hours" and the focus timer,
 * "gym four days a week" and a logged workout, "write every evening" and the day's journal.
 * Kept apart, the same work was entered twice or not at all. A linked habit reads its value
 * from the page's record instead, so the Study timer fills the study habit and a saved
 * workout ticks the gym one, the day's steps fill the walk, and a meditation fills its own.
 *
 * The link is inferred from the habit's photo and unit, never asked for: the form stays as
 * it is, and a habit that fits no rule simply stays a manual one.
 */

export type HabitLink = 'focus' | 'gym' | 'journal' | 'steps' | 'meditation';

/** What a linked habit reads. All of it is already in `AppState`. */
export type LinkSources = {
  focus: FocusMap;
  workouts: readonly Workout[];
  workoutDraft: WorkoutDraft | null;
  days: DayMap;
  steps: StepsMap;
  meditation: MeditationMap;
};

/** The section whose page each link reads — off, the habit is filled by hand. */
export const LINK_SECTION: Record<HabitLink, Section> = {
  focus: 'study',
  gym: 'gym',
  journal: 'mood',
  steps: 'gym',
  meditation: 'meditation',
};

export const LINK_ICON: Record<HabitLink, string> = {
  focus: 'menu_book',
  gym: 'fitness_center',
  journal: 'edit_note',
  steps: 'directions_walk',
  meditation: 'self_improvement',
};

const unitOf = (h: Pick<Habit, 'unit'>): string => h.unit.trim().toLowerCase();

/** A typed unit that means hours, minutes — the `time` unit is minutes already. */
const HOUR_UNITS = new Set(['h', 'hr', 'hrs', 'hour', 'hours']);
const MINUTE_UNITS = new Set(['m', 'min', 'mins', 'minute', 'minutes']);

/**
 * How many of the habit's units one minute on a timer is: 1 for minutes and for `time` (which
 * is stored in minutes), 1/60 for a typed "hours". `null` when the unit is not a duration
 * at all — six pages cannot be read off a timer.
 */
export function focusFactor(habit: Pick<Habit, 'unit'>): number | null {
  const u = unitOf(habit);
  if (isTimeUnit(u) || MINUTE_UNITS.has(u)) return 1;
  if (HOUR_UNITS.has(u)) return 1 / 60;
  return null;
}

/**
 * Where a habit's value comes from, if anywhere.
 *
 *  - The studying photo reads the Study timer — a "just do it" habit counts on a day with
 *    any focus time, a counted one wants a duration (`time`, or a typed hours or minutes).
 *    Only that photo: deep work is not always study, and the owner wanted it left manual.
 *  - The strength photo reads the Gym page — a "just do it" habit is done on a day with a
 *    workout, a counted one can count `sets` or `workouts`.
 *  - The journal photo reads the day's journal — done once something is written in it (a
 *    day can be closed on its rating alone), or counted in `words`.
 *  - A habit counted in `steps` reads the day's steps (the Gym page), whatever its photo:
 *    a count of steps can only mean steps walked.
 *  - The meditation photo reads the Meditation page, as the studying one reads the timer:
 *    a "just do it" habit counts on a day with any of it, a counted one wants a duration.
 *
 * Anything else stays manual.
 */
export function linkOf(habit: Pick<Habit, 'type' | 'unit' | 'category'>): HabitLink | null {
  const check = habit.type === 'check';
  const u = unitOf(habit);
  if (!check && (u === 'steps' || u === 'step')) return 'steps';
  switch (habit.category) {
    case 'studying':
      return check || focusFactor(habit) !== null ? 'focus' : null;
    case 'meditate':
      return check || focusFactor(habit) !== null ? 'meditation' : null;
    case 'strength':
      return check || u === 'sets' || u === 'workouts' ? 'gym' : null;
    case 'journal':
      return check || u === 'words' ? 'journal' : null;
    default:
      return null;
  }
}

/**
 * The workouts of a day, the open one included when it is that day's and has a set in it.
 * "Entered" is what counts for a habit — a workout being logged at the gym is the workout,
 * even before Save.
 */
function workoutsFor(src: LinkSources, dateKey: string): Pick<Workout, 'exercises'>[] {
  const saved = src.workouts.filter((w) => w.date === dateKey);
  const draft = src.workoutDraft;
  if (!draft || draft.date !== dateKey || workoutSets(draft) === 0) return saved;
  // An edit of a saved workout stands in for it rather than counting twice.
  return [...saved.filter((w) => w.id !== draft.workoutId), draft];
}

/**
 * A day's word count, counted once per entry. `effectiveLogs` reads every closed day each
 * time the record changes; entries are replaced, never edited in place, so the same object
 * always has the same text.
 */
const words = new WeakMap<DayEntry, number>();
function wordsOf(entry: DayEntry): number {
  let n = words.get(entry);
  if (n === undefined) {
    n = wordCount(entry.text);
    words.set(entry, n);
  }
  return n;
}

/**
 * What the page says a linked habit's value is on a day, in the habit's own units. A
 * "just do it" habit reads as its target when the day counts, else 0 — the same values
 * Mark done and Undo write.
 */
export function linkedValue(habit: Habit, src: LinkSources, dateKey: string): number {
  const link = linkOf(habit);
  const check = habit.type === 'check';
  if (link === 'focus' || link === 'meditation') {
    const minutes = (link === 'focus' ? src.focus : src.meditation)[dateKey] ?? 0;
    if (check) return minutes >= 1 ? habit.target : 0;
    const factor = focusFactor(habit) ?? 0;
    return Math.round(minutes * factor * 100) / 100;
  }
  if (link === 'gym') {
    const day = workoutsFor(src, dateKey);
    if (check) return day.length ? habit.target : 0;
    return unitOf(habit) === 'sets' ? day.reduce((n, w) => n + workoutSets(w), 0) : day.length;
  }
  if (link === 'journal') {
    const entry = src.days[dateKey];
    if (!entry) return 0;
    // A day can be closed on its rating alone, so a journal habit asks for something written.
    return check ? (wordsOf(entry) > 0 ? habit.target : 0) : wordsOf(entry);
  }
  if (link === 'steps') return src.steps[dateKey] ?? 0;
  return 0;
}

/** The days a link's source has anything on — the only days it can add to. */
function sourceDays(link: HabitLink, src: LinkSources): string[] {
  if (link === 'focus') return Object.keys(src.focus);
  if (link === 'journal') return Object.keys(src.days);
  if (link === 'steps') return Object.keys(src.steps);
  if (link === 'meditation') return Object.keys(src.meditation);
  const keys = new Set(src.workouts.map((w) => w.date));
  if (src.workoutDraft) keys.add(src.workoutDraft.date);
  return [...keys];
}

/**
 * The habit logs with every linked habit's page value folded in — what the wall, the day
 * header and the streaks read.
 *
 * A day takes the larger of the two, never their sum. Before a habit was linked its
 * manual entries and the timer often recorded the same hour; adding them would double it.
 * The larger one is also what stays true when a gym session was marked by hand and never
 * logged. The stored logs are not touched — this is a view.
 */
export function effectiveLogs(logs: LogMap, habits: readonly Habit[], src: LinkSources): LogMap {
  const linked = habits.filter((h) => linkOf(h) !== null);
  if (!linked.length) return logs;
  const out: LogMap = { ...logs };
  for (const h of linked) {
    for (const key of sourceDays(linkOf(h)!, src)) {
      const derived = linkedValue(h, src, key);
      if (!(derived > 0)) continue;
      const manual = out[key]?.[h.id] ?? 0;
      if (derived > manual) out[key] = { ...out[key], [h.id]: derived };
    }
  }
  return out;
}

/** A whole day, in minutes: more than any timer could have counted. */
const DAY_MINUTES = 24 * 60;

/**
 * The most a habit's card may be set to. A count may go past its target: 12,345 steps on a
 * 10,000 goal is 12,345. The card once held typing to the target, and since a walk's card
 * sets the day's steps, the Gym page was cut down to 10,000 with it (a study habit's, the
 * day's focus time). A study or meditation habit is held to a day in its own units; anything else
 * to the largest target a habit may have, which is also the most steps a day keeps.
 */
export function entryMax(habit: Pick<Habit, 'type' | 'unit' | 'category' | 'target'>): number {
  const link = linkOf(habit);
  const factor = link === 'focus' || link === 'meditation' ? focusFactor(habit) : null;
  if (factor !== null) return Math.round(DAY_MINUTES * factor * 100) / 100;
  return Math.max(habit.target, TARGET_MAX);
}

/** Whether the page alone has already reached the habit's target that day. */
export const doneByLink = (habit: Habit, src: LinkSources, dateKey: string): boolean =>
  linkOf(habit) !== null && linkedValue(habit, src, dateKey) >= habit.target;

/** The habits that read from one page. */
export const habitsLinkedTo = (habits: readonly Habit[], link: HabitLink): Habit[] =>
  habits.filter((h) => !h.archived && linkOf(h) === link);

/**
 * The weekdays a page is planned for — the union of its linked habits' days, as JS
 * `getDay()` numbers. Empty when nothing links to it, which the Gym page reads as "every
 * day counts the same".
 */
export function plannedWeekdays(habits: readonly Habit[], link: HabitLink): Set<number> {
  // A weekly habit has no planned days — any four will do — so it plans none here.
  return new Set(
    habitsLinkedTo(habits, link)
      .filter((h) => !h.perWeek)
      .flatMap((h) => h.days),
  );
}

/**
 * How many days a week a page is planned for by its weekly habits, if any — the largest
 * `perWeek` among them. 0 when none is weekly.
 */
export const plannedPerWeek = (habits: readonly Habit[], link: HabitLink): number =>
  Math.max(0, ...habitsLinkedTo(habits, link).map((h) => h.perWeek ?? 0));

import { wordCount } from './days';
import { isTimeUnit } from './duration';
import { workoutSets } from './gym';
import type { DayMap, FocusMap, Habit, LogMap, Workout, WorkoutDraft } from './types';

/**
 * Habits that fill themselves from the pages.
 *
 * A habit and a page often describe the same thing — "study six hours" and the focus timer,
 * "gym four days a week" and a logged workout, "write every evening" and the day's journal.
 * Kept apart, the same work was entered twice or not at all. A linked habit reads its value
 * from the page's record instead, so the Study timer fills the study habit and a saved
 * workout ticks the gym one.
 *
 * The link is inferred from the habit's photo and unit, never asked for: the form stays as
 * it is, and a habit that fits no rule simply stays a manual one.
 */

export type HabitLink = 'focus' | 'gym' | 'journal';

/** What a linked habit reads. All of it is already in `AppState`. */
export type LinkSources = {
  focus: FocusMap;
  workouts: readonly Workout[];
  workoutDraft: WorkoutDraft | null;
  days: DayMap;
};

/** The name of the page a link reads from, for the card's button and the form's preview. */
export const LINK_LABEL: Record<HabitLink, string> = {
  focus: 'Study',
  gym: 'Gym',
  journal: 'Journal',
};

export const LINK_ICON: Record<HabitLink, string> = {
  focus: 'menu_book',
  gym: 'fitness_center',
  journal: 'edit_note',
};

/** One line for the habit form, saying where the habit's value will come from. */
export const LINK_HINT: Record<HabitLink, string> = {
  focus: 'Counts your Study timer.',
  gym: 'Done on days you log a workout.',
  journal: "Done when you close the day's journal.",
};

const unitOf = (h: Pick<Habit, 'unit'>): string => h.unit.trim().toLowerCase();

/** A typed unit that means hours, minutes — the `time` unit is minutes already. */
const HOUR_UNITS = new Set(['h', 'hr', 'hrs', 'hour', 'hours']);
const MINUTE_UNITS = new Set(['m', 'min', 'mins', 'minute', 'minutes']);

/**
 * How many of the habit's units one focus minute is: 1 for minutes and for `time` (which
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
 *  - The journal photo reads the day's close — done once it is written, or counted in
 *    `words`.
 *
 */
export function linkOf(habit: Pick<Habit, 'type' | 'unit' | 'category'>): HabitLink | null {
  const check = habit.type === 'check';
  const u = unitOf(habit);
  switch (habit.category) {
    case 'studying':
      return check || focusFactor(habit) !== null ? 'focus' : null;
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
 * What the page says a linked habit's value is on a day, in the habit's own units. A
 * "just do it" habit reads as its target when the day counts, else 0 — the same values
 * Mark done and Undo write.
 */
export function linkedValue(habit: Habit, src: LinkSources, dateKey: string): number {
  const link = linkOf(habit);
  const check = habit.type === 'check';
  if (link === 'focus') {
    const minutes = src.focus[dateKey] ?? 0;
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
    return check ? habit.target : wordCount(entry.text);
  }
  return 0;
}

/** The days a link's source has anything on — the only days it can add to. */
function sourceDays(link: HabitLink, src: LinkSources): string[] {
  if (link === 'focus') return Object.keys(src.focus);
  if (link === 'journal') return Object.keys(src.days);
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

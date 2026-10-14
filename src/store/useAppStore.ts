import { create } from 'zustand';
import { createJSONStorage, persist, type PersistStorage } from 'zustand/middleware';
import { withDay, type Flow, type Symptom } from '../domain/cycle';
import { dkey, today } from '../domain/dates';
import { isRating } from '../domain/days';
import {
  cleanInput,
  reorderGroup,
  withDayCount,
  withDone,
  withoutDone,
  withWeekCount,
import { weekStart } from '../domain/focus';
import { normalizePrefs } from '../domain/prefs';
import {
  addDraftSet,
  commitDraft,
  draftFromWorkout,
  mergeLibrary,
  newDraft,
  removeDraftSet,
  updateDraftSet,
  withExercises,
  workoutsFromLifts,
} from '../domain/gym';
import { habitValue, isDone, normalizeValue } from '../domain/habits';
import { linkOf } from '../domain/links';
import { cleanName, studiedTopic } from '../domain/study';
import { cleanCost, isQuitKind, slip } from '../domain/quit';
import { cleanSteps, normalizeSteps } from '../domain/steps';
import { KCAL_ENTRY_LIMITS } from '../domain/nutrition';
import {
  cleanPersonName,
  normalizeCurrency,
  normalizeCycle,
  normalizeGoals,
  normalizeProfile,
  normalizeQuitResets,
  normalizeQuits,
  normalizeSections,
} from '../domain/profile';
import type {
  AppState,
  DayRating,
  Goals,
  Habit,
  LiftMap,
  MealEntry,
  MealSlot,
  Muscle,
  Currency,
  Place,
  Prefs,
  Profile,
  QuitKind,
  QuitReset,
  Sections,
  TopicStatus,
  Workout,
  WorkoutDraft,
  WorkoutSet,
} from '../domain/types';
import { MEAL_SLOTS } from '../domain/types';
import { emptyState, seed } from './seed';
import { isTauri } from '../lib/platform';
import { isCloud } from '../cloud/config';

/**
 * Everything the app has recorded, saved to `localStorage` as it changes.
 *
 * It used to live in memory only and was re-seeded with sample data on every launch, so
 * nothing survived a restart — fine for a prototype, useless for a journal or a training
 * log. `persist` (part of zustand, not a new dependency) now writes `data` on every change
 * and reads it back on start. Phase 3 still swaps this for SQLite without changing any of
 * the action signatures below.
 */

/**
 * A new row id. Several tables key on `id` alone, so a collision would overwrite another
 * day's row — the random UUID makes that practically impossible. Older ids stay as they are.
 */
const uid = (): string => crypto.randomUUID();

const todayKey = (): string => dkey(today());

/** Fields the form supplies; the store fills in id and created. */
export type HabitDraft = Omit<Habit, 'id' | 'created'>;

export type QuitDraft = {
  name: string;
  since: string;
  dailyCost: number | null;
  /** One of the common kinds, or none for a quit typed by hand. */
  kind?: QuitKind | null;
};

/** A quit's fields as kept: the name tidied, the day never after today, the cost clean. */
const quitFields = (d: QuitDraft) => {
  const key = todayKey();
  return {
    name: cleanPersonName(d.name),
    since: /^\d{4}-\d{2}-\d{2}$/.test(d.since) && d.since <= key ? d.since : key,
    dailyCost: cleanCost(d.dailyCost),
    kind: isQuitKind(d.kind) ? d.kind : null,
  };
};

const STORAGE_KEY = 'aura.data';

/**
 * A storage that keeps nothing — the desktop app's store is saved by `src/db`.
 *
 * Handed to `persist` as it is, not through `createJSONStorage`: that wrapper serialises the
 * whole record on every change before calling `setItem`, so a storage that throws the
 * result away still paid for `JSON.stringify` of years of history on each press.
 */
const NO_STORAGE: PersistStorage<unknown> = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

/** One entry's calories: whole, and within what one meal can be. */
const kcalEntry = (kcal: number): number =>
  Math.round(Math.min(KCAL_ENTRY_LIMITS.max, Math.max(KCAL_ENTRY_LIMITS.min, kcal)));

/** What the Calories page hands over to be eaten: a weighed food, or calories alone. */
export type MealDraft = Omit<MealEntry, 'id' | 'slot'> & { slot: MealSlot };

/** A gram figure as kept: a tenth at most, never below zero; absent stays absent. */
const grams = (v: number | undefined): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v * 10) / 10) : undefined;

/** An entry as kept: the fields checked, and the ones not given left out rather than null. */
function mealEntry(id: string, d: MealDraft): MealEntry {
  const out: MealEntry = {
    id,
    label: d.label.trim().slice(0, 120),
    kcal: kcalEntry(d.kcal),
    slot: (MEAL_SLOTS as readonly string[]).includes(d.slot) ? d.slot : 'snack',
  };
  for (const key of ['protein', 'fat', 'carbs', 'grams'] as const) {
    const v = grams(d[key]);
    if (v !== undefined) out[key] = v;
  }
  if (d.portion?.trim()) out.portion = d.portion.trim().slice(0, 80);
  if (d.food && /^(usda|off):[\w-]+$/.test(d.food)) out.food = d.food;
  return out;
}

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
    habits: arr(s.habits, base.habits),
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
    prefs: normalizePrefs(s.prefs),
  };
}

type Store = {
  data: AppState;

  /** Habit id that just hit its goal, for one render, so the card can celebrate once. */
  justDone: string | null;
  clearJustDone: () => void;
  /** Celebrate a habit a page finished — the Study timer, a saved workout, the journal. */
  markJustDone: (habitId: string) => void;

  setValue: (habitId: string, dateKey: string, value: number) => void;
  addValue: (habitId: string, delta: number) => void;
  toggleComplete: (habitId: string, dateKey?: string) => void;

  /**
   * Adds focus-timer minutes to today — and to the active study topic, if there is one.
   * Fractional: the display rounds, the total does not.
   */
  logFocus: (minutes: number) => void;
  /**
   * Sets a day's focus total outright — what a Study-linked habit's stepper writes, so the
   * card and the Study page move together. Never below zero; topics are not touched, since
   * a correction on the card is not a session on any one of them. Clears that habit's own
   * manual entry for the day, which would otherwise hold the value up (`effectiveLogs`
   * takes the larger of the two).
   */
  setFocusOn: (dateKey: string, minutes: number, habitId?: string) => void;


  /** Today's tick taken back: its count was undone below the target. */

  setPrefs: (patch: Partial<Prefs>) => void;

  addTopic: (subject: string, name: string) => void;
  setTopicStatus: (id: string, status: TopicStatus) => void;
  removeTopic: (id: string) => void;

  /**
   * Something eaten today: a food weighed (its name, grams, measure, macros, where it came
   * from) or a quick add (calories alone), under a meal. Calories whole and within one
   * entry's limits; grams of each macro never below zero.
   */
  addMeal: (draft: MealDraft) => void;
  removeMeal: (id: string) => void;

  /** One weight per day; weighing again replaces the reading rather than adding to it. */
  setWeight: (kg: number, dateKey?: string) => void;
  /**
   * A day's steps, set outright — the count is the phone's, typed once. Whole, never below
   * zero; zero clears the day. Every steps habit's own manual entry for the day is cleared
   * too, from its card or from the Gym page alike: either view takes the larger of the two
   * (`effectiveLogs`, `effectiveSteps`), so an old entry would hold the count up on both.
   */
  setSteps: (count: number, dateKey?: string) => void;

  /** Returns the new exercise's id, or an existing one with the same name. */
  addExercise: (name: string, muscle: Muscle) => string;
  removeExercise: (id: string) => void;
  /** Deletes a saved plan. Workouts done from it stay. */
  removeProgram: (id: string) => void;

  /** Opens a new workout for today with these exercises and no sets. */
  startWorkout: (name: string, exerciseIds: string[], programId?: string | null) => void;
  /** Opens a saved workout in the draft, to be changed and saved again. */
  editWorkout: (id: string) => void;
  renameDraft: (name: string) => void;
  /** The draft's exercises, in order; one that stays keeps its sets. */
  setDraftExercises: (ids: string[]) => void;
  addDraftSet: (exerciseId: string, kg: number, reps: number) => void;
  updateDraftSet: (exerciseId: string, setId: string, patch: Partial<WorkoutSet>) => void;
  removeDraftSet: (exerciseId: string, setId: string) => void;
  /**
   * Saves the draft (see `commitDraft`) and closes it. Returns the workout recorded, or
   * null when there were no sets to record.
   */
  saveDraft: () => Workout | null;
  discardDraft: () => void;
  removeWorkout: (id: string) => void;

  /** Rates and journals a day. Writing again replaces the entry. */
  closeDay: (dateKey: string, rating: DayRating, text: string) => void;

  setProfile: (patch: Partial<Profile>) => void;
  setSections: (patch: Partial<Sections>) => void;
  setGoals: (patch: Partial<Goals>) => void;

  /** Something given up: its name, the day it stopped (`YYYY-MM-DD`) and an optional daily cost. */
  addQuit: (draft: QuitDraft) => void;
  updateQuit: (id: string, draft: QuitDraft) => void;
  /** The money the daily costs are in. */
  setCurrency: (currency: Currency) => void;
  /** A slip: the run is kept, the count starts again today. The run that ended, if any. */
  slipQuit: (id: string) => QuitReset | null;
  /** The quit and every run it had. */
  removeQuit: (id: string) => void;

  /** A day of the cycle: its flow set, or one symptom switched on or off. */
  setCycleDay: (dateKey: string, patch: { flow?: Flow; symptom?: Symptom }) => void;

  addHabit: (draft: HabitDraft) => void;
  updateHabit: (id: string, draft: HabitDraft) => void;
  removeHabit: (id: string) => void;
  /** Off the wall with its history kept, or back on it. */
  setArchived: (id: string, archived: boolean) => void;
  reorderHabits: (ids: string[]) => void;

  /** The demo set. Not offered in the UI any more; `?sample` in development loads it. */
  loadSample: () => void;
  wipe: () => void;
  replaceAll: (next: AppState) => void;
};

export const useAppStore = create<Store>()(
  persist(
    (set, get) => {
      /** Shallow-merge into `data`. */
      const patch = (fn: (d: AppState) => Partial<AppState>) =>
        set((s) => ({ data: { ...s.data, ...fn(s.data) } }));

      return {
        data: emptyState(),
        justDone: null,

        clearJustDone: () => set({ justDone: null }),

        markJustDone: (habitId) => set({ justDone: habitId }),

        setValue: (habitId, dateKey, value) =>
          patch((d) => ({
            logs: {
              ...d.logs,
              [dateKey]: { ...d.logs[dateKey], [habitId]: normalizeValue(value) },
            },
          })),

        addValue: (habitId, delta) => {
          const { data } = get();
          const habit = data.habits.find((h) => h.id === habitId);
          if (!habit) return;
          const k = todayKey();
          const was = isDone(data.logs, habit, k);
          get().setValue(habitId, k, habitValue(data.logs, habit, k) + delta * habit.step);
          if (!was && isDone(get().data.logs, habit, k)) set({ justDone: habitId });
        },

        toggleComplete: (habitId, dateKey) => {
          const { data } = get();
          const habit = data.habits.find((h) => h.id === habitId);
          if (!habit) return;
          const k = dateKey ?? todayKey();
          const was = isDone(data.logs, habit, k);
          get().setValue(habitId, k, was ? 0 : habit.target);
          if (!was) set({ justDone: habitId });
        },

        logFocus: (minutes) => {
          if (!Number.isFinite(minutes) || minutes <= 0) return;
          const k = todayKey();
          patch((d) => ({
            focus: { ...d.focus, [k]: (d.focus[k] ?? 0) + minutes },
            topics: d.activeTopic
              ? d.topics.map((t) =>
                  t.id === d.activeTopic ? { ...t, minutes: t.minutes + minutes } : t,
                )
              : d.topics,
          }));
        },

        setFocusOn: (dateKey, minutes, habitId) => {
          if (!Number.isFinite(minutes)) return;
          const m = Math.max(0, Math.round(minutes * 100) / 100);
          patch((d) => {
            const logs =
              habitId && d.logs[dateKey]?.[habitId]
                ? { ...d.logs, [dateKey]: { ...d.logs[dateKey], [habitId]: 0 } }
                : d.logs;
            return { focus: { ...d.focus, [dateKey]: m }, logs };
          });
        },

          const k = dateKey ?? todayKey();
          patch((d) => {
          });
        },

          const k = dateKey ?? todayKey();
          patch((d) => ({
            },
          }));
        },

          const k = dateKey ?? todayKey();
          patch((d) => ({
            },
          }));
        },

          const clean = cleanInput(input);
          if (!clean) return null;
          const id = uid();
          return id;
        },

          const clean = cleanInput(input);
          if (!clean) return;
        },



          const d = get().data;
        },

          const d = get().data;
        },

          const d = get().data;
        },

          const d = get().data;
        },

        setPrefs: (p) => patch((d) => ({ prefs: normalizePrefs({ ...d.prefs, ...p }) })),

        addTopic: (subject, name) => {
          const n = cleanName(name);
          if (!n) return;
          patch((d) => ({
            topics: [
              ...d.topics,
              {
                id: uid(),
                subject: cleanName(subject) || 'General',
                name: n,
                status: 'todo',
                minutes: 0,
                created: todayKey(),
              },
            ],
          }));
        },

        setTopicStatus: (id, status) =>
          patch((d) => ({
            // One topic is studied at a time, and it is the one focus time goes to: moving a
            // topic to Studying moves the one studied before back to To study (its minutes
            // stay). There used to be a separate Focus switch for this, beside the status,
            // and two controls for one idea read as two ideas.
            topics: d.topics.map((t) =>
              t.id === id
                ? { ...t, status, doneOn: status === 'done' ? todayKey() : undefined }
                : status === 'doing' && t.status === 'doing'
                  ? { ...t, status: 'todo' as const }
                  : t,
            ),
            // Leaving Studying — done, or back to To study — stops the crediting.
            activeTopic: status === 'doing' ? id : d.activeTopic === id ? null : d.activeTopic,
          })),

        removeTopic: (id) =>
          patch((d) => ({
            topics: d.topics.filter((t) => t.id !== id),
            activeTopic: d.activeTopic === id ? null : d.activeTopic,
          })),

        addMeal: (draft) => {
          if (!Number.isFinite(draft.kcal) || draft.kcal <= 0) return;
          const k = todayKey();
          const entry = mealEntry(uid(), draft);
          patch((d) => ({ meals: { ...d.meals, [k]: [...(d.meals[k] ?? []), entry] } }));
        },

        removeMeal: (id) => {
          const k = todayKey();
          patch((d) => ({
            meals: { ...d.meals, [k]: (d.meals[k] ?? []).filter((e) => e.id !== id) },
          }));
        },

        setWeight: (kg, dateKey) => {
          if (!Number.isFinite(kg) || kg <= 0) return;
          const k = dateKey ?? todayKey();
          patch((d) => ({ weights: { ...d.weights, [k]: Math.round(kg * 10) / 10 } }));
        },

        setSteps: (count, dateKey) => {
          if (!Number.isFinite(count)) return;
          const k = dateKey ?? todayKey();
          const n = cleanSteps(count);
          patch((d) => {
            const rest = { ...d.steps };
            delete rest[k];
            const held = d.habits.filter((h) => linkOf(h) === 'steps' && d.logs[k]?.[h.id]);
            const logs = held.length
              ? {
                  ...d.logs,
                  [k]: { ...d.logs[k], ...Object.fromEntries(held.map((h) => [h.id, 0])) },
                }
              : d.logs;
            return { steps: n > 0 ? { ...d.steps, [k]: n } : rest, logs };
          });
        },

        addExercise: (name, muscle) => {
          const n = cleanName(name);
          const existing = get().data.exercises.find(
            (e) => e.name.toLowerCase() === n.toLowerCase(),
          );
          if (existing || !n) return existing?.id ?? '';
          const id = uid();
          patch((d) => ({ exercises: [...d.exercises, { id, name: n, muscle }] }));
          return id;
        },

        removeExercise: (id) =>
          patch((d) => ({
            exercises: d.exercises.filter((e) => e.id !== id),
            programs: d.programs.map((p) => ({
              ...p,
              exerciseIds: p.exerciseIds.filter((x) => x !== id),
            })),
          })),

        removeProgram: (id) => patch((d) => ({ programs: d.programs.filter((p) => p.id !== id) })),

        startWorkout: (name, exerciseIds, programId = null) =>
          patch(() => ({ workoutDraft: newDraft(todayKey(), name, exerciseIds, programId) })),

        editWorkout: (id) =>
          patch((d) => {
            const w = d.workouts.find((x) => x.id === id);
            return w ? { workoutDraft: draftFromWorkout(w, uid) } : {};
          }),

        renameDraft: (name) =>
          patch((d) => (d.workoutDraft ? { workoutDraft: { ...d.workoutDraft, name } } : {})),

        setDraftExercises: (ids) =>
          patch((d) =>
            d.workoutDraft ? { workoutDraft: withExercises(d.workoutDraft, ids) } : {},
          ),

        addDraftSet: (exerciseId, kg, reps) =>
          patch((d) =>
            d.workoutDraft
              ? { workoutDraft: addDraftSet(d.workoutDraft, exerciseId, { id: uid(), kg, reps }) }
              : {},
          ),

        updateDraftSet: (exerciseId, setId, p) =>
          patch((d) =>
            d.workoutDraft
              ? { workoutDraft: updateDraftSet(d.workoutDraft, exerciseId, setId, p) }
              : {},
          ),

        removeDraftSet: (exerciseId, setId) =>
          patch((d) =>
            d.workoutDraft
              ? { workoutDraft: removeDraftSet(d.workoutDraft, exerciseId, setId) }
              : {},
          ),

        saveDraft: () => {
          const d = get().data;
          if (!d.workoutDraft) return null;
          const out = commitDraft(d.workoutDraft, d.workouts, d.programs, {
            now: Date.now(),
            makeId: uid,
          });
          patch(() => ({ workouts: out.workouts, programs: out.programs, workoutDraft: null }));
          return out.workout;
        },

        discardDraft: () => patch(() => ({ workoutDraft: null })),

        removeWorkout: (id) => patch((d) => ({ workouts: d.workouts.filter((w) => w.id !== id) })),

        closeDay: (dateKey, rating, text) => {
          if (!isRating(rating)) return;
          patch((d) => ({
            days: { ...d.days, [dateKey]: { rating, text: text.trim(), closedAt: Date.now() } },
          }));
        },

        // The cycle is never on for a man: saying "male" turns it off, and it cannot be
        // turned on again while that stands.
        setProfile: (p) =>
          patch((d) => {
            const profile = normalizeProfile({ ...d.profile, ...p });
            return profile.sex === 'male' && d.sections.cycle
              ? { profile, sections: { ...d.sections, cycle: false } }
              : { profile };
          }),

        setSections: (p) =>
          patch((d) => {
            const sections = normalizeSections({ ...d.sections, ...p });
            if (d.profile.sex === 'male') sections.cycle = false;
            return { sections };
          }),

        setGoals: (p) => patch((d) => ({ goals: normalizeGoals({ ...d.goals, ...p }) })),


        addQuit: (draft) => {
          const fields = quitFields(draft);
          if (!fields.name) return;
          patch((d) => ({ quits: [...d.quits, { id: uid(), created: todayKey(), ...fields }] }));
        },

        updateQuit: (id, draft) => {
          const fields = quitFields(draft);
          if (!fields.name) return;
          patch((d) => ({ quits: d.quits.map((q) => (q.id === id ? { ...q, ...fields } : q)) }));
        },

        setCurrency: (currency) => patch(() => ({ currency: normalizeCurrency(currency) })),

        slipQuit: (id) => {
          const q = get().data.quits.find((x) => x.id === id);
          if (!q) return null;
          const out = slip(q, today(), uid);
          if (!out.reset) return null;
          const reset = out.reset;
          patch((d) => ({
            quits: d.quits.map((x) => (x.id === id ? out.quit : x)),
            quitResets: [...d.quitResets, reset],
          }));
          return reset;
        },

        removeQuit: (id) =>
          patch((d) => ({
            quits: d.quits.filter((q) => q.id !== id),
            quitResets: d.quitResets.filter((r) => r.quitId !== id),
          })),

        setCycleDay: (dateKey, p) =>
          patch((d) => {
            const next = withDay(d.cycle[dateKey], p);
            const cycle = { ...d.cycle };
            if (next) cycle[dateKey] = next;
            else delete cycle[dateKey];
            return { cycle };
          }),

        addHabit: (draft) =>
          patch((d) => ({
            habits: [...d.habits, { ...draft, id: uid(), created: todayKey() }],
          })),

        updateHabit: (id, draft) =>
          patch((d) => ({ habits: d.habits.map((h) => (h.id === id ? { ...h, ...draft } : h)) })),

        removeHabit: (id) => patch((d) => ({ habits: d.habits.filter((h) => h.id !== id) })),

        setArchived: (id, archived) =>
          patch((d) => ({
            habits: d.habits.map((h) =>
              h.id === id ? { ...h, archived: archived || undefined } : h,
            ),
          })),

        reorderHabits: (ids) =>
          patch((d) => ({
            habits: ids
              .map((id) => d.habits.find((h) => h.id === id))
              .filter((h): h is Habit => Boolean(h)),
          })),

        // The sample is someone else's record, but it is still you looking at it: your name
        // stays, so the greeting and Settings do not read as if it had been lost.
        loadSample: () =>
          set((st) => {
            const sample = seed();
            const { firstName, lastName } = st.data.profile;
            return { data: { ...sample, profile: { ...sample.profile, firstName, lastName } } };
          }),

        wipe: () => set((s) => ({ data: { ...emptyState(), lastBackup: s.data.lastBackup } })),

        replaceAll: (next) => set({ data: { ...normalizeState(next), sample: false } }),
      };
    },
    {
      name: STORAGE_KEY,
      version: 1,
      // In the desktop app the record is the SQLite file (`src/db`); `localStorage` is only
      // where a browser session keeps it. The desktop store therefore persists nowhere
      // here — `db/boot.ts` loads it and `db/client.ts` writes it.
      // Connected to Supabase, the browser keeps none of it either (`src/cloud`).
      storage: isTauri() || isCloud() ? NO_STORAGE : createJSONStorage(() => localStorage),
      // Only the record is saved — never `justDone` or anything else that is a moment.
      partialize: (s) => ({ data: s.data }),
      merge: (persisted, current) => ({
        ...current,
        data: normalizeState((persisted as { data?: unknown } | undefined)?.data),
      }),
    },
  ),
);

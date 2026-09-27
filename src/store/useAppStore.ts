import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { dkey, today } from '../domain/dates';
import { isRating } from '../domain/days';
import { EXERCISE_LIBRARY, normalizeLift } from '../domain/gym';
import { habitValue, isDone, normalizeValue } from '../domain/habits';
import { cleanName } from '../domain/study';
import type {
  AppState,
  DayRating,
  Habit,
  Muscle,
  Program,
  TopicStatus,
} from '../domain/types';
import { emptyState, seed } from './seed';

/**
 * Everything the app has recorded, saved to `localStorage` as it changes.
 *
 * It used to live in memory only and was re-seeded with sample data on every launch, so
 * nothing survived a restart — fine for a prototype, useless for a journal or a training
 * log. `persist` (part of zustand, not a new dependency) now writes `data` on every change
 * and reads it back on start. Phase 3 still swaps this for SQLite without changing any of
 * the action signatures below.
 */

const uid = (): string => Math.random().toString(36).slice(2, 9);

const todayKey = (): string => dkey(today());

/** Fields the form supplies; the store fills in id and created. */
export type HabitDraft = Omit<Habit, 'id' | 'created'>;

const STORAGE_KEY = 'aura.data';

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
  return {
    v: 3,
    sample: Boolean(s.sample),
    habits: arr(s.habits, base.habits),
    logs: obj(s.logs, base.logs),
    focus: obj(s.focus, base.focus),
    meals: obj(s.meals, base.meals),
    weights: obj(s.weights, base.weights),
    burned: obj(s.burned, base.burned),
    topics: arr(s.topics, base.topics),
    activeTopic: typeof s.activeTopic === 'string' ? s.activeTopic : null,
    // An older save has no exercises at all; it gets the library, not an empty list.
    exercises: arr(s.exercises, []).length ? s.exercises! : base.exercises,
    programs: arr(s.programs, base.programs),
    lifts: obj(s.lifts, base.lifts),
    days: obj(s.days, base.days),
    since:
      typeof s.since === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.since) ? s.since : base.since,
    lastBackup: typeof s.lastBackup === 'number' ? s.lastBackup : null,
  };
}

type Store = {
  data: AppState;

  /** Habit id that just hit its goal, for one render, so the card can celebrate once. */
  justDone: string | null;
  clearJustDone: () => void;

  setValue: (habitId: string, dateKey: string, value: number) => void;
  addValue: (habitId: string, delta: number) => void;
  toggleComplete: (habitId: string, dateKey?: string) => void;

  /**
   * Adds focus-timer minutes to today — and to the active study topic, if there is one.
   * Fractional: the display rounds, the total does not.
   */
  logFocus: (minutes: number) => void;


  /** Moves today's count by `delta`, never below zero. */

  addTopic: (subject: string, name: string) => void;
  setTopicStatus: (id: string, status: TopicStatus) => void;
  removeTopic: (id: string) => void;
  setActiveTopic: (id: string | null) => void;

  addMeal: (label: string, kcal: number) => void;
  removeMeal: (id: string) => void;
  addBurn: (label: string, kcal: number) => void;
  removeBurn: (id: string) => void;

  /** One weight per day; weighing again replaces the reading rather than adding to it. */
  setWeight: (kg: number, dateKey?: string) => void;

  /** Returns the new exercise's id, or an existing one with the same name. */
  addExercise: (name: string, muscle: Muscle) => string;
  removeExercise: (id: string) => void;
  /** Returns the new program's id. */
  addProgram: (name: string, exerciseIds: string[]) => string;
  updateProgram: (id: string, patch: Partial<Omit<Program, 'id'>>) => void;
  removeProgram: (id: string) => void;
  addLift: (exerciseId: string, sets: number, reps: number, kg: number, dateKey?: string) => void;
  removeLift: (id: string, dateKey?: string) => void;

  /** Rates and journals a day. Writing again replaces the entry. */
  closeDay: (dateKey: string, rating: DayRating, text: string) => void;

  addHabit: (draft: HabitDraft) => void;
  updateHabit: (id: string, draft: HabitDraft) => void;
  removeHabit: (id: string) => void;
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

          const n = cleanName(name);
          if (!n) return;
          patch((d) => ({
          }));
        },

          patch((d) => ({
              x.id === id
                ? {
                    ...x,
                    ...(p.name !== undefined && cleanName(p.name)
                      ? { name: cleanName(p.name) }
                      : {}),
                    ...(p.target !== undefined
                      ? {
                          target: Math.round(
                          ),
                        }
                      : {}),
                  }
                : x,
            ),
          })),


          const k = todayKey();
          patch((d) => {
            const next = Math.max(0, (day[id] ?? 0) + delta);
          });
        },

          const k = todayKey();
          patch((d) => ({
          }));
        },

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
            topics: d.topics.map((t) =>
              t.id === id
                ? { ...t, status, doneOn: status === 'done' ? todayKey() : undefined }
                : t,
            ),
            // A finished topic stops collecting focus time.
            activeTopic: status === 'done' && d.activeTopic === id ? null : d.activeTopic,
          })),

        removeTopic: (id) =>
          patch((d) => ({
            topics: d.topics.filter((t) => t.id !== id),
            activeTopic: d.activeTopic === id ? null : d.activeTopic,
          })),

        setActiveTopic: (id) => patch(() => ({ activeTopic: id })),

        addMeal: (label, kcal) => {
          if (!Number.isFinite(kcal) || kcal <= 0) return;
          const k = todayKey();
          const entry = { id: uid(), label: label.trim(), kcal: Math.round(kcal) };
          patch((d) => ({ meals: { ...d.meals, [k]: [...(d.meals[k] ?? []), entry] } }));
        },

        removeMeal: (id) => {
          const k = todayKey();
          patch((d) => ({
            meals: { ...d.meals, [k]: (d.meals[k] ?? []).filter((e) => e.id !== id) },
          }));
        },

        addBurn: (label, kcal) => {
          if (!Number.isFinite(kcal) || kcal <= 0) return;
          const k = todayKey();
          const entry = { id: uid(), label: label.trim(), kcal: Math.round(kcal) };
          patch((d) => ({ burned: { ...d.burned, [k]: [...(d.burned[k] ?? []), entry] } }));
        },

        removeBurn: (id) => {
          const k = todayKey();
          patch((d) => ({
            burned: { ...d.burned, [k]: (d.burned[k] ?? []).filter((e) => e.id !== id) },
          }));
        },

        setWeight: (kg, dateKey) => {
          if (!Number.isFinite(kg) || kg <= 0) return;
          const k = dateKey ?? todayKey();
          patch((d) => ({ weights: { ...d.weights, [k]: Math.round(kg * 10) / 10 } }));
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

        addProgram: (name, exerciseIds) => {
          const id = uid();
          patch((d) => ({
            programs: [...d.programs, { id, name: cleanName(name) || 'Program', exerciseIds }],
          }));
          return id;
        },

        updateProgram: (id, p) =>
          patch((d) => ({
            programs: d.programs.map((x) =>
              x.id === id
                ? {
                    ...x,
                    ...p,
                    ...(p.name !== undefined ? { name: cleanName(p.name) || x.name } : {}),
                  }
                : x,
            ),
          })),

        removeProgram: (id) => patch((d) => ({ programs: d.programs.filter((p) => p.id !== id) })),

        addLift: (exerciseId, sets, reps, kg, dateKey) => {
          const k = dateKey ?? todayKey();
          const line = { id: uid(), exerciseId, ...normalizeLift(sets, reps, kg) };
          patch((d) => ({ lifts: { ...d.lifts, [k]: [...(d.lifts[k] ?? []), line] } }));
        },

        removeLift: (id, dateKey) => {
          const k = dateKey ?? todayKey();
          patch((d) => ({
            lifts: { ...d.lifts, [k]: (d.lifts[k] ?? []).filter((e) => e.id !== id) },
          }));
        },

        closeDay: (dateKey, rating, text) => {
          if (!isRating(rating)) return;
          patch((d) => ({
            days: { ...d.days, [dateKey]: { rating, text: text.trim(), closedAt: Date.now() } },
          }));
        },

        addHabit: (draft) =>
          patch((d) => ({
            habits: [...d.habits, { ...draft, id: uid(), created: todayKey() }],
          })),

        updateHabit: (id, draft) =>
          patch((d) => ({ habits: d.habits.map((h) => (h.id === id ? { ...h, ...draft } : h)) })),

        removeHabit: (id) => patch((d) => ({ habits: d.habits.filter((h) => h.id !== id) })),

        reorderHabits: (ids) =>
          patch((d) => ({
            habits: ids
              .map((id) => d.habits.find((h) => h.id === id))
              .filter((h): h is Habit => Boolean(h)),
          })),

        loadSample: () => set({ data: seed() }),

        wipe: () => set((s) => ({ data: { ...emptyState(), lastBackup: s.data.lastBackup } })),

        replaceAll: (next) => set({ data: { ...normalizeState(next), sample: false } }),
      };
    },
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Only the record is saved — never `justDone` or anything else that is a moment.
      partialize: (s) => ({ data: s.data }),
      merge: (persisted, current) => ({
        ...current,
        data: normalizeState((persisted as { data?: unknown } | undefined)?.data),
      }),
    },
  ),
);

/** The library, for code that needs a name for an id no longer in the list. */
export const LIBRARY_BY_ID = new Map(EXERCISE_LIBRARY.map((e) => [e.id, e]));

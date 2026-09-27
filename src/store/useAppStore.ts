import { create } from 'zustand';
import { dkey, today } from '../domain/dates';
import { habitValue, isDone, normalizeValue } from '../domain/habits';
import type { AppState, Habit } from '../domain/types';
import { emptyState, seed } from './seed';

/**
 * Phase 2: everything lives in memory and is seeded on load. Phase 3 swaps `data` for a
 * SQLite-backed repository layer without changing any of these action signatures.
 */

const uid = (): string => Math.random().toString(36).slice(2, 9);

/** Fields the form supplies; the store fills in id and created. */
export type HabitDraft = Omit<Habit, 'id' | 'created'>;

type Store = {
  data: AppState;

  /** Habit id that just hit its goal, for one render, so the card can celebrate once. */
  justDone: string | null;
  clearJustDone: () => void;

  setValue: (habitId: string, dateKey: string, value: number) => void;
  addValue: (habitId: string, delta: number) => void;
  toggleComplete: (habitId: string, dateKey?: string) => void;

  /** Adds focus-timer minutes to today. Fractional — the display rounds, the total does not. */
  logFocus: (minutes: number) => void;


  addMeal: (label: string, kcal: number) => void;
  removeMeal: (id: string) => void;

  /** One weight per day; weighing again replaces the reading rather than adding to it. */
  setWeight: (kg: number, dateKey?: string) => void;

  addHabit: (draft: HabitDraft) => void;
  updateHabit: (id: string, draft: HabitDraft) => void;
  removeHabit: (id: string) => void;
  reorderHabits: (ids: string[]) => void;

  loadSample: () => void;
  wipe: () => void;
  replaceAll: (next: AppState) => void;
};

export const useAppStore = create<Store>((set, get) => ({
  data: seed(),
  justDone: null,

  clearJustDone: () => set({ justDone: null }),

  setValue: (habitId, dateKey, value) =>
    set((s) => ({
      data: {
        ...s.data,
        logs: {
          ...s.data.logs,
          [dateKey]: { ...s.data.logs[dateKey], [habitId]: normalizeValue(value) },
        },
      },
    })),

  addValue: (habitId, delta) => {
    const { data } = get();
    const habit = data.habits.find((h) => h.id === habitId);
    if (!habit) return;
    const k = dkey(today());
    const was = isDone(data.logs, habit, k);
    get().setValue(habitId, k, habitValue(data.logs, habit, k) + delta * habit.step);
    if (!was && isDone(get().data.logs, habit, k)) set({ justDone: habitId });
  },

  toggleComplete: (habitId, dateKey) => {
    const { data } = get();
    const habit = data.habits.find((h) => h.id === habitId);
    if (!habit) return;
    const k = dateKey ?? dkey(today());
    const was = isDone(data.logs, habit, k);
    get().setValue(habitId, k, was ? 0 : habit.target);
    if (!was) set({ justDone: habitId });
  },

  logFocus: (minutes) => {
    if (!Number.isFinite(minutes) || minutes <= 0) return;
    const k = dkey(today());
    set((s) => ({
      data: { ...s.data, focus: { ...s.data.focus, [k]: (s.data.focus[k] ?? 0) + minutes } },
    }));
  },

    const k = dateKey ?? dkey(today());
    set((s) => {
    });
  },

  addMeal: (label, kcal) => {
    if (!Number.isFinite(kcal) || kcal <= 0) return;
    const k = dkey(today());
    const entry = { id: uid(), label: label.trim(), kcal: Math.round(kcal) };
    set((s) => ({
      data: { ...s.data, meals: { ...s.data.meals, [k]: [...(s.data.meals[k] ?? []), entry] } },
    }));
  },

  removeMeal: (id) => {
    const k = dkey(today());
    set((s) => ({
      data: {
        ...s.data,
        meals: { ...s.data.meals, [k]: (s.data.meals[k] ?? []).filter((e) => e.id !== id) },
      },
    }));
  },

  setWeight: (kg, dateKey) => {
    if (!Number.isFinite(kg) || kg <= 0) return;
    const k = dateKey ?? dkey(today());
    set((s) => ({
      data: { ...s.data, weights: { ...s.data.weights, [k]: Math.round(kg * 10) / 10 } },
    }));
  },

  addHabit: (draft) =>
    set((s) => ({
      data: {
        ...s.data,
        habits: [...s.data.habits, { ...draft, id: uid(), created: dkey(today()) }],
      },
    })),

  updateHabit: (id, draft) =>
    set((s) => ({
      data: {
        ...s.data,
        habits: s.data.habits.map((h) => (h.id === id ? { ...h, ...draft } : h)),
      },
    })),

  removeHabit: (id) =>
    set((s) => ({ data: { ...s.data, habits: s.data.habits.filter((h) => h.id !== id) } })),

  reorderHabits: (ids) =>
    set((s) => ({
      data: {
        ...s.data,
        habits: ids
          .map((id) => s.data.habits.find((h) => h.id === id))
          .filter((h): h is Habit => Boolean(h)),
      },
    })),

  loadSample: () => set({ data: seed() }),

  wipe: () => set((s) => ({ data: { ...emptyState(), lastBackup: s.data.lastBackup } })),

  // These four arrived after the backup format was fixed, so a file written without them
  // is still valid — it just has no history for them.
  replaceAll: (next) =>
    set({
      data: {
        ...next,
        focus: next.focus ?? {},
        meals: next.meals ?? {},
        weights: next.weights ?? {},
        sample: false,
      },
    }),
}));

import { addDays, dkey, today } from '../domain/dates';
import { TIME_UNIT } from '../domain/duration';
import { weekStart } from '../domain/focus';
import type {
  AppState,
  FocusMap,
  Habit,
  LogMap,
  MealMap,
  Weekday,
  WeightMap,
} from '../domain/types';

/**
 * Sample data. Deterministic: the same seed always produces the same 90 days of history,
 * so screenshots and manual checks are stable.
 */

/** mulberry32 — small deterministic PRNG. */
function mulberry32(a: number): () => number {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALL: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

type SeedHabit = Omit<Habit, 'created'>;

const HABITS: SeedHabit[] = [
  {
    id: 'steps',
    name: 'Steps',
    type: 'count',
    target: 10000,
    unit: 'steps',
    step: 500,
    days: ALL,
    category: 'steps',
  },
  {
    id: 'strength',
    name: 'Weight training',
    type: 'check',
    target: 1,
    unit: '',
    step: 1,
    days: [1, 2, 4, 5],
    category: 'strength',
  },
  {
    id: 'study',
    name: 'Study',
    type: 'count',
    // Time is stored in minutes and read as a duration — six hours, a quarter hour a press.
    target: 360,
    unit: TIME_UNIT,
    step: 15,
    days: [1, 2, 3, 4, 5],
    category: 'studying',
  },
  {
    id: 'read',
    name: 'Reading',
    type: 'count',
    target: 10,
    unit: 'pages',
    step: 1,
    days: ALL,
    category: 'reading',
  },
  {
    id: 'run',
    name: 'Morning run',
    type: 'count',
    target: 5,
    unit: 'km',
    step: 1,
    days: [1, 3, 5, 6],
    category: 'run',
  },
  {
    id: 'water',
    name: 'Water',
    type: 'count',
    target: 8,
    unit: 'glasses',
    step: 1,
    days: ALL,
    category: 'water',
  },
  {
    id: 'med',
    name: 'Meditation',
    type: 'check',
    target: 1,
    unit: '',
    step: 1,
    days: ALL,
    category: 'meditate',
  },
  {
    id: 'sleep',
    name: 'In bed by 23:30',
    type: 'check',
    target: 1,
    unit: '',
    step: 1,
    days: ALL,
    category: 'sleep',
  },
];

/**
 * Today is left mid-progress on purpose: one habit finished, the rest spread across the
 * ramp, so the card wall shows every band the moment the app opens.
 */
const PARTIAL: Record<string, number> = {
  steps: 7240,
  study: 90,
  read: 10,
  run: 3,
  water: 2,
};

export function seed(): AppState {
  const r = mulberry32(11);
  const t = today();
  const created = dkey(addDays(t, -90));
  const habits: Habit[] = HABITS.map((h) => ({ ...h, created }));

  // 90 days of history: a stronger recent stretch, a looser one before it.
  const logs: LogMap = {};
  for (let i = 1; i <= 90; i++) {
    const d = addDays(t, -i);
    const k = dkey(d);
    const p = i < 14 ? 0.88 : 0.7;
    for (const h of habits) {
      if (!h.days.includes(d.getDay() as Weekday)) continue;
      const x = r();
      if (x < p) {
        (logs[k] ??= {})[h.id] = h.target;
      } else if (x < p + 0.15 && h.type === 'count') {
        const partial = Math.round((h.target * (0.25 + r() * 0.5)) / h.step) * h.step;
        (logs[k] ??= {})[h.id] = Math.max(h.step, partial);
      }
    }
  }

  const todayKey = dkey(t);
  logs[todayKey] = {};
  for (const h of habits) {
    if (h.days.includes(t.getDay() as Weekday) && PARTIAL[h.id] !== undefined) {
      logs[todayKey][h.id] = PARTIAL[h.id];
    }
  }
  if (habits.some((h) => h.id === 'med' && h.days.includes(t.getDay() as Weekday))) {
    logs[todayKey].med = 1;
  }

  // Focus time for the week so far, so the timer's week has something in it on first run.
  // Only the days that have already happened — a seeded Friday on a Tuesday would be a lie.
  const focus: FocusMap = {};
  const start = weekStart(t);
  for (let i = 0; i < 7; i++) {
    const d = addDays(start, i);
    if (d.getTime() > t.getTime()) break;
    const x = r();
    if (x < 0.25) continue; // a day with no focus at all
    focus[dkey(d)] = 25 * (1 + Math.floor(x * 9));
  }

  // states on first open, and the days before it are uneven — a demo week of five out of
  // five every day would set an expectation the app has no business setting.
  const weekFirst = weekStart(t);
  for (let i = 0; i < 7; i++) {
    const d = addDays(weekFirst, i);
    if (d.getTime() >= t.getTime()) break;
  }

  const meals: MealMap = {
    [dkey(t)]: [
      { id: 's1', label: 'Breakfast', kcal: 480 },
      { id: 's2', label: 'Coffee', kcal: 90 },
      { id: 's3', label: 'Lunch', kcal: 720 },
    ],
  };

  // A month of weigh-ins, thinned out — nobody stands on a scale every morning.
  const weights: WeightMap = {};
  for (let i = 30; i >= 0; i--) {
    if (r() < 0.45) continue;
    weights[dkey(addDays(t, -i))] =
      Math.round((79.6 - (30 - i) * 0.035 + (r() - 0.5) * 0.5) * 10) / 10;
  }
  weights[dkey(t)] = 78.4;

}

/** A clean slate. */
export const emptyState = (): AppState => ({
  v: 3,
  sample: false,
  habits: [],
  logs: {},
  focus: {},
  meals: {},
  weights: {},
  lastBackup: null,
});

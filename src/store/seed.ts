import { addDays, dkey, today } from '../domain/dates';
import { TIME_UNIT } from '../domain/duration';
import { weekStart } from '../domain/focus';
import {
  EXERCISE_LIBRARY,
  addDraftSet,
  expandSets,
  newDraft,
  workoutsFromLifts,
} from '../domain/gym';
import type {
  AppState,
  BurnMap,
  CycleMap,
  Quit,
  QuitReset,
  DayMap,
  DayRating,
  FocusMap,
  Habit,
  LiftEntry,
  LiftMap,
  LogMap,
  MealMap,
  Program,
  Topic,
  Weekday,
  StepsMap,
  WeightMap,
  WorkoutDraft,
} from '../domain/types';
import { DEFAULT_PREFS } from '../domain/prefs';
import { DEFAULT_GOALS, DEFAULT_PROFILE, DEFAULT_SECTIONS } from '../domain/profile';
import { linkOf } from '../domain/links';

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
    // Three times a week, any days — and done by the Gym page, not by hand.
    id: 'strength',
    name: 'Gym',
    type: 'check',
    target: 1,
    unit: '',
    step: 1,
    days: ALL,
    category: 'strength',
    perWeek: 3,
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
    type: 'check',
    target: 1,
    unit: '',
    step: 1,
    days: ALL,
  },
  {
    // Filled by closing the day.
    id: 'journal',
    name: 'Journal',
    type: 'check',
    target: 1,
    unit: '',
    step: 1,
    days: ALL,
    category: 'journal',
  },
  {
    // Archived: off the wall, restorable from Settings.
    id: 'cold',
    name: 'Cold shower',
    type: 'check',
    target: 1,
    unit: '',
    step: 1,
    days: ALL,
    category: 'default',
    archived: true,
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
      // A linked habit's days come from its page — the workouts, the focus time, the
      // journal — not from invented manual entries.
      if (linkOf(h)) continue;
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

  // A morning and a lunch weighed out, food by food, and a snack added as calories alone.
  const meals: MealMap = {
    [dkey(t)]: [
      {
        id: 's1',
        label: 'Egg, whole, boiled or poached',
        kcal: 143,
        protein: 12.4,
        fat: 10,
        carbs: 1,
        grams: 100,
        portion: '2 × 1 egg',
        food: 'usda:2707154',
        slot: 'breakfast',
      },
      {
        id: 's2',
        label: 'Bread, whole wheat, toasted',
        kcal: 160,
        protein: 8,
        fat: 2.4,
        carbs: 27,
        grams: 56,
        portion: '2 × 1 slice',
        slot: 'breakfast',
      },
      {
        id: 's3',
        label: 'Chicken breast, baked, broiled, or roasted, skin not eaten',
        kcal: 193,
        protein: 36.2,
        fat: 4.2,
        carbs: 0,
        grams: 120,
        portion: '1 breast',
        food: 'usda:2705956',
        slot: 'lunch',
      },
      {
        id: 's4',
        label: 'Rice, white, cooked',
        kcal: 205,
        protein: 4.3,
        fat: 0.4,
        carbs: 44.5,
        grams: 158,
        portion: '1 cup',
        slot: 'lunch',
      },
      { id: 's5', label: '', kcal: 250, slot: 'snack' },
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

  // Two weeks of steps, a quieter day now and then; today not counted yet.
  const steps: StepsMap = {};
  for (let i = 14; i >= 1; i--) {
    if (r() < 0.15) continue;
    steps[dkey(addDays(t, -i))] = Math.round((5200 + r() * 7400) / 10) * 10;
  }

  const burned: BurnMap = {
    [dkey(t)]: [{ id: 'b1', label: 'Gym', kcal: 380 }],
    [dkey(addDays(t, -1))]: [{ id: 'b2', label: 'Evening walk', kcal: 210 }],
  };

  for (let i = 1; i < 30; i++) {
    if (r() < 0.5) continue;
    ];
  }

  // Any day the week above did not reach — on a Monday that is all of them.
  for (let i = 1; i < 30; i++) {
  }

    id,
    name,
    target,
    created,
    category: 'daily',
    days: [],
    note: '',
    ...more,
  });
      category: 'evening',
      note: 'Morning and evening, a hundred times.',
    }),
  ];

  const topics: Topic[] = [
    {
      id: 't1',
      subject: 'Java',
      name: 'OOP basics',
      status: 'done',
      minutes: 150,
      created,
      doneOn: dkey(addDays(t, -20)),
    },
    {
      id: 't2',
      subject: 'Java',
      name: 'Collections',
      status: 'done',
      minutes: 125,
      created,
      // Finished today, so the sample shows it on the list until midnight.
      doneOn: dkey(t),
    },
    { id: 't3', subject: 'Java', name: 'Generics', status: 'doing', minutes: 75, created },
    { id: 't4', subject: 'Java', name: 'Streams and lambdas', status: 'todo', minutes: 0, created },
    { id: 't5', subject: 'Java', name: 'Concurrency', status: 'todo', minutes: 0, created },
    {
      id: 't6',
      subject: 'SQL',
      name: 'Joins',
      status: 'done',
      minutes: 60,
      created,
      doneOn: dkey(addDays(t, -30)),
    },
    { id: 't7', subject: 'SQL', name: 'Indexes', status: 'todo', minutes: 0, created },
  ];

  const programs: Program[] = [
    {
      id: 'p1',
      name: 'Push',
      exerciseIds: [
        'bench-press',
        'incline-db-press',
        'overhead-press',
        'lateral-raise',
        'tricep-pushdown',
      ],
    },
    {
      id: 'p2',
      name: 'Pull',
      exerciseIds: ['deadlift', 'barbell-row', 'lat-pulldown', 'face-pull', 'barbell-curl'],
    },
    {
      id: 'p3',
      name: 'Legs',
      exerciseIds: ['squat', 'leg-press', 'romanian-deadlift', 'leg-curl', 'calf-raise'],
    },
  ];
  // Where each lift starts eight weeks ago, and how much it gains a week.
  const START: Record<string, [number, number, number, number]> = {
    // sets, reps, kg, weekly gain
    'bench-press': [4, 8, 70, 1.25],
    'incline-db-press': [3, 10, 24, 0.5],
    'overhead-press': [4, 6, 45, 0.75],
    'lateral-raise': [3, 15, 10, 0.25],
    'tricep-pushdown': [3, 12, 30, 0.5],
    deadlift: [3, 5, 130, 2.5],
    'barbell-row': [4, 8, 70, 1.25],
    'lat-pulldown': [3, 10, 60, 1],
    'face-pull': [3, 15, 25, 0.5],
    'barbell-curl': [3, 10, 30, 0.5],
    squat: [4, 6, 100, 2.5],
    'leg-press': [3, 10, 180, 5],
    'romanian-deadlift': [3, 8, 90, 1.25],
    'leg-curl': [3, 12, 40, 0.5],
    'calf-raise': [4, 15, 60, 1],
  };
  // Eight weeks of saved workouts. Today's, if today is a training day, is still being
  // entered: a draft with its first two lifts done.
  const lifts: LiftMap = {};
  let workoutDraft: WorkoutDraft | null = null;
  let n = 0;
  for (let i = 56; i >= 0; i--) {
    const d = addDays(t, -i);
    const dow = d.getDay();
    const program =
      dow === 1 ? programs[0] : dow === 3 ? programs[1] : dow === 5 ? programs[2] : null;
    if (!program || (i > 0 && r() < 0.12)) continue;
    const weeks = (56 - i) / 7;
    const day: LiftEntry[] = [];
    for (const ex of program.exerciseIds.slice(0, i === 0 ? 2 : undefined)) {
      const [sets, reps, kg, gain] = START[ex];
      const w = Math.round((kg + gain * weeks + (r() - 0.5) * gain) * 4) / 4;
      day.push({ id: `l${n++}`, exerciseId: ex, sets, reps, kg: Math.max(0, w) });
    }
    if (i > 0) {
      lifts[dkey(d)] = day;
      continue;
    }
    let draft = newDraft(dkey(d), program.name, program.exerciseIds, program.id);
    for (const s of expandSets(day)) {
      const ex = day.find((l) => l.id === s.entryId)!.exerciseId;
      draft = addDraftSet(draft, ex, { id: `s${n++}`, kg: s.kg, reps: s.reps });
    }
    workoutDraft = draft;
  }

  const LINES = [
    'Spent most of the afternoon on Java generics; the wildcard rules finally started to make sense.',
    'Training went well, the bench moved faster than last week and nothing hurt.',
    'Lost an hour to my phone in the evening and I want that hour back tomorrow.',
    'Ate better than usual, cooked at home, and drank enough water for once.',
    'Talked to my family for a long time, which I should do more often than I do.',
    'Tomorrow the plan is simple: study before noon, train after, sleep before midnight.',
  ];
  const days: DayMap = {};
  for (let i = 1; i <= 24; i++) {
    if (r() < 0.12) continue;
    const text = Array.from({ length: 16 }, (_, k) => LINES[(i + k) % LINES.length]).join(' ');
    // Training days go a little better — enough for Mood's insights to have something to
    // say about the sample.
    const trained = lifts[dkey(addDays(t, -i))] !== undefined;
    days[dkey(addDays(t, -i))] = {
      rating: Math.min(5, 2 + Math.floor(r() * 3) + (trained ? 1 : 0)) as DayRating,
      text,
      closedAt: addDays(t, -i).getTime() + 22 * 3_600_000,
    };
  }
  // Yesterday is closed, so the sample does not open on the must-close sheet.
  days[dkey(addDays(t, -1))] ??= { rating: 4, text: LINES.join(' '), closedAt: 0 };

  // Three periods, 28 and 29 days apart — for the Cycle page, whose section is off in the
  // sample as it is by default. The next one is due in a day or two.
  // Two things given up, one on its third try — for the Quit page, off in the sample too.
  const ago = (n: number) => dkey(addDays(t, -n));
  const quits: Quit[] = [
    {
      id: 'qt1',
      name: 'Smoking',
      since: ago(43),
      dailyCost: 25,
      created: ago(120),
      kind: 'smoking',
    },
    {
      id: 'qt2',
      name: 'Energy drinks',
      since: ago(12),
      dailyCost: 8,
      created: ago(40),
      kind: 'caffeine',
    },
  ];
  const quitResets: QuitReset[] = [
    { id: 'qr1', quitId: 'qt1', started: ago(120), ended: ago(95) },
    { id: 'qr2', quitId: 'qt1', started: ago(95), ended: ago(43) },
    { id: 'qr3', quitId: 'qt2', started: ago(40), ended: ago(12) },
  ];

  const cycle: CycleMap = {};
  const FLOW = [3, 4, 3, 2, 1] as const;
  for (const [ago, length] of [
    [84, 5],
    [56, 5],
    [27, 4],
  ] as const) {
    for (let d = 0; d < length; d++) {
      cycle[dkey(addDays(t, -ago + d))] = {
        flow: FLOW[d],
        symptoms: d === 0 ? ['cramps', 'fatigue'] : d === 1 ? ['cramps', 'backache'] : [],
      };
    }
  }

  return {
    v: 3,
    sample: true,
    habits,
    logs,
    focus,
    meals,
    weights,
    burned,
    topics,
    activeTopic: 't3',
    exercises: EXERCISE_LIBRARY.map((e) => ({ ...e })),
    programs,
    workouts: workoutsFromLifts(lifts, programs),
    workoutDraft,
    days,
    since: created,
    lastBackup: null,
    // The sample is for looking around, not for the first-run setup.
    profile: { ...DEFAULT_PROFILE, setupDone: true },
    sections: DEFAULT_SECTIONS,
    goals: DEFAULT_GOALS,
    cycle,
    quits,
    quitResets,
    currency: 'TRY',
    steps,
    prefs: DEFAULT_PREFS,
  };
}

/** A clean slate. `since` is today: nothing before it will ever be asked for. */
export const emptyState = (): AppState => ({
  v: 3,
  sample: false,
  habits: [],
  logs: {},
  focus: {},
  meals: {},
  weights: {},
  burned: {},
  topics: [],
  activeTopic: null,
  exercises: EXERCISE_LIBRARY.map((e) => ({ ...e })),
  programs: [],
  workouts: [],
  workoutDraft: null,
  days: {},
  since: dkey(today()),
  lastBackup: null,
  profile: DEFAULT_PROFILE,
  sections: DEFAULT_SECTIONS,
  goals: DEFAULT_GOALS,
  cycle: {},
  quits: [],
  quitResets: [],
  currency: 'TRY',
  steps: {},
  prefs: DEFAULT_PREFS,
});

import {
  ACTIVITY_LEVELS,
  BODY_GOALS,
  CURRENCIES,
  QUIT_KINDS,
  SECTIONS,
  type Currency,
  type CycleEntry,
  type CycleMap,
  type Goals,
  type Place,
  type Profile,
  type Quit,
  type QuitKind,
  type QuitReset,
  type Sections,
} from './types';

/**
 * The person, their sections and goals — and the two logs added with them, the cycle and
 * what was given up — read back safely.
 *
 * All of it lives in the record (`AppState`), so every value that comes back from the
 * database or an old save is checked here: a wrong shape starts from the default rather
 * than reaching a page.
 */

export const NAME_MAX = 40;
export const EAT_LIMITS = { min: 800, max: 6000 } as const;
export const BURN_LIMITS = { min: 50, max: 3000 } as const;
export const HEIGHT_LIMITS = { min: 100, max: 250 } as const;
export const WEIGHT_LIMITS = { min: 30, max: 300 } as const;
const BIRTH_YEAR_LIMITS = { min: 1900, max: 2100 } as const;
/** Weeks to a target weight — the same as `WEEKS_LIMITS` in `plan.ts`, which imports from here. */
export const TARGET_WEEKS_LIMITS = { min: 1, max: 104 } as const;

export const DEFAULT_PROFILE: Profile = {
  firstName: '',
  lastName: '',
  sex: null,
  birthYear: null,
  heightCm: null,
  activity: null,
  goal: null,
  targetKg: null,
  targetWeeks: null,
  setupDone: false,
};

/**
 * Today and the pages there have always been; the cycle and quitting are chosen. The setup
 * asks which are kept before anything else.
 */
export const DEFAULT_SECTIONS: Sections = {
  study: true,
  gym: true,
  calories: true,
  mood: true,
  cycle: false,
  quit: false,
};

export const DEFAULT_GOALS: Goals = { eat: 2200, burn: 500 };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** Whitespace folded, the length capped — a name is used as typed otherwise. */
export const cleanPersonName = (v: unknown): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) : '';

/** A number inside the limits, rounded to `places`, or null. */
function within(v: unknown, lim: { min: number; max: number }, places = 0): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < lim.min || v > lim.max) return null;
  const f = 10 ** places;
  return Math.round(v * f) / f;
}

const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | null =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : null;

export function normalizeProfile(raw: unknown): Profile {
  if (!isRecord(raw)) return DEFAULT_PROFILE;
  return {
    firstName: cleanPersonName(raw.firstName),
    lastName: cleanPersonName(raw.lastName),
    sex: oneOf(raw.sex, ['female', 'male'] as const),
    birthYear: within(raw.birthYear, BIRTH_YEAR_LIMITS),
    heightCm: within(raw.heightCm, HEIGHT_LIMITS),
    activity: oneOf(raw.activity, ACTIVITY_LEVELS),
    goal: oneOf(raw.goal, BODY_GOALS),
    targetKg: within(raw.targetKg, WEIGHT_LIMITS, 1),
    targetWeeks: within(raw.targetWeeks, TARGET_WEEKS_LIMITS),
    setupDone: raw.setupDone === true,
  };
}

/**
 * Each section on or off; anything missing or of the wrong type takes its default. A record
 * from before the Calories page kept calories on the Gym page, so its answer is the Gym's.
 */
export function normalizeSections(raw: unknown): Sections {
  const r = isRecord(raw) ? raw : {};
  const out = Object.fromEntries(
    SECTIONS.map((s) => [s, typeof r[s] === 'boolean' ? r[s] : DEFAULT_SECTIONS[s]]),
  ) as Sections;
  if (typeof r.calories !== 'boolean' && typeof r.gym === 'boolean') out.calories = r.gym;
  return out;
}

const clampGoal = (v: unknown, lim: { min: number; max: number }, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.round(Math.min(lim.max, Math.max(lim.min, v)))
    : fallback;

export function normalizeGoals(raw: unknown): Goals {
  const r = isRecord(raw) ? raw : {};
  return {
    eat: clampGoal(r.eat, EAT_LIMITS, DEFAULT_GOALS.eat),
    burn: clampGoal(r.burn, BURN_LIMITS, DEFAULT_GOALS.burn),
  };
}

/** One of `CURRENCIES`; anything else is the lira, the default. */
export const normalizeCurrency = (raw: unknown): Currency => oneOf(raw, CURRENCIES) ?? 'TRY';

/**
 */
  if (listed) return placeOfCity(listed);
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 80) : '';
  const area = typeof raw.area === 'string' ? raw.area.trim().slice(0, 120) : '';
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (v: unknown): v is string => typeof v === 'string' && DATE.test(v);

/** Flow 0–4 and a list of symptom names; a day with neither is not kept. */
export function normalizeCycle(raw: unknown): CycleMap {
  if (!isRecord(raw)) return {};
  const out: CycleMap = {};
  for (const [date, v] of Object.entries(raw)) {
    if (!isDate(date) || !isRecord(v)) continue;
    const flow = typeof v.flow === 'number' && [0, 1, 2, 3, 4].includes(v.flow) ? v.flow : 0;
    const symptoms = Array.isArray(v.symptoms)
      ? [...new Set(v.symptoms.filter((s): s is string => typeof s === 'string' && s !== ''))]
      : [];
    if (flow || symptoms.length) out[date] = { flow: flow as CycleEntry['flow'], symptoms };
  }
  return out;
}

export function normalizeQuits(raw: unknown): Quit[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((q): Quit[] => {
    if (!isRecord(q) || typeof q.id !== 'string' || !isDate(q.since)) return [];
    const name = cleanPersonName(q.name);
    if (!name) return [];
    const cost =
      typeof q.dailyCost === 'number' && Number.isFinite(q.dailyCost) && q.dailyCost > 0
        ? Math.round(q.dailyCost * 100) / 100
        : null;
    return [
      {
        id: q.id,
        name,
        since: q.since,
        dailyCost: cost,
        created: isDate(q.created) ? q.created : q.since,
        kind: (QUIT_KINDS as readonly unknown[]).includes(q.kind) ? (q.kind as QuitKind) : null,
      },
    ];
  });
}

export function normalizeQuitResets(raw: unknown): QuitReset[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (r): r is QuitReset =>
      isRecord(r) &&
      typeof r.id === 'string' &&
      typeof r.quitId === 'string' &&
      isDate(r.started) &&
      isDate(r.ended),
  );
}

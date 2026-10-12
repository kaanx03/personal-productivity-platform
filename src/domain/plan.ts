import { EAT_LIMITS, TARGET_WEEKS_LIMITS } from './profile';
import type { Activity, BodyGoal, Profile, Sex } from './types';

/**
 * The calorie plan the first-run setup offers: what the body uses in a day, and from that,
 * a goal to eat, split into protein, fat and carbohydrate (`macroTargets`). There used to
 * be a goal to burn as well; the owner had it removed (October 2026): what a day burns
 * cannot be known well enough to plan against.
 *
 * Mifflin–St Jeor for the resting rate — the equation most dietitians reach for — times
 * the usual activity factors. It is an estimate for a healthy adult, and the setup says so;
 * every figure can be changed in Settings afterwards.
 */

/** The standard multipliers from resting to daily use, lowest to highest. */
const ACTIVITY_FACTOR: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very: 1.9,
};

/** Roughly what a kilogram of body weight is worth in kilocalories. */
const KCAL_PER_KG = 7700;
/** Below daily use when losing — about 0.45 kg a week, a pace that can be kept. */
const DEFICIT = 500;
/** Above daily use when building muscle — enough to grow without mostly adding fat. */
const SURPLUS = 300;
/**
 * The most a day is asked to change, however soon the target: about 0.9 kg a week down or
 * 0.45 kg a week up. Faster than that is not a plan a body keeps to, so a target date that
 * needs more is met as closely as these allow, and the plan says so.
 */
const MAX_DEFICIT = 1000;
const MAX_SURPLUS = 500;
/** How far ahead a target date can be set, in weeks. */
export const WEEKS_LIMITS = TARGET_WEEKS_LIMITS;
/** Never plan eating under this, whatever the arithmetic says. */
const EAT_FLOOR: Record<Sex, number> = { female: 1200, male: 1500 };
/** The ages the equation is meant for. */
export const AGE_LIMITS = { min: 14, max: 100 } as const;

export type PlanInput = {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: Activity;
  goal: BodyGoal;
  targetKg?: number | null;
  /** Weeks the person wants to reach `targetKg` in; without it the usual pace is planned. */
  targetWeeks?: number | null;
};

export type Plan = {
  /** Kilocalories a day at rest. */
  bmr: number;
  /** Kilocalories a day with the activity counted. */
  tdee: number;
  eat: number;
  /** Grams a day of each, from `eat`, the weight and the goal (`macroTargets`). */
  macros: Macros;
  /** Expected change a week, signed: negative while losing. 0 when maintaining. */
  kgPerWeek: number;
  /** Weeks to the target weight at that pace, when there is one and it lies that way. */
  weeks: number | null;
  /**
   * Kilocalories a day the target date asks for, above or below daily use — when one was
   * given. More than the plan could give (`limited`) when the date is too near.
   */
  asked: number | null;
  limited: boolean;
};

/** Mifflin–St Jeor: `10·kg + 6.25·cm − 5·age`, then +5 for men and −161 for women. */
export const bmr = (sex: Sex, age: number, heightCm: number, weightKg: number): number =>
  10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);

export const tdee = (restingKcal: number, activity: Activity): number =>
  restingKcal * ACTIVITY_FACTOR[activity];

const clamp = (n: number, lim: { min: number; max: number }): number =>
  Math.min(lim.max, Math.max(lim.min, n));

/** Calories are planned in fifties — a label on a packet is not more exact than that. */
const round50 = (n: number): number => Math.round(n / 50) * 50;
const floor50 = (n: number): number => Math.floor(n / 50) * 50;
const ceil50 = (n: number): number => Math.ceil(n / 50) * 50;

/**
 * The daily change a target date asks for: the kilos between, in kilocalories, over its
 * days. Null without a date, or when the target is not the way the goal points.
 */
function askedChange(p: PlanInput): number | null {
  if (p.goal === 'maintain' || p.targetKg == null || !p.targetWeeks) return null;
  const gap = p.targetKg - p.weightKg;
  if (p.goal === 'lose' ? gap >= 0 : gap <= 0) return null;
  return (Math.abs(gap) * KCAL_PER_KG) / (p.targetWeeks * 7);
}

/** Weeks the usual pace needs to cover the gap to a target — the date offered first. */
export function usualWeeks(goal: BodyGoal, weightKg: number, targetKg: number): number {
  const perWeek = ((goal === 'gain' ? SURPLUS : DEFICIT) * 7) / KCAL_PER_KG;
  const weeks = Math.ceil(Math.abs(targetKg - weightKg) / perWeek);
  return clamp(weeks, WEEKS_LIMITS);
}

/**
 * Weeks from `weightKg` to `targetKg` at `kgPerWeek`, rounded up — or null when there is no
 * target, no movement, or the target lies the other way (losing toward a heavier weight).
 */
export function weeksTo(weightKg: number, targetKg: number | null | undefined, kgPerWeek: number) {
  if (targetKg == null || kgPerWeek === 0) return null;
  const gap = targetKg - weightKg;
  if (gap === 0 || Math.sign(gap) !== Math.sign(kgPerWeek)) return null;
  return Math.ceil(gap / kgPerWeek);
}

export function buildPlan(p: PlanInput): Plan {
  const resting = bmr(p.sex, p.age, p.heightCm, p.weightKg);
  const daily = tdee(resting, p.activity);
  const asked = askedChange(p);
  const cap = p.goal === 'lose' ? MAX_DEFICIT : MAX_SURPLUS;
  const change = asked === null ? (p.goal === 'lose' ? DEFICIT : SURPLUS) : Math.min(asked, cap);
  const aim = p.goal === 'lose' ? daily - change : p.goal === 'gain' ? daily + change : daily;
  // Losing never plans eating under the resting rate or the floor for the sex.
  const floor = p.goal === 'lose' ? Math.max(resting, EAT_FLOOR[p.sex]) : 0;
  // With a date, the fifty is rounded toward the goal, so the plan is never slower than
  // asked because of the rounding; without one, to the nearest.
  // At the cap the fifty goes the other way, so rounding never takes the plan past it.
  const toward = p.goal === 'lose' ? floor50 : ceil50;
  const away = p.goal === 'lose' ? ceil50 : floor50;
  const rounded = asked === null ? round50(aim) : asked > cap ? away(aim) : toward(aim);
  const eat = clamp(p.goal === 'lose' ? Math.max(rounded, ceil50(floor)) : rounded, EAT_LIMITS);
  const kgPerWeek =
    p.goal === 'maintain' ? 0 : Math.round((((eat - daily) * 7) / KCAL_PER_KG) * 100) / 100;
  return {
    bmr: Math.round(resting),
    tdee: Math.round(daily),
    eat,
    macros: macroTargets(eat, p.weightKg, p.goal),
    kgPerWeek,
    weeks: weeksTo(p.weightKg, p.targetKg, kgPerWeek),
    asked: asked === null ? null : Math.round(asked),
    limited: asked !== null && (asked > cap || (p.goal === 'lose' && daily - asked < floor)),
  };
}

/** Grams a day of protein, fat and carbohydrate. */
export type Macros = { protein: number; fat: number; carbs: number };

/** Protein for each kilogram of body weight, by goal: more to keep muscle while losing. */
const PROTEIN_PER_KG: Record<BodyGoal, number> = { lose: 2, maintain: 1.6, gain: 1.8 };
/** Protein when no weight is known, as a share of the day's calories. */
const PROTEIN_SHARE = 0.25;
/** Never more of the day's calories than this from protein, however heavy the person. */
const PROTEIN_MAX_SHARE = 0.35;
/** Fat's share of the day's calories. */
const FAT_SHARE = 0.28;

/**
 * The day's eating goal split into grams: protein by body weight and goal (the usual
 * sports-nutrition figures, 1.6 to 2 g a kilo), fat at 28% of the calories, carbohydrate
 * the rest — 4 kcal a gram for protein and carbohydrate, 9 for fat. Without a weight,
 * protein is a quarter of the calories. Whole grams.
 */
export function macroTargets(
  eatKcal: number,
  weightKg: number | null | undefined,
  goal: BodyGoal | null | undefined,
): Macros {
  const kcal = Math.max(0, eatKcal);
  const byWeight = weightKg && weightKg > 0 ? weightKg * PROTEIN_PER_KG[goal ?? 'maintain'] : null;
  const protein = Math.round(
    Math.min(byWeight ?? (kcal * PROTEIN_SHARE) / 4, (kcal * PROTEIN_MAX_SHARE) / 4),
  );
  const fat = Math.round((kcal * FAT_SHARE) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { protein, fat, carbs };
}

/** Age in whole years this calendar year — the setup asks the age and keeps the year. */
export const ageFrom = (birthYear: number, today: Date): number => today.getFullYear() - birthYear;
export const birthYearFor = (age: number, today: Date): number => today.getFullYear() - age;

/**
 * The plan for a person as recorded, with their latest weight — or null while anything the
 * equation needs is unanswered. Nothing is guessed: a plan built on a default age would
 * look exactly as sure of itself as a real one.
 */
export function planFor(profile: Profile, weightKg: number | undefined, today: Date): Plan | null {
  const { sex, birthYear, heightCm, activity, goal, targetKg, targetWeeks } = profile;
  if (!sex || birthYear === null || heightCm === null || !activity || !goal || !weightKg) {
    return null;
  }
  const age = ageFrom(birthYear, today);
  if (age < AGE_LIMITS.min || age > AGE_LIMITS.max) return null;
  return buildPlan({ sex, age, heightCm, weightKg, activity, goal, targetKg, targetWeeks });
}

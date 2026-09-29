import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE } from './profile';
import { ageFrom, birthYearFor, bmr, buildPlan, planFor, tdee, usualWeeks, weeksTo } from './plan';
import type { PlanInput } from './plan';

const man: PlanInput = {
  sex: 'male',
  age: 30,
  heightCm: 180,
  weightKg: 80,
  activity: 'moderate',
  goal: 'maintain',
};

describe('bmr and tdee', () => {
  it('follow Mifflin–St Jeor', () => {
    // 800 + 1125 − 150 + 5
    expect(bmr('male', 30, 180, 80)).toBe(1780);
    // 600 + 1025 − 125 − 161
    expect(bmr('female', 25, 164, 60)).toBe(1339);
  });

  it('scale by the activity factor', () => {
    expect(tdee(1780, 'moderate')).toBeCloseTo(2759);
    expect(tdee(1780, 'sedentary')).toBeCloseTo(2136);
  });
});

describe('buildPlan', () => {
  it('eats what the day uses when maintaining', () => {
    const p = buildPlan(man);
    expect(p.tdee).toBe(2759);
    expect(p.eat).toBe(2750);
    expect(p.burn).toBe(300);
    expect(p.kgPerWeek).toBe(0);
    expect(p.weeks).toBeNull();
  });

  it('plans 500 under when losing, about 0.45 kg a week', () => {
    const p = buildPlan({ ...man, goal: 'lose', targetKg: 75 });
    expect(p.eat).toBe(2250);
    expect(p.burn).toBe(400);
    expect(p.kgPerWeek).toBeCloseTo(-0.46, 2);
    expect(p.weeks).toBe(11);
  });

  it('plans 300 over when building muscle', () => {
    const p = buildPlan({ ...man, goal: 'gain', targetKg: 84 });
    expect(p.eat).toBe(3050);
    expect(p.burn).toBe(250);
    // 3,050 against 2,759 a day: 291 over, 0.26 kg a week, 4 kg in 16 weeks.
    expect(p.kgPerWeek).toBeCloseTo(0.26, 2);
    expect(p.weeks).toBe(16);
  });

  it('never plans eating under the resting rate or the floor', () => {
    const small: PlanInput = {
      sex: 'female',
      age: 60,
      heightCm: 150,
      weightKg: 45,
      activity: 'sedentary',
      goal: 'lose',
    };
    const p = buildPlan(small);
    // Resting 976, daily 1171 — 500 under would be 671.
    expect(p.eat).toBe(1200);
    expect(p.eat).toBeGreaterThanOrEqual(p.bmr);
  });

  it('keeps the goals inside what Settings allows', () => {
    const big = buildPlan({ ...man, weightKg: 250, heightCm: 210, activity: 'very', goal: 'gain' });
    expect(big.eat).toBeLessThanOrEqual(6000);
  });
});

describe('a target date', () => {
  it('plans the pace that reaches the target in the weeks asked', () => {
    // 5 kg in 8 weeks: 5 × 7,700 / 56 ≈ 688 a day under 2,759.
    const p = buildPlan({ ...man, goal: 'lose', targetKg: 75, targetWeeks: 8 });
    expect(p.asked).toBe(688);
    expect(p.eat).toBe(2050);
    expect(p.limited).toBe(false);
    expect(p.weeks).toBeLessThanOrEqual(8);
  });

  it('holds to a pace a body keeps when the date is too near, and says so', () => {
    const p = buildPlan({ ...man, goal: 'lose', targetKg: 75, targetWeeks: 3 });
    expect(p.limited).toBe(true);
    // A thousand under would be 1,759 — under the resting rate of 1,780, so the floor holds.
    expect(p.eat).toBe(1800);
    expect(p.weeks).toBeGreaterThan(3);
  });

  it('caps a surplus the same way', () => {
    const p = buildPlan({ ...man, goal: 'gain', targetKg: 90, targetWeeks: 4 });
    expect(p.limited).toBe(true);
    // 2,759 + 500 = 3,259, rounded down so it stays within the cap.
    expect(p.eat).toBe(3250);
  });

  it('ignores a date for a target the goal does not point to', () => {
    const p = buildPlan({ ...man, goal: 'lose', targetKg: 85, targetWeeks: 4 });
    expect(p.asked).toBeNull();
    expect(p.eat).toBe(2250);
  });

  it('offers the usual pace as the first date', () => {
    expect(usualWeeks('lose', 80, 75)).toBe(11);
    expect(usualWeeks('gain', 70, 73)).toBe(11);
    expect(usualWeeks('lose', 150, 60)).toBe(104);
  });
});

describe('weeksTo', () => {
  it('counts whole weeks, rounded up', () => {
    expect(weeksTo(80, 75, -0.45)).toBe(12);
    expect(weeksTo(70, 73, 0.27)).toBe(12);
  });

  it('has no answer without a target, without movement, or the wrong way', () => {
    expect(weeksTo(80, null, -0.45)).toBeNull();
    expect(weeksTo(80, 75, 0)).toBeNull();
    expect(weeksTo(80, 85, -0.45)).toBeNull();
    expect(weeksTo(80, 80, -0.45)).toBeNull();
  });
});

describe('planFor', () => {
  const today = new Date(2026, 8, 29);
  const full = {
    ...DEFAULT_PROFILE,
    sex: 'male' as const,
    birthYear: birthYearFor(30, today),
    heightCm: 180,
    activity: 'moderate' as const,
    goal: 'maintain' as const,
  };

  it('builds the plan from the record and the latest weight', () => {
    expect(planFor(full, 80, today)?.eat).toBe(2750);
    expect(ageFrom(full.birthYear, today)).toBe(30);
  });

  it('guesses nothing — anything unanswered means no plan', () => {
    expect(planFor(full, undefined, today)).toBeNull();
    expect(planFor({ ...full, sex: null }, 80, today)).toBeNull();
    expect(planFor({ ...full, activity: null }, 80, today)).toBeNull();
    expect(planFor({ ...full, goal: null }, 80, today)).toBeNull();
    expect(planFor({ ...full, birthYear: 2020 }, 80, today)).toBeNull();
  });
});

import { TIME_UNIT, timeIncrement } from './duration';

/**
 * The units a counted habit can be measured in.
 *
 * These exist because a bare text field with a `km` placeholder reads as a fixed choice —
 * there is nothing to tell you that time is allowed. Offering the common ones as chips
 * answers that without taking away the ability to type your own.
 *
 * `step` is the sensible default increment for each, and it is the *only* place a step is
 * chosen. The form does not ask: a field called "Step" sitting under a unit called
 * "steps" read like a second unit had been selected, which is exactly the kind of dial
 * this app should not have.
 */
export type UnitPreset = {
  unit: string;
  /** Default target when this unit is picked. */
  target: number;
  /** Default step for logging. */
  step: number;
};

/**
 * `time` is stored in minutes and displayed as a duration — see `domain/duration.ts`.
 * It replaces separate minute and hour units, which only ever forced a false choice.
 */
export const UNIT_PRESETS: readonly UnitPreset[] = [
  { unit: 'steps', target: 10000, step: 500 },
  { unit: TIME_UNIT, target: 360, step: 15 },
  { unit: 'km', target: 5, step: 0.5 },
  { unit: 'pages', target: 10, step: 1 },
  { unit: 'glasses', target: 8, step: 1 },
  { unit: 'calories', target: 2000, step: 50 },
];

export const presetFor = (unit: string): UnitPreset | undefined =>
  UNIT_PRESETS.find((p) => p.unit === unit.trim().toLowerCase());

/**
 * A sensible amount for one press of a *target* stepper, given how big the target is.
 *
 * One press moves roughly five per cent of the current value, snapped to a round number.
 * That keeps nudging proportional at every scale — 10,000 steps moves by 500, six hours
 * moves by half an hour — instead of a 10,000-step goal taking ten thousand presses.
 *
 * Walking up from zero is still slow, and deliberately so: that is what the unit presets
 * and typing the number directly are for.
 */
export function targetIncrement(value: number, unit = ''): number {
  // Time moves in quarter and half hours, not in percentages of itself.
  if (unit && unit.trim().toLowerCase() === TIME_UNIT) return timeIncrement(value);
  const v = Math.abs(value);
  if (v < 20) return 1;
  if (v < 100) return 5;
  if (v < 500) return 25;
  if (v < 2000) return 100;
  if (v < 10000) return 500;
  return 1000;
}

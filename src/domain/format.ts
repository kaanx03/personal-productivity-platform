/** Display formatting. English locale throughout — see CLAUDE.md. */

/** `num` — up to one decimal, thousands separated. */
export const num = (v: number): string => v.toLocaleString('en-US', { maximumFractionDigits: 1 });

/** Percent, clamped to 0–100 and rounded — every progress indicator goes through this. */
export const pct = (value: number, target: number): number =>
  target <= 0 ? 0 : Math.min(100, Math.round((value / target) * 100));

/** `1 day` / `7 days` — pluralize a count that is rendered next to a noun. */
export const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * How many decimals a step implies. A step of 1 or 500 means whole numbers; 0.5 means one.
 *
 * This is the rule that keeps a counter honest: never show a precision the user cannot
 * enter. Without it an animated figure drifts through 10.1, 10.2 on its way from 10 to 11.
 */
export function decimalsForStep(step: number): number {
  if (!Number.isFinite(step) || step <= 0 || Number.isInteger(step)) return 0;
  const tail = String(step).split('.')[1];
  return tail ? Math.min(tail.length, 2) : 0;
}

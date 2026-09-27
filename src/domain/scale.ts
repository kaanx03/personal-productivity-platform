/**
 * The progress ramp — the product's only colour.
 *
 * Five steps from red to deep green, keyed by how far a habit has got toward its goal.
 * It is kept deliberately coarse: five bands read instantly across a wall of cards,
 * where a continuous gradient would just look like noise.
 *
 * Every step is named as well as coloured, because a card must still be readable to
 * someone who cannot tell the bands apart.
 */

export type Band = 0 | 1 | 2 | 3 | 4 | 5;

type Step = {
  band: Band;
  label: string;
  color: string;
  /** Text that clears contrast on `color`. */
  on: string;
};

export const SCALE: readonly Step[] = [
  { band: 0, label: 'Not started', color: '#d9dade', on: '#16171b' },
  { band: 1, label: 'Barely', color: '#c4473f', on: '#ffffff' },
  { band: 2, label: 'Started', color: '#e3883c', on: '#3d1f05' },
  { band: 3, label: 'Halfway', color: '#e8c249', on: '#3d2f05' },
  { band: 4, label: 'Almost', color: '#55a45c', on: '#0e2412' },
  { band: 5, label: 'Done', color: '#2c6e4c', on: '#ffffff' },
];

/**
 * Ratio to band. Zero is its own band, and only a full ratio reaches five — being one
 * step short of a goal must never look the same as finishing it.
 */
export function bandOf(ratio: number): Band {
  if (!(ratio > 0)) return 0;
  if (ratio >= 1) return 5;
  if (ratio < 0.25) return 1;
  if (ratio < 0.5) return 2;
  if (ratio < 0.75) return 3;
  return 4;
}

export const stepOf = (ratio: number): Step => SCALE[bandOf(ratio)];

export const scaleColor = (ratio: number): string => stepOf(ratio).color;

export const scaleLabel = (ratio: number): string => stepOf(ratio).label;

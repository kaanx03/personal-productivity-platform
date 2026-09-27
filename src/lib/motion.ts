import type { Transition, Variants } from 'motion/react';

/**
 * One motion vocabulary for the whole product.
 *
 * Everything here is a spring, not a duration. A duration says "take 260ms whatever
 * happens"; a spring says "settle naturally from wherever you are", which is why an
 * interrupted spring looks right and an interrupted tween looks broken. That difference
 * is most of what makes an interface feel soft rather than mechanical.
 *
 * Four springs, and nothing improvises outside them.
 */

/** Presses, hovers, small marks. Quick and tight — it must feel like a response. */
export const snappy: Transition = {
  type: 'spring',
  stiffness: 480,
  damping: 34,
  mass: 0.6,
};

/** The default. Cards moving, lists reflowing, anything that changes position. */
export const smooth: Transition = {
  type: 'spring',
  stiffness: 280,
  damping: 32,
  mass: 0.9,
};

/** Large surfaces that travel — the panel. Slower, heavier, longer glide. */
export const glide: Transition = {
  type: 'spring',
  stiffness: 210,
  damping: 30,
  mass: 1,
};

/** Confirmations only. Loose damping, so it overshoots and rocks into place. */
export const bouncy: Transition = {
  type: 'spring',
  stiffness: 330,
  damping: 16,
  mass: 1.1,
};

/**
 * A card joining or leaving the wall.
 *
 * `exit` shrinks rather than sliding: a card that flies off implies it went somewhere,
 * and a deleted habit did not. The gap it leaves is closed by the layout spring on its
 * neighbours, which is the part that reads as smooth.
 */
export const cardVariants: Variants = {
  initial: { opacity: 0, scale: 0.92, y: 16 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.9, transition: { duration: 0.16 } },
};

/**
 * Children arriving one after another. Small delays — a long cascade reads as slow, not
 * as considered.
 */
export const stagger = (index: number, step = 0.035): Transition => ({
  ...smooth,
  delay: Math.min(index, 8) * step,
});

/** Fade for anything that only changes in place, like a swapped label. */
export const crossfade: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

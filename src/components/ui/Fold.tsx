import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { smooth, snappy } from '../../lib/motion';

const OPEN = {
  initial: { height: 0, opacity: 0, overflow: 'hidden' },
  animate: { height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } },
  exit: { height: 0, opacity: 0, overflow: 'hidden' },
  transition: { opacity: snappy, height: smooth },
} as const;

/**
 * Opens from nothing and folds back to nothing: height and opacity together, the way a
 * removed set row goes. A child of `AnimatePresence` (its default mode: the leaving one
 * folds in place, so what follows moves up with it, frame by frame, instead of jumping).
 *
 * It clips only while it moves — at rest a focus halo at its edge must not be cut off. The
 * padding and borders go on the inner box (`className`): on the moving one they would stay
 * standing when its height reached nought. `as="li"` for a list's rows; `outerClassName`
 * names a group for the inner box to read (`group-last/row:border-0`). `position` lets a
 * row slide to a new place in its list too: position only, never a full layout animation,
 * which would scale a box whose height is changing.
 */
export function Fold({
  as = 'div',
  className,
  outerClassName,
  position = false,
  children,
}: {
  as?: 'div' | 'li';
  className?: string;
  outerClassName?: string;
  position?: boolean;
  children: ReactNode;
}) {
  const inner = <div className={className}>{children}</div>;
  const layout = position ? ('position' as const) : undefined;
  return as === 'li' ? (
    <motion.li layout={layout} className={outerClassName} {...OPEN}>
      {inner}
    </motion.li>
  ) : (
    <motion.div layout={layout} className={outerClassName} {...OPEN}>
      {inner}
    </motion.div>
  );
}

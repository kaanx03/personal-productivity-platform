import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { motion, type Transition } from 'motion/react';
import { smooth } from '../../lib/motion';

/**
 * A box whose height follows its content with a spring instead of jumping to it.
 *
 * For content that changes size all at once — a block popped out of a list, a heading
 * swapped for a form — where the card, and everything under it, would otherwise move by
 * the whole difference in one frame. The content itself changes at once; only the box
 * catches up.
 *
 * It clips only while it moves: at rest a focus halo at its edge must not be cut off. The
 * clip goes on in the ResizeObserver callback, which runs before the frame is painted, so
 * content that grew never shows outside the box first. The inner box is `flow-root`, so a
 * child's margin cannot collapse through it — clipping would stop the collapse and shift
 * the content — and `relative`, so a child popped by `AnimatePresence mode="popLayout"` is
 * positioned against it rather than the page.
 *
 * `smooth` by default; a small swap in place, like a name and its rename form, takes
 * `snappy` so the box keeps pace with what is changing inside it.
 *
 * It never reads a height itself: it starts at `auto`, and takes the sizes the
 * ResizeObserver reports, which come after the browser has laid the page out. It used to
 * read `offsetHeight` as it mounted, which made the browser lay out the whole new page there
 * and then, in the middle of mounting it: on a slow phone the Study page's change of page
 * spent 130 ms on that one line (measured at a sixth of the speed, October 2026).
 */
export function AutoHeight({
  children,
  transition = smooth,
}: {
  children: ReactNode;
  transition?: Transition;
}) {
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | 'auto'>('auto');

  useLayoutEffect(() => {
    const el = content.current;
    if (!el) return;
    let last: number | null = null;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      const next = Math.round(entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height);
      // The first report is the height it already has (it starts at `auto`): nothing moves.
      if (last !== null && last !== next && box.current) box.current.style.overflow = 'hidden';
      last = next;
      setHeight(next);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <motion.div
      ref={box}
      initial={false}
      animate={{ height }}
      transition={transition}
      onAnimationComplete={() => {
        if (box.current) box.current.style.overflow = '';
      }}
    >
      <div ref={content} className="relative flow-root">
        {children}
      </div>
    </motion.div>
  );
}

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
    const measure = () => {
      const next = el.offsetHeight;
      if (box.current && box.current.offsetHeight !== next) box.current.style.overflow = 'hidden';
      setHeight(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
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

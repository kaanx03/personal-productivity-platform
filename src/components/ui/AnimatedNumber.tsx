import { useEffect, useRef, useState } from 'react';
import { decimalsForStep } from '../../domain/format';
import { isReduced, useMotionPref } from '../../lib/motionPref';

/**
 * Counts from the previous value to the new one instead of swapping digits.
 *
 * Two rules keep it from looking like a stopwatch bolted onto a number that is not one:
 *
 *  - **It only shows values the habit can actually hold.** The interpolated figure is
 *    rounded to the precision the step implies, so 10 pages goes 10 → 11 and never drifts
 *    through 10.1, 10.2. Animating past the user's own precision makes a tidy number look
 *    broken.
 *  - **A press is not a journey.** One or two steps land immediately — counting from 10
 *    to 11 over 400 ms is theatre. Only a real jump, like typing 9,000 into a field
 *    sitting at 7,240, is worth watching.
 */
export function AnimatedNumber({
  value,
  format = (n) => String(n),
  /** The habit's step. Sets both the display precision and what counts as a small change. */
  step = 1,
  duration = 420,
  className = '',
}: {
  value: number;
  format?: (n: number) => string;
  step?: number;
  duration?: number;
  className?: string;
}) {
  const pref = useMotionPref((s) => s.pref);
  const reduced = isReduced(pref);
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const raf = useRef<number>();

  useEffect(() => {
    const origin = from.current;
    const delta = value - origin;
    const unit = step > 0 ? step : 1;
    const places = decimalsForStep(unit);
    const round = (n: number) => Number(n.toFixed(places));

    // Nothing to watch: no change, motion off, or a jump of only a step or two.
    if (delta === 0 || reduced || Math.abs(delta) <= unit * 2) {
      setShown(value);
      from.current = value;
      return;
    }

    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Cubic ease-out, close enough to the springs elsewhere to read as one system.
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(round(origin + delta * eased));
      if (t < 1) {
        raf.current = requestAnimationFrame(tick);
      } else {
        setShown(value);
        from.current = value;
      }
    };

    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
      from.current = value;
    };
  }, [value, step, duration, reduced]);

  return <span className={className}>{format(shown)}</span>;
}

import { motion } from 'motion/react';
import { RATINGS, RATING_LABEL, ratingColor, ratingOn } from '../../domain/days';
import type { DayRating } from '../../domain/types';
import { snappy } from '../../lib/motion';

/**
 * Five squares, red to deep green, each with its number and its name.
 *
 * The ramp's colours, because a rating is the ramp's sentence — how close the day came to
 * a good one — and each carries its word so the choice never depends on telling red from
 * orange. The picked one fills; the others stay as outlined swatches.
 */
export function RatingPicker({
  value,
  onChange,
  size = 'md',
}: {
  value: DayRating | null;
  onChange: (r: DayRating) => void;
  size?: 'md' | 'lg';
}) {
  const box = size === 'lg' ? 'h-16' : 'h-14';
  return (
    <div role="radiogroup" aria-label="How was the day" className="grid grid-cols-5 gap-2">
      {RATINGS.map((r) => {
        const on = value === r;
        return (
          <motion.button
            key={r}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${r}, ${RATING_LABEL[r]}`}
            onClick={() => onChange(r)}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.95, y: 0 }}
            transition={snappy}
            className={`${box} rounded-md flex flex-col items-center justify-center gap-0.5 transition-colors duration-2 ease-out`}
            style={
              on
                ? { backgroundColor: ratingColor(r), color: ratingOn(r) }
                : {
                    boxShadow: `inset 0 0 0 1.5px ${ratingColor(r)}`,
                    color: 'rgb(var(--c-ink-2))',
                  }
            }
          >
            <span className="figure text-num-md leading-none">{r}</span>
            <span className="font-ui text-meta">{RATING_LABEL[r]}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

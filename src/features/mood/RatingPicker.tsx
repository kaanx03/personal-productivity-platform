import { motion } from 'motion/react';
import { RATINGS, ratingColor } from '../../domain/days';
import type { DayRating } from '../../domain/types';
import { useI18n } from '../../i18n';
import { snappy } from '../../lib/motion';

/**
 * Five squares, red to deep green, each with its number and its name.
 *
 * The ramp's colours, because a rating is the ramp's sentence — how close the day came to
 * a good one — and each carries its word so the choice never depends on telling red from
 * orange. The picked one fills; the others stay as outlined swatches.
 *
 * The picked one's number and word are always white, at the owner's request — it read as
 * inconsistent when orange, yellow and green took dark text and red and deep green white.
 * A soft shadow under the text keeps it legible on the two lightest fills (orange and
 * yellow sit under 3:1 against white on their own).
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
  const tx = useI18n();
  return (
    <div role="radiogroup" aria-label={tx.t('rating.aria')} className="grid grid-cols-5 gap-2">
      {RATINGS.map((r) => {
        const on = value === r;
        return (
          <motion.button
            key={r}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${r}, ${tx.t(`rating.${r}`)}`}
            onClick={() => onChange(r)}
            whileTap={{ scale: 0.95 }}
            transition={snappy}
            className={`${box} rounded-md flex flex-col items-center justify-center gap-0.5 transition-colors duration-2 ease-out`}
            style={
              on
                ? {
                    backgroundColor: ratingColor(r),
                    color: '#ffffff',
                    textShadow: '0 1px 2px rgba(0,0,0,0.45)',
                  }
                : {
                    boxShadow: `inset 0 0 0 1.5px ${ratingColor(r)}`,
                    color: 'rgb(var(--c-ink-2))',
                  }
            }
          >
            <span className="figure text-num-md leading-none">{r}</span>
            <span className="font-ui text-meta">{tx.t(`rating.${r}`)}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

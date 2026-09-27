import { memo } from 'react';
import { NutritionCard } from './NutritionCard';
import { WeightCard } from './WeightCard';

/**
 * Calories and weight, side by side.
 *
 * They sit at the foot of the day because they are the slowest-moving things on it: the
 * habit wall changes every time you press something, the timer changes every second, and
 * this changes three or four times a day.
 */
function NutritionSectionInner() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <NutritionCard />
      <WeightCard />
    </div>
  );
}

/**
 * Memoised: the page must not re-render when a sheet opens or closes above it. App hands
 * these stable callbacks (`useCallback`) precisely so this holds. Each section reads the
 * store itself, so its own data still updates normally.
 */
export const NutritionSection = memo(NutritionSectionInner);

import { memo } from 'react';
import type { DayRating, Habit } from '../../domain/types';
import { CloseDayCard } from '../mood/CloseDayCard';
import { DayHeader } from './DayHeader';
import { HabitsView } from './HabitsView';

/**
 *
 * The timer went to Study, calories and weight to Gym. What is left is what you open the
 * app for in the morning. In the evening one more card joins, under the headline: the
 * day's rating and its journal.
 */
function TodayPageInner({
  onAddHabit,
  onEditHabit,
  onCloseDay,
}: {
  onAddHabit: () => void;
  onEditHabit: (habit: Habit) => void;
  onCloseDay: (dateKey: string, rating: DayRating | null) => void;
}) {
  return (
    <>
      <DayHeader />
      <CloseDayCard onCloseDay={onCloseDay} />
      <HabitsView onAdd={onAddHabit} onEdit={onEditHabit} />
    </>
  );
}

/**
 * Memoised: the page must not re-render when a sheet opens or closes above it. App hands
 * these stable callbacks (`useCallback`) precisely so this holds.
 */
export const TodayPage = memo(TodayPageInner);

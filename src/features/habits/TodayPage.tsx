import { memo } from 'react';
import type { View } from '../../app/nav';
import type { DayRating, Habit } from '../../domain/types';
import { usePhone } from '../../lib/usePhone';
import { useAppStore } from '../../store/useAppStore';
import { CloseDayCard } from '../mood/CloseDayCard';
import { DayHeader } from './DayHeader';
import { HabitsView } from './HabitsView';
import { Overview } from './Overview';

/**
 *
 * The timer went to Study, calories and weight to Gym; what leads is what you open the app
 * for in the morning. Under the habits, `Overview` says where the rest of the day stands
 * — each card opens its page. In the evening one more card joins, under the headline: the
 * day's rating and its journal.
 */
function TodayPageInner({
  onAddHabit,
  onEditHabit,
  onCloseDay,
  onNavigate,
}: {
  onAddHabit: () => void;
  onEditHabit: (habit: Habit) => void;
  onCloseDay: (dateKey: string, rating: DayRating | null) => void;
  onNavigate: (view: View) => void;
}) {
  const moodOn = useAppStore((s) => s.data.sections.mood);
  // No report cards on a phone (the owner, October 2026): the pages are a press away on
  const phone = usePhone();
  return (
    <>
      <DayHeader />
      {moodOn ? <CloseDayCard onCloseDay={onCloseDay} /> : null}
      <HabitsView
        onAdd={onAddHabit}
        onEdit={onEditHabit}
        onNavigate={onNavigate}
        onCloseDay={onCloseDay}
      />
      {phone ? null : <Overview onNavigate={onNavigate} />}
    </>
  );
}

/**
 * Memoised: the page must not re-render when a sheet opens or closes above it. App hands
 * these stable callbacks (`useCallback`) precisely so this holds.
 */
export const TodayPage = memo(TodayPageInner);

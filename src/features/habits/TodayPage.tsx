import { memo } from 'react';
import type { View } from '../../app/nav';
import type { DayRating, Habit } from '../../domain/types';
import { usePhone } from '../../lib/usePhone';
import { useAppStore } from '../../store/useAppStore';
import { CloseDayCard } from '../mood/CloseDayCard';
import { MeditationStrip } from '../meditation/MeditationStrip';
import { DayHeader } from './DayHeader';
import { HabitsView } from './HabitsView';
import { Overview } from './Overview';

/**
 * Today: the date, meditation, the wall of habits, and a short report from every page.
 *
 * The timer went to Study, calories and weight to Gym; what leads is what you open the app
 * for in the morning. Under the habits, `Overview` says where the rest of the day stands
 * — each card opens its page. In the evening one more card joins, under the headline: the
 * day's rating and its journal.
 */
function TodayPageInner({
  onAddHabit,
  onEditHabit,
  onOpenMeditation,
  onCloseDay,
  onNavigate,
}: {
  onAddHabit: () => void;
  onEditHabit: (habit: Habit) => void;
  onOpenMeditation: () => void;
  onCloseDay: (dateKey: string, rating: DayRating | null) => void;
  onNavigate: (view: View) => void;
}) {
  // The day's close belongs to Mood and the strip to Meditation: off with their sections.
  const moodOn = useAppStore((s) => s.data.sections.mood);
  const meditationOn = useAppStore((s) => s.data.sections.meditation);
  // No report cards on a phone (the owner, October 2026): the pages are a press away on
  // the bar at the foot, and Today there is the strip and the habits.
  const phone = usePhone();
  return (
    <>
      <DayHeader />
      {moodOn ? <CloseDayCard onCloseDay={onCloseDay} /> : null}
      {meditationOn ? <MeditationStrip onOpen={onOpenMeditation} /> : null}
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

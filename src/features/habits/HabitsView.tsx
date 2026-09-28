import { memo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import type { View } from '../../app/nav';
import { dkey, today as todayFn } from '../../domain/dates';
import { habitValue, streak } from '../../domain/habits';
import { doneByLink, focusFactor, linkOf, type HabitLink } from '../../domain/links';
import type { DayRating, Habit } from '../../domain/types';
import { dueOn, isWeekly, weekDone, weeklyStreak } from '../../domain/weekly';
import { cardVariants, smooth } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';
import { HabitCard, type HabitCardSize } from './HabitCard';
import { useHabitLogs, useLinkSources } from './useHabitLogs';

/** The page each link opens. The journal is a sheet, not a page, so it is handled apart. */
const LINK_VIEW: Record<Exclude<HabitLink, 'journal'>, View> = {
  focus: 'study',
  gym: 'gym',
};

/**
 * The wall's shape follows how many habits are due, so a short day does not sit in one
 * corner of a grid built for eight: one habit is a single large card in the middle, two
 * split the width in half, three stand side by side, and from four on it is the grid.
 * Below the breakpoints each step falls back to fewer columns rather than squeezing.
 */
function wallFor(n: number): { grid: string; size: HabitCardSize; aspect: string } {
  if (n === 1) return { grid: 'grid-cols-1 max-w-[880px] mx-auto', size: 'lg', aspect: '16 / 9' };
  if (n === 2) return { grid: 'grid-cols-1 md:grid-cols-2', size: 'lg', aspect: '3 / 2' };
  if (n === 3)
    return { grid: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3', size: 'md', aspect: '1 / 1' };
  return {
    grid: 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4',
    size: 'sm',
    aspect: '5 / 4',
  };
}

/**
 * The wall of cards, one per habit scheduled today.
 *
 * Everything that changes here changes through a layout spring: adding a habit pushes its
 * neighbours aside rather than teleporting them, deleting one shrinks it away and lets the
 * gap close. That is the difference between a list that updates and an interface that
 * moves. The day's headline lives in `DayHeader` — it belongs to the day, not to the wall.
 *
 * A linked habit (`domain/links.ts`) reads its value from its page: the logs here are the
 * effective ones, and its controls write to the page rather than beside it — a study
 * habit's stepper sets the day's focus time, a journal habit's button opens the journal.
 */
function HabitsViewInner({
  onAdd,
  onEdit,
  onNavigate,
  onCloseDay,
}: {
  onAdd: () => void;
  onEdit: (habit: Habit) => void;
  onNavigate: (view: View) => void;
  onCloseDay: (dateKey: string, rating: DayRating | null) => void;
}) {
  const data = useAppStore((s) => s.data);
  const logs = useHabitLogs();
  const src = useLinkSources();
  const justDone = useAppStore((s) => s.justDone);
  const setValue = useAppStore((s) => s.setValue);
  const setFocusOn = useAppStore((s) => s.setFocusOn);
  const toggleComplete = useAppStore((s) => s.toggleComplete);

  const t = todayFn();
  const key = dkey(t);
  const scheduled = data.habits.filter((h) => dueOn(logs, h, t));
  const wall = wallFor(scheduled.length);

  return (
    <>
      {scheduled.length ? (
        <motion.div layout className={`grid ${wall.grid} gap-5`} transition={smooth}>
          {/* `popLayout` takes a leaving card out of flow immediately, so its neighbours
              start closing the gap while it is still shrinking. */}
          <AnimatePresence mode="popLayout" initial={false}>
            {scheduled.map((habit) => {
              const link = linkOf(habit);
              const factor = link === 'focus' ? focusFactor(habit) : null;
              const openLink =
                link === 'journal'
                  ? () => onCloseDay(key, null)
                  : link
                    ? () => onNavigate(LINK_VIEW[link])
                    : undefined;
              return (
                <motion.div
                  key={habit.id}
                  layout
                  variants={cardVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  transition={smooth}
                >
                  <HabitCard
                    habit={habit}
                    size={wall.size}
                    aspect={wall.aspect}
                    value={habitValue(logs, habit, key)}
                    streak={isWeekly(habit) ? weeklyStreak(logs, habit, t) : streak(logs, habit, t)}
                    week={
                      isWeekly(habit)
                        ? { done: weekDone(logs, habit, t), of: habit.perWeek ?? 7 }
                        : undefined
                    }
                    celebrating={justDone === habit.id}
                    link={link}
                    linkDone={doneByLink(habit, src, key)}
                    onOpenLink={openLink}
                    onSetValue={(next) =>
                      // A study habit counted in time is the day's focus time: setting it
                      // here sets it on the Study page too.
                      factor
                        ? setFocusOn(key, next / factor, habit.id)
                        : setValue(habit.id, key, next)
                    }
                    onToggle={
                      link === 'journal' && habit.type === 'check' && openLink
                        ? openLink
                        : () => toggleComplete(habit.id)
                    }
                    onEdit={() => onEdit(habit)}
                  />
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      ) : (
        <Empty hasHabits={data.habits.some((h) => !h.archived)} onAdd={onAdd} />
      )}
    </>
  );
}

function Empty({ hasHabits, onAdd }: { hasHabits: boolean; onAdd: () => void }) {
  return (
    <motion.div
      layout
      className="flex flex-col items-center text-center py-20"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={smooth}
    >
      <span className="grid place-items-center w-14 h-14 rounded-lg bg-surface shadow-raise text-ink-4 mb-6">
        <Icon name={hasHabits ? 'weekend' : 'add_photo_alternate'} className="text-[24px]" />
      </span>
      <h2 className="font-display text-title-md text-ink">
        {hasHabits ? 'A rest day' : 'Start with one habit'}
      </h2>
      <p className="text-body text-ink-3 mt-2 max-w-[38ch]">
        {hasHabits
          ? 'Nothing is scheduled today. Habits only count on the days you pick for them.'
          : 'Pick something you want to do most days, give it a picture, and it becomes a card you either earn or you do not.'}
      </p>
      {hasHabits ? null : (
        <Button variant="primary" icon="add" className="mt-6" onClick={onAdd}>
          New habit
        </Button>
      )}
    </motion.div>
  );
}

/**
 * Memoised: the page must not re-render when a sheet opens or closes above it. App hands
 * these stable callbacks (`useCallback`) precisely so this holds. Each section reads the
 * store itself, so its own data still updates normally.
 */
export const HabitsView = memo(HabitsViewInner);

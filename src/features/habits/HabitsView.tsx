import { memo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { dkey, today as todayFn } from '../../domain/dates';
import { habitValue, isScheduled, streak } from '../../domain/habits';
import type { Habit } from '../../domain/types';
import { cardVariants, smooth } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';
import { HabitCard } from './HabitCard';

/**
 * The wall of cards, one per habit scheduled today.
 *
 * Everything that changes here changes through a layout spring: adding a habit pushes its
 * neighbours aside rather than teleporting them, deleting one shrinks it away and lets the
 * gap close. That is the difference between a list that updates and an interface that
 * moves. The day's headline lives in `DayHeader` — it belongs to the day, not to the wall.
 */
function HabitsViewInner({ onAdd, onEdit }: { onAdd: () => void; onEdit: (habit: Habit) => void }) {
  const data = useAppStore((s) => s.data);
  const justDone = useAppStore((s) => s.justDone);
  const setValue = useAppStore((s) => s.setValue);
  const toggleComplete = useAppStore((s) => s.toggleComplete);

  const t = todayFn();
  const key = dkey(t);
  const scheduled = data.habits.filter((h) => isScheduled(h, t));

  return (
    <>
      {scheduled.length ? (
        <motion.div
          layout
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5"
          transition={smooth}
        >
          {/* `popLayout` takes a leaving card out of flow immediately, so its neighbours
              start closing the gap while it is still shrinking. */}
          <AnimatePresence mode="popLayout" initial={false}>
            {scheduled.map((habit) => (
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
                  value={habitValue(data.logs, habit, key)}
                  streak={streak(data.logs, habit, t)}
                  celebrating={justDone === habit.id}
                  onSetValue={(next) => setValue(habit.id, key, next)}
                  onToggle={() => toggleComplete(habit.id)}
                  onEdit={() => onEdit(habit)}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        <Empty hasHabits={data.habits.length > 0} onAdd={onAdd} />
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

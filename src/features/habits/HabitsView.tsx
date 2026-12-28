import { memo, useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { categoryThumb } from '../../assets/backgrounds';
import { AutoHeight } from '../../components/ui/AutoHeight';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import type { View } from '../../app/nav';
import { WEEK, dkey, today as todayFn } from '../../domain/dates';
import { habitValue, streak } from '../../domain/habits';
import { doneByLink, entryMax, focusFactor, linkOf, type HabitLink } from '../../domain/links';
import type { DayRating, Habit } from '../../domain/types';
import { dueOn, isWeekly, weeklyStreak } from '../../domain/weekly';
import { cardVariants, smooth } from '../../lib/motion';
import { useI18n } from '../../i18n';
import { useAppStore } from '../../store/useAppStore';
import { usePhone } from '../../lib/usePhone';
import { ArchivedPanel } from './ArchivedPanel';
import { HabitCard, type HabitCardSize } from './HabitCard';
import { useHabitLogs, useLinkSources } from './useHabitLogs';

/** The page each link opens. The journal is a sheet, not a page, so it is handled apart. */
const LINK_VIEW: Record<Exclude<HabitLink, 'journal'>, 'study' | 'gym' | 'meditation'> = {
  focus: 'study',
  gym: 'gym',
  steps: 'gym',
  meditation: 'meditation',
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
 * habit's stepper sets the day's focus time, a meditation habit's the day's meditation, a
 * journal habit's button opens the journal.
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
  const habits = useAppStore((s) => s.data.habits);
  const sections = useAppStore((s) => s.data.sections);
  const logs = useHabitLogs();
  const src = useLinkSources();
  const justDone = useAppStore((s) => s.justDone);
  const setValue = useAppStore((s) => s.setValue);
  const setFocusOn = useAppStore((s) => s.setFocusOn);
  const setSteps = useAppStore((s) => s.setSteps);
  const setMeditation = useAppStore((s) => s.setMeditation);
  const toggleComplete = useAppStore((s) => s.toggleComplete);

  const t = todayFn();
  const key = dkey(t);
  const scheduled = habits.filter((h) => dueOn(logs, h, t));
  const resting = habits.filter((h) => !h.archived && !dueOn(logs, h, t));
  const archived = habits.filter((h) => h.archived).length;
  // On a phone the cards go two to a row, upright, at their smallest (the owner, October
  // 2026: one to a row, a wall of six was two screens tall); a lone habit keeps the width.
  const phone = usePhone();
  const wall = !phone
    ? wallFor(scheduled.length)
    : scheduled.length === 1
      ? { grid: 'grid-cols-1', size: 'sm' as const, aspect: '16 / 10' }
      : { grid: 'grid-cols-2', size: 'xs' as const, aspect: '3 / 4' };
  const tx = useI18n();
  const [showArchived, setShowArchived] = useState(false);
  const closeArchived = useCallback(() => setShowArchived(false), []);

  return (
    <div>
      {scheduled.length ? (
        <motion.div
          layout
          className={`grid ${wall.grid} ${phone ? 'gap-3' : 'gap-5'}`}
          transition={smooth}
        >
          {/* `popLayout` takes a leaving card out of flow immediately, so its neighbours
              start closing the gap while it is still shrinking. */}
          <AnimatePresence mode="popLayout" initial={false}>
            {scheduled.map((habit) => {
              const link = linkOf(habit);
              const value = habitValue(logs, habit, key);
              const factor = link === 'focus' || link === 'meditation' ? focusFactor(habit) : null;
              // A page whose section is turned off is not offered; the journal is a sheet.
              const openLink =
                link === 'journal'
                  ? () => onCloseDay(key, null)
                  : link && sections[LINK_VIEW[link]]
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
                    value={value}
                    max={entryMax(habit)}
                    streak={isWeekly(habit) ? weeklyStreak(logs, habit, t) : streak(logs, habit, t)}
                    weekly={isWeekly(habit)}
                    celebrating={justDone === habit.id}
                    link={link}
                    linkDone={doneByLink(habit, src, key)}
                    onOpenLink={openLink}
                    onSetValue={(next) =>
                      // A study habit counted in time is the day's focus time, a meditation
                      // one the day's meditation, and a walk counted in steps the day's
                      // steps: setting any of them here sets it on its page too.
                      factor
                        ? link === 'meditation'
                          ? setMeditation(next / factor, key)
                          : setFocusOn(key, next / factor, habit.id)
                        : link === 'steps'
                          ? setSteps(next, key)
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
        <Empty hasHabits={habits.some((h) => !h.archived)} onAdd={onAdd} />
      )}
      {/* On a phone a new habit is added here, under the habits, as an exercise or a food
          is: the + in the header was there on Today alone, and the header changed with each
          swipe (the owner, October 2026). With no habits the empty wall has its own. */}
      {phone && scheduled.length ? (
        // Slides with the wall as a card comes or goes (Motion moves the wrapper, never the
        // pressable button: rule 11).
        <motion.div layout="position" transition={smooth} className="mt-3">
          <button
            type="button"
            onClick={onAdd}
            className="pressable w-full h-14 flex items-center justify-center gap-2 rounded-md border border-dashed border-hairline-strong font-ui text-button text-ink-2 hover:text-ink hover:bg-surface-hover"
          >
            <Icon name="add" className="text-[20px]" />
            {tx.t('header.newHabit')}
          </button>
        </motion.div>
      ) : null}
      {/* Not on a phone either (the owner, October 2026): there it took the room under the
          wall, and the habits it lists are reached from the desktop. */}
      {phone ? null : <NotToday habits={resting} onEdit={onEdit} />}
      {/* The habits taken off the wall, kept with their history: the wall's own setting,
          so it is here rather than in Settings. Only while there are any, and not on a
          phone, where the owner wanted the room. */}
      {archived && !phone ? (
        <button
          type="button"
          onClick={() => setShowArchived(true)}
          className="pressable mt-6 -ml-2.5 inline-flex items-center gap-1.5 h-8 rounded px-2.5 font-ui text-meta text-ink-3 hover:text-ink hover:bg-action-soft"
        >
          <Icon name="inventory_2" className="text-[15px]" />
          {tx.tn('wall.archived', archived)}
        </button>
      ) : null}
      <AnimatePresence>
        {showArchived ? <ArchivedPanel key="archived" onClose={closeArchived} /> : null}
      </AnimatePresence>
    </div>
  );
}

/**
 * The habits that are not on the wall today: on other days, or weekly and done for the
 * week. There is no habits screen, so without this a habit whose day was unticked had no
 * way back until that day came — it was there, just out of reach. Each one opens its edit
 * sheet. Quiet on purpose: a small photo in grey, the name, and when it is on.
 */
function NotToday({ habits, onEdit }: { habits: Habit[]; onEdit: (habit: Habit) => void }) {
  const tx = useI18n();
  const when = (h: Habit) =>
    isWeekly(h)
      ? tx.t('wall.weekDone')
      : WEEK.filter((d) => h.days.includes(d))
          .map((d) => tx.day(d, 'abbr'))
          .join(', ');

  return (
    <AutoHeight>
      {habits.length ? (
        <section aria-labelledby="not-today" className="pt-8">
          <h2 id="not-today" className="font-ui text-label uppercase text-ink-3">
            {tx.t('wall.notToday')}
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2.5">
            <AnimatePresence mode="popLayout" initial={false}>
              {habits.map((h) => {
                const thumb = categoryThumb(h.category);
                return (
                  <motion.li
                    key={h.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={smooth}
                  >
                    <button
                      type="button"
                      onClick={() => onEdit(h)}
                      title={tx.t('wall.edit')}
                      className="pressable flex items-center gap-3 h-12 pl-1.5 pr-4 rounded-md bg-surface text-left shadow-raise hover:bg-surface-hover"
                    >
                      <span className="w-9 h-9 shrink-0 rounded-sm overflow-hidden bg-surface-sunken">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt=""
                            width={36}
                            height={36}
                            className="w-full h-full object-cover grayscale opacity-80"
                          />
                        ) : null}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-body-sm text-ink truncate max-w-[26ch]">
                          {h.name}
                        </span>
                        <span className="block text-meta text-ink-3">{when(h)}</span>
                      </span>
                    </button>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </section>
      ) : null}
    </AutoHeight>
  );
}

function Empty({ hasHabits, onAdd }: { hasHabits: boolean; onAdd: () => void }) {
  const { t } = useI18n();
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
        {hasHabits ? t('wall.restTitle') : t('wall.startTitle')}
      </h2>
      <p className="text-body text-ink-3 mt-2 max-w-[38ch]">
        {hasHabits ? t('wall.restBody') : t('wall.startBody')}
      </p>
      {hasHabits ? null : (
        <Button variant="primary" icon="add" className="mt-6" onClick={onAdd}>
          {t('header.newHabit')}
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

import { memo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { dayPart, dkey, today as todayFn } from '../../domain/dates';
import { isDone } from '../../domain/habits';
import { dueOn } from '../../domain/weekly';
import { scaleColor } from '../../domain/scale';
import { smooth, snappy } from '../../lib/motion';
import { useI18n } from '../../i18n';
import { useAppStore } from '../../store/useAppStore';
import { useMinute } from '../../lib/useMinute';
import { useHabitLogs } from './useHabitLogs';

/**
 * The date, and how the habits are going.
 *
 * The one display headline on the screen, so it stays first and nothing else competes with
 * it. It lives apart from the card wall because other sections now sit between the two —
 * the headline belongs to the day, not to the habits.
 */
function DayHeaderInner() {
  const habits = useAppStore((s) => s.data.habits);
  // Linked habits count from their pages, so "3 of 4 done" agrees with the wall.
  const logs = useHabitLogs();
  const name = useAppStore((s) => s.data.profile.firstName);
  // Ticks so the greeting turns from morning to afternoon with the app left open.
  const now = useMinute();
  const { t, longDate } = useI18n();

  const today = todayFn();
  const key = dkey(today);
  const scheduled = habits.filter((h) => dueOn(logs, h, today));
  const done = scheduled.filter((h) => isDone(logs, h, key)).length;
  const ratio = scheduled.length ? done / scheduled.length : 0;
  const allDone = scheduled.length > 0 && done === scheduled.length;

  const heading =
    scheduled.length === 0
      ? t('day.nothingScheduled')
      : allDone
        ? t('day.allDone')
        : t('day.progress', { done, total: scheduled.length });

  return (
    <header className="flex flex-wrap items-end justify-between gap-5">
      <div className="min-w-0">
        <p className="font-ui text-label uppercase text-ink-3">
          {name
            ? `${t(`greet.${dayPart(new Date(now))}`)}, ${name} · ${longDate(today)}`
            : longDate(today)}
        </p>
        {/* The heading swaps as you finish habits, so it crossfades in place rather
            than snapping to a different sentence. */}
        <div className="mt-2 h-9 relative">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.h1
              key={heading}
              className="font-display text-display-sm text-ink absolute left-0 top-0 whitespace-nowrap"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={smooth}
            >
              {heading}
            </motion.h1>
          </AnimatePresence>
        </div>
      </div>

      {scheduled.length ? (
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-36 h-[5px] rounded-sm overflow-hidden bg-surface-sunken">
            <motion.div
              className="h-full rounded-sm"
              initial={false}
              animate={{ width: `${ratio * 100}%`, backgroundColor: scaleColor(ratio) }}
              transition={smooth}
              role="progressbar"
              aria-valuenow={Math.round(ratio * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t('day.progressLabel')}
            />
          </div>
          <motion.span
            key={Math.round(ratio * 100)}
            className="figure text-num-md text-ink-2 w-10 text-right"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={snappy}
          >
            {Math.round(ratio * 100)}%
          </motion.span>
        </div>
      ) : null}
    </header>
  );
}

/**
 * Memoised: the page must not re-render when a sheet opens or closes above it. App hands
 * these stable callbacks (`useCallback`) precisely so this holds. Each section reads the
 * store itself, so its own data still updates normally.
 */
export const DayHeader = memo(DayHeaderInner);

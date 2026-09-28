import { motion } from 'motion/react';
import { Icon } from '../components/ui/Icon';
import { dkey, today as todayFn } from '../domain/dates';
import { formatDuration, isTimeUnit } from '../domain/duration';
import { num } from '../domain/format';
import { habitValue, isDone } from '../domain/habits';
import { scaleColor } from '../domain/scale';
import { dueOn } from '../domain/weekly';
import { smooth } from '../lib/motion';
import { useAppStore } from '../store/useAppStore';
import { useHabitLogs } from '../features/habits/useHabitLogs';
import { dispatch } from './actions';

/**
 * Today's habits, each with its bar in the ramp's colour and its figure in words; one
 * press marks a "just do it" habit or adds one step to a counted one.
 */
export function HabitsWidget() {
  const habits = useAppStore((s) => s.data.habits);
  const logs = useHabitLogs();
  const t = todayFn();
  const key = dkey(t);
  const due = habits.filter((h) => dueOn(logs, h, t));
  const done = due.filter((h) => isDone(logs, h, key)).length;

  return (
    <div className="h-full flex flex-col">
      <p className="mt-1 font-display text-title-lg text-ink">
        {due.length
          ? done === due.length
            ? 'All done today'
            : `${done} of ${due.length} done`
          : 'Nothing due today'}
      </p>
      <ul className="mt-3 flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-2.5">
        {due.map((h) => {
          const value = habitValue(logs, h, key);
          const ratio = h.target > 0 ? Math.min(1, value / h.target) : 0;
          const complete = value >= h.target;
          const time = isTimeUnit(h.unit);
          const figure =
            h.type === 'check'
              ? complete
                ? 'Done'
                : 'Not yet'
              : `${time ? formatDuration(value) : num(value)} of ${time ? formatDuration(h.target) : num(h.target)}`;
          return (
            <li key={h.id} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="text-body-sm text-ink truncate">{h.name}</span>
                  <span className="shrink-0 font-ui text-meta text-ink-3">{figure}</span>
                </p>
                <div className="mt-1 h-1 rounded-full bg-surface-sunken overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    initial={false}
                    animate={{ width: `${ratio * 100}%`, backgroundColor: scaleColor(ratio) }}
                    transition={smooth}
                  />
                </div>
              </div>
              <button
                type="button"
                aria-label={
                  h.type === 'check'
                    ? `${complete ? 'Undo' : 'Mark'} ${h.name}`
                    : `Add ${num(h.step)} to ${h.name}`
                }
                disabled={h.type === 'count' && complete}
                onClick={() =>
                  dispatch(
                    h.type === 'check'
                      ? { type: 'toggleComplete', habitId: h.id }
                      : { type: 'addValue', habitId: h.id, delta: 1 },
                  )
                }
                className={`pressable grid place-items-center w-8 h-8 shrink-0 rounded ${
                  complete
                    ? 'bg-action text-on-action hover:bg-action-hover'
                    : 'bg-surface-sunken text-ink-2 hover:bg-surface-sunken-hover'
                }`}
              >
                <Icon
                  name={h.type === 'check' || complete ? 'check' : 'add'}
                  className="text-[16px]"
                />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

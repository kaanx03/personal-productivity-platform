import { memo } from 'react';
import { motion } from 'motion/react';
import { today as todayFn } from '../../domain/dates';
import { bestWeekday, insights, type Insight } from '../../domain/insights';
import { num } from '../../domain/format';
import { stagger } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';
import { useHabitLogs } from '../habits/useHabitLogs';

const WEEKDAY = [
  'Sundays',
  'Mondays',
  'Tuesdays',
  'Wednesdays',
  'Thursdays',
  'Fridays',
  'Saturdays',
];

/**
 * habits. Ink, not the ramp — these are comparisons between averages, not progress toward
 * anything — and worded as what went together, never as a cause.
 */
function InsightsInner() {
  const days = useAppStore((s) => s.data.days);
  const habits = useAppStore((s) => s.data.habits);
  const focus = useAppStore((s) => s.data.focus);
  const workouts = useAppStore((s) => s.data.workouts);
  const logs = useHabitLogs();
  const t = todayFn();
  const best = bestWeekday(days, t);

  return (
    <section className="rounded-md bg-surface shadow-card p-6 md:p-7" aria-label="Insights">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-sans text-title-md text-ink">Insights</h2>
        <p className="text-meta text-ink-3">From the last 90 days</p>
      </div>

      {items.length || best ? (
        <ul className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((x, i) => (
            <InsightRow key={x.id} insight={x} index={i} />
          ))}
          {best ? (
            <motion.li
              className="rounded-md bg-surface-sunken/60 px-4 py-3.5"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={stagger(items.length)}
            >
              <p className="text-body-sm text-ink">
                Your best days are {WEEKDAY[best.weekday]} — {num(best.avg)} on average.
              </p>
              <p className="mt-1 font-ui text-meta text-ink-3">
                {best.days} rated {WEEKDAY[best.weekday]}
              </p>
            </motion.li>
          ) : null}
        </ul>
      ) : (
        <p className="mt-4 text-body-sm text-ink-3 max-w-[60ch]">
          Rate a few more days and patterns show up here — what your good days have in common.
        </p>
      )}
    </section>
  );
}

function InsightRow({ insight: x, index }: { insight: Insight; index: number }) {
  const up = x.diff > 0;
  return (
    <motion.li
      className="rounded-md bg-surface-sunken/60 px-4 py-3.5"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={stagger(index)}
    >
      <p className="text-body-sm text-ink">
        On days {x.what}, you rated the day <span className="figure">{num(x.withAvg)}</span> on
        average — <span className="figure">{num(Math.abs(x.diff))}</span> {up ? 'higher' : 'lower'}{' '}
        than other days.
      </p>
      {/* The two averages side by side, in ink: the bar lengths carry the comparison, the
          numbers carry it in words. */}
      <div className="mt-2.5 space-y-1" aria-hidden="true">
        {[
          { label: 'With', v: x.withAvg, n: x.withDays },
          { label: 'Without', v: x.withoutAvg, n: x.withoutDays },
        ].map((r) => (
          <div
            key={r.label}
            className="grid grid-cols-[56px_minmax(0,1fr)_72px] items-center gap-2"
          >
            <span className="font-ui text-meta text-ink-3">{r.label}</span>
            <span className="h-[5px] rounded-sm bg-surface-sunken overflow-hidden">
              <span
                className={`block h-full rounded-sm ${r.label === 'With' ? 'bg-ink' : 'bg-ink-4'}`}
                style={{ width: `${(r.v / 5) * 100}%` }}
              />
            </span>
            <span className="font-ui text-meta text-ink-3 text-right">
              <span className="figure text-ink-2">{num(r.v)}</span> · {r.n}d
            </span>
          </div>
        ))}
      </div>
    </motion.li>
  );
}

export const Insights = memo(InsightsInner);

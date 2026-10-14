import { motion } from 'motion/react';
import { dkey, today as todayFn } from '../../domain/dates';
import { habitValue } from '../../domain/habits';
import { focusFactor, habitsLinkedTo } from '../../domain/links';
import { bandOf, scaleColor } from '../../domain/scale';
import { dueOn } from '../../domain/weekly';
import { useI18n } from '../../i18n';
import { smooth } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';
import { useHabitLogs } from '../habits/useHabitLogs';

/**
 * The study habits due today, under the Study headline: each one's time so far against its
 * goal. They fill from this page's timer (`domain/links.ts`), so this is where they move —
 * the card on Today shows the same number.
 *
 * The bar wears the ramp: a study goal is progress toward a target in exactly the sense a
 * habit is. The focus total and its week stay ink; they are totals. Over the page's picture
 * (`onPhoto`) the words are white and the well is a light tint; the bar keeps its colour.
 */
export function StudyGoals({
  onPhoto = false,
  className = 'mt-5',
}: {
  onPhoto?: boolean;
  /** Its place: under the headline by default; first on the page on a phone. */
  className?: string;
}) {
  const habits = useAppStore((s) => s.data.habits);
  const logs = useHabitLogs();
  const tx = useI18n();
  const t = todayFn();
  const key = dkey(t);
  const goals = habitsLinkedTo(habits, 'focus').filter((h) => dueOn(logs, h, t));
  if (!goals.length) return null;

  return (
    <ul className={`${className} grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 max-w-[860px]`}>
      {goals.map((h) => {
        const value = habitValue(logs, h, key);
        const ratio = h.target > 0 ? Math.min(1, value / h.target) : 0;
        const factor = focusFactor(h);
        // A "just do it" study habit has no amount to show — only whether it counted.
        const figure =
          h.type === 'check' || !factor
            ? value >= h.target
              ? tx.t('goals.done')
              : tx.t('goals.anyFocus')
            : tx.t('goals.ofTime', {
                value: tx.duration(value / factor),
                target: tx.duration(h.target / factor),
              });
        return (
          <li key={h.id} className="min-w-0">
            <p className="flex items-baseline justify-between gap-3">
              <span className={`text-body-sm truncate ${onPhoto ? 'text-white' : 'text-ink'}`}>
                {h.name}
              </span>
              <span
                className={`shrink-0 font-ui text-meta ${onPhoto ? 'text-white/85' : 'text-ink-3'}`}
              >
                <span className={`figure ${onPhoto ? 'text-white' : 'text-ink-2'}`}>{figure}</span>{' '}
                · {tx.t(`scale.${bandOf(ratio)}`)}
              </span>
            </p>
            <div
              className={`mt-1.5 h-[5px] rounded-sm overflow-hidden ${
                onPhoto ? 'bg-white/25' : 'bg-surface-sunken'
              }`}
              role="progressbar"
              aria-label={tx.t('card.progress', { name: h.name })}
              aria-valuenow={Math.round(ratio * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <motion.div
                className="h-full rounded-sm"
                initial={false}
                animate={{ width: `${ratio * 100}%`, backgroundColor: scaleColor(ratio) }}
                transition={smooth}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

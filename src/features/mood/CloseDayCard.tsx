import { memo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { dkey } from '../../domain/dates';
import { JOURNAL_TARGET_WORDS, isEvening, ratingColor, wordCount } from '../../domain/days';
import type { DayRating } from '../../domain/types';
import { useI18n } from '../../i18n';
import { smooth } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';
import { RatingPicker } from './RatingPicker';

/**
 * The end of the day, on Today.
 *
 * Nothing before eight in the evening — the day is not over, and a rating box sitting
 * there from breakfast would be answered at breakfast. From eight it asks: rate the day,
 * and picking a number opens the journal with that number already chosen. Once closed it
 * shrinks to a line saying so, which can reopen the entry.
 *
 * It is not optional for long: a day left open is asked for again, and cannot be
 * dismissed, the next time the app starts (see `pendingDay`).
 */
function CloseDayCardInner({
  onCloseDay,
}: {
  onCloseDay: (dateKey: string, rating: DayRating | null) => void;
}) {
  const now = useMinute();
  const key = dkey(new Date(now));
  const entry = useAppStore((s) => s.data.days[key]);
  const evening = isEvening(new Date(now));
  const tx = useI18n();

  return (
    <AnimatePresence initial={false} mode="popLayout">
      {entry ? (
        <motion.div
          key="closed"
          layout
          className="flex flex-wrap items-center gap-3 rounded-md bg-surface shadow-card px-5 py-3.5"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={smooth}
        >
          <span
            className="w-3 h-3 rounded-sm shrink-0"
            style={{ backgroundColor: ratingColor(entry.rating) }}
            aria-hidden="true"
          />
          <p className="text-body-sm text-ink-2 min-w-0 flex-1">
            <span className="text-ink">{tx.t('close.closed')}</span> ·{' '}
            {tx.t(`rating.${entry.rating}`)} · {tx.tn('count.word', wordCount(entry.text))}
          </p>
          <Button size="sm" variant="ghost" icon="edit" onClick={() => onCloseDay(key, null)}>
            {tx.t('common.edit')}
          </Button>
        </motion.div>
      ) : evening ? (
        <motion.section
          key="open"
          layout
          aria-label={tx.t('close.title')}
          className="rounded-md bg-surface shadow-card p-6 md:p-7 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:items-center"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={smooth}
        >
          <div className="min-w-0">
            <h2 className="font-sans text-title-md text-ink flex items-center gap-2">
              <Icon name="edit_note" className="text-[20px] text-ink-3" />
              {tx.t('close.question')}
            </h2>
            <p className="text-body-sm text-ink-3 mt-1.5">
              {tx.t('close.body', { n: JOURNAL_TARGET_WORDS })}
            </p>
          </div>
          <RatingPicker value={null} onChange={(r) => onCloseDay(key, r)} />
        </motion.section>
      ) : null}
    </AnimatePresence>
  );
}

export const CloseDayCard = memo(CloseDayCardInner);

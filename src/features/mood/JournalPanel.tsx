import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { TextArea } from '../../components/ui/Field';
import { Panel } from '../../components/ui/Panel';
import { dkey, pkey, today as todayFn, addDays } from '../../domain/dates';
import { JOURNAL_MIN_WORDS, JOURNAL_TARGET_WORDS, canClose, wordCount } from '../../domain/days';
import type { DayRating } from '../../domain/types';
import { useI18n } from '../../i18n';
import { smooth } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';
import { RatingPicker } from './RatingPicker';

const draftKey = (dateKey: string) => `aura.journal-draft.${dateKey}`;

function readDraft(dateKey: string): string | null {
  try {
    return localStorage.getItem(draftKey(dateKey));
  } catch {
    return null;
  }
}

/**
 * Closing a day: the rating, and about two hundred words.
 *
 * The entry cannot be saved under {JOURNAL_MIN_WORDS} words — the point is to actually
 * write, and a counter that only suggested it would be ignored by the third night. The
 * counter says how many are left, not how many are missing.
 *
 * What is typed is kept as a draft on this machine while the sheet is open, so closing it
 * by accident, or the app, does not throw away half an entry.
 *
 * `required` is yesterday's entry, asked for on start: the sheet cannot be dismissed
 * until it is written.
 */
export function JournalPanel({
  dateKey,
  initialRating,
  required,
  onClose,
}: {
  dateKey: string;
  initialRating: DayRating | null;
  required: boolean;
  onClose: () => void;
}) {
  const existing = useAppStore((s) => s.data.days[dateKey]);
  const closeDay = useAppStore((s) => s.closeDay);
  const [rating, setRating] = useState<DayRating | null>(initialRating ?? existing?.rating ?? null);
  const [text, setText] = useState(() => readDraft(dateKey) ?? existing?.text ?? '');
  const textRef = useRef<HTMLTextAreaElement>(null);
  const tx = useI18n();

  // Only what differs from the saved entry is a draft. Opening an old entry used to copy it
  // here untouched and leave it behind — a second plain-text copy of the journal.
  const savedText = existing?.text ?? '';
  useEffect(() => {
    try {
      if (text.trim() && text !== savedText) localStorage.setItem(draftKey(dateKey), text);
      else localStorage.removeItem(draftKey(dateKey));
    } catch {
      // Storage unavailable: the draft only lasts as long as the sheet.
    }
  }, [dateKey, text, savedText]);

  // A rating chosen on Today brings you straight to the writing.
  useEffect(() => {
    if (initialRating) textRef.current?.focus();
  }, [initialRating]);

  const words = wordCount(text);
  const ready = canClose(rating, text);
  const left = Math.max(0, JOURNAL_MIN_WORDS - words);
  const date = pkey(dateKey);
  const isYesterday = dkey(addDays(todayFn(), -1)) === dateKey;
  const isToday = dkey(todayFn()) === dateKey;

  function save() {
    if (!rating || !ready) return;
    closeDay(dateKey, rating, text);
    try {
      localStorage.removeItem(draftKey(dateKey));
    } catch {
      // Nothing to clean up.
    }
    toast.done(isToday ? tx.t('journal.dayClosed') : tx.t('journal.saved'));
    onClose();
  }

  return (
    <Panel
      title={
        required ? tx.t('journal.required') : existing ? tx.t('journal.edit') : tx.t('close.title')
      }
      onClose={onClose}
      dismissible={!required}
      wide
      footer={
        <>
          <p className="mr-auto self-center text-meta text-ink-3">
            {ready
              ? tx.t('journal.ready')
              : !rating
                ? tx.t('journal.pick')
                : tx.tn('journal.left', left)}
          </p>
          {required ? null : (
            <Button variant="ghost" onClick={onClose}>
              {tx.t('common.cancel')}
            </Button>
          )}
          <Button variant="primary" icon="check" disabled={!ready} onClick={save}>
            {isToday ? tx.t('close.title') : tx.t('journal.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <div>
          <p className="font-ui text-label uppercase text-ink-3">
            {isToday
              ? tx.t('common.today')
              : isYesterday
                ? tx.t('common.yesterday')
                : tx.t('journal.entry')}{' '}
            · {tx.longDate(date)}
          </p>
          {required ? (
            <p className="text-body-sm text-ink-3 mt-2">{tx.t('journal.requiredBody')}</p>
          ) : null}
        </div>

        <div>
          <p className="font-ui text-label uppercase text-ink-3 mb-2">{tx.t('journal.how')}</p>
          <RatingPicker value={rating} onChange={setRating} size="lg" />
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3 mb-2">
            <label htmlFor="journal-text" className="font-ui text-label uppercase text-ink-3">
              {tx.t('mood.journal')}
            </label>
            <span className="figure text-meta text-ink-3">
              {tx.t('journal.words', { n: words, target: JOURNAL_TARGET_WORDS })}
            </span>
          </div>
          <TextArea
            id="journal-text"
            ref={textRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={14}
            placeholder={tx.t('journal.placeholder')}
          />
          {/* Ink, not the ramp: this is effort toward a length, and the ramp's colours are
              already on this sheet meaning something else. */}
          <div className="mt-2.5 h-[3px] rounded-full bg-surface-sunken overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-ink"
              initial={false}
              animate={{ width: `${Math.min(100, (words / JOURNAL_TARGET_WORDS) * 100)}%` }}
              transition={smooth}
            />
          </div>
        </div>
      </div>
    </Panel>
  );
}

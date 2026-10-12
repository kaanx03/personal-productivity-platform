import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { TextArea } from '../../components/ui/Field';
import { Panel } from '../../components/ui/Panel';
import { dkey, pkey, today as todayFn, addDays } from '../../domain/dates';
import { canClose, wordCount } from '../../domain/days';
import type { DayRating } from '../../domain/types';
import { useI18n } from '../../i18n';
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
 * Closing a day: the rating, and the journal if there is something to write.
 *
 * The rating is all it takes. There used to be a 150-word minimum, with 200 as the aim and
 * a bar filling toward it; the owner found it a chore and had it removed, so the count of
 * words is only a count.
 *
 * What is typed is kept as a draft on this machine while the sheet is open, so closing it
 * by accident, or the app, does not throw away half an entry.
 *
 * `required` is yesterday's entry, asked for on start: the sheet cannot be dismissed
 * until yesterday is rated.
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
  const ready = canClose(rating);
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
            {ready ? tx.t('journal.ready') : tx.t('journal.pick')}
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
            <span className="figure text-meta text-ink-3">{tx.tn('count.word', words)}</span>
          </div>
          <TextArea
            id="journal-text"
            ref={textRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={14}
            placeholder={tx.t('journal.placeholder')}
          />
        </div>
      </div>
    </Panel>
  );
}

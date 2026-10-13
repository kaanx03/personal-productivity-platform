import { memo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { Segmented } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { dkey, today as todayFn } from '../../domain/dates';
import {
  RATINGS,
  journalEntries,
  ratingColor,
  ratingSeries,
  ratingStats,
  wordCount,
  type RatedDay,
} from '../../domain/days';
import type { DayRating } from '../../domain/types';
import { useI18n } from '../../i18n';
import { smooth, stagger } from '../../lib/motion';
import { usePhone } from '../../lib/usePhone';
import { useAppStore } from '../../store/useAppStore';
import { Insights } from './Insights';

type Range = '30' | '90';

/**
 * How the days have gone: every rating on one chart, and every journal entry under it.
 *
 * The bars wear the ramp — red for a bad day through deep green for a great one — and
 * are tall in proportion, so the chart reads as a shape before any bar is read as a
 * colour. A day not rated is a stub, not a zero: "no entry" is not "a bad day".
 */
function MoodPageInner({
  onWrite,
}: {
  onWrite: (dateKey: string, rating: DayRating | null) => void;
}) {
  const days = useAppStore((s) => s.data.days);
  const [range, setRange] = useState<Range>('30');
  // Ten at a time: a year of entries is a long page to render at once.
  const [shown, setShown] = useState(10);
  const tx = useI18n();
  const t = todayFn();
  const todayKey = dkey(t);
  const series = ratingSeries(days, t, Number(range));
  const stats = ratingStats(series);
  const entries = journalEntries(days);
  const closedToday = Boolean(days[todayKey]);

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="font-ui text-label uppercase text-ink-3">{tx.t('nav.mood')}</p>
          <h1 className="mt-2 font-display text-display-sm text-ink">
            {stats.average !== undefined
              ? tx.t('mood.average', { n: stats.average })
              : tx.t('mood.noneRated')}
          </h1>
        </div>
        <Button
          variant={closedToday ? 'secondary' : 'primary'}
          icon={closedToday ? 'edit' : 'edit_note'}
          onClick={() => onWrite(todayKey, null)}
        >
          {closedToday ? tx.t('mood.editToday') : tx.t('mood.writeToday')}
        </Button>
      </header>

      <section
        className="rounded-md bg-surface shadow-card p-6 md:p-7"
        aria-label={tx.t('mood.chartAria')}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-sans text-title-md text-ink">{tx.t('mood.days')}</h2>
            <p className="text-meta text-ink-3 mt-1">
              {tx.t('mood.rated', { done: stats.rated, total: series.length })}
            </p>
          </div>
          <div className="w-[220px]">
            <Segmented
              label={tx.t('mood.range')}
              value={range}
              onChange={setRange}
              options={[
                { value: '30', label: tx.tn('count.day', 30) },
                { value: '90', label: tx.tn('count.day', 90) },
              ]}
            />
          </div>
        </div>

        <MoodChart series={series} />

        <div className="mt-6 pt-5 border-t border-hairline grid grid-cols-5 gap-3">
          {RATINGS.map((r) => (
            <div key={r} className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: ratingColor(r) }}
                  aria-hidden="true"
                />
                <span className="font-ui text-meta text-ink-3 truncate">{tx.t(`rating.${r}`)}</span>
              </div>
              <p className="figure text-num-lg text-ink mt-1">{stats.counts[r - 1]}</p>
            </div>
          ))}
        </div>
      </section>

      <Insights />

      <section aria-label={tx.t('mood.journal')}>
        <div className="flex items-baseline justify-between gap-3 mb-4">
          <h2 className="font-sans text-title-md text-ink">{tx.t('mood.journal')}</h2>
          <p className="text-meta text-ink-3">{tx.tn('count.entry', entries.length)}</p>
        </div>
        {entries.length ? (
          <div className="space-y-3">
            {entries.slice(0, shown).map((e, i) => (
              <Entry
                key={e.key}
                index={i % 10}
                dateKey={e.key}
                date={e.date}
                rating={e.entry.rating}
                text={e.entry.text}
                onEdit={() => onWrite(e.key, null)}
              />
            ))}
            {entries.length > shown ? (
              <div className="pt-2 flex justify-center">
                <Button
                  variant="ghost"
                  icon="expand_circle_down"
                  onClick={() => setShown((n) => n + 10)}
                >
                  {tx.t('mood.older')}
                </Button>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="rounded-md bg-surface shadow-card px-6 py-10 text-center text-body text-ink-3">
            {tx.t('mood.empty')}
          </p>
        )}
      </section>
    </>
  );
}

function MoodChart({ series }: { series: RatedDay[] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const shown = hovered !== null ? series[hovered] : null;
  // Fewer dates under a phone's narrow chart; none so near the end that it runs into "Today".
  const phone = usePhone();
  const labelEvery = series.length > 45 ? (phone ? 30 : 15) : phone ? 10 : 5;
  const labelled = (i: number) => i % labelEvery === 0 && series.length - 1 - i >= labelEvery * 0.6;
  const tx = useI18n();

  return (
    <div className="mt-6">
      {/* The table behind the picture, for a screen reader. */}
      <p className="sr-only">
        {series
          .filter((d) => d.rating)
          .map((d) => `${tx.shortDate(d.date.getTime())}: ${tx.t(`rating.${d.rating!}`)}`)
          .join(', ')}
      </p>

      <div className="h-6 mb-1 text-meta text-ink-3" aria-hidden="true">
        {shown ? (
          <span>
            {tx.longDate(shown.date)} ·{' '}
            <span className="text-ink">
              {shown.rating ? tx.t(`rating.${shown.rating}`) : tx.t('mood.notRated')}
            </span>
          </span>
        ) : null}
      </div>

      <div className="relative h-44" aria-hidden="true">
        {/* Five faint lines, one per rating, so a bar's height reads as a number. */}
        {RATINGS.map((r) => (
          <span
            key={r}
            className="absolute left-0 right-0 border-t border-hairline"
            style={{ bottom: `${(r / 5) * 100}%` }}
          />
        ))}
        <div className="absolute inset-0 flex items-end gap-[3px]">
          {series.map((d, i) => (
            <div
              key={d.key}
              className="relative flex-1 min-w-0 h-full flex items-end"
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              // A finger has no hover: a tap names the day instead.
              onClick={() => setHovered(hovered === i ? null : i)}
            >
              {d.rating ? (
                // Grown with `scaleY` from the baseline — transform only, so a range switch
                // costs a composite, not a layout.
                <motion.span
                  className="block w-full rounded-t-[3px] origin-bottom"
                  style={{
                    height: `${(d.rating / 5) * 100}%`,
                    backgroundColor: ratingColor(d.rating),
                    opacity: hovered === null || hovered === i ? 1 : 0.55,
                  }}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={stagger(i, 0.012)}
                />
              ) : (
                <span
                  className={`block w-full h-[3px] rounded-full ${
                    d.current ? 'bg-ink-4' : 'bg-surface-sunken'
                  }`}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="relative h-4 mt-2" aria-hidden="true">
        {series.map((d, i) =>
          labelled(i) || d.current ? (
            <span
              key={d.key}
              className={`absolute top-0 font-ui text-meta whitespace-nowrap ${
                d.current ? 'text-ink -translate-x-full' : 'text-ink-4'
              }`}
              style={{ left: `${d.current ? 100 : (i / series.length) * 100}%` }}
            >
              {d.current ? tx.t('common.today') : tx.shortDate(d.date.getTime())}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}

function Entry({
  index,
  dateKey,
  date,
  rating,
  text,
  onEdit,
}: {
  index: number;
  dateKey: string;
  date: Date;
  rating: DayRating;
  text: string;
  onEdit: () => void;
}) {
  const [open, setOpen] = useState(false);
  const long = text.length > 320;
  const tx = useI18n();

  return (
    <motion.article
      className="rounded-md bg-surface shadow-card p-5 md:p-6"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={stagger(index)}
      aria-labelledby={`entry-${dateKey}`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {/* The word alone, white on its colour with the picker's soft shadow (the owner's
            call, as in `RatingPicker`): "2 Poor" said it twice, and dark words on some
            colours and white on others read as two styles. */}
        <span
          className="inline-flex items-center h-6 px-2 rounded-sm font-ui text-button-sm"
          style={{
            backgroundColor: ratingColor(rating),
            color: '#ffffff',
            textShadow: '0 1px 2px rgba(0,0,0,0.45)',
          }}
        >
          {tx.t(`rating.${rating}`)}
        </span>
        <h3 id={`entry-${dateKey}`} className="font-sans text-title-sm text-ink">
          {tx.longDate(date)}
        </h3>
        <span className="text-meta text-ink-4">{tx.tn('count.word', wordCount(text))}</span>
        <span className="flex-1" />
        <Button size="sm" variant="ghost" icon="edit" onClick={onEdit}>
          {tx.t('common.edit')}
        </Button>
      </div>

      <AnimatePresence initial={false} mode="wait">
        <motion.p
          key={open ? 'open' : 'closed'}
          className={`mt-3 text-body text-ink-2 whitespace-pre-line ${open ? '' : 'line-clamp-3'}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={smooth}
        >
          {text}
        </motion.p>
      </AnimatePresence>
      {long ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="pressable mt-2 inline-flex items-center gap-1 h-7 px-1.5 -mx-1.5 rounded font-ui text-button-sm text-ink-3 hover:text-ink"
        >
          {open ? tx.t('mood.showLess') : tx.t('mood.readAll')}
          <Icon name={open ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} className="text-[16px]" />
        </button>
      ) : null}
    </motion.article>
  );
}

export const MoodPage = memo(MoodPageInner);

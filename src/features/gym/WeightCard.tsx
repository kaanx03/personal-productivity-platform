import { useEffect, useRef, useState } from 'react';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { AutoHeight } from '../../components/ui/AutoHeight';
import { Button, IconButton } from '../../components/ui/Button';
import { DayCorrection } from '../../components/ui/DayCorrection';
import { Stepper } from '../../components/ui/Stepper';
import { TrendChart } from '../../components/ui/TrendChart';
import { dkey, recentDays, today as todayFn } from '../../domain/dates';
import { latestWeight, weightBounds, weightChange, weightSeries } from '../../domain/nutrition';
import { useI18n } from '../../i18n';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';

const LIMITS = { min: 20, max: 400 } as const;

const WINDOW = 30;

/**
 * Weight, over the last month.
 *
 * Only the days actually weighed are plotted — carrying the last reading forward would draw
 * a confident flat line through a week of not knowing. The scale is padded to at least a
 * two-kilogram window, because a 300 g wobble stretched to fill the card turns noise into a
 * story about progress that is not there. A first reading is drawn as a point, not
 * replaced by a sentence in an empty box.
 *
 * A reading not logged on its day is put right afterwards, as the focus week's time is: the
 * pencil opens one of the last seven days (`DayCorrection`), starting from the reading
 * before it, and Save keeps it as that day's.
 */
export function WeightCard() {
  const weights = useAppStore((s) => s.data.weights);
  const setWeight = useAppStore((s) => s.setWeight);
  const tx = useI18n();
  const kg = (v: number): string => `${tx.fixed(v, 1)} kg`;

  const t = todayFn();
  const series = weightSeries(weights, t, WINDOW);
  const latest = latestWeight(series);
  const change = weightChange(series);

  const loggedToday = weights[dkey(t)] !== undefined;
  const [draft, setDraft] = useState(() => latest?.kg ?? 75);

  /**
   * Follow a reading that changed *somewhere else* — a reset — without touching one being
   * typed here. Compared against the last number seen, not the series object, which is a
   * fresh array every render.
   */
  const stored = latest?.kg;
  const lastSeen = useRef(stored);
  useEffect(() => {
    if (stored !== undefined && stored !== lastSeen.current) {
      lastSeen.current = stored;
      setDraft(stored);
    }
  }, [stored]);

  // Putting a past day right (`DayCorrection`): which day, and the reading drafted for it.
  const days = recentDays(t);
  const [editing, setEditing] = useState(false);
  const [pickedKey, setPickedKey] = useState(() => dkey(t));
  const [fix, setFix] = useState<number | null>(null);
  const picked = days.find((d) => d.key === pickedKey) ?? days[days.length - 1];
  const onDay = weights[picked.key] ?? null;
  // A day with no reading starts from the one before it, as the morning's scale would.
  const before = Object.keys(weights)
    .filter((k) => k <= picked.key)
    .sort()
    .pop();
  const fixed = fix ?? onDay ?? (before ? weights[before] : draft);
  const note =
    onDay === null
      ? tx.t('correct.nothing')
      : fix !== null && fix !== onDay
        ? tx.t('correct.was', { value: kg(onDay) })
        : null;

  function correct(dayKey: string) {
    setPickedKey(dayKey);
    setFix(null);
    setEditing(true);
  }
  function cancel() {
    setFix(null);
    setEditing(false);
  }
  function save(typed: number = fixed) {
    if (typed !== onDay) {
      setWeight(typed, picked.key);
      toast.done(tx.t('weight.saved'));
    }
    cancel();
  }

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7 flex flex-col"
      aria-label={tx.t('weight.title')}
    >
      <div className="flex items-center justify-between gap-3 -my-1">
        <h2 className="font-sans text-title-md text-ink">{tx.t('weight.title')}</h2>
        <span className="flex items-center gap-1">
          <span className="font-ui text-meta text-ink-3">
            {tx.t('weight.lastDays', { n: WINDOW })}
          </span>
          <IconButton
            icon={editing ? 'close' : 'edit'}
            label={editing ? tx.t('correct.cancel') : tx.t('weight.correct')}
            size="sm"
            aria-expanded={editing}
            onClick={() => (editing ? cancel() : correct(picked.key))}
          />
        </span>
      </div>

      <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
        <span className="figure text-num-xl text-ink">
          {latest ? <AnimatedNumber value={latest.kg} step={0.1} format={kg} /> : '–'}
        </span>
        <span className="font-ui text-meta text-ink-3">
          {change !== undefined
            ? tx.t('weight.change', {
                change: `${change > 0 ? '+' : change < 0 ? '−' : '±'}${tx.fixed(Math.abs(change), 1)}`,
                n: WINDOW,
              })
            : latest
              ? tx.t('weight.first')
              : tx.t('weight.none')}
        </span>
      </p>

      <div className="mt-5 flex-1">
        <TrendChart
          points={series.map((p) => ({ t: p.date.getTime(), v: p.kg }))}
          bounds={weightBounds(series)}
          format={(v) => tx.fixed(v, 1)}
          height={170}
          empty={tx.t('weight.empty')}
        />
      </div>

      <AutoHeight>
        {editing ? (
          <DayCorrection
            days={days}
            picked={picked}
            onPick={(k) => {
              setPickedKey(k);
              setFix(null);
            }}
            label={tx.t('weight.on', { date: tx.longDate(picked.date) })}
            note={note}
            value={fixed}
            onChange={setFix}
            onCancel={cancel}
            onSave={save}
            step={0.1}
            min={LIMITS.min}
            max={LIMITS.max}
            unit="kg"
          />
        ) : (
          <div className="mt-5 pt-5 border-t border-hairline flex flex-wrap items-center gap-3">
            <div className="w-[220px]">
              <Stepper
                label={tx.t('weight.title')}
                value={draft}
                step={0.1}
                min={LIMITS.min}
                max={LIMITS.max}
                unit="kg"
                onChange={setDraft}
                onSubmit={(v) => setWeight(v)}
              />
            </div>
            <Button
              variant={loggedToday ? 'secondary' : 'primary'}
              onClick={() => setWeight(draft)}
            >
              {loggedToday ? tx.t('weight.update') : tx.t('weight.log')}
            </Button>
          </div>
        )}
      </AutoHeight>
    </section>
  );
}

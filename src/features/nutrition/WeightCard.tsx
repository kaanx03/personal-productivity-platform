import { useEffect, useRef, useState } from 'react';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { Button } from '../../components/ui/Button';
import { Stepper } from '../../components/ui/Stepper';
import { TrendChart } from '../../components/ui/TrendChart';
import { dkey, today as todayFn } from '../../domain/dates';
import { latestWeight, weightBounds, weightChange, weightSeries } from '../../domain/nutrition';
import { useAppStore } from '../../store/useAppStore';

const WINDOW = 30;

const kg = (v: number): string => `${v.toFixed(1)} kg`;

/**
 * Weight, over the last month.
 *
 * Only the days actually weighed are plotted — carrying the last reading forward would draw
 * a confident flat line through a week of not knowing. The scale is padded to at least a
 * two-kilogram window, because a 300 g wobble stretched to fill the card turns noise into a
 * story about progress that is not there. A first reading is drawn as a point, not
 * replaced by a sentence in an empty box.
 */
export function WeightCard() {
  const weights = useAppStore((s) => s.data.weights);
  const setWeight = useAppStore((s) => s.setWeight);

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

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7 flex flex-col"
      aria-label="Weight"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-sans text-title-md text-ink">Weight</h2>
        <p className="font-ui text-meta text-ink-3">Last {WINDOW} days</p>
      </div>

      <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
        <span className="figure text-num-xl text-ink">
          {latest ? <AnimatedNumber value={latest.kg} step={0.1} format={kg} /> : '—'}
        </span>
        <span className="font-ui text-meta text-ink-3">
          {change !== undefined
            ? `${change > 0 ? '+' : change < 0 ? '−' : '±'}${Math.abs(change).toFixed(1)} kg in ${WINDOW} days`
            : latest
              ? 'First reading — the line starts with the next one'
              : 'No readings yet'}
        </span>
      </p>

      <div className="mt-5 flex-1">
        <TrendChart
          points={series.map((p) => ({ t: p.date.getTime(), v: p.kg }))}
          bounds={weightBounds(series)}
          format={(v) => v.toFixed(1)}
          height={170}
          empty="Log your weight below to start the line."
        />
      </div>

      <div className="mt-5 pt-5 border-t border-hairline flex flex-wrap items-center gap-3">
        <div className="w-[220px]">
          <Stepper
            label="Weight"
            value={draft}
            step={0.1}
            min={20}
            max={400}
            unit="kg"
            onChange={setDraft}
            onSubmit={(v) => setWeight(v)}
          />
        </div>
        <Button variant={loggedToday ? 'secondary' : 'primary'} onClick={() => setWeight(draft)}>
          {loggedToday ? "Update today's" : 'Log today'}
        </Button>
      </div>
    </section>
  );
}

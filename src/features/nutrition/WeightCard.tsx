import { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { Button } from '../../components/ui/Button';
import { Stepper } from '../../components/ui/Stepper';
import { smoothArea, smoothLine, type Pt } from '../../domain/chart';
import { dkey, shortDate, today as todayFn } from '../../domain/dates';
import { latestWeight, weightBounds, weightChange, weightSeries } from '../../domain/nutrition';
import { smooth } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';

const WINDOW = 30;

const kg = (v: number): string => `${v.toFixed(1)} kg`;

/**
 * Weight, over the last month.
 *
 * Only the days actually weighed are plotted — carrying the last reading forward would draw
 * a confident flat line through a week of not knowing. The scale is padded to at least a
 * two-kilogram window, because a 300 g wobble stretched to fill the card turns noise into a
 * story about progress that is not there.
 */
export function WeightCard() {
  const weights = useAppStore((s) => s.data.weights);
  const setWeight = useAppStore((s) => s.setWeight);

  const t = todayFn();
  const series = weightSeries(weights, t, WINDOW);
  const latest = latestWeight(series);
  const change = weightChange(series);
  const bounds = weightBounds(series);
  const gradientId = useId();

  const todayKey = dkey(t);
  const loggedToday = weights[todayKey] !== undefined;
  const [draft, setDraft] = useState(() => latest?.kg ?? 75);

  /**
   * Follow a reading that changed *somewhere else* — sample data, a reset — without
   * touching one being typed here.
   *
   * The comparison has to be against the last number seen, not against the object:
   * `weightSeries` builds a fresh array every render, so an effect keyed on the object
   * ran on every render and put the stepper straight back where it started. The control
   * could not be moved at all.
   */
  const stored = latest?.kg;
  const lastSeen = useRef(stored);
  useEffect(() => {
    if (stored !== undefined && stored !== lastSeen.current) {
      lastSeen.current = stored;
      setDraft(stored);
    }
  }, [stored]);

  const span = Math.max(1, series.length - 1);
  const points: Pt[] = series.map((p, i) => ({
    x: span === 0 ? 0 : (i / span) * 100,
    y: 100 - ((p.kg - bounds.min) / (bounds.max - bounds.min)) * 100,
  }));

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7 flex flex-col"
      aria-label="Weight"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-sans text-title-md text-ink">Weight</h2>
        <p className="font-ui text-meta text-ink-4">Last {WINDOW} days</p>
      </div>

      <p className="mt-4 flex items-baseline gap-3">
        <span className="figure text-num-xl text-ink">
          {latest ? <AnimatedNumber value={latest.kg} step={0.1} format={kg} /> : '—'}
        </span>
        {change !== undefined ? (
          <span className="font-ui text-meta text-ink-3">
            {change > 0 ? '+' : ''}
            {change.toFixed(1)} kg this month
          </span>
        ) : null}
      </p>

      <p className="sr-only">
        {series.map((p) => `${shortDate(p.date.getTime())}: ${kg(p.kg)}`).join(', ')}
      </p>

      <div className="mt-5 flex-1 min-h-[96px] relative" aria-hidden="true">
        {points.length > 1 ? (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full"
            style={{ willChange: 'transform' }}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" style={{ stopColor: 'rgb(var(--c-ink))' }} stopOpacity="0.14" />
                <stop offset="100%" style={{ stopColor: 'rgb(var(--c-ink))' }} stopOpacity="0" />
              </linearGradient>
            </defs>
            {/* Logging a weight reshapes the whole curve, because the padded range moves
                with it. Motion interpolates the numbers inside `d`, which holds only while
                the path keeps the same commands — hence the key on the point count: a
                first reading of the day adds a point and should re-mount, not tween. */}
            <motion.path
              key={`area-${points.length}`}
              initial={false}
              animate={{ d: smoothArea(points, 100) }}
              transition={smooth}
              fill={`url(#${gradientId})`}
            />
            <motion.path
              key={`line-${points.length}`}
              initial={false}
              animate={{ d: smoothLine(points) }}
              transition={smooth}
              fill="none"
              className="stroke-ink"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ) : null}

        {/* Without a scale the curve is just a shape: the same wobble reads as half a kilo
            or as five. Two numbers are enough — the range is padded, so these are the edges
            of the window rather than the readings themselves. */}
        {points.length > 1 ? (
          <>
            <span className="absolute top-0 left-0 font-ui text-meta text-ink-4">
              {bounds.max.toFixed(1)}
            </span>
            <span className="absolute bottom-0 left-0 font-ui text-meta text-ink-4">
              {bounds.min.toFixed(1)}
            </span>
          </>
        ) : (
          <p className="text-meta text-ink-4">
            {points.length ? 'One reading so far.' : 'No readings yet.'}
          </p>
        )}

        {points.length > 1 ? (
          <motion.span
            className="absolute w-2.5 h-2.5 rounded-full bg-ink ring-[3px] ring-surface -translate-x-full translate-y-1/2"
            initial={false}
            animate={{ bottom: `${100 - points[points.length - 1].y}%` }}
            transition={smooth}
            style={{ left: '100%' }}
          />
        ) : null}
      </div>

      <div className="mt-5 pt-5 border-t border-hairline grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center">
        <Stepper
          label="Weight"
          value={draft}
          step={0.1}
          min={20}
          max={400}
          unit="kg"
          onChange={setDraft}
          onSubmit={(kg) => setWeight(kg)}
        />
        <Button variant={loggedToday ? 'secondary' : 'primary'} onClick={() => setWeight(draft)}>
          {loggedToday ? 'Update' : 'Log today'}
        </Button>
      </div>
    </section>
  );
}

import { useId, useState } from 'react';
import { motion } from 'motion/react';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { niceScale, smoothArea, smoothLine, type Pt } from '../../domain/chart';
import { today as todayFn } from '../../domain/dates';
import { formatDuration } from '../../domain/duration';
import { focusAverage, focusPeak, focusTotal, focusWeek } from '../../domain/focus';
import { smooth } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';

const D1 = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const D3 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * Day `i` of seven, as a percentage across the plot.
 *
 * Edge to edge: Monday sits on the axis and Sunday on the right edge. Centring each day in
 * a column of its own instead left half a column of dead space at both ends, which read as
 * the chart having come loose from its own box.
 */
const colX = (i: number): number => (i / 6) * 100;

/**
 * The week's focus time, as a curve under a wash.
 *
 * Never the progress ramp: these are totals, not progress toward a goal, and the ramp only
 * ever means the latter. Ink and a fading wash instead.
 *
 * The line stops at today. Days still to come keep their label and their column but get no
 * curve, because "not yet" and "nothing" are different facts and a line drawn flat across
 * the rest of the week would state the wrong one.
 */
export function FocusWeek() {
  const focus = useAppStore((s) => s.data.focus);
  const t = todayFn();
  const days = focusWeek(focus, t);
  const scale = niceScale(focusPeak(days));

  const elapsed = days.filter((d) => !d.future);
  const todayIndex = days.findIndex((d) => d.current);
  const [hovered, setHovered] = useState<number | null>(null);
  const marked = hovered ?? todayIndex;

  const points: Pt[] = elapsed.map((d, i) => ({
    x: colX(i),
    y: 100 - (d.minutes / scale.max) * 100,
  }));

  const gradientId = useId();
  const todayMinutes = days[todayIndex]?.minutes ?? 0;

  const markY = marked >= 0 ? ((days[marked]?.minutes ?? 0) / scale.max) * 100 : 0;
  const markHigh = markY > 76;
  // Monday and Sunday sit on the edges now, so their label would hang half outside the
  // plot if it were centred on the point like the rest.
  const markEdge =
    marked === 0 ? 'translate-x-0' : marked === 6 ? '-translate-x-full' : '-translate-x-1/2';

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7 flex flex-col"
      aria-label="Focus this week"
    >
      <h2 className="font-sans text-title-md text-ink">This week</h2>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <Figure label="Today" minutes={todayMinutes} />
        <Figure label="This week" minutes={focusTotal(days)} />
        <Figure label="Daily average" minutes={focusAverage(days)} />
      </div>

      {/* A chart is a picture of a table; the table is what a screen reader gets. */}
      <p className="sr-only">
        {days
          .filter((d) => !d.future)
          .map((d, i) => `${D3[i]}: ${formatDuration(d.minutes)}`)
          .join(', ')}
      </p>

      <div className="mt-7 flex-1 min-h-[172px] flex flex-col" aria-hidden="true">
        <div className="flex-1 flex min-h-0">
          {/* Gridline values live in HTML, not in the SVG: the plot is stretched to fit
              the card, and any text inside it would stretch with it. */}
          <div className="relative w-9 shrink-0">
            {scale.ticks.map((v) => (
              <span
                key={v}
                className="absolute right-2 -translate-y-1/2 font-ui text-meta text-ink-4"
                style={{ top: `${100 - (v / scale.max) * 100}%` }}
              >
                {formatDuration(v)}
              </span>
            ))}
          </div>

          <div className="relative flex-1 min-w-0">
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full overflow-visible"
              style={{ willChange: 'transform' }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: 'rgb(var(--c-ink))' }} stopOpacity="0.17" />
                  <stop offset="100%" style={{ stopColor: 'rgb(var(--c-ink))' }} stopOpacity="0" />
                </linearGradient>
              </defs>

              {scale.ticks.map((v) => (
                <line
                  key={v}
                  x1="0"
                  x2="100"
                  y1={100 - (v / scale.max) * 100}
                  y2={100 - (v / scale.max) * 100}
                  className="stroke-hairline"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              ))}

              {/* `non-scaling-stroke` everywhere: the viewBox is squashed to the card's
                  shape, and without it a stroke would be fatter vertically than across. */}
              {/* The curve is redrawn, not re-cut.
                  Finishing a session moves today's point; without this the line jumped to
                  its new shape between one frame and the next. Motion interpolates every
                  number inside the `d` string, which only works while the path has the
                  same commands in the same order — so the key is the point count, and a
                  day rolling over re-mounts the path instead of animating nonsense. */}
              {points.length > 1 ? (
                <>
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
                </>
              ) : null}
            </svg>

            {/* The marked day: a dotted drop line and a dot, both HTML so the circle stays
                a circle under the squashed viewBox. */}
            {marked >= 0 && !days[marked]?.future ? (
              <>
                <span
                  className="absolute top-0 bottom-0 w-px border-l border-dashed border-hairline-strong"
                  style={{ left: `${colX(marked)}%` }}
                />
                {/* Rides the curve rather than teleporting to its new height. */}
                <motion.span
                  className="absolute w-2.5 h-2.5 rounded-full bg-ink ring-[3px] ring-surface -translate-x-1/2 translate-y-1/2"
                  style={{ left: `${colX(marked)}%` }}
                  initial={false}
                  animate={{ bottom: `${markY}%` }}
                  transition={smooth}
                />
                {/* Sits above the point, and flips below it near the top of the plot —
                    otherwise the best day of the week is the one whose figure you cannot
                    read. */}
                <span
                  className={`absolute whitespace-nowrap rounded bg-action px-2 py-1 font-ui text-meta text-on-action shadow-raise ${
                    markHigh ? 'translate-y-3' : '-translate-y-3'
                  } ${markEdge}`}
                  style={
                    markHigh
                      ? { left: `${colX(marked)}%`, top: `${100 - markY}%` }
                      : { left: `${colX(marked)}%`, bottom: `${markY}%` }
                  }
                >
                  {formatDuration(days[marked].minutes)}
                </span>
              </>
            ) : null}

            {/* One target per day, each reaching halfway to its neighbours — so the ends
                get half a band, not a whole one. Days still to come are not hoverable:
                there is nothing to read out. */}
            <div className="absolute inset-0 flex">
              {days.map((d, i) => (
                <div
                  key={d.key}
                  style={{ flex: i === 0 || i === 6 ? '0.5 1 0%' : '1 1 0%' }}
                  onMouseEnter={() => (d.future ? undefined : setHovered(i))}
                  onMouseLeave={() => setHovered(null)}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Each day label sits under its own point rather than in the middle of a column,
            so the axis and the curve agree about where Wednesday is. */}
        <div className="pl-9 mt-3 pt-2.5 border-t border-hairline">
          <div className="relative h-3.5">
            {days.map((d, i) => (
              <span
                key={d.key}
                className={`absolute top-0 font-ui text-label uppercase ${
                  i === 0 ? '' : i === 6 ? '-translate-x-full' : '-translate-x-1/2'
                } ${i === marked ? 'text-ink' : 'text-ink-4'}`}
                style={{ left: `${colX(i)}%` }}
              >
                {D1[i]}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * The figure counts up to its new value rather than swapping.
 *
 * A finished session adds its whole length at once, and `1h 30m` flicking straight to
 * `2h 15m` reads as a glitch rather than as something you earned. `AnimatedNumber` skips
 * the count for changes of a minute or two, so only a real jump is worth watching.
 */
function Figure({ label, minutes }: { label: string; minutes: number }) {
  return (
    <div className="rounded bg-surface-sunken px-3 py-3">
      <p className="font-ui text-label uppercase text-ink-3">{label}</p>
      <p className="figure text-num-lg text-ink mt-1.5">
        <AnimatedNumber value={minutes} step={1} format={formatDuration} />
      </p>
    </div>
  );
}

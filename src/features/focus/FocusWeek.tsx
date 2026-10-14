import { useId, useState } from 'react';
import { motion } from 'motion/react';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { AutoHeight } from '../../components/ui/AutoHeight';
import { Button, IconButton } from '../../components/ui/Button';
import { Segmented } from '../../components/ui/Field';
import { Stepper } from '../../components/ui/Stepper';
import { niceScale, smoothArea, smoothLine, type Pt } from '../../domain/chart';
import { WEEK, today as todayFn } from '../../domain/dates';
import { focusAverage, focusPeak, focusTotal, focusWeek } from '../../domain/focus';
import { useI18n } from '../../i18n';
import { smooth } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';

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
 *
 * A day's time can be corrected here. A session credited by mistake — Skip counts the whole
 * session — used to stay for good: nothing on the page could take it back. The pencil (or a
 * click on a day in the chart) opens a stepper for any day of the week so far. The stepper
 * only drafts: Save (or Enter in the typed field) sets the day's total and says so, Cancel
 * leaves it — a correction that took effect on every press gave no moment to confirm it.
 * It leaves the topics alone, as a correction on a habit card does.
 */
export function FocusWeek() {
  const focus = useAppStore((s) => s.data.focus);
  const setFocusOn = useAppStore((s) => s.setFocusOn);
  const tx = useI18n();
  const t = todayFn();
  const days = focusWeek(focus, t);
  const scale = niceScale(focusPeak(days));
  // Holds the value column open to its longest label; the labels themselves are placed
  // absolutely, and the day axis below reuses it so the two start at the same x.
  const longestTick = scale.ticks
    .map((v) => tx.duration(v))
    .reduce((a, b) => (b.length > a.length ? b : a), '');
  const axisSizer = (
    <span className="invisible block pr-2 whitespace-nowrap font-ui text-meta">{longestTick}</span>
  );

  const elapsed = days.filter((d) => !d.future);
  const todayIndex = days.findIndex((d) => d.current);
  const [hovered, setHovered] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [pickedKey, setPickedKey] = useState(() => days[todayIndex]?.key ?? '');
  // The corrected minutes, not yet saved; null while nothing has been changed.
  const [draft, setDraft] = useState<number | null>(null);
  const pickedIndex = elapsed.some((d) => d.key === pickedKey)
    ? days.findIndex((d) => d.key === pickedKey)
    : todayIndex;
  const picked = days[pickedIndex];
  const marked = hovered ?? (editing ? pickedIndex : todayIndex);
  const saved = Math.round(picked?.minutes ?? 0);
  const changed = draft !== null && draft !== saved;

  function pick(key: string) {
    setPickedKey(key);
    setDraft(null);
  }

  function correct(index: number) {
    const day = days[index];
    if (!day || day.future) return;
    pick(day.key);
    setEditing(true);
  }

  function cancel() {
    setDraft(null);
    setEditing(false);
  }

  /**
   * Saves the draft, or just closes when nothing changed. Save is never disabled: a number
   * typed into the stepper reaches the draft only as the field loses focus, and a Save
   * still disabled at that moment swallowed the press that was meant to save it.
   */
  function save(minutes = draft) {
    if (picked && minutes !== null && minutes !== saved) {
      setFocusOn(picked.key, minutes);
      toast.done(tx.t('week.saved'));
    }
    cancel();
  }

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
      aria-label={tx.t('week.aria')}
    >
      <div className="flex items-center justify-between gap-3 -my-1">
        <h2 className="font-sans text-title-md text-ink">{tx.t('week.title')}</h2>
        <IconButton
          icon={editing ? 'close' : 'edit'}
          label={editing ? tx.t('week.cancel') : tx.t('week.correct')}
          size="sm"
          aria-expanded={editing}
          onClick={() => (editing ? cancel() : correct(pickedIndex))}
        />
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <Figure label={tx.t('common.today')} minutes={todayMinutes} />
        <Figure label={tx.t('week.title')} minutes={focusTotal(days)} />
        <Figure
          label={tx.t('week.dailyAvg')}
          short={tx.t('week.dailyAvgShort')}
          minutes={focusAverage(days)}
        />
      </div>

      {/* A chart is a picture of a table; the table is what a screen reader gets. */}
      <p className="sr-only">
        {days
          .filter((d) => !d.future)
          .map((d, i) => `${tx.day(WEEK[i], 'abbr')}: ${tx.duration(d.minutes)}`)
          .join(', ')}
      </p>

      <div className="mt-7 flex-1 min-h-[172px] flex flex-col" aria-hidden="true">
        <div className="flex-1 flex min-h-0">
          {/* Gridline values live in HTML, not in the SVG: the plot is stretched to fit
              the card, and any text inside it would stretch with it. The column is as wide
              as its longest value — `1h 30m` in English, `1 sa 30 dk` in Turkish, which a
              fixed width broke over three lines. */}
          <div className="relative shrink-0">
            {axisSizer}
            {scale.ticks.map((v) => (
              <span
                key={v}
                className="absolute right-2 -translate-y-1/2 whitespace-nowrap font-ui text-meta text-ink-4"
                style={{ top: `${100 - (v / scale.max) * 100}%` }}
              >
                {tx.duration(v)}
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
                  {tx.duration(days[marked].minutes)}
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
                  className={d.future ? '' : 'cursor-pointer'}
                  style={{ flex: i === 0 || i === 6 ? '0.5 1 0%' : '1 1 0%' }}
                  onMouseEnter={() => (d.future ? undefined : setHovered(i))}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => correct(i)}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Each day label sits under its own point rather than in the middle of a column,
            so the axis and the curve agree about where Wednesday is. */}
        <div className="mt-3 pt-2.5 border-t border-hairline flex">
          <div className="shrink-0 h-0 overflow-hidden">{axisSizer}</div>
          <div className="relative flex-1 h-3.5">
            {days.map((d, i) => (
              <span
                key={d.key}
                className={`absolute top-0 font-ui text-label uppercase ${
                  i === 0 ? '' : i === 6 ? '-translate-x-full' : '-translate-x-1/2'
                } ${i === marked ? 'text-ink' : 'text-ink-4'}`}
                style={{ left: `${colX(i)}%` }}
              >
                {tx.day(WEEK[i], 'min')}
              </span>
            ))}
          </div>
        </div>
      </div>

      <AutoHeight>
        {editing && picked ? (
          <motion.div
            className="mt-5 pt-5 border-t border-hairline space-y-3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={smooth}
          >
            {/* The week so far: days still to come have nothing to correct. On a Monday
                there is only today, and the date below already says so. */}
            {elapsed.length > 1 ? (
              <Segmented
                label={tx.t('week.dayToCorrect')}
                value={picked.key}
                onChange={pick}
                options={elapsed.map((d, i) => ({
                  value: d.key,
                  label: d.current ? tx.t('common.today') : tx.day(WEEK[i], 'abbr'),
                }))}
              />
            ) : null}
            {/* One row: the day on the left, the value and its two actions together on
                the right. The buttons sat on a line of their own under the stepper, apart
                from the number they act on; on a narrow card the right group wraps whole.
                On a phone the card is too narrow for the three side by side (Save ran out
                of it): the stepper takes the width, and Cancel and Save share the line
                under it (the owner, October 2026). */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="min-w-0 flex-1 text-body-sm text-ink-2">
                {tx.longDate(picked.date)}
                {changed ? (
                  <span className="text-ink-3">
                    {' · '}
                    {tx.t('week.was', { time: tx.duration(saved) })}
                  </span>
                ) : null}
              </p>
              <div className="ml-auto w-full md:w-auto flex flex-col md:flex-row md:items-center gap-2">
                <div className="w-full md:w-[200px]">
                  <Stepper
                    value={draft ?? saved}
                    step={5}
                    min={0}
                    max={24 * 60}
                    format={tx.duration}
                    editUnit={tx.t('common.min')}
                    label={tx.t('week.focusOn', { date: tx.longDate(picked.date) })}
                    onChange={setDraft}
                    onSubmit={save}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 md:flex md:items-center">
                  <Button size="sm" variant="ghost" onClick={cancel}>
                    {tx.t('common.cancel')}
                  </Button>
                  <Button size="sm" variant="primary" icon="check" onClick={() => save()}>
                    {tx.t('common.save')}
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AutoHeight>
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
/**
 * One figure of the week. On a phone a third of the card is narrow: "2h 30m" at the large
 * size broke over two lines and "Daily average" with it, and the three boxes stood taller
 * than the figures needed. There they take the smaller size, a shorter label, and one line.
 */
function Figure({ label, short, minutes }: { label: string; short?: string; minutes: number }) {
  const { duration } = useI18n();
  return (
    <div className="rounded bg-surface-sunken px-3 py-3">
      <p className="font-ui text-label uppercase text-ink-3 truncate">
        {short ? (
          <>
            <span className="md:hidden">{short}</span>
            <span className="hidden md:inline">{label}</span>
          </>
        ) : (
          label
        )}
      </p>
      <p className="figure text-num-md md:text-num-lg text-ink mt-1.5 whitespace-nowrap">
        <AnimatedNumber value={minutes} step={1} format={duration} />
      </p>
    </div>
  );
}

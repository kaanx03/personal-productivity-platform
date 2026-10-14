import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { smoothArea, smoothLine, type Pt } from '../../domain/chart';
import { useI18n } from '../../i18n';
import { smooth } from '../../lib/motion';

export type TrendPoint = { t: number; v: number };

const LEFT = 44;
const TOP = 10;
const BOTTOM = 10;

/**
 * A line over time, drawn at the size it is shown.
 *
 * The container is measured and the SVG's viewBox is set to its real pixel size, so there
 * is no `preserveAspectRatio="none"` stretch: circles stay round, strokes stay even, and
 * the raster cost of a non-uniform scale (CLAUDE.md, rule 15) does not arise.
 *
 * One point is still a chart — the point, a dashed level through it, and its value — so a
 * first weigh-in or a first session does not leave an empty box that looks broken. Hover
 * any point for its date and value.
 */
export function TrendChart({
  points,
  format,
  bounds,
  height = 180,
  empty,
}: {
  points: TrendPoint[];
  format: (v: number) => string;
  bounds: { min: number; max: number };
  height?: number;
  empty: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const gradientId = useId();
  const { shortDate } = useI18n();

  // The width is the one the ResizeObserver reports, after the browser has laid the page
  // out and before it paints, so the chart is drawn in the same frame. It was read with
  // `getBoundingClientRect` as the chart mounted, which made the browser lay out the whole
  // arriving page there and then: a quarter of a second of the Gym's change of page on a
  // slow phone (measured at a sixth of the speed, October 2026).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Whole pixels: a page waiting beside the one on screen on a phone measures a fraction of
    // a pixel apart from the same page in the flow, and every such fraction redrew the curve.
    const ro = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      setWidth(Math.round(entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The curve moves to a new reading on a spring; a change of width alone (a window resized,
  // a phone's page moving between waiting beside and on screen) redraws it at once. Sprung,
  // each such change ran a second of path animation on the main thread for a move no one
  // could see.
  const data = `${bounds.min}:${bounds.max}:${points.map((p) => `${p.t},${p.v}`).join(';')}`;
  const lastData = useRef(data);
  const resized = lastData.current === data;
  useEffect(() => {
    lastData.current = data;
  }, [data]);
  const draw = resized ? { duration: 0 } : smooth;
  const plotW = Math.max(0, width - LEFT - 8);
  const plotH = height - TOP - BOTTOM;
  const t0 = points[0]?.t ?? 0;
  const t1 = points[points.length - 1]?.t ?? 0;
  const span = t1 - t0;
  const range = bounds.max - bounds.min || 1;
  const px: Pt[] = points.map((p) => ({
    x: LEFT + (points.length === 1 || span === 0 ? plotW / 2 : ((p.t - t0) / span) * plotW),
    y: TOP + plotH - ((p.v - bounds.min) / range) * plotH,
  }));
  const ticks = [bounds.max, (bounds.max + bounds.min) / 2, bounds.min];
  const shown = hover ?? points.length - 1;

  return (
    <div>
      {/* The table behind the picture, for a screen reader. */}
      <p className="sr-only">{points.map((p) => `${shortDate(p.t)}: ${format(p.v)}`).join(', ')}</p>

      <div ref={ref} className="relative" style={{ height }} aria-hidden="true">
        {points.length === 0 ? (
          <p className="absolute inset-0 grid place-items-center text-body-sm text-ink-3">
            {empty}
          </p>
        ) : width > 0 ? (
          <>
            <svg
              width={width}
              height={height}
              viewBox={`0 0 ${width} ${height}`}
              className="absolute inset-0 overflow-visible"
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: 'rgb(var(--c-ink))' }} stopOpacity="0.16" />
                  <stop offset="100%" style={{ stopColor: 'rgb(var(--c-ink))' }} stopOpacity="0" />
                </linearGradient>
              </defs>

              {ticks.map((v, i) => {
                const y = TOP + plotH - ((v - bounds.min) / range) * plotH;
                return (
                  <line
                    key={i}
                    x1={LEFT}
                    x2={LEFT + plotW}
                    y1={y}
                    y2={y}
                    className="stroke-hairline"
                    strokeWidth="1"
                  />
                );
              })}

              {px.length > 1 ? (
                <>
                  {/* Keyed on the point count: Motion tweens the numbers inside `d`, which
                      only holds while the commands stay the same (CLAUDE.md, Motion). */}
                  <motion.path
                    key={`a-${px.length}`}
                    initial={{ opacity: 0, d: smoothArea(px, TOP + plotH) }}
                    animate={{ opacity: 1, d: smoothArea(px, TOP + plotH) }}
                    transition={draw}
                    fill={`url(#${gradientId})`}
                  />
                  <motion.path
                    key={`l-${px.length}`}
                    initial={{ opacity: 0, d: smoothLine(px) }}
                    animate={{ opacity: 1, d: smoothLine(px) }}
                    transition={draw}
                    fill="none"
                    className="stroke-ink"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              ) : (
                <line
                  x1={LEFT}
                  x2={LEFT + plotW}
                  y1={px[0].y}
                  y2={px[0].y}
                  className="stroke-ink-4"
                  strokeWidth="1"
                  strokeDasharray="4 5"
                />
              )}

              {px.map((p, i) => (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={i === shown ? 5 : 3.5}
                  className="fill-ink stroke-surface"
                  strokeWidth="2.5"
                />
              ))}
            </svg>

            {ticks.map((v, i) => (
              <span
                key={i}
                className="absolute left-0 -translate-y-1/2 font-ui text-meta text-ink-4"
                style={{ top: TOP + plotH - ((v - bounds.min) / range) * plotH }}
              >
                {format(v)}
              </span>
            ))}

            {px[shown] ? (
              <span
                className={`absolute whitespace-nowrap rounded bg-action px-2 py-1 font-ui text-meta text-on-action shadow-raise -translate-y-[calc(100%+10px)] ${
                  px[shown].x > width - 90
                    ? '-translate-x-full'
                    : px[shown].x < LEFT + 60
                      ? ''
                      : '-translate-x-1/2'
                }`}
                style={{ left: px[shown].x, top: px[shown].y }}
              >
                {format(points[shown].v)} · {shortDate(points[shown].t)}
              </span>
            ) : null}

            {/* One hover target per point, halfway to each neighbour. */}
            <div className="absolute inset-y-0 right-0 flex" style={{ left: LEFT }}>
              {px.map((p, i) => {
                const prev = px[i - 1]?.x ?? LEFT;
                const next = px[i + 1]?.x ?? LEFT + plotW;
                const from = i === 0 ? LEFT : (prev + p.x) / 2;
                const to = i === px.length - 1 ? LEFT + plotW : (p.x + next) / 2;
                return (
                  <div
                    key={i}
                    style={{ width: Math.max(0, to - from) }}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                  />
                );
              })}
            </div>
          </>
        ) : null}
      </div>

      {points.length > 1 ? (
        <div
          className="flex justify-between mt-2 font-ui text-meta text-ink-4"
          style={{ paddingLeft: LEFT }}
        >
          <span>{shortDate(t0)}</span>
          <span>{shortDate(t1)}</span>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The geometry behind the hand-drawn charts. No library, no React, no units — just points
 * in and a path string out, so the shape of a chart can be tested without rendering one.
 */

export type Pt = { x: number; y: number };
export type Segment = { c1: Pt; c2: Pt; to: Pt };

const r2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * Tangents for a monotone cubic (Fritsch–Carlson).
 *
 * The obvious smoothing — Catmull-Rom — swings past the data around a spike: after a long
 * day next to an empty one the curve dips below zero and draws focus time nobody has.
 * Clamping the control points stops that but flattens every peak into a plateau, which is
 * what made the first version look lumpy rather than smooth.
 *
 * This instead picks a tangent at each point that is guaranteed not to overshoot: zero
 * wherever the data turns, and a width-weighted harmonic mean of the neighbouring slopes
 * everywhere else. The harmonic mean is the part that matters — it is dragged down by the
 * gentler of the two sides, so the curve eases through a point instead of whipping through
 * it.
 */
export function monotoneTangents(points: Pt[]): number[] {
  const n = points.length;
  if (n < 2) return new Array<number>(n).fill(0);

  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = points[i + 1].x - points[i].x;
    slope[i] = dx[i] === 0 ? 0 : (points[i + 1].y - points[i].y) / dx[i];
  }

  const m = new Array<number>(n);
  // The ends take their one neighbouring slope: anything steeper would overshoot outwards
  // with nothing on the far side to pull it back.
  m[0] = slope[0];
  m[n - 1] = slope[n - 2];

  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) {
      m[i] = 0; // a turning point, or a flat run: the curve arrives level
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      m[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
    }
  }
  return m;
}

/** The cubic segments of the curve, one per gap. */
export function curveSegments(points: Pt[]): Segment[] {
  if (points.length < 2) return [];
  const m = monotoneTangents(points);

  return points.slice(0, -1).map((p, i) => {
    const next = points[i + 1];
    const third = (next.x - p.x) / 3;
    return {
      c1: { x: p.x + third, y: p.y + m[i] * third },
      c2: { x: next.x - third, y: next.y - m[i + 1] * third },
      to: next,
    };
  });
}

/** A smooth open path through the points: one `M`, then a cubic per gap. */
export function smoothLine(points: Pt[]): string {
  if (!points.length) return '';
  let d = `M ${r2(points[0].x)} ${r2(points[0].y)}`;
  for (const s of curveSegments(points)) {
    d += ` C ${r2(s.c1.x)} ${r2(s.c1.y)}, ${r2(s.c2.x)} ${r2(s.c2.y)}, ${r2(s.to.x)} ${r2(s.to.y)}`;
  }
  return d;
}

/** The same curve, dropped to a baseline and closed, for the wash underneath it. */
export function smoothArea(points: Pt[], baseline: number): string {
  if (!points.length) return '';
  const first = points[0];
  const last = points[points.length - 1];
  return `${smoothLine(points)} L ${r2(last.x)} ${r2(baseline)} L ${r2(first.x)} ${r2(baseline)} Z`;
}

/** Gridline steps a person reads without translating: quarter hours, then hours. */
const STEPS = [15, 30, 60, 120, 180, 240, 360, 480, 720];

export type Scale = { max: number; step: number; ticks: number[] };

/**
 * A round top for the chart and the gridlines under it.
 *
 * Picks the smallest step that gets the peak inside four divisions, so the tallest day
 * nearly fills the box. Rounding to a fixed ceiling instead would leave a short week
 * stranded at the bottom of an empty chart.
 */
export function niceScale(peak: number, divisions = 4): Scale {
  const target = Math.max(1, peak);
  // Past the listed steps — a week nobody will have — fall back to whole hours that still
  // fit, rather than to the largest step and a chart of a dozen gridlines.
  const step =
    STEPS.find((s) => Math.ceil(target / s) <= divisions) ??
    Math.ceil(target / divisions / 60) * 60;
  const count = Math.max(1, Math.ceil(target / step));
  const max = step * count;
  return { max, step, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}

import { describe, expect, it } from 'vitest';
import {
  curveSegments,
  monotoneTangents,
  niceScale,
  smoothArea,
  smoothLine,
  type Pt,
} from './chart';

/** Walks the actual drawn curve, so the assertions are about the ink, not the maths. */
function sample(points: Pt[], per = 24): Pt[] {
  const out: Pt[] = [points[0]];
  curveSegments(points).forEach((s, i) => {
    const from = points[i];
    for (let k = 1; k <= per; k++) {
      const t = k / per;
      const u = 1 - t;
      out.push({
        x: u ** 3 * from.x + 3 * u * u * t * s.c1.x + 3 * u * t * t * s.c2.x + t ** 3 * s.to.x,
        y: u ** 3 * from.y + 3 * u * u * t * s.c1.y + 3 * u * t * t * s.c2.y + t ** 3 * s.to.y,
      });
    }
  });
  return out;
}

describe('the curve never overshoots the data', () => {
  const cases: Record<string, number[]> = {
    // A long day beside an empty one — the case that used to dip below zero.
    spike: [60, 225, 0, 150, 175, 150, 225],
    'climbs then stops': [0, 40, 90, 160, 160, 160, 160],
    'one tall day': [0, 0, 0, 240, 0, 0, 0],
    'all equal': [100, 100, 100, 100, 100, 100, 100],
    descending: [240, 200, 150, 90, 40, 10, 0],
  };

  for (const [name, values] of Object.entries(cases)) {
    it(name, () => {
      const pts = values.map((v, i) => ({ x: (i / 6) * 100, y: 100 - (v / 240) * 100 }));
      const drawn = sample(pts);
      const lo = Math.min(...pts.map((p) => p.y));
      const hi = Math.max(...pts.map((p) => p.y));

      for (const p of drawn) {
        expect(p.y).toBeGreaterThanOrEqual(lo - 0.001);
        expect(p.y).toBeLessThanOrEqual(hi + 0.001);
      }
    });
  }

  it('stays inside each individual segment, not just the chart as a whole', () => {
    const pts: Pt[] = [
      { x: 0, y: 100 },
      { x: 50, y: 20 },
      { x: 100, y: 90 },
    ];
    curveSegments(pts).forEach((s, i) => {
      const lo = Math.min(pts[i].y, s.to.y);
      const hi = Math.max(pts[i].y, s.to.y);
      for (const c of [s.c1, s.c2]) {
        expect(c.y).toBeGreaterThanOrEqual(lo - 0.001);
        expect(c.y).toBeLessThanOrEqual(hi + 0.001);
      }
    });
  });
});

describe('monotoneTangents', () => {
  it('levels off at a turning point, so a peak is a peak and not a corner', () => {
    const pts: Pt[] = [
      { x: 0, y: 100 },
      { x: 50, y: 0 },
      { x: 100, y: 100 },
    ];
    expect(monotoneTangents(pts)[1]).toBe(0);
  });

  it('is flat throughout a flat run', () => {
    const pts = [0, 1, 2, 3].map((i) => ({ x: i * 10, y: 50 }));
    expect(monotoneTangents(pts)).toEqual([0, 0, 0, 0]);
  });

  it('keeps its sign while the data keeps climbing', () => {
    const pts = [0, 20, 50, 90].map((v, i) => ({ x: i * 10, y: v }));
    for (const m of monotoneTangents(pts)) expect(m).toBeGreaterThan(0);
  });

  it('handles a single point without dividing by nothing', () => {
    expect(monotoneTangents([{ x: 0, y: 0 }])).toEqual([0]);
  });
});

describe('smoothLine', () => {
  it('is empty for no points', () => {
    expect(smoothLine([])).toBe('');
  });

  it('is a bare move for a single point', () => {
    expect(smoothLine([{ x: 7, y: 3 }])).toBe('M 7 3');
  });

  it('emits one cubic per gap and ends on the last point', () => {
    const d = smoothLine([
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 20, y: 0 },
    ]);
    expect(d.startsWith('M 0 0')).toBe(true);
    expect(d.match(/C /g)).toHaveLength(2);
    expect(d.endsWith('20 0')).toBe(true);
  });

  it('draws two points as a straight line', () => {
    const pts: Pt[] = [
      { x: 0, y: 0 },
      { x: 30, y: 30 },
    ];
    for (const p of sample(pts)) expect(p.y).toBeCloseTo(p.x, 6);
  });
});

describe('smoothArea', () => {
  it('is empty for no points', () => {
    expect(smoothArea([], 100)).toBe('');
  });

  it('drops to the baseline and closes', () => {
    const d = smoothArea(
      [
        { x: 10, y: 20 },
        { x: 30, y: 40 },
      ],
      100,
    );
    expect(d.endsWith('L 30 100 L 10 100 Z')).toBe(true);
  });
});

describe('niceScale', () => {
  it('rounds up to a step people read', () => {
    expect(niceScale(225)).toMatchObject({ max: 240, step: 60 });
    expect(niceScale(130)).toMatchObject({ max: 180, step: 60 });
    expect(niceScale(45)).toMatchObject({ max: 45, step: 15 });
  });

  it('never leaves the peak outside the box', () => {
    for (const peak of [1, 14, 45, 100, 225, 400, 900, 2000, 5000]) {
      expect(niceScale(peak).max).toBeGreaterThanOrEqual(peak);
    }
  });

  it('keeps the peak filling most of the box, so a short week is not stranded', () => {
    for (const peak of [20, 45, 100, 130, 225, 400, 900]) {
      expect(niceScale(peak).max).toBeLessThan(peak * 2);
    }
  });

  it('gives at most four divisions', () => {
    for (const peak of [1, 45, 225, 900, 5000]) {
      expect(niceScale(peak).ticks.length).toBeLessThanOrEqual(5);
    }
  });

  it('runs its ticks from zero to the top', () => {
    const s = niceScale(225);
    expect(s.ticks[0]).toBe(0);
    expect(s.ticks[s.ticks.length - 1]).toBe(s.max);
  });

  it('survives an empty week rather than dividing by zero', () => {
    const s = niceScale(0);
    expect(s.max).toBeGreaterThan(0);
    expect(s.ticks.length).toBeGreaterThan(1);
  });
});

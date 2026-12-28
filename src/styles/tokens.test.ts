import { describe, expect, it } from 'vitest';
import { AA_TEXT, contrast, parseHex, type RGB } from '../domain/contrast';
import { SCALE } from '../domain/scale';
// The stylesheet as text, through Vite's `?raw` — no Node types in the app's tsconfig.
import css from './index.css?raw';

/**
 * The palette, held to WCAG AA.
 *
 * Read straight from `index.css`, so there is no second copy of the values to drift. A
 * design audit once found secondary text at 4.4:1 and tertiary text at 2.5:1 across every
 * page; this is what stops a later "slightly lighter grey" from quietly doing it again.
 */

function block(selector: string): Record<string, RGB> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf('}', start));
  const out: Record<string, RGB> = {};
  for (const m of body.matchAll(/--c-([\w-]+):\s*(\d+)\s+(\d+)\s+(\d+);/g)) {
    out[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4])];
  }
  return out;
}

const themes = { light: block(':root'), night: block("[data-theme='night']") };
const TEXT = ['ink', 'ink-2', 'ink-3', 'ink-4', 'danger-text'];
const GROUNDS = ['canvas', 'surface', 'surface-sunken'];

describe('palette contrast', () => {
  for (const [name, t] of Object.entries(themes)) {
    it(`${name}: finds every token`, () => {
      for (const k of [...TEXT, ...GROUNDS, 'action', 'on-action']) expect(t[k]).toBeDefined();
    });

    for (const fg of TEXT) {
      for (const bg of GROUNDS) {
        it(`${name}: ${fg} on ${bg} clears 4.5:1`, () => {
          expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(AA_TEXT);
        });
      }
    }

    it(`${name}: text on an action clears 4.5:1`, () => {
      expect(contrast(t['on-action'], t.action)).toBeGreaterThanOrEqual(AA_TEXT);
    });
  }

  // A white pane over a photograph (Mark done) is white in both themes, so
  // its text must not follow ink — at night ink is bone-white, and it read white on white.
  it('text on a white pane stays dark in both themes', () => {
    expect(themes.night['on-white']).toBeUndefined();
    expect(contrast(themes.light['on-white'], [255, 255, 255])).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it('every ramp step has a text colour that reads on it', () => {
    for (const step of SCALE.slice(1)) {
      expect(contrast(parseHex(step.on), parseHex(step.color))).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });
});

/**
 * The tokens pass, but a component can still pick the wrong one: a field's error was written
 * in the fill red (`text-danger`), 3.3:1 on the night surface. Red words take `danger-text`.
 * The one exception is the error toast's icon, which sits on the action surface (dark by
 * day, bone at night), where the fill red reads better than the lighter one.
 */
const components = import.meta.glob<string>('../**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const FILL_RED_ALLOWED = ['../components/ui/Toast.tsx'];

describe('red words', () => {
  it('finds the components to check', () => {
    expect(Object.keys(components).length).toBeGreaterThan(50);
  });

  it('never use the fill red as text: they take danger-text', () => {
    const offenders = Object.entries(components)
      .filter(([file]) => !FILL_RED_ALLOWED.includes(file))
      .filter(([, src]) => /\btext-danger(?![-\w])/.test(src))
      .map(([file]) => file);
    expect(offenders).toEqual([]);
  });

  it('danger-text clears 4.5:1 where the fill red did not', () => {
    const fill: RGB = [192, 57, 47];
    expect(contrast(fill, themes.night.surface)).toBeLessThan(AA_TEXT);
    expect(contrast(themes.night['danger-text'], themes.night.surface)).toBeGreaterThanOrEqual(
      AA_TEXT,
    );
  });
});

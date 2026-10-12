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

/**
 * WCAG contrast, as pure arithmetic — so the palette can be held to it by a test rather
 * than by someone remembering to check.
 */

export type RGB = [number, number, number];

/** `#1a1815` → `[26, 24, 21]`. */
export function parseHex(hex: string): RGB {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as RGB;
}

/** Relative luminance, WCAG 2.x. */
export function luminance([r, g, b]: RGB): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Contrast ratio between two colours, 1 to 21. */
export function contrast(a: RGB, b: RGB): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** A colour at `alpha` laid over `bg` — what a translucent text colour actually shows. */
export function over(fg: RGB, alpha: number, bg: RGB): RGB {
  return fg.map((c, i) => c * alpha + bg[i] * (1 - alpha)) as RGB;
}

/** WCAG AA: 4.5:1 for body text, 3:1 for large text (24px, or 18.66px bold). */
export const AA_TEXT = 4.5;
export const AA_LARGE = 3;

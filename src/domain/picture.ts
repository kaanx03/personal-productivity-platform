/**
 * The arithmetic of a picture someone adds (a Study background of their own): the size it
 * is kept at, and the part of it a box of another shape shows. Pure, so the drawing code in
 * `lib/ownBackgrounds.ts` only draws.
 */

export type Size = { w: number; h: number };
export type Rect = { x: number; y: number; w: number; h: number };

/**
 * The size a picture is kept at: no wider and no taller than `max` on its longer side, its
 * shape kept, and never made larger than it is. A phone's 4000px photo becomes 1920; a
 * 1200px one stays as it is.
 */
export function fitWithin(w: number, h: number, max: number): Size {
  if (!(w > 0) || !(h > 0)) return { w: 0, h: 0 };
  const scale = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/**
 * The middle of a w × h picture in the shape `aspect` (width over height): what
 * `object-cover` shows of it in such a box, and what a thumbnail is cut from.
 */
export function coverCrop(w: number, h: number, aspect: number): Rect {
  if (!(w > 0) || !(h > 0) || !(aspect > 0)) return { x: 0, y: 0, w: 0, h: 0 };
  if (w / h > aspect) {
    const cw = Math.round(h * aspect);
    return { x: Math.round((w - cw) / 2), y: 0, w: cw, h };
  }
  const ch = Math.round(w / aspect);
  return { x: 0, y: Math.round((h - ch) / 2), w, h: ch };
}

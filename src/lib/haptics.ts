import { Capacitor } from '@capacitor/core';
import { vibrateNative } from './android';

/**
 *
 * The lengths are longer than a modern phone needs: an older phone's motor (a spinning
 * weight, not a linear one) takes a few tens of milliseconds to be felt at all, and the 8 ms
 * the counter first used did nothing on the owner's Xiaomi (October 2026). In a browser this
 * is `navigator.vibrate`, which Chrome on Android silences while the phone is set to
 * silent; in the Android app it is the app's own plugin (`vibrateNative`), played as an
 * alarm's vibration so that silent mode, battery saver and the phone's touch vibration being
 * off do not swallow it.
 */

/** One count. */
export const TAP_MS = 35;
/** A target met: three pulses, the last the longest (on, off, on, …). */
export const MET_PATTERN = [80, 90, 140];

const native = Capacitor.isNativePlatform();

export const canVibrate = (): boolean =>
  native || (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function');

export function vibrate(pattern: number | number[]): void {
  if (native) {
    vibrateNative(Array.isArray(pattern) ? pattern : [pattern]);
    return;
  }
  if (!canVibrate()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // A browser that refuses (no tap yet on the page, a frame not allowed) simply stays still.
  }
}

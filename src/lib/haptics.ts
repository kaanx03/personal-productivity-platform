import { Capacitor } from '@capacitor/core';
import { vibrateNative } from './android';

/**
 * A vibration, where the device can give one (as a meditation begins and ends).
 *
 * The lengths are longer than a modern phone needs: an older phone's motor (a spinning
 * weight, not a linear one) takes a few tens of milliseconds to be felt at all, and 8 ms did
 * nothing on the owner's Xiaomi (October 2026). In a browser this is `navigator.vibrate`,
 * which Chrome on Android silences while the phone is set to silent; in the Android app it
 * is the app's own plugin (`vibrateNative`), played as an alarm's vibration so that silent
 * mode, battery saver and the phone's touch vibration being off do not swallow it.
 */

/** Begun, or switched on. */
export const SHORT_MS = 35;
/** The time is up: three pulses, the last the longest (on, off, on, …). */
export const END_PATTERN = [80, 90, 140];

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

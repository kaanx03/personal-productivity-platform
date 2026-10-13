import { Capacitor } from '@capacitor/core';
import { Haptics } from '@capacitor/haptics';

/**
 *
 * The lengths are longer than a modern phone needs: an older phone's motor (a spinning
 * weight, not a linear one) takes a few tens of milliseconds to be felt at all, and the 8 ms
 * the counter first used did nothing on the owner's Xiaomi (October 2026). In a browser this
 * is `navigator.vibrate`, which Chrome on Android silences while the phone is set to
 * silent; in the Android app it is the phone's own vibrator (Capacitor's Haptics), which is
 * not held to that.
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
    // The plugin vibrates once for a length; a pattern is its pulses, each at its time.
    const steps = Array.isArray(pattern) ? pattern : [pattern];
    let at = 0;
    steps.forEach((ms, i) => {
      if (i % 2 === 0) {
        const pulse = () => void Haptics.vibrate({ duration: ms }).catch(() => undefined);
        if (at === 0) pulse();
        else setTimeout(pulse, at);
      }
      at += ms;
    });
    return;
  }
  if (!canVibrate()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // A browser that refuses (no tap yet on the page, a frame not allowed) simply stays still.
  }
}

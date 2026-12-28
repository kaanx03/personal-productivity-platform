import { App as AndroidApp } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';

/**
 * The Android app's own calls. Every Capacitor call is here, as every Tauri call is in
 * `platform.ts`.
 */

/**
 * The Android app's back button (and back gesture). Left to itself it closed the app from
 * any screen, an open sheet included. It now does what Escape does: the sheet or the
 * meditation on top closes (one that must be finished, the day's journal, stays), and with
 * nothing open the app goes to the background, as Android apps do, rather than quitting.
 */
export function listenForBack(): void {
  if (!Capacitor.isNativePlatform()) return;
  void AndroidApp.addListener('backButton', () => {
    const open = document.querySelectorAll<HTMLElement>('[role="dialog"]');
    const top = open[open.length - 1];
    if (top) {
      top.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return;
    }
    void AndroidApp.minimizeApp();
  });
}

/**
 * The app's own vibration plugin (`android/…/VibrationPlugin.java`). It plays the pattern as
 * an alarm's vibration, which Android lets through silent mode, battery saver and the
 * phone's touch vibration being off; Capacitor's Haptics was held to all three, and
 * its vibration was never felt on the owner's Xiaomi (October 2026).
 */
const Vibration = registerPlugin<{ play(options: { pattern: number[] }): Promise<void> }>(
  'Vibration',
);

/** Pulses and pauses, in milliseconds: on, off, on, … */
export function vibrateNative(pattern: number[]): void {
  void Vibration.play({ pattern }).catch(() => undefined);
}

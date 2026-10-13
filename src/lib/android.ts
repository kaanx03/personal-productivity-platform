import { App as AndroidApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/**
 * The Android app's back button (and back gesture). Left to itself it closed the app from
 * counter on top closes (one that must be finished, the day's journal, stays), and with
 * nothing open the app goes to the background, as Android apps do, rather than quitting.
 * Every Capacitor call is here, as every Tauri call is in `platform.ts`.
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

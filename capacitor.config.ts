import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The Android app (October 2026, the owner's request: the web app would not go on his
 * phone's home screen from Chrome). It is the web app's own build (`pnpm build`, with the
 * account's settings), carried in the APK and shown in Android's WebView from
 * `https://localhost`, which the sign-in functions accept (`ALLOWED_ORIGINS`). The record is
 * the account's, as on the phone's browser and the desktop.
 */
const config: CapacitorConfig = {
  appId: 'com.aura.mobile',
  appName: 'Aura',
  webDir: 'dist',
  backgroundColor: '#fbfaf7',
  android: {
    // Nothing over plain http, and no inspecting the WebView from a computer in a release
    // build: the session lives in it.
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
};

export default config;

import { defineConfig } from 'vitest/config';
import { loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Avoids a dependency on @types/node just to read env vars at config time.
declare const process: { env: Record<string, string | undefined> };
const host = process.env.TAURI_DEV_HOST;

/**
 * The Android app's Content-Security-Policy, as a `<meta>` in the built page.
 *
 * The desktop app has one from Tauri (`tauri.conf.json`); the APK, which carries this same
 * build, had none. Only a production build that Tauri is not making gets it: Tauri sets
 * `TAURI_ENV_PLATFORM` for its build command, and that page already has Tauri's. Should it
 * ever be there too, the IPC hosts are allowed, so the desktop app still works.
 *
 * What it holds is where data may go: the account, Open Food Facts, and nothing else, so a
 * script that got in could not send the record anywhere. Inline scripts are allowed: on an
 * older Android WebView, Capacitor puts its bridge into the page as one. Inline styles are
 * Motion's.
 */
function androidCsp(supabaseUrl: string): Plugin {
  // `trim` takes a byte-order mark too (one once came in from a Windows pipe).
  const clean = supabaseUrl.trim();
  const account = clean ? new URL(clean).origin : '';
  const live = account.replace(/^http/, 'ws');
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    [
      "connect-src 'self'",
      'https://world.openfoodfacts.org',
      account,
      live,
      'ipc: http://ipc.localhost',
    ]
      .filter(Boolean)
      .join(' '),
    "object-src 'none'",
    "base-uri 'self'",
    "frame-src 'none'",
    "form-action 'none'",
  ].join('; ');
  return {
    name: 'aura-android-csp',
    apply: 'build',
    transformIndexHtml(html) {
      if (process.env.TAURI_ENV_PLATFORM) return html;
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
      );
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), androidCsp(loadEnv(mode, '.', 'VITE_').VITE_SUPABASE_URL ?? '')],

  // Vite options tailored for Tauri development, applied in `tauri dev` / `tauri build`.
  // 1. don't let Vite obscure Rust errors
  clearScreen: false,
  // 2. Tauri expects a fixed port and must fail if it is taken
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: 'ws', host, port: 1421 } : undefined,
    // 3. don't watch the Rust side
    watch: { ignored: ['**/src-tauri/**'] },
  },

  test: {
    // Domain logic is pure — no DOM needed.
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Stylesheets are blanked in tests by default; the palette test reads this one's
    // variables as text (`index.css?raw`), so it is let through.
    css: { include: [/styles\/index\.css/] },
    coverage: {
      provider: 'v8',
      include: ['src/domain/**/*.ts'],
      exclude: ['src/domain/**/*.test.ts'],
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 },
    },
  },
}));

import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Avoids a dependency on @types/node just to read one env var at config time.
declare const process: { env: Record<string, string | undefined> };
const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react()],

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
});

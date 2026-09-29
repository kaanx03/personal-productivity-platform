# Aura

[CLAUDE.md](CLAUDE.md) is the working reference: the rules, the design system, the data
model and why things are the way they are.

## Prerequisites

- Node 20+ and pnpm
- Rust (stable, `x86_64-pc-windows-msvc`) — install via [rustup](https://rustup.rs)
- Windows: Visual Studio Build Tools with the "Desktop development with C++" workload, and
  the WebView2 runtime (bundled with Edge on Windows 10/11)

## Commands

```sh
pnpm install

pnpm app            # the desktop app, on a development record of its own
pnpm dev            # Vite only, in a browser — faster for UI work

pnpm lint           # ESLint
pnpm typecheck      # tsc, both projects
pnpm test           # Vitest
pnpm test:coverage  # Vitest with coverage thresholds
pnpm format         # Prettier --write
pnpm build          # typecheck + production bundle
pnpm package        # the Windows installer (src-tauri/target/release/bundle/nsis)

pnpm images         # re-encode images/ into src/assets/backgrounds/ (Windows only)
pnpm icon           # redraw the app mark into src-tauri/icons (Windows only)
```

`pnpm tauri dev` runs on the real record in `%APPDATA%\com.aura.desktop` — use `pnpm app`
while developing.

## Layout

```
src/app/            shell: App (current page, sheets, theme), Header (tabs), tray
src/components/ui/  shared controls
src/features/       one folder per page or panel
src/domain/         pure logic + Vitest tests, no React and no database
src/db/             the record as tables: load, diff, write
src/store/          the Zustand store, sample data, start over
src/i18n/           every piece of interface text (en.ts) and the shared formatting
src/lib/            platform (the only place Tauri is called), device preferences, motion
src/styles/         the design system's CSS and the GT Standard faces
src/assets/         fonts and the photographs, as shipped
src-tauri/          Rust: window, tray, data commands, SQL migrations
images/             the original photographs, for `pnpm images` (not shipped)
scripts/            the image and icon scripts
```

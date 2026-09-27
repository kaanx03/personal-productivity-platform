# Aura

Habit tracking and quitting, as a desktop app. Tauri v2 + React + TypeScript.

- **Design and behavior reference:** [aura-design.html](aura-design.html) — open it in a
  browser. It is the source of truth for colors, spacing, typography, animations, and all
  calculations.
- **Roadmap and rules:** [ROADMAP.md](ROADMAP.md)
- **Working agreement for AI assistance:** [CLAUDE.md](CLAUDE.md)

## Prerequisites

- Node 20+ and pnpm
- Rust (stable, `x86_64-pc-windows-msvc`) — install via [rustup](https://rustup.rs)
- Windows: Visual Studio Build Tools with the "Desktop development with C++" workload, and
  the WebView2 runtime (bundled with Edge on Windows 10/11)

## Commands

```sh
pnpm install

pnpm tauri dev      # the desktop app
pnpm dev            # Vite only, in a browser — faster for UI work

pnpm images         # re-encode images/ into src/assets/backgrounds/ (Windows only)
pnpm lint           # ESLint
pnpm format         # Prettier --write
pnpm typecheck      # tsc, both projects
pnpm test           # Vitest
pnpm test:coverage  # Vitest with coverage thresholds
pnpm build          # typecheck + production bundle
pnpm tauri build    # installers
```

## Layout

```
src/app/            shell: Header, Sidebar, MobileNav, view router
src/components/ui/  shared primitives
src/features/       one folder per screen
src/domain/         pure logic + Vitest tests, no React and no DB
src/db/             SQLite migrations, client, repositories
src/store/          Zustand stores
src/lib/platform.ts the only place Tauri APIs are called from
src-tauri/          Rust side
```

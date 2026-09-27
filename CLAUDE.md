# CLAUDE.md — Aura

Habit tracking + quitting-addictions (abstinence) desktop app.
Full roadmap: [ROADMAP.md](ROADMAP.md). Design source of truth: [aura-design.html](aura-design.html).

## Source of truth

`aura-design.html` is a single-file working web prototype. **Colors, spacing, typography,
animations, and calculation logic (streak, consistency, seals, savings) are taken from it
verbatim.** Open it in a browser before changing anything visual. Do not invent new visual
styles.

## Stack

| Layer           | Choice                                                                   |
| --------------- | ------------------------------------------------------------------------ |
| Desktop shell   | Tauri v2 (Rust)                                                          |
| UI              | React 18 + TypeScript (strict)                                           |
| Build           | Vite                                                                     |
| Styling         | Tailwind CSS v3.4 — design tokens ported 1:1 into `tailwind.config.ts`   |
| State           | Zustand                                                                  |
| Database        | SQLite via `@tauri-apps/plugin-sql` + SQL migration files                |
| Dates           | date-fns (`en-US` locale)                                                |
| Font            | Open Sans via `@fontsource/open-sans` (local, no CDN)                    |
| Icons           | Material Symbols Outlined via the `material-symbols` npm package (local) |
| Charts          | No library. Hand-written SVG (bar chart, ring), as in the design         |
| Tests           | Vitest (domain logic)                                                    |
| Quality         | ESLint + Prettier                                                        |
| Package manager | pnpm                                                                     |

Tauri plugins: `sql`, `notification`, `global-shortcut`, `autostart`, `dialog`, `fs`,
`window-state` (tray is in Tauri v2 core).

Target platforms: Windows first, then macOS. Linux secondary.

## Folder layout

```
src/
├─ app/                 # App.tsx, layout (Header, Sidebar), view router
├─ components/ui/       # Button, Chip, Card, Modal, ProgressBar, Ring, Toast, EmptyState
├─ features/
│  ├─ today/            # Hero, HabitCard, QuitMiniCard, WeekMatrix, JournalEditor
│  ├─ habits/           # HabitList, HabitRow (30-day strip), HabitForm
│  ├─ quits/            # QuitPanel, UrgeBars, SealRow, HealthTimeline, QuitPresetPicker,
│  │                    # QuitForm, CravingModal
│  ├─ calendar/         # MonthGrid, DayDetail
│  ├─ journal/          # JournalPage
│  └─ settings/         # Currency, Backup, Reset
├─ domain/              # PURE functions + tests (no UI, no DB)
│  ├─ dates.ts          # dkey, addDays, week helpers
│  ├─ habits.ts         # isScheduled, isDone, streak, bestStreak, rate30, dayRatio, consistency
│  ├─ quits.ts          # quitMetrics, seals, avoided, resisted7d, whenToTimestamp, quitCost
│  └─ *.test.ts
├─ db/
│  ├─ migrations/       # 001_init.sql, ...
│  ├─ client.ts         # plugin-sql connection
│  └─ repositories/     # habitsRepo, logsRepo, quitsRepo, cravingsRepo, journalRepo,
│                       # settingsRepo
├─ store/               # Zustand stores (call repositories)
├─ lib/platform.ts      # file save/open, notifications, tray bridge (all Tauri APIs here)
└─ styles/index.css
src-tauri/              # Rust side: tray, plugin registration, capabilities
tailwind.config.ts
```

## Rules

1. **Stay faithful to the design reference.** Color tokens, font sizes, border/radius, card
   structure, and animations must match `aura-design.html`. No new visual styles.
2. **UI language is English**, short and plain. (This overrides the Turkish UI in the
   prototype — see _Terminology_ below.) No decorative Latin labels, no needless subtitles,
   no quotes.
3. **Code, variables, and commit messages are English.**
4. **Domain logic is pure functions** in `src/domain`, independent of React and the DB,
   tested with Vitest. Port the calculations 1:1 from the design file (`hStreak`, `hBest`,
   `consistency`, `qm`, `seal`, `whenToTs`, `quitCost`, `avoided`, `resisted7`, `hRate`,
   `ratio`).
5. **Tauri APIs only in `src/lib/platform.ts` and `src/db`.** Components never import Tauri
   directly.
6. **Ask before adding a dependency** that is not in the stack table.
7. At the end of every phase `pnpm lint`, `pnpm test`, and `pnpm tauri dev` must all work.
   Then **stop, summarize, and wait for approval**.
8. `prefers-reduced-motion` must be honored. Keyboard focus must be visible
   (`:focus-visible` → 2px `#b58734` outline, 2px offset).
9. Health copy (the smoking recovery timeline) stays exactly as in the design. No new
   medical claims.

## Terminology (English UI)

The prototype is Turkish; the app ships in English. Use these terms consistently — they are
fixed, do not paraphrase them per screen.

| Prototype (tr)            | App (en)                            |
| ------------------------- | ----------------------------------- |
| Bugün                     | Today                               |
| Alışkanlıklar             | Habits                              |
| Perhiz                    | Quits                               |
| Takvim                    | Calendar                            |
| Günlük                    | Journal                             |
| Ayarlar                   | Settings                            |
| Günü Mühürle              | Seal the Day                        |
| Yeni Alışkanlık           | New Habit                           |
| Yeni Perhiz               | New Quit                            |
| Dürtü geldi               | Urge Hit                            |
| Direndim                  | I Resisted                          |
| Kaydım                    | I Slipped                           |
| Seri / en iyi             | Streak / best                       |
| Mühür                     | Seal                                |
| Kayma                     | Slip                                |
| Tetikleyici               | Trigger                             |
| Tasarruf / Kazanç         | Saved                               |
| Kaçınılan                 | Avoided                             |
| Geri kazanılan            | Reclaimed                           |
| Tamam / Bekliyor          | Done / Pending                      |
| Tamamla / Geri al / Bitir | Complete / Undo / Finish            |
| Yap / yapma — Miktar      | Yes / no — Amount                   |
| Renk adları               | Azure, Terracotta, Gold, Ink        |
| Mood 1–5                  | Heavy, Hazy, Steady, Clear, Radiant |

Locale-dependent helpers: use `date-fns` with `enUS`, and `Intl`/`toLocaleString('en-US')`
for numbers. Day-of-week indexing stays JS `getDay()`: `0 = Sunday … 6 = Saturday`; the week
is displayed Monday-first (`WEEK = [1,2,3,4,5,6,0]`).

## Design tokens

Ported verbatim into `tailwind.config.ts` from the `tailwind.config` block in
`aura-design.html`:

- **Colors** — `azure-sky #2579de`, `azure-deep #134882`, `azure-pale #eef5fc`,
  `primary #004a93`, `primary-container #1b62b7`, `secondary #ae3022`,
  `terracotta-dark #93291d`, `terracotta-soft #fdf1ee`, `gold-leaf #b58734`,
  `tertiary #644500`, `surface-bright #fff9ef`, `stone-surface #faf7f2`, `stone-bg #f4ede2`,
  `stone-border #ded5c5`, `stone-muted #8c8577`, `charcoal-ink #1e1f22`, `error #ba1a1a`, …
- **borderRadius** — `DEFAULT 0.125rem`, `lg 0.25rem`, `xl 0.5rem` (deliberately sharp).
- **fontSize** — `display-hero`, `display-hero-mobile`, `data-metric`, `headline-lg/md/sm`,
  `body-lg/md/sm`, `label-md/sm` (each carries its own lineHeight, letterSpacing, weight).
- Page background `stone-bg #f4ede2`, body text `on-surface #1e1b15`.
- Named CSS utilities in `src/styles/index.css`: `.material-symbols-outlined`, `.fill-icon`,
  `.circ`, `.tnum`, `.celestial-grid`, `.celestial-rings`, `.orbit`, `.view-in`, `.bar`,
  `.lift`, `.pop`, `.ring-arc`, `.seal-on`, `.m-back`, `.m-panel`, `.tick-in`, `.breath-*`,
  `.no-scrollbar`.

## Data model (SQLite)

```sql
habits(id TEXT PK, name TEXT, icon TEXT, color TEXT CHECK(color IN ('azure','terracotta','gold','ink')),
       type TEXT CHECK(type IN ('check','count')), target REAL, unit TEXT, step REAL,
       days TEXT,            -- JSON array, JS getDay(): 0=Sunday … 6=Saturday
       created TEXT,         -- 'YYYY-MM-DD'
       sort INTEGER, archived INTEGER DEFAULT 0)

habit_logs(habit_id TEXT, date TEXT, value REAL, PRIMARY KEY(habit_id, date))

quits(id TEXT PK, name TEXT, icon TEXT, start_ts INTEGER,   -- last use (ms)
      cost_per_day REAL, units_per_day REAL, unit TEXT, reason TEXT,
      health TEXT,            -- 'smoke' | ''
      pack_price REAL NULL, pack_size INTEGER NULL,
      best_ms INTEGER DEFAULT 0, sort INTEGER)

cravings(id INTEGER PK, quit_id TEXT, ts INTEGER, intensity INTEGER, trigger TEXT, resisted INTEGER)
relapses(id INTEGER PK, quit_id TEXT, ts INTEGER, streak_ms INTEGER, note TEXT)
journal_entries(date TEXT PK, mood INTEGER, text TEXT)
settings(key TEXT PK, value TEXT)   -- currency ('zł'), last_backup, sample_loaded …
```

The backup file format must stay **identical** to the JSON state in `aura-design.html`
(`{ v, cur, habits, logs, quits, journal, lastBackup }`), so a backup taken from the web
prototype can be loaded into the desktop app.

## Commands

```
pnpm dev          # Vite only (browser, fast UI iteration)
pnpm tauri dev    # full desktop app
pnpm build        # tsc + vite build
pnpm lint         # ESLint
pnpm format       # Prettier --write
pnpm test         # Vitest (run once)
pnpm test:watch   # Vitest watch
```

## Phases

Phase 0 setup · Phase 1 domain layer · Phase 2 UI (in-memory) · Phase 3 SQLite ·
Phase 4 backup · Phase 5 desktop features (tray, notifications, global shortcut, autostart,
window-state) · Phase 6 polish · Phase 7 packaging. Details and acceptance criteria in
[ROADMAP.md](ROADMAP.md).

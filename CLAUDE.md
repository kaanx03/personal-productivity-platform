# CLAUDE.md — Aura

A habit tracker. Desktop, local-only, one screen.

## Scope

| Surface                    | Does                                                                     |
| -------------------------- | ------------------------------------------------------------------------ |
| _New / edit habit_ (panel) | Slides in from the top right.                                            |

**Removed from the product — do not reintroduce:** quitting (quits, cravings, relapses,
seals, currency), the 1–5 day rating and its notes, the journal, the Progress/calendar
screen, the sidebar, the separate Habits management screen, and top-level navigation.
Anything in `ROADMAP.md` or `aura-design.html` that describes them is obsolete history.

## The three ideas this product runs on

1. **A habit is a photograph you either earned or did not.** Every habit picks a category
   picture. While the goal is open the image is dimmed and desaturated with the numbers
   over it; finishing restores it in full and presses a stamp across the card. That single
   transition is the payoff, so nothing else on the screen is allowed to compete with it.
2. **Colour means one thing: progress.** The interface is achromatic — warm paper, warm
   ink, and a near-black for actions. The only palette is a five-step ramp (red → deep
   green) keyed to how close a habit is to its goal. Because the UI adds no hue of its
   own, a glance at a screen is a glance at progress.
3. **No browser defaults.** Native number spinners are off globally; values change through
   `Stepper`, which holds to repeat and accepts typing. Focus is a halo, never an outline.

## Stack

| Layer           | Choice                                                                   |
| --------------- | ------------------------------------------------------------------------ |
| Desktop shell   | Tauri v2 (Rust)                                                          |
| UI              | React 18 + TypeScript (strict)                                           |
| Build           | Vite                                                                     |
| Styling         | Tailwind CSS v3.4 — the design system lives in `tailwind.config.ts`      |
| State           | Zustand                                                                  |
| Animation       | Motion (`motion/react`) — springs and layout animation                   |
| Database        | SQLite via `@tauri-apps/plugin-sql` + SQL migration files (phase 3)      |
| Dates           | date-fns (`en-US` locale)                                                |
| Font            | GT Standard (local, `fonts/GT-Standard`), Open Sans as fallback          |
| Icons           | Material Symbols Outlined via the `material-symbols` npm package (local) |
| Charts          | No library. Hand-written SVG; the geometry lives in `domain/chart.ts`.   |
| Tests           | Vitest (domain logic)                                                    |
| Quality         | ESLint + Prettier                                                        |
| Package manager | pnpm                                                                     |

Target platforms: Windows first, then macOS. Linux secondary.

## Folder layout

```
src/
├─ app/                 # App.tsx, Header
├─ components/ui/       # Button, Field, Stepper, Panel, AnimatedNumber, Toast, Icon
├─ features/
│  ├─ habits/           # DayHeader, HabitsView (the wall), HabitCard, HabitPanel (sheet)
│  ├─ focus/            # FocusSection = FocusTimer + FocusWeek; useFocusTimer
│  ├─ nutrition/        # NutritionSection = NutritionCard + WeightCard
│  └─ settings/         # SettingsPanel
├─ domain/              # PURE functions + tests (no UI, no DB)
│  ├─ dates.ts          # dkey, pkey, addDays, WEEK, timeOfDay
│  ├─ habits.ts         # isScheduled, isDone, streak, bestStreak, rate, dayRatio, consistency
│  ├─ scale.ts          # the five-step progress ramp
│  ├─ units.ts          # unit presets + targetIncrement
│  ├─ duration.ts       # the `time` unit: minutes in, `1h 30m` out
│  ├─ pomodoro.ts       # phases, clock, nextPhase, settings clamping
│  ├─ focus.ts          # the focus week: weekStart, focusWeek, totals
│  ├─ nutrition.ts      # meal totals, calories left, weight series and bounds
│  ├─ chart.ts          # smooth path + gridline scale, for the hand-drawn area chart
│  ├─ format.ts         # num, pct, plural, decimalsForStep
│  └─ *.test.ts
├─ db/                  # (phase 3) migrations, client, repositories
├─ store/               # Zustand store + seed data
├─ lib/                 # motion.ts (springs), motionPref, timerPref, dailyPref, toast
└─ styles/              # index.css (system), fonts.css (GT Standard faces)
```

## Rules

1. **Scope is one screen.** Habits first, then focus. Everything else is a panel. A second
   destination needs a conversation first.
2. **UI language is English**, short and plain. No decorative labels, no needless
   subtitles, no quotes.
3. **Code, variables, and commit messages are English.**
4. **Domain logic is pure functions** in `src/domain`, independent of React and the DB,
   tested with Vitest. The habit calculations are ported 1:1 from `aura-design.html`
   (`hStreak`, `hBest`, `consistency`, `hRate`, `ratio`) — their quirks are load-bearing,
   so read the comments before "simplifying" any of them.
5. **Tauri APIs only in `src/lib/platform.ts` and `src/db`.** Components never import
   Tauri directly.
6. **Ask before adding a dependency** that is not in the stack table.
7. At the end of every phase `pnpm lint`, `pnpm test`, and `pnpm tauri dev` must all work.
   Then **stop, summarize, and wait for approval**.
8. **Motion is a user setting, not the OS's alone.** Windows ships animation effects off
   on many machines, which silently froze this app. `lib/motionPref.ts` offers
   On / Match system / Off and defaults to **On**; CSS keys off `data-motion` on `<html>`,
   never off the media query directly. Keyboard focus must be visible — via
   `:focus-visible` and `shadow-focus` only. Never style `:focus`, and never leave an
   outline behind after a mouse click.
9. **Progress is never communicated by colour alone.** Every band on the ramp has a name
   (`scaleLabel`) and every card states its figure in words as well.
10. **No native form chrome.** No number spinners, no default focus rings, no unstyled
    selects. If a control needs to exist, it gets designed. Text fields are deliberately
    excluded from the focus halo — see the comment in `index.css`.
11. **Never animate `backgroundColor` with Motion on an element whose class also sets it.**
    Motion writes an inline style that outlives the gesture and silently overrides the
    class. Hover colour is a CSS `hover:` class; Motion handles transform and opacity.
13. **Animate only transform and opacity on a big surface — and not `scale` on one that
    clips.** The panel is rounded, `overflow-hidden`, and carries an 80px-blur shadow;
    scaling it made the compositor re-rasterize the clip and the shadow every step. Cold
    first open measured **347 ms on the worst frame with 6 dropped**, while React committed
    in 0.5 ms and the long-task observer saw nothing — none of it was JavaScript, which is
    why profiling the JS would never have found it. Translating instead: **13.5 ms worst
    frame, none dropped.** If a surface must animate, give it `will-change` and move it,
    do not resize it.
14. **Draw photographs at the size they are drawn.** A browser decodes a JPEG at its full
    size and downscales afterwards, so a 1000px photo in a 40px slot still costs 2.4 MB of
    bitmap. The picture picker shows all fourteen at once — that was 33 MB on one frame.
    `pnpm images` emits a 128px `thumbs/` set for it; use `categoryThumb`, not
    `categoryImage`, anywhere the photo is small.
15. **A hand-drawn chart is expensive to raster.** Both charts are
    `preserveAspectRatio="none"` SVGs with a gradient fill — a non-uniform scale plus a
    gradient. With a scrim fading over the page, re-rasterising the two of them was most
    of the cost of opening a sheet: **423 ms worst frame**, against 17 ms with both
    sections off the page. Each SVG now carries `will-change: transform` so it is rastered
    once and then composited, which brought it to 153 ms. Not solved — the honest next
    step is to size the viewBox to the container and drop `preserveAspectRatio="none"`,
    which removes the non-uniform scale at the root.
16. **`html` holds `scrollbar-gutter: stable`.** A panel locks `body` overflow, which took
    the scrollbar away and let the page widen by 11px — everything slid left on open and
    snapped back on close. Reserving the gutter always means locking scroll changes
    nothing. Do not remove it, and do not "fix" a shift with padding instead.

## Design system

`tailwind.config.ts` is the single source. Do not hard-code a colour, size, radius, or
duration that is not in it.

### Typography — GT Standard

An optical-size superfamily, declared in `src/styles/fonts.css`. The optical size carries
the hierarchy, not weight alone.

| Face             | Tailwind       | Used for                               |
| ---------------- | -------------- | -------------------------------------- |
| GT Standard L    | `font-display` | the one display headline per screen    |
| GT Standard M    | `font-sans`    | titles, body, navigation — the default |
| GT Standard S    | `font-ui`      | labels, metadata, buttons              |
| GT Standard Mono | `font-mono`    | available; nothing currently needs it  |

Only `label` and `label-strong` are ever uppercase. Numbers take `.figure` — proportional
with tabular figures locked on, so columns align without the monospace comma gap.

Every GT face carries `unicode-range: U+0000-00FF, U+2010-2027, U+2030-205E`. The trial
cuts draw `ł` as a plain `l`, and a _wrong_ glyph never triggers fallback the way a missing
one does; the range pushes Latin Extended and currency symbols to Open Sans.

### Colour

- **Paper and ink are warm.** They were cold — a blue-white `#fbfbfc` against a blue-black
  `#16171b` — and with the habit photographs held back the screen read as unlit and
  clinical. The hues are a few degrees toward yellow, barely there but consistent, which
  is what the eye reads as warmth. Nothing here is a colour; keep it that way.
- `canvas` is warm off-white, `surface` is white, `surface-sunken` is the well for inputs.
- `action` is near-black and is the only thing that says "press this". **Never add an
  accent hue.**
- `danger` is the single red, for destructive actions only.
- **`scale.0`–`scale.5`** is the ramp, defined in `domain/scale.ts`. `bandOf(ratio)` maps
  progress to a band: 0 is untouched, 5 is only ever a finished goal. It colours the habit
  bars and the day header — and nothing else. Everything the focus timer and the nutrition
  cards draw — the ring, the cycle dots, both curves and their washes, the calories bar —
  is ink on purpose: those are totals and effort, not progress toward a goal, and lending
  them the ramp would make the ramp's one sentence untrue. Spreading the ramp's green over
  them was tried and reverted; warmth in the neutrals is the lever here, not hue.

### Motion

Driven by **Motion** (`motion/react`), not by CSS transitions. `lib/motion.ts` holds four
springs and nothing improvises outside them:

| Spring   | For                                                      |
| -------- | -------------------------------------------------------- |
| `snappy` | presses, hovers, small marks — must feel like a response |
| `smooth` | the default: cards moving, lists reflowing, bars filling |
| `glide`  | large surfaces that travel — the panel                   |
| `bouncy` | confirmations only — the stamp                           |

Springs, not durations: an interrupted spring settles from wherever it is, which is most
of why an interface feels soft rather than mechanical.

**Layout animation is the point.** The card grid uses `layout` plus
`<AnimatePresence mode="popLayout">`, so adding a habit pushes its neighbours aside and
deleting one lets the gap close. Without that, every list change teleports — which is
exactly what made this app feel like Windows 2000 before.

**Charts redraw, they do not re-cut.** A finished pomodoro or a new weigh-in moves a curve,
and swapping the shape between two frames reads as a glitch. Both charts animate their `d`
through `motion.path`. Motion does this by interpolating every number inside the string,
which only holds while the path keeps the **same commands in the same order** — so each
path is keyed on its point count, and a change that adds or removes a point re-mounts
instead of tweening nonsense. Figures that jump by a whole session go through
`AnimatedNumber`, which skips the count for small changes and only animates a real jump.

### Components

`Button` / `IconButton` (five variants, loading and disabled), `Panel` (the top-right
sheet: focus trap, Escape, animated exit via `AnimatePresence`), `Stepper` (hold to
repeat, click to type — **never a native number spinner**), `Field` / `TextInput` /
`Segmented`, `AnimatedNumber`, `Toast`, `Icon`. Compose these rather than restyling an
element inline.

One icon family throughout: Material Symbols Outlined, `wght 350`, sized per use.

## Photography

- Every key in `CATEGORIES` has an image; a missing one falls back to `default`.
- Legibility is non-negotiable: each card photo sits under an upward scrim and is
  desaturated while the goal is open. Text on a card must clear 4.5:1 — check it.
- See [images/README.md](images/README.md) for the category list and the style brief.

## Data model

```sql
habits(id TEXT PK, name TEXT, type TEXT CHECK(type IN ('check','count')),
       target REAL, unit TEXT, step REAL,
       days TEXT,            -- JSON array, JS getDay(): 0=Sunday … 6=Saturday
       created TEXT,         -- 'YYYY-MM-DD'
       category TEXT,        -- background image key
       sort INTEGER, archived INTEGER DEFAULT 0)

habit_logs(habit_id TEXT, date TEXT, value REAL, PRIMARY KEY(habit_id, date))

focus_log(date TEXT PK, minutes REAL)
meals(id TEXT PK, date TEXT, label TEXT, kcal REAL)
weights(date TEXT PK, kg REAL)

settings(key TEXT PK, value TEXT)   -- last_backup, sample_loaded …
```

Backup format is `{ v: 3, habits, logs, lastBackup }` — the same shape as `AppState`. It is
not compatible with the web prototype's export.

`step` is how much one press adds when logging, and it comes from the unit preset in
`domain/units.ts` — **the form never asks for it.** A field called "Step" sitting under a
unit called "steps" read like a second unit had been picked. A unit with no preset steps
by 1.

`time` is one unit, not "minutes" and "hours". It is **stored in minutes** and always
displayed through `formatDuration` — `45m`, `1h 30m`, `6h` — including inside `Stepper`,
which takes a `format` for the display and an `editUnit` (`min`) for the raw field.
Anything comparing against it goes through `isTimeUnit`, which is case-insensitive.

The timer holds a deadline, never a counter: running state is an `endsAt` timestamp and the
display is derived from `Date.now()`, so a sleeping or throttled machine cannot cost minutes.
Finishing and skipping both credit the **whole** session — Skip means "I am done with this
one", not "throw this one away". Resetting or switching phase by hand banks only the
minutes that actually elapsed, because those are abandonments rather than finishes.

Day-of-week indexing stays JS `getDay()`: `0 = Sunday … 6 = Saturday`; the week is
displayed Monday-first (`WEEK = [1,2,3,4,5,6,0]`), and `focus.ts` derives its Monday from
that same rule.

## Commands

```
pnpm dev          # Vite only (browser, fast UI iteration)
pnpm tauri dev    # full desktop app
pnpm images       # re-encode images/ into src/assets/backgrounds/ (Windows only)
pnpm icon         # redraw the app mark and expand it into src-tauri/icons
pnpm build        # typecheck + production bundle
pnpm lint         # ESLint
pnpm format       # Prettier --write
pnpm test         # Vitest
```

The app mark is the header's dot on the `action` ink — `scripts/make-icon.ps1` draws it for
the binary, `public/icon.svg` is the same mark for the browser tab. The window icon comes
from the **compiled executable**, and `tauri_build::build()` replaces cargo's default
file watch with its own list, so `src-tauri/build.rs` has to declare
`cargo:rerun-if-changed=icons` or a redrawn icon never reaches the binary — the window
just keeps the Tauri logo. After `pnpm icon`, confirm the binary actually took it rather
than trusting the PNGs on disk.

## Phases

Phase 0 setup ✅ · Phase 1 domain ✅ · Phase 2 UI, in-memory ✅ · Phase 3 SQLite ·
Phase 4 backup · Phase 5 desktop features · Phase 6 polish · Phase 7 packaging.

`ROADMAP.md` is the original plan and is **out of date** — it describes quitting, a daily
rating, and a backup format that no longer apply. Treat this file as current.

# CLAUDE.md — Aura

## Scope

| Page / panel               | Does                                                                               |
| -------------------------- | ---------------------------------------------------------------------------------- |
| **Study**                  | The focus timer, its week, and the day's topics, which collect focus time.         |
| **Gym**                    | Night theme. Today's workout (entered, then saved), progress, body.                |
| **Mood**                   | Day ratings over 30/90 days and every journal entry.                               |
| _New / edit habit_ (panel) | Slides in from the top right.                                                      |
| _Journal_ (panel)          | Rating + ~200 words. Yesterday's, if left open, cannot be dismissed.               |
| _Add exercise_ (panel)     | Search + muscle filter; tick to add to the day; create your own inline.            |
| _Welcome_ (panel)          | First open only: what to call you. Skippable, never asked again.                   |

**The wall's shape follows the count** (`wallFor` in `HabitsView`): one habit is a single
large card centred at up to 880px (16:9), two split the width (3:2), three stand side by
side (1:1), and from four on it is the old grid (5:4). `HabitCard` takes a `size`
(`lg`/`md`/`sm`) that steps the padding and type up with the card. The stepper and the
Mark done / Undo button span the card at every size — `lg` once stopped them at 360px,
and the owner wanted them as long as on the other cards. The stamp sits at 11% from the top
and 10% from the right, which keeps it clear of the title row and the streak on every card
the window allows (it is at least 900 wide; only a 768px browser with two habits touches).

**Linked habits** (`domain/links.ts`) fill themselves from a page, so the same work is never
entered twice. The link is **inferred from the photo and the unit — the form does not ask**
(the owner wanted the habit form left as it is). Only the Studying photo reads the timer —
Deep work stays manual, at the owner's request, since deep work is not always study:

| Photo       | Type / unit                                    | Reads                                            |
| ----------- | ---------------------------------------------- | ------------------------------------------------ |
| Studying    | check, or `time` / typed minutes / typed hours | the day's focus minutes (a check: any focus)     |
| Strength    | check, or `sets` / `workouts`                  | saved workouts that day, plus today's open draft |
|             |                                                | once it has a set ("entered" is what counts)     |
| Journalling | check, or `words`                              | the day's close (`days[key]`), or its word count |

**"Times a week, any days"** (`Habit.perWeek`, 1–6; `domain/weekly.ts`, kept apart from the
ported `habits.ts`): the form's Days field offers On set days · Times a week. A weekly
habit sits on the wall every day until the week's number is reached, then steps aside for
the rest of the week except on a day it was done (`showsOn`, `dueOn`). On the card only the
streak shows it, counted in weeks ("3w") — it also read "2 of 4 this week" until the owner
found that too much. A weekly gym habit makes the Gym hero read "Trained 2 of 4 this week".

**Archive** (`Habit.archived`): the edit sheet's Archive takes a habit off the wall and out
of every "today" count, with its history kept; Settings lists archived habits with Restore
and Delete. Not a habits management screen — that stays removed. The edit sheet also has
**Last 7 days**: press a day to mark or unmark it; a day its page filled is shown done and
locked ("From Gym").

**Still removed — do not reintroduce:** quitting (quits, cravings, relapses, seals,
currency), the Progress/calendar screen, the sidebar, and the separate Habits management
screen. Anything in `ROADMAP.md` or `aura-design.html` that describes them is obsolete
history.

## The three ideas this product runs on

1. **A habit is a photograph you either earned or did not.** Every habit picks a category
   picture. While the goal is open the image is dimmed and desaturated with the numbers
   over it; finishing restores it in full and presses a stamp across the card. That single
   transition is the payoff, so nothing else on the screen is allowed to compete with it.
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
| Database        | SQLite via `@tauri-apps/plugin-sql` + SQL migration files (`src-tauri`)  |
| Notifications   | `tauri-plugin-notification` (approved September 2026)                    |
| Tray            | Tauri's own `tray-icon` feature — no extra crate                         |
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
├─ app/                 # App.tsx (view + sheet state, theme), Header (tabs), nav.ts
├─ components/ui/       # Button, Field (+TextArea), Select, Stepper, Panel, TrendChart, AnimatedNumber, AutoHeight, Toast, Icon
├─ features/
│  ├─ habits/           # TodayPage, DayHeader, HabitsView (the wall), HabitCard, HabitPanel, Overview,
│  │                    #   useHabitLogs (effective logs), useLinkedCompletion
│  ├─ focus/            # StudyPage = FocusTimer + FocusWeek + Topics + StudyGoals; timerStore (the
│  │                    #   session, above the pages), useFocusTimer + useTimerEngine, FocusChip
│  ├─ gym/              # GymPage, Workout (today + chooser), WorkoutEditor (the draft), ExercisePicker, Progress
│  ├─ nutrition/        # NutritionCard (eaten/burned) + WeightCard — shown on Gym
│  ├─ mood/             # MoodPage, CloseDayCard, JournalPanel, RatingPicker, Insights
│  └─ settings/         # SettingsPanel, WelcomePanel
├─ domain/              # PURE functions + tests (no UI, no DB)
│  ├─ dates.ts          # dkey, pkey, addDays, WEEK, timeOfDay
│  ├─ habits.ts         # isScheduled, isDone, streak, bestStreak, rate, dayRatio, consistency
│  ├─ scale.ts          # the five-step progress ramp
│  ├─ units.ts          # unit presets + targetIncrement
│  ├─ duration.ts       # the `time` unit: minutes in, `1h 30m` out
│  ├─ pomodoro.ts       # phases, clock, nextPhase, settings clamping
│  ├─ focus.ts          # the focus week: weekStart, focusWeek, totals
│  ├─ nutrition.ts      # meal and burn totals, net, weight series and bounds
│  ├─ gym.ts            # library, workouts → lifts, the draft and commitDraft, plans, e1RM, sessions
│  ├─ study.ts          # subjects from topics, status cycle, topicsOn (the day's list)
│  ├─ days.ts           # ratings, word count, pendingDay, rating series and stats
│  ├─ links.ts          # linked habits: linkOf, linkedValue, effectiveLogs, plannedWeekdays
│  ├─ weekly.ts         # "times a week": weekDone, showsOn, weeklyStreak, dueOn, activeHabits
│  ├─ insights.ts       # what goes with a good day: insights, bestWeekday
│  ├─ chart.ts          # smooth path + gridline scale, for the hand-drawn area chart
│  ├─ contrast.ts       # WCAG luminance and contrast — the palette is tested against it
│  ├─ format.ts         # num, pct, plural, decimalsForStep
│  └─ *.test.ts
├─ db/                  # rows.ts (state ⇄ tables, diffRows — pure, tested), client.ts, boot.ts
├─ store/               # Zustand store (persisted) + seed data
├─ lib/                 # platform.ts (every Tauri call), motion.ts, timerPref, dailyPref, profilePref,
└─ styles/              # index.css (system), fonts.css (GT Standard faces), tokens.test.ts
```

## Rules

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
8. **Animations are always on.** Not a setting (the owner removed it), and not the OS's
   call either: Windows ships animation effects off on many machines, which once silently
   froze this app. `App` wraps everything in `<MotionConfig reducedMotion="never">`; there
   is no `data-motion` switch any more. Keyboard focus must be visible — via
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
    The reverse holds too: **never let Motion move or fade a `.pressable` element.** Its
    CSS transition on transform and opacity eases every frame Motion writes, so a layout
    slide jumped to the new place, swung back toward the old one and sprang forward again
    (the workout templates did this). Motion animates a wrapper; `.pressable` stays on the
    button inside.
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
    once and then composited, which brought it to 153 ms. The root fix is `TrendChart`:
    it measures its container and sets the viewBox to the real pixel size, so there is no
    non-uniform scale at all. The weight card and lift progress use it; the focus week is
    the one chart still on the old approach.
16. **Every design passes the audit below before it ships.** See _Design checks_.
17. **`html` holds `scrollbar-gutter: stable`.** A panel locks `body` overflow, which took
    the scrollbar away and let the page widen by 11px — everything slid left on open and
    snapped back on close. Reserving the gutter always means locking scroll changes
    nothing. Do not remove it, and do not "fix" a shift with padding instead.

## Design checks

- **Contrast is tested.** `styles/tokens.test.ts` reads the neutrals from `index.css` and
  fails if any text token (`ink` … `ink-4`) drops under 4.5:1 on `canvas`, `surface` or
  `surface-sunken`, in either theme, or if a ramp step's `on` colour does. Change a grey,
  run `pnpm test`. Text on a photograph is measured by hand (see Photography).
- **Focus always shows.** The `:focus-visible` halo is `!important`: a shadow utility or an
  inline box-shadow used to replace it silently. Text fields keep their own hairline.
- **Targets are at least 24×24px** (WCAG 2.5.8). Icon buttons are `h-8 w-8` or larger.
- **One `h1` per page**; cards take `title-md`, sections `title-lg`.
- **Cards are `rounded-md` with `p-6 md:p-7`**; heroes are `rounded-lg`. Grid gaps are
  `gap-5`, page sections `space-y-section`.
- **Destructive actions ask once** — `ConfirmButton`: the first press arms it in red, the
  second does it, and it disarms after four seconds. Removing a single set does not ask.
- **`Button` and `IconButton` default to `type="button"`.** Inside a form the browser's
  default is submit, which made Cancel save and a dismissed name create a day.

The page audit itself is a Playwright script run from a scratch directory — Playwright
is not a project dependency. It walks every text node for contrast, every control for
size and a name, checks overflow and headings, and tabs through each page for focus.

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

Only `label` and `label-strong` are ever uppercase. The Gym page once had its own
compressed black display face for a "bodybuilder" look; the owner found it unreadable and
it was removed. The night page uses the same faces as every other page — it is dark, not
loud. Numbers take `.figure` — proportional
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
- The four inks step down in emphasis but never below AA: `ink-3` (#675f55) and `ink-4`
  (#736b61) were once 4.4:1 and 2.5:1 and failed wherever they were used.
- `action` is near-black and is the only thing that says "press this". **Never add an
  accent hue.**
- `danger` is the single red, for destructive actions only.
- **Night** (`data-theme="night"`, the Gym page) is the same warm neutrals inverted. Still
  achromatic. It switches from `AnimatePresence`'s `onExitComplete`, once the old page has
  faded — switching on the click repainted the leaving page in the other theme, a flash of
  Today in black. The canvas and the header ease between the two.
- **Dark mode** (`lib/themePref.ts`: Light · Dark · System, default System) is the same night
  theme on every page; the Gym page is night in both modes. It is set in Settings and by the
  sun/moon button in the header (which, from System, flips to the opposite of what shows).
  `main.tsx` applies it before the first render so a dark window never opens white. Changing
  the mode is the one theme switch made with a page on screen, so it runs inside
  `document.startViewTransition` (a cross-fade) where the webview has it. The sheet scrim has
  its own token, `scrim` — `bg-ink/35` turned into a white wash at night.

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

**Hover changes colour, never position.** Buttons, icon buttons, tiles and the header mark
used to rise or grow under the pointer (`whileHover={{ y: -1 }}` and friends); with every
control on a screen shifting as the mouse crossed it, the owner found it restless and had
it removed everywhere. Do not bring back `whileHover` or a hover `translate`/`scale`. A
press may still give (`whileTap`, `.pressable:active`).

**Layout animation is the point.** The card grid uses `layout` plus
`<AnimatePresence mode="popLayout">`, so adding a habit pushes its neighbours aside and
deleting one lets the gap close. Without that, every list change teleports — which is
exactly what made this app feel like Windows 2000 before.

**But never a full `layout` on a block whose height changes.** A full layout animation
animates size by scaling, and children that are not themselves `layout` are stretched
with it: logging a set made the exercise block spring open with a gap under its header,
and removing set 1 re-stretched the whole list. The workout editor's blocks use
`layout="position"` with `layoutDependency` set to the exercise order, so only a move, an
add or a removal slides them. Inside, a new set row appears at once (opacity only) and a
removed one folds its own `height` to 0; rows key on their own id, so the rest stay put.
A removed exercise pops out of the flow (`popLayout`, against a `relative` grid) so the
rest can slide into its place, and stays above them while it fades — under them it was
covered before it had visibly gone. The list sits in `AutoHeight`, which follows its
content's height with `smooth`: without it the card, and the page under it, dropped by a
block's height in one frame. The same pair — pop, slide, `AutoHeight` — deletes a saved
plan in the workout chooser (a deleted plan named after a template brings the template
back, and the templates make room before it fades in), and `AutoHeight` carries the swap
between a workout's name and its rename form — on `snappy`, the two crossing rather than
taking turns, the same spring a delete button arms on. A deleted saved workout instead folds its own height away
(`Fold` in `Workout.tsx`) and takes the rule above it; deleting the last one folds the list
while the empty state opens. `AutoHeight` and `Fold` clip only while they move, so a focus
halo at their edge is never cut off.

**Charts redraw, they do not re-cut.** A finished pomodoro or a new weigh-in moves a curve,
and swapping the shape between two frames reads as a glitch. Both charts animate their `d`
through `motion.path`. Motion does this by interpolating every number inside the string,
which only holds while the path keeps the **same commands in the same order** — so each
path is keyed on its point count, and a change that adds or removes a point re-mounts
instead of tweening nonsense. Figures that jump by a whole session go through
`AnimatedNumber`, which skips the count for small changes and only animates a real jump.

### Components

`Button` / `IconButton` (five variants, loading and disabled; `type="button"` unless told),
`ConfirmButton` (two-step destructive action; each state pops in where the other was, and
its `className` places the wrapper — reveal it on `focus-within`), `Panel` (the top-right
sheet: focus trap, Escape, animated exit via `AnimatePresence`; `dismissible={false}` for
a sheet that must be finished, `wide` for writing), `Stepper` (hold to repeat, click to
type, `onSubmit` fires on Enter — **never a native number spinner**), `Select` (the
dropdown: portalled popover, grouped options, keyboard, never a native `<select>`),
`Field` / `TextInput` / `TextArea` / `Segmented`, `AnimatedNumber`, `AutoHeight` (a box
whose height follows its content with a spring), `Toast`, `Icon`.
Compose these rather than restyling an element inline.

A child of `<AnimatePresence mode="popLayout">` must forward its ref (Motion measures the
element it pops); a plain function component there logs a warning and breaks the pop.

Zustand v5: a selector must not build a new object or array (`s.x[k] ?? []`) — that is a
new snapshot every call and an infinite render loop. Select the map, derive outside.

One icon family throughout: Material Symbols Outlined, `wght 350`, sized per use.

## Photography

- Every key in `CATEGORIES` has an image; a missing one falls back to `default`.
- Legibility is non-negotiable: each card photo sits under an upward scrim and is
  desaturated while the goal is open. Text on a card must clear 4.5:1 — check it.
- See [images/README.md](images/README.md) for the category list and the style brief.

## Data model

**The record is a SQLite file** — `aura.db` in the app's config folder (on Windows
`%APPDATA%\com.aura.desktop`), not the WebView's `localStorage`, which a cleared cache or a
reinstalled WebView could take with it. Nothing to install: the SQL plugin compiles SQLite
into the program.

- The app still works on one in-memory `AppState` (the Zustand store, same actions as
  ever). `db/boot.ts` loads it **before the first render**; `db/client.ts` writes it back
  a quarter-second after each change settles. `diffRows` (`db/rows.ts`, pure and tested)
  compares by reference — the store is immutable — so only the slices and days that
  changed become upserts and deletes. Writes are batched per table and idempotent; a
  failed flush is sent again.
- **The first run on SQLite imports** what earlier versions kept in
  `localStorage['aura.data']`, and keeps that copy as `aura.data.backup` instead of
  deleting it.
- **One writer.** Only the main window writes the database. A widget window loads the same
  file, reloads on the `aura:changed` event, and sends its actions (`aura:action`) to the
  main window.
- **Backups**: once a day on start the WAL is checkpointed and `backup_db` (a Rust command,
  std only) copies the file to `backups/aura-<weekday>.db` — seven rotating days. Settings
  shows the folder and has "Save a copy now".
- **In a browser** (`pnpm dev`, the tests, the audit) there is no database: the store keeps
  zustand's `persist` to `localStorage`, and a second tab follows the first. Under Tauri
  the `persist` storage is a no-op.

`normalizeState` fills every missing field on read — from a database written by an older
version as much as from an old save. A fresh install starts empty; **Settings → Sample
data** swaps in `seed()` to look around (your record is set aside in `localStorage`, and in
the desktop app the database is copied first) and **Restore my data** puts it back.

`lifts` is **no longer stored**. It was `lifts[dateKey] = [{ exerciseId, sets, reps, kg }]`,
written set by set; `normalizeState` turns an old save's `lifts` into one saved workout per
day (`workoutsFromLifts`). The `LiftMap` shape lives on as a view — `liftsOf(workouts)` —
because progress, the week and the hero all read it.

`step` is how much one press adds when logging, and it comes from the unit preset in
`domain/units.ts` — **the form never asks for it.** A field called "Step" sitting under a
unit called "steps" read like a second unit had been picked. A unit with no preset steps
by 1.

`time` is one unit, not "minutes" and "hours". It is **stored in minutes** and always
displayed through `formatDuration` — `45m`, `1h 30m`, `6h` — including inside `Stepper`,
which takes a `format` for the display and an `editUnit` (`min`) for the raw field.
Anything comparing against it goes through `isTimeUnit`, which is case-insensitive.

**Calories have two goals, eat and burn** (`eatTarget`, `burnTarget` in `dailyPref`), set
in Settings, each with its own bar on the Gym card (`kcalGoal`: filled, to go, over).
Eating is a goal to reach, not an allowance — until September 2026 there was one target
with the burn netted against it, and Today read "1,000 over 2,400" on a day of simply
eating. Nothing is netted now. An older save's single `kcalTarget` reads back as the
eating goal. Today's card shows what was eaten, its bar toward the eating goal, and the
burn as a small line under it. The bars are still ink, not the ramp. Calories are
**a number only** — the "what did you eat" field was removed at the owner's
request; entries are added with `label: ''`, and older ones keep their names.

**Name and greeting.** The name (`profilePref`, used as typed, max 40) turns Today's eyebrow
into "Good morning, Kaan · Monday, 28 September" (`greeting` in `domain/dates.ts`: morning
5–12, afternoon 12–17, evening otherwise — "good night" is a goodbye). The first open shows
the Welcome sheet once — after yesterday's required journal, never over another sheet —
and Skip counts as answered.

**The day's close.** From 20:00 (`DAY_CLOSE_HOUR`) Today shows a rating card; picking a
rating opens the journal with it chosen. The entry cannot be saved under 150 words
(`JOURNAL_MIN_WORDS`; the aim shown is 200). If yesterday was left open, a sheet asks for
it on start and **cannot be dismissed** (`pendingDay`) — only yesterday, and never for a day
before `since`. The text being typed is kept as a draft in `localStorage` per day until
saved.

**Gym.** A workout is **entered, then saved** — the owner reversed the earlier "no session,
whatever is logged today is today's workout" design (September 2026) because every set
stayed editable forever. Still no rest timer. The page is three full-width parts: today's
workout card, Progress, then weight and calories. The History list was removed at the
owner's request.

- **Add workout** asks _which workout_: saved plans (`programs`; the next in rotation is
  marked "Up next", `nextProgram`), templates not yet saved (`WORKOUT_TEMPLATES`: Upper,
  Lower, Push, Pull, Legs, Full body), or a typed name — the name of a plan or template
  opens that one. It opens a **draft** with the plan's exercises listed and **no sets**.
- The **draft** (`workoutDraft`) is persisted with the data, so a set typed at the gym
  survives a page change or a closed window. Nothing in it counts toward progress until
  it is saved; the hero's today figures do include it, so they move as sets are logged.
  Each exercise is a set table — set, kg, reps; the _previous_ column was removed at the
  owner's request — with the next set filled in from the one just logged (else the last
  saved set of that exercise). Logged figures are plain text that can be clicked to
  correct. Blocks sit two to a row from `xl`.
- **Save** (`commitDraft`) records only exercises with sets, and — for a new workout —
  saves the whole list, skipped lifts included, as the plan of that name (found by name,
  then by the plan it started from, else created). Editing a saved workout never touches
  the plan. A new workout with no sets saves the plan and logs nothing; an edit left with
  no sets deletes the workout.
- A saved workout is shown **read-only** (every exercise and set), with Edit (reopens it as
  a draft) and Delete. Only today's are shown.
- **Every set table is three rows tall** (`SET_BOX`, 3 × 44px), in the editor and in the
  saved view alike: three sets is the usual count, and a table that grew a row per set
  made a five-set exercise's card — and the one beside it — keep stretching. A fourth set
  scrolls inside the box, and the box follows a new set down.
- **The page arrives in steps.** Each section rises in after the one above (`rise` in
  `GymPage`), the exercise blocks cascade when the editor opens (one added later just
  arrives), and the card's three states — today, choosing, editing — cross-fade instead
  of cutting.

Exercises are added with a large dashed "+ Add exercise" button — never a dropdown; the
first version used one, it read as a text field and nobody found it — which opens a
search + muscle-filter picker, the pattern Hevy and Strong use. The library has at least
twenty exercises per muscle — barbell, dumbbell, cable and machine — and a test holds it
there. Your own exercises are created from the picker and join the library.

**Progress** spans the page and is **one height whatever the history holds**. Pick a
muscle (all six always shown; one with nothing trained is disabled and says so), then one
of its trained lifts from a strip of pills that scrolls sideways (a vertical wheel scrolls
it too); the chosen lift is charted with the heaviest weight per session, the best ever,
the Epley estimated 1RM, and every session in a box that scrolls inside itself. It used to
list every lift down the left side, so each new exercise made the card a row taller.
Changes are first-to-latest. A single session or a single weigh-in is drawn as a point
with its value, never an empty box.

**Tray.** Closing the main window hides it; the app stays in the tray (Open Aura · Widgets ▸
· Quit), so the reminders and widgets keep working. Quit asks the page to write what is
pending, then exits (Rust exits anyway after 1.5 s).

**Study.** One topic can be _on_; `logFocus` credits its minutes to the day and to that
topic. Marking a topic done stops the crediting.

**Topics are the day's list** (`topicsOn` in `domain/study.ts`). A topic finished today
stays until midnight, then drops off; one still to study or being studied carries over to
the next day. The page remounts on `view:dayKey`, so no timer is involved, and nothing is
deleted — the time a topic collected is already in the day's focus, which the week keeps.
The owner chose carrying over for the unfinished ones.

The timer holds a deadline, never a counter: running state is an `endsAt` timestamp and the
display is derived from `Date.now()`, so a sleeping or throttled machine cannot cost minutes.
Finishing and skipping both credit the **whole** session — Skip means "I am done with this
one", not "throw this one away". Resetting or switching phase by hand banks only the
minutes that actually elapsed, because those are abandonments rather than finishes.

**The session lives above the pages** (`features/focus/timerStore.ts`), persisted to
`localStorage` (`aura.timer.session`, checked by `readSession`). It used to be the Study
page's component state: going to Today to tick a habit ended a running session and its
minutes were never credited. `useTimerEngine` in `App` ends phases on any page (and one
that ran out while the app was closed is credited on open); `FocusChip` shows the countdown
in the header everywhere but Study, one press back to it.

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
pnpm package      # the installer → src-tauri/target/release/bundle/nsis/
pnpm lint         # ESLint
pnpm format       # Prettier --write
pnpm test         # Vitest
```

`pnpm tauri dev` is for working on the code. For everyday use the app is built once with
`pnpm package` — one NSIS `Aura_<version>_x64-setup.exe`, installed per user (no admin
prompt) — and opened from the Start menu; an update is the same command and the new
installer run over the old one. Both read the same `%APPDATA%\com.aura.desktop\aura.db`,
because the identifier is the same, so installing or updating never touches the record.
The installer is unsigned: SmartScreen asks once (More info → Run anyway).

The app mark is the header's dot on the `action` ink — `scripts/make-icon.ps1` draws it for
the binary, `public/icon.svg` is the same mark for the browser tab. The window icon comes
from the **compiled executable**, and `tauri_build::build()` replaces cargo's default
file watch with its own list, so `src-tauri/build.rs` has to declare
`cargo:rerun-if-changed=icons` or a redrawn icon never reaches the binary — the window
just keeps the Tauri logo. After `pnpm icon`, confirm the binary actually took it rather
than trusting the PNGs on disk.

## Phases

`ROADMAP.md` is the original plan and is **out of date** — it describes quitting, a daily
rating, and a backup format that no longer apply. Treat this file as current.

# CLAUDE.md — Aura

A habit tracker, and the rest of the day around it: meditation, study, training, and
how the day went. Desktop, local-only, Today and the sections kept as tabs in the header.

## Scope

| Page / panel                | Does                                                                               |
| --------------------------- | ---------------------------------------------------------------------------------- |
| **Today**                   | The date, the close-the-day card, the meditation strip, the habits, a report per page. |
| **Meditation**              | How long, Begin (a full-screen timer), the last thirty days, a day put right.      |
| **Study**                   | The focus timer, its week, the day's topics; a picture behind it all, if wanted.   |
| **Gym**                     | Today's workout (entered, then saved), progress, weight and steps.                 |
| **Calories** (if kept)      | A food diary: meals, foods searched and weighed, protein/carbs/fat, the week.      |
| **Mood**                    | Day ratings over 30/90 days and every journal entry.                               |
| **Cycle** (if kept)         | Cycle day, next period, a three-month calendar, the day logged, averages, history. |
| **Quit** (if kept)          | What was given up: days since, longest run, tries, saved; a two-step slip.         |
| _Quit_ (panel)              | Add or change one: its kind from photos (or typed), days ago, cost; runs; delete.  |
| _Add food_ (panel)          | The meal, a search (kept foods, then online), a measure and amount; quick add.     |
| _Study background_ (panel)  | None, or a picture behind the Study page; opened from the timer, nowhere else.     |
| _New / edit habit_ (panel)  | Slides in from the top right.                                                      |
| _Journal_ (panel)           | Rating, and words if wanted. Yesterday's, if left open, cannot be dismissed.       |
| _Add exercise_ (panel)      | Search + muscle filter; tick to add to the day; create your own inline.            |
| _Settings_ (panel)          | Only the whole app's: name and plan, sections, look, your data, danger zone.       |
| _A page's settings_ (panel) | Each on its page: Calories Goal, Timer settings, Background, archived habits.      |
| _Setup_ (full window)       | First run: welcome, name, sections, then goal, body, activity, then plan.          |

Today, in the order it is lived: `DayHeader → CloseDayCard (from 20:00) → MeditationStrip →
HabitsView → Overview`. The timer moved to Study, weight and steps to Gym and calories to
their own page — Today is what
you open the app for in the morning. `Overview` sits under the habits: a report card per page in
use (meditation, study, gym, steps, calories, mood, cycle), each a figure, its week and a
line of what is next; the whole card opens its page, and nothing on it is edited.

**The wall's shape follows the count** (`wallFor` in `HabitsView`): one habit is a single
large card centred at up to 880px (16:9), two split the width (3:2), three stand side by
side (1:1), and from four on it is the old grid (5:4). `HabitCard` takes a `size`
(`lg`/`md`/`sm`, and `xs` for a phone's two to a row) that steps the padding and type up
with the card. The stepper and the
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
| Journalling | check, or `words`                              | the day's journal written, or its word count     |
| Meditation  | check, or `time` / typed minutes / typed hours | the day's meditation (a check: any of it)        |
| any photo   | counted in `steps`                             | the day's steps (Gym), whatever the photo        |

`effectiveLogs` folds the page values into the logs as a **view** — the stored logs are
untouched — taking the **larger** of manual and page per day, never the sum: before a habit
was linked, its manual entries and the timer often recorded the same hour. Everything that
shows a habit's value, done state or streak reads `useHabitLogs()`, not `data.logs`. On the
card there is **no tag naming the page** — one sat beside the streak and ran into the stamp,
and the owner had it removed. A Study-linked stepper **sets the day's focus time**
(`setFocusOn`), and a steps-linked one **sets the day's steps** (`setSteps`), so the card
and its page move together. **A typed value may pass the target** (`entryMax` in `links.ts`:
a day of focus for a study habit, else 100,000): the stepper once stopped at the target, so
12,345 steps typed on a 10,000 goal were kept as 10,000, on the Gym page too. Pressing +
still ends at the target, where the card is done. A goal the page reached shows
"Open Study/Gym/Journal" instead of Undo (Undo cannot un-log a workout); a journal habit's
button is "Write journal". `useLinkedCompletion` (in `App`) raises the stamp — and, off
Today, a toast — when a page finishes one. The form says a habit will link on the preview
photo, not as a new line, so picking a picture never moves the fields. The Study page shows
its linked goals under the headline (ramp bar: progress toward a target); the Gym hero
counts "of N planned days" from the gym habits' days.

**"Times a week, any days"** (`Habit.perWeek`, 1–6; `domain/weekly.ts`, kept apart from the
ported `habits.ts`): the form's Days field offers On set days · Times a week. A weekly
habit sits on the wall every day until the week's number is reached, then steps aside for
the rest of the week except on a day it was done (`showsOn`, `dueOn`). On the card only the
streak shows it, counted in weeks ("3w") — it also read "2 of 4 this week" until the owner
found that too much. A weekly gym habit makes the Gym hero read "Trained 2 of 4 this week".

**Archive** (`Habit.archived`): the edit sheet's Archive takes a habit off the wall and out
of every "today" count, with its history kept; under the wall (after Not today) a quiet
"2 archived habits" opens `ArchivedPanel`, which lists them with Restore and Delete and
closes itself when the last is gone. It was in Settings until the owner had each page's
settings moved onto its page. Not a habits management screen — that stays removed. **Not today** (under the
wall, `NotToday` in `HabitsView`): every habit that is not archived and not due today — on
other days, or weekly and done for the week — as a small grey photo, its name and its days;
each opens its edit sheet. Without it a habit whose day was unticked could not be reached
until that day came. A habit always has at least one day (the form requires it). The edit sheet also has
**Last 7 days**: press a day to mark or unmark it; a day its page filled is shown done and
locked ("From Gym").

**Insights** (`domain/insights.ts`, `features/mood/Insights`, on Mood): over the last 90
days, the average rating of days with vs without training, 2h+ focus, meditation,
most habits done, and each habit — kept only with at least 3 days on each side and a
difference of 0.3 or more, identical splits said once, the largest four shown, plus the
best weekday when it stands out. Ink, not the ramp, and worded as what went together,
never as a cause.

**The owner reversed the single-screen rule in September 2026**, and brought back the 1–5
day rating and the journal, in new forms: the rating wears the ramp's five colours, and a
day left open is asked for on start (see _The day's close_ below). Pages are header tabs, not a sidebar.

**The owner replaced a section with Meditation in December 2026**: the page that stood
second in the header, everything that hung off it, its city, its reminders and its
notifications are gone, code, assets and text alike. Do not bring any of it back. What
an older account holds of it is in _Data model_.

**Still removed — do not reintroduce:** cravings and seals (milestone badges) from the old
quitting feature (its currency came back, as a choice on the Quit sheet, at the owner's
request), the Progress/calendar screen, the sidebar, and the separate Habits management
screen. The original plan (`ROADMAP.md`) and prototype (`aura-design.html`) that describe
them were deleted in September 2026 and live only in git history. **Quitting itself comes back** (the owner's call, September 2026) as a Quit tab —
never on Today or in the overview, so it is not in sight.

**The record moves to Supabase** (the owner's call, October 2026; see _Cloud_ below): the
same record on the phone (the Android app) and the computer (this desktop app, otherwise
unchanged). **Anyone may make an account** (the owner's call, 18 October 2026): an email and
a password, confirmed by a code by email, each person's record closed to everyone else,
**end-to-end encrypted** (19 October 2026: the server holds nothing it can read), and an
authenticator code each person's choice. What follows about "no accounts, no server" and
"the owner alone" describes the app before that, which is still what runs when the app is
built without its Supabase settings.

**A personal app, used by the owner alone** (September 2026): no accounts, no server,
nothing of the record leaves the computer. One request goes out, and it carries none of
it: from October 2026, the words typed into the food search, to Open Food Facts for packaged products (see
_The Calories page_; the owner chose it over a list kept in the app alone). The plan being built, in phases: the record holds the
person and their sections (done), a first-run setup that builds a
calorie plan and suggests habits (done), a Cycle page for women (done), and the Quit tab (done) — then one
package for the owner's own use (there is no distribution). Pages are **sections** a person keeps on or off (`data.sections`): Today always,
then Meditation, Study, Gym, Calories, Mood, Cycle, Quit. A section turned off takes
its tab and its Today card with it; nothing recorded is deleted.

**Each page's settings are on that page** (the owner, October 2026; the Study background
was the first). Settings, from the header, holds only what is about the whole app: the
person and the plan, the sections, the look, the record, the danger zone. The rest opens
from the page it belongs to, in a sheet laid out as Settings is (`SettingRow`): **Goal** on the Calories hero
(the day's calories and the grams they split into), **Timer settings** and **Background**
under the timer, and the archived habits under the wall on Today. A new page setting goes
on its page, not into Settings. The Quit sheet's currency was already there.

**Desktop widgets were removed at the owner's request (September 2026)** — the widget
windows, their tray submenu, the cross-window events and the widget capability are gone,
and `main.tsx` clears the leftover `aura.widgets` / `aura.widget.pos.*` keys once. Do not
bring them back without asking.

## The three ideas this product runs on

1. **A habit is a photograph you either earned or did not.** Every habit picks a category
   picture. While the goal is open the image is dimmed and desaturated with the numbers
   over it; finishing restores it in full and presses a stamp across the card. That single
   transition is the payoff, so nothing else on the screen is allowed to compete with it.
2. **Colour means one thing: progress.** The interface is achromatic — warm paper, warm
   ink, and a near-black for actions. The only palette is a five-step ramp (red → deep
   green) keyed to how close something is to its goal: a habit, a
   subject's topics — and, at a different scale, how good a day was. Because the UI adds
   no hue of its own, a glance at a screen is a glance at progress.
3. **No browser defaults.** Native number spinners are off globally; values change through
   `Stepper`, which holds to repeat and accepts typing. Focus is a halo, never an outline.

## Stack

| Layer           | Choice                                                                    |
| --------------- | ------------------------------------------------------------------------- |
| Desktop shell   | Tauri v2 (Rust)                                                           |
| UI              | React 18 + TypeScript (strict)                                            |
| Build           | Vite                                                                      |
| Styling         | Tailwind CSS v3.4 — the design system lives in `tailwind.config.ts`       |
| State           | Zustand                                                                   |
| Animation       | Motion (`motion/react`) — springs and layout animation                    |
| Database        | SQLite via `@tauri-apps/plugin-sql` + SQL migration files (`src-tauri`)   |
| Tray            | Tauri's own `tray-icon` feature — no extra crate                          |
| Single instance | `tauri-plugin-single-instance` (approved September 2026)                  |
| Cloud           | Supabase (Postgres + RLS, Auth with TOTP, Realtime, Edge Functions) via `@supabase/supabase-js` (approved October 2026); the CLI through `npx supabase` |
| Android app     | Capacitor 8 (`@capacitor/core`, `android`, `cli`), with `@capacitor/app` (asked for by the owner, October 2026); versions pinned. The vibration is the app's own plugin (`VibrationPlugin.java`), not a package |
| Dates           | date-fns (`en-US` locale)                                                 |
| Font            | GT Standard (local, `src/assets/fonts`); Open Sans only as glyph fallback |
| Text            | English only — every string in `src/i18n/en.ts`, no library               |
| Icons           | Material Symbols Outlined, cut down to the icons used (`pnpm icons`, 39 KB); the `material-symbols` package for its list of names |
| Charts          | No library. Hand-written SVG; the geometry lives in `domain/chart.ts`.    |
| Tests           | Vitest (domain logic, the sync engine, the writers); CI on GitHub Actions |
| Quality         | ESLint + Prettier                                                         |
| Package manager | pnpm                                                                      |

Target platforms: Windows first, then macOS. Linux secondary.

## Folder layout

```
src/
├─ app/                 # App.tsx (view + sheet state, theme), Header (tabs), BottomNav (a phone's pages),
│                       #   SaveStatus (the cloud in the header), nav.ts, useTray
├─ components/ui/       # Button, Field (+TextArea), Select, Stepper, Panel, SettingRow, TrendChart, AnimatedNumber, AutoHeight, Toast, Icon,
│                       #   focusTrap (Tab kept inside the dialog on top: a sheet, a meditation)
├─ features/
│  ├─ auth/             # CloudGate (sign-in → code → record → App), SignIn, TwoFactor
│  │                    #   (Enroll, Verify), SignUp, EmailCode (the emailed code), Recover
│  │                    #   (Forgot, NewPassword), Vault (the recovery key shown, unlock), AuthShell
│  ├─ habits/           # TodayPage, DayHeader, HabitsView (the wall), HabitCard, HabitPanel, Overview,
│  │                    #   ArchivedPanel, useHabitLogs (effective logs), useLinkedCompletion
│  ├─ meditation/       # MeditationStrip (on Today), MeditationPage, MeditationSession (the full-screen
│  │                    #   timer), session (the sitting, in memory, above the pages)
│  ├─ focus/            # StudyPage = FocusTimer + FocusWeek + Topics + StudyGoals; timerStore (the
│  │                    #   session, above the pages), useFocusTimer + useTimerEngine, FocusChip,
│  │                    #   TimerPanel, BackgroundPanel (StudyBackdrop and the sheet), useStudyPicture
│  ├─ gym/              # GymPage, Workout (today + chooser), WorkoutEditor (the draft), ExercisePicker, Progress,
│  │                    #   WeightCard, StepsCard, BodyMap (the muscles worked, in the hero)
│  ├─ calories/         # CaloriesPage (the diary: hero, a card per meal, the week), FoodPanel
│  │                    #   (search, measure and amount, quick add), CalorieGoalPanel, Nutrients (the icons,
│  │                    #   the vitamin list), useFoods (the kept list), useMicros (their vitamins, read later)
│  ├─ mood/             # MoodPage, CloseDayCard, JournalPanel, RatingPicker, Insights
│  ├─ cycle/            # CyclePage: calendar, the day, averages, past cycles
│  ├─ quit/             # QuitPage (the cards, the slip), QuitPanel (add, edit, runs, delete)
│  ├─ settings/         # SettingsPanel, DataSection (save a copy, go back to one, open one from a file),
│  │                    #   DangerZone (Start over, confirmed by typing a sentence)
│  └─ setup/            # SetupFlow — the first run, and the same questions from Settings; Intro (the welcome)
├─ domain/              # PURE functions + tests (no UI, no DB)
│  ├─ dates.ts          # dkey, pkey, addDays, WEEK, timeOfDay
│  ├─ habits.ts         # isScheduled, isDone, streak, bestStreak, rate, dayRatio, consistency
│  ├─ scale.ts          # the five-step progress ramp
│  ├─ units.ts          # unit presets + targetIncrement
│  ├─ duration.ts       # the `time` unit: minutes in, `1h 30m` out
│  ├─ pomodoro.ts       # phases, clock, nextPhase, settings clamping
│  ├─ focus.ts          # the focus week: weekStart, focusWeek, totals
│  ├─ meditation.ts     # minutes a day: lengths, effectiveMeditation, meditationDays, stats; the sitting
│  ├─ nutrition.ts      # day totals (kcal and macros), kcalGoal, the kcal week, weight series
│  ├─ food.ts           # foods: the kept list's rows, searchFoods, foodFromOff, amountOf, slotAt, recentEntries
│  ├─ micros.ts         # vitamins and minerals: MICROS (units, daily values), from the file or OFF, microsFor
│  ├─ muscles.ts        # what each exercise works (EXERCISE_MUSCLES), muscleLoad, muscleLevels
│  ├─ steps.ts          # steps: cleanSteps, stepsWeek, stepsAverage, stepsGoal (from a steps habit)
│  ├─ gym.ts            # library, workouts → lifts, the draft and commitDraft, plans, e1RM, sessions
│  ├─ study.ts          # subjects from topics, status cycle, the topic being studied
│  ├─ days.ts           # ratings, word count, pendingDay, rating series and stats
│  ├─ cycle.ts          # periods from the log, averages, cycleNow, predictedDays, withDay
│  ├─ quit.ts           # quitStats (days, longest, tries, saved, runs), slip, cleanCost
│  ├─ links.ts          # linked habits: linkOf, linkedValue, effectiveLogs, plannedWeekdays
│  ├─ weekly.ts         # "times a week": weekDone, showsOn, weeklyStreak, dueOn
│  ├─ insights.ts       # what goes with a good day: insights, bestWeekday
│  ├─ chart.ts          # smooth path + gridline scale, for the hand-drawn area chart
│  ├─ contrast.ts       # WCAG luminance and contrast — the palette is tested against it
│  ├─ format.ts         # num, money, pct, decimalsForStep, numberDraft / numberFrom (typed numbers)
│  ├─ profile.ts        # the person, sections, goals, cycle, quits — defaults, limits, read back safely
│  ├─ plan.ts           # the calorie plan: Mifflin–St Jeor, activity factors, eat by goal, macroTargets, pace
│  ├─ presets.ts        # the habits the setup suggests, and which to offer and tick
│  ├─ picture.ts        # a picture someone adds: fitWithin (the size kept), coverCrop (the thumb)
│  └─ *.test.ts
├─ cloud/               # the record in Supabase: config, supabase (the client), auth (sign-in, sign-up,
│                       #   TOTP, sign-out), crypto (end-to-end: keys, sealing, the recovery key — tested),
│                       #   vault (the data key: wrapped, opened, kept on the device), record (sealed rows,
│                       #   read paged, written by difference), mirror (what the server holds; echoes;
│                       #   replaceEqualDeep — pure, tested), sync (the writer, Realtime, save status),
│                       #   open (first read), pictures (the bucket, sealed)
├─ db/                  # rows.ts (state ⇄ tables, diffRows — pure, tested), client.ts, boot.ts
├─ store/               # Zustand store (persisted) + seed data, sample/start over, legacyPrefs,
│                       #   normalize (a record read back made whole; the db and cloud code import it,
│                       #   not the store)
├─ i18n/                # en.ts (every string), index.ts (useI18n, i18n, t, tn), i18n.test.ts
├─ lib/                 # platform.ts (every Tauri call), motion.ts, bell (a meditation's, made in Web Audio),
│                       #   openFoodFacts (packaged foods, searched online, spaced out),
│                       #   ownBackgrounds (Study pictures one adds: the account's bucket, or IndexedDB),
│                       #   deviceStore (one device's small things: storage, or memory with an account),
│                       #   devicePrefs (old device choices, read once), usePhone (below `md`),
│                       #   timerPref, studyBgPref, themePref (views over `prefs`), useMinute, toast,
│                       #   haptics (a vibration, the browser's or the phone's), android (every Capacitor call),
│                       #   loadOnce (a chunk read once, and read again if it failed)
└─ styles/              # index.css (system), fonts.css (GT Standard faces), tokens.test.ts
```

## Rules

1. **Scope is Today plus the sections** — Meditation, Study, Gym, Calories, Mood, Cycle, Quit — as header tabs (`navFor(sections)`), plus panels. A
   page beyond these needs a conversation first. Navigation is state in `App`, not a
   router (no dependency for it).
2. **UI language is English**, short and plain. No decorative labels, no needless
   subtitles, no quotes. No interface text is written in a component — it is a key in
   `src/i18n/en.ts` (see _Interface text_).
3. **Code, variables, and commit messages are English.**
4. **Domain logic is pure functions** in `src/domain`, independent of React and the DB,
   tested with Vitest. The habit calculations are ported 1:1 from the original prototype
   (`aura-design.html`, in git history)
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
   (`scale.0`–`scale.5` in `en.ts`) and every card states its figure in words as well.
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
12. **`backdrop-filter` only on a few small, still elements — never on anything sticky or
    full-width.** It was once on the header, the panel scrim, every stepper button and
    every card's edit button: about fourteen layers, one of them a sticky 12px blur
    re-blurring the page on every scroll frame. That measured **119 ms average frame time,
    380 ms at worst, 6 dropped**; removing it gave 7 ms and none dropped. The rule is about sticky and full-viewport, not about the property.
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
    the one chart still on the old approach. **The body map's figures** are on their own
    layer too, with `contain: paint`: a few hundred muscle paths were re-rastered on every
    repaint of the Gym hero, and switching light and dark there measured about 300 ms of
    GPU work against 140 ms without (the cost of the page with no map at all).
16. **Every design passes the audit below before it ships.** See _Design checks_.
17. **`html` holds `scrollbar-gutter: stable`.** A panel locks `body` overflow, which took
    the scrollbar away and let the page widen by 11px — everything slid left on open and
    snapped back on close. Reserving the gutter always means locking scroll changes
    nothing. Do not remove it, and do not "fix" a shift with padding instead.

## Design checks

A full audit of every page (sample and empty data, at 1440, 1024 and 768 wide) against
WCAG 2.2 AA and the usual heuristics found secondary text failing contrast everywhere,
keyboard focus invisible on primary buttons, a 23px target, a grid
clipped at 768px, inconsistent card radii, and one-press deletes. All fixed; these are the
rules that keep them fixed:

- **Contrast is tested.** `styles/tokens.test.ts` reads the neutrals from `index.css` and
  fails if any text token (`ink` … `ink-4`) drops under 4.5:1 on `canvas`, `surface` or
  `surface-sunken`, in either theme, or if a ramp step's `on` colour does. Change a grey,
  run `pnpm test`. Text on a photograph is measured by hand (see Photography). It also
  fails if a component writes the fill red as text (`text-danger`): red words take
  `danger-text`. A field's error was in the fill red, 3.3:1 at night. The error toast's
  icon is the one exception (on the action surface). A red text class beside a variant's
  own ink does nothing: Tailwind writes the reds before the inks, so the ink wins.
- **Focus always shows.** The `:focus-visible` halo is `!important`: a shadow utility or an
  inline box-shadow used to replace it silently. Text fields keep their own hairline.
- **Targets are at least 24×24px** (WCAG 2.5.8). Icon buttons are `h-8 w-8` or larger.
- **One `h1` per page**; cards take `title-md`, sections `title-lg`.
- **Cards are `rounded-md` with `p-6 md:p-7`**; heroes are `rounded-lg`. Grid gaps are
  `gap-5`, page sections `space-y-section`.
- **Nothing scrolls sideways at 768px.** A wide grid shows fewer columns instead.
- **A box that scrolls inside a card shows that it does** (`.scroll-inset`: a slim rail and
  thumb, clipped inside a transparent border so they sit on any card, the gutter kept so
  rows never move). The meal lists, the set tables, the past cycles, the lift
  sessions and the copies all wear it. They used `no-scrollbar` or the page's own bar;
  hidden, the owner asked how anyone would know a fifth food was there. A strip that
  scrolls sideways (the tabs, the lift pills) keeps `no-scrollbar`. Playwright's headless
  Chromium hides every scrollbar unless `--hide-scrollbars` is left out of its arguments.
- **Destructive actions ask once** — `ConfirmButton`: the first press arms it in red, the
  second does it (and disarms it — a button that outlives its action, like a slip, would
  otherwise do it twice), and it disarms after four seconds. Its `icon` is the glyph in
  both states, the bin unless given: a slip or a restore deletes nothing. Removing a single
  set does not ask. `plain` starts it as an ordinary button (going back to a copy loses
  nothing for good); it still arms in red.
- **Start over asks more than once** (`DangerZone`, the owner's request, October 2026): it
  removes everything, so it sits alone at the foot of Settings under a red **Danger zone**
  heading, in a red-edged box laid out as GitHub's (what it does on the left, a red-worded
  Start over on the right, `dangerQuiet`, filling red under the pointer). Start over opens,
  below a divider in the box, the sentence to type (`I want to delete my data`), a box for
  it, Cancel, and Yes, start over, which stays off until the sentence matches exactly
  (spaces aside). **It opens as one movement**: the confirmation unfolds (height and
  opacity on `smooth`) and on every frame the sheet scrolls just enough to keep the box's
  foot in view (`follow`, Motion's `onUpdate`), so the two move together; the field takes
  focus with `preventScroll`. A spring, then the focus jumping the sheet, then a late
  smooth scroll read as laggy to the owner; appearing at once with no unfolding read as
  lifeless. Cancel folds it back. Red words take `danger-text` (a CSS variable, lighter at night,
  held to 4.5:1 in `tokens.test.ts`): the fill red as text on the night surface is about
  3:1.
- **`Button` and `IconButton` default to `type="button"`.** Inside a form the browser's
  default is submit, which made Cancel save and a dismissed name create a day.

The page audit itself is a Playwright script run from a scratch directory — Playwright
is not a project dependency. It walks every text node for contrast, every control for
size and a name, checks overflow and headings, and tabs through each page for focus.

## Design system

`tailwind.config.ts` is the single source. Do not hard-code a colour, size, radius, or
duration that is not in it.

Every neutral (canvas, surfaces, ink, action, `on-action`) is a CSS variable holding an
RGB triplet, defined in `index.css` and read as `rgb(var(--c-…) / <alpha-value>)` (the
four surfaces times `--a-surface` as well, which only `.glass` sets: the Study page over its
picture). That is
what dark mode is: `App` sets `data-theme="night"` on `<html>`, and the same components —
cards, steppers, sheets, the header — invert with it.
So: text on `bg-action` is `text-on-action`, never `text-white`; an SVG fill that should
follow ink uses `style={{ stopColor: 'rgb(var(--c-ink))' }}`. A white pane over a photograph
— a habit's Mark done — is white in both themes, so its text is
`text-on-white` (defined once, never redefined at night), not `text-ink`: at night ink is
bone-white, and Mark done read white on white.

### Typography — GT Standard

An optical-size superfamily, declared in `src/styles/fonts.css`. The optical size carries
the hierarchy, not weight alone.

| Face             | Tailwind       | Used for                               |
| ---------------- | -------------- | -------------------------------------- |
| GT Standard L    | `font-display` | the one display headline per screen    |
| GT Standard M    | `font-sans`    | titles, body, navigation — the default |
| GT Standard S    | `font-ui`      | labels, metadata, buttons              |
| GT Standard Mono | `font-mono`    | the data folder's path in Settings     |

Only `label` and `label-strong` are ever uppercase. The Gym page once had its own
compressed black display face for a "bodybuilder" look; the owner found it unreadable and
it was removed. The night page uses the same faces as every other page — it is dark, not
loud. Numbers take `.figure` — proportional
with tabular figures locked on, so columns align without the monospace comma gap.

Every GT face carries `unicode-range: U+0000-00BF, U+00D7, U+00F7, U+2010-2027,
U+2030-205E`. The trial cuts draw accented letters without their accents — `ł` as `l`, and
`ü ö ç` as `u o c` — and a _wrong_ glyph never triggers fallback the way a missing one does;
the range sends every accented letter to Open Sans. The interface is English, so that only
ever touches what a person types — a name, a habit. One typeface otherwise: Inter, added
for Turkish, left with it.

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
- **`scale.0`–`scale.5`** is the ramp, defined in `domain/scale.ts`. `bandOf(ratio)` maps
  progress to a band: 0 is untouched, 5 is only ever a finished goal. It colours the habit
  bars, the day header and a subject's completion bar — each is progress toward a count or
  a set.  The day rating (1–5) wears `scale.1`–`scale.5` and
  always carries its word (`rating.1`–`rating.5`). Everything else is ink on purpose: the focus
  timer and its week, the weight, steps and calories cards, meditation, lift progress. Those are totals, records and effort, not progress toward a goal,
  and lending them the ramp would make its one sentence untrue. A heavier bench is a
  signed number (`+12.5 kg`), not a green one. Step 1 was deepened to `#c4473f` so white
  text on it clears 4.5:1, and step 4 takes dark text — white on that green was 3:1.
  **One exception, the owner's call:** in `RatingPicker`, in the mood week on Today, and
  on a journal entry on Mood (the word alone there: "2 Poor" said it twice),
  a rating's number (and the picker's word) is always white, on every colour, with a soft
  text shadow — dark text on some and white on others read as inconsistent. White on the
  orange and yellow steps is under 3:1 on its own; the shadow is what carries it. The mood
  week's numbers stay their small size: enlarging them to pass as large text was tried and
  the owner rejected it outright. Everywhere else the `on` colours still apply.
- **Night** (`data-theme="night"`) is the same warm neutrals inverted. Still achromatic. The
  Gym page was night-dark in either mode until September 2026; the owner wanted it to
  follow the mode, so no page has a theme of its own any more (its hero is a photograph
  under a dark scrim, which reads the same in both).
- **Dark mode** (`lib/themePref.ts`: Light · Dark · System, default System) is the night
  theme on every page, the Gym included. It is set in Settings and by the
  sun/moon button in the header (which, from System, flips to the opposite of what shows).
  `main.tsx` applies it before the first render so a dark window never opens white. Changing
  the mode is the one theme switch made with a page on screen, so it runs inside
  `document.startViewTransition` (a cross-fade) where the webview has it. **While it switches,
  every CSS transition is held** (`theme-switching` on `<html>`, lifted a frame after the
  view transition finishes): each button, card and field easing to its new colour at once
  repainted the whole page on every frame, and the owner felt every page stall. Today's
  switch measured 255 ms of GPU work, 62 ms with the hold. The sheet scrim has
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
(`Fold`, `components/ui`) and takes the rule above it; deleting the last one folds the list
while the empty state opens. **The Study topics fold the same way** (the owner: a topic
added or removed landed or vanished at once): a topic, a new subject with its first topic,
the subject chips when a second subject comes, and the empty line each open from nothing and
fold to nothing, so the card grows and shrinks over the spring (measured: some 35 heights,
no step over 4px). A fold's spacing is padding on its inner box, never a margin between
folds, which would stay behind at nought; a row's rule is inside it too. Rows were
`popLayout` with a full `layout`: popped out of flow at once, so the card under them jumped. `AutoHeight` and `Fold` clip only while they move, so a focus
halo at their edge is never cut off.

**Charts redraw, they do not re-cut.** A finished pomodoro or a new weigh-in moves a curve,
and swapping the shape between two frames reads as a glitch. Both charts animate their `d`
through `motion.path`. Motion does this by interpolating every number inside the string,
which only holds while the path keeps the **same commands in the same order** — so each
path is keyed on its point count, and a change that adds or removes a point re-mounts
instead of tweening nonsense. Figures that jump by a whole session go through
`AnimatedNumber`, which skips the count for small changes and only animates a real jump.

### Components

`Button` / `IconButton` (variants for paper, `onDark` for a darkened hero, `onPhoto` and
`onPhotoSolid` for a picture kept bright; loading and disabled; `type="button"` unless told),
`ErrorBoundary` (around the app in `main.tsx`: a screen that throws shows a line and Reload, never a white page), `ConfirmButton` (two-step destructive action; each state pops in where the other was, and
its `className` places the wrapper — reveal it on `focus-within`), `Panel` (the top-right
sheet: focus trap, Escape, animated exit via `AnimatePresence`; `dismissible={false}` for
a sheet that must be finished, `wide` for writing), `Stepper` (hold to repeat, click to
type, `onSubmit` fires on Enter — **never a native number spinner**; the typed field takes
digits only — no minus, no letters, and decimals only as many as the value keeps
(`decimals`, from the step by default: whole steps, calories and reps, one decimal for a
weight) — `numberDraft` filters the typing, `numberFrom` rounds and holds the range), `Select` (the
dropdown: portalled popover, grouped options, keyboard, never a native `<select>`),
`Field` / `TextInput` / `TextArea` / `Segmented` (`onPhoto` over a picture), `AnimatedNumber`, `AutoHeight` (a box
whose height follows its content with a spring), `Fold` (opens from nothing and folds back,
as a list's row or a block; `as="li"`, `position`), `SettingRow`, `Toast`, `Icon`.
Compose these rather than restyling an element inline.

A child of `<AnimatePresence mode="popLayout">` must forward its ref (Motion measures the
element it pops); a plain function component there logs a warning and breaks the pop.

Zustand v5: a selector must not build a new object or array (`s.x[k] ?? []`) — that is a
new snapshot every call and an infinite render loop. Select the map, derive outside.

One icon family throughout: Material Symbols Outlined, `wght 350`, sized per use. **The
font holds only the icons the code names** (October 2026): the whole font was 3.8 MB of a
4.1 MB font load and `font-display: block`, so no icon showed until all of it was read.
`pnpm icons` (`scripts/icons.mjs`) collects every string in `src` that is an icon's current
name, has Google Fonts cut the font to those at the axes the app sets (FILL 0–1, weight
350–400, grade 0, size 24), and writes `src/assets/fonts/material-symbols-outlined.woff2`
with its list beside it; `styles/icons.css` holds the package's own rules, pointed at it. A
new icon needs `pnpm icons`, and `styles/icons.test.ts` fails until it is run. Use the
current name: the old ones the whole font still drew (`restore`, `vibration`) are not in the
cut and show as words; they are `history` and `mobile_vibrate`.

## Photography

- Sources live in `images/`, are never shipped, and are matched to categories by file name
  (aliases in `scripts/optimize-images.ps1`). `pnpm images` downscales and compresses them
  into `src/assets/backgrounds/`, in four sizes: `heroes/` at 1920, `categories/` at 1000
  for the cards, `thumbs/` at 128 for the picker, and `strips/` — the heroes cut to an 8:1
  band for the strip on Today, since it is never taller than ~180px and the full 3:2 frame
  would decode several times the pixels it draws. `-Aspect` crops a band rather than
  squashing, and `$StripFocus` says where in each frame to take it from: the night photo's
  peaks sit in its lower third, so a centre crop left them jammed against the bottom edge.
  The crop is deliberately no tighter than 5:1 — crop harder and `object-cover` trims the
  sides again at render time, with nothing left either side of the subject to give. A fifth
  set, `quits/`, is the Quit sheet's photos (`images/quit-<kind>.jpg`) at 320px cut to 4:3
  (`$QuitFocus` says where a tall one's subject is), and `quit-cards/`, the same at 960px
  for the back of a card on the Quit page. Then the Study page's backgrounds:
  every `images/study-<n>` becomes `study/` at up to 1920px (a frame taller than square
  would be cut to one; a wide one is kept whole, since the page is never taller than it is
  wide) and `study-thumbs/` at 360px, 4:3, for the picker. **The script turns a picture the
  way its EXIF says** (System.Drawing does not, a browser does): four of the backgrounds
  were landscape frames stored on their side, and came out cut and sideways. A JPEG kept at
  its own size and frame, and not turned, is copied rather than encoded again when encoding
  would only make it larger.
  The script takes `-SourceDir` and
  `-OutDir`; `$PSScriptRoot` is empty when pnpm invokes it, so pass them if it fails.
- Every key in `CATEGORIES` has an image; a missing one falls back to `default`, as does a
  category an older record holds and the app no longer has.
  The habit form's picture grid is five across on a phone and eight from `sm`, and offers the pictures that tie a habit to something first (`TIED`: studying, strength, walking, journal, meditation), then the rest. **Picking the walking picture makes the habit a count in `steps`** (target 10,000; the owner, October 2026), which is what links it to the Gym's steps, and the preview says so ("Linked to your steps on the Gym page"). Only the press does it: opening a habit leaves its unit alone.
- **The welcome** (`Intro`) has one photograph, optional: `images/welcome.jpg` (or
  `intro`/`cover`) becomes `welcome/` at 1920. It fills the left half of the window at full
  height, so it is cropped to a portrait-ish frame: a subject in the middle third survives.
  Until there is one, the welcome borrows the daytime hero (the lake cabin), held at
  `72% 60%` so the cabin stays in frame (`welcomePhoto`). No text is set over it.
- Legibility is non-negotiable: each card photo sits under an upward scrim and is
  desaturated while the goal is open. Text on a card must clear 4.5:1 — check it.
- The time-of-day photographs appear behind the meditation strip on Today and follow the
  clock (`stripImage(timeOfDay(now))`). The Meditation hero is the meditation habit's own
  photo, in colour, cut to a 2.4:1 band at 1920 (`meditation/`, `meditationHero`), under a
  scrim darker on the left where the words are; the hero is at least 320px tall from `md`,
  or the sitting figure loses its head. The Gym hero uses the strength photo in black and white. **The Calories
  hero is in colour, with a photograph of its own** (`images/calories.jpeg`, a table from
  above, the owner's pick; `calories/` at 1920 cut to a 2.4:1 band a little below the
  middle, `caloriesHero`, falling back to the nutrition photo, which a food habit's card
  keeps). It was the nutrition photo in grey, so darkened the owner found the page without
  a colour anywhere; its scrim now runs from 74% on the left, where the words are, to 30%
  on the right, and every word still clears 4.5:1 (lowest 6.0).
- See [images/README.md](images/README.md) for the category list and the style brief.

## Data model

The schema is `src-tauri/migrations/0001_init.sql`, one table per kind of entry: `habits`
(with `per_week`, `archived`, `sort`), `habit_logs`, `focus_log`, `topics`, `meals`, `burns`, `weights`, `exercises`,
`programs`, `workouts` (exercises as JSON), `days`, and `meta`
for the single values (since, activeTopic, workoutDraft, sample). Lists that keep an order
carry `sort`. A new column or table is a new numbered migration, never an edit to 0001.
`0002_personal.sql` adds `cycle_log`, `quits` and `quit_resets`; the person (`profile`),
`sections` and `goals` are `meta` rows. `0003_steps.sql` adds `steps` (one count a
day); `0004_quit_kind.sql` a quit's `kind`; `0005_meal_details.sql` a meal entry's
`protein`, `fat`, `carbs`, `grams`, `portion`, `food` and `slot` (October 2026; each its
own migration, so one that has run is never edited to add the next); `0006_meditation.sql`
`meditation_log` (one total a day). **0001 to 0006 were rewritten once, in December 2026**, at
the owner's word, when no file was left to open: a migration that has run is checked by its
hash, so an `aura.db` from before then does not open (a saved copy still can, through Go back
to a copy, which runs none), and it is not to be done again. The two Supabase migrations that say `select 1` are kept for their version numbers,
which the project has on record. The `prefs` meta row holds the choices that follow the person. **A file that has run a migration cannot be
opened by a build that does not know it** (sqlx `VersionMissing`): never run an older
installer over a newer record — which is why development has its own identifier.

**The record is a SQLite file** — `aura.db` in the app's config folder (on Windows
`%APPDATA%\com.aura.desktop`), not the WebView's `localStorage`, which a cleared cache or a
reinstalled WebView could take with it. Nothing to install: the SQL plugin compiles SQLite
into the program.

- The app still works on one in-memory `AppState` (the Zustand store, same actions as
  ever). `db/boot.ts` loads it **before the first render**; `db/client.ts` writes it back
  a quarter-second after each change settles. `diffRows` (`db/rows.ts`, pure and tested)
  compares by reference — the store is immutable — so only the slices and days that
  changed become upserts and deletes. Writes are batched per table and idempotent; a
  failed flush is sent again — by itself 2, 4, 8, 16 and 32 s later, then on the next
  change — and while it fails a sticky error toast (`toast.stuck`) says so. **A row holding
  NaN or Infinity is never written** (`writable` in `rows.ts`, logged instead): it would go
  as NULL into a NOT NULL column, and since a failed write is sent again whole, it held back
  every save after it, to the file and to the account alike. If the record
  cannot be loaded at all (tried twice), the app still opens and a sticky toast says
  nothing will be saved.
- **Nothing serialises the record per change.** Under Tauri `persist` gets a bare no-op
  `PersistStorage`, never `createJSONStorage` around one: that wrapper runs
  `JSON.stringify` over the whole record on every `set`, even when the storage discards it.
- **The first run on SQLite imports** what earlier versions kept in
  `localStorage['aura.data']`, and keeps that copy as `aura.data.backup` instead of
  deleting it.
- **One writer.** Only the main window writes the database, and only one copy of the app
  runs (`tauri-plugin-single-instance`: a second launch shows the first one's window).
  There is one window; its capability (`capabilities/main.json`) is SQL and
  the core defaults.
- **Backups**: once a day — checked on start and then hourly, since the app lives in the
  tray for days — the WAL is checkpointed and `backup_db` (a Rust command, std only)
  copies the file to `backups/aura-<weekday>.db` — seven rotating days. The record itself
  keeps everything from the first day; only these copies rotate, and each holds the whole
  history. The Settings text says so — "the last seven are kept" once read as seven days
  of data. Settings says when the last one was made.
- **Your data** (`features/settings/DataSection`, at the foot of Settings just above the
  Danger zone, where the owner wanted it; and the easiest part of the app, October 2026). A line on where the record is and
  when it was last copied, then three wide rows, the one place Settings has cards: **Save a
  copy**, **Go back to a copy**, **Open a copy from a file**; and Open the data folder
  (the path is its tooltip). Rust commands, std only, callable from the main window only
  (`main_only`):
  - **Save a copy** — WAL checkpoint, then `Documents\Aura\aura-<day>.db` (`export_copy`),
    outside the app's folders, so it survives an uninstall with its data and can be carried
    to another computer. The line under the rows names the file, with Show. **A copy never
    replaces another**: a second one that day is `aura-<day>-2.db`, and so on. It used to
    overwrite, so Start over's own copy replaced one saved by hand that morning.
  - **A blank record is never copied by itself, restored, or kept** (`isBlankRecord` in
    `domain/record.ts`: no setup, no name, nothing entered on any page). The first start of
    a fresh install made its daily copy at once, before the setup; the owner later went
    back to it by mistake and the app opened on the setup as if everything were gone. Now
    the daily copy waits until there is something to copy (the hourly check makes it),
    Start over on a blank record saves no copy, going back to a blank copy says it is empty
    and changes nothing, and restoring over a blank record does not overwrite the
    before-restore copy with it (and offers no Undo). A copy deleted after the list was
    opened says it could not be found, and drops out of the list.
  - **Go back to a copy** lists the daily backups and the saved ones by day and time and
    where they came from (`list_copies`, names checked against `aura-[A-Za-z0-9-]+.db`, so
    no path can be passed in); Restore asks once. **Open a copy from a file** takes any
    `.db` through the system's file dialog (a plain hidden `<input type="file">`, no dialog
    plugin); its bytes go over as the request body (`stage_file`), never a path.
  - **A restore never swaps the file under the running app, and never restarts it.** It
    did: the database was closed, the copy put in place and the app restarted. Under
    `pnpm app` the restart ended the dev command, the new window showed "can't reach this
    page", and the orphaned `aura.exe` held the single-instance lock, so the app would not
    open again until it was killed. Now (`restoreRecord` in `db/client.ts`) the copy is
    laid out as `restore.db` (`stage_copy` / `stage_file`), read through the SQL plugin —
    a table it lacks reads empty, so an old copy comes back through `normalizeState` like
    any old record — and closed **by name** (`close()` with no name closes every pool, the
    record's too), then removed (`drop_stage`). Only an Aura record goes further: the
    record as it is is kept as `backups/aura-before-restore.db` (`keep_before_restore`;
    nothing changes if that fails), the copy becomes the store's state and the writer
    writes the difference. The pages simply change. The line under the rows says what was
    restored, with **Undo** (going back to the before-restore copy). A `CopyInfo` carries
    `bytes` (its size), so a picked file is told apart by `file`, not `bytes` — that once
    sent every listed copy down the file path and called it "not an Aura copy".
  - Yesterday's required journal does not take Settings' place (a restored copy can leave
    yesterday open, and the sheet took the Undo with it); it asks once Settings closes, and
    a required sheet whose day is no longer pending closes by itself.
- **Start over** (it replaced "Delete everything"; confirmed by typing a sentence, see
  _Design checks_): exports a copy first — and removes
  nothing if that fails — then wipes the record, the person included (so the first-run
  setup comes back), and the plain-text copies outside the database
  (`forgetLocalCopies`: the sample stash, the pre-SQLite `aura.data.backup`, journal
  drafts). A journal draft is kept only while it differs from the saved entry.
- **Sample data can no longer be loaded** (Load sample data was removed at the owner's
  request, October 2026; `?sample` in development still loads it). A record an earlier
  version left showing the sample still gets the Sample data row: **Restore my data** when
  its stash is there, else **Clear sample data**, which asks twice and, in the desktop app,
  exports a copy first, as Start over does. The flag alone cannot tell sample data from a
  person's own entries made on top of it, which is why clearing it never goes without a
  copy.
- **Uninstalling** keeps `%APPDATA%\com.aura.desktop` unless the NSIS uninstaller's "Delete
  the application data" box is ticked (then it and `%LOCALAPPDATA%\com.aura.desktop` go).
  Reinstalling or updating reuses the record.
- **In a browser** (`pnpm dev`, the tests, the audit) there is no database: the store keeps
  zustand's `persist` to `localStorage`, and a second tab follows the first. Under Tauri
  the `persist` storage is a no-op.

`normalizeState` fills every missing field on read — from a database written by an older
version as much as from an old save. A fresh install starts empty.

Added after `v: 3`, all additive: `burned`, `topics`,
`activeTopic`, `exercises` (seeded from `EXERCISE_LIBRARY`; an older list gets new library
entries through `mergeLibrary`), `programs` (saved plans: a name and an exercise list),
`workouts` (`[{ id, date, name, exercises: [{ exerciseId, sets: [{ kg, reps }] }], savedAt }]`),
`workoutDraft` (the workout being entered, or null), `days`
(`days[dateKey] = { rating 1–5, text, closedAt }`) and `since` (the first day the app ran).

`lifts` is **no longer stored**. It was `lifts[dateKey] = [{ exerciseId, sets, reps, kg }]`,
written set by set; `normalizeState` turns an old save's `lifts` into one saved workout per
day (`workoutsFromLifts`). The `LiftMap` shape lives on as a view — `liftsOf(workouts)` —
because progress, the week and the hero all read it.

`perWeek` and `archived` on a habit were added in September 2026, both additive.

**What an account from before holds of the section Meditation replaced** is neither read nor
written, and not deleted by itself: its rows open to a table the app does not know
(`UnknownRowError`, `isKnownRow`), are set aside by name and left where they are. **Start over removes them** with everything
else (`clearLeftovers` in `db/client.ts`, `forgetLeftovers` in `cloud/sync.ts`), and
removes nothing at all if that fails.

`step` is how much one press adds when logging, and it comes from the unit preset in
`domain/units.ts` — **the form never asks for it.** A field called "Step" sitting under a
unit called "steps" read like a second unit had been picked. A unit with no preset steps
by 1.

`time` is one unit, not "minutes" and "hours". It is **stored in minutes** and always
displayed through `formatDuration` — `45m`, `1h 30m`, `6h` — including inside `Stepper`,
which takes a `format` for the display and an `editUnit` (`min`) for the raw field.
Anything comparing against it goes through `isTimeUnit`, which is case-insensitive.

`focus[dateKey] = minutes`, `meals[dateKey] = [{id,
label, kcal}]` and `weights[dateKey] = kg` were all added after `v: 3` shipped. Each is
additive, so the version has not moved — a backup written without one reads back empty
rather than failing.

**What is personal is in the record; what is about this machine is not.** The person
(`profile`: first and last name, and from the setup sex, birth year, height, activity,
goal, target weight, `setupDone`), the `sections` in use and the calorie `goals`
are in `AppState`, checked by `domain/profile.ts` on every read and set, so
a backup or an exported copy carries all of it. They used to be device preferences
(`lib/profilePref.ts`, `lib/dailyPref.ts`); the first start on this version brings them over
where the record has none (`store/legacyPrefs.ts`), and those modules now only serve that.
The "welcome seen" flag went with the Welcome sheet; `profile.setupDone` is what is asked.
The phase lengths, the theme, the Study picture, and a meditation's length, bell and
vibration are **in the record too** (`prefs`, October 2026, `domain/prefs.ts`):
they were each device's own, in `localStorage`; the first start on this version takes what
a device had where the record has nothing (`withDevicePrefs`, `lib/devicePrefs.ts`) and
removes it from the device. `lib/themePref`, `timerPref` and `studyBgPref`
keep their old shape as views over the record.

**Meditation, calories, weight and lifts are logs, not habits.** No ramp, no
streak, no colour, and nothing turns red when a target is passed — going over is
information, and the judgement is the user's.

**Calories have one goal, to eat** (`goals.eat`), set by the plan and by Goal on the
Calories hero (`CalorieGoalPanel`), split
into grams of protein, carbohydrate and fat (`macroTargets` in `plan.ts`: protein by body
weight and goal, 1.6–2 g a kilo, a quarter of the calories without a weight, never over
35%; fat 28%; carbohydrate the rest). **Calories burned are not counted any more** (the
owner's call, October 2026: what a day burns cannot be known well enough to plan against).
The burn goal, the Activity card and its timed activities are gone from every screen; an
older record's `burned` and `goals.burn` stay in it, unshown, as nothing recorded is
deleted. Eating is a goal to reach, not an allowance (`kcalGoal`: filled, to go, over), and
the bars are ink, not the ramp. One entry is 1–5,000 kcal, whole (`KCAL_ENTRY_LIMITS`).
Today's card shows what was eaten, its bar, and the day's grams when any are known (a day
of quick adds shows the goal instead: "P 0 g" would be untrue).

**The Calories page is a food diary** (`features/calories`; the owner wanted it to work
like FatSecret, October 2026). A photo hero: eaten against the goal, to go or over, a bar
each for protein, carbs and fat against their grams, Goal (its one button: food is added
from a meal's card, and an Add food here too was removed as one too many), and a line with
the goal, the weight and the week's average. Then a card per meal — Breakfast, Lunch, Dinner,
Snacks (`MEAL_SLOTS`; an older entry with none sits under Snacks) — each with its calories
and grams, its foods (name, measure, grams, kcal; remove on hover) and its own add; then
the week (a bar per day against the dashed goal). **Every meal's list is four foods tall**
(`FOOD_BOX`, 4 × 56px), as the Gym's set tables are three sets tall: it was only capped,
so each card grew with every food and the one beside it with it, and the owner wanted
them fixed. A fifth scrolls inside the box, which follows a new food down, with a fade at
its foot while there is more; an empty meal holds the place with a dashed Add food.

- **Add food** (`FoodPanel`, a wide sheet): the meal on a segmented control (the meal whose
  card it was opened from), a search, and with nothing typed, foods eaten lately to add
  again in one press (`recentEntries`) and a quick add of calories alone. A food is chosen,
  then its amount: a measure ("1 egg (50 g)", "1 cup") times a count in halves, or grams;
  calories and grams follow as it changes (`amountOf`), and the sheet stays open for the
  next food.
- **The foods kept in the app** are the USDA's FoodData Central, public domain: SR Legacy
  (about 7,800 foods as bought) and the FNDDS survey foods (about 5,400 as eaten), with
  their household measures. `pnpm foods` downloads the two CSV sets, opens them with `tar`
  and writes `src/assets/foods.json` (1.5 MB: per food its id, name, per-100 g kcal and
  macros, up to four measures). It is its own chunk, read and indexed once the page is idle
  (`preloadFoods`), never as the sheet opens — that would be a stall in the slide.
  `searchFoods` takes every word as the start of a word, in any order, and puts first a name
  whose first part is what was typed ("Egg, whole…" for "egg"), then the shorter, plainer
  names.
- **Packaged products** come from **Open Food Facts** (open data, ODbL), online, once the
  typing stops (`lib/openFoodFacts.ts`): its classic search, the one that sends CORS
  headers to an app's window (the newer search-a-licious does not), at most ten requests a
  minute from an address, so requests are queued at least 6.5 s apart and each answer is
  kept for the session. Only the search words go out. `foodFromOff` reads a product (kJ
  turned to kcal when that is all it gives; its serving becomes a measure). Offline, the
  sheet says so and the kept foods still answer.
- **Calories and the macros are drawn as icons** (`Nutrients.tsx`; the owner, October 2026):
  a flame for energy, an egg for protein, bread for carbs, a drop for fat. The amount's
  figures are a tile each, and a meal's and a food's grams in the meal cards are an icon and
  a figure each ("P 8 g · C 27 g · F 2 g" before). A food's figures per 100 g are not shown
  at all: they were a line, then chips, under its name, and the owner had them taken out;
  the measure and what it comes to say enough. Ink throughout, the word always there for a
  screen reader.
- **A food's sheet**: a back arrow before its name (Back sat beside Add at the foot, out of
  place), the measure and amount, what it comes to, then **Add to Lunch the width of the
  sheet** (`block`, `lg`: it was small at the right), then the vitamins and minerals.
- **Vitamins and minerals** (`domain/micros.ts`, `MicroList`): under a food's Add, what the
  amount chosen holds: vitamins A, C, D, E, K, B6, folate and B12; sodium, potassium,
  calcium, iron, magnesium and zinc; fibre, sugar and saturated fat, each with its share of
  the FDA's adult daily value (the figure on a Nutrition Facts label) and a thin ink bar;
  sugar has none (the 50 g is for added sugar). The kept foods' are in a file of their own,
  `src/assets/food-micros.json` (about 1 MB, written by `pnpm foods` beside `foods.json`),
  read once the page is idle after the foods or when a food is opened (`useMicros`), so the
  search list is no larger. A product from Open Food Facts brings its own (`microsFromOff`:
  its `_100g` figures are grams, turned into mg and µg; anything over 100 g in 100 is a slip
  and left out). Figures keep two decimals under one (`microText`): `num` keeps one, and B12's
  0.89 µg read 0.9. Not stored with the entry: a day's vitamins are not added up.
- **An entry** (`MealEntry`) keeps its name, kcal, grams of each macro, grams eaten, the
  measure words ("1.5 × 1 egg"), its source (`usda:<id>` / `off:<barcode>`) and its meal;
  `addMeal` checks each (grams to a tenth, never below zero, an unknown meal is Snacks, an
  unknown source is dropped).
- An older record gets the section from its Gym answer (`normalizeSections`); in the setup
  it is picked with the others, and kept, it asks for a goal about weight.

**Steps** (`domain/steps.ts`, `StepsCard` on Gym, September 2026): one count a day, typed
once off a phone and **set, not added to** (`setSteps`, whole, 0–100,000; zero clears the
day). A habit counted in `steps` reads it (`links.ts`), so the walk card and the Gym card
are the same number; its goal is the Gym card's goal (`stepsGoal`). Ink, a total. **Both
ways, always** (the owner, October 2026: Today showed 7,240 from the walk's own entry and
Gym showed nothing): the Gym card and the steps report read `useSteps()`, the counts with
a walk habit's own entry folded in where larger (`effectiveSteps`, the mirror of
`effectiveLogs`), and `setSteps`, from either card, clears every walk habit's own entry
for that day, so a lower count typed on Gym is not held up by an old one.

**A past day's steps or weight is entered afterwards** (October 2026; they could only be
typed for today, and the natural time to type yesterday's steps is the next morning). The
Steps and Weight cards on Gym do what the focus week does: the pencil (or, on Steps, a
press on a day's bar) opens `DayCorrection` (`components/ui`) for one of the last seven
days (`recentDays`: a rolling week, so Sunday can still be put right on Monday), the
stepper drafts, Save sets the day and says so, Cancel leaves it. Untouched, both cards are
as they were. A day with no weight starts from the reading before it. **Meals** go on a day
before through the Calories page itself, as a food diary does it: ‹ › beside the hero's
date (back to `since`, never past today), or a day pressed in the week, shows that day; its
meal cards, totals, removals and the food sheet (titled with the day) are that day's
(`addMeal`/`removeMeal` take a `dateKey`; never a day still to come). The page is on today
again at midnight, as every page is.

**Midnight.** Nothing is ever wiped: every log is keyed by date, so a new day simply starts
empty and yesterday stays under its own key. What has to happen at midnight is that the UI
notices — `App` keys the page on `view:dayKey` (`dayKey` ticks every minute), so the page
remounts when the date rolls over and the habit wall and every "today" figure
start the new day. The focus timer and a meditation are not in any page's state (see
_Study_, _Meditation_), so either carries on across midnight. Topics do not turn over (they stay
until removed), a quit counts one more day, and an open workout keeps its own date (the
editor names the day when it is not today; saved, it goes to that day). Checked October
2026 on a running browser clock set just past twelve: every tab opens on the new day,
yesterday's meals and rating are kept, and an unrated yesterday is asked for.
(Playwright's `clock.fastForward` across midnight left the page transition half done; that
is the fake clock firing every timer at once, not the app: use `setSystemTime` and let the
minute check run.)

**Name and greeting.** The first name (`profile.firstName`, used as typed, max 40) turns
Today's eyebrow into "Good morning, Kaan · Monday, 28 September" (`dayPart` in `domain/dates.ts`: morning
5–12, afternoon 12–17, evening otherwise — "good night" is a goodbye; the words are
`greet.*`). The name is asked by the first-run setup and can be changed in Settings.

**The first-run setup** (`features/setup/SetupFlow`, September 2026; it replaced the
Welcome sheet). A full window in place of the pages — no router — while
`profile.setupDone` is false: on a fresh install, after Start over, and once on a record
from before it (the name comes filled in). One question a step, and **nothing asked that
the answers make pointless** — in the owner's order (September 2026): name (under the
welcome), then **what will be used** (the sections), and from those: the **goal** only with
Gym or Calories — lose · stay · build muscle, and "none of these" only for the Gym alone,
since the Calories page is planned from a goal — then, for a goal about weight, the
**body** (sex, age, height) and the **activity** (five levels); then the plan and the suggested habits (without a weight goal,
just the habits). `stepsFor` makes the list from the answers; only later steps come or go,
so the step on screen never moves. There is no Skip.

- **The welcome comes first** (`features/setup/Intro`, the owner's request, October 2026),
  on the first run only, outside the step count: what Aura is and the promise it keeps.
  A photograph on the left half, and on paper on the right one headline ("A quiet place
  for your days."), a line, three points (Private · Works offline · Yours to keep) and
  Get started, which cross-fades into the name step. The words rise in one after another;
  the photograph only fades (rule 13). Changing details from Settings never shows it.
- **Nothing appears or vanishes in one frame.** Under a weight goal the goal step folds open
  (`Reveal`: height and opacity on `smooth`, in and out) the weight now, and — to lose or
  to build — the target and the weeks, which fade in and out where they stand when the
  goal changes. The step count follows the answers the same way (`Progress`): each segment
  is keyed on its step, one that comes grows in where it belongs (`flexGrow` and its margin)
  and one that goes shrinks away, and "Step 2 of 5" rolls to its new figure. Back never loses an
  answer, and **nothing is written until the last step**: the person, the calorie goals from
  the plan, the sections, the weight as today's reading (only if it is new) and the
  habits left ticked. Yesterday's required journal waits until the setup is through.

- **The plan** (`domain/plan.ts`, pure, tested): Mifflin–St Jeor at rest, times the usual
  activity factor (1.2 … 1.9) for the day; eat 500 under it to lose (never under the
  resting rate, nor 1,200 / 1,500), the same to stay, 300 over to build muscle; rounded
  to fifty, within the Settings limits, and split into protein, carbs and fat
  (`macroTargets`); the pace from 7,700 kcal a kilo, and the weeks to the target. No burn
  goal (see _Calories_). The screen says it is an estimate, not medical advice.
- **A target date** (`targetWeeks`, the owner's request): the goal step asks the weeks
  to the target weight, offered first at the usual pace (`usualWeeks`) with the date it
  lands on — the year added when it is not this one. The plan then asks the day for the
  kilos over those days (`askedChange`), rounded toward the goal so it is never slower
  than asked — but never more than 1,000 kcal under or 500 over (`MAX_DEFICIT`,
  `MAX_SURPLUS`), nor under the floor. A date too near is `limited`: the plan step says
  what it would take and how long the steady pace takes instead.
- **The buttons never move.** Back and Continue sit in a bar pinned to the bottom of the
  window, each at one width (Back keeps its place, unseen, on the first step). They used
  to follow the question, so each step moved them up or down, and Skip coming and going
  pushed Continue sideways — the owner asked for them fixed.
- **The answer cards press softly.** They span the column, and `.pressable`'s 3% scale
  moved their edges by twenty pixels — the owner found it slow and artificial. They
  change colour at once and spring their mark in (`snappy`); nothing shrinks.
- **Never the cycle for a man.** Choosing male hides the Cycle section in the flow and
  turns it off on saving; the store keeps it off while that stands (`setProfile`,
  `setSections`), and Settings does not offer it.
- **Suggested habits** (`domain/presets.ts`): walk, water, read, study (2h, fills from
  Study), train (3× a week, 4× when building muscle; fills from Gym), sleep, meditate,
  stretch, run (ticked when losing), journal (fills when the journal is written). Ordinary
  habits once added. One whose section is off, one already there by name, or one whose
  page an existing habit already
  reads is not offered — running the setup again adds nothing twice.
- **Settings → You** shows the details in a line and **Change details and plan**, which
  opens the same flow from the sections with a Close; its last step saves (goals included)
  and says so.

**Interface text** (`src/i18n`). The app is **English only** — Turkish and the language
choice were built in September 2026 and removed at the owner's request, with Inter, the
second typeface they needed. No library:

- Every piece of text the interface shows is a key in `en.ts` (`MessageKey`); `{name}` is
  filled from `vars`, a number there written with its grouping, and a counted message is
  a `.one`/`.other` pair. `i18n.test.ts` checks nothing is empty, the pairs, and the
  backslash in `Documents\\Aura`.
- In a component, `const tx = useI18n()` — `t`, `tn` (counted), `num`, `fixed`, `duration`,
  `longDate`, `shortDate`, `monthYear`, `day` (a weekday by `getDay()`). Outside React
  (toasts), `i18n()` or `t()`.
- **The domain formats, it does not word.** Sentences live in `en.ts`; the domain returns
  facts (`dayPart`, bands, ids) and the formatting helpers. An insight's
  `what` is the one phrase the domain words itself.
- **What is recorded stays as typed** — habit, topic and exercise names, units, the
  sample data. A leftover `aura.lang` preference is cleared once on start (`main.tsx`).
- **No em dash (—) in anything the interface shows** (the owner's call, October 2026):
  not in `en.ts`, not in the window title. A sentence that wanted one is two sentences, or
  takes a comma, a colon or brackets. A figure with no value shows an en dash (`'–'`).
  Comments and this file are not interface text.

**The day's close.** From 20:00 (`DAY_CLOSE_HOUR`) Today shows a rating card; picking a
rating opens the journal with it chosen. **The rating is all that closes a day** — writing
is up to the person; the 150-word minimum (and the 200-word aim and its bar) was removed at
the owner's request, and the word count is only a count. If yesterday was left open, a
sheet asks for it on start and **cannot be dismissed** (`pendingDay`) until it is rated — only yesterday, and never for a day
before `since`. The text being typed is kept as a draft in `localStorage` per day until
saved.

**Gym.** A workout is **entered, then saved** — the owner reversed the earlier "no session,
whatever is logged today is today's workout" design (September 2026) because every set
stayed editable forever. Still no rest timer. The page is three full-width parts: today's
workout card, Progress, then weight and steps side by side. The History list was removed at the
owner's request.

- **Add workout** asks _which workout_: saved plans (`programs`; the next in rotation is
  marked "Up next", `nextProgram`), templates not yet saved (`WORKOUT_TEMPLATES`: Upper,
  Lower, Push, Pull, Legs, Full body), or a typed name — the name of a plan or template
  opens that one. It opens a **draft** with the plan's exercises listed and **no sets**.
- The **draft** (`workoutDraft`) is persisted with the data, so a set typed at the gym
  survives a page change or a closed window. Nothing in it counts toward progress until
  it is saved; the hero does include it (the week, a new best, the body map), so it moves
  as sets are logged.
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
- **The hero says how training is going, not how much was lifted** (the owner, October
  2026: today's sets, today's kilos and the week's kilos read as meaningless). Ink like
  every total, the open workout included in all of it. **The week** against the plan
  (`weekPlan`): the strip, and a label that **names the habit the plan comes from**
  ("Train: 1 of 3 this week"; the owner could not tell what the 3 was), else "Trained 2
  days this week"; hovering a trained day names its workout. No line under the strip: "3
  more days to go this week" and its kin were removed at the owner's request. **New bests
  this week** (`newBests`): how many lifts went heavier than on any earlier day, and the
  first two by name. **Latest best** (`latestBest`): the weight, the lift and when; the
  owner liked this one. Not shown until there is a best ("– None yet" was removed). **This month**: days trained, against last month (`trainedDays`).
  A first session and a bodyweight set have nothing to beat. A count of weeks in a row on
  plan was tried and removed: it read 0 for weeks and said nothing.
- **The body map** (`BodyMap`, in the hero beside the day; the owner's request, October
  2026, after a muscle map in another app). A body from the front and the back, every
  muscle that was worked shaded green: **Today, Week or Month** (the calendar week and
  month; it was this week, 30 or 90 days, or ever). Its column is **one width, 340px**:
  it was `auto`, sized by the line naming the most-worked muscles, and every set logged
  lengthened that line and pushed the figures left. That line is now for screen readers
  only; each muscle names its sets on hover. The drawing is
  **MuscleMap by Melih Colpan (MIT)**, converted from its Swift source by `pnpm body`
  into `src/assets/body.json` (male and female, by `profile.sex`; the MIT notice travels in
  the JSON) and loaded only when the Gym page is; openGym, where the owner saw it, is AGPL,
  so nothing is taken from it. What each exercise works is listed by hand for the whole
  library (`EXERCISE_MUSCLES`, a test keeps it complete) and read from the name for one of
  your own; a set counts in full for a main muscle and half for a helping one. Shades are
  against the most-worked muscle of the period (three steps of the ramp's step-4 green —
  green on the owner's word, the ramp's green rather than a new hue).
- **The page arrives in steps.** Each section rises in after the one above (`rise` in
  `GymPage`), the exercise blocks cascade when the editor opens (one added later just
  arrives), and the card's three states — today, choosing, editing — cross-fade instead
  of cutting.

Exercises are added with a large dashed "+ Add exercise" button — never a dropdown; the
first version used one, it read as a text field and nobody found it — which opens a
search + muscle-filter picker, the pattern Hevy and Strong use. The library has at least
twenty exercises per muscle — barbell, dumbbell, cable and machine — and a test holds it
there. Your own exercises are created from the picker and join the library.

**Starting a workout must not stall the sheet.** A new workout with no exercises opens the
picker in the same moment the editor arrives, and the sheet's slide is driven on the main
thread, so any long render then is a stutter in it. The owner saw it stutter in; measured
at 4× CPU, two stalls of over 200 ms. Now (worst frame about 23 ms at full speed): the
picker's list (well over a hundred rows) is built once the sheet has all but arrived
(`Panel`'s `onOpened`, or 260 ms, in a transition) and fades in, with the search and the
filters there from the start; its rows are memoised; Progress, the weight and steps cards
are memoised in `GymPage`, since the page re-renders with every change to the open workout
and they do not read it; and each body-map figure is rebuilt only when a shade or a title
changes.

**Every `Panel` is portalled to `<body>`.** The exercise sheet is opened from inside the
workout card while the card is still sliding in, and a `fixed` box inside a transformed
ancestor is placed against that ancestor: the sheet and its scrim filled only the card,
then jumped to the whole window when the card came to rest, and the tabs above stayed
live. The picker's muscles are an even three-by-two grid with no All chip (Core sat alone
on a second row); no muscle picked is all of them, and pressing the picked one clears it.

**Leaving the Gym page lets go of the open workout** (the owner, October 2026): an edit
to a saved workout is dropped (the saved one stays), and a new workout with no sets is
discarded. A new workout with sets logged is kept, so nothing typed at the gym is lost to
a change of tab.

**Progress** spans the page and is **one height whatever the history holds**. Pick a
muscle (all six always shown; one with nothing trained is disabled and says so), then one
of its trained lifts from a strip of pills that scrolls sideways (a vertical wheel scrolls
it too); the chosen lift is charted with the heaviest weight per session, the best ever,
the change since the first, the session that moved the most in all (**Most volume**, sets ×
reps × kg), and every session in a box that scrolls inside itself. **No estimated 1RM**:
Epley's figure stood where Most volume is, and the owner found it meaningless and had it
removed from the app and the domain (October 2026). It used to
list every lift down the left side, so each new exercise made the card a row taller.
Changes are first-to-latest. A single session or a single weigh-in is drawn as a point
with its value, never an empty box.

**Meditation** (`domain/meditation.ts`, `features/meditation`, December 2026). Minutes sat,
one total a day (`meditation[dateKey]`, `meditation_log`). A log like focus time: ink, no
streak, no goal, nothing that turns red.

- **The strip on Today** (`MeditationStrip`): what was sat today, the last seven days as a
  line of dashes, **Begin** for the length last chosen, and an arrow to the page.
- **The page**: a photo hero with today's figure, the length (5, 10, 15, 20 or 30 minutes,
  `MEDITATION_LENGTHS`, kept in `prefs.meditationMinutes`) and Begin; then the last thirty
  days: the minutes in all, the days with any, the longest day, and a bar a day. The pencil,
  or a press on one of the last seven bars, puts a day right (`DayCorrection`, five minutes
  a press), for a sitting without the timer.
- **The meditation itself** (`MeditationSession`, portalled, over everything but toasts):
  the time left in a ring that closes, and behind it a disc that swells for four seconds
  and settles for six (`.breathe`, a CSS loop of `scale` alone, held still while paused).
  Pause, a cross to leave, and two switches: the bell and the vibration. The screen is kept
  awake (Wake Lock). The sitting holds a deadline, not a counter, as the focus timer does,
  and lives above the pages (`session.ts`, zustand in memory). **Leaving early keeps the
  whole minutes sat** and says so; running out rings, vibrates, and shows what was sat with
  Again and Close. Its minutes go to the day it began. While it fades out it shows the
  sitting it had (`kept` in `Screen`) and takes no press: read straight from the store, a
  tap during the fade once took a page down.
- **The bell** (`lib/bell.ts`) is made in Web Audio, four sine partials, no sound file. The
  first ring must come from a press (Begin); the audio is suspended once it has died away.
  The **vibration** (`lib/haptics.ts`, `prefs.haptics`) is 35 ms at the start and three
  pulses at the end; 8 ms was never felt on the owner's Xiaomi. Each switch gives one at
  once as it is turned on.
- **A meditation habit** (the Meditation photo) fills from the page (`links.ts`), and its
  stepper sets the day's minutes. **Both ways, always**, as steps are: the page, the strip
  and the report read `useMeditationMinutes()`, the minutes with a timed habit's own entry
  folded in where larger (`effectiveMeditation`), and `setMeditation` clears that entry for
  the day. A habit only ticked by hand says it was done, not for how long, so it adds no
  minutes and its tick stays.

**Cycle** (`domain/cycle.ts`, `features/cycle`, September 2026). A section like the others,
off by default: picked in the setup with the others (a man choosing it has it turned off
when the setup learns his sex), and not offered to a man by Settings — the store keeps it off for a man. Basic and a prediction — **no fertile
window or ovulation day**, which need more than a calendar. The log is one row per day
(`cycle_log`: flow 0–4 — none, spotting, light, medium, heavy — and symptom ids from
`SYMPTOMS`); a day with neither is not kept (`withDay`).

- **Periods** are runs of days with flow, bridging one day with nothing logged; a run is a
  period only with a light-or-heavier day, and starts on the first one — spotting alone
  never starts a period.
- **Averages** use the last six cycles, start to start, leaving out anything under 15 or
  over 60 days (a missed log, not a cycle); a period that may still be going is left out
  of the period average. With under two periods the cycle is the usual 28 days, and the
  page says so.
- **Now** (`cycleNow`): the cycle day, the period day while in one (the morning after the
  last logged day still counts, within the usual length), the next period, days to it, and
  days late. Late, the expected days move to today onward rather than stay in the past;
  more than 30 days late, the page says when the last period was instead, and the Today
  card asks for a log.
- **Achromatic**, like everything that is not progress: flow is ink at 30 / 60 / 90%,
  spotting a dot, expected days a dashed outline, each named in the legend and in every
  day's accessible name. The calendar shows three months (older ones behind an arrow);
  past days are picked to log them, days to come only show what is expected. It sits
  beside the day being logged only from `xl` up — a month is never narrower than seven
  32px days (`minmax(224px, 1fr)`), so narrower windows put the day below it.
- The Today card shows the cycle (or period) day, the week around today as the calendar
  draws it — a cycle is read forward — and when the next is due. The sample has three
  periods, with the section off as it is by default.
- The averages and the past cycles sit side by side at one height: the list is placed
  absolutely and scrolls inside the box the averages size, so no number of cycles grows
  the card.

**Quit** (`domain/quit.ts`, `features/quit`, September 2026). Things given up, each counted
in days from the day it stopped (`since`, a date: a quit is kept by the day, not the hour).
Off by default, and **only ever on its own tab** — never on Today, in the overview, in a
reminder or a toast off its page; a person meets it when they go looking.

- **A slip** (`slip`, `slipQuit`) asks twice (`ConfirmButton` with its own glyph, not the
  bin), keeps the run that ended as a `quit_resets` row and starts the count again today.
  On the first day too: a run of nought days is still a try (it once had no button there,
  and a relapse could not be marked). The longest run and the tries come from the kept
  runs; nothing is erased.
- **Saved** is the daily cost times every day of every run — money not spent in a run that
  ended was still not spent. **The currency** (`data.currency`, a `meta` row: TRY by
  default, or PLN, USD, EUR) is one for the record, chosen under the cost on the sheet;
  amounts go through `money` — `₺3,000`, `3,000 zł`, `$3,000`, whole units.
- **What it is** (`Quit.kind`, `QUIT_KINDS`; the owner's request, October 2026): the sheet
  opens on a grid of photo tiles — smoking, vaping, alcohol, porn, masturbation, social
  media, gambling, sugar, caffeine, cannabis, gaming — and **Something else**, which takes
  a typed name. Picking a kind fills the name unless one was typed. **Each kind has a
  photograph of its own that names it at a glance** (`quitPhoto`; the owner's call, October
  2026). The first version borrowed the habit photographs as "the life gained" (a walk for
  smoking, meditation for porn); the owner found they said nothing about the habit. Six are
  the owner's own picks (alcohol, caffeine, cannabis, gaming, smoking, sugar), and show the
  thing itself, a whisky being poured, a man smoking: his call over the first rule that
  they recognise but never tempt. The other five are Pexels' and keep it: porn and
  masturbation only implied, with no person in frame (a laptop glowing in a dark room,
  rumpled sheets). `index.test.ts` holds every kind to a photo of its own.
- **The photo is the card** (the owner, October 2026: as a 44px square beside the name the
  page still looked colourless): `quit-cards/` (960px, 4:3) fills the card under a scrim
  that is dark at the name, clearer round the count, darkest at the foot; the words are
  white in either theme, the figures on dark glass (`bg-black/45`), the edit button and
  the slip on `onPhoto` (`ConfirmButton onPhoto`: red words on a dark picture are under
  3:1; it still arms in the red fill). Measured over all eleven kinds, every word clears
  4.5:1 against the median behind it (lowest 5.35). A quit typed by hand has no photo and
  stays a paper card.
- **The sheet** (`QuitPanel`) dates a quit as days back from today — a Stepper, with the
  date it lands on written under it — rather than the browser's date picker. Editing moves
  only the current run; the earlier runs are listed. Delete asks twice and takes the runs
  with it.
- Ink throughout: a run of days is a record, not progress toward a goal, and there are no
  milestones to chase. The sample has two quits, one on its third try.

**The window.** 1280×840 with `preventOverflow`: at 150% on a 1080p laptop the work area is
about 1280×672, and centring the full height put the title bar above the screen. The CSP is
set (`tauri.conf.json`, with a looser `devCsp` for Vite); nothing is loaded from outside the
bundle, and `connect-src` allows one host, Open Food Facts'
(the food search) — a new external source means changing it. `img-src` allows `blob:`
for the Study backgrounds a person adds (made on this machine). In the installed app the WebView's own
context menu (outside text fields) and F5 / Ctrl+R are off (`main.tsx`).

**Tray.** Closing the main window hides it; the app stays in the tray (Open Aura ·
Quit), so a focus session keeps running. Quit asks the page to write what is
pending, then exits (Rust exits anyway after 1.5 s).

**Study.** The topic marked **Studying** is the one focus time goes to (`activeTopic`);
`logFocus` credits its minutes to the day and to that topic. One topic is studied at a
time: moving another to Studying sends the previous one back to To study, minutes kept.
Leaving Studying (done, or back to To study) stops the crediting. There used to be a
separate Focus / On switch on the right of each row; beside the status it read as a second
idea, and the owner had it removed. An older record pointing at a topic that is not
Studying is read back without it (`studiedTopic`).

**Topics stay until they are removed** (the owner, October 2026). They were the day's
list: a topic finished today dropped off at midnight (`topicsOn`, now gone). A list that
cleared itself could not be trusted to hold anything, so every topic, done or not, stays
until its own Remove; the time it collected is in the day's focus either way.

The timer holds a deadline, never a counter: running state is an `endsAt` timestamp and the
display is derived from `Date.now()`, so a sleeping or throttled machine cannot cost minutes.
The display re-renders once a second, timed to the moment the countdown's second turns
(`useNow`), not on a fixed 250 ms tick; the engine in `App` still checks four times a second
so a phase ends on time. **A started phase keeps its own length** (`lengthMs`,
`sessionLength`): the timer settings can be changed while it runs, and they used to be read
again when it ended, so a 25-minute focus with the setting moved to 60 was credited as 60.
Finishing and skipping both credit the **whole** session — Skip means "I am done with this
one", not "throw this one away". Resetting or switching phase by hand banks only the
minutes that actually elapsed, because those are abandonments rather than finishes. A
session credited by mistake is corrected on the week card: the pencil (or a click on a day
in the chart) opens a stepper for any day of the week so far. The stepper only drafts —
the old value shows beside the date ("was 2h 55m") — and **Save** (or Enter in the typed
field) sets that day's total (`setFocusOn`) with a toast; Cancel leaves it. The topics'
minutes are left alone. It first saved on every press, and the owner found no way to
confirm a correction.

**A picture behind the Study page** (the owner's request, October 2026). Chosen **only
on the Study page**, from **Background** under the timer's buttons (a sheet, so the page is
seen changing beside it); it sat in Settings too for a while, and the owner had it taken
out. None, or every picture in `assets/backgrounds/study` (any `images/study-<n>`, by
number; a new one needs only `pnpm images`). It is a device preference (`lib/studyBgPref.ts`, a name in
`localStorage`), and a name whose picture has gone reads as none.

- **Pictures of one's own** (the owner's request, October 2026; `lib/ownBackgrounds.ts`):
  Add your own, the last tile, opens the system's file dialog (a hidden input, as Open a
  copy from a file does). The file is drawn small on the way in, at most 1920px on its
  longer side (`fitWithin` in `domain/picture.ts`), turned by its EXIF
  (`createImageBitmap`'s `imageOrientation`), with a 360 × 270 thumb cut from its middle
  (`coverCrop`); a 7008px, 5.8 MB photo became 1920 × 1280. It is kept **on this machine,
  in the WebView's IndexedDB** (`aura-pictures`, two JPEG blobs each), like the choice
  itself and not in the record: a picture is how the desk looks, and it would make every
  saved copy megabytes larger; the sheet says they are not in the copies. Up to twelve
  (`OWN_MAX`); each removed with a two-step bin on its tile; removing the one in use goes
  back to none. Its name is `own-<id>`; `useStudyPicture` reads them once (`StudyBackdrop`
  asks as the app opens). They are shown through `blob:` URLs, so the CSP's `img-src`
  allows `blob:`: still nothing from outside the bundle. No IndexedDB (a private window):
  only the built-in ones.

- **It is the page's background, not the timer's.** It was first put in the timer's card
  alone, since the pictures are about 1200 to 1900px and soft across a wide window; the
  owner wanted the page, and the softness does not trouble him. `StudyBackdrop` is a fixed
  box as tall as the large viewport (`h-lvh`), so the page scrolls over it. It was pinned
  to the foot of the window, and on a phone, where the address bar hides and comes back
  as the page scrolls, it grew and shrank and the picture slid up and down under the page
  (the owner, October 2026). `App`
  draws it ahead of `<main>`, which is `relative` so the page paints over it; not in the
  page, which arrives on a transform (a fixed box inside one is placed against it), and not
  on `<body>` at a negative z-index, where body's own canvas colour covered it. It fades in
  and out with the page, and between pictures; on a phone it is swiped with the page instead
  of fading (see _Phones_).
- **Over it the whole page is glass** (the owner: not the timer alone, every card). The
  page's box takes `data-theme="night"` (the palette applies to any box, not only
  `<html>`), so every word is light in either theme with no component told, and `.glass`
  (`index.css`) makes every surface inside translucent: the surface colours in
  `tailwind.config.ts` are multiplied by `--a-surface` or `--a-sunken` (1 everywhere else;
  0.48 and 0.36 here), so cards, wells, fields and chips all let the picture through.
  **About as clear as the timer was when it alone was glass**: the first try at the whole
  page (0.6) was darker, the owner wanted that earlier transparency back (0.38), then a
  touch less of it, ten points more opaque, the timer's pane with it. So clear a card leaves
  the quieter inks too dim over a bright patch, so inside `.glass` they are all the ink
  itself (hierarchy is size and weight there); a card's drop shadow becomes a hairline
  edge. The headline and goals sit on the picture itself, white (`StudyGoals` `onPhoto`;
  the bar keeps the ramp). The timer keeps its own pane, `PANE` (heavier at the top and
  foot, a pool behind the clock), and the controls made for a picture: the phases on a dark
  well with a white thumb
  (`Segmented` `onPhoto`), Start white (`onPhotoSolid`), Reset and Skip on dark glass
  (`onPhoto`; `onDark`'s white tint lightened what was behind the words), ring and dots
  white. Sheets opened from the page are portalled, so they keep the app's own theme.
- The page's scrim is heaviest at the top, under the headline. Measured over every picture,
  every word on the page, cards and topics included, clears 4.5:1 against the median behind
  it (the lowest 4.5, the chart's axis over the bright window of picture 3; most over 5),
  before any text shadow.

**The session lives above the pages** (`features/focus/timerStore.ts`), persisted to
`localStorage` (`aura.timer.session`, checked by `readSession`). It used to be the Study
page's component state: going to Today to tick a habit ended a running session and its
minutes were never credited. `useTimerEngine` in `App` ends phases on any page (and one
that ran out while the app was closed is credited on open); `FocusChip` shows the countdown
in the header everywhere but Study, one press back to it.

Day-of-week indexing stays JS `getDay()`: `0 = Sunday … 6 = Saturday`; the week is
displayed Monday-first (`WEEK = [1,2,3,4,5,6,0]`), and `focus.ts` derives its Monday from
that same rule.

## Cloud

From October 2026 the record can live in Supabase, and the Android app (for the phone) and
the desktop app both read it from there. Built with `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` (`.env.development.local` for the local stack, `.env.production.local`
for the real one; `.env.example` lists them), `main.tsx` renders
`CloudGate` instead of loading the file. Without them the desktop app is exactly what it was;
a production web build without them only says it is not connected (it must never keep the
record in a browser).

- **End-to-end encrypted** (the owner's call, 19 October 2026: "nobody who reaches the
  database can read it"). The server holds nothing it can read. `cloud/crypto.ts` (WebCrypto,
  no library, tested): each account's random 32-byte **data key** seals every row
  (AES-256-GCM, a fresh IV, sealed to the row's name) and names it (HMAC-SHA-256 of its table
  and key), so no table name, date or value reaches the server. The **password never leaves
  the device**: PBKDF2-SHA-256 (600,000 rounds, salted by the email) and HKDF make the
  password Supabase Auth is given (`Aa1.` + 43 characters) and, apart from it, the key that
  wraps the data key. A **recovery key** (20 random bytes, 32 Crockford letters and digits in
  eight groups) wraps it too. The two wraps are `vault`; the rows are `records`
  (`20261019090000_end_to_end.sql`, which dropped the readable tables with everything in
  them, at the owner's word). The server can tell how many rows there are, their size and
  when they were written, and the account's email; nothing else.
  - **The tables the app works with are unchanged**: `record.ts` seals each row of `rows.ts`
    on the way out and opens it on the way in, and keeps which name is which row (a Realtime
    delete carries the name alone). The mirror, the diff and the store never see a sealed
    byte. A new table or column needs no thought here: only the SQLite migration, as the
    cloud has one table.
  - **On each device** the data key is kept once opened (IndexedDB `aura-keys`, `vault.ts`),
    so the password is typed once per device; signing out, here or everywhere, forgets it.
  - **What opens the record**: this device's key; the password just typed; or, when the
    password no longer does (it was reset by email, or from `owner.mjs`), the recovery key
    (`UnlockWithKey`). With neither, "I do not have my recovery key" starts the record again
    empty, after saying plainly that the old one can be opened by no one: its rows and
    pictures are deleted and a new key and recovery key made. This is the cost of end to
    end, and the sign-up screen says it before the account is made (`E2ENotice`).
  - **A new account's** vault is made once its email is confirmed, and its recovery key shown
    before anything else (`RecoveryKeyShow`; Continue waits for "I have saved my recovery
    key"). Settings → Encryption changes the password (the current one first, checked against
    the vault on the device; a session over a day old confirms with a code by email,
    `reauthentication`) and makes a new recovery key (the old one stops opening anything).
  - **Pictures of one's own** are sealed the same way, to their path; the bucket takes
    `application/octet-stream` alone.
  - Measured locally (a scratch Playwright run, 34 checks): a row holds no JSON, no field or
    table name and no date; the typed password does not sign in to Supabase Auth; a second
    device and a reinstall open the record with the password; live sync works both ways; a
    reset password asks for the recovery key, a wrong one is refused, the right one keeps
    everything; starting again leaves nothing old. PBKDF2 took 272 ms with the CPU slowed six
    times (native code, so a real old phone may well take longer).
- **The schema** is `supabase/migrations/`: the record's two tables, `records` and `vault`,
  each with `user_id` first in its primary key, and checks that keep plain text out
  (`data` must be `v1.` and base64url, a name 43 characters). The SQLite file's tables
  (`src-tauri/migrations`) are the record's shape, and the desktop's own unconnected file.
- **Who may read or write** is decided in the database, never by a screen: every table has
  RLS forced and one policy, `own_rows`: `user_id = auth.uid()` and `mfa_ok()`
  (`20261018100000_many_accounts.sql`). `mfa_ok()` (security definer, about the caller only)
  is true at **aal2**, and for a person with no verified authenticator: once one is set up, a
  session that has not given its code reads and writes nothing. The pictures bucket holds
  each person to their own folder the same way. Nothing is granted to `anon`, and the
  signed-in role has the four operations alone (no TRUNCATE). Realtime applies the same
  policy. `supabase/tests/database/rls.test.sql` (pgTAP, `npx supabase test db`, 43 checks)
  holds it: anon, a person's own rows and vault only, writing or changing another's, plain
  text refused, aal1 with and without an authenticator, the pictures (sealed bytes only), the
  private schema, and that deleting an account deletes its rows and vault and no one else's.
  The one-owner rule (`is_owner`, `private.owner`, `provision_owner`) is gone.
- **Accounts** (`cloud/auth.ts`, `features/auth`; 18 October 2026). Signing in is an email and
  a password (in the form drawn from it, above), straight to Supabase Auth; a wrong password
  and an unknown address get the same answer. **Create an account** (`SignUp`) takes an email and a password held to the
  project's rule (12+, both cases, a digit, at most 72), ticked off as it is typed
  (`PasswordRules`, ink); sign-ups are on (`[auth] enable_signup = true`; `[auth.email]
  enable_signup` is the email provider itself and stays true) and **confirmed by email**
  (`enable_confirmations`): an **eight-digit code** (`otp_length = 8`, never taken for the
  authenticator's six), typed into the app (`EmailCode`), never a link, since there is no web
  page for one to open (`supabase/templates/*.html`, `{{ .Token }}`). A new code once a
  minute. Signing in to an unconfirmed account goes to the code. Making an account with an
  address in use says so (`auth.exists`): Supabase Auth itself answers `user_already_exists`
  (v2.197), so hiding it would only leave the person waiting. **Forgot your password?**
  (`Recover`): the email, its code, the authenticator's code if one is set up, the recovery
  key (above), then the new password; every other session ends with it, and an email says the
  password was changed (`[auth.email.notification.password_changed]`). A new account opens
  empty, on the setup. The `sign-in` function (a username for the one owner) is removed, with
  the owner's account.
- **Two-step sign-in is each person's choice** (Settings → Two-step sign-in, `TwoStepRow`):
  Set up shows the QR code and the key and asks for the first code; Turn off asks for a code
  too, so a session left open cannot do it alone. Once on, every sign-in asks for it
  (`Verify`). `max_enrolled_factors = 2`.
- **Delete account** (Danger zone, under Start over, with an account): the password, checked
  by the `delete-account` function (the session's user from Supabase Auth, aal2 when an
  authenticator is set up, the attempt counter, then the password), which removes the
  person's pictures and then the account; every table's `user_id` cascades from
  `auth.users`, so the record goes with it.
- **There is no web app any more** (the owner, October 2026: the phone has the APK). It was
  the Vercel project `aura-kaan` (https://aura-kaan.vercel.app), built from `main` on every
  push; the project, its deployments and its settings were deleted, and `vercel.json` and
  `.vercelignore` with them. **No address on the open web is trusted anywhere**: once its
  project is gone a `*.vercel.app` name can be taken by anyone, and a site there would have
  been allowed to call the sign-in function and would have received the session an auth
  link carries. So the function's `ALLOWED_ORIGINS` is the desktop's window and the
  Android app's (`http://tauri.localhost,tauri://localhost,https://localhost`), the auth
  `site_url` is the desktop's window, and the redirect list is those three
  (`[remotes.production.auth]`). Do not put a public address back in any of them without
  a site the owner controls behind it. A browser build still runs locally for development
  (`pnpm dev`) and is what the APK carries.
- **The real project** is `gkisuqxyjjuevtothxqe` (Frankfurt). Its old JWT keys (anon,
  service_role) are **switched off** (one went into a chat, October 2026): the app uses the
  publishable key (`sb_publishable_…`, `.env.production.local`), the owner script the secret
  one (`sb_secret_…`, `supabase/.env.owner`), and the functions read both from their own
  secrets, `AURA_PUBLISHABLE_KEY` and `AURA_SECRET_KEY` (`guard.ts` sends a new key as
  `apikey` alone). The settings that differ from local are `[remotes.production]` in
  `config.toml`, written with `npx supabase config push`; migrations go with
  `npx supabase db push`, and `npx supabase test db --linked` runs the RLS tests there.
- **What the app cannot do is done from this computer** with the service key
  (`scripts/owner.mjs`, `--env supabase/.env.owner`): `set` makes an account or changes its
  password (`--generate` for a strong one shown once; the password drawn the app's way,
  `scripts/auth-password.mjs`, held to it by `crypto.test.ts`), `reset-2fa` removes an
  authenticator for a lost phone, `status`; the owner's by default, anyone's with `--email`.
  It can never open a record: a password set here leaves the record locked until the
  recovery key is given. The service key is never in the app or in git.
- **The emails go out through Resend** (the owner's account, October 2026):
  `mail.auraapp.world` (bought on Namecheap; its DKIM, SPF, the bounce MX, the tracking CNAME
  and a `_dmarc` record are in Namecheap's Advanced DNS), in Resend's EU region, sent from
  `aura@mail.auraapp.world` (`[remotes.production.auth.email.smtp]`, 30 an hour). Supabase's
  own server reaches only the project's team. The SMTP password is a Resend key with sending
  access to that domain alone, in `supabase/.env.smtp` (ignored by git), loaded into the
  environment for `config push` (`pass = "env(RESEND_API_KEY)"`).
- **Sync** (`cloud/sync.ts`): the store is still the app's state. Changes are written a
  quarter-second after they settle, by difference, one write at a time, retried with a sticky
  notice while they fail; nothing is queued on the device, and closing the page with
  something unsent asks first. Other devices' changes arrive over Realtime and are laid on
  the **mirror** (what the server holds); the store is rebuilt from it with this device's
  unsent changes on top, sharing every unchanged part (`replaceEqualDeep`). Echoes of this
  device's own writes are recognised (`SentLately`). After a dropped connection, or 30 s
  hidden, the whole record is read again. **Realtime must be handed the aal2 token**
  (`listen`, and `checkCode` whenever a code is verified, in Settings too): supabase-js does
  not do it when the code is verified, and once an authenticator is set up the aal1 token is
  told nothing. Measured with two browsers on one account: after one set up two-step, a
  change on either reached the other live.
- **No move of the desktop's file into an account any more** (18 October 2026). The first
  sign-in with an empty account used to offer the SQLite file's record (`MoveRecord`, for the
  owner's own move); with anyone able to make an account, it would have offered one person's
  record to whoever signed in next on that computer. An empty account opens empty.
- **Settings, connected**: no Your data at all (the owner had it taken out, October 2026:
  the record is not on the computer any more, so a section about keeping it there, its copies
  as files included, said nothing he wanted). Encryption (`EncryptionRow`) and two-step
  sign-in come before the Danger zone, which holds Start over (clears the account's record,
  on every device) and Delete account.
  **Account** says who is signed in and signs out here or everywhere (`AccountActions`), the
  last thing in Settings, under the Danger zone (the owner, on the phone and the desktop
  alike). The header's cloud says whether every change is saved. The SQLite copy flows and
  daily backups are the unconnected app's. The free plan keeps no backups of the account:
  `npx supabase db dump --linked --data-only` from this computer makes one.
- The desktop's CSP allows only the project (`gkisuqxyjjuevtothxqe.supabase.co`, https and
  wss) and the local stack in `devCsp`.
- **Nothing of the record stays on the device** (the brief's rule; October 2026). The session
  (`aura.session`) is the one key in the browser's storage, and the record's data key the one
  thing in IndexedDB (`aura-keys`, until signing out). The choices are in the record
  (`prefs`). What belongs to one device goes through `lib/deviceStore`: the browser's
  storage without an account, **memory only** with one: a journal entry being typed, the focus timer's
  running session (closing the page mid-focus asks first). `clearLeftBehind` removes what
  earlier versions left in storage once the record opens from the account. The pictures of
  one's own are in the private `pictures` bucket (`cloud/pictures.ts`; each person's own
  folder, behind `mfa_ok()`, sealed, 4 MB; pgTAP holds it), only their thumbs fetched for the picker; a device's
  old IndexedDB ones are sent up once and the database removed. Every request to the
  project is `cache: 'no-store'`. No service worker: nothing is kept for offline.

## Phones

The app is for the phone first (the brief, October 2026; on the phone it is the Android
app, see below); everything here is **below `md` only**, so the desktop window is as it was.

- **The pages are a bar at the foot** (`app/BottomNav`): every page in use, an icon and its
  name (`text-tab`, 11px), the open one on a pill that slides (`layoutId`), clear of the
  home bar (`safe-area-inset-bottom`). The header keeps the mark, the save status, the
  theme and Settings, **the same on every page**; its tabs show from `md`. `main` keeps
  clear of the bar. **New habit is on Today, under the wall** (a dashed row, as Add
  exercise is), not in the header: there it was on Today alone, and a swipe from Today
  moved the header's buttons along by its width (the owner, October 2026). The desktop
  keeps it in the header.
- **A swipe across goes to the next page** (`app/Pager`; the owner, October 2026, after a
  phone's apps: "hold it in the middle, as from DMs to Reels"). The page follows the finger
  and the one beside it comes in with it, real, not a picture of it; let go past a third of
  the screen, or flung, it goes on (a Web Animation of the transform, 160 to 320 ms, quicker
  the faster it was let go), else it comes back; past the first or last page it gives a
  quarter. The pages either side are built ahead, out of sight (fixed under the header,
  each on a layer, inert), once the page has settled and the phone is idle, in a transition;
  a page no longer beside it is let go in the same idle moment, not as the swipe ends (each
  is a block of work a fifth of a second long at a sixth of the speed). So a swipe, and a
  press on the bar to the page beside, is only pages changing places: nothing is built
  again. Not before it is built, a page shows its name where it will be. Up and down stays
  the window's (`touch-action: pan-y` on the track); a swipe never starts on a field, a
  control that holds (`touch-none`), `[data-no-swipe]`, or a strip that scrolls sideways of
  its own. A page that acts as it is left subscribes with `useLeave()` (the Gym lets go of
  an empty workout as it stops being on screen, not when it is unmounted); a value that
  changed with each swipe re-rendered the whole Gym as the swipe ended. The Study page's
  picture goes under it while it waits beside (`StudyPictureLayer`). Measured at a sixth of
  the speed: no frame of a drag over 30 ms.
- **Nothing on a page moves because of a swipe** (the owner, October 2026: text dropped a
  line and came back, cards grew and shrank, rows slid in, after every swipe).
  What it took, and must stay:
  - **The track clips across** (`overflow-x: clip`). The page pulled aside reached past the
    screen; the browser widened its layout to hold it (390 to 421), and the pages fixed
    beside it were laid out again at that width while the finger moved, then went back.
    This was most of it.
  - **No arrival animations inside a page** on a phone: the pager gives every page a
    presence that says "do not animate the first appearance" (`STILL`, as
    `AnimatePresence initial={false}` says to its children), for the page's whole life. A
    page is built whenever it is needed, and every rise and cascade played then, often as
    a swipe brought it in. What changes later has its own presence and still moves.
  - **The habit stamp is pressed when a goal is met**, not whenever the card is drawn
    (`AnimatePresence initial={false}` round it, everywhere): it replayed big to small on
    every visit to Today. An open workout's blocks cascade when the editor is opened, not
    when the page arrives with it open (`arrivedWithPage`, from the card's presence).
  - **Each slot is a layout root** (`layoutRoot`) with the same padding on screen and
    beside it (`main` has none on a phone), so a slot travelling or turning from fixed to
    the flow is never taken for the page's own things moving.
  - **A page beside waits exactly where it lands**: its top is the header's measured
    height and its foot the bar's (`--pager-top`, `--pager-bottom`, kept by a
    `ResizeObserver`). They were written in as 57px when the header was 50, and every page
    rose seven pixels as a swipe ended; the owner saw it on all of them.
  - **A chart redraws on a spring only for new data**; a change of width alone redraws it
    at once (`TrendChart`), and its width is whole pixels.
  - **The Study page's picture is one picture, cut one way** (the owner, October 2026: it
    flickered as the page left, and as it arrived went from large to zoomed in). Waiting
    beside, its layer (`StudyPictureLayer`) is laid out as the backdrop is, the window's
    width and the large viewport's height from the window's top (`--pager-top` above the
    page's box), so it is cut the same; it filled only the page's box before. On screen the
    backdrop (`StudyBackdrop` with `instant`) stays mounted and is shown and hidden at once,
    in the same render as the page changes places, never faded: it faded out behind the
    next page, whose paper is clear, and in over nothing. A swipe takes it along with the
    page (`Pager`'s `follow`, `data-study-backdrop`). Measured frame by frame through
    swipes in and out and a press on the bar: a picture in every frame, always 390 × 844
    from the top, and gone only once it has left the screen.
  - **A swipe is taken anywhere in `main`**, between the header and the bar, not only on
    the page (`touch-action: pan-y` and the listeners go on `main`): a short page (Quit with
    one card) left most of the screen empty, and a swipe begun there did nothing. In a
    browser that same swipe was also Chrome's own "back", which reloaded the app.
  - **Only a real sideways strip stops a swipe**: one that overflows across by more than
    12 px (the lift pills, a wide set table). The meal lists overflowed by 6 px, so a swipe
    begun on one never left the Calories page; `.scroll-inset` boxes are now
    `overflow-x: hidden`. A control that is held or dragged (`touch-none`) still keeps a
    swipe for itself.
  - Checked on all eight pages, each swiped into from both sides, built ahead and not, at
    full speed and a sixth of it: nothing on any page moves against its own page, during
    the drag or after it lands (a scratch Playwright script, positions taken relative to
    the page's slot), and the slot itself lands where it waited (0 px).
- **Sheets rise from the foot** (`Panel` with `usePhone`): the screen's width, the top of
  the page left in view, sliding on `y`; the footer clears the home bar. The scrim and the
  focus trap are the same.
- **Typing never zooms**: a body-sized field is 16px on a phone (`index.css`).
  `interactive-widget=resizes-content` keeps a sheet's Save above Chrome's keyboard.
- **A finger's reach** (`.tap-pad`, `pointer: coarse` only): a small button answers 6px past
  its edge, so 32px buttons take a 44px press without being drawn larger (`Button` and
  `IconButton` at `sm`, the stepper's ±, the food remove). A control shown only on hover
  (a habit card's ⋯, a food's ×, a topic's Remove) is always shown where there is no hover
  (`[@media(hover:none)]:opacity-100`).
- **Shapes made for a phone**: the habit wall is two to a row, 3:4 cards at `xs` (a smaller
  figure, no percentage, the stepper without its unit, a two-thirds stamp at the top left
  clear of the ⋯), one 16:10 card when only one is due; the meditation strip puts
  its seven dashes on a line of their own; the Mood
  chart labels fewer dates and never one into "Today", and a tap names a day as hover does.
- **Less on a phone** (the owner, October 2026; each below `md` only, through `usePhone`):
  - Today: **no Overview** (the report cards; the bar at the foot reaches every page), and
    under the wall neither **Not today** nor the "archived habits" link: a habit not due
    today, or archived, is reached from the desktop.
  - Meditation: the lengths and Begin each take the hero's width, and the month's three
    figures are `num-md`.
  - Study: the week's three figures at `num-md` on one line, "Per day" for "Daily
    average" (it broke over two lines and the boxes stood taller than their figures). **No
    headline**: neither the "Study" eyebrow nor "Nothing focused yet today" / "2h focused
    today" (the bar names the page, the week card's first figure is the day's time); the
    page opens on the study goals, or the timer, and the `h1` is there for a screen reader
    only. Correcting a day on the week card puts the stepper across the card and Cancel
    and Save under it, half each: in one row, Save ran out of the card.
  - Gym: the hero is the week and the body map; New bests, Latest best, This month and the
    body weight are the wider window's. The map shows **the week, with no switch and nothing
    over it** (its label and the Less/More shades were taken off; the week is said to a
    screen reader), and the week's strip spans the hero, so the two share their edges (a
    strip at the left over a map and its label centred read as two layouts). Progress shows Best ever and Since first only, and no list of sessions.
    **The open workout's set tables fit the card** (`PHONE_COLS` in `WorkoutEditor`):
    set, kg, reps and the remove, with no column for Log; the next set's two steppers
    share the width (well apart, so the kg + and the reps − are not one pair), and **Log
    set N** is the block's width under them. The table was held at 440px and scrolled
    sideways inside a card about 300 wide, Log half out of sight (the owner, October
    2026: nothing in the Gym should be dragged sideways for). The lift pills in Progress
    are still a sideways strip.
- **Installable** (`public/manifest.webmanifest`, `pnpm pwa-icons` for the 192/512, maskable
  and Apple icons; standalone, portrait). No service worker (see _Cloud_). `theme-color`
  follows the chosen mode (`App`). Checked at 390 and 360 wide, light and dark: nothing
  scrolls sideways or leaves the screen on any page.
- **Save status** (`app/SaveStatus`, with an account): a cloud in the header, ticked, syncing,
  or struck through while a change waits; its words are its name. Read where it stands, not
  announced: as a live region a screen reader said "Saving…" after every change. A failed
  save and going offline are announced by their notices.

## The Android app

The owner's phone (an older Xiaomi, Chrome) would not put the web app on its home screen,
so it became an APK (October 2026), and soon after the only way onto the phone (the web
app was taken down): **Capacitor**, the app's own production build
(`pnpm build`, with the account's settings) carried inside it and shown in Android's
WebView. It is the phone layout in every way: the same code, the same account, the same
rules (below `md`, `usePhone`). `pnpm android` (`scripts/android.ps1`) builds it, signs it
and writes `android/Aura_<version>.apk`; changes to the app reach the phone only with a new
APK, installed over the old one.

- **Its origin is `https://localhost`** (Capacitor's default), and the sign-in function
  accept it: `ALLOWED_ORIGINS` on the real project lists it with the desktop's. Supabase's
  own API and Open Food Facts answer any origin.
- **Signed with a key of its own**, made by the first `pnpm android` in `android-signing/`
  (a PKCS12 store and its passwords, never in git). An update must be signed
  with the same key: keep a copy of that folder. Lost, the next APK is signed afresh and
  the phone asks for the old one to be removed first (nothing is lost; the record is the
  account's).
- **Nothing of it leaves the phone**: `allowBackup` is off and the data extraction rules
  exclude everything (the session lives in the WebView's storage); the release build's
  WebView cannot be inspected from a computer; no plain http.
- **The back button** (`lib/android.ts`, the one place Capacitor's App is called) does
  what Escape does: the sheet or the meditation on top closes, one that must be finished
  stays, and with nothing open the app goes to the background instead of quitting.
- **Vibration** is the app's own plugin (`android/…/VibrationPlugin.java`, registered in
  `MainActivity`; `vibrateNative` in `lib/android.ts`, through `lib/haptics.ts`), playing
  the pattern as one waveform **as an alarm's vibration** (`USAGE_ALARM`: `VibrationAttributes`
  on Android 13+, `AudioAttributes` before), at full strength where the motor can be told.
  Capacitor's Haptics vibrated without saying what for, and Android takes a short vibration
  like that for touch feedback: nothing was felt with the phone's touch vibration off, in
  battery saver, or on the owner's Xiaomi on silent (October 2026). An alarm's is let through
  all three, and its own switch is how it is turned off. `@capacitor/haptics` was
  removed; the app's manifest asks for `VIBRATE` itself.
- **Its look**: the launcher icons and the launch screen are the mark (`pnpm
  android-icons`, `scripts/android-icons.ps1`): a white dot on the ink, an adaptive icon
  on Android 8 and later. Portrait only, as the web app's manifest. The header and the
  bar at the foot keep clear of the system bars (`env(safe-area-inset-*)`), which
  Capacitor fills in when the WebView draws edge to edge.
- `android/` is the Capacitor project (committed; its copy of the build, `assets/public`,
  is not). ESLint and Prettier leave it alone.

**A slow phone** (the owner's Xiaomi, October 2026: the APK stalled on every change of page
and every sheet). Measured in Chromium at 390 wide with the CPU slowed six times
(`Emulation.setCPUThrottlingRate`, a profiler and a long-task observer, scratch script),
each change of page held the main thread for 0.4 to 1 s. What it was, and the rules that
keep it gone:

- **Formatters are made once.** `toLocaleString` with options, and `new Intl.…Format` per
  call, built a formatter for every figure: 40 to 90 ms a page. `num`, `fixedDigits`,
  `money`, `kgFigure`, `microText` and `zoneOffset` each keep theirs.
- **Nothing reads layout as it mounts.** `AutoHeight` read `offsetHeight` and `TrendChart`
  `getBoundingClientRect` in a layout effect, which laid the whole arriving page out there
  and then (130 and 240 ms). Both take the ResizeObserver's sizes, which come after layout
  and before paint. Scrolling to the top of a new page waits until it is painted.
- **No shared-layout pill on a page change.** A `layoutId` slide has Motion measure every
  layout element on the screen, the arriving page included: the bar at the foot moves its
  pill by a transform, and the header's tabs (whose pill is a `layoutId`) are not drawn on
  a phone at all.
- **A page and a sheet arrive in a transition** (`startTransition` in `App`): React builds
  them a slice at a time; the tabs and the bar answer at once (`target`), and what is on
  screen stays alive until the new one is ready. The page fades in on opacity alone, which
  the compositor draws; it no longer waits for the last one to fade out.
- **The foods are indexed a slice at a time** (`useFoods`), a frame let through between
  slices: in one go it was a quarter of a second.

Long tasks per change of page fell by about half to two thirds (the Study page 763 → about
300 ms, the Gym 1,079 → about 300, Calories 873 → about 260, Settings 337 → 70). Android's
WebView is also only as quick as its version: an out-of-date "Android System WebView" on
the phone is slower than its Chrome, and is updated from the Play Store.

## Commands

```
pnpm dev          # Vite only (browser, fast UI iteration)
pnpm app          # full desktop app under its own identifier and data folder (use this)
pnpm tauri dev    # full desktop app on the real record — avoid while developing
pnpm images       # re-encode images/ into src/assets/backgrounds/ (Windows only)
pnpm icon         # redraw the app mark and expand it into src-tauri/icons
pnpm body         # rebuild src/assets/body.json — the body map drawing (MuscleMap, MIT)
pnpm icons        # cut the icon font down to the icons the code names (src/assets/fonts; online, Google Fonts)
pnpm foods        # rebuild src/assets/foods.json and food-micros.json from the USDA's FoodData Central (two CSV sets, cached)
pnpm build        # typecheck + production bundle
pnpm package      # the installer → src-tauri/target/release/bundle/nsis/
pnpm android      # the Android app, signed → android/Aura_<version>.apk (needs the Android SDK and a JDK)
pnpm android-icons  # redraw the Android launcher icons and launch screens
pnpm lint         # ESLint
pnpm format       # Prettier --write
pnpm test         # Vitest
node scripts/owner.mjs set --env supabase/.env.owner --generate   # the owner account (also status, reset-2fa)
npx supabase start            # the local stack in Docker (applies supabase/migrations)
npx supabase functions serve --env-file supabase/functions/.env   # the sign-in function, locally
npx supabase test db          # the RLS tests (pgTAP)
```

`pnpm app` is for working on the code: `tauri dev --config src-tauri/tauri.dev.conf.json`
runs "Aura Dev" as `com.aura.desktop.dev`, with its own `%APPDATA%` folder, so new
migrations, Start over and restores are tried on a record of their own. For everyday use
the app is built once with `pnpm package` — one NSIS `Aura_<version>_x64-setup.exe`,
installed per user (no admin prompt) — and opened from the Start menu; an update is the
same command and the new installer run over the old one. The installed app reads
`%APPDATA%\com.aura.desktop\aura.db`, so installing or updating never touches the record.
(Rule 7's "`pnpm tauri dev` must work" means `pnpm app` now.)

**CI** (`.github/workflows/ci.yml`, October 2026): on every push to `main` and every pull
request, GitHub runs lint, typecheck, the tests and a build, and, in a second job, the
pgTAP access rules against a local Supabase stack started for the run (never the real
project). `pnpm format:check` is not in it: CLAUDE.md's own tables are not Prettier's
shape. The tests are no longer domain logic alone: the sync engine (`cloud/sync.test.ts`,
the network faked, everything else real), the desktop writer's batching
(`db/client.test.ts`) and the focus timer's store (`features/focus/timerStore.test.ts`)
are covered as well.

**The Android build carries a Content-Security-Policy** (`androidCsp` in `vite.config.ts`):
a production build that Tauri is not making (no `TAURI_ENV_PLATFORM`) gets a `<meta>` that
lets data go only to the account (its https and wss origins, from `VITE_SUPABASE_URL`),
and Open Food Facts. Inline scripts are allowed, since an older WebView
gets Capacitor's bridge as one; inline styles are Motion's. A new external source means
changing it here as well as in `tauri.conf.json`.
The installer is unsigned: SmartScreen asks once (More info → Run anyway).

The app mark is the header's dot on the `action` ink — `scripts/make-icon.ps1` draws it for
the binary, `public/icon.svg` is the same mark for the browser tab. The window icon comes
from the **compiled executable**, and `tauri_build::build()` replaces cargo's default
file watch with its own list, so `src-tauri/build.rs` has to declare
`cargo:rerun-if-changed=icons` or a redrawn icon never reaches the binary — the window
just keeps the Tauri logo. After `pnpm icon`, confirm the binary actually took it rather
than trusting the PNGs on disk.

## Phases

Phase 0 setup ✅ · Phase 1 domain ✅ · Phase 2 UI ✅ (+ pages) · Phase 3 SQLite ✅ ·
Phase 4 backup ✅ (daily copies; no export UI) · Phase 5 desktop features — tray ✅
(desktop widgets and notifications built, then removed); launch at login and shortcuts still to come · Phase 6 polish ·
Phase 7 packaging — a per-user NSIS installer (`pnpm package`) ✅; code signing and
auto-update still to come.

**Cloud** (October 2026): 1 Supabase schema, RLS, sign-in with TOTP, sync, the desktop's
move ✅ (tested locally) · 2 a section since replaced ·
3 mobile-first and a PWA; the choices
and pictures in the account, nothing else kept on a device ✅ · 4 Vercel, headers, docs, the
real project ✅ · 5 the Android app ✅, and the web app on Vercel taken down (October 2026) ·
6 open sign-up (email codes through Resend, two-step optional, Delete account) and the
record end-to-end encrypted ✅ (19 October 2026: the real project emptied at the owner's
word, both migrations, the settings and `delete-account` pushed, `sign-in` deleted, pgTAP
43/43 against it; desktop and Android 0.4.0).

This file is current; the original plan and prototype are in git history only.

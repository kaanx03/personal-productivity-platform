# Aura — image brief

Drop source images in this folder using the exact file names below. The build pipeline
downscales and compresses them into `src/assets/backgrounds/`; these originals are never
shipped, so bring the largest version you can find.

## Style

All seven existing files already set the direction — keep new ones in the same language:

- Natural light, golden hour or blue hour. No flat studio light, no heavy filters.
- Wide, cinematic framing. The subject sits small in the frame or off to one side.
- **A calm, low-detail area where text goes** — left third for cards, lower half for heroes.
  A busy center makes the overlay text unreadable.
- No text, logos, watermarks, or faces looking at the camera.
- Free for commercial use: Unsplash, Pexels, or Openverse. Note the source and photographer
  in `CREDITS.md` as you go.

## A. Time of day — hero background

One large photo behind the Today hero, switching with the clock. **Complete, nothing needed.**

| File            | Window      | Status |
| --------------- | ----------- | ------ |
| `morning.jpg`   | 05:00–08:00 | ✅     |
| `daytime.jpg`   | 08:00–15:00 | ✅     |
| `afternoon.jpg` | 15:00–19:00 | ✅     |
| `night.jpg`     | 19:00–05:00 | ✅     |

Spec: landscape, 16:9 or wider, at least 2400×1350.

## B. Habit categories — card backgrounds

One photo per category, used behind that habit's card and at the top of its detail view.
A habit picks its category in the habit form; anything uncategorized falls back to
`default.jpg`.

Spec: landscape, 3:2 or 16:9, at least 1600×900.

### Core — needed for your own goals and the seed data

| File            | Category        | What works                                          | Status |
| --------------- | --------------- | --------------------------------------------------- | ------ |
| `run.jpg`       | Running         | —                                                   | ✅     |
| `reading.png`   | Reading         | —                                                   | ✅     |
| `studying.png`  | Studying        | —                                                   | ✅     |
| `steps.jpg`     | Steps / walking | A trail, boardwalk, or empty street at first light  | ❌     |
| `strength.jpg`  | Weight training | Barbell, rack, or chalk — dim gym, one light source | ❌     |
| `water.jpg`     | Hydration       | Glass on a sill, a stream, still water              | ❌     |
| `sleep.jpg`     | Sleep           | Dark bedroom, moonlit window, made bed              | ❌     |
| `meditate.jpg`  | Meditation      | Still lake, empty room, fog                         | ❌     |
| `focus.jpg`     | Deep work       | Quiet desk, morning light, closed room              | ❌     |
| `nutrition.jpg` | Food / diet     | Cut vegetables, a plain plate, a market stall       | ❌     |
| `stretch.jpg`   | Stretch / yoga  | Mat by a window, wide empty floor                   | ❌     |
| `journal.jpg`   | Journalling     | Open notebook, pen, warm lamp                       | ❌     |
| `default.jpg`   | Fallback        | Abstract: fog, a ridge line, a plain horizon        | ❌     |

### Optional — only if you plan to track these

| File           | Category            |
| -------------- | ------------------- |
| `cycle.jpg`    | Cycling             |
| `swim.jpg`     | Swimming            |
| `music.jpg`    | Instrument practice |
| `code.jpg`     | Programming         |
| `language.jpg` | Language learning   |
| `outdoors.jpg` | Time outside        |
| `cold.jpg`     | Cold shower         |
| `social.jpg`   | Time with people    |

## C. Quits

No photos. The quit panels keep the dark `azure-deep` treatment from the design file — a
photograph of the thing you are quitting works against the point of the screen.

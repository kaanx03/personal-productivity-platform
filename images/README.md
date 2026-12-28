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

The Meditation page's hero is cut from the meditation photo as well (`meditation/`, a 2.4:1
band at 1920px), so bring that one large, with its subject near the middle.

## C. Quits

One photo per kind on the Quit sheet, `quit-<kind>.jpg`, cut by `pnpm images` to 320×240
(`quits/`; `$QuitFocus` in the script says where a tall one's subject is). **Complete.**

Six are the owner's own picks, found on the web (October 2026), and show the thing itself.
They are not free-licensed: fine in this personal build, not in anything given to others.
The other five are from Pexels (free to use, no attribution required) and only name the
habit: porn and masturbation implied, with no person in frame; the porn one is a 4:3 crop
around the laptop, since the room is dark and the screen small.

| File                    | Kind         | Photo                                                                                                                   |
| ----------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `quit-smoking.jpg`      | Smoking      | The owner's: a man smoking                                                                                              |
| `quit-vaping.jpg`       | Vaping       | [A vape, close up](https://www.pexels.com/photo/close-up-shot-of-a-vape-7398925/)                                       |
| `quit-alcohol.jpg`      | Alcohol      | The owner's: whisky poured over ice                                                                                     |
| `quit-porn.jpg`         | Porn         | [A laptop glowing in a dark room](https://www.pexels.com/photo/laptop-computer-beside-a-cup-8037008/)                   |
| `quit-masturbation.jpg` | Masturbation | [Rumpled sheets in daylight](https://www.pexels.com/photo/messy-soft-bed-with-pillows-and-blanket-in-daylight-4740586/) |
| `quit-social-media.jpg` | Social media | [App icons on a phone](https://www.pexels.com/photo/red-and-blue-smartphone-screen-5426401/)                            |
| `quit-gambling.jpg`     | Gambling     | [Chips, dice and cards](https://www.pexels.com/photo/playing-card-and-poker-chips-and-dices-269630/)                    |
| `quit-sugar.jpg`        | Sugar        | The owner's: crêpes with cream and strawberries                                                                         |
| `quit-caffeine.jpg`     | Caffeine     | The owner's: espresso running into a cup                                                                                |
| `quit-cannabis.jpg`     | Cannabis     | The owner's: cannabis leaves in open hands                                                                              |
| `quit-gaming.jpg`       | Gaming       | The owner's: a gaming desk, the screen full of games                                                                    |

## D. Study backgrounds

Pictures to put behind the Study page, `study-<n>.jpg` (any number, picked by number from
Background under the timer). `pnpm images` makes `study/` at up to 1920px and `study-thumbs/`
at 360×270 for the picker; a new one needs nothing but the file and the command. Landscape
works best: a portrait picture is cut to a square. A phone's picture stored on its side is
turned by its EXIF first. The six there are the owner's own (October 2026), for his own use.

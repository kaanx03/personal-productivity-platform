# Aura

## Private by design

- **No account, no sign-in, no server.** There is nothing to sign up for and nothing to
  track you with: no analytics, no ads, no telemetry.
- **Your data never leaves your computer.** Everything you enter is saved in one file on
  this machine.
- **Works offline.** Only two requests ever go out, and neither carries anything you have
  entered:
  - **Food search:** the words you type when you search for a packaged product, to Open
    Food Facts. The built-in list of 13,000 foods, with their vitamins and minerals, works
    without it.
- **Locked down.** The app is only allowed to reach those two addresses and loads nothing
  else from the internet.

## Where your data is

| What                   | Where                                                       |
| ---------------------- | ----------------------------------------------------------- |
| Everything you enter   | `%APPDATA%\com.aura.desktop\aura.db` (a single SQLite file) |
| Daily backups          | `%APPDATA%\com.aura.desktop\backups\` (the last 7 days)     |
| Copies you save        | `Documents\Aura\`                                           |
| Study pictures you add | Aura's own storage on this computer (not in copies)         |

- **Saved as you go.** There is no Save button; every change is written within a moment.
- **Backed up every day.** Aura copies the whole file once a day and keeps the last seven
  days. Each copy holds your full history.
- **Your data, in Settings:** _Save a copy_ writes a copy to `Documents\Aura` that you can
  keep or move to another computer. _Go back to a copy_ restores a backup or a saved copy;
  what you had is kept first, so you can undo. _Open a copy from a file_ restores any copy
  you pick. _Open the data folder_ shows you the file itself.
- **Start over** (Settings, Danger zone) saves a copy first, then erases everything.

## How the days work

- Study topics stay until you remove them.
- A workout left open keeps its own date and is saved to that day.
- If you did not rate yesterday, Aura asks when you open it.

## Install

Run `Aura_<version>_x64-setup.exe`. It installs for your Windows user only and needs no
administrator rights. The installer is not signed, so Windows SmartScreen may warn: choose
**More info**, then **Run anyway**.

## Update

1. Quit Aura from the tray icon (right-click, **Quit**).
2. Recommended: open Settings, **Your data**, **Save a copy**.
3. Run the new installer. You do not need to uninstall the old version first.
4. Open Aura. Your data is where it was; if the new version stores it differently, it
   updates the file by itself on first start.

Never install an older version over a newer one: an older version cannot open a file a
newer one has updated. To go back, keep the copy from step 2.

## Uninstall

Uninstall Aura from Windows Settings, Apps. Your data is kept unless you tick **Delete the
application data**. Copies in `Documents\Aura` are never removed.

---

Building or changing Aura: see [CLAUDE.md](CLAUDE.md).

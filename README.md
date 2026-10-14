# Aura

## Where it runs

| Where            | What you use                               | How it gets a new version              |
| ---------------- | ------------------------------------------ | -------------------------------------- |
| Android phone    | `Aura_<version>.apk`, an app on the phone  | install the new APK over the old one   |
| Windows computer | `Aura_<version>_x64-setup.exe`, a tray app | run the new installer over the old one |

Both are the same app (one codebase) and show the same record. Change something on the
phone and the computer shows it a moment later. There is no web version any more: it ran
on Vercel until October 2026, and its project was deleted.

## How it works

**One record, in your account.** Everything you enter lives in your Supabase database
(Postgres, in Frankfurt). Each device reads it when you sign in and works on a copy held in
memory; nothing of the record is stored on the device itself. Only the sign-in is kept, so
you do not have to sign in every time. Aura therefore needs the internet.

**Saved as you go.** There is no Save button. A change is sent a quarter of a second after
you stop, and only what changed. The cloud in the header says whether everything is saved:
ticked, saving, or struck through while a change is waiting (it keeps trying).

**Live on every device.** Changes made on another device arrive over a live connection
within a second or two. After a lost connection, or after the app has been in the
background for half a minute, the whole record is read again.

**Things that fill themselves.** A habit with the Studying picture counts the Study timer, one
with the Strength picture counts workouts, one with the Journalling picture counts the
journal, and any habit counted in steps is the same number as the Gym page's steps (the
Walking picture sets that up). A page and its habit always move together.

**Midnight.** Each page starts the new day. Nothing is deleted: yesterday stays in your
history. If yesterday was not rated, Aura asks when you open it.

**On a phone.** The pages are a bar at the foot; you can also swipe left and right between
them, and the page follows your finger. The pages beside the one on screen are prepared in
the background, so a swipe is instant.

## Security

- **One account, yours.** New sign-ups are switched off. Signing in takes a username and a
  password (12 or more characters), then a six-digit code from an authenticator app on your
  phone, every time.
- **Decided by the database.** The rules for who may read or write are in the database
  itself (row-level security): only your account, and only after the code. A page that tried
  to go around them would get nothing. Automated tests hold these rules.
- **No secret in the apps.** The apps carry only the public key, which opens nothing on its
  own. The secret key lives on one computer (`supabase/.env.owner`), never in git or in an
  app.
- **Only the apps may sign in.** The sign-in service answers only the desktop app's window
  and the Android app, and no link the account sends ever points to an address on the open
  web. There is no password reset by email.
- **The Android app** keeps its data out of Android's backups, and its web view cannot be
  inspected from a computer.

## Install

**Android.** Copy `Aura_<version>.apk` to the phone and open it. Allow installs from the app
you opened it with (Files, Drive or Chrome) if asked. Google Play Protect may warn about an
unknown developer: choose **Install anyway**. Sign in once. To update, install the new APK
over the old one; you stay signed in. Aura runs inside Android's own web view, so keep
**Android System WebView** up to date from the Play Store: an old one is noticeably slower.

## Keeping it safe

- **Back up the account now and then.** The free Supabase plan keeps no backups. From the
  development computer (Docker running): `npx supabase db dump --linked --data-only`.
- **Forgot the password?** There is no reset by email; set a new one from the development
  computer: `node scripts/owner.mjs set --env supabase/.env.owner --generate` (shown once).
- **Lost the phone with the authenticator?** From the development computer:
  `node scripts/owner.mjs reset-2fa --env supabase/.env.owner`, then set it up again at the
  next sign-in.
- **Keep two folders safe**, and a copy of each somewhere else: `supabase/.env.owner` (the
  secret key) and `android-signing/` (the key every Android update is signed with; without it
  the next APK can only be installed after removing the old one, which loses nothing).
- **Start over** (Settings, Danger zone) erases the whole account, on every device.

## Building and changing it

| Command                         | Does                                                             |
| ------------------------------- | ---------------------------------------------------------------- |
| `pnpm exec vite --mode browser` | the app on http://localhost:1420/?sample, with sample data only  |
| `pnpm lint`, `pnpm test`        | ESLint, and the unit tests (Vitest)                              |
| `pnpm build`                    | type-check and production build (what the APK carries)           |
| `pnpm package`                  | the Windows installer, in `src-tauri/target/release/bundle/nsis` |
| `pnpm android`                  | the signed Android APK, in `android/`                            |
| `npx supabase db push`          | sends new database migrations to the real project                |
| `npx supabase test db --linked` | runs the database access tests against the real project          |

The app is React and TypeScript, built with Vite; Tauri wraps it for Windows and Capacitor
for Android. Built without its Supabase settings, the desktop app still runs entirely on its
own, with the record in a local SQLite file. The full design, every decision and the rules
for changing the code are in [CLAUDE.md](CLAUDE.md).

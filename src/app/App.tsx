import { startTransition, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Toast } from '../components/ui/Toast';
import { dkey, today as todayFn } from '../domain/dates';
import { pendingDay } from '../domain/days';
import type { DayRating, Habit } from '../domain/types';
import { GymPage } from '../features/gym/GymPage';
import { HabitPanel } from '../features/habits/HabitPanel';
import { TodayPage } from '../features/habits/TodayPage';
import { useLinkedCompletion } from '../features/habits/useLinkedCompletion';
import { CaloriesPage } from '../features/calories/CaloriesPage';
import { CyclePage } from '../features/cycle/CyclePage';
import { JournalPanel } from '../features/mood/JournalPanel';
import { MoodPage } from '../features/mood/MoodPage';
import { MeditationPage } from '../features/meditation/MeditationPage';
import { MeditationSession } from '../features/meditation/MeditationSession';
import { SettingsPanel } from '../features/settings/SettingsPanel';
import { QuitPage } from '../features/quit/QuitPage';
import { SetupFlow } from '../features/setup/SetupFlow';
import { StudyPage } from '../features/focus/StudyPage';
import { StudyBackdrop, StudyPictureLayer } from '../features/focus/BackgroundPanel';
import { BottomNav } from './BottomNav';
import { useTimerEngine } from '../features/focus/useFocusTimer';
import { useTray } from './useTray';
import { useDarkMode } from '../lib/themePref';
import { t } from '../i18n';
import { smooth } from '../lib/motion';
import { toast } from '../lib/toast';
import { useAppStore } from '../store/useAppStore';
import { usePhone } from '../lib/usePhone';
import { Header } from './Header';
import { navFor, viewOn, type View } from './nav';
import { Pager } from './Pager';

/** One sheet at a time, as a single discriminated state rather than a row of booleans. */
type Sheet =
  | { kind: 'habit'; habit: Habit | null }
  | { kind: 'settings' }
  | { kind: 'journal'; dateKey: string; rating: DayRating | null; required: boolean }
  | null;

export function App() {
  const [view, setView] = useState<View>('today');
  // The page pressed for, at once: the tabs and the bar at the foot answer the press while
  // the page itself is put together (`navigate`).
  const [target, setTarget] = useState<View>('today');
  const [sheet, setSheet] = useState<Sheet>(null);

  /**
   * Stable handlers, so the page below does not re-render when a sheet opens.
   *
   * Every section is memoised; an inline arrow would defeat that by handing each one a new
   * prop on every render. Opening a panel used to re-render the whole day — photo cards
   * under Motion's `layout` and hand-drawn charts — on the same frame the panel began its
   * spring.
   *
   * A sheet opens, and a page arrives, in a transition (`startTransition`): React builds it
   * a little at a time, letting each frame through, instead of in one block. On a slow phone
   * that block was a third of a second to a second with nothing moving (the owner's Xiaomi,
   * October 2026); the press is answered at once (the bar's pill moves), and what was on
   * screen stays alive until the new one is ready.
   */
  const openSheet = useCallback((next: Sheet) => startTransition(() => setSheet(next)), []);
  const openNewHabit = useCallback(() => openSheet({ kind: 'habit', habit: null }), [openSheet]);
  const openHabit = useCallback((habit: Habit) => openSheet({ kind: 'habit', habit }), [openSheet]);
  const openSettings = useCallback(() => openSheet({ kind: 'settings' }), [openSheet]);
  const openJournal = useCallback(
    (dateKey: string, rating: DayRating | null) =>
      openSheet({ kind: 'journal', dateKey, rating, required: false }),
    [openSheet],
  );
  const closeSheet = useCallback(() => setSheet(null), []);
  const navigate = useCallback((next: View) => {
    setTarget(next);
    startTransition(() => setView(next));
  }, []);
  // A new page starts at its top. After it is painted, not as it mounts: scrolling then made
  // the browser lay out the whole arriving page on the spot (60 to 110 ms on a slow phone).
  // The page fades in from nothing, so the frame before the scroll is not seen.
  useEffect(() => {
    if (window.scrollY > 0) window.scrollTo({ top: 0 });
  }, [view]);
  const openMeditation = useCallback(() => navigate('meditation'), [navigate]);

  /**
   * Dark mode (`themePref`) is the night theme on every page, the Gym included. The theme
   * lives on <html>, so the header, the page and a sheet opened from it all switch together;
   * every neutral is a CSS variable. Changing the mode is made with the page on screen, so
   * it cross-fades the whole window (a view transition) where the webview has them, instead
   * of repainting in one frame.
   *
   * The Gym page used to be night-dark whatever the mode; the owner wanted it to follow the
   * mode like the rest, so no page has a theme of its own any more.
   */
  const dark = useDarkMode();
  const lastDark = useRef(dark);
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      root.dataset.theme = dark ? 'night' : '';
      // A phone's browser bar (and an installed app's status bar) in the page's own canvas,
      // whatever the system's mode: the chosen one may differ from it.
      for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
        m.content = dark ? '#0c0b0a' : '#fbfaf7';
      }
    };
    const modeChanged = lastDark.current !== dark;
    lastDark.current = dark;
    if (!modeChanged) {
      apply();
      return;
    }
    // Every colour transition on the page is held while the theme changes (`theme-switching`
    // in index.css). Otherwise each button, card and field eased to its new colour at once,
    // and the whole page was repainted on every frame of it: the owner found every page
    // stalling on the switch. Measured on Today: 255 ms of GPU work, 26 ms with them held.
    // The cross-fade is the view transition's; nothing else needs to move.
    root.classList.add('theme-switching');
    const release = () => {
      // A frame after the last style, so lifting the hold starts no transition of its own.
      requestAnimationFrame(() => root.classList.remove('theme-switching'));
    };
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };
    if (doc.startViewTransition) {
      doc.startViewTransition(apply).finished.then(release, release);
    } else {
      apply();
      // Style resolved now, with transitions still held, before the hold is lifted.
      getComputedStyle(root).getPropertyValue('color');
      release();
    }
  }, [dark]);

  /**
   * Yesterday, if it was left open, has to be closed before anything else.
   *
   * Checked on start and whenever the date rolls over while the app is open. The sheet
   * cannot be dismissed — that is the point of it — and only ever asks for one day.
   */
  const days = useAppStore((s) => s.data.days);
  const since = useAppStore((s) => s.data.since);
  const sections = useAppStore((s) => s.data.sections);
  const [dayKey, setDayKey] = useState(() => dkey(todayFn()));
  useEffect(() => {
    const id = setInterval(() => setDayKey(dkey(todayFn())), 60_000);
    return () => clearInterval(id);
  }, []);
  // The first-run setup comes before anything else; Settings can bring it back to change
  // the details and the plan.
  const setupDone = useAppStore((s) => s.data.profile.setupDone);
  const [changingSetup, setChangingSetup] = useState(false);
  const inSetup = !setupDone || changingSetup;
  const openSetup = useCallback(() => {
    setSheet(null);
    setChangingSetup(true);
  }, []);
  const closeSetup = useCallback(() => setChangingSetup(false), []);

  // The journal belongs to Mood: with Mood turned off, yesterday is not asked for — nor
  // before the setup is through.
  const pending = setupDone && sections.mood ? pendingDay(days, todayFn(), since) : null;

  // A page whose section was just turned off gives way to Today.
  useEffect(() => {
    if (!viewOn(view, sections)) navigate('today');
  }, [view, sections, navigate]);

  /**
   * The page remounts when the date rolls over, so every section re-reads "today" at
   * midnight: the habit wall and the day's figures start the new day empty. The focus timer
   * and a meditation are not in any page's state (`timerStore`, `meditation/session`), so
   * either carries on across it.
   */
  const pageKey = `${view}:${dayKey}`;

  /** A page, by its view. Every page is memoised, and these handlers are stable. */
  const renderPage = useCallback(
    (v: View) =>
      v === 'today' ? (
        <TodayPage
          onAddHabit={openNewHabit}
          onEditHabit={openHabit}
          onOpenMeditation={openMeditation}
          onCloseDay={openJournal}
          onNavigate={navigate}
        />
      ) : v === 'meditation' ? (
        <MeditationPage />
      ) : v === 'study' ? (
        <StudyPage />
      ) : v === 'gym' ? (
        <GymPage />
      ) : v === 'calories' ? (
        <CaloriesPage />
      ) : v === 'mood' ? (
        <MoodPage onWrite={openJournal} />
      ) : v === 'cycle' ? (
        <CyclePage />
      ) : (
        <QuitPage />
      ),
    [openNewHabit, openHabit, openMeditation, openJournal, navigate],
  );
  // A swipe on a phone ends with the page it pulled in already built and on screen: it
  // takes the page's place at once, no transition.
  const swipeTo = useCallback((v: View) => {
    setTarget(v);
    setView(v);
  }, []);
  const phone = usePhone();
  const pictureBehind = useCallback(
    (v: View) => (v === 'study' ? <StudyPictureLayer /> : null),
    [],
  );
  // The Study page's picture is fixed behind the page, outside it: a swipe takes it along.
  const pictureFollows = useCallback(
    (v: View) =>
      v === 'study' ? document.querySelector<HTMLElement>('[data-study-backdrop]') : null,
    [],
  );

  useEffect(() => {
    // Not over Settings: going back to a copy there can leave yesterday open, and the sheet
    // taking Settings' place took the restore's Undo with it. It asks once Settings closes.
    if (sheet?.kind === 'settings') return;
    if (pending && !(sheet?.kind === 'journal' && sheet.dateKey === pending)) {
      setSheet({ kind: 'journal', dateKey: pending, rating: null, required: true });
    } else if (!pending && sheet?.kind === 'journal' && sheet.required) {
      // The record changed under it (a restore): the day it asks for is no longer open, or
      // Mood is off. It cannot be dismissed, so it would otherwise never go.
      setSheet(null);
    }
    // `dayKey` re-runs this when midnight passes with the app open.
  }, [pending, dayKey, sheet]);

  // A habit a page finishes — the Study timer, a workout, the journal — is announced here,
  // whichever page it happened on.
  useLinkedCompletion(view === 'today');
  // The focus timer runs above the pages, so a session keeps going on any of them.
  useTimerEngine();
  // The tray menu's Quit (desktop app only).
  useTray();

  const justDone = useAppStore((s) => s.justDone);
  const clearJustDone = useAppStore((s) => s.clearJustDone);
  const addHabit = useAppStore((s) => s.addHabit);
  const updateHabit = useAppStore((s) => s.updateHabit);
  const removeHabit = useAppStore((s) => s.removeHabit);
  const setArchived = useAppStore((s) => s.setArchived);

  // The stamp lands once; clearing the flag stops it replaying on the next render.
  useEffect(() => {
    if (!justDone) return;
    const id = setTimeout(clearJustDone, 800);
    return () => clearTimeout(id);
  }, [justDone, clearJustDone]);

  return (
    // Animations are always on — not a setting, and not the operating system's call either.
    // Windows ships animation effects off on many machines, which used to freeze this app.
    <MotionConfig reducedMotion="never">
      <AnimatePresence mode="wait" initial={false}>
        {inSetup ? (
          <motion.div
            key="setup"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={smooth}
          >
            <SetupFlow mode={setupDone ? 'edit' : 'first'} onDone={closeSetup} />
          </motion.div>
        ) : (
          <motion.div
            key="app"
            className="min-h-screen flex flex-col"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={smooth}
          >
            <Header
              view={target}
              onNavigate={navigate}
              onAddHabit={openNewHabit}
              onSettings={openSettings}
            />

            {/* The Study page's picture, if one is chosen. Here rather than in the page, so
                it fades out as the page does instead of vanishing with it, and ahead of
                `main`, which is positioned so that it paints over it. */}
            <StudyBackdrop on={view === 'study'} instant={phone} />

            {/* `mx-auto` — without it the whole app hugs the left edge of a wide window. */}
            {/* On a phone the page keeps clear of the bar at its foot (`BottomNav`). */}
            {/* On a phone the page's own slot holds its side and top padding (`Pager`), the
                same whether it is on screen or waiting beside it. */}
            <main
              className={`relative flex-1 w-full max-w-[1500px] mx-auto ${
                phone ? '' : 'px-4 md:px-8 pt-6 md:pt-11'
              } pb-[calc(88px+env(safe-area-inset-bottom))] md:pb-11`}
            >
              {/* On a phone the pages sit side by side and a swipe goes to the next
                  (`Pager`). Elsewhere the page fades in as it arrives, and only fades:
                  opacity is drawn by the compositor, so it stays smooth while the page's own
                  work goes on (a rise in `y` is worked out on the main thread, frame by
                  frame). The page going does not wait to fade out: the new one is built in a
                  transition while it stays, and then takes its place. */}
              {phone ? (
                <Pager
                  view={view}
                  dayKey={dayKey}
                  items={navFor(sections)}
                  render={renderPage}
                  behind={pictureBehind}
                  follow={pictureFollows}
                  onSwipe={swipeTo}
                />
              ) : (
                <motion.div
                  key={pageKey}
                  className="space-y-section"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={smooth}
                >
                  {renderPage(view)}
                </motion.div>
              )}
            </main>

            <BottomNav view={target} onNavigate={navigate} />

            {/* One AnimatePresence for every sheet, so closing one and opening the next
            crossfades instead of cutting. */}
            <AnimatePresence mode="wait">
              {sheet?.kind === 'habit' ? (
                <HabitPanel
                  key="habit"
                  habit={sheet.habit}
                  onClose={closeSheet}
                  onArchive={
                    sheet.habit
                      ? () => {
                          const { id, name } = sheet.habit!;
                          setArchived(id, true);
                          closeSheet();
                          toast(t('app.habitArchived', { name }), 'neutral', 'inventory_2');
                        }
                      : undefined
                  }
                  onDelete={
                    sheet.habit
                      ? () => {
                          const { id, name } = sheet.habit!;
                          removeHabit(id);
                          closeSheet();
                          toast(t('app.habitDeleted', { name }), 'neutral', 'delete');
                        }
                      : undefined
                  }
                  onSubmit={(draft) => {
                    if (sheet.habit) {
                      updateHabit(sheet.habit.id, draft);
                      toast.done(t('app.habitSaved'));
                    } else {
                      addHabit(draft);
                      toast.done(t('app.habitAdded', { name: draft.name }));
                    }
                    closeSheet();
                  }}
                />
              ) : null}

              {sheet?.kind === 'settings' ? (
                <SettingsPanel key="settings" onClose={closeSheet} onChangeDetails={openSetup} />
              ) : null}

              {sheet?.kind === 'journal' ? (
                <JournalPanel
                  key={`journal-${sheet.dateKey}`}
                  dateKey={sheet.dateKey}
                  initialRating={sheet.rating}
                  required={sheet.required}
                  onClose={closeSheet}
                />
              ) : null}
            </AnimatePresence>

            {/* A meditation covers the window while it is under way, begun on Today or on its
                page; above the pages, so it survives any of them changing. */}
            <MeditationSession />
          </motion.div>
        )}
      </AnimatePresence>

      <Toast />
    </MotionConfig>
  );
}

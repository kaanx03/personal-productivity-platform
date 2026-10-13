import { useCallback, useEffect, useRef, useState } from 'react';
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
import { SettingsPanel } from '../features/settings/SettingsPanel';
import { QuitPage } from '../features/quit/QuitPage';
import { SetupFlow } from '../features/setup/SetupFlow';
import { StudyPage } from '../features/focus/StudyPage';
import { StudyBackdrop } from '../features/focus/BackgroundPanel';
import { BottomNav } from './BottomNav';
import { useTimerEngine } from '../features/focus/useFocusTimer';
import { useTray } from './useTray';
import { useDarkMode } from '../lib/themePref';
import { t } from '../i18n';
import { smooth } from '../lib/motion';
import { toast } from '../lib/toast';
import { useAppStore } from '../store/useAppStore';
import { Header } from './Header';
import { viewOn, type View } from './nav';

/** One sheet at a time, as a single discriminated state rather than a row of booleans. */
type Sheet =
  | { kind: 'habit'; habit: Habit | null }
  | { kind: 'settings' }
  | { kind: 'journal'; dateKey: string; rating: DayRating | null; required: boolean }
  | null;

export function App() {
  const [view, setView] = useState<View>('today');
  const [sheet, setSheet] = useState<Sheet>(null);

  /**
   * Stable handlers, so the page below does not re-render when a sheet opens.
   *
   * Every section is memoised; an inline arrow would defeat that by handing each one a new
   * prop on every render. Opening a panel used to re-render the whole day — photo cards
   * under Motion's `layout` and hand-drawn charts — on the same frame the panel began its
   * spring.
   */
  const openNewHabit = useCallback(() => setSheet({ kind: 'habit', habit: null }), []);
  const openHabit = useCallback((habit: Habit) => setSheet({ kind: 'habit', habit }), []);
  const openSettings = useCallback(() => setSheet({ kind: 'settings' }), []);
  const openJournal = useCallback(
    (dateKey: string, rating: DayRating | null) =>
      setSheet({ kind: 'journal', dateKey, rating, required: false }),
    [],
  );
  const closeSheet = useCallback(() => setSheet(null), []);
  const navigate = useCallback((next: View) => {
    setView(next);
    window.scrollTo({ top: 0 });
  }, []);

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
   */
  const pageKey = `${view}:${dayKey}`;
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
              view={view}
              onNavigate={navigate}
              onAddHabit={openNewHabit}
              onSettings={openSettings}
            />

            {/* The Study page's picture, if one is chosen. Here rather than in the page, so
                it fades out as the page does instead of vanishing with it, and ahead of
                `main`, which is positioned so that it paints over it. */}
            <StudyBackdrop on={view === 'study'} />

            {/* `mx-auto` — without it the whole app hugs the left edge of a wide window. */}
            {/* On a phone the page keeps clear of the bar at its foot (`BottomNav`). */}
            <main className="relative flex-1 w-full max-w-[1500px] mx-auto px-4 md:px-8 pt-6 md:pt-11 pb-[calc(88px+env(safe-area-inset-bottom))] md:pb-11">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={pageKey}
                  className="space-y-section"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  transition={{ type: 'spring', stiffness: 280, damping: 32, mass: 0.9 }}
                >
                  {view === 'today' ? (
                    <TodayPage
                      onAddHabit={openNewHabit}
                      onEditHabit={openHabit}
                      onCloseDay={openJournal}
                      onNavigate={navigate}
                    />
                  ) : view === 'study' ? (
                    <StudyPage />
                  ) : view === 'gym' ? (
                    <GymPage />
                  ) : view === 'calories' ? (
                    <CaloriesPage />
                  ) : view === 'mood' ? (
                    <MoodPage onWrite={openJournal} />
                  ) : view === 'cycle' ? (
                    <CyclePage />
                  ) : (
                    <QuitPage />
                  )}
                </motion.div>
              </AnimatePresence>
            </main>

            <BottomNav view={view} onNavigate={navigate} />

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

          </motion.div>
        )}
      </AnimatePresence>

      <Toast />
    </MotionConfig>
  );
}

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
import { JournalPanel } from '../features/mood/JournalPanel';
import { MoodPage } from '../features/mood/MoodPage';
import { SettingsPanel } from '../features/settings/SettingsPanel';
import { WelcomePanel } from '../features/settings/WelcomePanel';
import { StudyPage } from '../features/focus/StudyPage';
import { useTimerEngine } from '../features/focus/useFocusTimer';
import { useProfile } from '../lib/profilePref';
import { useWidgetHost } from '../widgets/useWidgetHost';
import { useDarkMode } from '../lib/themePref';
import { toast } from '../lib/toast';
import { useAppStore } from '../store/useAppStore';
import { Header } from './Header';
import type { View } from './nav';

/** One sheet at a time, as a single discriminated state rather than a row of booleans. */
type Sheet =
  | { kind: 'habit'; habit: Habit | null }
  | { kind: 'settings' }
  | { kind: 'journal'; dateKey: string; rating: DayRating | null; required: boolean }
  | { kind: 'welcome' }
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
   * The Gym page is night-dark. The theme lives on <html>, so the header, the page and a
   * sheet opened from it all switch together; every neutral is a CSS variable.
   *
   * It switches once the old page has faded out, not on the click: flipping it at once
   * repainted the page still leaving in the other theme — a flash of Today in black on the
   * way to Gym. `themeView` follows `view` from `onExitComplete`, and the canvas eases
   * between the two while nothing is on it.
   *
   * Dark mode (`themePref`) is the same night theme on every page. Changing the mode is
   * the one switch made with the page on screen, so it cross-fades the whole window
   * (a view transition) where the webview has them, instead of repainting in one frame.
   */
  const [themeView, setThemeView] = useState<View>(view);
  const viewRef = useRef(view);
  viewRef.current = view;
  const settleTheme = useCallback(() => setThemeView(viewRef.current), []);
  const dark = useDarkMode();
  const lastDark = useRef(dark);
  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.theme = themeView === 'gym' || dark ? 'night' : '';
    };
    const modeChanged = lastDark.current !== dark;
    lastDark.current = dark;
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (modeChanged && themeView !== 'gym' && doc.startViewTransition)
      doc.startViewTransition(apply);
    else apply();
  }, [themeView, dark]);

  /**
   * Yesterday, if it was left open, has to be closed before anything else.
   *
   * Checked on start and whenever the date rolls over while the app is open. The sheet
   * cannot be dismissed — that is the point of it — and only ever asks for one day.
   */
  const days = useAppStore((s) => s.data.days);
  const since = useAppStore((s) => s.data.since);
  const [dayKey, setDayKey] = useState(() => dkey(todayFn()));
  useEffect(() => {
    const id = setInterval(() => setDayKey(dkey(todayFn())), 60_000);
    return () => clearInterval(id);
  }, []);
  const pending = pendingDay(days, todayFn(), since);

  /**
   * The page remounts when the date rolls over, so every section re-reads "today" at
   * in its records), and so do the habit wall and the day's figures. The focus timer is
   * not in any page's state (`timerStore`), so a session that crosses midnight carries on.
   */
  const pageKey = `${view}:${dayKey}`;
  useEffect(() => {
    if (pending && !(sheet?.kind === 'journal' && sheet.dateKey === pending)) {
      setSheet({ kind: 'journal', dateKey: pending, rating: null, required: true });
    }
    // `dayKey` re-runs this when midnight passes with the app open.
  }, [pending, dayKey, sheet]);

  // The first open asks for a name, once — after yesterday's journal, if that is owed, and
  // never over another sheet.
  const welcomed = useProfile((s) => s.profile.welcomed);
  useEffect(() => {
    if (!welcomed && !pending && sheet === null) setSheet({ kind: 'welcome' });
  }, [welcomed, pending, sheet]);

  // A habit a page finishes — the Study timer, a workout, the journal — is announced here,
  // whichever page it happened on.
  useLinkedCompletion(view === 'today');
  // The focus timer runs above the pages, so a session keeps going on any of them.
  useTimerEngine();
  // The desktop widgets and the tray menu (desktop app only).
  useWidgetHost();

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
      <div className="min-h-screen flex flex-col">
        <Header
          view={view}
          onNavigate={navigate}
          onAddHabit={openNewHabit}
          onSettings={openSettings}
        />

        {/* `mx-auto` — without it the whole app hugs the left edge of a wide window. */}
        <main className="flex-1 w-full max-w-[1500px] mx-auto px-5 md:px-8 py-9 md:py-11">
          <AnimatePresence mode="wait" initial={false} onExitComplete={settleTheme}>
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
                <StudyPage onSettings={openSettings} />
              ) : view === 'gym' ? (
                <GymPage />
              ) : (
                <MoodPage onWrite={openJournal} />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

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
                      toast(`${name} archived. Restore it in Settings.`, 'neutral', 'inventory_2');
                    }
                  : undefined
              }
              onDelete={
                sheet.habit
                  ? () => {
                      const { id, name } = sheet.habit!;
                      removeHabit(id);
                      closeSheet();
                      toast(`${name} deleted.`, 'neutral', 'delete');
                    }
                  : undefined
              }
              onSubmit={(draft) => {
                if (sheet.habit) {
                  updateHabit(sheet.habit.id, draft);
                  toast.done('Habit saved.');
                } else {
                  addHabit(draft);
                  toast.done(`${draft.name} added.`);
                }
                closeSheet();
              }}
            />
          ) : null}

          {sheet?.kind === 'welcome' ? <WelcomePanel key="welcome" onClose={closeSheet} /> : null}

          {sheet?.kind === 'settings' ? (
            <SettingsPanel key="settings" onClose={closeSheet} />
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

        <Toast />
      </div>
    </MotionConfig>
  );
}

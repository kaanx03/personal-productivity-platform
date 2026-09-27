import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { Toast } from '../components/ui/Toast';
import { FocusSection } from '../features/focus/FocusSection';
import { NutritionSection } from '../features/nutrition/NutritionSection';
import { DayHeader } from '../features/habits/DayHeader';
import { HabitPanel } from '../features/habits/HabitPanel';
import { HabitsView } from '../features/habits/HabitsView';
import { SettingsPanel } from '../features/settings/SettingsPanel';
import type { Habit } from '../domain/types';
import { isReduced, motionConfigValue, useMotionPref } from '../lib/motionPref';
import { toast } from '../lib/toast';
import { useAppStore } from '../store/useAppStore';
import { Header } from './Header';

/** One sheet at a time, as a single discriminated state rather than two booleans. */
type Sheet = { kind: 'habit'; habit: Habit | null } | { kind: 'settings' } | null;

export function App() {
  const [sheet, setSheet] = useState<Sheet>(null);

  /**
   * Stable handlers, so the page below does not re-render when a sheet opens.
   *
   * Every section is memoised; an inline arrow would defeat that by handing each one a new
   * prop on every render. Opening a panel used to re-render the whole day — five photo
   * cards under Motion's `layout` (which re-measures all of them), two hand-drawn charts
   * and the meal list — on the same frame the panel began its spring.
   */
  const openNewHabit = useCallback(() => setSheet({ kind: 'habit', habit: null }), []);
  const openHabit = useCallback((habit: Habit) => setSheet({ kind: 'habit', habit }), []);
  const openSettings = useCallback(() => setSheet({ kind: 'settings' }), []);
  const closeSheet = useCallback(() => setSheet(null), []);
  const goHome = useCallback(() => window.scrollTo({ top: 0, behavior: 'smooth' }), []);

  const motionPref = useMotionPref((s) => s.pref);

  // CSS and Motion have to agree, so the resolved answer is mirrored onto <html>
  // and every stylesheet rule keys off that rather than off the media query.
  useEffect(() => {
    document.documentElement.dataset.motion = isReduced(motionPref) ? 'reduced' : 'full';
  }, [motionPref]);

  /**
   * Tell CSS that a sheet is open, so the glass can stop being glass.
   *
   * `backdrop-filter` is nearly free while nothing moves over it, and ruinous the moment
   * something does: the panel's full-screen scrim makes the compositor re-evaluate every
   * filter beneath it on every frame of the spring. Measured at 409 ms on the worst frame
   * the sheet is open, so nobody can see what they are giving up.
   */
  useEffect(() => {
    document.documentElement.dataset.sheet = sheet ? 'open' : '';
  }, [sheet]);

  const justDone = useAppStore((s) => s.justDone);
  const clearJustDone = useAppStore((s) => s.clearJustDone);
  const addHabit = useAppStore((s) => s.addHabit);
  const updateHabit = useAppStore((s) => s.updateHabit);
  const removeHabit = useAppStore((s) => s.removeHabit);

  // The stamp lands once; clearing the flag stops it replaying on the next render.
  useEffect(() => {
    if (!justDone) return;
    const id = setTimeout(clearJustDone, 800);
    return () => clearTimeout(id);
  }, [justDone, clearJustDone]);

  return (
    <MotionConfig reducedMotion={motionConfigValue(motionPref)}>
      <div className="min-h-screen flex flex-col">
        <Header onHome={goHome} onAddHabit={openNewHabit} onSettings={openSettings} />

        {/* `mx-auto` — without it the whole app hugs the left edge of a wide window. */}
        <main className="flex-1 w-full max-w-[1500px] mx-auto px-5 md:px-8 py-9 md:py-11 space-y-section">
          {/* The day in the order it is lived: the date, what the clock is due to ask of
              you, what you are doing this minute, what you meant to do today, and last —
              because it moves slowest — what you ate and what you weigh. */}
          <DayHeader />
          <FocusSection onSettings={openSettings} />
          <HabitsView onAdd={openNewHabit} onEdit={openHabit} />
          <NutritionSection />
        </main>

        {/* One AnimatePresence for both sheets, so closing one and opening the other
            crossfades instead of cutting. */}
        <AnimatePresence mode="wait">
          {sheet?.kind === 'habit' ? (
            <HabitPanel
              key="habit"
              habit={sheet.habit}
              onClose={closeSheet}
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

          {sheet?.kind === 'settings' ? (
            <SettingsPanel key="settings" onClose={closeSheet} />
          ) : null}
        </AnimatePresence>

        <Toast />
      </div>
    </MotionConfig>
  );
}

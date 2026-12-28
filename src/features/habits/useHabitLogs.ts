import { useMemo } from 'react';
import { effectiveLogs, type LinkSources } from '../../domain/links';
import { effectiveMeditation } from '../../domain/meditation';
import { effectiveSteps } from '../../domain/steps';
import type { Habit, LogMap, MeditationMap, StepsMap } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';

/**
 * What a linked habit reads, from the store. Each piece is selected on its own — a
 * selector that built this object would hand back a new one on every call, which Zustand
 * v5 treats as a change and renders forever.
 */
export function useLinkSources(): LinkSources {
  const focus = useAppStore((s) => s.data.focus);
  const workouts = useAppStore((s) => s.data.workouts);
  const workoutDraft = useAppStore((s) => s.data.workoutDraft);
  const days = useAppStore((s) => s.data.days);
  const steps = useAppStore((s) => s.data.steps);
  const meditation = useAppStore((s) => s.data.meditation);
  return useMemo(
    () => ({ focus, workouts, workoutDraft, days, steps, meditation }),
    [focus, workouts, workoutDraft, days, steps, meditation],
  );
}

/**
 * The last result, shared. Half a dozen places read the effective logs at once — App, the
 * day header, the wall, the overview, insights — and each `useMemo` of its own walked the
 * whole history again for the same change. The inputs are immutable, so the same eight
 * references mean the same answer.
 */
let last: { key: readonly unknown[]; logs: LogMap } | null = null;

function shared(logs: LogMap, habits: readonly Habit[], src: LinkSources): LogMap {
  const key = [
    logs,
    habits,
    src.focus,
    src.workouts,
    src.workoutDraft,
    src.days,
    src.steps,
    src.meditation,
  ];
  if (last && last.key.every((v, i) => v === key[i])) return last.logs;
  const out = effectiveLogs(logs, habits, src);
  last = { key, logs: out };
  return out;
}

/**
 * The habit logs as the wall should see them: the stored entries, with every linked
 * habit's page value folded in (`effectiveLogs`). Read this, not `data.logs`, anywhere a
 * habit's value, done state or streak is shown.
 */
export function useHabitLogs(): LogMap {
  const logs = useAppStore((s) => s.data.logs);
  const habits = useAppStore((s) => s.data.habits);
  const src = useLinkSources();
  return useMemo(() => shared(logs, habits, src), [logs, habits, src]);
}

/**
 * The day's steps as the Gym page and its report show them: the counts kept, with a walk
 * habit's own entry folded in where it is larger (`effectiveSteps`), so they always read
 * the number the walk's card on Today does.
 */
export function useSteps(): StepsMap {
  const steps = useAppStore((s) => s.data.steps);
  const logs = useAppStore((s) => s.data.logs);
  const habits = useAppStore((s) => s.data.habits);
  return useMemo(() => effectiveSteps(steps, logs, habits), [steps, logs, habits]);
}

/**
 * The minutes meditated each day as its page, the strip on Today and its report show them:
 * the ones kept, with a timed meditation habit's own entry folded in where it is larger
 * (`effectiveMeditation`), as `useSteps` does for a walk.
 */
export function useMeditationMinutes(): MeditationMap {
  const meditation = useAppStore((s) => s.data.meditation);
  const logs = useAppStore((s) => s.data.logs);
  const habits = useAppStore((s) => s.data.habits);
  return useMemo(() => effectiveMeditation(meditation, logs, habits), [meditation, logs, habits]);
}

import { useMemo } from 'react';
import { effectiveLogs, type LinkSources } from '../../domain/links';
import type { LogMap } from '../../domain/types';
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
  return useMemo(
    () => ({ focus, workouts, workoutDraft, days }),
    [focus, workouts, workoutDraft, days],
  );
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
  return useMemo(() => effectiveLogs(logs, habits, src), [logs, habits, src]);
}

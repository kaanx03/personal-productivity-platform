import { useEffect, useRef } from 'react';
import { dkey, today as todayFn } from '../../domain/dates';
import { isDone } from '../../domain/habits';
import { doneByLink, linkOf } from '../../domain/links';
import { dueOn } from '../../domain/weekly';
import { t } from '../../i18n';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';
import { useHabitLogs, useLinkSources } from './useHabitLogs';

/**
 * Says so when a page finishes a habit — the sixth hour on the Study timer, the first set
 * of a gym day, the journal saved — wherever that happens.
 *
 * It watches which of today's linked habits their pages have completed and, for one that
 * joins the set, raises the toast and the stamp. Not on the first look and not on a new
 * day: habits already done when the app opens were done before, not just now. And not for
 * one already marked by hand, which had its moment then. `quiet` drops the toast while
 * Today is on screen: the card's own stamp is already saying it.
 */
export function useLinkedCompletion(quiet: boolean): void {
  const habits = useAppStore((s) => s.data.habits);
  const logs = useAppStore((s) => s.data.logs);
  const markJustDone = useAppStore((s) => s.markJustDone);
  const src = useLinkSources();
  // Whether a weekly habit is still due reads the page-filled days too; whether it was
  // marked by hand reads the stored entries alone.
  const effective = useHabitLogs();

  const today = todayFn();
  const key = dkey(today);
  // A string, so the effect below runs when the set changes rather than on every render.
  const done = habits
    .filter((h) => dueOn(effective, h, today) && doneByLink(h, src, key))
    .map((h) => h.id)
    .join(',');

  const seen = useRef<{ key: string; ids: Set<string> } | null>(null);
  useEffect(() => {
    const ids = new Set(done ? done.split(',') : []);
    const before = seen.current;
    seen.current = { key, ids };
    if (!before || before.key !== key) return;
    for (const id of ids) {
      if (before.ids.has(id)) continue;
      const habit = habits.find((h) => h.id === id);
      if (!habit || isDone(logs, habit, key)) continue;
      const link = linkOf(habit);
      if (!quiet) {
        // "Journal done — from Journal." says the page twice; the name alone is enough then.
        const page = link ? t(`link.${link}`) : '';
        toast.done(
          page && page.toLowerCase() !== habit.name.trim().toLowerCase()
            ? t('app.linkedDoneFrom', { name: habit.name, page })
            : t('app.linkedDone', { name: habit.name }),
        );
      }
      markJustDone(id);
    }
    // `habits` and `logs` are read for names and the manual check, not as triggers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, key]);
}

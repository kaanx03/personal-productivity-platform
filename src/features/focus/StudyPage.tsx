import { memo } from 'react';
import { dkey, today as todayFn } from '../../domain/dates';
import { formatDuration } from '../../domain/duration';
import { useAppStore } from '../../store/useAppStore';
import { FocusTimer } from './FocusTimer';
import { FocusWeek } from './FocusWeek';
import { Topics } from './Topics';

/**
 * Study: the timer, the week it adds up to, and what it was spent on.
 *
 * The timer moved here from Today. It answers "am I doing it now", which is a question
 * for a desk session rather than for the morning glance Today is for.
 */
function StudyPageInner({ onSettings }: { onSettings: () => void }) {
  const minutes = useAppStore((s) => s.data.focus[dkey(todayFn())] ?? 0);
  return (
    <>
      <header>
        <p className="font-ui text-label uppercase text-ink-3">Study</p>
        <h1 className="mt-2 font-display text-display-sm text-ink">
          {minutes >= 1
            ? `${formatDuration(Math.round(minutes))} focused today`
            : 'Nothing focused yet today'}
        </h1>
      </header>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <FocusTimer onSettings={onSettings} />
        <FocusWeek />
      </div>
      <Topics />
    </>
  );
}

/** Memoised: the page must not re-render when a sheet opens or closes above it. */
export const StudyPage = memo(StudyPageInner);

import { memo } from 'react';
import { dkey, today as todayFn } from '../../domain/dates';
import { useI18n } from '../../i18n';
import { useAppStore } from '../../store/useAppStore';
import { FocusTimer } from './FocusTimer';
import { FocusWeek } from './FocusWeek';
import { StudyGoals } from './StudyGoals';
import { Topics } from './Topics';

/**
 * Study: the timer, the week it adds up to, and what it was spent on.
 *
 * The timer moved here from Today. It answers "am I doing it now", which is a question
 * for a desk session rather than for the morning glance Today is for. Study habits read
 * this page's time, and show their goals under the headline.
 */
function StudyPageInner({ onSettings }: { onSettings: () => void }) {
  const minutes = useAppStore((s) => s.data.focus[dkey(todayFn())] ?? 0);
  const tx = useI18n();
  return (
    <>
      <header>
        <p className="font-ui text-label uppercase text-ink-3">{tx.t('nav.study')}</p>
        <h1 className="mt-2 font-display text-display-sm text-ink">
          {minutes >= 1
            ? tx.t('study.focusedToday', { time: tx.duration(Math.round(minutes)) })
            : tx.t('study.nothingYet')}
        </h1>
        <StudyGoals />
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

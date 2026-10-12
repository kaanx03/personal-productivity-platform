import { memo } from 'react';
import { dkey, today as todayFn } from '../../domain/dates';
import { useI18n } from '../../i18n';
import { useAppStore } from '../../store/useAppStore';
import { useStudyPicture } from './useStudyPicture';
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
 *
 * With a picture behind the page (`StudyBackdrop`, drawn by `App`), the whole page turns to
 * glass over it (the owner's request, October 2026): night's palette, so the words are light
 * in either theme, with every card and well translucent (`.glass` in `index.css`). The
 * headline and the goals under it are white on the picture itself.
 */
function StudyPageInner() {
  const minutes = useAppStore((s) => s.data.focus[dkey(todayFn())] ?? 0);
  const tx = useI18n();
  const photo = useStudyPicture() !== undefined;
  return (
    // `text-ink` again: what is not given a colour inherits the body's, worked out with
    // the page's own theme rather than with night's.
    <div
      data-theme={photo ? 'night' : undefined}
      className={`space-y-section ${photo ? 'glass text-ink' : ''}`}
    >
      <header className={photo ? 'on-dark [text-shadow:0_1px_3px_rgba(8,9,12,0.5)]' : undefined}>
        <p className={`font-ui text-label uppercase ${photo ? 'text-white/85' : 'text-ink-3'}`}>
          {tx.t('nav.study')}
        </p>
        <h1 className={`mt-2 font-display text-display-sm ${photo ? 'text-white' : 'text-ink'}`}>
          {minutes >= 1
            ? tx.t('study.focusedToday', { time: tx.duration(Math.round(minutes)) })
            : tx.t('study.nothingYet')}
        </h1>
        <StudyGoals onPhoto={photo} />
      </header>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <FocusTimer />
        <FocusWeek />
      </div>
      <Topics />
    </div>
  );
}

/** Memoised: the page must not re-render when a sheet opens or closes above it. */
export const StudyPage = memo(StudyPageInner);

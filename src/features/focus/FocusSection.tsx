import { memo } from 'react';
import { FocusTimer } from './FocusTimer';
import { FocusWeek } from './FocusWeek';

/**
 * Focus sits under the habit wall, not beside it and not on a tab of its own.
 *
 * The habits answer "what am I doing today"; the timer answers "am I doing it now". They
 * belong on the same screen in that order — the wall is what you open the app for, and the
 * timer is what you reach for once you have decided.
 */
function FocusSectionInner({ onSettings }: { onSettings: () => void }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <FocusTimer onSettings={onSettings} />
      <FocusWeek />
    </div>
  );
}

/**
 * Memoised: the page must not re-render when a sheet opens or closes above it. App hands
 * these stable callbacks (`useCallback`) precisely so this holds. Each section reads the
 * store itself, so its own data still updates normally.
 */
export const FocusSection = memo(FocusSectionInner);

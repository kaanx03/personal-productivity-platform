import type { AppState } from '../domain/types';

/**
 * `localStorage` (`lib/profilePref`, `lib/dailyPref`). They are part of the record now, so
 * a backup or an exported copy carries them. The first start on this version brings them
 * over — only where the record has nothing of its own for them yet.
 */

/** What the record lacks, filled from the old preferences. The same state when nothing is. */
export function mergeLegacyPrefs(
  state: AppState,
  legacy: LegacyPrefs,
): AppState {
  const patch: Partial<AppState> = {};
  if (!has('profile') && legacy.name) {
    patch.profile = normalizeProfile({ ...state.profile, firstName: legacy.name });
  }
  if (!has('goals')) patch.goals = normalizeGoals({ eat: legacy.eat, burn: legacy.burn });
  const changed = (Object.keys(patch) as (keyof AppState)[]).some(
    (k) => JSON.stringify(patch[k]) !== JSON.stringify(state[k]),
  );
  return changed ? { ...state, ...patch } : state;
}

import type { AppState } from './types';

const none = (m: object): boolean => Object.keys(m).length === 0;

/**
 * Whether a record holds nothing a person put there: the setup not done, no name, and
 * nothing entered on any page. The exercise library comes with every record, so it does
 * not count.
 *
 * A copy of such a record is a trap. The first start of a fresh install used to make its
 * daily backup at once, before the setup: a copy with nothing in it, listed as "Daily copy"
 * beside the real ones. The owner went back to it by mistake and the app opened on the
 * setup as if everything were gone. So a blank record is never copied by itself, never
 * restored, and never kept as the before-restore copy over one that has something in it.
 */
export function isBlankRecord(s: AppState): boolean {
  return (
    !s.profile.setupDone &&
    s.profile.firstName.trim() === '' &&
    s.habits.length === 0 &&
    none(s.logs) &&
    none(s.focus) &&
    none(s.meals) &&
    none(s.weights) &&
    none(s.burned) &&
    s.topics.length === 0 &&
    s.workouts.length === 0 &&
    s.workoutDraft === null &&
    none(s.days) &&
    none(s.cycle) &&
    s.quits.length === 0 &&
    none(s.steps) &&
    none(s.meditation)
  );
}

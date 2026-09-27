import { create } from 'zustand';

export type MotionPref = 'full' | 'system' | 'reduced';

const KEY = 'aura.motion';

/**
 * Whether the app animates.
 *
 * Windows ships "Animation effects" off on a lot of machines, and that flips
 * `prefers-reduced-motion: reduce` for every app on the system. Honouring it blindly meant
 * this app looked frozen on a machine whose owner never knowingly asked for that — so the
 * default here is `full`, and the OS preference is one of three explicit choices rather
 * than a silent override.
 *
 * `system` is still offered and still works; it is just not the default, because the
 * person who picks it should be the person who wants it.
 */
const read = (): MotionPref => {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
  return saved === 'system' || saved === 'reduced' || saved === 'full' ? saved : 'full';
};

type Store = {
  pref: MotionPref;
  set: (pref: MotionPref) => void;
};

export const useMotionPref = create<Store>((set) => ({
  pref: read(),
  set: (pref) => {
    localStorage.setItem(KEY, pref);
    set({ pref });
  },
}));

const systemPrefersReduced = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Resolves the three-way choice down to the one question everything else asks. */
export const isReduced = (pref: MotionPref): boolean =>
  pref === 'reduced' || (pref === 'system' && systemPrefersReduced());

/** What `MotionConfig` wants: never / always / defer to the OS. */
export const motionConfigValue = (pref: MotionPref): 'never' | 'always' | 'user' =>
  pref === 'full' ? 'never' : pref === 'reduced' ? 'always' : 'user';

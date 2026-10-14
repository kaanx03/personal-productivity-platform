import { createContext, useContext, useEffect, useRef } from 'react';

/**
 * A page's life on screen. On a phone the pages either side of the one on screen are built
 * ahead, out of sight, so a swipe shows them at once (`Pager`); a page that does something
 * as it is left (the Gym lets go of an empty workout) is told when it stops being the page
 * on screen, rather than waiting to be unmounted, which may now be a page or two later.
 *
 * It is a subscription, not a value: a value that changed with every swipe re-rendered the
 * whole Gym page as each swipe ended, which on a slow phone was a hitch.
 */
export type PageLife = {
  /** Whether the page is the one on screen. */
  active: () => boolean;
  /** Calls `cb` when the page stops being the one on screen; returns the unsubscribe. */
  onLeave: (cb: () => void) => () => void;
};

/** Everywhere but the phone's pager a page is on screen until it unmounts. */
const ALWAYS: PageLife = { active: () => true, onLeave: () => () => undefined };

export const PageLifeContext = createContext<PageLife>(ALWAYS);

/**
 * Runs `cb` when the page stops being the one on screen: as it is left, or as it unmounts
 * while still on screen. Read from where the call is made, never from a stale render.
 */
export function useLeave(cb: () => void): void {
  const life = useContext(PageLifeContext);
  const latest = useRef(cb);
  latest.current = cb;
  useEffect(() => {
    const off = life.onLeave(() => latest.current());
    return () => {
      off();
      if (life.active()) latest.current();
    };
  }, [life]);
}

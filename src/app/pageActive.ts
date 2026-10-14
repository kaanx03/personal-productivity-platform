import { createContext, useContext } from 'react';

/**
 * Whether the page is the one on screen. On a phone the pages either side of it are built
 * ahead, out of sight, so a swipe shows them at once (`Pager`); a page that does something
 * as it is left (the Gym lets go of an empty workout) asks this rather than waiting to be
 * unmounted, which now may be a page or two later. Everywhere else it is always true.
 */
export const PageActive = createContext(true);

export const usePageActive = (): boolean => useContext(PageActive);

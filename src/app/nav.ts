
export type View = (typeof VIEWS)[number];

/**
 * The pages, in the order the day uses them: what you meant to do, what the clock asks
 * the day went. Settings is not a page; it is a control in the header.
 */
export const NAV: { view: View; label: string; icon: string }[] = [
  { view: 'today', label: 'Today', icon: 'today' },
  { view: 'study', label: 'Study', icon: 'menu_book' },
  { view: 'gym', label: 'Gym', icon: 'fitness_center' },
  { view: 'mood', label: 'Mood', icon: 'mood' },
];

export const isView = (v: string): v is View => (VIEWS as readonly string[]).includes(v);

export const VIEWS = ['today', 'progress'] as const;

export type View = (typeof VIEWS)[number];

/**
 * Two screens. Today is where you log; Progress is where you look back. Settings is not
 * a destination — it is a control in the header, because it is used once a month.
 */
export const NAV: { view: View; label: string }[] = [
  { view: 'today', label: 'Today' },
  { view: 'progress', label: 'Progress' },
];

export const isView = (v: string): v is View => (VIEWS as readonly string[]).includes(v);

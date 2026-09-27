export const VIEWS = ['today', 'habits', 'quits', 'calendar', 'journal', 'settings'] as const;

export type View = (typeof VIEWS)[number];

export type NavItem = { view: View; icon: string; label: string };

/** Main navigation, in sidebar order. Settings sits apart, at the bottom. */
export const NAV: NavItem[] = [
  { view: 'today', icon: 'wb_sunny', label: 'Today' },
  { view: 'habits', icon: 'checklist', label: 'Habits' },
  { view: 'quits', icon: 'shield_moon', label: 'Quits' },
  { view: 'calendar', icon: 'calendar_month', label: 'Calendar' },
  { view: 'journal', icon: 'edit_note', label: 'Journal' },
];

export const SETTINGS_NAV: NavItem = { view: 'settings', icon: 'tune', label: 'Settings' };

export const isView = (v: string): v is View => (VIEWS as readonly string[]).includes(v);

import type { Sections } from '../domain/types';
import type { MessageKey } from '../i18n';

export const VIEWS = [
  'today',
  'meditation',
  'study',
  'gym',
  'calories',
  'mood',
  'cycle',
  'quit',
] as const;

export type View = (typeof VIEWS)[number];

/**
 * The pages, in the order the day uses them: what you meant to do, a quiet moment, what
 * you are learning, how you train and what you eat, and — last — how the day went. Settings is not a page; it is a control in the header.
 */
export type NavItem = { view: View; label: MessageKey; icon: string };

export const NAV: NavItem[] = [
  { view: 'today', label: 'nav.today', icon: 'today' },
  { view: 'meditation', label: 'nav.meditation', icon: 'self_improvement' },
  { view: 'study', label: 'nav.study', icon: 'menu_book' },
  { view: 'gym', label: 'nav.gym', icon: 'fitness_center' },
  { view: 'calories', label: 'nav.calories', icon: 'local_fire_department' },
  { view: 'mood', label: 'nav.mood', icon: 'mood' },
  { view: 'cycle', label: 'nav.cycle', icon: 'water_drop' },
  { view: 'quit', label: 'nav.quit', icon: 'block' },
];

/** Today is always there; every other page is shown only while its section is on. */
export const viewOn = (view: View, sections: Sections): boolean =>
  view === 'today' || sections[view];

/** The tabs for the sections a person uses, in the usual order. */
export const navFor = (sections: Sections) => NAV.filter((item) => viewOn(item.view, sections));

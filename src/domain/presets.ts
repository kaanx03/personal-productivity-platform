import { linkOf } from './links';
import type { BodyGoal, Habit, HabitCategory, HabitType, Section, Sections } from './types';

/**
 * The habits the first-run setup suggests. Each is an ordinary habit once added — the
 * setup only saves typing it — and uses a photo and unit the app already knows, so the
 * study, training, meditation and journal ones link to their pages the way any such habit would.
 *
 * Names are not here: a habit's name is recorded as typed, so it is written in the
 * language the setup is in (`preset.<id>` in `src/i18n`) at the moment it is added.
 */

export const PRESET_IDS = [
  'walk',
  'water',
  'read',
  'study',
  'train',
  'sleep',
  'meditate',
  'stretch',
  'run',
  'journal',
] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export type Preset = {
  id: PresetId;
  category: HabitCategory;
  type: HabitType;
  unit: string;
  target: number;
  step: number;
  /** "Times a week, any days"; absent means every day. */
  perWeek?: number;
  /** Offered only while this section is on — a Study habit without Study reads nothing. */
  section?: Section;
};

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6] as const;

export const PRESETS: Record<PresetId, Preset> = {
  walk: { id: 'walk', category: 'steps', type: 'count', unit: 'steps', target: 10000, step: 500 },
  water: { id: 'water', category: 'water', type: 'count', unit: 'glasses', target: 8, step: 1 },
  read: { id: 'read', category: 'reading', type: 'count', unit: 'pages', target: 10, step: 1 },
  study: {
    id: 'study',
    category: 'studying',
    type: 'count',
    unit: 'time',
    target: 120,
    step: 15,
    section: 'study',
  },
  train: {
    id: 'train',
    category: 'strength',
    type: 'check',
    unit: '',
    target: 1,
    step: 1,
    perWeek: 3,
    section: 'gym',
  },
  sleep: { id: 'sleep', category: 'sleep', type: 'count', unit: 'time', target: 480, step: 30 },
  meditate: {
    id: 'meditate',
    category: 'meditate',
    type: 'count',
    unit: 'time',
    target: 10,
    step: 5,
  },
  stretch: { id: 'stretch', category: 'stretch', type: 'check', unit: '', target: 1, step: 1 },
  run: {
    id: 'run',
    category: 'run',
    type: 'count',
    unit: 'km',
    target: 5,
    step: 0.5,
    perWeek: 3,
  },
  journal: {
    id: 'journal',
    category: 'journal',
    type: 'check',
    unit: '',
    target: 1,
    step: 1,
    section: 'mood',
  },
};

/** Ticked to begin with: the everyday basics, and the page-linked ones for pages in use. */
const TICKED: readonly PresetId[] = ['walk', 'water', 'read', 'study', 'train'];

export type Suggestion = { preset: Preset; ticked: boolean };

/**
 * What to offer, in order, given the goal, the sections kept and the habits already there.
 *
 * Training is four times a week when building muscle and three otherwise; running is
 * ticked when losing weight. A preset is left out when its section is off, when a habit of
 * the same name already exists (`names` gives every language's name for it — the record
 * may have been started in the other one), or when an existing habit already reads the
 * same page — the same work is never entered twice.
 */
export function suggestions(input: {
  goal: BodyGoal | null;
  sections: Sections;
  existing: readonly Pick<Habit, 'name' | 'type' | 'unit' | 'category'>[];
  names: (id: PresetId) => string[];
}): Suggestion[] {
  const taken = new Set(input.existing.map((h) => h.name.trim().toLocaleLowerCase()));
  const links = new Set(input.existing.map(linkOf).filter(Boolean));
  return PRESET_IDS.flatMap((id): Suggestion[] => {
    const base = PRESETS[id];
    if (base.section && !input.sections[base.section]) return [];
    if (input.names(id).some((n) => taken.has(n.trim().toLocaleLowerCase()))) return [];
    const link = linkOf(base);
    if (link && links.has(link)) return [];
    const preset = id === 'train' && input.goal === 'gain' ? { ...base, perWeek: 4 } : base;
    const ticked = TICKED.includes(id) || (id === 'run' && input.goal === 'lose');
    return [{ preset, ticked }];
  });
}

/** The habit a suggestion becomes, under the name it is given — the store adds id and date. */
export function draftOf(preset: Preset, name: string): Omit<Habit, 'id' | 'created'> {
  return {
    name,
    type: preset.type,
    target: preset.target,
    unit: preset.unit,
    step: preset.step,
    days: [...EVERY_DAY],
    perWeek: preset.perWeek,
    category: preset.category,
  };
}

import { describe, expect, it } from 'vitest';
import { linkOf } from './links';
import { DEFAULT_SECTIONS } from './profile';
import { PRESETS, PRESET_IDS, draftOf, suggestions, type PresetId } from './presets';
import { CATEGORIES } from './types';

const names = (id: PresetId): string[] => [id];
const ids = (s: ReturnType<typeof suggestions>) => s.map((x) => x.preset.id);
const base = { goal: null, sections: DEFAULT_SECTIONS, existing: [], names };

describe('the presets', () => {
  it('use photos the app has', () => {
    for (const id of PRESET_IDS) expect(CATEGORIES).toContain(PRESETS[id].category);
  });

  it('link to their pages the way any habit would', () => {
    expect(linkOf(PRESETS.study)).toBe('focus');
    expect(linkOf(PRESETS.train)).toBe('gym');
    expect(linkOf(PRESETS.journal)).toBe('journal');
    expect(linkOf(PRESETS.walk)).toBe('steps');
    expect(linkOf(PRESETS.water)).toBeNull();
  });
});

describe('suggestions', () => {
  it('offers every preset, the basics ticked', () => {
    const s = suggestions(base);
    expect(ids(s)).toEqual([...PRESET_IDS]);
    expect(s.filter((x) => x.ticked).map((x) => x.preset.id)).toEqual([
      'walk',
      'water',
      'read',
      'study',
      'train',
    ]);
  });

    const had = suggestions({
      ...base,
    });
  });

  it('leaves out what a section turned off would leave unread', () => {
    const s = suggestions({
      ...base,
      sections: { ...DEFAULT_SECTIONS, study: false, mood: false },
    });
    expect(ids(s)).not.toContain('study');
    expect(ids(s)).not.toContain('journal');
    expect(ids(s)).toContain('train');
  });

  it('trains four times a week when building muscle', () => {
    const train = (goal: 'gain' | 'lose') =>
      suggestions({ ...base, goal }).find((x) => x.preset.id === 'train')?.preset.perWeek;
    expect(train('gain')).toBe(4);
    expect(train('lose')).toBe(3);
  });

  it('ticks running when losing weight', () => {
    const run = (goal: 'lose' | 'maintain') =>
      suggestions({ ...base, goal }).find((x) => x.preset.id === 'run')?.ticked;
    expect(run('lose')).toBe(true);
    expect(run('maintain')).toBe(false);
  });

  it('skips a habit already there by name, in either language', () => {
    const s = suggestions({
      ...base,
      names: (id) => (id === 'walk' ? ['Walk', 'Yürüyüş'] : [id]),
      existing: [{ name: ' yürüyüş ', type: 'check', unit: '', category: 'default' }],
    });
    expect(ids(s)).not.toContain('walk');
  });

  it('skips one whose page an existing habit already reads', () => {
    const s = suggestions({
      ...base,
      existing: [{ name: 'Deep study', type: 'count', unit: 'time', category: 'studying' }],
    });
    expect(ids(s)).not.toContain('study');
  });
});

describe('draftOf', () => {
  it('makes an everyday habit, or a weekly one', () => {
    expect(draftOf(PRESETS.walk, 'Walk')).toMatchObject({
      name: 'Walk',
      type: 'count',
      target: 10000,
      unit: 'steps',
      days: [0, 1, 2, 3, 4, 5, 6],
      perWeek: undefined,
    });
    expect(draftOf(PRESETS.train, 'Train')).toMatchObject({ type: 'check', perWeek: 3 });
  });
});

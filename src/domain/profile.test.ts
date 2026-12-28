import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GOALS,
  DEFAULT_PROFILE,
  DEFAULT_SECTIONS,
  NAME_MAX,
  normalizeCycle,
  normalizeGoals,
  normalizeProfile,
  normalizeQuitResets,
  normalizeQuits,
  normalizeSections,
} from './profile';

describe('normalizeProfile', () => {
  it('starts empty, with the setup not yet done', () => {
    expect(normalizeProfile(undefined)).toEqual(DEFAULT_PROFILE);
    expect(normalizeProfile('Kaan')).toEqual(DEFAULT_PROFILE);
  });

  it('keeps a whole answer and tidies the names', () => {
    const p = normalizeProfile({
      firstName: '  Mustafa   Kaan ',
      lastName: 'Yavuz',
      sex: 'male',
      birthYear: 2001,
      heightCm: 181,
      activity: 'moderate',
      goal: 'gain',
      targetKg: 78.25,
      targetWeeks: 12,
      setupDone: true,
    });
    expect(p).toEqual({
      firstName: 'Mustafa Kaan',
      lastName: 'Yavuz',
      sex: 'male',
      birthYear: 2001,
      heightCm: 181,
      activity: 'moderate',
      goal: 'gain',
      targetKg: 78.3,
      targetWeeks: 12,
      setupDone: true,
    });
    expect(normalizeProfile({ firstName: 'x'.repeat(80) }).firstName).toHaveLength(NAME_MAX);
  });

  it('drops answers out of range or of the wrong kind', () => {
    const p = normalizeProfile({
      sex: 'other',
      birthYear: 1800,
      heightCm: 20,
      activity: 'extreme',
      goal: 'fly',
      targetKg: NaN,
      setupDone: 'yes',
    });
    expect(p).toEqual(DEFAULT_PROFILE);
  });
});

describe('normalizeSections', () => {
  it('turns the four pages on and the cycle and quitting off by default', () => {
    expect(normalizeSections(undefined)).toEqual(DEFAULT_SECTIONS);
  });

  it('keeps each choice and fills what is missing', () => {
    expect(normalizeSections({ meditation: false, cycle: true, quit: 'yes' })).toEqual({
      ...DEFAULT_SECTIONS,
      meditation: false,
      cycle: true,
    });
  });
});

describe('normalizeSections and the Calories page', () => {
  it("gives a record from before it the Gym page's answer — calories were on Gym", () => {
    expect(normalizeSections({ gym: false }).calories).toBe(false);
    expect(normalizeSections({ gym: true }).calories).toBe(true);
    expect(normalizeSections({ gym: false, calories: true }).calories).toBe(true);
  });
});

describe('normalizeGoals', () => {
  it('clamps the calorie goals and falls back to the defaults', () => {
    expect(normalizeGoals({ eat: 50, burn: 99999 })).toEqual({ eat: 800, burn: 3000 });
    expect(normalizeGoals({ eat: 1849.6 })).toEqual({ eat: 1850, burn: DEFAULT_GOALS.burn });
    expect(normalizeGoals(null)).toEqual(DEFAULT_GOALS);
  });
});

describe('normalizeCycle', () => {
  it('keeps days with a flow or a symptom, once each', () => {
    expect(
      normalizeCycle({
        '2026-09-01': { flow: 3, symptoms: ['cramps', 'cramps', '', 4] },
        '2026-09-02': { flow: 0, symptoms: ['headache'] },
        '2026-09-03': { flow: 0, symptoms: [] },
        '2026-09-04': { flow: 9 },
        'not a day': { flow: 2 },
      }),
    ).toEqual({
      '2026-09-01': { flow: 3, symptoms: ['cramps'] },
      '2026-09-02': { flow: 0, symptoms: ['headache'] },
    });
    expect(normalizeCycle([])).toEqual({});
  });
});

describe('normalizeQuits and normalizeQuitResets', () => {
  it('keeps named quits with a start, and a cost only when it is one', () => {
    expect(
      normalizeQuits([
        {
          id: 'a',
          name: ' Smoking ',
          since: '2026-08-01',
          dailyCost: 12.345,
          created: '2026-06-01',
          kind: 'smoking',
        },
        { id: 'b', name: 'Sugar', since: '2026-09-01', dailyCost: -3, kind: 'chocolate' },
        { id: 'c', name: '', since: '2026-09-01' },
        { id: 'd', name: 'Soda', since: 'soon' },
        'nothing',
      ]),
    ).toEqual([
      {
        id: 'a',
        name: 'Smoking',
        since: '2026-08-01',
        dailyCost: 12.35,
        created: '2026-06-01',
        kind: 'smoking',
      },
      // An unknown kind, or none (an older quit), is a quit typed by hand.
      {
        id: 'b',
        name: 'Sugar',
        since: '2026-09-01',
        dailyCost: null,
        created: '2026-09-01',
        kind: null,
      },
    ]);
  });

  it('keeps only whole resets', () => {
    const ok = { id: 'r', quitId: 'a', started: '2026-06-01', ended: '2026-08-01' };
    expect(normalizeQuitResets([ok, { ...ok, ended: 'later' }, null])).toEqual([ok]);
  });
});

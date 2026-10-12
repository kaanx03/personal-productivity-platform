import { describe, expect, it } from 'vitest';
import { DEFAULT_SECTIONS } from '../domain/profile';
import { navFor, viewOn } from './nav';

describe('navFor', () => {
  it('shows every page while every section is on', () => {
    expect(navFor(DEFAULT_SECTIONS).map((n) => n.view)).toEqual([
      'today',
      'study',
      'gym',
      'calories',
      'mood',
    ]);
  });

  it('leaves out a page whose section is off, but never Today', () => {
    const off = {
      ...DEFAULT_SECTIONS,
      study: false,
      gym: false,
      calories: false,
      mood: false,
    };
    expect(navFor(off).map((n) => n.view)).toEqual(['today']);
    expect(viewOn('today', off)).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import { SCALE, bandOf, scaleColor, stepOf } from './scale';

describe('scale', () => {
  it('has one named, coloured step per band', () => {
    expect(SCALE).toHaveLength(6);
    for (const step of SCALE) {
      expect(en[`scale.${step.band}`]).toBeTruthy();
      expect(step.color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('gives nothing-done its own band', () => {
    expect(bandOf(0)).toBe(0);
    expect(bandOf(-1)).toBe(0);
    expect(bandOf(Number.NaN)).toBe(0);
  });

  it('reserves the top band for a finished goal', () => {
    expect(bandOf(0.99)).toBe(4);
    expect(bandOf(1)).toBe(5);
    expect(bandOf(2)).toBe(5);
  });

  it('splits the middle into quarters', () => {
    expect(bandOf(0.1)).toBe(1);
    expect(bandOf(0.25)).toBe(2);
    expect(bandOf(0.5)).toBe(3);
    expect(bandOf(0.75)).toBe(4);
  });

  it('runs red at the bottom and deep green at the top', () => {
    expect(scaleColor(0.1)).toBe('#c4473f');
    expect(scaleColor(1)).toBe('#2c6e4c');
  });

  it('names every band, so colour is never the only signal', () => {
    expect(en[`scale.${bandOf(0)}`]).toBe('Not started');
    expect(en[`scale.${bandOf(0.5)}`]).toBe('Halfway');
    expect(en[`scale.${bandOf(1)}`]).toBe('Done');
  });

  it('exposes the whole step for callers that need the text colour too', () => {
    expect(stepOf(1).on).toBe('#ffffff');
  });
});

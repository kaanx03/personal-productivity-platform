import { describe, expect, it } from 'vitest';
import { contrast, luminance, over, parseHex } from './contrast';

describe('contrast', () => {
  it('parses long and short hex', () => {
    expect(parseHex('#1a1815')).toEqual([26, 24, 21]);
    expect(parseHex('#fff')).toEqual([255, 255, 255]);
  });

  it('knows the ends of the scale', () => {
    expect(luminance([0, 0, 0])).toBe(0);
    expect(luminance([255, 255, 255])).toBeCloseTo(1);
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21);
    expect(contrast([120, 120, 120], [120, 120, 120])).toBe(1);
  });

  it('matches a known pair', () => {
    // #767676 on white is the classic 4.54:1.
    expect(contrast(parseHex('#767676'), [255, 255, 255])).toBeCloseTo(4.54, 2);
  });

  it('lays a translucent colour over its background', () => {
    expect(over([255, 255, 255], 0.5, [0, 0, 0])).toEqual([127.5, 127.5, 127.5]);
  });
});

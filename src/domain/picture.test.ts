import { describe, expect, it } from 'vitest';
import { coverCrop, fitWithin } from './picture';

describe('fitWithin', () => {
  it('brings the longer side down to the limit, keeping the shape', () => {
    expect(fitWithin(4000, 3000, 1920)).toEqual({ w: 1920, h: 1440 });
    expect(fitWithin(1080, 1920 * 2, 1920)).toEqual({ w: 540, h: 1920 });
  });

  it('never makes a picture larger', () => {
    expect(fitWithin(1200, 800, 1920)).toEqual({ w: 1200, h: 800 });
  });

  it('reads nothing into a picture with no size', () => {
    expect(fitWithin(0, 800, 1920)).toEqual({ w: 0, h: 0 });
  });
});

describe('coverCrop', () => {
  it('takes the middle of a wide picture for a narrower box', () => {
    expect(coverCrop(1920, 1080, 4 / 3)).toEqual({ x: 240, y: 0, w: 1440, h: 1080 });
  });

  it('takes the middle of a tall picture for a wider box', () => {
    expect(coverCrop(1080, 1920, 4 / 3)).toEqual({ x: 0, y: 555, w: 1080, h: 810 });
  });
});

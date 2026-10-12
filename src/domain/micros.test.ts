import { describe, expect, it } from 'vitest';
import { MICROS, microText, microsFor, microsFromOff, microsFromRow, round } from './micros';

const KEYS = MICROS.map((m) => m.key);

describe('micros', () => {
  it('reads a row by the file’s own keys, leaving out what is not known', () => {
    const row = KEYS.map(() => null as number | null);
    row[KEYS.indexOf('magnesium')] = 93;
    row[KEYS.indexOf('b12')] = 0.89;
    expect(microsFromRow(KEYS, row)).toEqual({ magnesium: 93, b12: 0.89 });
    // A key this build does not know is skipped, not misread.
    expect(microsFromRow(['magnesium', 'chromium'], [10, 5])).toEqual({ magnesium: 10 });
  });

  it('turns Open Food Facts’ grams into mg and µg', () => {
    expect(
      microsFromOff({
        magnesium_100g: 0.12,
        'vitamin-b12_100g': 0.0000025,
        'vitamin-c_100g': '0.06',
        fiber_100g: 3.5,
        iron_100g: 500, // a slip on the product page
      }),
    ).toEqual({ magnesium: 120, b12: 2.5, vitaminC: 60, fiber: 3.5 });
  });

  it('scales to the amount eaten and gives the daily value', () => {
    const egg = { b12: 0.89, magnesium: 12, sugar: 0.37, vitaminC: 0 };
    const two = microsFor(egg, 100);
    expect(two.map((m) => m.key)).toEqual(['sugar', 'magnesium', 'b12']);
    expect(two.find((m) => m.key === 'b12')).toMatchObject({ amount: 0.89, unit: 'µg', pct: 37 });
    expect(two.find((m) => m.key === 'sugar')?.pct).toBeNull();
    expect(microsFor(egg, 50).find((m) => m.key === 'magnesium')?.amount).toBe(6);
  });

  it('rounds as a label does', () => {
    expect(round(0.894)).toBe(0.89);
    expect(round(12.34)).toBe(12.3);
    expect(round(482.6)).toBe(483);
    expect([0.89, 0.5, 29, 1.3, 1234].map(microText)).toEqual([
      '0.89',
      '0.5',
      '29',
      '1.3',
      '1,234',
    ]);
  });
});

import { describe, expect, it } from 'vitest';
import {
  amountOf,
  foodFromOff,
  foodFromRow,
  indexFoods,
  recentEntries,
  searchFoods,
  slotAt,
  slotOf,
  type FoodRow,
} from './food';
import type { MealMap } from './types';

const ROWS: FoodRow[] = [
  [1, 'Banana split', 199, 2.4, 6.9, 32.6, [['1 banana split', 490]]],
  [2, 'Banana, raw', 89, 1.1, 0.3, 22.8, [['1 medium', 118]]],
  [3, 'Bananas, raw', 89, 1.1, 0.3, 22.8],
  [4, 'Chicken breast, baked, broiled, or roasted, skin not eaten', 161, 30.2, 3.5, 0],
  [5, 'Egg, whole, boiled or poached', 143, 12.4, 10, 1, [['1 egg', 50]]],
  [6, 'Cake or cupcake, banana', 379, 2.5, 17.5, 53.1],
  [7, 'Eggplant, raw', 25, 1, 0.2, 5.9],
];
const index = indexFoods(ROWS.map(foodFromRow));
const names = (q: string) => searchFoods(index, q).map((f) => f.name);

describe('foodFromRow', () => {
  it('unpacks a row of the kept list, measures included', () => {
    expect(foodFromRow(ROWS[1])).toEqual({
      id: 'usda:2',
      name: 'Banana, raw',
      kcal: 89,
      protein: 1.1,
      fat: 0.3,
      carbs: 22.8,
      measures: [{ label: '1 medium', grams: 118 }],
    });
    expect(foodFromRow(ROWS[2]).measures).toEqual([]);
  });
});

describe('searchFoods', () => {
  it('puts the plain food first: its first part is what was typed', () => {
    expect(names('banana').slice(0, 2)).toEqual(['Banana, raw', 'Bananas, raw']);
    expect(names('banana')).toContain('Cake or cupcake, banana');
  });

  it('takes each word as the start of a word, in any order', () => {
    expect(names('chick bre')).toEqual([
      'Chicken breast, baked, broiled, or roasted, skin not eaten',
    ]);
    expect(names('boiled egg')).toEqual(['Egg, whole, boiled or poached']);
    // "egg" starts "Eggplant" too, after the egg itself.
    expect(names('egg')).toEqual(['Egg, whole, boiled or poached', 'Eggplant, raw']);
  });

  it('finds nothing for nothing, and folds case and accents', () => {
    expect(names('')).toEqual([]);
    expect(names('  ')).toEqual([]);
    expect(names('BANÄNA RAW')).toEqual(['Banana, raw', 'Bananas, raw']);
  });
});

describe('foodFromOff', () => {
  const nutella = {
    code: '3017620429484',
    product_name: 'Nutella',
    brands: 'Nutella, Ferrero',
    serving_quantity: 15,
    serving_size: '15g',
    nutriments: {
      'energy-kcal_100g': 539,
      proteins_100g: 6.3,
      fat_100g: 30.9,
      carbohydrates_100g: 57.5,
    },
  };

  it('reads a product: per 100 g, its first brand, its serving as a measure', () => {
    expect(foodFromOff(nutella)).toEqual({
      id: 'off:3017620429484',
      name: 'Nutella',
      brand: 'Nutella',
      kcal: 539,
      protein: 6.3,
      fat: 30.9,
      carbs: 57.5,
      measures: [{ label: '15g', grams: 15 }],
    });
  });

  it('turns kilojoules into kilocalories when that is all it says', () => {
    const kj = { ...nutella, nutriments: { 'energy-kj_100g': 2255 } };
    expect(foodFromOff(kj)?.kcal).toBe(539);
  });

  it('is nothing without calories, a name or a code', () => {
    expect(foodFromOff({ ...nutella, nutriments: {} })).toBeNull();
    expect(foodFromOff({ ...nutella, product_name: ' ' })).toBeNull();
    expect(foodFromOff({ ...nutella, code: undefined })).toBeNull();
    expect(foodFromOff(null)).toBeNull();
  });
});

describe('amountOf', () => {
  it('scales the 100 g values to the grams eaten', () => {
    // Two boiled eggs, 100 g.
    expect(amountOf({ kcal: 143, protein: 12.4, fat: 10, carbs: 1 }, 100)).toEqual({
      kcal: 143,
      protein: 12.4,
      fat: 10,
      carbs: 1,
    });
    // One, 50 g.
    expect(amountOf({ kcal: 143, protein: 12.4, fat: 10, carbs: 1 }, 50)).toEqual({
      kcal: 72,
      protein: 6.2,
      fat: 5,
      carbs: 0.5,
    });
  });
});

describe('slotAt and slotOf', () => {
  it('reads the meal from the hour', () => {
    expect(slotAt(7)).toBe('breakfast');
    expect(slotAt(13)).toBe('lunch');
    expect(slotAt(19)).toBe('dinner');
    expect(slotAt(23)).toBe('snack');
    expect(slotAt(2)).toBe('snack');
  });

  it('files an entry from before meals under snacks', () => {
    expect(slotOf({ id: 'a', label: '', kcal: 100 })).toBe('snack');
    expect(slotOf({ id: 'a', label: '', kcal: 100, slot: 'lunch' })).toBe('lunch');
  });
});

describe('recentEntries', () => {
  it('is the foods eaten lately, newest first, each once, quick adds left out', () => {
    const meals: MealMap = {
      '2026-10-04': [
        { id: '1', label: 'Egg', kcal: 72, food: 'usda:5' },
        { id: '2', label: 'Rice', kcal: 205, food: 'usda:9' },
      ],
      '2026-10-05': [
        { id: '3', label: '', kcal: 300 },
        { id: '4', label: 'Egg', kcal: 144, food: 'usda:5' },
      ],
    };
    expect(recentEntries(meals).map((e) => e.id)).toEqual(['4', '2']);
    expect(recentEntries(meals, 1).map((e) => e.id)).toEqual(['4']);
  });
});

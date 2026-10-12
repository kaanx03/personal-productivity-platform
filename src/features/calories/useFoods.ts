import { useEffect, useState } from 'react';
import { foodFromRow, indexFoods, type FoodRow, type SearchIndex } from '../../domain/food';

/**
 * The foods kept in the app (`assets/foods.json`, 1.5 MB), loaded once and made searchable,
 * on their own chunk so the app does not carry them until the Calories page is opened.
 *
 * The page asks for them as soon as it is idle (`preloadFoods`), not when the food sheet
 * opens: reading and indexing them is a few tens of milliseconds, and spent while the sheet
 * slides in it would be a stall in the slide (as the exercise sheet's long first render was).
 */
let loading: Promise<SearchIndex> | null = null;
let loaded: SearchIndex | null = null;

export function preloadFoods(): Promise<SearchIndex> {
  loading ??= import('../../assets/foods.json').then((m) => {
    const rows = (m.default as unknown as { foods: FoodRow[] }).foods;
    loaded = indexFoods(rows.map(foodFromRow));
    return loaded;
  });
  return loading;
}

/** The searchable foods, or null while they load. */
export function useFoods(): SearchIndex | null {
  const [index, setIndex] = useState<SearchIndex | null>(loaded);
  useEffect(() => {
    if (index) return;
    let live = true;
    void preloadFoods().then((i) => live && setIndex(i));
    return () => {
      live = false;
    };
  }, [index]);
  return index;
}

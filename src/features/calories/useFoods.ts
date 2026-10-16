import { useEffect, useState } from 'react';
import { foodFromRow, indexFoods, type FoodRow, type SearchIndex } from '../../domain/food';
import { loadOnce } from '../../lib/loadOnce';

/**
 * The foods kept in the app (`assets/foods.json`, 1.5 MB), loaded once and made searchable,
 * on their own chunk so the app does not carry them until the Calories page is opened.
 *
 * The page asks for them as soon as it is idle (`preloadFoods`), not when the food sheet
 * opens: reading and indexing them is a few tens of milliseconds, and spent while the sheet
 * slides in it would be a stall in the slide (as the exercise sheet's long first render was).
 *
 * The indexing goes a slice at a time, letting a frame through between slices. Done in one
 * go it was a quarter of a second on a slow phone (measured at a sixth of the speed), and
 * the page stood still while it ran.
 */
let loaded: SearchIndex | null = null;

const SLICE = 500;

async function indexInSlices(rows: readonly FoodRow[]): Promise<SearchIndex> {
  const out: SearchIndex = [];
  for (let i = 0; i < rows.length; i += SLICE) {
    for (const item of indexFoods(rows.slice(i, i + SLICE).map(foodFromRow))) out.push(item);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return out;
}

/** Read and indexed once; tried again if it failed (`loadOnce`). */
export const preloadFoods: () => Promise<SearchIndex> = loadOnce(() =>
  import('../../assets/foods.json')
    .then((m) => indexInSlices((m.default as unknown as { foods: FoodRow[] }).foods))
    .then((index) => (loaded = index)),
);

/** The searchable foods, or null while they load (or if they could not be read). */
export function useFoods(): SearchIndex | null {
  const [index, setIndex] = useState<SearchIndex | null>(loaded);
  useEffect(() => {
    if (index) return;
    let live = true;
    preloadFoods().then(
      (i) => live && setIndex(i),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [index]);
  return index;
}

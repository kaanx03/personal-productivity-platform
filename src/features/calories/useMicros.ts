import { useEffect, useState } from 'react';
import type { Food } from '../../domain/food';
import { microsFromRow, type Micros } from '../../domain/micros';
import { loadOnce } from '../../lib/loadOnce';

/**
 * The kept foods' vitamins and minerals (`assets/food-micros.json`, about 1 MB), on a chunk
 * of their own: the search list does not carry them, and they are read once a food is
 * opened, or once the Calories page is idle after its foods (`preloadMicros`).
 */
type MicroFile = { keys: string[]; foods: Record<string, (number | null)[]> };

/** Read once; tried again if it failed (`loadOnce`). */
export const preloadMicros: () => Promise<MicroFile> = loadOnce(() =>
  import('../../assets/food-micros.json').then((m) => m.default as unknown as MicroFile),
);

/**
 * A food's vitamins and minerals per 100 g: a product's own, or a kept food's from the file.
 * Undefined while the file is read; empty when the food lists none.
 */
export function useMicros(food: Food): Micros | undefined {
  const own = food.micros;
  const usda = food.id.startsWith('usda:') ? food.id.slice(5) : null;
  const [read, setRead] = useState<{ id: string; micros: Micros } | null>(null);
  useEffect(() => {
    if (own || !usda) return;
    let live = true;
    preloadMicros()
      .then((file) => {
        const row = file.foods[usda];
        if (live) setRead({ id: food.id, micros: row ? microsFromRow(file.keys, row) : {} });
      })
      .catch(() => live && setRead({ id: food.id, micros: {} }));
    return () => {
      live = false;
    };
  }, [food.id, own, usda]);
  if (own) return own;
  if (!usda) return {};
  return read?.id === food.id ? read.micros : undefined;
}

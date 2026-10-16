/**
 * A load that is done once and kept: the foods, their vitamins, the body map, the places,
 * each its own chunk read when first needed. A load that fails is forgotten, so the next
 * ask tries again; it used to be kept as failed, and the food search stayed empty until
 * the app was opened again.
 */
export function loadOnce<T>(load: () => Promise<T>): () => Promise<T> {
  let kept: Promise<T> | null = null;
  return () =>
    (kept ??= load().catch((e: unknown) => {
      kept = null;
      throw e;
    }));
}

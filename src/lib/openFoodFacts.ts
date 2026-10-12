import { foodFromOff, type Food } from '../domain/food';

/**
 * Packaged foods by brand, from Open Food Facts (open data, ODbL): the one place the
 * Calories page looks online (the owner's call, October 2026). Only the words searched go
 * out, nothing of the record; allowed in the CSP's `connect-src`.
 *
 * Its search allows ten requests a minute from one address and asks apps not to search on
 * every key, so a search waits until the typing stops (`useOnlineFoods` debounces) and is
 * never sent sooner than `GAP_MS` after the last one; an answer is kept for the session, so
 * typing the same words again asks nothing. The classic search is used rather than the newer
 * one: it is the one that answers a page in an app's window (it sends CORS headers).
 */
const SEARCH = 'https://world.openfoodfacts.org/cgi/search.pl';
const FIELDS = 'code,product_name,brands,nutriments,serving_quantity,serving_size';
const GAP_MS = 6_500;
const TIMEOUT_MS = 12_000;

const answers = new Map<string, Food[]>();
let last = 0;
let queue: Promise<unknown> = Promise.resolve();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type OnlineResult = { foods: Food[] } | { error: 'offline' | 'failed' };

/** Products matching the words, each with its calories per 100 g; at most 24. */
export function searchOnline(words: string): Promise<OnlineResult> {
  const q = words.trim().toLowerCase();
  if (q.length < 2) return Promise.resolve({ foods: [] });
  const kept = answers.get(q);
  if (kept) return Promise.resolve({ foods: kept });
  // One at a time, spaced out, so a burst of searches cannot trip the limit.
  const run = queue.then(async (): Promise<OnlineResult> => {
    const again = answers.get(q);
    if (again) return { foods: again };
    const wait = last + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { error: 'offline' };
    const url = `${SEARCH}?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=24&fields=${FIELDS}`;
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { signal: abort.signal });
      if (!res.ok) return { error: 'failed' };
      const body = (await res.json()) as { products?: unknown[] };
      const foods = (body.products ?? []).map(foodFromOff).filter((f): f is Food => f !== null);
      answers.set(q, foods);
      return { foods };
    } catch {
      return { error: navigator.onLine === false ? 'offline' : 'failed' };
    } finally {
      clearTimeout(timer);
    }
  });
  queue = run.catch(() => undefined);
  return run;
}

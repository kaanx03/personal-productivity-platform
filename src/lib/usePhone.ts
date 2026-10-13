import { useSyncExternalStore } from 'react';

/** Below Tailwind's `md`: a phone held upright, where the pages are a bar at the foot. */
const QUERY = '(max-width: 767.98px)';

const media = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(QUERY)
    : null;

function subscribe(onChange: () => void): () => void {
  const m = media();
  m?.addEventListener('change', onChange);
  return () => m?.removeEventListener('change', onChange);
}

/** Whether the window is phone-sized, following it as it changes (a turn, a resize). */
export function usePhone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => media()?.matches ?? false,
    () => false,
  );
}

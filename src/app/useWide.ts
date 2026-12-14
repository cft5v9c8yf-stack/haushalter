import { useSyncExternalStore } from 'react';

/** Wide enough for two columns or a week side by side: the iPad in landscape, a desktop (0.16.0). */
export const WIDE_QUERY = '(min-width: 1000px)';

function subscribe(onChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => {};
  const list = window.matchMedia(WIDE_QUERY);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
}

function wide(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(WIDE_QUERY).matches;
}

export function useWide(): boolean {
  return useSyncExternalStore(subscribe, wide, () => false);
}

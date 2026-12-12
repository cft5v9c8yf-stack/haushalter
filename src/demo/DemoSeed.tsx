import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from '../data/StoreContext';
import { familyDecember10 } from '../domain/exampleFamily';

/** Which example the preview holds; a new value loads the example again, once. */
export const DEMO_DATA = 'familie-2026';
const KEY = 'hh:demo-data';

function current(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/**
 * Demo only: the preview starts with the family of the preview (a year entered,
 * December as on the 10th). An empty device gets it, and so does one that
 * still holds an older example.
 */
export function DemoSeed({ children }: { children: ReactNode }) {
  const store = useStore();
  const [ready, setReady] = useState(store.household.settings.setupDone && current() === DEMO_DATA);
  useEffect(() => {
    if (ready) return;
    void store
      .replace(familyDecember10())
      .then(() => {
        try {
          localStorage.setItem(KEY, DEMO_DATA);
        } catch {
          // Without storage the example simply comes again next time.
        }
      })
      .finally(() => setReady(true));
  }, [ready, store]);
  return ready ? <>{children}</> : <p className="loading">Einen Augenblick …</p>;
}

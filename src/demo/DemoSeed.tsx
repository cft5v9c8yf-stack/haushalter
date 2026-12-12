import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from '../data/StoreContext';
import { familyDecember10 } from '../domain/exampleFamily';

/** Demo only: an empty device starts with the family of the preview (a year entered, December as on the 10th). */
export function DemoSeed({ children }: { children: ReactNode }) {
  const store = useStore();
  const [ready, setReady] = useState(store.household.settings.setupDone);
  useEffect(() => {
    if (ready) return;
    void store.replace(familyDecember10()).finally(() => setReady(true));
  }, [ready, store]);
  return ready ? <>{children}</> : <p className="loading">Einen Augenblick …</p>;
}

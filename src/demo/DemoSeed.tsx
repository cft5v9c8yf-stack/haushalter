import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from '../data/StoreContext';
import { exampleDecember10 } from '../domain/example';

/** Demo only: an empty device starts with the household of the concept (December, as on the 10th). */
export function DemoSeed({ children }: { children: ReactNode }) {
  const store = useStore();
  const [ready, setReady] = useState(store.household.settings.setupDone);
  useEffect(() => {
    if (ready) return;
    void store.replace(exampleDecember10()).finally(() => setReady(true));
  }, [ready, store]);
  return ready ? <>{children}</> : <p className="loading">Einen Augenblick …</p>;
}

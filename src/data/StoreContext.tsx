import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { emptyHousehold, type Household } from '../domain/model';
import { deleteAll, HaushalterDB, loadAndUpgrade, loadHousehold, replaceAll, saveChanges } from './db';

export interface Store {
  /** The household as loaded (before setup: an empty one with setupDone false). */
  household: Household;
  /**
   * Applies a change and writes it. The change is a pure function; a broken
   * rule throws before anything is written.
   */
  apply: (change: (h: Household) => Household) => Promise<void>;
  /** Replaces everything (loading a backup). */
  replace: (h: Household) => Promise<void>;
  /** Deletes everything on this device. */
  clear: () => Promise<void>;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children, db: given }: { children: ReactNode; db?: HaushalterDB }) {
  const db = useMemo(() => given ?? new HaushalterDB(), [given]);
  const [household, setHousehold] = useState<Household | null>(null);
  const [failed, setFailed] = useState(false);
  const current = useRef<Household | null>(null);
  const stored = useRef<Household | undefined>(undefined);
  // Writes go one after the other, never interleaved.
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let alive = true;
    loadAndUpgrade(db)
      .then((h) => {
        if (!alive) return;
        stored.current = h;
        const loaded = h ?? emptyHousehold(new Date().toISOString());
        current.current = loaded;
        setHousehold(loaded);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [db]);

  const apply = useCallback(
    (change: (h: Household) => Household) => {
      if (!current.current) return Promise.reject(new Error('not loaded'));
      // Computed now, so that a broken rule is reported to the caller at once.
      const next = change(current.current);
      current.current = next;
      setHousehold(next);
      const write = queue.current.then(async () => {
        try {
          await saveChanges(db, stored.current, next);
          stored.current = next;
        } catch (e) {
          // Back to what is really stored.
          const h = await loadHousehold(db);
          stored.current = h;
          current.current = h ?? emptyHousehold(new Date().toISOString());
          setHousehold(current.current);
          throw e;
        }
      });
      queue.current = write.catch(() => undefined);
      return write;
    },
    [db],
  );

  const replace = useCallback(
    async (h: Household) => {
      await queue.current;
      await replaceAll(db, h);
      stored.current = h;
      current.current = h;
      setHousehold(h);
    },
    [db],
  );

  const clear = useCallback(async () => {
    await queue.current;
    await deleteAll(db);
    stored.current = undefined;
    current.current = emptyHousehold(new Date().toISOString());
    setHousehold(current.current);
  }, [db]);

  if (failed)
    return (
      <p className="loading">
        Die Einträge auf diesem Gerät lassen sich gerade nicht öffnen. Schließe die App ganz und öffne sie neu.
      </p>
    );
  if (!household) return <p className="loading">Einen Augenblick …</p>;
  return <StoreContext.Provider value={{ household, apply, replace, clear }}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

export const useHousehold = (): Household => useStore().household;

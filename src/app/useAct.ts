import { useCallback } from 'react';
import { useStore } from '../data/StoreContext';
import { RuleError } from '../domain/actions';
import type { Household } from '../domain/model';
import { useToast } from './Toast';

/**
 * Applies a change and says so quietly. A broken rule is shown with its own
 * sentence; anything else as "Nicht gespeichert". Returns whether it worked.
 */
export function useAct() {
  const store = useStore();
  const toast = useToast();
  return useCallback(
    async (change: (h: Household) => Household, done?: string): Promise<boolean> => {
      try {
        await store.apply(change);
        if (done) toast(done);
        return true;
      } catch (e) {
        toast(e instanceof RuleError ? e.message : 'Nicht gespeichert. Versuch es noch einmal.');
        return false;
      }
    },
    [store, toast],
  );
}

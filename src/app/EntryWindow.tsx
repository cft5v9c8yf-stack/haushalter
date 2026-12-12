import { useEffect } from 'react';
import { DemoBanner } from '../demo/DemoBanner';
import { EntryPage } from '../features/entry/EntryPage';
import { UpdateBanner } from './UpdateBanner';
import { useSettledViewport } from './useSettledViewport';
import { SHOWS_EXAMPLE } from './preview';

/** Entering opens a window of its own over the app: no head, no bar of the sections. */
export function EntryWindow() {
  useSettledViewport();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <div className="wrap entry-window">
      <main id="main">
        {SHOWS_EXAMPLE && <DemoBanner />}
        <UpdateBanner />
        <EntryPage />
      </main>
    </div>
  );
}

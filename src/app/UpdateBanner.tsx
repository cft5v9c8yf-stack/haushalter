import { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const HOUR = 60 * 60 * 1000;

/** Registers the service worker. A new version is announced quietly and installed only when the user asks. */
export function UpdateBanner() {
  const [updating, setUpdating] = useState(false);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      setInterval(() => {
        if (document.visibilityState === 'visible' && navigator.onLine) void registration.update();
      }, HOUR);
    },
  });

  if (!needRefresh) return null;
  return (
    <div className="update-banner" role="status">
      <span>Eine neue Version der App ist bereit.</span>
      <span className="button-row" style={{ margin: 0 }}>
        <button
          type="button"
          className="btn primary"
          disabled={updating}
          onClick={async () => {
            setUpdating(true);
            await updateServiceWorker(true);
          }}
        >
          Jetzt aktualisieren
        </button>
        <button type="button" className="btn quiet" onClick={() => setNeedRefresh(false)}>
          Später
        </button>
      </span>
    </div>
  );
}

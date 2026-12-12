import { ask } from '../../app/ask';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { clearDevicePreferences, downloadText } from '../../app/files';
import { useToast } from '../../app/Toast';
import { nowIso, useToday } from '../../app/useToday';
import { useHousehold, useStore } from '../../data/StoreContext';
import { BackupError, makeBackup, readBackup } from '../../domain/backup';
import { formatNumeric } from '../../domain/dates';
import { PageHead } from '../../ui/PageHeader';

export function BackupPage() {
  const h = useHousehold();
  const store = useStore();
  const toast = useToast();
  const today = useToday();
  const count = h.bookings.length;

  const download = () => {
    const text = JSON.stringify(makeBackup(h, nowIso(), __APP_VERSION__), null, 2);
    downloadText(`Haushalter-Sicherung-${today}.json`, text, 'application/json');
    toast('Sicherung erstellt');
  };

  const deleteAll = async () => {
    if (!(await ask('Wirklich alles löschen? Alle Töpfe, Monate und Einträge auf diesem Gerät gehen verloren.', 'Weiter'))) return;
    if (!(await ask('Ist eine Sicherung heruntergeladen? Gelöscht ist gelöscht.', 'Alles löschen'))) return;
    try {
      await store.clear();
      clearDevicePreferences();
      toast('Alles gelöscht');
    } catch {
      toast('Nicht gelöscht. Versuch es noch einmal.');
    }
  };

  return (
    <>
      <PageHead title="Sichern" line="Deine Einträge gehören dir" back={{ to: '/mehr', label: 'Mehr' }} />
      <p className="hint">
        Haushalter speichert alles nur auf diesem Gerät. Eine Sicherung ist eine Datei mit allem: Töpfe, Ziele, feste Kosten, Monate und{' '}
        {count === 1 ? 'der eine Eintrag' : `alle ${count} Einträge`}. Leg sie an einen sicheren Ort, etwa nach jedem Monatsabschluss.
      </p>

      <h2>Sicherung herunterladen</h2>
      <button type="button" className="btn primary wide" onClick={download}>
        Sicherung herunterladen
      </button>

      <h2>Sicherung laden</h2>
      <p className="hint">Auf einem neuen Gerät oder nach dem Löschen: Die Sicherung ersetzt alles, was hier steht.</p>
      <LoadBackup />

      <h2>Alles löschen</h2>
      <p className="hint">Löscht alle Einträge und Einstellungen auf diesem Gerät. Danach beginnt Haushalter wieder mit der Einrichtung.</p>
      <button type="button" className="btn wide" onClick={() => void deleteAll()}>
        Alles auf diesem Gerät löschen
      </button>
    </>
  );
}

/** Loads a backup file: it replaces everything on this device (also from the first start). */
export function LoadBackup({ label = 'Sicherung laden', quiet }: { label?: string; quiet?: boolean }) {
  const store = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async (f: File) => {
    setError(null);
    try {
      const loaded = readBackup(await f.text());
      const dates = loaded.bookings.map((b) => b.date).sort();
      const span = dates.length ? ` mit ${dates.length} Einträgen bis ${formatNumeric(dates.at(-1)!)}` : '';
      if (!(await ask(`Sicherung${span} laden? Alles, was jetzt auf diesem Gerät steht, wird dadurch ersetzt.`, 'Sicherung laden'))) return;
      await store.replace(loaded);
      // Drafts of the setup or a plan belong to what was there before.
      for (const k of ['hh:setup', 'hh:plan']) localStorage.removeItem(k);
      toast('Sicherung geladen');
      void navigate('/', { replace: true });
    } catch (e) {
      setError(e instanceof BackupError ? e.message : 'Die Sicherung ließ sich nicht laden.');
    }
  };
  return (
    <>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        className="visually-hidden"
        aria-label="Sicherungsdatei"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void load(f);
        }}
      />
      <button type="button" className={quiet ? 'btn link' : 'btn wide'} onClick={() => file.current?.click()}>
        {label}
      </button>
      {error && <p className="field-error">{error}</p>}
    </>
  );
}

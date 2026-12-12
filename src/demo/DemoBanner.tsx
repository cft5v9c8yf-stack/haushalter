import { useNavigate } from 'react-router';
import { useStore } from '../data/StoreContext';
import { familyDecemberClosed } from '../domain/exampleFamily';
import { nextToPlan } from '../domain/monthFlow';

/** The previews only (one file, or the web app under vorschau/): a line that says what this is, and a way into the planning. */
export function DemoBanner() {
  const store = useStore();
  const navigate = useNavigate();
  const planning = nextToPlan(store.household) !== undefined;

  async function planJanuary() {
    localStorage.removeItem('hh:plan');
    await store.replace(familyDecemberClosed());
    void navigate('/monat/planen');
  }

  return (
    <p className="demo-banner">
      Vorschau von Haushalter mit einer Beispielfamilie: Eltern und vier Kinder, ein Gehalt und Kindergeld, das Jahr 2026 eingetragen.{' '}
      {__PREVIEW__ ? 'Einträge bleiben in der Vorschau, getrennt von der App.' : 'Einträge bleiben nur in diesem Fenster.'}
      {!planning && (
        <>
          {' '}
          <button type="button" className="link-like" onClick={() => void planJanuary()}>
            Dezember abgeschlossen annehmen und den Januar planen
          </button>
        </>
      )}
    </p>
  );
}

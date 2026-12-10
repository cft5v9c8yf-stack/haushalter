import { PageHead } from '../../ui/PageHeader';

export function MorePage() {
  return (
    <>
      <PageHead line="Haushalter – treu verwalten, was anvertraut ist" />
      <p className="hint">Die Kacheln kommen in Etappe 4.</p>
      <p className="more-foot">
        Alle Einträge bleiben auf diesem Gerät.
        <br />
        Haushalter {__APP_VERSION__}
      </p>
    </>
  );
}

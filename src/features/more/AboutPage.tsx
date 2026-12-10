import { CHANGELOG } from '../../content/changelog';
import { VERSES } from '../../content/verses';
import { formatNumeric } from '../../domain/dates';
import { AppLogo } from '../../ui/AppLogo';
import { Verse } from '../../ui/bits';
import { PageHead } from '../../ui/PageHeader';

export function AboutPage() {
  return (
    <>
      <PageHead title="Über Haushalter" line={`Version ${__APP_VERSION__}`} back={{ to: '/mehr', label: 'Mehr' }} />
      <div className="logo-head">
        <AppLogo size={56} />
        <div>
          <div className="row-card-title">Haushalter</div>
          <div className="list-meta">Treu verwalten, was anvertraut ist</div>
        </div>
      </div>
      <Verse verse={VERSES.steward} />
      <p>[TEXT VON ANDREAS: Grundgedanke von Haushalter]</p>

      <h2>So rechnet Haushalter</h2>
      <section className="card">
        <p>Jeder Monat beginnt in derselben Reihenfolge: zuerst geben, dann die festen Kosten, dann die Töpfe, dann zurücklegen. Freigegeben wird er, wenn jeder Euro seinen Platz hat.</p>
        <p>Was du ausgibst, kommt aus einem Topf. Abheben ist keine Ausgabe, nur ein Weg vom Konto in den Geldbeutel. Feste Kosten gehen erst ab, wenn du sie bestätigst.</p>
        <p style={{ marginBottom: 0 }}>Am Monatsende gleichst du Konto und Geldbeutel ab und entscheidest, was mit den Resten geschieht. Der Durchschnitt zählt nur abgeschlossene Monate.</p>
      </section>

      <h2>Deine Einträge</h2>
      <p className="hint">Alles bleibt auf diesem Gerät. Haushalter hat keine Verbindung nach außen, keine Werbung und keine Auswertung. Die Schriften sind in der App enthalten.</p>

      <h2>Was neu ist</h2>
      {CHANGELOG.map((r) => (
        <section key={r.version} className="card" aria-label={`Version ${r.version}`}>
          <div className="card-head">
            <h3 style={{ margin: 0 }}>
              {r.version} · {r.title}
            </h3>
            <span className="list-meta">{formatNumeric(r.date)}</span>
          </div>
          {r.changes.map((c) => (
            <p key={c.area} style={{ margin: '8px 0 0' }}>
              <b>{c.area}.</b> {c.text}
            </p>
          ))}
        </section>
      ))}
    </>
  );
}

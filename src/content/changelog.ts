/**
 * What changed from version to version, newest first, in the words of the
 * app. The first entry is the current version; a test keeps it equal to the
 * version in package.json.
 */
export interface Release {
  version: string;
  /** Day of the release, "2026-12-10". */
  date: string;
  title: string;
  changes: readonly { area: string; text: string }[];
}

export const CHANGELOG: readonly Release[] = [
  {
    version: '0.2.0',
    date: '2026-12-10',
    title: 'Der Alltag',
    changes: [
      { area: 'Einrichtung', text: 'Beim ersten Start richtest du Haushalter in der Reihenfolge des Monats ein: Spende, feste Kosten, Töpfe mit Plan, Sparziele, dann Konto und Geldbeutel. Was in diesem Monat schon ausgegeben oder abgebucht ist, trägst du gleich mit ein.' },
      { area: 'Heute', text: 'Heute zeigt, was noch in den Töpfen ist, dazu Konto und Geldbeutel, die Spende des Monats, offene Lastschriften und jeden Topf mit seinem Balken.' },
      { area: 'Eintragen', text: 'Ausgabe, Einnahme oder Abheben: Betrag, Topf, eintragen. Vorher steht da, was danach im Topf und in der Kasse bleibt. Ein Eintrag lässt sich ändern und löschen, solange sein Monat läuft.' },
      { area: 'Töpfe', text: 'Die Töpfe des Monats und darunter alles Zurückgelegte, Sparziele mit Fortschritt und die Rücklage. Neue Töpfe und Sparziele legst du hier an.' },
    ],
  },
  {
    version: '0.1.0',
    date: '2026-12-10',
    title: 'Das Gerüst',
    changes: [
      { area: 'App', text: 'Haushalter hat sein Zuhause: das Symbol mit Haus und Sonne, die Leiste mit Woche, Töpfe, Heute, Monat und Mehr, Papier und Gold wie in Henoch, hell und dunkel.' },
      { area: 'Rechnen', text: 'Die Rechenregeln stehen: Beträge in Cent, Konto und Geldbeutel, Abheben als Umbuchung, Rest im Topf, feste Kosten, Prüfsumme, Abschluss und Plan des Monats.' },
    ],
  },
];

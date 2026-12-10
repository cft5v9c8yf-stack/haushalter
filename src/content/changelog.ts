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
    version: '0.1.0',
    date: '2026-12-10',
    title: 'Das Gerüst',
    changes: [
      { area: 'App', text: 'Haushalter hat sein Zuhause: das Symbol mit Haus und Sonne, die Leiste mit Woche, Töpfe, Heute, Monat und Mehr, Papier und Gold wie in Henoch, hell und dunkel.' },
      { area: 'Rechnen', text: 'Die Rechenregeln stehen: Beträge in Cent, Konto und Geldbeutel, Abheben als Umbuchung, Rest im Topf, feste Kosten, Prüfsumme, Abschluss und Plan des Monats.' },
    ],
  },
];

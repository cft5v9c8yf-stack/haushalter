# CLAUDE.md – Dauerhafte Regeln für „Haushalter"

Haushalter ist ein christlicher Haushaltsplaner, nur für Andreas, nicht für die Öffentlichkeit. Er ist die Schwester-App von **Henoch** (Repository `cft5v9c8yf-stack/tagzeiten`); Technik, Design und Arbeitsweise kommen von dort. Diese Regeln gelten für jede Zeile Code und jeden Text in der App. Wenn eine Anforderung mit ihnen kollidiert: anhalten und fragen.

## Grundgedanke

Ich verwalte treu, was mir anvertraut ist (1. Kor 4,2). Jeden Monat gilt dieselbe Reihenfolge: **zuerst geben, dann feste Kosten, dann Töpfe, dann zurücklegen.** Kontostand und Buchungen werden bewusst von Hand eingetragen. Es gibt keinen Bankimport und keine KI-Zuordnung.

## Regeln

1. **Keine Leistungsmechanik:** keine Serien, keine Punkte, keine Abzeichen, keine Ranglisten.
2. **Kein Rot für Geld:** Rubrik-Rot (`--rubric`) nur für Schrittnummern. Ein überzogener Topf zeigt neutral „x € über dem Plan“, in Grau. Kein Schuldgefühl in Texten.
3. **Anrede du, Ton nüchtern und warm.** Keine Emojis, kein Motivationsvokabular.
4. **Knöpfe sagen, was passiert:** „Januar freigeben“, nicht „Fertig“.
5. **Fürwörter für Gott groß.** Bibeltexte nur wörtlich nach Luther 1912 (`src/content/verses.ts`, geprüft von `verses.source.test.ts` gegen das Paket `xmlbible-lut1912`). Geistliche Texte schreibt Claude nicht selbst; wo einer fehlt, steht `[TEXT VON ANDREAS: …]`.
6. **Lokal zuerst:** alles in IndexedDB, keine Verbindung nach außen, keine Analytik, keine Tracker, keine Fremdskripte. Schriften lokal über `@fontsource`. Jederzeit vollständige Sicherung als JSON-Datei, Laden einer Sicherung und vollständiges Löschen.
7. **Format festlegen:** Der Datenbankname `haushalter` (`src/data/db.ts`) und das Sicherungsformat `haushalter` (`BACKUP_FORMAT` in `src/domain/backup.ts`) werden nie umbenannt. Sonst findet die App die Einträge und alte Sicherungen nicht mehr. Neue Felder nur so, dass alte Daten gültig bleiben; ein neues Datenbankschema bekommt eine neue Dexie-Version mit Übernahme.
8. **Oberfläche vollständig auf Deutsch**, Code, Bezeichner und Kommentare auf Englisch.

## Rechenregeln (der Kern, hier dürfen keine Fehler passieren)

- **Beträge immer in Cent als ganze Zahlen** speichern und rechnen (`src/domain/money.ts`). Angezeigt wird deutsch: `1.234,56 €`.
- **Kassen:** ein oder mehrere Girokonten (seit 0.5.0) und der Geldbeutel. **Abheben ist eine Umbuchung** von einem Konto in den Geldbeutel, **Umbuchen** von Konto zu Konto; beides ist keine Ausgabe und berührt keinen Topf. Das erste Konto ist das Hauptkonto: Von ihm gehen Spende und feste Kosten ab, wenn eine feste Ausgabe kein anderes nennt. Ein Konto mit Geld darauf kommt im laufenden Monat zu „noch nicht verteilt“. Abgelegt wird nur ein leeres Konto, nie das letzte. Bei nur einem Konto heißt es in der Oberfläche einfach „Konto“.
- **Planen** (seit 0.6.0) ist ein Assistent in acht Schritten (`src/features/month/PlanPage.tsx`): Wort und Gebet stehen vorn, ohne eine Zahl; danach Rückschau und Dank, das Anvertraute, Geben, Haus, Töpfe, Vorsorgen, Überschlagen. Nach der Freigabe kommt Gottes Zusage, kein Erfolgsbildschirm. Die Kurzform „Wie im … planen“ ist vollwertig. Die Rückschau stellt nur fest; ein Topf über dem Plan ist kein Urteil. Der Anteil der Spende am Einkommen ist Auskunft, nie Maßstab.
- **Kacheln auf „Heute“** (seit 0.10.0): Töpfe des Monats als Kacheln, gefüllt mit dem Rest; seit 0.13.0 stehen die Sparziele dazwischen (`GoalTile`, gestrichelt, von links nach rechts gefüllt mit dem Gesparten bis zum Ziel), in der einen Reihenfolge aller Töpfe, die Rücklage nicht; bis vier zwei je Reihe, ab fünf drei. `Pot.unpinned` (nicht an „Heute“ angeheftet) und `Pot.wide` (zwei Plätze); `tileSpans` füllt jede Reihe auf. Angeordnet wird direkt auf „Heute“ (`PotTiles`, Symbol oben rechts; Ziehen mit Pointer-Events, Pfeiltasten als Alternative; `reorderPots`). Kein Rot, auch über dem Plan nicht.
- **Eintragen im eigenen Fenster** (seit 0.11.0): Eingetragen wird über das Plus oben rechts auf „Heute“ (`PageHead` mit `action`). `/eintragen` und `/eintrag/:id` liegen außerhalb des `Layout` in `EntryWindow`: ohne Kopf und ohne Leiste, X schließt (zurück, sonst nach „Heute“). Die Töpfe in zwei Spalten mit Rest, das Zurückgelegte gestrichelt; „Tag“ als Knopf mit unsichtbarem Datumsfeld darüber.
- **Tags und Auswertungen** (seit 0.12.0): Ausgaben und Erstattungen aus einem Topf tragen `tags` statt `note` (`domain/tags.ts`); feste Kosten, Spenden, Ausgleich, Einnahmen, Abheben und Umbuchen behalten `note`. Alte Notizen werden beim Laden zu Tags (`upgrade.ts`), Sicherungsversion 3. Auswertungen unter „Mehr“ (`/mehr/auswertungen`, `domain/evaluation.ts`): Tags (einer oder alle), Zeitraum relativ zu heute oder von–bis, gezählt nach dem Tag des Eintrags; gespeichert in `settings.evaluations`. Übersicht unter `/mehr/auswertungen`, eine Auswertung unter `/mehr/auswertungen/:id` (`neu` für eine neue): Ergebnis zuerst, Einstellungen hinter „Ändern“.
- **Leiste beim Scrollen** (seit 0.12.0): `useScrollAside` setzt `is-scrolling` auf `<html>`, solange gescrollt wird; die Leiste gleitet weg und kommt nach 300 ms Ruhe zurück.
- **Erstattungen** (seit 0.9.0) sind Einträge der Art `refund` mit `potId`: Sie kommen in Konto oder Geldbeutel und mindern, was aus dem Topf ausgegeben wurde (`potOutflow`). „Noch nicht verteilt“ ändern sie nicht.
- **Erwartete Einnahmen** (seit 0.8.0) stehen im Monat unter `expected`. Prüfsumme: Bestand + offene erwartete = verteilt. Eine Buchung mit `expectedId` macht sie eingegangen; „frei“ ändert sich nur um den Unterschied. Gestrichene machen „frei“ um ihren Betrag kleiner. Offene halten den Abschluss an. Sparziele dürfen unter null fallen; die App weist nur darauf hin.
- **Darlehen und Raten** (seit 0.7.0) sind feste Kosten mit `loan`: abbezahlt = vorher abbezahlt + bestätigte Raten + Ausgleich laut Kontoauszug (`correction`), offen = Rest. Der Zinssatz ist nur Auskunft. Darlehen liegen außerhalb der Prüfsumme; nur die Rate geht vom Konto ab. Keine Vermögenswerte, keine Sparpläne außerhalb des Girokontos.
- **Ältere Daten** bringt `src/domain/upgrade.ts` beim Laden (Gerät und Sicherung) auf den neuen Stand; das Konto der Fassung 0.4 heißt danach „Girokonto“. Jede künftige Änderung am Datenformat kommt dort hinzu, nie durch Umbenennen.
- **Rest im Topf = Plan + Mitgenommenes − Ausgaben im Monat.** Immer berechnet, nie gespeichert (`src/domain/ledger.ts`).
- **Feste Kosten** sind Vorlagen; jeden Monat entsteht pro Vorlage ein offener Posten. Erst die Bestätigung zieht den Betrag vom Konto ab.
- **Prüfsumme:** Konten + Geldbeutel = Zurückgelegtes (Sparziele + Rücklage) + Reste in den Töpfen + offene feste Kosten + noch nicht gegebene Spende + noch nicht Verteiltes. Die letzten beiden sind in einem geplanten Monat normalerweise 0 (die Spende wird beim Freigeben gegeben); noch nicht Verteiltes entsteht durch Einnahmen im Monat und wird beim Abschluss zu „Für … zu verteilen“. Beide Seiten werden unabhängig berechnet; der Abschluss prüft sie.
- **Ein abgeschlossener Monat ist gesperrt.** Nachträge kommen als Eintrag (Ausgleich) in den neuen Monat. Eine Differenz beim Abgleich wird als Ausgleich unter „Unvorhergesehenes“ gebucht.
- **Überzogener Topf beim Abschluss:** wird aus dem Geld des neuen Monats ausgeglichen, nicht als Schuld mitgenommen.
- **Durchschnitte** nur aus abgeschlossenen Monaten (Standard: die letzten drei).
- **Woche** von Montag bis Sonntag. Pro Woche = Rest ÷ verbleibende Tage im Monat (heute mitgezählt) × 7, auf ganze Euro gerundet, mit „≈“.
- **Sparziel:** Zieldatum ist ein Monat; das Geld soll zu dessen Beginn da sein („bis Juli“: Raten bis Juni). Nötige Rate auf ganze Euro aufgerundet.
- **Spenden** sind kein Ausgabetopf: am Monatsanfang zuerst gegeben (beim Freigeben gebucht), im Rückblick getrennt als „Gegeben“.
- Die Tests in `src/domain/rules.test.ts` spielen das Beispiel des Konzepts (Oktober bis Januar) mit den echten Funktionen durch. Sie müssen immer alle aufgehen.

## Arbeitsweise in Claude-Sitzungen

- **Veröffentlicht wird von `main`** über GitHub Pages (`.github/workflows/pages.yml`) unter https://cft5v9c8yf-stack.github.io/haushalter/. Die erste Fassung (Etappen 1 bis 4, 10./11.12.2026) wurde auf Andreas’ Wunsch direkt auf `main` gebaut. Ab jetzt: Arbeit auf einem Arbeitszweig, live geht es über einen PR nach `main`, den Andreas freigibt.
- **Erst in die Vorschau, dann nach `main`** (festgelegt am 12.12.2026, wie bei Henoch): Jede Änderung kommt zuerst auf den Zweig `vorschau` (vorher `main` hineinholen). Ein Push dorthin startet über `main` den Bau der Vorschau-Web-App unter https://cft5v9c8yf-stack.github.io/haushalter/vorschau/ (`.github/workflows/vorschau.yml`, Schritt „Preview“ in `pages.yml`): installierbar als „Haushalter Vorschau“, Build mit `PREVIEW=1`, eigene Datenbank `haushalter-vorschau`, startet mit dem Beispielhaushalt; die App selbst bleibt unverändert. Andreas testet dort; erst nach seiner Abnahme öffnet Claude den PR `vorschau` → `main`, zusammengeführt wird nur von Andreas. Nach dem Merge `main` wieder in `vorschau` holen.
- **Vor jedem Push:** `npx vitest run` und `npm run build` (prüft auch die Typen). Schlägt etwas fehl, wird nicht gepusht. Für die Bibelworte zusätzlich mit `LUT1912_DIR` (siehe `verses.source.test.ts`).
- **Jede sichtbare Änderung bekommt eine Version:** Nummer in `package.json` und `package-lock.json` anheben, Eintrag oben in `src/content/changelog.ts`, in den Worten der App. Commit-Titel auf Deutsch, mit der Version in Klammern, z. B. „Woche: Summe der Woche (0.5.1)“.
- **Vorschau als Artefakt:** `npm run build:demo` baut `dist-demo/haushalter-vorschau.html` (eine Datei, seit 0.12.0 mit der Beispielfamilie aus `src/domain/exampleFamily.ts`: Eltern und vier Kinder, Gehalt und Kindergeld, Januar bis Dezember 2026 mit den echten Regeln durchgespielt, fester Zufallsstartwert; die Tests rechnen weiter mit dem Haushalt des Konzepts in `example.ts`). Nach jeder sichtbaren Änderung neu bauen und unter https://claude.ai/artifact/JW1gmvTy9gvB2WT2nT2SCh neu veröffentlichen (vorher einmal lesen). Im Artefakt gehen keine Dialoge und keine Downloads; `src/app/ask.ts` lässt die Rückfragen dort weg, Herunterladen wirkt nur in der echten App.
- **App-Symbol:** Quelle `scripts/icon.svg` und `scripts/icon-maskable.svg`, die PNG-Größen erzeugt `node scripts/icons.mjs`.
- **Andreas arbeitet nur mit iPad Pro und iPhone**, ohne lokale Installation. Alles läuft über Claude und GitHub.
- **Kleine Diffs:** keine Datei als Ganzes neu formatieren.
- **Offene Punkte und Wünsche** stehen in `docs/backlog.md`.

# Backlog

Offene Punkte und Wünsche, die noch warten. Neues oben.

## Offen

- **Bewusst nicht:** Vermögenswerte, ETF- und andere Sparpläne außerhalb des Girokontos. Haushalter bleibt beim Alltäglichen: Girokonten und Geldbeutel (Andreas, 11.12.2026).
- **Planungsassistent, später:** Abschluss und Planung als ein Weg auf einer Seite; jetzt führt „Abschließen und … planen“ von der Abschlussseite direkt in den Assistenten.
- **Eintragen verbessern** (aus dem Blick auf andere Haushaltsbuch-Apps, nur Bedienung und Darstellung; Plus oben rechts, eigenes Fenster und Topf-Knöpfe mit Rest kamen mit 0.11.0, Vorschläge aus früheren Tags mit 0.12.0): eigenes Zahlenfeld mit Rechnen (12,40 + 3,99), „Rückgängig“ nach dem Eintragen und Wischen zum Löschen, einen Einkauf auf zwei Töpfe teilen, Geld zwischen Töpfen verschieben, Ring- und Tagesbalken in der Auswertung, Suche in den Einträgen.
- **Feste Kosten mit Konto:** In der Liste der festen Kosten steht noch nicht, von welchem Konto sie abgehen (nur im Bearbeiten).
- **Grundgedanke unter „Über Haushalter“:** steht als Platzhalter `[TEXT VON ANDREAS: Grundgedanke von Haushalter]` in `src/features/more/AboutPage.tsx`.
- **GitHub Pages einschalten:** Das Repository ist privat angelegt. Unter Settings → Pages die Quelle „GitHub Actions“ wählen (bei einem privaten Repository braucht das GitHub Pro, sonst das Repository öffentlich machen), dann den Workflow „Pages“ neu starten.
- **Wartet auf Entscheidung:** Ob ein Monat schon vor seinem letzten Tag abgeschlossen werden darf. Jetzt geht es mit einem Hinweis („läuft bis zum 31. Dezember“); der Ausgleich wird dann auf den Tag des Abschlusses gebucht.
- **Wartet auf Entscheidung:** Topf über dem Plan beim Abschluss. Jetzt wird das Fehlende aus dem Geld des neuen Monats ausgeglichen (es verringert „Zu verteilen“), statt als Schuld im Topf mitzugehen.
- **Später denkbar:** Erinnerung an die Lastschriften eines Tages; Monatsende-Erinnerung (nur an die Zeit, nie an ein Versäumnis).

- **Eigene Rückfrage statt Browserfenster** (Durchgang 12.12.2026, C4): `src/app/ask.ts` nutzt `window.confirm`; auf dem iPhone steht darüber die Web-Adresse. Betrifft Eintrag löschen, Monat abschließen, „Alles löschen“, „Sicherung laden“. Ersetzen durch ein eigenes Sheet; nach dem Löschen eines Eintrags „Rückgängig“ im Hinweis anbieten.

## Erledigt

- 0.10.0 (11.12.2026): Töpfe auf „Heute“ als Kacheln, gefüllt mit dem Rest; ab fünf drei je Reihe; anheften und breit (Entwurf: https://claude.ai/artifact/XhJMxBipvRftu977gFnZMZ).
- 0.9.0 (11.12.2026): Erstattungen gehen in den Topf zurück, aus dem ausgegeben wurde (Eintrag `refund`).
- 0.8.1 (11.12.2026): Gebet vor der Planung von Andreas (Ignaz Franz, Augustinus).
- 0.8.0 (11.12.2026): Erwartete Einnahmen beim Planen (in der Prüfsumme, bis sie eingehen; Unterschied bleibt unverteilt; streichen, wenn sie nicht kommt), Hinweis bei Sparzielen unter null.
- 0.7.0 (11.12.2026): Darlehen und Raten als feste Ausgabe mit Balken (abbezahlt, offen), Restschuld laut Kontoauszug, „Was wir schuldig sind“ beim Planen.
- 0.6.0 (11.12.2026): Planungsassistent in acht Schritten mit Kurzform, Empfänger der Spende, Dank im Rückblick (Konzept: https://claude.ai/artifact/7vzCzLTeU61n6GKBmdftc9).
- 0.5.0 (11.12.2026): mehrere Girokonten, Umbuchen, Abgleich je Konto; alte Daten werden zum Konto „Girokonto“.
- 0.4.2 (11.12.2026): Topf über dem Plan zeigt die Summe.
- 0.1.0 bis 0.4.0 (10.12.2026): erste Fassung in vier Etappen, siehe `src/content/changelog.ts`.

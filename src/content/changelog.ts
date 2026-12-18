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
    version: '0.16.0',
    date: '2026-12-14',
    title: 'Für das iPad',
    changes: [
      { area: 'iPad', text: 'Auf einem breiten Bildschirm stehen die Bereiche in einer Leiste am linken Rand. Sie bleibt stehen, auch wenn du blätterst oder schreibst.' },
      { area: 'Heute', text: 'Im Querformat steht links, was noch in den Töpfen ist und was ansteht, rechts stehen die Töpfe und Ziele.' },
      { area: 'Eintragen', text: 'Auf dem iPad öffnet sich das Eintragen als Fenster in der Mitte. Auch die Rückfragen und kleinen Fenster erscheinen in der Mitte, nicht am unteren Rand.' },
      { area: 'Woche', text: 'Im Querformat steht die Woche als Kalender da: sieben Tage nebeneinander, jeder mit seinen Einträgen und seiner Summe aus den Töpfen. Heute ist hellblau umrandet.' },
      { area: 'Kassenbuch', text: 'Im Querformat hat das Kassenbuch breite Spalten für die Beträge; der Zusatz steht neben der Beschreibung.' },
      { area: 'Tastatur', text: 'Mit einer Tastatur öffnet die Taste N (oder Befehlstaste und N) das Eintragen, Esc schließt es wieder, die Eingabetaste trägt ein.' },
    ],
  },
  {
    version: '0.15.11',
    date: '2026-12-18',
    title: 'Das Symbol wie bei Henoch',
    changes: [
      { area: 'Haushalter', text: 'Das Symbol hat jetzt Henochs Bild: auf dunkelblauem Grund Bögen, Horizont und Weg, am Ende des Wegs das Haus in Gold. Damit das neue Symbol erscheint, die App in Safari öffnen, „Jetzt aktualisieren“ tippen und neu zum Home-Bildschirm hinzufügen; vorher eine Sicherung erstellen.' },
    ],
  },
  {
    version: '0.15.10',
    date: '2026-12-12',
    title: 'Rückfragen in der App, Löschen mit Rückgängig',
    changes: [
      { area: 'Überall', text: 'Vor dem Abschluss des Monats, vor „Alles löschen“, beim Laden einer Sicherung und beim Löschen einer Auswertung fragt die App in einem eigenen Fenster nach, nicht mehr im Fenster des Browsers. Der Knopf sagt, was geschieht, etwa „Dezember abschließen“.' },
      { area: 'Eintragen', text: 'Ein Eintrag wird ohne Rückfrage gelöscht. Im Hinweis darunter steht ein paar Sekunden lang „Rückgängig“; damit ist er wieder da.' },
    ],
  },
  {
    version: '0.15.9',
    date: '2026-12-12',
    title: 'Klarere Einrichtung',
    changes: [
      { area: 'Einrichtung', text: 'Im letzten Schritt steht der Hinweis, dass mehr verplant ist als da ist, erst, wenn du einen Kontostand eingegeben hast. Er nennt jetzt alles, was mitzählt: Töpfe, Zurückgelegtes und was noch offen ist.' },
      { area: 'Einrichtung', text: 'Beim Topf für Unvorhergesehenes steht, dass er es bleibt, auch wenn du ihn umbenennst.' },
    ],
  },
  {
    version: '0.15.8',
    date: '2026-12-12',
    title: 'Kleinigkeiten aus dem Durchgang',
    changes: [
      { area: 'Feste Kosten', text: 'Eine feste Ausgabe, die noch nicht im laufenden Monat steht, zeigt neben „Im … einplanen“ jetzt auch ihren Betrag.' },
      { area: 'Sparziele', text: 'Der Hinweis zum Ausgeben aus dem Zurückgelegten nennt jetzt die richtige Stelle beim Eintragen: „Aus welchem Topf?“.' },
      { area: 'Kassenbuch', text: 'Eine Ausgabe aus einem Sparziel trägt klein den Zusatz „aus dem Zurückgelegten“.' },
      { area: 'Eintragen', text: 'Beim Umbuchen mit zwei Konten ist das Zielkonto schon gewählt.' },
      { area: 'Darstellung', text: 'Auf sehr schmalen Geräten passen die vier Arten des Eintrags nebeneinander.' },
    ],
  },
  {
    version: '0.15.7',
    date: '2026-12-12',
    title: 'Einnahmen und Ausgaben im Kassenbuch',
    changes: [
      { area: 'Kassenbuch', text: 'Die Spalten heißen jetzt „Einnahmen“ und „Ausgaben“ statt „Haben“ und „Soll“. So kann nichts verwechselt werden: Auf dem Kontoauszug der Bank stehen Soll und Haben genau umgekehrt wie im eigenen Kassenbuch.' },
    ],
  },
  {
    version: '0.15.6',
    date: '2026-12-12',
    title: 'Kassenbuch ab dem Tag der Einrichtung',
    changes: [
      { area: 'Kassenbuch', text: 'Das Kassenbuch beginnt am Tag der Einrichtung mit dem Stand, den du dort angegeben hast. Was davor abgebucht wurde, steckt schon in diesem Stand und steht nicht noch einmal als Zeile da. Danach folgen nur noch echte Einträge.' },
      { area: 'Kassenbuch', text: 'Ein Konto, das du später hinzufügst, beginnt an dem Tag, an dem du es anlegst, mit seinem Anfangsbestand.' },
      { area: 'Kassenbuch', text: 'Unter dem ersten Saldo steht klein, woher er kommt: Anfangsbestand bei der Einrichtung, Anfangsbestand eines neuen Kontos oder Vortrag aus dem Vormonat.' },
      { area: 'Eintragen', text: 'Ein Eintrag kann nicht vor dem Tag der Einrichtung liegen, und bei einem später angelegten Konto nicht vor dessen erstem Tag. Was davor war, steckt schon im Anfangsbestand.' },
    ],
  },
  {
    version: '0.15.5',
    date: '2026-12-12',
    title: 'Rate ab dem nächsten Monat',
    changes: [
      { area: 'Sparziele', text: 'Im Monat der Einrichtung steht bei einem Sparziel und der Rücklage „Rate ab Januar“ statt „Rate im Dezember“: Die Rate zählt erst ab dem nächsten Monat.' },
      { area: 'Einrichtung', text: 'Bei der Spende ist „Im Dezember schon gegeben“ nicht mehr vorab angehakt. Du entscheidest selbst, wie bei den festen Kosten; ohne Haken gibst du sie unter „Heute“.' },
    ],
  },
  {
    version: '0.15.4',
    date: '2026-12-12',
    title: 'Fehler aus dem Durchgang behoben',
    changes: [
      { area: 'Eintragen', text: 'Wer bei „Wofür“ etwas tippt und gleich auf „Eintragen“ tippt, trifft den Knopf jetzt beim ersten Mal; vorher schob sich eine Zeile mit Vorschlägen dazwischen.' },
      { area: 'Töpfe', text: 'Zurücklegen aus einem Topf nimmt nur, was dort noch da ist, und gilt nur für diesen Monat. Beim nächsten Planen stehen wieder der alte Plan und die alte Rate vor.' },
      { area: 'Heute', text: '„Noch nicht verteilt“ öffnet jetzt ein Fenster, in dem du das Geld gleich für ein Sparziel oder die Rücklage zurücklegst.' },
      { area: 'Monat', text: 'Abschließen geht in den letzten fünf Tagen des Monats, beim Dezember ab dem 27. Ist der Januar dann schon geplant, sagen „Heute“ und „Woche“, dass er erst am 1. Januar beginnt.' },
      { area: 'Woche', text: 'In der letzten Woche des Monats steht bei „Pro Woche“ nie mehr als noch im Topf ist. Was du bei der Einrichtung als schon ausgegeben eingetragen hast, zählt nicht mehr in die Woche der Einrichtung und wird nicht als Tag vorgeschlagen.' },
    ],
  },
  {
    version: '0.15.3',
    date: '2026-12-12',
    title: 'Bargeld',
    changes: [
      { area: 'Überall', text: 'Was du bar in der Hand hast, heißt jetzt „Bargeld“ statt „Geldbeutel“: auf „Heute“, beim Eintragen, im Kontostand, im Kassenbuch und beim Abgleich.' },
    ],
  },
  {
    version: '0.15.2',
    date: '2026-12-12',
    title: 'Ruhigere Summenzeile',
    changes: [
      { area: 'Darstellung', text: 'Über einer Summe, etwa „Zusammen“ unter „Wofür es bestimmt ist“, steht nur noch ein feiner Strich statt eines doppelten schwarzen.' },
    ],
  },
  {
    version: '0.15.1',
    date: '2026-12-12',
    title: 'Kredit ändern',
    changes: [
      { area: 'Feste Kosten', text: 'Auch ein Darlehen hat unter „Darlehen und Raten“ die drei Punkte. „Ändern“ öffnet Rate, Betrag insgesamt, schon Abbezahltes, erste und letzte Rate und Zinssatz; „Archivieren“ legt es ab.' },
    ],
  },
  {
    version: '0.15.0',
    date: '2026-12-12',
    title: 'Kassenbuch',
    changes: [
      { area: 'Kontostand', text: 'Neu unter „Kontostand“: das Kassenbuch, für jedes Konto und den Geldbeutel. Es steht da wie auf Papier: Datum, Beschreibung, Haben (Einnahmen), Soll (Ausgaben) und der Saldo nach jeder Zeile, oben der Saldo am Monatsanfang, unten der Stand heute oder der Endsaldo des Monats.' },
      { area: 'Kontostand', text: 'Mit den Pfeilen blätterst du Monat für Monat zurück. Der Endsaldo eines Monats ist der Saldo am Anfang des nächsten; so lässt sich jede Zeile mit dem Kontoauszug vergleichen.' },
    ],
  },
  {
    version: '0.14.0',
    date: '2026-12-12',
    title: 'Menü bei den festen Kosten',
    changes: [
      { area: 'Feste Kosten', text: 'Hinter jeder festen Ausgabe stehen drei Punkte. Darüber heftest du sie an, änderst sie oder archivierst sie.' },
      { area: 'Feste Kosten', text: 'Angeheftete feste Kosten stehen oben in ihrer Liste, auch im laufenden Monat, und tragen eine Nadel vor dem Namen.' },
      { area: 'Feste Kosten', text: '„Nicht mehr eingeplant“ heißt jetzt „Archiviert“. Von dort planst du eine feste Ausgabe wieder ein.' },
    ],
  },
  {
    version: '0.13.2',
    date: '2026-12-12',
    title: 'Sparziel füllt sich von links',
    changes: [{ area: 'Heute', text: 'Die Kachel eines Sparziels füllt sich jetzt von links nach rechts, so weit wie gespart ist. Die Töpfe leeren sich weiter von oben nach unten.' }],
  },
  {
    version: '0.13.1',
    date: '2026-12-12',
    title: 'Abstand beim Konto',
    changes: [{ area: 'Kontostand', text: '„Namen speichern“ steht beim Konto nicht mehr direkt am Namensfeld, sondern mit Abstand darunter.' }],
  },
  {
    version: '0.13.0',
    date: '2026-12-12',
    title: 'Sparziele auf „Heute“',
    changes: [
      { area: 'Heute', text: 'Die Sparziele stehen jetzt als Kacheln zwischen den Töpfen. Was gespart ist, füllt die Kachel von unten, bis das Ziel erreicht ist; darunter steht, wie viel von welchem Betrag und, solange es vor dir liegt, bis wann. Ihr Rand ist gestrichelt wie alles Zurückgelegte.' },
      { area: 'Heute', text: 'Ein Sparziel ordnest du an wie einen Topf: verschieben, breit oder schmal stellen, von „Heute“ lösen. Die Rücklage hat kein Ziel und bleibt unter „Töpfe und Ziele“.' },
    ],
  },
  {
    version: '0.12.1',
    date: '2026-12-12',
    title: 'Fenster und Leiste mit offener Tastatur',
    changes: [
      { area: 'Fenster', text: 'Ein Fenster wie „Konto hinzufügen“ schiebt sich jetzt über die Tastatur, statt dahinter zu verschwinden. Das Feld, in dem du schreibst, bleibt sichtbar.' },
      { area: 'Leiste', text: 'Schließt du ein Fenster, während die Tastatur offen ist, kommt die Leiste unten wieder.' },
    ],
  },
  {
    version: '0.12.0',
    date: '2026-12-12',
    title: 'Tags und Auswertungen',
    changes: [
      { area: 'Eintragen', text: 'Unter „Wofür“ vergibst du jetzt Tags, auch mehrere, etwa „Aldi“ und „Geburtstag“. Ein Komma oder die Eingabetaste schließt einen Tag ab. Darunter stehen die Tags, die du in diesem Topf am häufigsten verwendest, beim Tippen die passenden; ein Tipp übernimmt sie.' },
      { area: 'Eintragen', text: 'Was du bisher unter „Wofür“ geschrieben hast, ist zum Tag geworden. Stand dort „Aldi, Brot“, sind es zwei Tags.' },
      { area: 'Mehr', text: 'Neu unter „Mehr“: Auswertungen. Wähle einen oder mehrere Tags und einen Zeitraum, und du siehst, wie viel dafür ausgegeben wurde, Monat für Monat, und die Einträge dazu. Eine Erstattung mit dem Tag wird abgezogen.' },
      { area: 'Eintragen', text: 'Der Knopf zum Eintragen ist nie mehr grau. Fehlt noch etwas, etwa der Topf, sagt die App beim Tippen, was fehlt, und springt an die Stelle.' },
      { area: 'Mehr', text: 'Der Verlauf einer Auswertung ist ein Säulendiagramm: die Monate nebeneinander, die Beträge nach oben, die Säulen durch eine Linie verbunden. Ein Tipp auf einen Monat zeigt seinen Betrag.' },
      { area: 'Listen', text: 'Ein Eintrag steht in der Woche und im Topf in einer Zeile; was nicht hineinpasst, endet mit drei Punkten.' },
      { area: 'Leiste', text: 'Beim Scrollen gleitet die Leiste unten weg, damit du die Seite ganz siehst. Hältst du an, ist sie gleich wieder da.' },
      { area: 'Mehr', text: 'Eine Auswertung speicherst du unter einem Namen, etwa „Aldi im Jahr“. Gespeichert öffnet sie mit dem Ergebnis; mit „Ändern“ wählst du Tags und Zeitraum neu. „Dieser Monat“ ist auch nächsten Monat der laufende.' },
      { area: 'Sichern', text: 'Die Sicherung enthält Tags und gespeicherte Auswertungen. Ältere Sicherungen lassen sich weiter laden.' },
    ],
  },
  {
    version: '0.11.0',
    date: '2026-12-12',
    title: 'Eintragen im eigenen Fenster',
    changes: [
      { area: 'Heute', text: 'Eingetragen wird über das Plus oben rechts neben „Heute“. Der Knopf unten auf der Seite fällt weg; du musst nicht mehr nach unten scrollen.' },
      { area: 'Eintragen', text: 'Das Plus öffnet ein eigenes Fenster ohne die Leiste unten. Mit dem X oben links schließt du es. Oben wählst du Ausgabe, Einnahme oder Abheben; der Betrag steht groß in der Mitte.' },
      { area: 'Eintragen', text: 'Die Töpfe stehen in zwei Spalten, jeder mit dem, was noch drin ist. Das Zurückgelegte ist gestrichelt umrandet. „Tag“ und „Wofür“ teilen sich eine Zeile, und der Knopf sagt, wohin das Geld geht, etwa „In „Lebensmittel“ eintragen“.' },
      { area: 'Eintragen', text: 'Eine Einnahme geht zuerst aufs Konto, eine Ausgabe zuerst bar; beides lässt sich mit einem Tipp ändern. „Ist das eine Erstattung?“ beantwortest du mit Nein oder Ja.' },
    ],
  },
  {
    version: '0.10.3',
    date: '2026-12-12',
    title: 'Das Feld „Tag“',
    changes: [
      { area: 'Eintragen', text: 'Das Feld „Tag“ bleibt auf dem iPhone in seiner Karte und ragt nicht mehr rechts hinaus. Das Datum steht links wie der Text in den anderen Feldern.' },
    ],
  },
  {
    version: '0.10.2',
    date: '2026-12-11',
    title: 'Das Zeichen für „Heute“',
    changes: [
      { area: 'Heute', text: 'Das Zeichen für „Heute“ unten in der Leiste zeigt jetzt dasselbe wie das App-Symbol: das Haus vor der aufgehenden Sonne.' },
    ],
  },
  {
    version: '0.10.1',
    date: '2026-12-11',
    title: 'Felder in einer Höhe',
    changes: [
      { area: 'Einrichtung', text: 'Felder, die nebeneinanderstehen, wie „Betrag“ und „Tag im Monat“, stehen wieder auf einer Höhe.' },
      { area: 'Einrichtung', text: '„Weiter“ lässt sich immer tippen. Fehlt noch etwas, bleibt die Einrichtung stehen, das Feld wird umrandet und darunter steht, was fehlt, zum Beispiel „Hier fehlt noch der Name.“' },
      { area: 'Einrichtung', text: 'Eine Zeile, die du hinzugefügt und leer gelassen hast, hält die Einrichtung nicht mehr auf: Sie fällt beim Weitergehen weg. Das gilt für feste Ausgaben, Töpfe, Sparziele und weitere Konten.' },
    ],
  },
  {
    version: '0.10.0',
    date: '2026-12-11',
    title: 'Töpfe als Kacheln',
    changes: [
      { area: 'Heute', text: 'Die Töpfe stehen als Kacheln nebeneinander. Gefüllt ist, was noch drin ist; mit jeder Ausgabe sinkt der Stand. Ein Tipp öffnet den Topf. Ab fünf Töpfen stehen drei nebeneinander und werden niedriger, damit „Heute“ kurz bleibt.' },
      { area: 'Heute', text: 'Mit dem Symbol oben rechts in „Töpfe“ ordnest du die Kacheln direkt auf „Heute“ an: an ihren Platz ziehen, breit oder schmal stellen, von „Heute“ lösen und wieder anheften. Die Knöpfe dafür liegen als Leiste unten in jeder Kachel.' },
      { area: 'Töpfe', text: 'Unter „Topf ändern“ legst du fest, ob ein Topf an „Heute“ angeheftet ist und ob seine Kachel schmal oder breit ist. Bleibt am Ende einer Reihe Platz, wird die letzte Kachel von selbst breiter. Nicht angeheftete Töpfe stehen unter „Alle Töpfe“ und zählen weiter mit.' },
    ],
  },
  {
    version: '0.9.0',
    date: '2026-12-11',
    title: 'Erstattungen',
    changes: [
      { area: 'Eintragen', text: 'Unter „Einnahme“ fragt Haushalter: „Ist das eine Erstattung?“ Geld, das für etwas Gekauftes zurückkommt, geht dann in den Topf zurück, aus dem es ausgegeben wurde, oder ins Zurückgelegte, und bleibt nicht unverteilt.' },
      { area: 'Woche und Töpfe', text: 'Eine Erstattung steht mit Pluszeichen in der Liste und mindert, was aus dem Topf ausgegeben wurde, auch im Rückblick.' },
    ],
  },
  {
    version: '0.8.1',
    date: '2026-12-11',
    title: 'Gebet vor der Planung',
    changes: [
      { area: 'Planen', text: 'Im ersten Schritt, „Innehalten“, steht nach der vierten Bitte das Gebet vor der Planung: „Großer Gott, wir loben dich“ und eine Bitte nach Augustinus und Philipper 4.' },
    ],
  },
  {
    version: '0.8.0',
    date: '2026-12-11',
    title: 'Erwartete Einnahmen',
    changes: [
      { area: 'Planen', text: 'Im Schritt „Was anvertraut ist“ kannst du Einnahmen ergänzen, die im Monat erst noch kommen, etwa das Gehalt. Sie werden mit verteilt; bis sie eingehen, stehen sie in der Prüfsumme als erwartet.' },
      { area: 'Eintragen', text: 'Kommt eine erwartete Einnahme, trägst du sie über „Heute“ oder den Monat ein. Ist sie höher oder niedriger als erwartet, bleibt nur der Unterschied bis zum Abschluss unverteilt. Kommt sie nicht, streichst du sie.' },
      { area: 'Töpfe', text: 'Wird aus einem Sparziel mehr ausgegeben, als darin liegt, sagt Haushalter es dir, verbietet es aber nicht. Beim nächsten Planen kannst du es wieder zurücklegen.' },
    ],
  },
  {
    version: '0.7.0',
    date: '2026-12-11',
    title: 'Darlehen und Raten',
    changes: [
      { area: 'Feste Kosten', text: 'Eine feste Ausgabe kann ein Darlehen oder ein Ratenplan sein: mit Betrag insgesamt, schon abbezahlt, erster und letzter Rate, den Zinssatz nur als Auskunft. Die Rate bestätigst du wie jede Lastschrift.' },
      { area: 'Feste Kosten', text: 'Unter „Darlehen und Raten“ zeigt ein Balken, was abbezahlt und was noch offen ist. Ohne letzte Rate rechnet Haushalter das Ende aus. Weicht die Restschuld wegen der Zinsen ab, trägst du ein, was der Kontoauszug nennt.' },
      { area: 'Planen', text: 'Im Schritt „Vorsorgen“ steht „Was wir schuldig sind“ mit Römer 13,8. Vor der ersten und nach der letzten Rate und wenn alles abbezahlt ist, wird die Rate nicht mehr eingeplant.' },
    ],
  },
  {
    version: '0.6.0',
    date: '2026-12-11',
    title: 'Planen mit Wort und Gebet',
    changes: [
      { area: 'Planen', text: 'Der neue Monat wird Schritt für Schritt geplant: Innehalten mit Psalm 24 und der vierten Bitte, Zurückschauen und danken, was anvertraut ist, zuerst geben, für das Haus sorgen, das tägliche Brot, vorsorgen, überschlagen und freigeben. Nach der Freigabe steht Gottes Zusage.' },
      { area: 'Planen', text: 'Die Kurzform „Wie im Dezember planen“ übernimmt die Werte des Vormonats und zeigt nur, was anders ist. Wer so plant, hat geplant.' },
      { area: 'Planen', text: 'Der Entwurf bleibt mit seinem Schritt erhalten, wenn du unterbrichst. Auf dem iPad stehen Wort und Eingabe nebeneinander.' },
      { area: 'Geben', text: 'Die Spende lässt sich auf Empfänger verteilen, etwa Gemeinde und Mission; jeder steht dann eigens in der Spendenliste. Der Anteil am Einkommen steht dabei, nur als Auskunft.' },
      { area: 'Vorsorgen', text: 'Bei der Rücklage steht eine Orientierung: drei Monate fester Kosten und Töpfe. Im Januar fragt die Planung bei den festen Kosten: Brauchen wir das noch?' },
      { area: 'Rückblick', text: 'Was du beim Planen unter „Wofür ich danke“ schreibst, steht im Rückblick. Es bleibt nur auf diesem Gerät.' },
      { area: 'Heute', text: 'Wenn ein Monat zu Ende ist oder der neue zu planen ist, lädt eine Karte dazu ein.' },
    ],
  },
  {
    version: '0.5.0',
    date: '2026-12-11',
    title: 'Mehrere Girokonten',
    changes: [
      { area: 'Konten', text: 'Haushalter führt jetzt mehrere Girokonten, jedes mit eigenem Stand. Unter Mehr → Kontostand legst du ein Konto an, benennst es um, machst es zum Hauptkonto oder legst es ab, wenn es leer ist.' },
      { area: 'Eintragen', text: 'Bei mehreren Konten wählst du, von welchem Konto bezahlt oder abgehoben wird. Neu ist „Umbuchen“: Geld von einem Konto auf ein anderes, ohne dass ein Topf berührt wird.' },
      { area: 'Monat', text: 'Beim Abschluss und beim Abgleichen gleichst du jedes Konto für sich ab.' },
      { area: 'Feste Kosten', text: 'Spende und feste Kosten gehen vom Hauptkonto ab; eine feste Ausgabe kann auch ein anderes Konto nennen.' },
      { area: 'Daten', text: 'Was du schon eingetragen hast, liegt jetzt auf dem Konto „Girokonto“. Ältere Sicherungen lassen sich weiter laden.' },
    ],
  },
  {
    version: '0.4.2',
    date: '2026-12-11',
    title: 'Topf über dem Plan',
    changes: [
      { area: 'Töpfe', text: 'Ein Topf über dem Plan zeigt jetzt auch die Summe: „160 € ausgegeben von 150 €“, darunter „10 € über dem Plan“.' },
    ],
  },
  {
    version: '0.4.1',
    date: '2026-12-10',
    title: 'Sicherung beim ersten Start',
    changes: [
      { area: 'Einrichtung', text: 'Schon beim ersten Start lässt sich eine Sicherung laden, statt alles neu einzurichten, etwa auf einem neuen Gerät oder nach dem Löschen.' },
    ],
  },
  {
    version: '0.4.0',
    date: '2026-12-10',
    title: 'Rückblick und Ziele',
    changes: [
      { area: 'Topf', text: 'Jeder Topf hat seine Seite: was noch da ist, die letzten sechs Monate mit der Linie des Plans, der Durchschnitt und alle Einträge des Monats. Name, Plan und Reihenfolge lassen sich dort ändern.' },
      { area: 'Sparziel', text: 'Ein Sparziel zeigt, was zurückgelegt ist, was noch fehlt, wie viele Monate bleiben und was dafür im Monat nötig ist. Du kannst einen Betrag zurücklegen, Geld zurücknehmen und das Ziel ändern.' },
      { area: 'Rückblick', text: 'Der Rückblick zeigt über drei Monate, sechs Monate oder das Jahr, was jeder Topf gebraucht hat, und was im Jahr gegeben wurde, mit einer Liste zum Herunterladen für die Steuererklärung.' },
      { area: 'Mehr', text: 'Unter Mehr: feste Kosten, Rückblick, Töpfe und Ziele, der Kontostand mit der Prüfsumme und dem Abgleich, Sichern und Laden, alles löschen, die Darstellung hell oder dunkel und was neu ist.' },
    ],
  },
  {
    version: '0.3.0',
    date: '2026-12-10',
    title: 'Woche und Monat',
    changes: [
      { area: 'Woche', text: 'Die Woche zeigt für jeden Topf, was noch da ist und was davon etwa auf eine Woche kommt, dazu alles, was in dieser Woche eingetragen wurde. Frühere Wochen lassen sich durchblättern.' },
      { area: 'Feste Kosten', text: 'Die festen Kosten des Monats mit ihrem Tag. Eine Lastschrift bestätigst du, wenn sie abgebucht ist, auch mit einem anderen Betrag; erst dann geht sie vom Konto ab. Feste Ausgaben legst du hier an und änderst sie.' },
      { area: 'Abschluss', text: 'Am Monatsende gleichst du Konto und Geldbeutel ab und entscheidest für jeden Topf, ob der Rest mitgeht oder zurückgelegt wird. Ein Unterschied wird unter Unvorhergesehenes ausgeglichen.' },
      { area: 'Planen', text: 'Der neue Monat wird in seiner Reihenfolge geplant: zuerst geben, dann feste Kosten, dann die Töpfe mit ihrem Durchschnitt, dann zurücklegen. Freigegeben wird er, wenn nichts mehr frei ist.' },
    ],
  },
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

import type { HilfeAbschnitt } from '@ui/bedienung/HilfeKnopf';
import { ALLE_REITER } from './reiter';

/**
 * Die Texte der Hilfe „?“ (17.11.2026) – vorher lange Absätze unter den Seiten. Je Abschnitt zwei, drei Stichpunkte.
 * Nur Erklärungen zur ganzen Seite stehen hier; kurze Hinweise in Fenstern und an Bedienelementen bleiben dort.
 */

/** Der Name des Reiters mit den eigenen Diensten – aus der Reiterliste, damit die Hilfe eine Umbenennung mitmacht. */
const DIENSTE_REITER = ALLE_REITER.find((r) => r.id === 'termine')?.label ?? 'Dienste';

export const HILFE_PLANEN: readonly HilfeAbschnitt[] = [
  {
    titel: 'Was du siehst',
    punkte: [
      'Nur Dienstgruppen, die du in ChurchTools ganz sehen darfst.',
      `Deine eigenen Dienste findest du immer unter Start und ${DIENSTE_REITER}.`,
      'Planen darfst du als Bearbeiter oder Leiter der Gruppe oder als Admin des Termins.',
    ],
  },
  {
    titel: 'Werkzeugzeile',
    punkte: [
      'Links die Ansicht, in der Mitte der Zeitraum (dort auch „früheren / späteren Termin dazunehmen“), rechts Filter und „Mehr“ (drei Punkte).',
      'Im Menü „Mehr“: Ablauf bearbeiten, Vorlagen, Erinnern, Teilen, „Als CSV exportieren …“ (Antworten für Excel) und diese Hilfe. „Breite Spalten“ steht im Filter unter „Anzeige“.',
      'Die Lupe neben den Reitern hebt eine Person im ganzen Plan hervor.',
    ],
  },
  {
    titel: 'Eintragen',
    punkte: [
      'Matrix: freien Platz antippen → „Wer kann?“ → Entwurf.',
      '„Wer kann?“ sortiert nach den Antworten aus „Verfügbarkeit“: erst Ja, dann Vielleicht, dann keine Antwort; „Kann nicht / abwesend“ ist eingeklappt.',
      'Kleines Schild „Vertretung gesucht“ an einem freien Platz: Jemand hat abgesagt und im Team nach einer Vertretung gefragt (Hinweis: Wer abgesagt hat, wer gefragt wurde). Der Platz lässt sich ganz normal planen.',
      '„Personen“: leere Zelle antippen = Anfrage, nochmal = direkt, nochmal = weg.',
      'Belegten Platz antippen (auch in „Personen“): zurückziehen oder ersetzen.',
      '„Personen“, Zeile „Gäste“: Name eintragen – ohne ChurchTools-Konto, keine Anfrage.',
    ],
  },
  {
    titel: 'Antworten in „Personen“',
    punkte: [
      'Die Farbe der Zelle ist die Antwort aus „Verfügbarkeit“: grün = Ja, gelb = Vielleicht, rot schraffiert = Nein oder abwesend, weiß = keine Antwort.',
      'Darunter im Spaltenkopf: wie viele Personen Ja oder Vielleicht geantwortet haben. Notiz und „nur für …“ stehen im Tooltip der Zelle.',
      'Der Spaltenkopf ist derselbe wie in der Matrix: Datum oder Name antippen öffnet den Termin.',
      'Am Handy: Zur Seite gewischt steht nur der Vorname, nach unten gescrollt nur das Datum – ganz links bzw. oben ist wieder alles da.',
    ],
  },
  {
    titel: 'Auswertung',
    punkte: [
      'Oben zwei Unterreiter: „Dienste“ (Einsätze) und „Dauer der Ablaufpunkte“. Bei „Dienste“ wählt die Überschrift eine Dienstgruppe oder „Alle Gruppen zusammen“. Je Person stehen Einsätze und Verfügbarkeit nebeneinander; antippen zeigt sie Termin für Termin.',
      'Verfügbarkeit gibt es nur für kommende Termine. Bei einem vergangenen Zeitraum stehen nur die Einsätze da.',
      '„+ 2 Technik“ heißt: Die Person ist zusätzlich zweimal in der Technik dran.',
      '„selten dran“: Die Person hat mindestens dreimal Ja oder Vielleicht gesagt, ist aber weniger als halb so oft eingeteilt wie die anderen im Schnitt.',
      'Im Filter unter „Anzeige“: Entwürfe mitzählen, Pausierte zeigen, und zwei Dienste am selben Tag nur einmal zählen.',
    ],
  },
  {
    titel: 'Statistik in der Auswertung',
    punkte: [
      'Unter der Liste steht die Statistik („Zur Statistik“ springt hin). Bei kommenden Terminen: Offene Plätze, Enge Termine, Plätze je Monat, „Wie ist es verteilt?“ und Rückmeldungen. Bei einem vergangenen Zeitraum nur Monate, Verteilung und leer gebliebene Plätze.',
      '„Plätze je Monat“: Die Säulen sind gleich hoch, das Blau ist der besetzte Anteil, darüber steht, wie viele Plätze frei oder leer geblieben sind. Eine Säule antippen zeigt den Monat genau, bei „Wie ist es verteilt?“ die Namen.',
      '„Enge Termine“: Termine mit freien Plätzen, zuerst die, für die es zu wenig Leute gibt. „Könnten“ sind Mitglieder, die an dem Tag nicht abwesend, nicht pausiert und noch nicht eingeteilt sind – und wo ihr Ja/Vielleicht abfragt, auch so geantwortet haben. Ist das nicht sicher zu sagen, steht die Zahl nicht da.',
      '„Rückmeldungen“ zählt nur kommende Termine. Läuft der Zeitraum über heute hinaus (z. B. der laufende Monat), gelten Offene Plätze, Enge Termine und Rückmeldungen nur für die kommenden Termine.',
    ],
  },
  {
    titel: 'Dauer der Ablaufpunkte',
    punkte: [
      'Auswertung › „Dauer der Ablaufpunkte“: Wie lange jeder Punkt in den Terminen des Zeitraums gelaufen ist – Ø, kürzester und längster Lauf und wie oft. Gezählt werden nur Termine, die live mit „Ende“ abgeschlossen wurden. Was im Live-Verlauf ausgenommen ist, fehlt.',
      'Lieder stehen zusammen („Alle Lieder“) und je Lied. Bei älteren Terminen liest der Dienstplaner einmal den Ablauf nach, um zu wissen, welches Lied es war.',
      '„deutlich länger / kürzer“: mehr als ein Viertel und mindestens eine Minute vom üblichen Lauf weg – erst ab drei Läufen. Eine Zeile antippen zeigt jeden Lauf mit Datum; das Datum öffnet den Termin.',
    ],
  },
  {
    titel: 'Anfrage oder direkt',
    punkte: [
      'Rahmen gestrichelt = Anfrage, durchgezogen = direkt (ohne Rückfrage zugesagt).',
      'Symbol am Dienst („?“ oder Haken): womit neue Einteilungen beginnen – gilt auf diesem Gerät.',
    ],
  },
  {
    titel: 'Erinnern',
    punkte: [
      '„Erinnern“ schickt jedem, der für Termine im gezeigten Zeitraum noch nicht geantwortet hat, eine eigene Mail mit den offenen Terminen – Absender bist du.',
      'Wer an dem Termin schon eingeteilt ist, ein Ja/Vielleicht eingetragen hat oder in ChurchTools abwesend ist, wird nicht erinnert. Eine Gruppe, deren Antworten du nicht sehen darfst, ist gesperrt.',
      'Das Fenster zeigt vorher, wer die Mail bekommt, mit Vorschau. Verschickt wird wirklich – bei einem Fehler hält es an und schickt nichts doppelt.',
    ],
  },
  {
    titel: 'Plätze und Zauberstab',
    punkte: [
      'Regler in der Gruppenzeile: Plätze, Dienste ein/aus, Vorlage – wirkt sofort (Plätze auch über die Zeile „Plätze“ in „Personen“).',
      'Zauberstab: schlägt Personen für freie Plätze vor, als Entwurf – wer in „Verfügbarkeit“ Ja gesagt hat, kommt zuerst.',
      'Platz sperren: freien Platz antippen, in „Wer kann?“ auf „Sperren“ – der Zauberstab lässt ihn frei, von Hand eintragen geht weiter. Das Schloss neben dem Zauberstab sperrt oder öffnet die ganze Gruppe.',
      'Stift am Namen: Vorlieben der Person – wirkt sofort.',
      'Wie oft je Person (wenn eine Planerin es unter Einstellungen › Zauberstab eingeschaltet hat): In „Personen“ steht bei „Einsätze“ z. B. „1/2“ – bisherige Einsätze im Abschnitt (Okt–Dez) von der Vorgabe; gestrichelt = noch unter dem Mindestwert, orange = über dem Höchstwert. Der Zauberstab richtet sich danach.',
      'Nicht zu oft hintereinander (wenn eingeschaltet): In „Personen“ und in der Matrix steht „»3“ am Namen, wenn jemand zum dritten Mal in Folge an einem Termin der Dienstgruppe dran wäre – über der eingestellten Grenze. „Wer kann?“ nennt es („schon 2 in Folge“), der Zauberstab schlägt die Person dann nicht vor.',
      'Wichtige Termine zuerst planen (wenn eingeschaltet): Der Zauberstab füllt bestimmte Termine vor den anderen – so bekommen sie ihre Leute, bevor „Wie oft je Person“ oder die Folge-Grenze erreicht ist. Welche Termine, legen Stichwörter im Namen fest (Einstellungen › Zauberstab) oder die kleine Auswahl „zuerst · normal · später“ am Kopf des Termins im Zauberstab-Fenster. In Matrix und „Personen“ steht „zuerst“ bzw. „später“ im Kopf des Termins.',
    ],
  },
  {
    titel: 'Senden',
    punkte: [
      'Entwürfe gehen erst mit „Ansehen und senden“ an ChurchTools.',
      '„Alle verwerfen“ löscht alle Entwürfe auf einmal, ohne zu senden.',
      'Teilen und PDF zeigen nur, was schon in ChurchTools steht.',
    ],
  },
  {
    titel: 'Ansicht',
    punkte: [
      'Schraffiert = abwesend, rot umrandet = abwesend und trotzdem eingeteilt.',
      'Filter: auch einzelne Dienste ausblenden. „Keine“ hakt alles ab – dann nur anhaken, was du sehen willst.',
      'Fokus („Person hervorheben“): alle Einsätze einer Person gelb umrandet.',
    ],
  },
];

export const HILFE_DIENSTE: readonly HilfeAbschnitt[] = [
  {
    titel: 'Was du siehst',
    punkte: [
      'Welche Termine du unter „Alle“ siehst, entscheidet ChurchTools (Kalender-Rechte).',
      'Termine, in denen du eingeteilt bist, siehst du immer.',
    ],
  },
  {
    titel: 'Werkzeugzeile',
    punkte: [
      'Links „Meine | Alle“, rechts Filter und „Mehr“ (drei Punkte).',
      'Im Filter lassen sich Kalender und Terminarten ausblenden, mit „Alle“ und „Keine“ auf einmal.',
      'Bei „Meine“ steht im Menü „Mehr“ der Eintrag „Teilen“: alle kommenden eigenen Dienste als PDF.',
      'Ist die Liste leer, führt „Alle Termine zeigen“ direkt zu „Alle“; „Weitere Wochen laden“ steht unter der Liste.',
    ],
  },
];

export const HILFE_TERMIN: readonly HilfeAbschnitt[] = [
  {
    titel: 'Eintragen',
    punkte: [
      'Freien Platz antippen zeigt „Wer kann?“ – dort trägst du jemanden als Entwurf ein.',
      'Belegten Platz antippen: zurückziehen oder ersetzen.',
      'Der Zauberstab in der Gruppenüberschrift plant nur diesen Termin.',
      'Das Schloss daneben sperrt die Plätze der Gruppe an diesem Termin für den Zauberstab.',
    ],
  },
  {
    titel: 'Senden',
    punkte: [
      'Gesendet wird erst mit „Ansehen und senden“ – nur, was an diesem Termin steht.',
      '„Alle verwerfen“ löscht die Entwürfe dieses Termins, ohne zu senden.',
      'Entwürfe anderer Termine sendest du unter „Planen“.',
    ],
  },
  {
    titel: 'Termin bearbeiten',
    punkte: [
      'Der Stift oben ändert Titel, Zeit, Kalender und Infos. Titel, Zeit und Kalender darf nur ändern, wer den Kalender bearbeiten darf.',
      'Bei einer Terminserie fragt das Fenster: nur dieser Termin, dieser und alle folgenden oder die ganze Serie. Eingeteilte bleiben eingeteilt, es geht keine Mail raus.',
      'Unter „Verantwortlich“ trägst du Personen ein oder aus – diese Zeile gibt es nur mit dem Recht „Stammdaten bearbeiten“ in ChurchTools. Es geht keine Mail raus.',
      '„Absagen …“ unten links sagt den Termin ab – auf Wunsch mit Mail an alle Eingeteilten und mit endgültigem Löschen des Events (der Kalendereintrag bleibt). Abgesagte Termine zeigt der Dienstplaner danach nicht mehr.',
    ],
  },
  {
    titel: 'Live: wer weiterklicken darf',
    punkte: [
      'Weiterklicken darf, wer an diesem Termin in einem Dienst eingeteilt ist, der in ChurchTools „Erlaubt, die Live-Agenda zu steuern“ hat.',
      'Ist in den Einstellungen unter „Live-Ansicht“ der Schalter „Auch Leitungen und Verantwortliche klicken weiter“ an (Standard), dürfen es ohne Einteilung auch die Verantwortlichen des Termins und wer einen solchen Dienst an diesem Termin planen darf. Das gilt nur im Dienstplaner – in der Live-Agenda von ChurchTools klicken weiter nur die Eingeteilten.',
    ],
  },
  {
    titel: 'Dauer nachtragen',
    punkte: [
      'Wurde ein Punkt nicht rechtzeitig weitergeklickt, trägst du nach, wie lange er wirklich lief: im Rückblick im Menü „Mehr“ (drei Punkte) an der Zeile, in der Live-Ansicht im Menü „Mehr“ unter „Dauer nachtragen …“ – dann haben erledigte Punkte einen Stift, „Fertig“ beendet das.',
      'Der Punkt behält sein Ende, die Punkte davor rücken mit. ±, Rückblick und „Ø bisher“ rechnen mit der neuen Dauer, die Zeile zeigt „nachgetragen“. Zeitkonto und Restzeit bleiben, in ChurchTools bleibt die Live-Agenda, wie geklickt.',
    ],
  },
];

export const HILFE_VERFUEGBARKEIT: readonly HilfeAbschnitt[] = [
  {
    titel: 'Abwesenheiten und Zusagen',
    punkte: [
      'Links wählst du „Abwesenheiten“ oder „Zusagen“. Den Umschalter gibt es nur, wenn eine deiner Dienstgruppen nach Zusagen fragt.',
      '„Abwesenheiten“: Haken bei den Terminen, an denen du nicht kannst – das trägt eine Abwesenheit in ChurchTools ein.',
      '„Zusagen“: Ja, Vielleicht oder Nein, nur an Terminen, an denen deine Dienstgruppe Dienste hat. „Nein“ ist dieselbe Abwesenheit.',
    ],
  },
  {
    titel: 'Deine Zeiträume',
    punkte: [
      'Urlaub und ganze Tage stehen oben in „Deine Zeiträume“ – ein Tipp ändert oder löscht den Eintrag.',
      'Alle Einträge, auch frühere, findest du im Menü „Mehr“ unter „Alle Einträge …“.',
    ],
  },
  {
    titel: 'Speichern',
    punkte: [
      'Haken und Antworten sind erst vorgemerkt – unten übernimmst du alles mit „Speichern“.',
    ],
  },
];

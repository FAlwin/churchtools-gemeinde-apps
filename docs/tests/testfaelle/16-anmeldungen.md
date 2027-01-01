# Anmeldungen

Die Erweiterung „Anmeldungen“ (Kürzel `anmeldungen`, Anleitung `docs/betrieb/ANMELDUNGEN.md`). Getestet wird in der
**Test-Instanz**, nie in der Live-Instanz der Gemeinde. Das Paket baut `npm run build -w anmeldungen` und
`npm run paket -w anmeldungen`; hochladen unter **Administration → Erweiterungen → Stift beim Modul → ZIP-Datei**.

### TF-ANM-01 · Startseite: ganze Zeile als Knopf, Status als Etikett

**Das brauchst du:** In der Test-Instanz das Modul **Anmeldungen** mit dem aktuellen Paket, eine Gruppe mit Leitung,
darin ein Entwurf und eine freigegebene Veranstaltung.

**Das muss passieren:** Jede Zeile der Startseite ist selbst der Knopf und endet mit „›“ – es gibt keine Knöpfe „Anzeigen“,
„Ansehen“ oder „Öffnen“ neben den Zeilen. Was zu tun ist, steht als Etikett (blau „wartet auf Freigabe“, rot „3 Zahlungen
offen“). Führt eine Zeile nach ChurchTools, steht klein „in ChurchTools“ dabei, und sie öffnet ChurchTools.

1. Startseite öffnen: Unter **Braucht deine Aufmerksamkeit** auf die Zeile des Entwurfs klicken – die Veranstaltung öffnet sich.
2. Zurück zur Übersicht; auf eine Zeile mit „in ChurchTools“ klicken – die Gruppe in ChurchTools öffnet sich.
3. Unter **Veranstaltungen** auf eine Zeile klicken: Die Veranstaltung öffnet sich; „In ChurchTools“ steht dort oben rechts.
4. **Anstehend · Entwürfe · Vorbei** umschalten: Die Zahlen hinter den Wörtern stimmen mit den Zeilen überein.
5. **Filter** öffnen, eine Gruppe abwählen: Ihre Veranstaltungen verschwinden, am Filter steht „1“.
6. Am Handy (schmal): **Anstehend ⌄** öffnet die Auswahl in einem Fenster; alle Zeilen bleiben antippbar.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `anmeldungen/src/Startseite.tsx`, `anmeldungen/src/Startseite.module.scss`, `ui/bedienung/Etikett.tsx`, `ui/bedienung/KlickZeile.tsx`, `ui/bedienung/AnsichtWahl.tsx`
- **Automatisiert:** teilweise – `Startseite.test.tsx` (Zeilen als Knopf oder Link, Etiketten, Filter, Sammelzeile), `KlickZeile.test.tsx`; das Aussehen am Handy prüft nur dieser Fall
- **Historie:** Ruhige Bedienung B7 (20.11.2026, Entwurf „Restliche Bildschirme“ v2, E24)

</details>

### TF-ANM-02 · Veranstaltung: ein wandernder blauer Knopf

**Das brauchst du:** Ein Entwurf ohne Termin (zum Beispiel über **Neue Veranstaltung** – am Rechner der grüne Knopf im Kopf, am Handy der schwebende grüne Kreis mit **+**) und Recht zum Einrichten.

**Das muss passieren:** Im Band **Nächster Schritt** steht genau **ein** blauer Knopf – immer der nächste fällige Schritt.
Er wandert: Termin wählen → Anmeldung einstellen → (Bezahlung eintragen, wenn etwas kostet) → Freigeben. **Freigeben** steht
erst im Band, wenn es dran ist; vorher liegt es im **⋯**-Menü oben rechts, zusammen mit **Verwalten**. Nach der Freigabe gibt
es oben keinen blauen Knopf mehr. „Bearbeiten“ an den Karten ist blauer Text ohne Rahmen.

1. Entwurf öffnen: blau ist **Termin wählen**. **⋯** öffnen: **Freigeben** und **Verwalten** stehen darin.
2. Termin wählen und speichern: blau ist jetzt **Anmeldung einstellen**.
3. Anmeldebeginn eintragen (und, wenn es etwas kostet, die Bankverbindung): Es ist nur noch **Freigeben** blau, im **⋯**-Menü steht
   nur noch **Verwalten**.
4. **⋯ → Verwalten** öffnet das Fenster, das Menü ist zu. **Freigeben** öffnet die Rückfrage.
5. Eine freigegebene Veranstaltung öffnen: kein blauer Knopf im Kopf; im Bereich **Anmeldungen** ist **Von Hand** der einzige
   farbige Knopf (grün).
6. Ohne Recht zum Einrichten: kein **⋯**-Menü, kein blauer Knopf; „In ChurchTools“ bleibt.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `anmeldungen/src/VeranstaltungSeite.tsx`, `anmeldungen/src/schritte.ts`, `anmeldungen/src/Einstieg.tsx`, `ui/bedienung/MehrMenue.tsx`
- **Automatisiert:** ja – `schritte.test.ts` (welcher Schritt ist blau, wo steht „Freigeben“, für jeden Stand) und `VeranstaltungSeite.test.tsx` („Wandernder blauer Knopf“: je Stand genau ein blauer Knopf, jeder Menüpunkt einzeln); von Hand bleibt das Aussehen
- **Historie:** Ruhige Bedienung B7 (20.11.2026, E24)

</details>

### TF-ANM-03 · Anmeldungen: Werkzeuge im ⋯-Menü

**Das brauchst du:** Eine freigegebene Veranstaltung mit mindestens einer Anmeldung.

**Das muss passieren:** In der Leiste über der Tabelle stehen Suche, **Je Anmeldung · Je Person**, der grüne Knopf **Von Hand**
und **⋯**. **Spalten**, **Druckliste** und **Rundmail** liegen im **⋯**-Menü (**Rundmail** nur mit Recht zum Einrichten). Jeder
Eintrag schließt das Menü und öffnet sein Fenster. Ohne Anmeldungen gibt es das Menü nicht.

1. **⋯** öffnen: **Spalten**, **Druckliste**, **Rundmail** – jeweils anklicken, das Fenster öffnet sich, das Menü ist zu.
2. **Von Hand** öffnet das Fenster „Anmeldung von Hand“.
3. Am Handy kommt das Menü als Fenster („Mehr zur Liste“); **Von Hand** ist dort der schwebende grüne Kreis mit **+** unten rechts statt eines grünen Quadrats in der Leiste.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `anmeldungen/src/AnmeldungenReiter.tsx`, `ui/bedienung/MehrMenue.tsx`
- **Automatisiert:** ja – `AnmeldungenReiter.test.tsx` („⋯“-Menü der Liste: jeder Eintrag einzeln, Rechte, leere Liste)
- **Historie:** Ruhige Bedienung B7 (20.11.2026, E24)

</details>

### TF-ANM-04 · Anmeldungen: Filter über die Spaltenüberschrift

**Das brauchst du:** Eine freigegebene Veranstaltung mit mehreren Anmeldungen, die unterschiedlich geantwortet haben
(mindestens eine Auswahl- oder Ja/Nein-Frage, eine Textfrage), einige bezahlt, einige offen.

**Das muss passieren:** Neben jeder Spaltenüberschrift (außer Name, Nr. und Angemeldet am) steht ein Trichter. Er öffnet
das Filterfenster direkt dort, am Handy als Fenster. Gesetzte Filter stehen als Chips über der Tabelle, darunter „n von m
Anmeldungen“; die Summen zählen nur das Gefilterte. Rundmail und Druckliste nehmen nur die gefilterten Anmeldungen.

1. Trichter bei **Bezahlt** öffnen: Hinter „bezahlt“ und „offen“ steht die Anzahl. „offen“ anhaken, **Anwenden**: Nur die
   offenen bleiben, über der Tabelle „… von …“, der Betrag unten zählt nur sie.
2. Trichter einer Textfrage: **ist leer** → **Anwenden**: Beide Filter gelten zusammen.
3. Chip antippen: Das Fenster geht am Trichter der Spalte auf, die Wahl ist gesetzt. **×** am Chip entfernt nur diesen
   Filter, **Alle Filter entfernen** alle.
4. **Je Person**, Filter auf eine Frage je Person (z. B. Allergien **ist ausgefüllt**): nur diese Personen. Zurück zu
   **Je Anmeldung**: Der Filter bleibt, es stehen die Anmeldungen mit mindestens einer solchen Person da.
5. **⋯**: „Rundmail an diese n“ und „Druckliste (nur diese n)“. Die Rundmail nennt die Filter und hat keine Wahl
   „Alle / Zahlung offen / Warteliste“ (nicht senden!); die Druckliste zeigt nur die passenden Personen.
6. Reiter **Zahlung offen** antippen: Die Filter sind weg.
7. Am Handy (375 px): Das Filterfenster kommt als Fenster in voller Breite, die Chips brechen um, nichts ragt über den Rand.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `anmeldungen/src/AnmeldungenReiter.tsx`, `anmeldungen/src/SpaltenFilterFenster.tsx`, `anmeldungen/src/AnmeldungenTabelle.tsx`, `anmeldungen/src/listenAnsicht.ts`, `shared/anmeldung/tabellenFilter.ts`, `ui/bedienung/SpaltenFilter.tsx`
- **Automatisiert:** ja – `tabellenFilter.test.ts` (jede Filterart, „eine Person erfüllt alle“, Druckliste nur passende Personen, Bereinigen) und `AnmeldungenReiter.test.tsx` („Filter über die Spaltenüberschrift (R2)“); von Hand bleiben die Lage des Fensters am Trichter und das Handy
- **Historie:** R2 (23.11.2026, Entwurf `r2-u3-filter-ansichten-v1`, abgenommen in Klick-Runde 23.11.)

</details>

### TF-ANM-05 · Anmeldungen: eigene Ansichten

**Das brauchst du:** Eine freigegebene Veranstaltung mit mehreren Anmeldungen und Recht zum Bearbeiten; für Schritt 6 ein
zweites Konto ohne dieses Recht.

**Das muss passieren:** Ein Filter wird mit **Als Ansicht speichern** zum Reiter mit blauem Punkt hinter „Abgesagt“ – fürs
ganze Team, auch nach dem Neuladen. In der Ansicht erscheinen nach einer Änderung **Verwerfen** und
**Änderungen speichern**. Über **⋯ → Diese Ansicht** lässt sie sich umbenennen, ihre Spalten wählen, verschieben und
löschen (mit **Rückgängig**).

1. In **Alle** nach einer Antwort filtern, **Als Ansicht speichern**, Name „Küche“ → Reiter **• Küche** mit Zahl, gewählt.
2. Seite neu laden: Der Reiter ist noch da, Antippen zeigt die gefilterten Anmeldungen und den Chip.
3. In der Ansicht einen zweiten Filter setzen: **Verwerfen** stellt den alten Stand her; erneut setzen und
   **Änderungen speichern** – nach dem Neuladen gilt der neue Stand.
4. **⋯ → Ansicht umbenennen**, **Spalten dieser Ansicht** (eine Spalte aus – in „Alle“ bleibt sie), **Ansicht nach links**.
5. **⋯ → Ansicht löschen**: Unter den Reitern steht „Ansicht … gelöscht. Rückgängig“; **Rückgängig** holt sie an ihre Stelle.
6. Ohne Recht: Die Ansichten sind da und filtern; es gibt kein **＋ Ansicht**, kein **Als Ansicht speichern**, im **⋯** nur
   **Spalten dieser Ansicht**, Druckliste und Rundmail.
7. **Wie eine frühere Veranstaltung** von dieser anlegen: Die Kopie hat dieselben Ansichten.
8. Am Handy (375 px): Reiter wischbar, das Fenster „Als Ansicht speichern“ passt, nichts ragt über den Rand.
9. **Nicht öffentlich (E129):** In einem privaten Fenster (nicht angemeldet) die Instanz öffnen, in der Konsole
   (F12) diesen Code mit der Gruppen-Nr. statt `123` ausführen – sie holt die öffentliche Beschreibung und entpackt
   den Code. Erwartet: **„keine Ansichten in der Beschreibung“**. Gegenprobe mit einer Veranstaltung, deren Ansichten
   noch nicht umgezogen sind: „ANSICHTEN ÖFFENTLICH“.
   ```js
   (async (nr) => {
     const g = await (await fetch(`/api/publicgroups/${nr}`)).json();
     const code = /#v2:([A-Za-z0-9_-]+)/.exec(JSON.stringify(g))[1];
     const bin = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (c) =>
       c.charCodeAt(0),
     );
     const e = JSON.parse(
       await new Response(
         new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate-raw')),
       ).text(),
     );
     console.log('ansichten' in e ? 'ANSICHTEN ÖFFENTLICH' : 'keine Ansichten in der Beschreibung');
   })(123);
   ```
   Im Datenbereich der Erweiterung gibt es die Kategorie „Ansichten der Anmeldelisten“ mit einem Wert für diese
   Veranstaltung.
10. **Umzug einer älteren Veranstaltung:** Eine Veranstaltung, deren Ansicht noch aus der Zeit davor stammt, zeigt sie
    weiter; nach irgendeiner Änderung (z. B. Kontakt) steht sie im Datenbereich und nicht mehr in der Beschreibung.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `anmeldungen/src/AnmeldungenReiter.tsx`, `anmeldungen/src/AnsichtFenster.tsx`, `shared/anmeldung/ansichten.ts`, `shared/anmeldung/formular.ts`, `ui/bedienung/ReiterLeiste.tsx`, `shared/anmeldung/ansichtenAblage.ts`, `anmeldungen/src/ansichtenAblage.ts`, `anmeldungen/src/einrichten.ts`
- **Automatisiert:** ja – `ansichten.test.ts` (anlegen, Namen, höchstens 12, ändern, Spalten, verschieben, löschen/Rückgängig, Bereinigen, Speichern/Lesen), `einrichten.test.ts` (Kopie; „Ansichten in der Ablage (E129)“: Ablage statt Beschreibung, Umzug erst nach Nachlesen, vorübergehende Fehler, Vorlage, Kopie, Reparieren, Löschen), `ansichtenAblage.test.ts` und `AnmeldungenReiter.test.tsx` („Eigene Ansichten (U3)“); von Hand bleiben Neuladen, zweites Konto, Handy, Rechte in echtem ChurchTools und der öffentliche Abruf
- **Historie:** U3 (23.11.2026, Entwurf `r2-u3-filter-ansichten-v1`); E129 (15.12.2026, Ablage im Datenbereich), abgenommen 17.12.2026 (test-15.12s, 424): Schritte 9 und 10, dazu Ansicht anlegen und löschen; ein Mitglied ohne „Anmeldungen sehen“ bekommt an der Ablage 401. Nicht geprüft: Kopie (7), Handy (8), zweites Konto mit Leserecht (6)

</details>

### TF-ANM-06 · Veranstaltung: Karte „Nachweise“ einstellen

**Das brauchst du:** Eine Veranstaltung mit Recht zum Bearbeiten, mindestens eine fertig eingerichtete Nachweis-Art
(z. B. „Führungszeugnis“) und im Formular eine Frage mit festen Antworten (z. B. „Bereich“); für Schritt 7 ein zweites
Konto ohne Recht zum Bearbeiten.

**Das muss passieren:** Im Bereich **Vorbereiten** steht die Karte **Nachweise** mit einer Zeile je Art („alle
Angemeldeten“, „nur wenn Bereich ist …“ oder „aus“). Im Fenster **Nachweise · Veranstaltung** lässt sich je Art einstellen,
für wen sie gilt; nach dem Speichern gilt es auch nach dem Neuladen, **Rückgängig** stellt den Stand davor her. Eingetragen
wird erst, wenn eine Vertrauensperson oder ein Admin die Erweiterung öffnet (TF-ANM-07).

1. **Vorbereiten** öffnen: Die Karte **Nachweise** zeigt jede Art, die du sehen darfst, mit „aus“, solange nichts eingestellt ist.
2. **Bearbeiten**, **Führungszeugnis** einschalten, **Alle Angemeldeten** lassen, **Speichern**: Die Karte zeigt „alle Angemeldeten“,
   unter der Meldung steht **Rückgängig**.
3. **Bearbeiten**, **Nur wenn …** wählen: Die erste Frage ist vorgewählt, **Speichern** geht erst, wenn mindestens eine Antwort
   angehakt ist. Antwort wählen, **Fertig**, **Speichern**: Die Karte zeigt „nur wenn Bereich ist …“.
4. Unter beiden Möglichkeiten steht: „Eingetragen wird, sobald eine Vertrauensperson oder ein Admin die Erweiterung öffnet. Wer schon in
   der Nachweis-Gruppe ist, bekommt keine neue Aufforderung.“
5. Im Formular die Frage löschen (oder ausschalten), auf die „Nur wenn“ schaut: Die Karte zeigt in Rot, dass es die Frage nicht mehr gibt –
   und dass bis zur neuen Wahl niemand den Nachweis braucht. Eine Antwort umbenennen: „Nur wenn“ zieht mit.
6. **Wie eine frühere Veranstaltung** von dieser anlegen: Die Kopie hat dieselben Nachweis-Einstellungen.
7. Ohne Recht: Die Karte ist da, hat aber kein **Bearbeiten**.
8. Am Handy (375 px) und im dunklen Modus: Die Karte und das Fenster passen, die Antworten-Auswahl öffnet als Fenster, nichts ragt über den Rand.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `anmeldungen/src/NachweiseKarte.tsx`, `anmeldungen/src/VeranstaltungSeite.tsx`, `anmeldungen/src/nachweisArten.ts`, `shared/anmeldung/nachweisBedarf.ts`, `shared/anmeldung/formular.ts`
- **Automatisiert:** ja – `nachweisBedarf.test.ts` (wer braucht den Nachweis: je Person/Kontakt, Mehrfachauswahl, Ankreuzen, freie Antwort, kaputte Bedingung, Umbenennen, Speichern/Lesen), `NachweiseKarte.test.tsx`, `VeranstaltungSeite.test.tsx` und `einrichten.test.ts` (Kopie, Umbenennen beim Speichern der Frage); von Hand bleiben die Sicht eines Kontos ohne Recht in ChurchTools und das Handy
- **Historie:** N3b (27.11.2026, Entwurf `n-nachweise-v2`, Entscheidungsliste E20, E27 ff.)

</details>

### TF-ANM-07 · Nachweise: Eintragen beim Öffnen

**Das brauchst du:** Eine freigegebene Veranstaltung, die noch läuft, mit eingeschalteter Nachweis-Art – einmal **„Alle
Angemeldeten“**, einmal **„Nur wenn …“** (z. B. „Mitarbeit mit Kindern? ist Ja“); darin zwei aktive Anmeldungen (eine mit
„Ja“, eine mit „Nein“) und eine auf der Warteliste. Dazu ein Konto, das Vertrauensperson der Art ist (kein Admin), und ein
Admin-Konto. Echte Mails gehen raus – nur Testpersonen mit eigenen Adressen nehmen.

**Das muss passieren:** Öffnet die Vertrauensperson die Erweiterung, stehen bei „Alle“ die aktiven Teilnehmer in der
Nachweis-Gruppe (nicht die Wartenden, nicht die Leitung) und bekommen die Aufforderung; unten erscheint leise „2 Personen zum
Nachweis angemeldet.“ „Nur wenn …“ trägt nur ein Admin ein, und nur die passenden. Niemand wird doppelt eingetragen, und wer
von einer Vertrauensperson ausgetragen wurde, kommt für dieselbe Veranstaltung nicht wieder hinein.

1. Als Vertrauensperson die Erweiterung öffnen: unten „2 Personen zum Nachweis angemeldet.“ In ChurchTools stehen beide in der
   Nachweis-Gruppe, die Wartende nicht; beide haben die Mail „Bitte Nachweis vorlegen“ und die Einladung.
2. Seite neu laden: keine Meldung, niemand doppelt, keine neue Mail.
3. Die Veranstaltung mit „Nur wenn …“: Als Vertrauensperson geöffnet, wird dort niemand eingetragen. Als Admin geöffnet: nur
   die Person mit „Ja“.
4. In ChurchTools eine eingetragene Person aus der Nachweis-Gruppe entfernen, Erweiterung neu öffnen: Sie wird für diese
   Veranstaltung nicht wieder eingetragen. Meldet sie sich zu einer neuen Veranstaltung mit derselben Art an, wird sie dort
   wieder eingetragen.
5. Die Erweiterung in zwei Tabs gleichzeitig öffnen: höchstens einmal die Meldung, niemand doppelt.
6. Als Leitung der Veranstaltung (keine Vertrauensperson) **Vorbereiten** öffnen: Die Karte **Nachweise** zeigt die Art mit
   ihrem Namen (nicht „Nachweis-Art Nr. …“), sobald einmal eine Vertrauensperson oder ein Admin die Erweiterung geöffnet hat.
7. Fehlt einer Vertrauensperson das Recht, die Anmeldungen zu sehen: unten der Hinweis „Niemand wurde neu eingetragen …“ mit
   der Bitte, jemanden mit „Berechtigungen verwalten“ zu fragen. Eingetragen wird nichts.
8. Eine angemeldete Person **ohne E-Mail-Adresse** in ChurchTools: Sie wird nicht eingetragen (keine Mail, nicht in der
   Nachweis-Gruppe). Bekommt sie in ChurchTools eine Adresse, wird sie beim nächsten Öffnen eingetragen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/nachweisEintragen.ts`, `shared/anmeldung/nachweisStandAblage.ts`, `anmeldungen/src/nachweisEintragen.ts`, `anmeldungen/src/App.tsx`, `anmeldungen/src/nachweise.ts`, `anmeldungen/src/NachweiseKarte.tsx`, `ui/ct/mitglieder.ts`
- **Automatisiert:** ja – `nachweisEintragen.test.ts` (Kern: wer zählt, ohne E-Mail ausgelassen, Merkzettel, Fehlerzweige 403/429/5xx, Obergrenze, Pause mit Fake-Timern; Erweiterung: Fehlerarten aus `fehlerAus`, Meldung, einmal je Seite, Sperre), `nachweisStandAblage.test.ts` (Name und Merkzettel), `nachweise.test.ts` (Recht an der Leiter-Rolle), `NachweiseKarte.test.tsx` (Namen), `mitglieder.test.ts` („schon drin“); echt gelaufen gegen die Test-Instanz (27.11.2026, Skript mit dem Kern des Zweigs). Von Hand bleiben die zwei Tabs, die Meldung im Browser und die Karte als Leitung
- **Historie:** N3c (27.11.2026, Entscheidungsliste E18, E34–E37, Messung M11); ohne E-Mail nicht eintragen (02.12.2026, E69, M14/M15)

</details>

### TF-ANM-08 · Nachweise: Ampel für die Leitung

**Das brauchst du:** Eine freigegebene Veranstaltung mit eingeschalteter Nachweis-Art (Tage bis zum Beginn: höchstens 42), dazu
fünf Mitarbeitende: einer mit gültigem Nachweis (gültig bis nach dem letzten Tag), einer, dessen Nachweis **vor dem letzten
Tag** endet, einer ohne Nachweis (in der Nachweis-Gruppe, noch nichts eingesehen), einer, der noch nicht in der Nachweis-Gruppe
steht, und einer, der den Nachweis nicht braucht. Ein Konto als **Leitung** der Veranstaltung (keine Vertrauensperson), mit dem
Recht „Anmeldungen sehen“ – und ein zweites Leitungs-Konto ohne dieses Recht. Die Vertrauensperson oder ein Admin muss die
Erweiterung einmal geöffnet haben (schreibt den Stand).

**Das muss passieren:** Im Reiter **Anmeldungen** steht eine Spalte mit dem Namen der Art: grün „gültig bis MM/JJJJ“, blau „läuft
vor Ende ab“, rot „fehlt“, grau „noch nicht angefordert“, bei dem Fünften leise „nicht nötig“. Nie das Ergebnis der Einsicht.
Auf der Startseite steht bei „Braucht deine Aufmerksamkeit“ „3 Personen ohne gültigen Nachweis“ (nur für die Leitung).

1. Reiter **Anmeldungen**, **Je Person**: die fünf Zustände wie oben. Mit der Maus über „läuft vor Ende ab“: der Tag steht dabei.
2. Über den Trichter im Spaltenkopf nach „fehlt“ filtern: nur diese Person bleibt. Als Ansicht speichern, Seite neu laden: die
   Ansicht filtert noch.
3. Auf den Spaltenkopf tippen: sortiert, wer Aufmerksamkeit braucht, zuerst. **Spalten** → die Spalte aus- und wieder einblenden.
4. **Je Anmeldung**: die Spalte zeigt den schlechtesten Wert der Personen einer Anmeldung.
5. Das Konto ohne „Anmeldungen sehen“: Die Spalte sagt **„Stand nicht lesbar“** – nie „fehlt“; auf der Startseite kein Hinweis.
6. Startseite: Die Zeile „n Personen ohne gültigen Nachweis“ öffnet die Veranstaltung. Eine Veranstaltung, die erst in mehr als
   42 Tagen beginnt, zeigt keinen Hinweis; eine vergangene ebenfalls nicht.
7. Die Druckliste enthält die Spalte nicht.
8. Ein Mitarbeitender ohne E-Mail-Adresse in ChurchTools, der noch nicht in der Nachweis-Gruppe steht: rot **„keine E-Mail –
   nicht angefordert“** (statt grau „noch nicht angefordert“); er zählt im Hinweis auf der Startseite mit.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/nachweisAmpel.ts`, `shared/anmeldung/nachweisAmpelLage.ts`, `shared/anmeldung/tabelle.ts`, `shared/anmeldung/tabellenFilter.ts`, `shared/anmeldung/nachweisStandAblage.ts`, `anmeldungen/src/AnmeldungenReiter.tsx`, `anmeldungen/src/nachweisHinweis.ts`, `anmeldungen/src/veranstaltungen.ts`, `anmeldungen/src/Startseite.tsx`
- **Automatisiert:** ja – `nachweisAmpel.test.ts` (Regel, Grenzen, Erzeuger), `nachweisAmpelLage.test.ts` (Lage, 42/43 Tage), `nachweisSpalte.test.ts` (Katalog, Zellen, Sortierung, Filter, Ansichten), `nachweisHinweis.test.ts`, `veranstaltungen.test.ts`, `AnmeldungenReiter.nachweise.test.tsx`, `nachweisAblageFuerLeitung.test.ts`, `Startseite.test.tsx`; im Browser mit der Demo (`?demo=vertrauen`) durchgeklickt. Von Hand bleibt der Weg gegen echtes ChurchTools (Rechte, Stand aus der Ablage)
- **Historie:** N3d (27.11.2026, Entscheidungsliste E24, E25, E38–E43); „keine E-Mail – nicht angefordert“ (02.12.2026, E70)

</details>

### TF-ANM-09 · Formular: Liste mit Zeilen im Baukasten

**Das brauchst du:** Das aktuelle Paket in der Test-Instanz (oder die Demo `?demo` in der Entwicklung).
Eine Veranstaltung, deren Formular du bearbeiten darfst (Demo: „Worship-Workshop“, dort steht schon „Was bringst du privat
mit?“).

**Das muss passieren:** Unter „Eigene Fragen“ gibt es die Kachel **„Liste mit Zeilen“**. Im Feld lassen sich Spalten benennen,
als Text/Zahl/Auswahl einstellen, verschieben und löschen; eine Zahl-Spalte bekommt Einheit und „Summe zeigen“ (immer nur
eine). Die Vorschau darunter zeigt, wie Gäste die Liste sehen. Am Computer ist sie eine Tabelle, am Handy eine Karte je Eintrag.

1. Kachel antippen: Die Liste kommt mit „Was“ (Text) und „Anzahl“ (Zahl), höchstens 10 Zeilen.
2. „+ Spalte hinzufügen“ dreimal: „Neue Spalte“, „Neue Spalte 2“, … – nach fünf Spalten steht „höchstens 5 Spalten“.
3. Bei einer zweiten Zahl-Spalte „Summe zeigen“ anhaken: der Haken der ersten verschwindet.
4. Zwei Spalten gleich benennen: roter Hinweis am Feld, nichts wird gespeichert; umbenennen → „… gespeichert“.
5. **Vorschau**: In die Liste tippen, eine Zeile nur halb ausfüllen, **Verbindlich anmelden**: Die halbe Zeile ist rot markiert,
   darunter „Zeile 1: … fehlt“; eine leere Zeile hält nichts auf. Die Summe zählt nur vollständige Zeilen.
6. Fenster schmal (375 px): je Eintrag eine Karte mit beschrifteten Feldern, Zahlen zu zweit nebeneinander.
7. Gebaute Erweiterung (Test-ZIP): Kachel und Fragetyp „Liste mit Zeilen“ sind da (seit F6b).
8. Höchstens **50** Zeilen und fünf **Text**-Spalten: Unter „Höchstens … Zeilen“ steht „Achtung: So viele Zeilen und Spalten
   passen mit längeren Einträgen nicht …“; mit 20 Zeilen oder einer Zahl-Spalte statt Text verschwindet der Hinweis.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/anmeldung/zeilenListe.ts`, `shared/anmeldung/formular.ts`, `anmeldungen/src/ListeBearbeiten.tsx`, `anmeldungen/src/BaukastenLeiste.tsx`, `anmeldungen/src/FeldBearbeiten.tsx`, `anmeldungen/src/formularFelder.ts`, `ui/anmeldeformular/ListeEingabe.tsx`
- **Automatisiert:** ja – `zeilenListe.test.ts` (Regel), `formular.test.ts` (Prüfung, Ablage, Schema), `einrichten.test.ts` (Spalten in ChurchTools), `Baukasten.test.tsx` (Kachel, Fragetyp, Bearbeiten, gebaute Erweiterung, Hinweis zur Länge), `ListeEingabe.test.tsx`; im Browser mit der Demo durchgeklickt (Computer, 375 px, hell/dunkel). Abschicken: TF-ANM-10
- **Historie:** F6a (27.11.2026, Messung M9, Entscheidungsliste E44–E51); F6b (27.11.2026): Schalter weg, Hinweis zur Länge (E52)

</details>

### TF-ANM-10 · Formular: Liste mit Zeilen abschicken, lange Texte

**Das brauchst du:** Eine freigegebene Veranstaltung in der Test-Instanz mit einer „Liste mit Zeilen“ (z. B. „Was bringst du
mit?“: Was · Anzahl · Wert in € mit „Summe zeigen“), dazu den Link zum öffentlichen Formular. Eine eigene Mail-Adresse mit `+`.

**Das muss passieren:** Abgeschickt wird nur, was vollständig ist: Eine halbe Zeile hält auf, eine leere fällt weg. In
ChurchTools stehen danach drei Spalten – lesbar, „(Daten)“ und die Summe mit Punkt. Zu lange Texte halten das Absenden auf,
statt still gekürzt zu werden.

1. Zwei Zeilen ausfüllen („Zelt für 4 Personen · 1 · 150“, „Kocher · 2 · 1.234,5“), eine dritte nur bei „Was“: **Verbindlich
   anmelden** hält auf, darunter „Zeile 3: Anzahl, Wert fehlen“.
2. In **Bemerkungen** mehr als 4.000 Zeichen einfügen: rot gerahmt, „4.001 von 4.000 Zeichen“ und „Das ist zu lang –
   höchstens 4.000 Zeichen“; nichts wird geschickt.
3. Bemerkung kürzen, die dritte Zeile leeren, anmelden: „Danke für die Anmeldung!“.
4. In ChurchTools beim Mitglied: „Was bringst du mit?“ = Kopfzeile + zwei Zeilen, „Was bringst du mit? (Daten)“ = die Zeilen
   in fester Form, „… – Summe Wert“ = `1384.5`.
5. In der Erweiterung, Reiter **Anmeldungen**: Die Spalte zeigt „2 Einträge · Zelt für 4 Personen, Kocher“, das Fenster der
   Anmeldung eine kleine Tabelle mit Summe (seit F6c, Einzelheiten TF-ANM-11).
6. **Von Hand**: Die Liste steht im Fenster wie im Formular; eine halbe Zeile hält auf („Zeile 1: Anzahl fehlt“); vollständig
   angemeldet stehen dieselben drei Spalten in ChurchTools.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/senden.ts`, `shared/anmeldung/formular.ts`, `shared/anmeldung/zeilenListe.ts`, `shared/anmeldung/teamMail.ts`, `ui/anmeldeformular/FeldEingabe.tsx`, `ui/anmeldeformular/ListeEingabe.tsx`
- **Automatisiert:** ja – `senden.test.ts` (Spalten, Summe mit Punkt, leer, zu lang, „(Daten)“ fehlt), `vonHand.test.ts` (Von Hand, Person dazu, Tabelle liest den Text), `formular.test.ts` (Länge der Texte), `teamMail.test.ts`, `AnmeldeFormular.test.tsx` (Absenden hält auf, Zähler); echter Lauf 27.11.2026 in der Test-Instanz (Schritte 1–4). „Deine Anmeldung“ öffnet die Liste nicht – ohne Login gibt ChurchTools keine Antworten heraus (E54)
- **Historie:** F6b (27.11.2026, Messung M9, Entscheidungsliste E52–E56)

</details>

### TF-ANM-11 · Anmeldungen: Liste mit Zeilen in Tabelle, Fenster, Druckliste und Filter

**Das brauchst du:** Das aktuelle Paket in der Test-Instanz mit einer Veranstaltung, in der schon jemand eine „Liste mit Zeilen“
mit „Summe zeigen“ abgeschickt hat (TF-ANM-10) – oder die Demo `?demo`, „Lobpreisfreizeit“ (`#/v/46`), Frage „Was bringst du
mit?“ (Kurzname „Technik“).

**Das muss passieren:** Die Liste steht überall lesbar, gelesen aus der Spalte „(Daten)“; fehlt die oder ist sie kaputt, steht
der Text aus ChurchTools da – nie eine leere Zelle oder eine weiße Seite.

1. Reiter **Anmeldungen**: Spalte „Technik“ (Kurzname) zeigt „2 Einträge · Mischpult Yamaha, Mikrofon SM58“, beim Darüberfahren
   die ganze Liste; daneben „Technik – Summe Wert gesamt“ mit „1.646 €“, unten alles zusammen; unter der Liste „n ausgefüllt“.
2. Auf die Überschrift der Summen-Spalte tippen: sortiert nach Betrag, Anmeldungen ohne Liste hinten.
3. Trichter der Summen-Spalte: „ab 500“ → nur Anmeldungen mit mindestens 500 €; Druckliste und Rundmail heißen „nur diese n“.
4. Trichter der Liste: „enthält Mischpult“ → nur diese Anmeldung; „enthält Anzahl“ → keine (Spaltennamen zählen nicht);
   „leer“ → alle ohne Liste.
5. Anmeldung öffnen: unter der Frage eine kleine Tabelle (Spaltennamen, je Eintrag eine Zeile, Zahlen rechts mit Einheit,
   darunter „Summe“). Am Handy (375 px) scrollt eine breite Tabelle in sich, Wörter werden nicht zerteilt; hell und dunkel.
6. **Druckliste** → Teilnehmer, Spalte „Was bringst du mit?“: in der Zelle Kopfzeile und eine Zeile je Eintrag.
7. In ChurchTools bei einer Anmeldung „(Daten)“ leeren oder verändern: Spalte, Fenster und Druckliste zeigen den lesbaren
   Text, die Summe kommt aus dem Zahl-Feld (Demo: Petra Albers, Jonas Brenner).
8. Eine Spalte der Liste im Baukasten **dazunehmen**: Alte Anmeldungen zeigen weiter ihre Einträge, die neue Spalte bleibt leer
   (Demo: Ruth Dietrich).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/anmeldung/zeilenListe.ts`, `shared/anmeldung/liste.ts`, `shared/anmeldung/tabelle.ts`, `shared/anmeldung/tabellenFilter.ts`, `shared/anmeldung/antwortenAusListe.ts`, `anmeldungen/src/AnmeldungAnsehen.tsx`
- **Automatisiert:** ja – `listeAnzeige.test.ts` (Anmeldungen über `anmeldungAufbauen` erzeugt: Tabelle, Summen-Spalte, Rückfall, geänderte Spalten, je Person, Fenster, Druckliste, Filter, Regeln, Mail-Bausteine), `AnmeldungAnsehen.liste.test.tsx` (kleine Tabelle); im Browser mit der Demo (Computer, 375 px, hell/dunkel). Mails: der Platzhalter setzt den lesbaren Text ein – ob ChurchTools die Zeilenumbrüche in der Bestätigung hält, ist nicht gemessen (E61)
- **Historie:** F6c (28.11.2026, Entscheidungsliste E57–E61)

</details>

### TF-ANM-12 · Nachweise: Person eintragen

**Das brauchst du:** Das aktuelle Paket in der Test-Instanz, eine fertig eingerichtete Nachweis-Art, ein Konto, das
Vertrauensperson dieser Art ist (kein Admin), und zwei Testpersonen mit eigenen Adressen, die noch nicht in der
Nachweis-Gruppe sind. Echte Mails gehen raus – nur eigene Adressen nehmen.

**Das muss passieren:** Nur Vertrauenspersonen der Art und Admins sehen „Person eintragen“. Beide Wege sagen vor dem
Speichern, dass ChurchTools sofort mailt; danach steht die Person mit ihrem Stand auf der Seite. Niemand wird doppelt
eingetragen, niemand wird ausgetragen.

1. Seite **Nachweise**: Im Kopf der Art steht still „Person eintragen“. Als Leitung einer Veranstaltung ohne diese Rolle ist die
   Art gar nicht zu sehen.
2. „Person eintragen“ → Name suchen → Person wählen → **Aufforderung schicken**: Der blaue Kasten sagt „ChurchTools schickt …
   sofort die Mail mit der Aufforderung und eine Einladung …“. Absenden: Meldung auf der Seite, die Person steht mit
   „angefordert“ in der Liste; im Postfach „Bitte Nachweis vorlegen“ und die Einladung. Kein „Rückgängig“.
3. Zweite Person → **Einsicht gleich festhalten**: Ausgestellt am und Ergebnis eintragen; der Kasten „Was passiert“ nennt zuerst
   die Mail, dann „Die Aufgabe „Einsicht nehmen“ wird erledigt. Die nächste „Erneut einsehen“ bekommt den …“. Festhalten:
   Meldung „Einsicht bei … festgehalten – gültig bis … Die Aufforderung ging trotzdem raus.“; in der Liste die drei Angaben (sie stehen im Datenspeicher der Erweiterung, nicht
   in Gruppenfeldern – die Gruppe hat keine neuen Feldwerte), „Einsicht nehmen“ erledigt, „Erneut einsehen“ auf Gültig bis; im Postfach Aufforderung und Einladung.
4. Eine der beiden noch einmal suchen: Der Treffer trägt „schon in der Gruppe“, ein Klick zeigt den Stand – nichts wird eingetragen.
5. „Nicht dabei – neue Person anlegen“: ohne E-Mail hält „Weiter“ an („Bitte die E-Mail-Adresse eintragen.“).
6. Person ohne E-Mail-Adresse in ChurchTools wählen: **beide Wege sind weg**, nur der rote Hinweis „… hat in ChurchTools keine
   E-Mail-Adresse. Ohne E-Mail kann ChurchTools keine Aufforderung schicken. E-Mail erst in ChurchTools ergänzen.“ Zurück
   und eine andere Person wählen geht.
7. Neue Arten: der Vorgabetext der Aufforderung enthält „Hast du deinen Nachweis schon einer Vertrauensperson gezeigt, musst
   du nichts tun.“ Bestehende Arten behalten ihren Text.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `anmeldungen/src/nachweisPersonEintragen.ts`, `anmeldungen/src/PersonEintragenFenster.tsx`, `anmeldungen/src/PersonWahl.tsx`, `anmeldungen/src/usePersonWahl.ts`, `anmeldungen/src/VonHandFenster.tsx`, `anmeldungen/src/EinsichtFenster.tsx`, `anmeldungen/src/NachweisSeite.tsx`, `anmeldungen/src/vonHand.ts`, `shared/anmeldung/nachweisAntrag.ts`
- **Automatisiert:** ja – `nachweisPersonEintragen.test.ts` (Eintragen über `eintragPort`, neue Person, Fehlerzweige schon drin/403/404/429/5xx mit Nachsehen/Unklar, Nachlesen, Einsicht mit Aufgabe, nie austragen), `PersonEintragenFenster.test.tsx` (Knopf, Mail-Satz vorher, beide Wege, schon drin, Einsicht fehlt), `nachweisAntrag.test.ts` (Vorgabetext); echter Lauf in der Test-Instanz (beide Wege)
- **Historie:** N4 (02.12.2026, Messung M13, Entscheidungsliste E63–E68); ohne E-Mail gesperrt (02.12.2026, M14/M15, E69)

</details>

### TF-ANM-13 · Nachweise: Angaben löschen nach § 72a

**Das brauchst du:** Das aktuelle Paket in der Test-Instanz, eine fertig eingerichtete Nachweis-Art, ein Konto, das
Vertrauensperson dieser Art ist (kein Admin), und zwei Testpersonen, die seit mindestens 12 Monaten in der Nachweis-Gruppe
stehen (Beginn der Mitgliedschaft in ChurchTools vordatieren) und in keiner laufenden Veranstaltung mit dieser Art angemeldet
sind. Austragen löscht wirklich – nur Testpersonen nehmen.

**Das muss passieren:** Wer 12 Monate in keiner Veranstaltung mit diesem Nachweis war, erscheint als blauer Vorschlag – nie
wird von selbst gelöscht. Austragen nimmt die Person aus der Gruppe und löscht ihre Angaben; „Behalten“ fragt in 12 Monaten
wieder. Leitungen ohne Vertrauensrolle sehen nichts davon.

1. Startseite: unter „Braucht deine Aufmerksamkeit“ die Zeile „<Art>: 2 Personen seit 12 Monaten ohne Einsatz – Angaben
   löschen?“. Ein Klick öffnet die Seite **Nachweise** mit „Braucht Aufmerksamkeit“; beide stehen dort, der Merker zählt sie.
2. In der Karte der Art: blaues Etikett „seit 12 Monaten ohne Einsatz“ an beiden, darüber die blaue Zeile „2 Personen waren
   seit 12 Monaten …“ mit „Ansehen“.
3. „Ansehen“: Fenster „Angaben löschen?“, Untertitel „<Art> · 2 Personen ohne Einsatz seit 12 Monaten“, beide vorausgewählt,
   je Person der Grund („eingetragen am …, seitdem keine Veranstaltung“ bzw. „zuletzt dabei: …, bis …“).
4. Bei der ersten **Behalten**: Meldung „<Name> bleibt. Die Erweiterung fragt in 12 Monaten wieder.“, die Zeile ist weg; nach
   dem Neuladen hat die Person kein Etikett mehr, ihre Einsicht-Angaben sind unverändert.
5. Bei der zweiten **1 austragen** → Rückfrage „1 Person austragen?“ mit dem Satz „… In ChurchTools bleibt nur sichtbar, dass
   sie in der Gruppe „Nachweis: …“ war.“ → **Austragen**: Fenster zu, Meldung „1 Person ausgetragen.“ ohne Rückgängig. In
   ChurchTools ist sie nicht mehr Mitglied, ihre offenen Aufgaben sind weg, keine Mail ging raus; im Datenspeicher der
   Erweiterung steht kein Wert mehr für sie.
6. Fenster „Einsicht festhalten“ einer beliebigen Person: unten links „Austragen …“ → Rückfrage „<Name> austragen?“ →
   „Zurück“ ändert nichts.
7. Als Leitung einer Veranstaltung ohne Vertrauensrolle: keine Startseiten-Zeile, keine Etiketten.
8. Ohne das Recht 10118 an der Leiter-Rolle (in ChurchTools vorher entziehen, dann nicht als Admin öffnen): Austragen meldet
   „Dir fehlt in ChurchTools das Recht „Gruppenmitglieder entfernen“ …“, nichts wird gelöscht. Einmal als Admin öffnen – danach
   ist das Recht wieder da.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/nachweisLoeschen.ts`, `shared/anmeldung/nachweisAngaben.ts`, `shared/anmeldung/nachweisEintragen.ts`, `shared/anmeldung/nachweise.ts`, `anmeldungen/src/nachweisAustragen.ts`, `anmeldungen/src/AngabenLoeschenFenster.tsx`, `anmeldungen/src/EinsichtFenster.tsx`, `anmeldungen/src/NachweisSeite.tsx`, `anmeldungen/src/Startseite.tsx`, `anmeldungen/src/nachweisPersonen.ts`, `anmeldungen/src/nachweisArten.ts`, `anmeldungen/src/nachweisStandAblage.ts`
- **Automatisiert:** ja – `nachweisLoeschen.test.ts` (Stichtag, 12 Monate, nur nach vorn, Texte), `nachweisAngaben.test.ts` (Format alt/neu, Zusammenführen, Löschen), `nachweisEintragen.test.ts` („zuletzt dabei“ im Lauf, Fehler stören nichts), `nachweisAustragen.test.ts` (Reihenfolge, jeder Fehlerzweig, Bremse, Waisen, Behalten), `nachweisEinsicht.test.ts` (Felder bleiben), `AngabenLoeschenFenster.test.tsx`, `EinsichtFenster.test.tsx`, `Startseite.test.tsx`, `NachweisSeite.test.tsx`; der echte Lauf (Austragen in der Test-Instanz) nur von Hand
- **Historie:** N5b (09.12.2026, Entscheidungen E71/E74, Messung M16, Entwurf `n5b-loeschen-v1`)

</details>

### TF-ANM-14 · Baustein „Anrede / Geschlecht“ landet im Personenprofil

**Das brauchst du:** Das aktuelle Paket (Erweiterung **und** Formular-Paket) in der Test-Instanz, eine Wegwerf-Veranstaltung
mit Recht zum Einrichten, den Link zum öffentlichen Formular und eine eigene Mail-Adresse mit `+` für eine neue Testperson.

**Das muss passieren:** Die Anrede ist ein Personenfeld: Gewählt wird „Frau“ oder „Herr“, gespeichert wird sie im Profil der
Person (Geschlecht weiblich/männlich), nicht als Spalte der Gruppe. Ohne Wahl bleibt das Profil unberührt.

1. Baukasten der Veranstaltung: unter **Empfohlen** die Kachel **Anrede / Geschlecht** antippen – sie landet bei „Wer nimmt teil?“, die
   Vorschau zeigt „Frau · Herr“ und „Wird im Profil in ChurchTools gespeichert.“. In ChurchTools steht unter
   **Gruppe → Anmeldeformular** das Personenfeld „Geschlecht“, nicht Pflicht; eine neue Gruppenfeld-Spalte gibt es nicht.
2. Im öffentlichen Formular eine neue Testperson anmelden und **Frau** wählen. In ChurchTools hat die neue Person im Profil
   Geschlecht **weiblich**.
3. In der Erweiterung, Reiter **Anmeldungen**: Die Anmeldung öffnen – bei der Person steht „Anrede: Frau“. Ist die Spalte
   „Anrede“ eingeblendet, steht dort „Frau“.
4. **Von Hand** eine Person wählen, die im Profil schon ein Geschlecht hat: Die Anrede ist vorbelegt und gesperrt. Eine
   Person ohne Geschlecht: **Herr** wählen, anmelden – im Profil steht danach männlich.
5. Im Baukasten die Anrede entfernen: Das Personenfeld „Geschlecht“ ist aus dem Anmeldeformular in ChurchTools heraus; das
   Profil der Testperson bleibt unverändert.
6. Aufräumen: Veranstaltung und Testperson löschen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/anmeldung/anrede.ts`, `shared/anmeldung/senden.ts`, `shared/anmeldung/druckliste.ts`, `shared/anmeldung/vonHand.ts`, `anmeldungen/src/formularFelder.ts`, `anmeldungen/src/vonHand.ts`, `anmeldungen/src/VonHandFenster.tsx`, `anmeldungen/src/AnmeldungAnsehen.tsx`, `ui/anmeldeformular/FeldEingabe.tsx`
- **Automatisiert:** teilweise – `anrede.test.ts` (Werte, Pflicht, Absenden, Vorbelegen, Anzeige, Mail), `einrichten.test.ts` (Personenfeld ins Formular, Nummern, Freigeben, Fehler), `vonHand.test.ts` (Schreiben ins Profil, Fehler), `AnmeldungenReiter.test.tsx` (Fenster, Von Hand gesperrt/nachtragen), `AnmeldeFormular.test.tsx` (Eingabe); ob ChurchTools die Anrede bei einer bekannten Person mit der Bestätigung überschreibt, ist nicht gemessen
- **Historie:** E77 (09.12.2026, Messung M18)

</details>

### TF-ANM-38 · Antworten „weiblich / männlich“ statt „Frau / Herr“

**Das brauchst du:** Das aktuelle Paket (Erweiterung **und** Formular-Paket) in der Test-Instanz, eine Wegwerf-Veranstaltung
mit dem Baustein **Anrede / Geschlecht** (siehe TF-ANM-14) und eine Testperson.

**Das muss passieren:** Die Worte lassen sich je Veranstaltung umstellen und gelten dann überall; in ChurchTools steht
weiter dasselbe Geschlecht.

1. Im Baukasten die Frage antippen: Unter **Antworten** steht „Frau / Herr“ gewählt. **weiblich / männlich** wählen –
   die Frage heißt jetzt „Geschlecht“, die Vorschau zeigt „weiblich · männlich“.
2. Nach dem Speichern die Seite neu laden: Die Wahl ist geblieben.
3. Im öffentlichen Formular die Testperson anmelden und **männlich** wählen – im ChurchTools-Profil steht männlich.
4. Reiter **Anmeldungen**: Im Fenster der Anmeldung steht „Geschlecht: männlich“, ebenso in Tabelle und Druckliste.
5. **Von Hand** eine Person mit Geschlecht im Profil wählen: „weiblich“ bzw. „männlich“ ist vorbelegt und gesperrt.
6. Zurück auf **Frau / Herr**: Die Frage heißt wieder „Anrede“, dieselbe Anmeldung zeigt „Herr“.
7. Die Frage selbst umschreiben (z. B. „Junge oder Mädchen?“) und umstellen: Dein Text bleibt stehen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/anmeldung/anrede.ts`, `shared/anmeldung/formular.ts`, `anmeldungen/src/FeldBearbeiten.tsx`, `ui/anmeldeformular/FeldEingabe.tsx`
- **Automatisiert:** teilweise – `anrede.test.ts` (Worte, Frage, Speichern, Absenden, Von Hand, Tabelle, Team-Mail), `Baukasten.test.tsx` (Umstellen), `AnmeldeFormular.test.tsx` (Eingabe), `AnmeldungenReiter.test.tsx` (Fenster)
- **Historie:** Rückmeldung einer Gemeinde zum Sommerlager (30.12.2026)

</details>

### TF-ANM-15 · Anmeldung ohne Anmeldeformular fällt auf

**Das brauchst du:** Das aktuelle Paket in der Test-Instanz, eine freigegebene Wegwerf-Veranstaltung, deren Termin noch
ansteht, und eine eigene Mail-Adresse mit `+` für eine neue Testperson. Ein privates Browserfenster (ohne Anmeldung).

**Das muss passieren:** Eine Anmeldung, die an der Erweiterung vorbei kommt, erscheint auf Start und in der Nachprüfung –
geändert wird nichts.

1. Im privaten Fenster `https://<instanz>/publicgroup/<Gruppennummer>` öffnen, **Weiter ohne Login**, Vorname, Nachname,
   Mail-Adresse und Datenschutz ausfüllen, **Anmeldung abschließen**.
2. Erweiterung **Anmeldungen**, Start: Unter „Braucht deine Aufmerksamkeit“ steht die Art **Ohne Anmeldeformular**.
   Aufgeklappt zeigt die Zeile der Veranstaltung „1 Anmeldung ohne Anmeldeformular“; ein Klick öffnet die Veranstaltung.
3. In der Veranstaltung steht die Karte **Nachprüfung** oben mit „1 Hinweis“ und dem Abschnitt **Ohne Anmeldeformular**:
   Name, „Angemeldet am …“ und **Anmeldung öffnen**.
4. Gegenprobe: eine Anmeldung über den Anmeldelink der Erweiterung erscheint dort **nicht**.
5. Aufräumen: Testperson aus der Veranstaltung austragen und löschen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/anmeldung/liste.ts`, `shared/anmeldung/nachpruefung.ts`, `shared/anmeldung/uebersicht.ts`, `anmeldungen/src/aufmerksamkeitArten.ts`, `anmeldungen/src/Startseite.tsx`, `anmeldungen/src/NachpruefungKarte.tsx`
- **Automatisiert:** ja – `liste.test.ts` (Regel, Stichtag, Veranstaltung ohne Nr.-Feld, ohne Verlauf), `nachpruefung.test.ts` (Befund + Hinweis), `uebersicht.test.ts` (Belegung, Aufmerksamkeit), `aufmerksamkeitArten.test.ts`, `Startseite.test.tsx`, `VeranstaltungSeite.test.tsx`; die Anmeldung über die CT-Seite ist in `liste.testdaten.ts` (`ctSeite`) so nachgebaut, wie sie gemessen wurde
- **Historie:** E120 (11.12.2026, Messung `messung-publicgroup-2026-12-11.md`)

</details>

### TF-ANM-16 · Später Dazugekommene: kein stilles Setzen, sondern Prüfliste und „Beheben …“

**Das brauchst du:** Das aktuelle Paket in der Test-Instanz, eingerichtet und mit Formular-Adresse; ein Admin-Konto und ein
Konto **ohne** Admin-Rechte, das „Anmeldungen“ sehen darf, aber kein Recht an der Ablage „Einstellungen der Anmeldungen“ hat.

**Das muss passieren:** Öffnen und Speichern ändern **keine** Rechte mehr. Die Person selbst liest einen klaren Satz, der Admin
sieht das fehlende Recht in der Prüfliste und setzt es nach der Vorschau.

1. Als Nicht-Admin die Erweiterung öffnen: „Noch nicht bereit“ mit dem Satz, was es sein kann und wer es löst.
2. Als Admin die Erweiterung öffnen, kurz warten und in ChurchTools (Rechteverwaltung) nachsehen: Die Rechte
   des Kontos sind **unverändert**.
3. Als Admin **Einstellungen → Einrichtung**: Unter „Wer arbeitet mit den Anmeldungen?“ steht das Konto (oder seine Rolle) mit
   „Es fehlt: …“ und den einzelnen Rechten.
4. **Beheben …** → Vorschau → speichern. Als Nicht-Admin neu laden: Die Startseite ist da.
5. Ein Recht, das die Rolle schon hatte (z. B. Daten ändern), ist noch da.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/einrichtungSoll.ts`, `anmeldungen/src/einrichtungDaten.ts`, `anmeldungen/src/Pruefung.tsx`, `anmeldungen/src/ErstEinrichten.tsx`, `anmeldungen/src/gemeinde.ts`, `anmeldungen/src/App.tsx`
- **Automatisiert:** ja – `einrichtungSoll.test.ts` (Umfang je Träger, nur ergänzen, genau das fehlende Recht), `einrichtungDaten.test.ts` (Laden und Prüfen schreiben nichts, Bestand ohne Auswahl), `gemeinde.test.ts` (Speichern legt nichts an), `App.test.tsx` (Sätze je Recht). Von Hand bleibt der Blick auf die echten Rechte in ChurchTools
- **Historie:** 11.12.2026 (stilles Nachziehen, gemessen in der Test-Instanz); 26.12.2026 umgeschrieben mit ER-6a (Entscheidung Alwin: kein stilles Setzen mehr); 27.12.2026 in der Test-Instanz bestanden (Wegwerf-Erweiterung)

</details>

### TF-ANM-17 · Eigene Vorlage merkt sich Plätze und Warteliste

**Das brauchst du:** Das aktuelle Paket in der Test-Instanz und eine Wegwerf-Veranstaltung (Entwurf genügt), die du
in der Leitung bearbeiten darfst.

**Das muss passieren:** Eine Veranstaltung, die aus „Eure Vorlagen“ entsteht, beginnt mit denselben Plätzen und derselben
Warteliste wie die Veranstaltung, aus der die Vorlage gespeichert wurde – aber ohne deren Anmeldezeitraum.

1. In der Wegwerf-Veranstaltung unter **Anmeldung** die Plätze auf **12** setzen, die Warteliste **einschalten** und einen
   Anmeldezeitraum eintragen. Dann im ⋯-Menü **Als Vorlage speichern**.
2. **Neue Veranstaltung**, Name eintragen, unter „Eure Vorlagen“ die gerade gespeicherte Vorlage wählen, **Anlegen**.
3. In der neuen Veranstaltung stehen **12 Plätze** mit **Warteliste**; der Anmeldezeitraum ist **leer** (nicht der der alten).
4. Gegenprobe: Plätze der Wegwerf-Veranstaltung auf **unbegrenzt** stellen, Warteliste aus, erneut **Als Vorlage speichern**
   (gleicher Name ersetzt) – eine neue Veranstaltung daraus ist wieder unbegrenzt, ohne Warteliste.
5. Gegenprobe: „Leer beginnen“ und ein Vorschlag aus „Vorschläge zum Start“ legen weiter unbegrenzt an.
6. Aufräumen: die Test-Veranstaltungen und die Vorlage entfernen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/anmeldung/vorlagenAblage.ts`, `anmeldungen/src/vorlagenAblage.ts`, `anmeldungen/src/einrichten.ts`, `anmeldungen/src/NeueVeranstaltung.tsx`, `anmeldungen/src/VeranstaltungSeite.tsx`
- **Automatisiert:** ja – `vorlagenAblage.test.ts` (shared: Wert hin und zurück, alte Werte ohne Feld, ungültige Angaben), `vorlagenAblage.test.ts` (Erweiterung: Plätze der Quelle werden mitgegeben), `einrichten.test.ts` (setzt Plätze/Warteliste, Zeitraum unberührt, Fehlerfall), `NeueVeranstaltung.test.tsx` (nur aus eigener Vorlage, Fehler nach dem Anlegen), `VeranstaltungSeite.test.tsx`
- **Historie:** A5c (Alwin, 14.12.2026); „Wie eine frühere“ unverändert (ChurchTools-Kopie)

</details>

### TF-ANM-18 · Karte „Für wen?“ in „Vorbereiten“

**Das brauchst du:** Das aktuelle Paket in der Test-Instanz; ein Konto, das die Veranstaltung bearbeiten darf (Leitung **mit**
Recht, die Gruppe zu bearbeiten) und eines, das es nicht darf; in ChurchTools unter Stammdaten der Gruppen ein paar Zielgruppen
(Männer, Frauen, Kinder …) und Altersgruppen (z. B. 0-12, 13-17). **Nur Test-Instanz.**

**Das muss passieren:** In „Vorbereiten“, Schritt 1 „Was & wann“, steht die Karte „Für wen?“ – „Für alle“, solange nichts gewählt
ist. „Bearbeiten“ öffnet ein Fenster mit Zielgruppe (Liste mit „Keine – für alle“) und Altersgruppen (Haken). Nach „Speichern“
zeigt die Karte die Namen, und in ChurchTools steht an der Gruppe dieselbe Zielgruppe und Altersgruppe (auch in der CT-App).
„Rückgängig“ stellt den alten Stand zurück.

1. Veranstaltung öffnen, Vorbereiten, Schritt 1: Karte „Für wen?“ = „Für alle“.
2. **Bearbeiten**: Zielgruppe **Frauen**, Altersgruppe **13-17** wählen, **Speichern**. Karte zeigt „Frauen“ und „13-17“.
3. In ChurchTools die Gruppe ansehen: Zielgruppe und Altersgruppe sind gesetzt (nicht nur die Karte).
4. **Rückgängig**: Karte wieder „Für alle“, in ChurchTools leer.
5. Fehlende Altersgruppe: Im Fenster steht der Hinweis „Fehlt eine Altersgruppe (z. B. 0–12)? Ein Admin legt sie in ChurchTools unter
   Stammdaten der Gruppen an.“ – Admin legt „0-12“ an, Seite neu laden, die Gruppe ist wählbar.
6. Mit dem Konto **ohne** Gruppenrecht speichern: eine verständliche Meldung im Fenster (nicht „nicht übernommen“), nichts geändert.
7. Kann die Person die Stammdaten nicht lesen: Die Karte zeigt „nicht lesbar“ und hat keinen „Bearbeiten“-Knopf.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `anmeldungen/src/FuerWenFenster.tsx`, `anmeldungen/src/VorbereitenKarten.tsx`, `anmeldungen/src/einrichten.ts`, `shared/anmeldung/fuerWen.ts`
- **Automatisiert:** teilweise – `einrichten.test.ts` (`speichereFuerWen` flach, nachlesen, 403, Rückgängig; `ladeFuerWenStammdaten`), `FuerWenFenster.test.tsx`, `Vorbereiten.test.tsx` (Karte); die Stammdaten (`/group/targetgroups`, `/group/agegroups`) sind gemessen, ob die Karte sie in der Test-Instanz richtig zeigt, nur dort zu sehen
- **Historie:** neu mit L3 (14.12.2026)

</details>

### TF-ANM-19 · Früher Angemeldete zu ChurchTools einladen (Bestand einladen)

**Das brauchst du:** Das aktuelle Paket in der Test-Instanz; ein Admin-Konto, ein Konto der **Leitung einer Veranstaltung ohne Admin-Rechte**
(in der Gruppe Leiter-Rolle der Gruppenart „Anmeldung“), eine Veranstaltung mit ein paar Anmeldungen (darunter eine Familie mit Kind) und eine
**Testperson mit einer E-Mail-Adresse, die du lesen kannst** – nie eine echte Person einladen. Die Einladung zu ChurchTools muss
eingerichtet sein. **Nur Test-Instanz.**

**Das muss passieren:** „Einrichten“ gibt der Leitung das Recht, Personen einzuladen. Die Leitung sieht an jeder Person das Etikett
„Zugang zu ChurchTools“ und im ⋯ der Person „Zu ChurchTools einladen“; nach der Rückfrage kommt die Mail, das Etikett heißt danach
„eingeladen“, und `invitationStatus` steht in ChurchTools auf `pending`. Wer schon einen Zugang hat, bekommt keinen Eintrag; ein Kind wird
nie selbst eingeladen.

1. Als **Admin** in den Einstellungen der Gemeinde, „Einladung zu ChurchTools“: Steht dort „Fehlt noch: das Recht der Leitung, Personen zu
   ChurchTools einzuladen“, auf **Einrichten …** klicken, bis zur Vorschau gehen und einrichten – danach steht dort „eingerichtet“. In ChurchTools hat die Leiter-Rolle der
   Gruppenart „Anmeldung“ nun „Gruppenmitglieder zu ChurchTools einladen“.
2. Als **Leitung ohne Admin**: in der Veranstaltung Bereich „Anmeldungen“, eine Anmeldung öffnen. An jeder Person steht ein Etikett (hat
   Zugang / eingeladen / möchte Zugang / kein Zugang); in der Tabelle gibt es die Spalte „Zugang zu ChurchTools“ (über „Spalten wählen“;
   Filter und Sortieren gehen).
3. Die Testperson: im ⋯ **Zu ChurchTools einladen** – die Rückfrage nennt Name und Adresse und sagt, dass sich die Mail nicht zurückholen lässt –
   **Einladung schicken**. Oben im Fenster steht „Einladung an … geschickt“, das Etikett heißt **eingeladen**, die Mail kommt an. In ChurchTools
   (Person, „Einladung“) steht `pending`.
4. Dieselbe Person noch einmal: im ⋯ steht **Noch einmal zu ChurchTools einladen**, die Rückfrage sagt, dass schon eine Einladung unterwegs ist.
5. Nimmt die Testperson die Einladung an (Mail), steht an ihr **hat Zugang** und im ⋯ **kein** Eintrag mehr.
6. **Kind:** Bei einer Anmeldung mit Kind (unter 16, oder weitere Person ohne Geburtstag) steht im ⋯ des Kindes „‹Name der ersten Person› (Kontakt)
   einladen“ – eingeladen wird die erste Person, nie das Kind. Ist der Kontakt abgesagt (oder bei „Kinder anmelden“), gibt es im ⋯ nur den Hinweis,
   keinen Knopf „Einladung schicken“.
   6a. **Alter unbekannt (L6):** Bei einer Person, von der weder Alter noch Geburtstag bekannt sind (z. B. „Einzelpersonen“ ohne Geburtsdatum-Frage,
   oder der Kontakt bei „Weitere Personen“ ohne Geburtstag), zeigt die Rückfrage zusätzlich „Das Alter von ‹Vorname› ist nicht bekannt. Lade nur
   ein, wer mindestens 16 Jahre alt ist.“ – der Knopf „Einladung schicken“ bleibt, die Leitung entscheidet. Bei bekanntem Alter fehlt der Hinweis.
7. **Ohne Recht:** Das Recht „Gruppenmitglieder zu ChurchTools einladen“ der Leiter-Rolle in ChurchTools entfernen, die Seite neu laden: Das ⋯
   mit „Zu ChurchTools einladen“ ist weg, die Etiketten bleiben. Danach in den Einstellungen der Gemeinde **Einrichten …** bis nach der Vorschau – das Recht ist wieder da.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `anmeldungen/src/einladung.ts`, `anmeldungen/src/zugangEinladen.ts`, `anmeldungen/src/AnmeldungAnsehen.tsx`, `anmeldungen/src/AnmeldungAktion.tsx`, `anmeldungen/src/mitglieder.ts`, `anmeldungen/src/einrichten.ts`, `shared/anmeldung/zugang.ts`, `shared/anmeldung/zugangStatus.ts`, `shared/anmeldung/einladung.ts`, `shared/anmeldung/tabelle.ts`, `shared/anmeldung/tabellenFilter.ts`
- **Automatisiert:** teilweise – `zugang.test.ts` (Zustand, Kind-Regel E118, Kontakt, Spalte/Filter), `zugangEinladen.test.ts` (Ablauf, 403, unklar, nicht übernommen), `einladung.test.ts` (Recht ergänzen, fehlt, 403/503 beim Lesen), `AnmeldungAnsehen.einladen.test.tsx` (auch der Hinweis bei unbekanntem Alter), `rechte.test.ts`; die echte Mail und `invitationStatus` nur in der Test-Instanz zu sehen
- **Historie:** neu mit L5 (14.12.2026); Recht `+invite person` (authId 10103) gemessen Test + Live am 14.12.2026; Hinweis bei unbekanntem Alter neu mit L6 (F3)

</details>

### TF-ANM-20 · Einladung zu ChurchTools einrichten und Haken im öffentlichen Formular

**Das brauchst du:** Das aktuelle Paket in der Test-Instanz; ein **Admin-Konto** (Gruppen-Admin, für die Einstellungen der Gemeinde);
eine freigegebene Veranstaltung mit Anmeldeformular; zwei **neue Testpersonen mit Adressen, die du lesen kannst** (z. B. eigene
+Adressen) – nie die Adresse einer echten Person eintippen, die Test-Instanz verschickt echte Mails. Das öffentliche Formular ist
dasselbe für Test und Live: Es zeigt den Haken nur, wenn die Veranstaltung eine Einladungsgruppe kennt. **Nur Test-Instanz.**

**Das muss passieren:** „Einrichten“ legt die Gruppe „Zugang zu ChurchTools“ an (oder holt Fehlendes nach). Nach einmal Speichern
zeigt das Formular der Veranstaltung am Ende, vor „Verbindlich anmelden“, den **freiwilligen, nicht vorausgewählten** Haken. Mit
Haken folgt nach der Anmeldung eine Mail von ChurchTools mit einem **Link zum Abschließen** (Bestätigung per E-Mail für alle, E121); erst wer dort
den Namen einträgt und abschickt, ist Mitglied der Einladungsgruppe und wird eingeladen. Ohne Haken passiert nichts weiter, und unter 16 Jahren
gibt es den Haken nicht. Die Anmeldung zur Veranstaltung gilt in jedem Fall.

1. Als **Admin**: Anmeldungen → Reiter **Einstellungen** → Bereich **„Einladung zu ChurchTools“**. Steht dort „Noch nicht
   eingerichtet“, auf **Einrichten …**: Die Einrichtung öffnet sich, die Einladung ist angehakt. **Weiter** zur Vorschau – sie sagt, dass
   eine öffentliche Gruppe entsteht und du dort Leitung wirst; bis hier ist nichts geändert. Einrichten. Danach unter „Einstellungen“: „✓ Eingerichtet: Gruppe „Zugang zu ChurchTools“
   (Nr. …)“.
2. In ChurchTools die Gruppe ansehen: öffentlich, nimmt Anmeldungen an (sofort aufnehmen), **Bestätigung per E-Mail für alle**, keine Obergruppe, Ablauf mit dem Schritt
   „Einladung zu ChurchTools“ ist an; die Leiter-Rolle der Gruppenart „Anmeldung“ hat „Gruppenmitglieder zu ChurchTools einladen“.
   In der Startseite der Erweiterung erscheint die Gruppe **nicht** als Veranstaltung und nicht unter „Ohne Anmeldeformular“.
3. Das öffentliche Formular der Veranstaltung öffnen, **bevor** sie gespeichert wurde: kein Haken (ältere Veranstaltungen kennen die
   Gruppe noch nicht).
4. Die Veranstaltung in der Erweiterung **einmal speichern** (irgendeine kleine Änderung), Formular neu laden: Am Ende steht der Haken
   „Ich möchte mich künftig auch mit einem Zugang zu ChurchTools anmelden (ab 16 Jahren). Dazu bekomme ich eine Einladung per E-Mail.“ –
   **nicht** angehakt.
5. **Mit Haken** als Testperson 1 anmelden: Die Ergebnis-Seite meldet die Anmeldung und dazu „Für den Zugang zu ChurchTools kommt eine
   E-Mail mit einem Link. Dort die Anmeldung abschließen – danach folgt die Einladung.“ Es kommt die Mail „Anmeldung zur Gruppe
   „Zugang zu ChurchTools“ abschließen“; der Link führt auf die Seite von ChurchTools. Die Person ist dort **schon vorgewählt** (die
   Anmeldung hat sie angelegt, gemessen 14.12.2026), die Adresse steht fest – nur abschicken. (Nur eine ganz neue Adresse fragt dort
   Vor- und Nachnamen.) Überschrift der CT-Seite ansehen (CT-Standard „Zu … anmelden“). Erst nach dem Abschicken dort ist die Person aktives Mitglied der Einladungsgruppe und hat in ChurchTools die
   Einladung (`invitationStatus` `pending`, Mail kommt). **Vorher** steht sie nicht in der Gruppe.
   5a. **Unter 16:** In einer Veranstaltung, die das Geburtsdatum fragt, als Person 1 ein Datum unter 16 Jahren eintragen: Der Haken
   verschwindet (ein schon gesetzter zählt nicht und ist nach einem späteren Datum ab 16 wieder **nicht** angehakt). Ohne Geburtsdatum-Frage
   oder ohne Eingabe bleibt der Haken; bei „Kinder anmelden“ gibt es ihn weiter (der Kontakt ist ein Elternteil).
   5b. **Ziel keine Einladungsgruppe:** In der Beschreibung der Veranstaltung die Nummer `einladungGruppe` auf eine andere öffentliche Gruppe
   stellen (nur Test-Instanz, danach zurück): Mit Haken meldet die Ergebnis-Seite „Die Einladung zu ChurchTools hat gerade nicht geklappt …“,
   und an die fremde Gruppe geht **nichts** (kein Eintrag in ihrer Mitgliederliste, keine Mail).
   5c. **Altbestand nachholen:** Steht eine ältere Einladungsgruppe noch auf „nur schon bekannte Personen bestätigen“ (alter Stand L4),
   meldet der Bereich „Einladung zu ChurchTools“ **unvollständig** („die Bestätigung per E-Mail für alle“); **Einrichten …** (mit Vorschau) stellt sie
   um, danach steht in ChurchTools „Bestätigung per E-Mail für alle“.
6. **Ohne Haken** als Testperson 2 anmelden: angemeldet, **kein** Satz zum Zugang, keine Mail für den Zugang, nicht in
   der Einladungsgruppe.
7. Im Fenster der Erweiterung „Anmelden“ (Login) und im Baukasten des Designs gibt es den Haken nicht. Die Vorschau der
   Veranstaltung zeigt ihn, wenn sie die Gruppe kennt – abgeschickt wird dort nichts.
8. Aufräumen: Testpersonen aus der Veranstaltung austragen (die Mitgliedschaft in der Einladungsgruppe ist der Nachweis der
   Einwilligung und darf bleiben).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `anmeldungen/src/einladung.ts`, `anmeldungen/src/EinladungBereich.tsx`, `anmeldungen/src/einrichten.ts`, `anmeldungen/src/gemeinde.ts`, `shared/anmeldung/einladung.ts`, `formular/src/senden.ts`, `ui/anmeldeformular/AnmeldeFormular.tsx`, `ui/anmeldeformular/FormularErgebnis.tsx`, `ui/anmeldeformular/useAbsenden.ts`, `ui/anmeldeformular/gemeindeAblage.ts`
- **Automatisiert:** teilweise – `einladung.test.ts` (Einrichten, Nachlesen, Recht ergänzen), `EinladungBereich.test.tsx`, `gemeinde.test.ts`, `einrichten.test.ts` (Nummer in den Einstellungen der Veranstaltung, E115), `formular/src/einladung.test.tsx` (Haken an/aus, Link-Ablauf, Altbestand, Zielgruppe, unter 16, Fehler ändert die Anmeldung nicht), `shared/anmeldung/einladung.test.ts` (Soll `all`, `einladungErlaubt`), `shared/anmeldung/sendeSchleife.test.ts` (`einladungAnmelden`); die echten Mails, die Seite von ChurchTools zum Abschließen und das Nachholen des Modus an einer vorhandenen Gruppe nur in der Test-Instanz zu sehen
- **Historie:** neu mit L6 (14.12.2026) für L4 (#1354, abgenommen 14.12.2026: Gruppe 454, Lena 460 mit Haken, Moritz 463 ohne); Schritt 5 neu mit L6 (E121: Link statt Bestätigungsmail, Bestätigung für alle), 5a–5c neu (unter 16, Zielgruppe, Nachholen); L6 abgenommen 14.12.2026 (#1365): 5c an Gruppe 454 (Einrichten → `all`), 5 mit Lena 466 (Link, vorgewählt, danach aktiv + `pending`), 5a an Veranstaltung 259, 6 mit Moritz 469 – 5b nur automatisiert

</details>

### TF-ANM-21 · Leitung: kein „Absagen“ in „Deine Anmeldung“, „Leitung“ statt „angemeldet“ in „Anmelden“

**Das brauchst du:** Das aktuelle Paket (Anmeldungen **und** Anmelden) in der Test-Instanz; eine freigegebene Veranstaltung mit Anmeldeformular
und mindestens einer **Leitung** (Rolle Leiter), die selbst ein Login hat; dazu eine Testperson mit **Familie**, bei der die Leitung eine
Person als Teilnehmende anmeldet (Mail an eine Adresse, die du lesen kannst – die Test-Instanz verschickt echte Mails). **Nur Test-Instanz.**

**Das muss passieren:** ChurchTools zählt Leiter einer Veranstaltung als „in der Gruppe“. Die Erweiterung „Anmeldungen“ schreibt deren
Personennummern (nur die Nummern) beim Speichern in die Einstellungen der Veranstaltung. „Deine Anmeldung“ zeigt die Leitung **ohne**
Knopf „Absagen“ („Leitung – hier nicht absagen“), alle anderen wie bisher mit Knopf. „Anmelden“ nennt sie „Leitung“ statt „angemeldet“.
Neue Leiter stehen erst nach dem nächsten Speichern der Veranstaltung darin.

1. Die Veranstaltung in der Erweiterung **einmal speichern** (irgendeine kleine Änderung). Ist die Leitung schon gewählt (Freigeben),
   steht sie darin.
2. Als Leitung mit Login: **Anmelden** öffnen. Die Zeile der Veranstaltung zeigt „<Vorname>: Leitung“ (bei einer Person nur „Leitung“) – **nicht**
   „angemeldet“; im Fenster „Anmelden“ ist die Leitung grau mit „Leitung“, nicht anhakbar. Die anderen Personen der Familie sind
   anhakbar wie bisher.
3. Als Leitung eine weitere Person (z. B. Kind) über den öffentlichen Link anmelden; **die Mail** zur Anmeldung nennt „Austreten“ bzw. den
   Link „Deine Anmeldung“. Link öffnen: Das Kind hat „Absagen“, die **Leitung** (falls im Schlüssel genannt) hat **keinen** Knopf, nur
   „Leitung – hier nicht absagen“.
4. Die Mitglieder der Veranstaltung ansehen (ChurchTools): Die Leitung ist weiter Leiter, niemand wurde ausgetragen.
5. In ChurchTools eine **weitere Person zur Leitung** machen, die Veranstaltung noch **nicht** speichern: Sie steht in „Deine Anmeldung“
   noch mit „Absagen“ (gilt bis zum nächsten Speichern). Veranstaltung speichern, Seite neu laden: Jetzt ohne Knopf.
6. Eine **Kopie** der Veranstaltung anlegen („Wie eine frühere Veranstaltung“): Die Kopie trägt die Leitung der **Kopie**, nicht die der
   Vorlage (die Beschreibung der Kopie vergleichen, z. B. über die Vorschau von „Anmelden“).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/formular.ts`, `anmeldungen/src/einrichten.ts`, `shared/anmeldung/vorlagenAblage.ts`, `shared/anmeldung/offene.ts`, `ui/anmeldeformular/DeineAnmeldung.tsx`, `formular/src/AbmeldeSeite.tsx`, `formular/src/senden.ts`, `anmelden/src/AnmeldeFenster.tsx`
- **Automatisiert:** ja für die Regeln – `formular.test.ts` (Schema, `istLeitung`), `einrichten.test.ts` (Schreiben, Aussetzer 502/403, keine Leitung, Kopie, Vorlage, Freigeben), `vorlagenAblage.test.ts`, `offene.test.ts`, `abmelden.test.tsx`, `AbmeldeSeite.leitung.test.tsx`, `anmelden/src/App.test.tsx`, `AnmeldeFenster.test.tsx`, `sendeSchleife.test.ts` (Leiter zählt nicht als neu angemeldet); ob ChurchTools die Leiter in `signoutdata`/`signUpPersons` wirklich als „in der Gruppe“ nennt, nur in der Test-Instanz (gemessen 14.12.2026: Absagen nimmt den Leiter aus der Gruppe)
- **Historie:** neu mit Nutzertest-Fund R2-1 (14.12.2026); abgenommen 14.12.2026 (test-14.12r2, Formular `index-CqDFWnYN.js`): 412 einmal gespeichert → „Deine Anmeldung“ zeigt Alwin (Leiter) mit „Leitung – hier nicht absagen“, Lena weiter mit „Absagen“; „Anmelden“ zeigt „Alwin: Leitung“; Alwin danach weiter Leiter – Schritte 5 und 6 nur automatisiert

</details>

### TF-ANM-22 · Link „Deine Anmeldung“ in der Mail: Ziel aus den Einstellungen, nicht aus dem Formular

**Das brauchst du:** Formular **und** Erweiterung „Anmeldungen“ aus demselben Stand in der Test-Instanz; eine freigegebene Veranstaltung
mit Anmeldeformular und eingerichteten Mails, in der es schon Anmeldungen von vor dem Update gibt; eine Mail-Adresse, die du lesen kannst
(die Test-Instanz verschickt echte Mails). **Nur Test-Instanz.**

**Das muss passieren:** Ins neue Feld „Anmelde-Schlüssel“ schreibt das Formular nur den Schlüssel. Den Link davor baut die Mail aus der
Formular-Adresse der Veranstaltung – ein Gast kann so kein fremdes Ziel mehr in eine Mail der Gemeinde setzen (Sicherheit 15.12.2026). Das
alte Feld „Link zur Anmeldung“ wird nicht mehr geschrieben. Neue Veranstaltungen starten ohne die Standard-Mail von ChurchTools.

1. Die Veranstaltung in der Erweiterung **öffnen**: Der Abgleich legt die Spalte „Anmelde-Schlüssel“ an und schreibt die Mails neu.
   Fenster „Mails“ → **Vorschau** der Bestätigung: Der Link beginnt mit eurer Formular-Adresse, danach `#<instanz>/<Nummer>/abmelden/`.
2. Über den öffentlichen Link **eine Person neu anmelden**. In der Mail steht „Deine Anmeldung ansehen oder absagen:“ mit einem Link,
   der mit eurer Formular-Adresse beginnt; er öffnet „Deine Anmeldung“ mit der richtigen Person.
3. In der Mitgliederliste von ChurchTools bei dieser Person: In „Anmelde-Schlüssel“ steht nur eine Zeichenfolge (keine Adresse),
   „Link zur Anmeldung“ ist leer.
4. Eine **ältere** Anmeldung (vor dem Update) bekommt eine weitere Mail (z. B. Nachrücken aus der Warteliste): Die Mail kommt **ohne**
   den Absatz „Deine Anmeldung ansehen …“ – kein doppelter, kaputter Link.
5. Eine **neue** Veranstaltung anlegen: In ChurchTools unter den Einstellungen der Gruppe ist die Standard-Mail bei der Anmeldung aus.
   Freigeben (mit dem Recht „Routinen verwalten“): Sie bleibt aus, die eigenen Mails sind eingerichtet.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/oeffentlich.ts`, `shared/anmeldung/ablaeufe.ts`, `shared/anmeldung/formular.ts`, `shared/anmeldung/sendeSchleife.ts`, `shared/anmeldung/senden.ts`, `anmeldungen/src/ablaeufe.ts`, `anmeldungen/src/MailsFenster.tsx`, `anmeldungen/src/einrichten.ts`, `anmeldungen/src/FreigebenFenster.tsx`
- **Automatisiert:** ja – `shared/anmeldung/ablaeufe.test.ts` (Link aus Adresse + Instanz + Gruppe, kein `href` ohne Formular-Adresse, altes Feld in keiner Mail, ohne Adresse kein Absatz), `shared/anmeldung/sendeSchleife.test.ts` (ins Feld nur der Schlüssel; Mail + Feld zusammen öffnen „Deine Anmeldung“), `anmeldungen/src/ablaeufe.test.ts` (Speichern; Abgleich legt das Feld vor den Platzhaltern an), `MailsFenster.test.tsx` (Vorschau), `formular/src/senden.test.tsx`, `einrichten.test.ts` (Standard-Mail aus beim Anlegen und Kopieren, wieder an), `VeranstaltungSeite.test.tsx` (Freigeben ohne Recht schaltet sie vor dem Freigeben an); was ChurchTools beim Einsetzen tatsächlich in den Link schreibt, nur in der Test-Instanz
- **Historie:** neu mit dem Sicherheits-Fix 15.12.2026 (gemessen über `POST /emails/preview`: der Feldwert landete 1:1 im `href`); abgenommen 17.12.2026 (test-15.12s, Formular `index-Dl28Bzg2.js`): 424 beim Öffnen umgestellt, samt nachgetragener Formular-Adresse; neue Veranstaltung 463 ohne Standard-Mail, auch nach dem Freigeben; Anmeldung 478 mit nur dem Schlüssel im Feld, genau eine Bestätigung, ihr Link öffnet „Deine Anmeldung“; alte Anmeldung 427 per `POST /emails/preview` ohne den Absatz. Schritt 1 am Mailtext der Routinen geprüft, nicht im Fenster „Mails“

</details>

### TF-ANM-23 · Grundeinrichtung: Assistent, Vorschau, Prüfliste

**Das brauchst du:** Eine Instanz, in der die Anmeldungen **noch nicht eingerichtet** sind (**nie die Live-Instanz**), ein Konto mit „Kategorien
erstellen“ (Erweiterung „Anmeldungen“) und „Berechtigungen verwalten“, dazu ein zweites Konto ohne diese Rechte. In einer schon
eingerichteten Test-Instanz gehen nur die Schritte 6 bis 9.

**Das muss passieren:** Allein über die Oberfläche entsteht eine nutzbare Erweiterung. Nichts wird ohne Vorschau gespeichert, nichts
wird entzogen, ein zweiter Durchlauf ändert nichts.

1. Mit dem zweiten Konto öffnen: „Noch nicht bereit“ mit einem klaren Satz. Hat ein Konto nur **eines** der zwei Rechte, nennt die
   Seite beide und zeigt, welches fehlt.
2. Mit dem ersten Konto öffnen: „Erst einrichten“ → **Einrichten**. Unter der Auswahl steht, wer die Anmeldungen schon heute sieht
   (z. B. wer das Paket hochgeladen hat). Nur wenn dort niemand steht, geht es ohne Auswahl nicht weiter.
3. Einen Status und eine Rolle in einer Gruppe wählen, **Weiter**; bei den Teams nichts wählen (dafür TF-ANM-24), **Weiter**; Status, Standort, Bereich für neue Personen wählen, **Weiter**; bei „Wer darf sich mit eigenem Zugang anmelden?“ alles abwählen
   (dafür TF-ANM-29), **Weiter**.
4. **Vorschau:** Drei Ablagen, jede Rolle, die Angaben für neue Personen und – wenn es ihn noch nicht gibt – der Gruppentyp
   stehen da; „Mehr“ klappt die einzelnen Rechte auf. Bis hier ist in ChurchTools nichts geändert. Speichern: jede Zeile bekommt ihren Haken.
5. **Weiter zur Adresse** → Formular-Adresse eintragen und speichern. Die Startseite mit den Veranstaltungen erscheint.
6. **Einstellungen → Einrichtung:** alles eingerichtet (bis auf „Altersgruppe für Kinder“, falls es keine gibt); beim Formular stehen Adresse, Seite und erlaubte Herkunft.
7. In ChurchTools der gewählten Rolle **ein** Recht nehmen (z. B. „Daten in Kategorie bearbeiten“ an den Vorlagen), Prüfliste neu
   öffnen: Genau dieses Recht und diese Rolle stehen als „fehlt“ da. **Beheben …** holt es zurück.
8. **Ändern …** öffnen und ohne Änderung bis zur Vorschau gehen: nichts zu tun.
9. Netz aus, „Neu prüfen“: „nicht prüfbar“ – nirgends „fehlt“, nichts geändert.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `anmeldungen/src/Assistent.tsx`, `anmeldungen/src/Pruefung.tsx`, `anmeldungen/src/VorgabenFelder.tsx`, `anmeldungen/src/ErstEinrichten.tsx`, `anmeldungen/src/GemeindeFenster.tsx`, `anmeldungen/src/einrichtungDaten.ts`, `shared/anmeldung/einrichtungSoll.ts`, `shared/ct/einrichtung.ts`, `ui/einrichtung/Pruefliste.tsx`
- **Automatisiert:** ja für die Regeln – `einrichtungSoll.test.ts` (Umfang, zweiter Lauf, Wächter gegen die Rechte-Tabelle der Anleitung), `einrichtungDaten.test.ts` (ganzer Lauf gegen das nachgespielte ChurchTools, Abbruch, Aussetzer, abgewählt), `App.test.tsx`, `GemeindeFenster.test.tsx`, `einrichtung.test.ts`, `Pruefung.test.tsx`, `Pruefliste.test.tsx`. Von Hand bleibt der Lauf im echten ChurchTools
- **Historie:** neu mit ER-6a (26.12.2026); 27.12.2026 in der Test-Instanz bestanden (Wegwerf-Erweiterung, Rolle ohne Status; den Gruppentyp gab es dort schon)

</details>

### TF-ANM-24 · Einrichtung: ein Team darf Veranstaltungen anbieten

**Das brauchst du:** Eine Instanz mit den eingerichteten Anmeldungen (**nie die Live-Instanz**), dein Konto mit „Berechtigungen
verwalten“, ein Team mit den Rollen Leiter und Mitarbeiter, das in ChurchTools noch **keine** Rechte für Untergruppen hat, dazu je ein
Konto als Leiter und als Mitarbeiter in diesem Team. Beide Konten sehen die Erweiterung schon (bei „Wer arbeitet mit den Anmeldungen?“
gewählt).

**Das muss passieren:** Allein über die Oberfläche darf das Team danach Veranstaltungen anlegen, einrichten und Anmeldungen bearbeiten.
Nichts wird ohne Vorschau gesetzt, nichts entzogen, ein zweiter Durchlauf ändert nichts.

1. **Einstellungen → Einrichtung**, bei „Welche Teams bieten Veranstaltungen an?“ auf **Ändern …**: Noch ist kein Team gewählt.
2. Das Team dazunehmen: Leiter, Co-Leiter und Organisator sind bei „Legt Veranstaltungen an …“ vorgewählt, Mitarbeiter bei
   „Bearbeitet die Anmeldungen“. Kein Kalender ist vorgewählt. Einen Kalender anhaken, **Weiter** bis zur Vorschau.
3. **Vorschau:** Je Rolle eine Zeile, dazu „Rechte in den Untergruppen einschalten“ und „Veranstaltungen anlegen“. „Mehr“ zeigt die
   einzelnen Rechte. Bis hier ist in ChurchTools nichts geändert. Einrichten: Jede Zeile bekommt ihren Haken.
4. In ChurchTools, **Rechteverwaltung → Gruppe → das Team**: Unter „Berechtigung für die Untergruppen“ steht „Eine Ebene von
   Untergruppen“, die Rechte stimmen mit der Tabelle „Rechte je Team“ der Anleitung überein. Beim Leiter ist nur der gewählte Kalender an.
5. Als **Leiter** eine Veranstaltung mit einem neuen Termin im gewählten Kalender anlegen, einrichten und freigeben: klappt.
6. Als **Mitarbeiter** diese Veranstaltung öffnen: Anmeldungen sind zu sehen und zu bearbeiten, „Neue Veranstaltung“ gibt es nicht.
7. **Ändern …** ohne Änderung bis zur Vorschau: nichts zu tun.
8. In ChurchTools beim Team einer dritten Rolle ein Recht für Untergruppen geben und die Ebenen auf „Keine“ stellen. **Beheben …**: Die
   Vorschau nennt dieses Recht bei „Rechte in den Untergruppen einschalten“. Noch nicht einrichten.
9. Die Ebenen in ChurchTools auf **zwei** stellen, neu prüfen: „in Ordnung“. **Ändern …** ohne Änderung bis zur Vorschau: nichts zu tun,
   in ChurchTools steht immer noch zwei.
10. In ChurchTools dem Leiter ein Recht aus der Tabelle **entziehen** (rot), neu prüfen: Die Prüfliste nennt es als entzogen. Ist sonst
    nichts offen, gibt es kein „Beheben …“; in ChurchTools bleibt es entzogen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/teamSoll.ts`, `shared/ct/untergruppenEbene.ts`, `shared/ct/einrichtung.ts`, `shared/ct/gruppenart.ts`, `ui/ct/untergruppenEbene.ts`, `anmeldungen/src/TeamsFrage.tsx`, `anmeldungen/src/teamDaten.ts`, `anmeldungen/src/Assistent.tsx`, `anmeldungen/src/Pruefung.tsx`
- **Automatisiert:** ja für die Regeln – `teamSoll.test.ts` (Wächter gegen die Tabelle „Rechte je Team“, Vorschlag), `untergruppenEbene.test.ts` (nur 0 auf 1, geweckte Rechte, nicht lesbar), `einrichtungDaten.test.ts` (ganzer Lauf gegen das nachgespielte ChurchTools, zweiter Lauf, alte Schnittstelle weg), `TeamsFrage.test.tsx`. Ob die Rechte in ChurchTools wirklich genügen, zeigt nur dieser Fall
- **Historie:** neu mit ER-6b (29.12.2026); die Rechte und Wege sind am 29.12.2026 in der Test-Instanz gemessen, der Lauf über die Oberfläche noch nicht

</details>

### TF-ANM-25 · Formular: „der Veranstalter“ statt „die Gemeinde“

**Das brauchst du:** Eine freigegebene Veranstaltung in der Test-Instanz und das neu hochgeladene Formular.

**Das muss passieren:** Gäste lesen überall „der Veranstalter“, im Datenschutz-Haken mit dem Namen aus ChurchTools.

1. Den Anmelde-Link öffnen. Am Datenschutz-Haken steht „Ich bin einverstanden, dass der Veranstalter (Name) die Angaben für diese
   Veranstaltung speichert.“ und danach der Löschtag. Der Name ist der aus ChurchTools (System-Einstellungen).
2. Im Link die Nummer der Veranstaltung durch eine erfundene ersetzen: Auch die Fehlermeldung spricht nicht von „der Gemeinde“.
3. Auf der Seite „Anmelden“ dieselbe Veranstaltung öffnen: derselbe Text am Haken.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/anmeldung/einwilligung.ts`, `ui/anmeldeformular/FeldEingabe.tsx`, `ui/anmeldeformular/FormularFuss.tsx`, `shared/anmeldung/oeffentlich.ts`
- **Automatisiert:** ja – `einwilligung.test.ts`, `veranstalter.test.tsx` (samt Wächter über die Texte für Gäste)
- **Historie:** neu am 29.12.2026, Rückmeldung einer Freizeit zu v1.1.0

</details>

### TF-ANM-26 · Links zu Impressum und Datenschutzerklärung

**Das brauchst du:** Die Test-Instanz, ein Konto, das die Einstellungen der Gemeinde ändern darf, eine schon freigegebene
Veranstaltung und das neu hochgeladene Formular.

**Das muss passieren:** Die Links der Gemeinde stehen unten auf jedem Formular, eigene Links einer Veranstaltung gehen vor. Eine
vorhandene Veranstaltung ändert sich erst, wenn man sie speichert.

1. Reiter **Einstellungen**: beide Links eintragen, einen davon ohne „https://“. **Speichern**. Die Meldung sagt, dass schon
   vorhandene Veranstaltungen die Links erst nach dem Speichern zeigen.
2. Die freigegebene Veranstaltung öffnen, Schritt **Mails & Datenschutz**: In der Karte „Links in der Fußzeile“ steht der
   Hinweis, dass die Links der Gemeinde noch nicht übernommen sind. Im Formular (Anmelde-Link) steht noch kein Link.
3. **Bearbeiten → Speichern**, ohne etwas einzutragen: Der Hinweis ist weg. Im neu geladenen Formular stehen beide Links ganz unten
   und öffnen einen neuen Tab.
4. **Bearbeiten**, einen eigenen Link nur für das Impressum eintragen, speichern: Im Formular führt das Impressum zum eigenen Link, die
   Datenschutzerklärung weiter zu dem der Gemeinde.
5. In den Einstellungen den Link zum Impressum ändern und speichern: Die Veranstaltung zeigt keinen Hinweis, ihr eigener Link bleibt.
6. In einer Bestätigungsmail „Deine Anmeldung“ öffnen und die Veranstaltung auf der Seite „Anmelden“ ansehen: dieselben Links unten.
7. In den Einstellungen den Link zur Datenschutzerklärung leeren und speichern, dann die Veranstaltung wie in Schritt 3 speichern: Er
   ist auch im Formular weg.
8. Den Link wieder eintragen und eine neue Veranstaltung anlegen: Sie hat die Links der Gemeinde von selbst.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/rechtsLinks.ts`, `anmeldungen/src/gemeindeAngaben.ts`, `anmeldungen/src/RechtsLinksKarte.tsx`, `anmeldungen/src/GemeindeFenster.tsx`, `ui/anmeldeformular/FormularFuss.tsx`
- **Automatisiert:** ja für die Regeln – `rechtsLinks.test.ts` (Adresse, Vorrang, Platz), `gemeindeAngaben.test.ts` (Übernahme beim Speichern, Aussetzer, volle Beschreibung), `RechtsLinksKarte.test.tsx`, `GemeindeFenster.test.tsx`, `gemeinde.test.ts`, `FormularFuss.test.tsx`
- **Historie:** neu am 29.12.2026, Rückmeldung einer Freizeit zu v1.1.0

</details>

### TF-ANM-27 · Festes Zahlungsziel

**Das brauchst du:** Eine freigegebene Veranstaltung mit Preis, Bankverbindung und Warteliste in der Test-Instanz und das neu
hochgeladene Formular.

**Das muss passieren:** Ein festes Datum steht überall, wo bisher die Tage standen, und passt immer zum Anmeldeschluss.

1. Karte **Bezahlung → Bearbeiten → Festes Datum**, ohne dass ein Anmeldeschluss eingetragen ist: Es steht da, dass zuerst ein
   Anmeldeschluss nötig ist; **Speichern** ist gesperrt.
2. Bei „Anmeldung“ einen Anmeldeschluss eintragen, dann ein Zahlungsziel davor wählen: gesperrt mit Grund. Am selben Tag: Es lässt
   sich speichern, die Karte zeigt „bis …“.
3. Den Anmeldeschluss hinter das Zahlungsziel verschieben oder leeren: gesperrt mit Grund.
4. Den Anmeldeschluss in ChurchTools selbst hinter das Zahlungsziel verschieben, die Veranstaltung neu öffnen: Der Grund steht an
   der Karte „Bezahlung“. Danach zurückstellen.
5. Sich über das Formular anmelden: Die Bestätigung nennt das Datum und den Satz „Ist dieser Tag schon vorbei, überweise bitte
   gleich.“ „Deine Anmeldung“ nennt dasselbe Datum.
6. Bei einer Rundmail die Vorlage „Zahlungserinnerung“ wählen: Das Datum steht im Text (nicht abschicken).
7. Die Veranstaltung kopieren: Die Kopie hat wieder „14 Tage nach der Anmeldung“.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/zahlungsziel.ts`, `shared/anmeldung/bezahlungSchema.ts`, `anmeldungen/src/bezahlungSpeichern.ts`, `anmeldungen/src/BezahlungFenster.tsx`, `ui/anmeldeformular/DeineAnmeldung.tsx`
- **Automatisiert:** ja für die Regeln – `zahlungsziel.test.ts`, `bezahlungSpeichern.test.ts`, `BezahlungFenster.test.tsx`, `ablaeufe.test.ts`, `bewegung.test.ts`, `rundmail.test.ts`, `abmelden.test.tsx`
- **Historie:** neu am 29.12.2026, Rückmeldung einer Freizeit zu v1.1.0

</details>

### TF-ANM-28 · Anleitung: Formular von Hand hochladen

**Das brauchst du:** Das Formular-Paket eines Releases, einen leeren Ordner mit eigener Subdomain auf einem Webspace, ein
FTP-Programm und die Test-Instanz.

**Das muss passieren:** Wer kein Skript kennt, bekommt das Formular allein mit der Anleitung zum Laufen.

1. `docs/betrieb/ANMELDUNGEN.md`, „Zum ersten Mal hochladen“, Schritt 1 bis 6 genau so ausführen. Die Adresse im Browser öffnen: Es
   erscheint nicht „Diese Anmeldeseite ist noch nicht eingerichtet“ und kein Server-Fehler.
2. In den Anmeldungen unter **Einstellungen** die Adresse eintragen, bevor sie in ChurchTools erlaubt ist: Der Hinweis nennt den Weg
   **System-Einstellungen → Integrationen → Cross-Origin Resource Sharing**.
3. Den Weg in ChurchTools gehen, die Adresse mit „Hinzufügen“ eintragen, zurück in den Einstellungen neu prüfen lassen: beides mit ✓. Unter
   **Einstellungen → Einrichtung** steht „ChurchTools lässt das Formular zu“ ebenfalls in Ordnung, vorher nannte die Zeile denselben Weg.
4. Den Anmelde-Link einer freigegebenen Veranstaltung öffnen: Das Formular erscheint.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `docs/betrieb/ANMELDUNGEN.md`, `shared/anmeldung/erlaubteHerkunft.ts`, `anmeldungen/src/GemeindeFenster.tsx`, `anmeldungen/src/ErstEinrichten.tsx`, `anmeldungen/src/einrichtungDaten.ts`
- **Automatisiert:** nur der Klickweg – `erlaubteHerkunft.test.ts` (Anleitung und App nennen denselben), `GemeindeFenster.test.tsx`
- **Historie:** neu am 29.12.2026, Rückmeldung einer Freizeit zu v1.1.0

</details>

### TF-ANM-29 · Einrichtung: „Anmelden“, Einladung, offene Veranstaltungen

**Das brauchst du:** Eine Instanz mit den eingerichteten Anmeldungen und der Erweiterung „Anmelden“ (**nie die Live-Instanz**), dein Konto mit
„Berechtigungen verwalten“, ein Konto mit einem Status, der „Anmelden“ noch **nicht** sieht, und eine offene Veranstaltung. Die
Einladung ist noch nicht eingerichtet (sonst Schritt 5 überspringen).

**Das muss passieren:** Wer „Anmelden“ sieht und ob das Formular eine Einladung anbietet, lässt sich in der Einrichtung wählen. Nichts wird
ohne Vorschau gesetzt, nichts entzogen, ein zweiter Durchlauf ändert nichts.

1. **Einstellungen → Einrichtung:** Sieht noch kein Status die Seite, steht bei „Wer darf sich mit eigenem Zugang anmelden?“ der Satz
   „Bisher ist kein Status ausgewählt …“ (zählt nicht als offen). Dort auf **Ändern …**: Sieht noch niemand die Seite, sind
   Mitglied, Freund und Interessent vorgewählt, sonst die, die sie heute sehen. Die Einladung ist nicht angehakt.
2. Den Status des Kontos und die Einladung wählen, **Weiter**. **Vorschau:** Je Status eine Zeile; bei „Einladung zu ChurchTools“ steht offen,
   dass eine öffentliche Gruppe entsteht, du dort Leitung wirst und Leitungen einladen dürfen. In ChurchTools ist noch nichts geändert.
3. Einrichten: Jede Zeile bekommt ihren Haken, am Ende steht der Hinweis auf offene Veranstaltungen.
4. Mit dem anderen Konto: „Anmelden“ steht im Menü und zeigt die offenen Veranstaltungen.
5. In ChurchTools gibt es die Gruppe „Zugang zu ChurchTools“ (öffentlich, „sofort aufnehmen“, Bestätigung für alle), du bist Leitung.
6. **Prüfliste:** Unter „Formular für Gäste“ steht die offene Veranstaltung mit „einmal speichern“. Sie öffnen, eine Kleinigkeit ändern,
   neu prüfen: Sie wird nicht mehr genannt, und ihr Formular zeigt den Haken.
7. **Ändern …** ohne Änderung bis zur Vorschau: nichts zu tun.
8. „Altersgruppe für Kinder“: ohne passende Gruppe „fehlt, die legst du in ChurchTools an“. In den Stammdaten der Gruppen „0-12“ anlegen,
   neu prüfen: in Ordnung.
9. Bei „Was bekommen neue Personen?“ einen anderen Bereich wählen, bis zur Vorschau: Neben den Angaben steht auch die Einladung mit
   „Wird nachgezogen“. Abbrechen.
10. Nur in einer Instanz ohne „Anmelden“: Die Frage und die Prüfliste sagen, dass die zweite Erweiterung gebraucht wird. Nichts davon zählt
    als offen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/anmeldenSoll.ts`, `anmeldungen/src/anmeldenDaten.ts`, `anmeldungen/src/AnmeldenFrage.tsx`, `anmeldungen/src/einladung.ts`, `anmeldungen/src/EinladungBereich.tsx`, `anmeldungen/src/Assistent.tsx`, `anmeldungen/src/Pruefung.tsx`
- **Automatisiert:** ja für die Regeln – `anmeldenSoll.test.ts` (Wächter gegen die Tabelle der Anleitung, Vorschlag, Altersgruppe, offene Veranstaltungen), `einrichtungDaten.test.ts` (ganzer Lauf gegen das nachgespielte ChurchTools, zweiter Lauf, nicht installiert, nicht lesbar), `einladung.test.ts` (entzogenes Recht), `Assistent.test.tsx`, `EinladungBereich.test.tsx`, `Pruefung.test.tsx`
- **Historie:** neu mit ER-6c (29.12.2026); gemessen ist nur lesend, wo ChurchTools das Recht „Anmelden sehen“ und die Altersgruppen nennt, der Lauf über die Oberfläche noch nicht

</details>

### TF-ANM-30 · Höchstens … Anmeldungen

**Das brauchst du:** Eine freigegebene Veranstaltung mit „Weitere Personen“ und Warteliste in der Test-Instanz, das Formular,
und ChurchTools in einem zweiten Fenster. Nimm eine kleine Grenze, zum Beispiel 2.

**Das muss passieren:** Es werden Anmeldungen gezählt, nicht Personen. Ist die Zahl erreicht, nimmt das Formular niemanden mehr
mit Platz an.

1. Karte **Anmeldung → Bearbeiten → Anmeldungen**, „Höchstens … Anmeldungen“ auf 2, Personen leer, **Speichern**: Die Karte
   zeigt „höchstens 2 Anmeldungen · danach Warteliste“. In ChurchTools steht keine Teilnehmerzahl.
2. Zwei Familien mit je drei Personen über das Formular anmelden, dann die Veranstaltung in der Erweiterung öffnen: Die Kachel
   zeigt „2 von 2“ und „6 Personen“. In ChurchTools steht jetzt die Teilnehmerzahl 2.
3. Das Formular neu öffnen: „ausgebucht – Warteliste“. Eine dritte Familie anmelden: Alle kommen auf die Warteliste. Die Mail
   sagt „auf der Warteliste“, ohne Nummer.
4. Eine einzelne Person einer Familie absagen: Es bleibt „2 von 2“, das Formular bleibt voll.
5. Die ganze Familie absagen: Die Kachel „Warteliste“ wird blau („Platz für 1 Anmeldung“). Das Formular bleibt zu, weil jemand
   wartet. Eine Person der wartenden Familie nachrücken lassen: wieder „2 von 2“, die Kachel bleibt blau („Rest einer Anmeldung
   wartet“). Die übrigen nachrücken lassen: Die Kachel ist nicht mehr blau.
6. Noch jemanden **Von Hand** anmelden: „Grenze von 2 auf 3 Anmeldungen anheben?“, **Ja, anheben**, **Anmelden**. Danach steht
   „3 von 3“, auch in der Karte „Anmeldung“. Dann dort die Grenze von Hand auf 2 senken: „3 von 2“ und „1 zu viel“.
7. Die Veranstaltung kopieren und als Vorlage speichern: In der Kopie steht „höchstens 2 Anmeldungen“, in ChurchTools aber
   keine Teilnehmerzahl.
8. Die Veranstaltung offen lassen, die Grenze auf 4 stellen und zwei Familien anmelden: Spätestens nach zwei Minuten zeigt die
   Kachel „voll“, ohne neu zu laden.
9. Zurück auf **Personen**, Plätze 30, **Speichern**: In ChurchTools steht 30.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/begrenzung.ts`, `anmeldungen/src/begrenzungNachziehen.ts`, `anmeldungen/src/useZaehlTakt.ts`, `anmeldungen/src/Bearbeiten.tsx`, `anmeldungen/src/Fuellstand.tsx`
- **Automatisiert:** ja für die Regeln und das Schreiben – `begrenzung.test.ts`, `begrenzungNachziehen.test.ts`, `Begrenzung.test.tsx`, `VeranstaltungSeite.test.tsx`; dass ChurchTools mit der Sperrzahl zumacht, ist am 30.12.2026 gemessen, das Zusammenspiel zeigt dieser Durchlauf
- **Historie:** neu am 30.12.2026, Rückmeldung einer Freizeit zu v1.1.0; Schritte 5 und 6 am selben Tag geändert (erst die Grenze anheben)

</details>

### TF-ANM-37 · Uhrzeit beim Anmeldestart

**Das brauchst du:** Eine Veranstaltung in der Test-Instanz (**nie live**) als Leitung, dazu ChurchTools zum Gegenprüfen.

**Das muss passieren:** Der Beginn der Anmeldung hat eine Uhrzeit, und eine in ChurchTools gesetzte Uhrzeit geht beim Speichern nicht verloren.

1. **Vorbereiten → Was & wann → Anmeldung → Bearbeiten:** „Anmeldung ab“ heute, „Uhrzeit“ eine halbe Stunde in der Zukunft, speichern. Die Karte zeigt
   Datum **und** Uhrzeit, in ChurchTools steht an der Gruppe derselbe Zeitpunkt.
2. In ChurchTools die Uhrzeit ändern, in der Erweiterung das Fenster öffnen: Es zeigt die neue Uhrzeit. Nur die Plätze ändern und speichern: Die Uhrzeit
   in ChurchTools ist unverändert.
3. „Uhrzeit“ auf 00:00 setzen: Die Karte nennt nur das Datum.
4. Das öffentliche Formular **vor** dem Start öffnen: „… gerade nicht anmelden. Öffnet die Anmeldung erst noch, lade die Seite dann neu.“ Nach dem Start neu
   laden: Der Hinweis ist weg, die Anmeldung geht.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `anmeldungen/src/Bearbeiten.tsx`, `shared/anmeldung/termin.ts`, `anmeldungen/src/schritte.ts`, `anmeldungen/src/Vorbereiten.tsx`, `anmeldungen/src/VeranstaltungSeite.tsx`, `formular/src/App.tsx`, `anmelden/src/AnmeldeFenster.tsx`
- **Automatisiert:** ja – `AnmeldeBeginn.test.tsx` (lesen, erhalten, Sommerzeit, leer), `termin.test.ts` (Anzeige). Von Hand bleibt, was ChurchTools speichert und
  wann es die Anmeldung annimmt
- **Historie:** neu am 30.12.2026 (Rückmeldung einer Gemeinde)

</details>

### TF-ANM-31 · Baukasten: warum sich eine Frage nicht weiter verschieben lässt

**Das brauchst du:** Eine Veranstaltung mit „Weitere Personen“ und eine mit „Kinder anmelden“, jeweils mit „Bemerkungen“ und
„Geburtsdatum“ im Formular. Am besten einmal am Rechner und einmal am Handy.

**Das muss passieren:** An der Grenze der Fragen je Person sagt der graue Pfeil, warum es nicht weitergeht.

1. Im Formular-Baukasten die oberste Frage je Person antippen (bei „Weitere Personen“ zum Beispiel „Geburtsdatum“), dann den grauen Pfeil
   nach oben. Oben steht „Nicht hier: …“ mit dem Grund. Verschoben und gespeichert wird nichts.
2. Weit nach unten scrollen und Schritt 1 wiederholen: Die Meldung ist trotzdem zu sehen.
3. Nennt die Meldung einen Ausweg („Du kannst stattdessen …“), ihn ausprobieren: Die genannte Frage antippen und mit dem Pfeil auf die
   andere Seite setzen. Danach „Rückgängig“.
4. Die letzte Frage je Person antippen, Pfeil nach unten: Auch hier steht der Grund.
5. Am Preis direkt unter dem Kasten den Pfeil nach oben antippen: Der Preis bleibt unter den Personen, der Grund steht oben.
6. Eine andere Frage antippen: Die Meldung verschwindet.
7. Das ⓘ am Kasten antippen: Der Text sagt, warum die Fragen zusammenbleiben.
8. Bei „Kinder anmelden“ die Schritte 1 und 4 wiederholen: Der Satz spricht von „jedes Kind“.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `anmeldungen/src/baukastenReihe.ts`, `anmeldungen/src/Baukasten.tsx`, `anmeldungen/src/FeldWerkzeug.tsx`, `anmeldungen/src/hinweise.ts`
- **Automatisiert:** ja für die Regeln – `baukastenReihe.test.ts`, `Baukasten.test.tsx`; im Browser mit der Demo durchgeklickt („Weitere Personen“ am Rechner und in 375 px, „Kinder anmelden“ in 375 px)
- **Historie:** neu am 29.12.2026, Rückmeldung einer Freizeit zu v1.1.0

</details>

### TF-ANM-32 · Baukasten: Felder frei mischen, wenn sich eine Person anmeldet

**Das brauchst du:** Eine Veranstaltung ohne „Weitere Personen“ und ohne „Kinder anmelden“, noch ohne Anmeldungen, mit
„Geburtsdatum“, „Allergien“, „Telefon“, „Bemerkungen“ und einem Preis mit Auswahl. Das neue Formular liegt auf dem Webspace. Einmal
am Rechner, einmal am Handy.

**Das muss passieren:** Jedes Feld lässt sich an jede Stelle setzen, und Gäste sehen genau diese Reihenfolge.

1. Im Baukasten „Bemerkungen“ zwischen „Geburtsdatum“ und „Allergien“ ziehen (am Handy: antippen und mit den Pfeilen). Oben steht
   „Verschoben.“, das Feld bleibt dort.
2. Den Preis ganz nach oben setzen: Direkt darunter beginnt „Deine Angaben“.
3. Aus der Leiste „Adresse“ zwischen zwei Felder ziehen: Sie landet genau dort.
4. „Vorschau“ öffnen und das öffentliche Formular neu laden: Die Reihenfolge ist überall dieselbe. Eine Test-Anmeldung abschicken:
   Alle Antworten stehen in der Liste.
5. Einer eigenen Frage eine Bedingung geben („Nur zeigen, wenn …“): Zur Wahl stehen alle Fragen darüber, auch „Geburtsdatum“ und
   „Allergien“. Danach die Frage über die gewählte ziehen: Das geht nicht, oben steht der Grund.
6. „Weitere Personen“ in das Formular setzen: Die Fragen je Person stehen wieder zusammen, nichts fehlt. „Rückgängig“ bringt die
   gemischte Reihenfolge zurück.
7. Eine ältere Veranstaltung öffnen, an der nichts gemischt wurde: Das Formular sieht aus wie vorher.
8. Bei „Weitere Personen“ eine Frage je Person über den Kontakt ziehen: Die Meldung nennt den Grund und den Ausweg.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/mischen.ts`, `shared/anmeldung/sortieren.ts`, `ui/anmeldeformular/abschnitte.ts`, `ui/anmeldeformular/AnmeldeFormular.tsx`, `anmeldungen/src/Baukasten.tsx`, `anmeldungen/src/formularFelder.ts`
- **Automatisiert:** ja für die Regeln, das Speichern und die Reihenfolge im Formular (`mischen.test.ts`, `sortieren.test.ts`, `einrichten.test.ts`, `reihenfolge.test.tsx`, `Baukasten.test.tsx`); nicht das echte Ziehen am Rechner und das Abschicken an ChurchTools
- **Historie:** neu am 30.12.2026, Rückmeldung einer Freizeit zu v1.1.0

</details>

### TF-ANM-33 · Mails mit der E-Mail-Vorlage der Gemeinde

**Das brauchst du:** Die Test-Instanz, eine freigegebene Veranstaltung mit eingerichteten Mails und Warteliste, zwei Vorlagen der Gemeinde
(Personen → E-Mails → „Vorlagen verwalten“): eine mit Logo und `{{body}}`, eine ohne `{{body}}`. Dazu ein Konto, das die Veranstaltung leitet,
aber keine E-Mail-Vorlagen der Gemeinde benutzen darf, und eine eigene Adresse zum Anmelden.

**Das muss passieren:** Die gewählte Vorlage liegt um jede Mail an Gäste und geht nie still verloren. Unser Text kommt immer an.

1. **Vorbereiten → Mails & Datenschutz → Mails → Bearbeiten:** Unter „Gestaltung“ stehen „ohne Vorlage“ und die Vorlagen der Gemeinde.
   Die ohne `{{body}}` lässt sich nicht wählen, der Grund steht dabei. Persönliche Vorlagen fehlen.
2. Die Vorlage mit Logo wählen → **Vorschau** zeigt Logo und Text → **Speichern**.
3. Dich anmelden: Die Bestätigung kommt mit Logo, Name, Betrag und Link. Auf der Warteliste ebenso.
4. In ChurchTools die Farbe der Vorlage ändern und noch jemanden anmelden: Die neue Mail hat die neue Farbe.
5. Den Ort der Veranstaltung ändern und sie neu öffnen: In ChurchTools hängt die Vorlage weiter an allen Mails, der Ort ist neu.
6. In ChurchTools die Vorlage von einer Mail nehmen, die Veranstaltung neu öffnen: Sie hängt wieder dran.
7. Mit dem Konto ohne das Recht das Fenster öffnen: Die Wahl steht da, lässt sich aber nicht ändern. Einen anderen Text speichern:
   Er ist gespeichert, die Vorlage hängt weiter dran.
8. In der Vorlage `{{body}}` entfernen, die Veranstaltung als Admin neu öffnen: Die Karte „Mails“ nennt den Grund, die Mails gehen ohne
   Vorlage raus. `{{body}}` wieder einsetzen, neu öffnen: Die Vorlage hängt wieder dran.
9. Eine zweite Veranstaltung ohne Wahl: In ChurchTools eine Vorlage an die Bestätigung hängen, die Veranstaltung öffnen: Sie hängt nun an
   allen Mails, und im Fenster steht sie als gewählt.
10. Eine neue Veranstaltung **wie eine frühere** anlegen und freigeben: Sie hat dieselbe Vorlage. Ebenso eine aus **„Als Vorlage speichern“**.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/anmeldung/mailVorlage.ts`, `anmeldungen/src/mailVorlage.ts`, `anmeldungen/src/MailVorlageWahl.tsx`, `anmeldungen/src/MailsFenster.tsx`, `anmeldungen/src/ablaeufe.ts`
- **Automatisiert:** ja für die Regeln und jedes Schreiben – `mailVorlage.test.ts` (beide), `ablaeufe.test.ts`, `MailsFenster.test.tsx`. Nicht gemessen ist Schritt 7: ob ChurchTools eine Mail mit Vorlage von jemandem annimmt, der die Vorlage nicht sehen darf
- **Historie:** neu am 30.12.2026

</details>

### TF-ANM-34 · Einrichtung: Rechte und Ablagen der Nachweise

**Das brauchst du:** Eine Instanz mit mindestens zwei fertigen Nachweis-Arten (**nie die Live-Instanz**), dein Konto mit „Berechtigungen
verwalten“, ein Konto als Vertrauensperson einer Art ohne dieses Recht. Dazu eine Rolle, die die Anmeldungen noch nicht sieht.

**Das muss passieren:** Beim Öffnen ändert die Erweiterung an Rechten und Ablagen nichts mehr. Was fehlt, nennt die Prüfliste, und erst
„Beheben …“ ergänzt es nach der Vorschau. Vorhandene Angaben und Rechte bleiben unberührt.

1. **Einstellungen → Einrichtung:** Der Abschnitt „Nachweise“ steht da. Ist irgendwo noch etwas offen, zuerst mit **Beheben …** ergänzen,
   bis nichts mehr zu beheben ist.
2. In ChurchTools der Rolle „Leiter“ des Gruppentyps „Nachweis“ das Recht „Gruppenmitglieder entfernen“ nehmen. Die Anmeldungen und die Seite
   „Nachweise“ öffnen: In ChurchTools fehlt das Recht weiterhin. Auf der Seite steht der Hinweis mit **Zur Einrichtung**.
3. Darauf tippen: Die Prüfliste öffnet sich und nennt genau dieses Recht bei „Vertrauenspersonen aller Nachweise“.
4. Als Vertrauensperson eine Person mit abgelaufenem Nachweis austragen: Die Meldung nennt das fehlende Recht und wen man fragt.
5. **Beheben …** → Vorschau mit einer Zeile → einrichten. Danach ist alles in Ordnung, der Hinweis auf der Seite ist weg, und die
   eingetragenen Personen und Angaben sind unverändert.
6. In der Einrichtung bei „Wer arbeitet mit den Anmeldungen?“ die neue Rolle dazunehmen: Die Vorschau nennt für sie auch den „Nachweis-Stand“.
   Nach dem Lauf sieht diese Rolle in ihren Veranstaltungen, ob ein Nachweis gültig ist, aber kein Ergebnis.
7. In ChurchTools das Recht aus Schritt 2 **entziehen** (rot), neu prüfen: Die Prüfliste nennt es als entzogen, in ChurchTools bleibt es so.
8. Eine neue Nachweis-Art anlegen: Danach ist sie in der Prüfliste ohne weiteren Schritt in Ordnung.
9. Nur in einer Instanz ohne den Gruppentyp „Nachweis“: Der Abschnitt „Nachweise“ fehlt ganz.
10. Mit einem Konto, das „Berechtigungen verwalten“ hat, aber die Ablagen der Nachweise nicht sieht: Dort steht „nicht prüfbar“, nichts wird
    doppelt angelegt, und die übrige Einrichtung lässt sich abschließen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/nachweisSoll.ts`, `anmeldungen/src/nachweisDaten.ts`, `anmeldungen/src/einrichtungDaten.ts`, `anmeldungen/src/Pruefung.tsx`, `anmeldungen/src/nachweisArten.ts`, `anmeldungen/src/nachweisEintragen.ts`, `anmeldungen/src/NachweisSeite.tsx`
- **Automatisiert:** ja für die Regeln – `nachweisSoll.test.ts` (Wächter gegen die Tabelle der Anleitung, Umfang je Rolle, zweiter Lauf, Art ohne Ablage, entzogen, unsichtbare Ablage), `einrichtungDaten.test.ts` (Lücken und ganzer Lauf gegen das nachgespielte ChurchTools, beide Richtungen „unsichtbar“, Reihenfolge), `nachweisEinsicht.test.ts` und `nachweisEintragen.test.ts` (Öffnen richtet nichts ein, Hinweise), `NachweisSeite.test.tsx`, `Pruefung.test.tsx`. Von Hand bleibt der Lauf im echten ChurchTools
- **Historie:** neu mit ER-6d (30.12.2026); gemessen sind nur lesend die Schlüssel der Rechte

</details>

### TF-ANM-35 · Beendete Mitgliedschaften zählen nicht mehr mit

**Das brauchst du:** Eine freigegebene Veranstaltung (**nie live**) mit einer Anmeldung aus zwei Personen und offenem Betrag, dazu eine Nachweis-Art
mit zwei Vertrauenspersonen. Beendet wird in ChurchTools in der Gruppe (Enddatum heute) oder im Organigramm mit „Austragen“.

**Das muss passieren:** Wer beendet ist, zählt nicht mehr als angemeldet, als Leitung oder als Vertrauensperson. Nichts verschwindet still.

1. Die erste Person der Anmeldung beenden, die Veranstaltung neu öffnen: Sie steht bei den Absagen, der offene Betrag ist noch zu sehen, die
   zweite Person hat weiter ihren Platz.
2. Eine Vertrauensperson beenden, die Seite „Nachweise“ neu öffnen: Sie steht nicht mehr bei der Nachweis-Art.
3. Dieselbe Person dort wieder als Vertrauensperson eintragen und speichern: Sie steht wieder da, in ChurchTools ist das Enddatum leer.
4. Am nächsten Tag nachsehen, ob ChurchTools die Person aus Schritt 1 noch in der Gruppe nennt. Bitte notieren, das ist noch nicht gemessen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/gruppen.ts`, `shared/anmeldung/liste.ts`, `shared/anmeldung/nachweisEintragen.ts`, `shared/anmeldung/zugangStatus.ts`, `anmeldungen/src/einrichten.ts`, `anmeldungen/src/nachweisArten.ts`, `anmeldungen/src/nachweisPersonen.ts`, `anmeldungen/src/einladung.ts`, `anmeldungen/src/ablaeufe.ts`
- **Automatisiert:** ja – je Stelle ein Test in `gruppen.test.ts`, `liste.test.ts`, `nachweisEintragen.test.ts`, `zugang.test.ts`, `einrichten.test.ts`, `nachweisArten.test.ts`, `nachweisPersonen.test.ts`, `einladung.test.ts`, `ablaeufe.test.ts`. Von Hand bleibt, was ChurchTools am Tag nach dem Beenden liefert
- **Historie:** neu am 30.12.2026

</details>

### TF-ANM-36 · Fenster bleibt offen, wenn man beim Markieren daneben loslässt

**Das brauchst du:** Einen Rechner oder ein iPad mit Maus, eine Veranstaltung (**nie live**) und das Fenster „Anmeldung“ (Vorbereiten → Anmeldung →
Bearbeiten). Gilt genauso für jedes andere Fenster aller Apps.

**Das muss passieren:** Ein Fenster schließt durch den Klick daneben nur, wenn Drücken **und** Loslassen neben dem Fenster liegen. Eingaben gehen nicht
verloren.

1. In das Feld „Plätze“ klicken, die Maustaste halten, nach außen neben das Fenster ziehen und loslassen: Das Fenster bleibt offen, die Eingaben
   stehen noch da.
2. Neben dem Fenster die Maustaste drücken, ins Fenster ziehen und loslassen: Das Fenster bleibt offen.
3. Einmal kurz neben das Fenster klicken: Es schließt wie bisher.
4. Dasselbe mit einer Rückfrage („… löschen?“): Markieren und daneben loslassen lässt sie offen, der Klick daneben bricht ab.
5. Am Handy: Ein Tipp neben das Fenster schließt wie bisher.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/fenster/useHintergrundKlick.ts`, `ui/fenster/Sheet.tsx`, `ui/fenster/ConfirmDialog.tsx`
- **Automatisiert:** ja – `useHintergrundKlick.test.tsx` (alle drei Fenster-Aufbauten, beide Richtungen, „läuft gerade“). Von Hand bleibt, dass der
  Browser das Ziehen so meldet, und das Tippen am Handy
- **Historie:** neu am 30.12.2026 (Rückmeldung einer Gemeinde)

</details>

### TF-ANM-40 · Eigene Felder aus ChurchTools in den Listen

**Das brauchst du:** Eine freigegebene Veranstaltung (**nie live**) mit mindestens drei angemeldeten Personen, davon zwei in einer Anmeldung.
In ChurchTools an ihrer Gruppe ein neues Feld „Stamm“ (Auswahl mit „Adler“ und „Füchse“) und ein Feld „Zeltnummer“ (Zahl).

**Das muss passieren:** Eure eigenen Felder lassen sich in allen Listen als Spalte wählen. Ohne Haken sieht alles aus wie vorher, und die
Erweiterung ändert an den Feldern nichts.

1. Den Bereich „Anmeldungen“ öffnen, **Je Person**: Die Tabelle sieht aus wie vorher, „Stamm“ ist nicht zu sehen.
2. In ChurchTools zwei Personen einen Stamm und eine Zeltnummer geben, die dritte leer lassen. In der Erweiterung **Neu laden**.
3. **⋯ → Spalten:** Ganz unten unter „Ausgeblendet“ stehen „Stamm“ und „Zeltnummer“. „Betrag“, „Aufschlüsselung“ und „Anmelde-Schlüssel“
   stehen dort nicht noch einmal. Beide anhaken, **Übernehmen**: Die Werte stehen in der Tabelle, bei der dritten Person ein Strich.
4. Nach „Stamm“ sortieren, dann über den Trichter nach „Adler“ filtern: Nur diese Personen bleiben. **Als Ansicht speichern**, Seite neu
   laden, Ansicht öffnen: Filter und Spalten sind noch da.
5. **⋯ → Druckliste:** In der Gruppe „Eigene Felder aus ChurchTools“ „Stamm“ anhaken. Vorschau und PDF zeigen die Spalte, unten steht je
   Stamm die Zahl.
6. Auf eine Person klicken: Im Fenster steht „Stamm“ bei ihr, bei der Person ohne Stamm steht nichts davon.
7. In ChurchTools „Stamm“ in „Stammeseinteilung“ umbenennen, neu laden: Die Spalte ist noch da und heißt jetzt so.
8. In ChurchTools „Zeltnummer“ löschen, neu laden: Die Spalte ist weg, sonst ändert sich nichts.
9. Im Formular eine Frage ändern und speichern, danach in ChurchTools nachsehen: „Stammeseinteilung“ und die Werte sind unverändert.
10. Die Veranstaltung kopieren („Wie eine frühere Veranstaltung“): Das Feld ist in der Kopie da, die Werte nicht. Die Spalte dort einmal
    neu anhaken.
11. Mit einem Konto, das die Felder der Gruppe nicht sehen darf: Die Liste steht da, nur ohne diese Spalten.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/anmeldung/eigeneFelder.ts`, `shared/anmeldung/tabelle.ts`, `shared/anmeldung/tabellenFilter.ts`, `shared/anmeldung/druckliste.ts`, `shared/anmeldung/ansichten.ts`, `shared/anmeldung/felder.ts`, `anmeldungen/src/AnmeldungenReiter.tsx`, `anmeldungen/src/DrucklisteFenster.tsx`, `anmeldungen/src/AnmeldungAnsehen.tsx`, `anmeldungen/src/mitglieder.ts`
- **Automatisiert:** ja für die Regeln – `eigeneFelder.test.ts` (welche Felder, alle Feldarten, Vorgabe, Filter, Speichern, Umbenennen und Löschen), `felder.test.ts` (gleicher Name beim Kopieren), `AnmeldungenReiter.eigeneFelder.test.tsx`, `mitglieder.test.ts` (403 und vorübergehender Fehler). Von Hand bleibt das echte ChurchTools (Schritte 7 bis 11)
- **Historie:** neu am 30.12.2026 (H2)

</details>

### TF-ANM-41 · Listen als Excel-Datei

**Das brauchst du:** Eine Veranstaltung (**nie live**), die etwas kostet, mit mehreren Anmeldungen, eine davon auf der Warteliste. Eine Person
hat als Bemerkung `=1+1` eingetragen und eine Telefonnummer mit führender Null. Excel am Rechner, dazu ein iPhone oder iPad.

**Das muss passieren:** Die Datei öffnet sich ohne Warnung und zeigt dasselbe wie die Liste. Zahlen lassen sich summieren, Texte bleiben
genau so, wie sie eingegeben wurden.

1. **⋯ → Druckliste**, Spalten „Alter“, „Geburtsdatum“, „Telefon“ und „Bemerkungen“ anhaken, unter „Datei“ **Excel**, **Herunterladen**.
2. In Excel öffnen: keine Reparatur-Meldung. Die Kopfzeile ist fett, bleibt beim Scrollen stehen und hat Filterknöpfe.
3. Die Telefonnummer beginnt mit 0. Bei der Bemerkung steht `=1+1`, nicht 2 – auch nach Doppelklick in die Zelle und Enter.
4. Alter und Geburtsdatum stehen rechts in der Zelle; nach Geburtsdatum sortieren geht. Summe und Stand bleiben dabei unten.
5. Zurück in der Druckliste **Auch Warteliste** wählen und noch einmal herunterladen: Es gibt die Spalte „Abschnitt“ mit „Warteliste“.
6. Die Liste „Zahlungen“ als Excel: Die Beträge lassen sich mit SUMME zusammenzählen.
7. In der Tabelle **Je Person** wählen, eine Spalte ausblenden, filtern und sortieren, dann **⋯ → Als Excel herunterladen**: Spalten, Zeilen und
   Reihenfolge sind dieselben, unten steht der Filter.
8. Dasselbe in den Reitern „Warteliste“ und „Abgesagt“.
9. Am iPhone oder iPad: Druckliste → Excel → **Teilen …** öffnet das Teilen-Menü mit der Datei, **Herunterladen** legt sie in „Dateien“ ab. Sie
   lässt sich in Numbers öffnen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dateien/excel.ts`, `shared/anmeldung/excelListe.ts`, `shared/anmeldung/zellTexte.ts`, `ui/teilen/excel.ts`, `anmeldungen/src/DrucklisteFenster.tsx`, `anmeldungen/src/AnmeldungenReiter.tsx`
- **Automatisiert:** ja für Inhalt und Aufbau der Datei – `excel.test.ts` (beide), `excelListe.test.ts`, `AnmeldungenReiter.excel.test.tsx`. Von Hand bleiben das Öffnen in Excel und Numbers und das Teilen am iPhone und iPad
- **Historie:** neu am 30.12.2026 (H2)

</details>

### TF-ANM-42 · Zahlungen beim Nachrücken und Absagen

**Das brauchst du:** Das aktuelle Paket in der Test-Instanz (**nie live**), eine Wegwerf-Veranstaltung mit Warteliste und einem festen Preis je Person,
zum Beispiel 6 €, und eine Anmeldung mit zwei erfundenen Kindern. Mails nur an eine eigene Adresse.

**Das muss passieren:** Wer nachrückt, zahlt nur den eigenen Betrag. Sagt die erste Person ab, bleiben Betrag und „bezahlt“ der anderen erhalten.

1. Kind A hat einen Platz, Kind B wartet. Bei A über **Betrag ändern** 3 € eintragen.
2. B **nachrücken lassen**: Die Rückfrage nennt für B 6 €, nicht 9 €. Danach meldet die **Nachprüfung** zu dieser Anmeldung nichts.
3. Bei B **bezahlt** eintragen, bei A nicht.
4. A **absagen**: Danach stehen bei B 6 € und weiter „bezahlt“, mit Tag und Zahlart. Kontakt und Unterschrift sind bei B.
5. **Rückgängig**: A ist wieder da mit 3 € „offen“, B hat wieder die eigene Zahlung mit 6 € „bezahlt“.
6. Neue Anmeldung mit zwei Kindern, A mit Platz und bezahlt, B wartet. A absagen, danach B nachrücken lassen: Bei B stehen 6 € und „offen“.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/bewegung.ts`, `shared/anmeldung/zahlung.ts`, `shared/anmeldung/nachpruefung.ts`, `anmeldungen/src/bewegung.ts`, `anmeldungen/src/AnmeldungAktion.tsx`
- **Automatisiert:** ja – `shared/anmeldung/bewegung.test.ts` (Nachlass, Geschwisterrabatt, alle Kombinationen bezahlt/offen, Teilbetrag), `anmeldungen/src/bewegung.test.ts` (Schreiben und Rückgängig), `AnmeldungAktion.test.tsx` (Hinweis im Fenster). Von Hand bleibt, dass ChurchTools „bezahlt“ beim Rückgängig wieder annimmt
- **Historie:** neu am 30.12.2026

</details>

### TF-ANM-43 · Kein Platz frei: erst die Grenze anheben, Familie auf einmal nachrücken

**Das brauchst du:** Das aktuelle Paket in der Test-Instanz (**nie live**), eine Wegwerf-Veranstaltung mit Warteliste und 2 Plätzen, begrenzt nach
**Personen**, und ChurchTools in einem zweiten Fenster. Zwei erfundene Personen mit Platz, dazu eine Familie mit drei Personen auf der Warteliste.
Mails nur an eine eigene Adresse.

**Das muss passieren:** Ist es voll, bekommt niemand einen Platz, bevor die Grenze angehoben ist. Eine Familie rückt mit einer Rückfrage zusammen nach.

1. Bei einer Person der Familie **Nachrücken lassen**: „Kein Platz frei (2 von 2 belegt). Grenze von 2 auf 3 Plätze anheben?“ **Abbrechen**: Es bleibt
   „2 von 2“, auch in ChurchTools.
2. Im selben Fenster **Alle 3 nachrücken lassen**: Die Frage nennt „von 2 auf 5“ und einen Betrag für alle. **Ja, anheben und nachrücken**: „5 von 5“,
   in ChurchTools steht die Teilnehmerzahl 5 und alle drei sind aktiv. Der Betrag steht einmal bei der ersten Person.
3. Sind keine Mails eingerichtet: **Mail schreiben** öffnet eine Mail für alle drei. Sind sie eingerichtet: Es kommt je Person eine Bestätigung.
4. **Von Hand** jemanden anmelden: Vorgewählt ist „Nein, Warteliste“. Mit **Ja, anheben** und **Anmelden** steht „6 von 6“. **Rückgängig**: wieder „5 von 5“,
   auch in ChurchTools.
5. Schritt 4 mit **Person dazu** im Fenster einer Anmeldung und mit **Zurückholen** (vorher jemanden absagen und mit einer anderen Person auffüllen).
6. Noch einmal **Von Hand** mit „Ja, anheben“. Danach in der Karte „Anmeldung“ die Plätze auf 9 stellen, dann **Rückgängig**: Die 9 bleibt.
7. Die Warteliste ausschalten und bei voller Veranstaltung **Von Hand** öffnen: „Anmelden“ ist gesperrt, bis du „Ja, anheben“ wählst.
8. Auf **Anmeldungen** umstellen (Grenze gleich der jetzigen Zahl) und die Schritte 1, 2 und 4 wiederholen: Die Familie zählt als **eine** Anmeldung.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/begrenzung.ts`, `shared/anmeldung/bewegung.ts`, `shared/anmeldung/vonHand.ts`, `anmeldungen/src/grenzeAnheben.ts`, `anmeldungen/src/bewegung.ts`, `anmeldungen/src/vonHand.ts`, `anmeldungen/src/PlatzWahl.tsx`, `anmeldungen/src/usePlatz.ts`, `anmeldungen/src/nachgerueckt.ts`, `anmeldungen/src/AnmeldungAktion.tsx`
- **Automatisiert:** ja – `grenzeAnheben.test.ts` (jeder Weg mit beiden Begrenzungen: Reihenfolge, Fehler beim Anheben, fehlendes Recht, inzwischen voll, Rückgängig; Familie mit Abbruch), `begrenzung.test.ts`, `shared/anmeldung/bewegung.test.ts` (Beträge), `AnmeldungenReiter.test.tsx` (die Fragen in allen vier Fenstern). Von Hand bleibt das Zusammenspiel mit dem echten ChurchTools und die Mails
- **Historie:** neu am 30.12.2026 (Alwin: „Erst wenn die Grenze angehoben wurde, können weitere zugelassen werden“)

</details>

### TF-ANM-44 · Absagen, wenn der Betrag von Hand geändert ist

**Das brauchst du:** Das aktuelle Paket in der Test-Instanz (**nie live**), eine Wegwerf-Veranstaltung mit einem festen Preis je Person, zum Beispiel 6 €,
und eine Anmeldung mit zwei erfundenen Kindern, beide mit Platz (12 €). Mails nur an eine eigene Adresse.

**Das muss passieren:** Das Fenster fragt nach dem Nachlass und zeigt vorher, was danach zu zahlen ist. Kein Nachlass wird stillschweigend nachgefordert.

1. **Betrag ändern** auf 8 €. Bei Kind B **Absagen**: „Ihr hattet 4,00 € Nachlass gegeben.“ Vorgewählt ist „Behalten: 2,00 €“, daneben „Ohne Nachlass: 6,00 €“.
   Beim Umschalten ändert sich der Betrag darunter mit.
2. Mit „Behalten“ absagen: Zu zahlen sind 2 €. Die Aufschlüsselung nennt „Nachlass 4,00 € bleibt“. Die **Nachprüfung** meldet nichts.
3. **Rückgängig**: wieder 8 €, auch in ChurchTools.
4. Noch einmal mit „Ohne Nachlass“: 6 €. **Rückgängig**: wieder 8 €.
5. 8 € als **bezahlt** eintragen und Schritt 1 wiederholen: Bei „Behalten“ steht 6 € zurückzahlen, bei „Ohne Nachlass“ 2 €.
6. **Betrag ändern** auf 2 €, **bezahlt**, dann mit „Ohne Nachlass“ absagen: 6 € und wieder „offen“, die Aufschlüsselung nennt die bezahlten 2 €.
   **Rückgängig**: 2 € und „bezahlt“, mit Tag und Zahlart.
7. **Betrag ändern** auf 15 €: Das Fenster spricht von „3,00 € mehr“, die Antworten sind 9 € und 6 €.
8. Drei Kinder, eins davon nachgerückt mit eigener Zahlung, dort **Betrag ändern** auf 3 €. Eins der anderen beiden absagen: keine Frage, die Zahlung der
   Anmeldung ist 6 € (nicht 9 €), die eigene bleibt 3 €.
9. Eine Anmeldung ohne geänderten Betrag: Beim Absagen erscheint keine Frage.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/bewegung.ts`, `shared/anmeldung/zahlung.ts`, `anmeldungen/src/bewegung.ts`, `anmeldungen/src/AnmeldungAktion.tsx`, `anmeldungen/src/AnmeldungAnsehen.tsx`
- **Automatisiert:** ja – `shared/anmeldung/bewegung.test.ts` (Nachlass und Aufschlag auf der Anmeldung, auf einer eigenen Zahlung, auf beiden, bezahlt, nie unter 0 €, mehrere Absagen nacheinander), `anmeldungen/src/bewegung.test.ts` (Schreiben und Rückgängig), `AnmeldungAktion.test.tsx` und `AnmeldungenReiter.test.tsx` (Fenster). Von Hand bleibt das Zusammenspiel mit dem echten ChurchTools
- **Historie:** neu am 30.12.2026 (Alwin: beim Absagen fragen)

</details>

### TF-ANM-45 · Angefragte sehen und richtig zählen

**Das brauchst du:** Das aktuelle Paket, das neue Formular und das neue „Anmelden“ in der Test-Instanz (**nie live**) und eine Wegwerf-Veranstaltung mit 10 Plätzen und einem festen
Preis, bei der „Leitung bestätigt jede Anmeldung“ an ist. Drei erfundene Anmeldungen: eine ganz bestätigt, eine
mit zwei Personen, von denen nur eine bestätigt ist, eine ganz angefragt. Mails nur an eine eigene Adresse.

**Das muss passieren:** Angefragte sind überall zu erkennen und stehen nirgends unter denen, die kommen.

1. **Anmeldungen** öffnen: Die Reiter heißen „Bestätigt“ und „Angefragt“. „Bestätigt“ zeigt zwei Anmeldungen, „Angefragt“ auch zwei, mit der Spalte
   „Angefragt am“. Unter der Liste steht, ob Anfragen ihren Platz frei halten.
2. **Je Person**: In „Bestätigt“ stehen nur Personen mit Platz, in „Angefragt“ nur Angefragte.
3. Auf der Startseite und in der Kachel „Plätze“ nachzählen: Halten Anfragen ihren Platz, sind sie in der Zahl enthalten („fest · angefragt“). Sonst steht „dazu … angefragt“.
   Die Zahl stimmt mit der in ChurchTools überein. Danach „Hält eine Anfrage schon einen Platz frei?“ umstellen und noch einmal vergleichen.
4. **Druckliste** und eine eigene Ansicht: keine Angefragten. **Rundmail**: „Alle Anmeldungen“ lässt die reine Anfrage aus, „Angefragt“ gibt es als eigene Wahl
   (nur ansehen, nicht senden).
5. Die halb bestätigte Anmeldung öffnen: „Richtigstellen“, bis dahin kein „Absagen“ und kein „Person dazu“. Die **Nachprüfung** sagt, dass der Betrag noch für die
   ganze Anmeldung gilt.
6. Die ganz angefragte Anmeldung öffnen: „angefragt am …“, kein „Als bezahlt markieren“.
7. In ChurchTools die offene Person bestätigen, neu laden: Der Hinweis ist weg, alle Knöpfe sind da.
8. Eine Veranstaltung **ohne** Bestätigen öffnen: Alles sieht aus wie vorher („Alle“, kein „Angefragt“).

**Der Schalter** (Vorbereiten, Karte „Anmeldung“):

9. In einer freigegebenen Veranstaltung mit zwei Angemeldeten einschalten: „Ja“ ist vorgewählt, es steht da, was vorher neu hochgeladen sein muss. Speichern. In ChurchTools gibt es die
   Abläufe „Anmeldungen: Anfrage“ und „Anmeldungen: Absage“, die zwei sind weiter dabei und haben keine Mail bekommen. Die Karte „Anmeldung“ zeigt die neue Zeile „Bestätigen“.
10. Mehr Anfragen annehmen, als Plätze frei sind („Nein“ gewählt), dann auf „Ja“: Das Fenster nennt vorher „… von … Plätzen“ und die Warteliste. Nach dem Speichern stimmt die Zahl mit ChurchTools überein.
11. Zurück auf „Nein“, während jemand wartet: Das Fenster sagt, dass zuerst nachgerückt werden soll.
12. Dasselbe mit „höchstens … Anmeldungen“: Nach dem Speichern passt die Sperre in ChurchTools zur neuen Zählweise.
13. Ausschalten, solange Anfragen offen sind: Sie bleiben offen und lassen sich noch bestätigen. Eine neue Anmeldung ist sofort fest.
14. Nach dem Ein- und nach dem Ausschalten je einmal **Rückgängig**: In ChurchTools steht wieder der alte Stand.
15. Eine Kopie („wie eine frühere“) und eine eigene Vorlage anlegen: Beide haben Schalter und Zählweise. Nach dem Freigeben der Kopie gibt es alle vier Abläufe.
16. Ohne das Recht „Routinen verwalten“: Einschalten und Freigeben sagen, welches Recht fehlt, und ändern nichts.
17. In ChurchTools den Ablauf „Anmeldungen: Anfrage“ löschen: Karte „Mails“ und Startseite melden es, „Jetzt einrichten“ legt ihn wieder an.
18. Umlegen und beim Speichern der Plätze die Verbindung trennen: Das Fenster sagt, dass das Bestätigen schon umgestellt ist. Zurückstellen und speichern: In ChurchTools steht wieder der alte Stand.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/anfragen.ts`, `shared/anmeldung/mitgliederstand.ts`, `shared/anmeldung/listenZahlen.ts`, `shared/anmeldung/uebersicht.ts`, `shared/anmeldung/nachpruefung.ts`, `anmeldungen/src/listenAnsicht.ts`, `anmeldungen/src/AnmeldungenReiter.tsx`, `anmeldungen/src/AnmeldungAnsehen.tsx`, `anmeldungen/src/Einstieg.tsx`, `anmeldungen/src/AnfrageWahl.tsx`, `anmeldungen/src/anfrageSchalter.ts`, `anmeldungen/src/anfrageRegel.ts`, `shared/anmeldung/vorlagenAblage.ts`
- **Automatisiert:** ja – `shared/anmeldung/anfragen.test.ts` (Regel, Zählen mit beiden Einstellungen, Betrag, Listen), `AnmeldungenReiter.angefragt.test.tsx` (Reiter, Druckliste, Excel, Rundmail, gesperrte Knöpfe), `listenAnsicht.test.ts`, `Einstieg.test.tsx`, `begrenzungNachziehen.test.ts`, `einrichten.test.ts`; der Schalter in `AnfrageWahl.test.tsx`, `AnfrageWahl.halb.test.tsx` (Schritt 18), `anfrageSchalter.test.ts`, `anfrageRegel.test.ts`. Von Hand bleibt der Vergleich mit den Zahlen in ChurchTools
- **Historie:** neu am 30.12.2026 (H3, PR 1) · 31.12.2026: Schritte 9–18 zum Schalter (H3, PR 5)

</details>

### TF-ANM-46 · Absage über den Link, wenn die Leitung bestätigt

**Das brauchst du:** Die Veranstaltung aus TF-ANM-45 in der Test-Instanz (**nie live**) und den Link „Deine Anmeldung“ aus der Mail einer angefragten und einer
bestätigten erfundenen Person.

**Das muss passieren:** Wer über den Link absagt, ist in der Erweiterung sofort abgesagt, auch wenn ChurchTools die Person erst zum Löschen vormerkt.

1. Mit der angefragten Person über den Link absagen und **Anmeldungen** neu laden: Sie steht unter „Abgesagt“ mit dem heutigen Tag und „Anfrage selbst
   zurückgezogen“, nicht mehr unter „Angefragt“. Ihr Platz ist frei.
2. Mit der bestätigten Person absagen: „selbst abgesagt“, nicht mehr unter „Bestätigt“.
3. In ChurchTools die vorgemerkte Person ganz entfernen, neu laden: Unter „Abgesagt“ bleiben derselbe Tag und „selbst“.
4. Eine noch vorgemerkte Person **Zurückholen**: Das klappt, sie hat wieder einen Platz und ihre alten Antworten.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/anmeldung/mitgliederstand.ts`, `anmeldungen/src/anmeldungText.ts`, `anmeldungen/src/vonHand.ts`, `anmeldungen/src/ZurueckFenster.tsx`
- **Automatisiert:** ja – `shared/anmeldung/anfragen.test.ts` (vorgemerkt, entfernt, Verlauf nicht lesbar), `vonHand.test.ts` (Wieder-Aufnehmen), `AnmeldungenReiter.angefragt.test.tsx`. Von Hand bleibt der Weg über den echten Link
- **Historie:** neu am 30.12.2026 (H3, PR 1)

</details>

### TF-ANM-47 · Formular und „Deine Anmeldung“, wenn die Leitung bestätigt

**Das brauchst du:** Das neue Formular und das neue Paket „Anmelden“ in der Test-Instanz (**nie live**) und die Veranstaltung aus TF-ANM-45 mit Preis, Konto
und Warteliste. Nur erfundene Personen, Mails nur an eine eigene Adresse.

**Das muss passieren:** Niemand liest „angemeldet“ oder „bitte überweise“, solange die Leitung nicht bestätigt hat.

1. Formular öffnen und mit zwei Personen ausfüllen: Über dem Knopf steht „So geht es weiter“, beim Betrag „Bitte noch nicht überweisen“, der Knopf heißt
   „Anfrage abschicken“.
2. Abschicken: „Deine Anfrage ist angekommen“, beide Personen „angefragt“, und die Seite kündigt die Mail zur Anfrage an. In ChurchTools sind beide angefragt, und in der Aufschlüsselung der ersten Person
   steht „Anmeldung vom“ mit dem heutigen Tag. In der Mail ans Team steht „(angefragt)“.
3. „Hält eine Anfrage schon einen Platz frei?“ auf „Nein“, Formular neu laden: Statt freier Plätze steht dort die Gesamtzahl und „Die Leitung entscheidet, wer
   dabei ist.“
4. Alle Plätze belegen, noch einmal anmelden: „Auf die Warteliste“ wie sonst.
5. Mit einer Person anfragen, die es in ChurchTools schon gibt: „Fast geschafft!“. Erst nach dem Link in der Mail ist sie angefragt.
6. Den Link „Deine Anmeldung“ öffnen, einmal angefragt und einmal bestätigt: beide Male „Anfrage oder Anmeldung“, der Satz zur Bestätigung per Mail und „Bitte überweise
   erst, wenn die Bestätigung da ist“. **Zurückziehen** fragt nach, danach steht dort „zurückgezogen“.
7. Über „Anmelden“ mit ChurchTools-Zugang anfragen: dieselben Texte, danach in der Liste „angefragt“.
8. Eine Veranstaltung **ohne** Bestätigen: Formular, Ergebnis und „Deine Anmeldung“ sehen aus wie vorher.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/oeffentlich.ts`, `shared/anmeldung/sendeSchleife.ts`, `shared/anmeldung/senden.ts`, `shared/anmeldung/zahlung.ts`, `shared/anmeldung/mitgliederstand.ts`, `ui/anmeldeformular/Anfrage.tsx`, `ui/anmeldeformular/FormularErgebnis.tsx`, `ui/anmeldeformular/DeineAnmeldung.tsx`
- **Automatisiert:** ja – `formular/src/anfrage.test.tsx` (vor und nach dem Absenden), `formular/src/abmelden.test.tsx`, `shared/anmeldung/sendeSchleife.test.ts`, `shared/anmeldung/oeffentlich.test.ts`, `shared/anmeldung/anmeldetag.test.ts` (Zeile „Anmeldung vom“ und alle anderen Leser der Aufschlüsselung). Von Hand bleibt der Weg gegen das echte ChurchTools
- **Historie:** neu am 30.12.2026 (H3, PR 2) · 31.12.2026: „Deine Anmeldung“ nennt den Betreff der Bestätigung nicht mehr (H3, PR 4), die Ergebnis-Seite kündigt die Mail an (H3, PR 5)

</details>

### TF-ANM-48 · Mitarbeiter bearbeiten Anmeldungen, richten aber nichts ein

**Das brauchst du:** Test-Instanz (**nie live**), ein Team mit den Rechten aus der Anleitung („Rechte je Team“) und drei Konten: Leitung, Mitarbeiter im Team und
eine Person, die die Veranstaltung nur sehen darf. Eine Veranstaltung mit Preis, zwei Plätzen und Warteliste, eine mit „höchstens 2 Anmeldungen“. Nur erfundene
Personen, Mails nur an eine eigene Adresse.

**Das muss passieren:** Mitarbeiter erledigen alles an den Anmeldungen. Alles, was die Veranstaltung selbst ändert, bleibt bei der Leitung.

1. Als **Mitarbeiter** öffnen: Oben steht „Du kannst die Anmeldungen bearbeiten …“. Unter „Vorbereiten“ gibt es kein „Bearbeiten“, im Reiter „Anmeldungen“ kein „＋ Ansicht“ und
   unter „⋯“ keine „Rundmail“.
2. Eine Zahlung als bezahlt markieren, zurücksetzen, den Betrag ändern, jeweils „Rückgängig“. In ChurchTools nachsehen.
3. Die erste Person einer Familie absagen: Kontakt und Zahlung gehen an die nächste. „Rückgängig“ holt sie zurück.
4. Bei freiem Platz jemanden von der Warteliste nachrücken lassen. Dann „Von Hand“ mit einer Person, die es schon gibt, und „＋ Person dazu“.
5. Alles voll, „Nachrücken lassen“: „Die Grenze anheben kann nur die Leitung der Veranstaltung“, ohne „Ja“. „Von Hand“: Die Person kommt auf die Warteliste, ohne
   Warteliste ist „Anmelden“ gesperrt. In ChurchTools ist die Platzzahl unverändert.
6. „Von Hand“ mit einer **neuen** Person und mit einer Person **ohne Geburtsdatum**: Es klappt, oder die App sagt, welches Recht fehlt. Dann ist niemand halb angemeldet. Das
   Ergebnis notieren, es ist noch nicht gemessen.
7. „Abgesagt“: Dort steht „Hier fehlen Absagen“, nicht „Niemand hat abgesagt“.
8. Die Veranstaltung mit „höchstens 2 Anmeldungen“, voll: Als Mitarbeiter eine Familie absagen, dann „Von Hand“. Die Person kommt zuerst auf die Warteliste und lässt sich von dort nachrücken.
   Danach als **Leitung** öffnen: In ChurchTools stimmt die Platzzahl wieder.
9. Sind die Mails eingerichtet: Beim Nachrücken steht „ChurchTools schickt … die Bestätigung“, und „Mail schreiben“ wird danach nicht angeboten.
10. Als **Leitung**: alles wie bisher, auch „Ja, anheben und nachrücken“.
11. Als Person, die **nur sehen** darf: „Du kannst alles ansehen“, keine Knöpfe an den Anmeldungen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/rechte.ts`, `shared/anmeldung/vonHand.ts`, `anmeldungen/src/AnmeldungenReiter.tsx`, `anmeldungen/src/AnmeldungAnsehen.tsx`, `anmeldungen/src/PlatzWahl.tsx`, `anmeldungen/src/grenzeAnheben.ts`, `anmeldungen/src/VeranstaltungSeite.tsx`, `anmeldungen/src/ReiterHinweise.tsx`, `anmeldungen/src/useBestaetigung.ts`
- **Automatisiert:** ja – `anmeldungen/src/AnmeldungenReiter.mitarbeiter.test.tsx` (einrichten, nur bearbeiten, nur ansehen), `shared/anmeldung/rechte.test.ts`, `anmeldungen/src/Begrenzung.test.tsx`, `anmeldungen/src/grenzeAnheben.test.ts`. Von Hand bleibt, was ChurchTools einem Mitarbeiter wirklich erlaubt
- **Demo:** `?demo=mitarbeiter`
- **Historie:** neu am 31.12.2026

</details>

### TF-ANM-49 · Anfragen bestätigen und ablehnen

**Das brauchst du:** Die Veranstaltung aus TF-ANM-45 in der Test-Instanz (**nie live**), mit Preis, einem Rabatt für Geschwister und eingerichteten Mails. Dazu ein
Konto der Leitung und eines als Mitarbeiter im Team. Mehrere Anfragen mit erfundenen Personen, darunter zwei Familien mit je drei Personen. Mails nur an eine eigene Adresse.

**Das muss passieren:** Es zahlt nur, wer dabei ist. Niemand bekommt einen Platz, bevor die Grenze reicht.

1. **Startseite:** Unter „Offene Anfragen“ steht die Veranstaltung mit der Zahl der Anmeldungen. Ein Tipp öffnet sie.
2. Eine Einzelperson bestätigen. In ChurchTools ist sie aktiv, und die Bestätigung mit Betrag kommt **einmal** an.
3. Familie A, alle drei: Der Betrag ist der vom Absenden. Jede Person bekommt eine Bestätigung, der Betrag steht nur in einer.
4. Familie B: ein Kind abwählen. Der Betrag ändert sich sofort. Nach dem Bestätigen sagt „Mail schreiben“, wer dabei ist, wer noch wartet und für wen der Betrag gilt.
5. Das Kind später bestätigen: „Kommt dazu …“. Es hat eine eigene Zahlung, zusammen ergibt es den Betrag für alle drei. Die **Nachprüfung** meldet nichts.
6. Eine Familie, bei der die **erste** Person offen bleibt: Kontakt, Unterschrift und Betrag stehen danach bei der nächsten und in ChurchTools **nicht mehr** bei der ersten.
7. Alles belegt, dann bestätigen: Das Fenster fragt nach dem Anheben. „Abbrechen“ ändert nichts. Mit „Ja“ steigt zuerst die Platzzahl. Dasselbe mit „höchstens … Anmeldungen“.
8. Als **Mitarbeiter**: Bestätigen und Ablehnen gehen. Reicht der Platz nicht, steht dort, dass die Leitung anheben muss, und die Platzzahl bleibt.
9. Eine Person **ablehnen**: Der Betrag der Übrigen sinkt, es geht keine Mail von selbst raus. „Rückgängig“ macht sie wieder „angefragt“, nicht „bestätigt“.
10. „Alle ablehnen“: Die Anmeldung steht unter „Abgesagt“. Die fertige Absage klingt freundlich und nennt keinen Grund.
11. Eine Person direkt **in ChurchTools** bestätigen, neu laden: „Richtigstellen“ zeigt den alten und den neuen Betrag. Danach sind „Absagen“ und „Person dazu“ da.
12. Eine schon **bezahlte** Anfrage nur zum Teil bestätigen: Das Fenster nennt die Rückzahlung, und die fertige Mail bittet nicht noch einmal ums Überweisen.

**Mail „Anfrage eingegangen“:**

13. Mit zwei Personen anfragen: Jede bekommt sofort „Anfrage eingegangen“ mit Anmelde-Nr. und Link. Betrag und Bankverbindung stehen nicht darin. „Anmeldung bestätigt“ kommt erst beim Bestätigen.
14. Fenster „Mails“, Reiter **Anfrage**: eigenen Betreff und Absatz speichern, neu anfragen. Beides kommt so an, Bestätigung und Warteliste sind unverändert.
15. Eine Anfrage ablehnen, „Rückgängig“: Der Hinweis davor stimmt, die Mail kommt noch einmal.
16. Über den Link absagen: Die Person ist in ChurchTools nach ein paar Sekunden ganz weg und steht bei uns unter „Abgesagt“, nicht unter „vom Team entfernt“.
17. In ChurchTools die Schritte von „Anmeldungen: Anfrage“ ansehen: Mail, warten bis zum Löschdatum, entfernen. Den Termin verschieben und die Veranstaltung öffnen: Der Tag zieht mit.
18. Archivieren und zurückholen: Alle vier Abläufe sind wieder an.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/anmeldung/bestaetigen.ts`, `shared/anmeldung/anfrageMail.ts`, `shared/anmeldung/bewegung.ts`, `anmeldungen/src/bestaetigen.ts`, `anmeldungen/src/bewegung.ts`, `anmeldungen/src/useAnfrage.tsx`, `anmeldungen/src/AnfrageFragen.tsx`, `anmeldungen/src/grenzeAnheben.ts`, `anmeldungen/src/aufmerksamkeitArten.ts`, `shared/anmeldung/ablaeufe.ts`, `anmeldungen/src/ablaeufe.ts`, `anmeldungen/src/MailsFenster.tsx`
- **Automatisiert:** ja – `shared/anmeldung/bestaetigen.test.ts` (jede Zeile der Beispieltabelle), `anmeldungen/src/bestaetigen.test.ts` (Reihenfolge, Abbruch mittendrin, beide Begrenzungen, Ablehnen), `anmeldungen/src/AnmeldungenReiter.bestaetigen.test.tsx`, `shared/anmeldung/anfrageMail.test.ts`; die Mail „Anfrage eingegangen“ und ihre Abläufe in `shared/anmeldung/ablaeufe.test.ts`, `anmeldungen/src/ablaeufe.test.ts`, `anmeldungen/src/MailsFenster.test.tsx`. Von Hand bleibt, was ChurchTools wirklich verschickt, und ob die geleerten Felder dort leer sind (Schritt 6)
- **Demo:** `?demo=anfragen` (Anfragen halten ihren Platz), `?demo=anfragen-nein`
- **Historie:** neu am 31.12.2026 (H3, PR 3) · Schritte 13–18 dazu (H3, PR 4)

</details>

### TF-ANM-50 · Angemeldete in Gruppen einteilen

**Das brauchst du:** Test-Instanz (**nie live**), eine freigegebene Veranstaltung mit mindestens acht erfundenen Personen und zwei Konten: Leitung und
Mitarbeiter im Team. Ein iPad und ein Handy.

**Das muss passieren:** Was gespeichert ist, steht genauso in ChurchTools. Nichts geht still verloren, wenn zwei gleichzeitig einteilen.

1. Als **Leitung**: Anmeldungen → ⋯ → „Einteilen …“ → Neu anfangen, „Kleingruppe“. Mit „+ Gruppe“ zwei Gruppen anlegen, dann „Übernehmen“ und „Speichern“. In
   ChurchTools gibt es bei der Veranstaltung ein neues Auswahlfeld „Kleingruppe“ mit beiden Gruppen.
2. Drei Personen antippen, dann eine Gruppe: Sie sind drin, unten steht „3 Änderungen nicht gespeichert“. „Speichern“, dann in ChurchTools bei einer der Personen
   nachsehen.
3. Eine Gruppe antippen (ohne Auswahl), darin eine Person wählen: „Aus der Gruppe nehmen“. „Rückgängig“ holt sie zurück, „Verwerfen“ fragt vorher.
4. Mit offenen Änderungen auf „Anmeldungen“, auf „Übersicht“ und auf „Zurück“ im Browser tippen: Jedes Mal kommt die Frage „Änderungen speichern?“. „Hier bleiben“ ändert nichts.
5. Mit offenen Änderungen die Seite neu laden: Danach sind sie noch da, weiter ungespeichert.
6. Eine Gruppe umbenennen, eine löschen, in der jemand ist: Das Fenster sagt, wie viele danach keine Gruppe haben. Nach dem Speichern sind alle anderen Zuordnungen noch da.
7. Zwei Geräte: Auf dem ersten eine Person einteilen, noch nicht speichern. Auf dem zweiten dieselbe Person anders einteilen und speichern. Dann auf dem ersten speichern: „Inzwischen
   anders eingeteilt“. Einmal „So lassen“, einmal „Meine“ ausprobieren und in ChurchTools nachsehen.
8. Als **Mitarbeiter**: Personen einteilen und speichern geht. „+ Gruppe“ gibt es nicht, und „Einstellungen …“ → „Gruppen“ sagt, wer das darf.
9. Zweite Veranstaltung mit einem Textfeld „Zimmer“ in ChurchTools, bei einigen ausgefüllt: „Einteilen …“ → „Feld übernehmen“. Die Gruppen und Zuordnungen stimmen, das Textfeld ist unverändert.
10. Am **Handy** und am **iPad**, auch dunkel: Beim Scrollen bleiben Gruppen und Leiste sichtbar, nichts verdeckt „Speichern“.
11. Am **Handy** mit offenen Änderungen jemanden wählen: Unten steht nur „1 gewählt …“. Auswahl aufheben oder zuordnen: Die Leiste mit „Speichern“ ist wieder da, mit allen Änderungen. Die
    letzte Person der Liste lässt sich über die Leiste scrollen. Am iPad stehen beide Leisten übereinander.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `anmeldungen/src/EinteilungReiter.tsx`, `anmeldungen/src/EinteilungBereich.tsx`, `anmeldungen/src/useEinteilung.ts`, `anmeldungen/src/EinteilungEinstellungen.tsx`, `anmeldungen/src/EinteilenFenster.tsx`, `anmeldungen/src/ZusammenstossFenster.tsx`, `anmeldungen/src/useAdressWaechter.ts`, `shared/anmeldung/einteilungSicht.ts`, `shared/anmeldung/einteilungSpeichern.ts`
- **Automatisiert:** ja – `anmeldungen/src/EinteilungReiter.test.tsx`, `anmeldungen/src/useEinteilung.test.ts`, `anmeldungen/src/EinteilungEinstellungen.test.tsx`, `anmeldungen/src/EinteilungBereich.test.tsx`, `anmeldungen/src/useAdressWaechter.test.ts`, `shared/anmeldung/einteilungSicht.test.ts`; in der Demo durchgeklickt. Von Hand bleibt der Weg gegen echtes ChurchTools und auf echten Geräten
- **Demo:** `?demo=einteilung#/v/7700/einteilung`
- **Historie:** neu am 31.12.2026 (H4, PR 3b)

</details>

### TF-ANM-51 · Gruppen: Ziehen, Zusammenbleiben, Suchen

**Das brauchst du:** Test-Instanz (**nie live**), die Veranstaltung aus TF-ANM-50 mit mindestens zwei Gruppen, dazu eine Person auf der Warteliste, eine angefragte und
eine, die abgesagt hat. Das Formular fragt nach der Anrede. Ein iPad, ein Handy und ein zweites Gerät.

**Das muss passieren:** Wer zusammengehört, bleibt zusammen. Ziehen tut dasselbe wie Antippen, und niemand wird aus Versehen verschoben.

1. Am **Rechner** eine Person mit der Maus auf eine Gruppe ziehen: Die Gruppe ist umrandet, nach dem Loslassen ist die Person drin und niemand mehr ausgewählt. Daneben losgelassen ändert sich nichts.
2. Am **iPad** kurz halten, dann ziehen. Wer gleich wischt, scrollt nur. Kein Text wird markiert, kein Menü geht auf.
3. Zwei Personen auswählen und eine davon ziehen: Beide gehen mit, unter dem Finger steht „2 Personen“. Eine Gruppe öffnen und jemanden in eine andere ziehen.
4. Am **Handy** lässt sich nichts ziehen, Antippen geht wie bisher.
5. Drei Personen auswählen, „Gehören zusammen“, speichern, Seite neu laden: Sie stehen im blauen Rahmen. Ein Tipp auf eine wählt alle drei.
6. „Nur … herausnehmen“ nimmt die zuletzt angetippte heraus, „Lösen“ hebt alles auf. Die Gruppen bleiben dabei, wie sie sind.
7. Zwei Personen aus verschiedenen Gruppen über die Suche auswählen, „Gehören zusammen“: Die Frage „In welche Gruppe?“ kommt. Schließen ändert nichts, eine Wahl bringt beide dorthin.
8. In ChurchTools eine der drei in eine andere Gruppe setzen, Seite neu laden: An den Personen steht „nicht bei …“.
9. ⋯ → „Suchen und eingrenzen“: Der Anfang von Vor- oder Nachname findet alle, rechts steht die Gruppe. „Mädchen“ und „Jungen“ zeigen nur, wer noch keine hat. ✕ bringt die Liste zurück.
10. Unter der Liste steht „1 abgesagt, 1 angefragt, 1 auf der Warteliste“. Ein Tipp zeigt Namen für „Abgesagt“ und „Auf der Warteliste“, nicht für Angefragte.
11. Zwei Geräte: Auf dem ersten „Lösen“, noch nicht speichern. Auf dem zweiten bei denselben jemanden herausnehmen und speichern. Dann auf dem ersten speichern: „Inzwischen anders
    eingeteilt“. Einmal „So lassen“, einmal „Meine“ ausprobieren.
12. Am **Handy** mit langen Vornamen: Die Leiste unten braucht höchstens zwei Zeilen und ragt nicht über den Rand.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `anmeldungen/src/EinteilungFlaechen.tsx`, `anmeldungen/src/EinteilungZiehen.tsx`, `anmeldungen/src/EinteilungAuswahl.tsx`, `anmeldungen/src/EinteilungSuche.tsx`, `anmeldungen/src/EinteilungNichtDabei.tsx`, `anmeldungen/src/useEinteilung.ts`, `anmeldungen/src/ZusammenstossFenster.tsx`, `shared/anmeldung/einteilungSicht.ts`, `shared/anmeldung/nichtDabei.ts`
- **Automatisiert:** ja – `anmeldungen/src/EinteilungMehr.test.tsx`, `anmeldungen/src/useEinteilung.test.ts`, `anmeldungen/src/ZusammenstossFenster.test.tsx`, `shared/anmeldung/einteilungSicht.test.ts`, `shared/anmeldung/nichtDabei.test.ts`; in der Demo durchgeklickt, Ziehen dort mit Maus und nachgestelltem Finger. Von Hand bleiben echte Geräte und echtes ChurchTools
- **Demo:** `?demo=einteilung#/v/7700/einteilung`, Schritt 11: `?demo=einteilung-blockstoss#/v/7700/einteilung`
- **Historie:** neu am 01.01.2027 (H4, PR 4a)

</details>

### TF-ANM-52 · Gruppen: Drucken und mehrere Einteilungen

**Das brauchst du:** Test-Instanz (**nie live**), die Veranstaltung aus TF-ANM-50 mit eingeteilten Personen, eine davon aus der Leitung, und mindestens einer Person ohne Gruppe. Ein Drucker, ein iPad und ein
Konto, das nur einteilen darf.

**Das muss passieren:** Auf den Blättern steht genau, was gespeichert ist, und nichts Persönliches außer den Namen. Zwei Einteilungen kommen sich nicht in die Quere.

1. ⋯ → „Drucken …“: „Übersicht“ ist gewählt, die Vorschau zeigt alle Gruppen auf einem Blatt, Nachnamen sind abgekürzt. Darüber steht, wie viele noch keine Gruppe haben.
2. Zwei Kinder mit gleichem Vornamen und gleichem Anfangsbuchstaben sind unterscheidbar („Mia Me.“, „Mia Mü.“).
3. „Je Gruppe ein Blatt“: so viele Seiten wie Gruppen, der Name der Gruppe steht groß darüber. „Mitarbeiter mit drucken“ und „Nachnamen abkürzen“ aus- und einschalten, die Vorschau folgt.
4. Herunterladen und ausdrucken: Alles ist lesbar, nichts abgeschnitten, Umlaute stimmen. Kein Alter, keine Telefonnummer, keine Antworten auf dem Blatt.
5. Am **iPad** „Teilen“ antippen: Das Teilen-Menü geht auf, darin „Drucken“.
6. Jemanden umsetzen, nicht speichern, „Drucken …“: Die Frage „Änderungen speichern?“ kommt. „Hier bleiben“ druckt nicht, „Speichern“ druckt den neuen Stand, „Verwerfen“ den alten.
7. ⋯ → „Weitere Einteilung …“: einen Namen eingeben, anlegen, zwei Gruppen dazu, jemanden einteilen, speichern. Der Name oben ist jetzt ein Umschalter.
8. Zur ersten Einteilung wechseln: Dort ist alles wie vorher. In ChurchTools stehen bei der Person beide Felder.
9. In der zweiten etwas ändern, nicht speichern, oben umschalten: Die Frage kommt. Danach ändern und die Seite neu laden: Man steht wieder in der zweiten, die Änderung ist noch offen.
10. „Feld übernehmen“ in „Weitere Einteilung“ bietet keine Felder an, an denen schon eine Einteilung hängt.
11. Mit dem Konto, das nur einteilen darf: „Drucken …“ geht, „Weitere Einteilung …“ steht nicht im Menü.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `anmeldungen/src/EinteilungDruck.tsx`, `anmeldungen/src/einteilungPdf.ts`, `anmeldungen/src/EinteilungBereich.tsx`, `anmeldungen/src/EinteilungReiter.tsx`, `anmeldungen/src/einteilungsFeld.ts`, `anmeldungen/src/einteilungGemerkt.ts`, `shared/anmeldung/einteilungDruck.ts`
- **Automatisiert:** ja – `anmeldungen/src/EinteilungDruck.test.tsx`, `anmeldungen/src/einteilungPdf.test.ts`, `anmeldungen/src/EinteilungBereich.test.tsx`, `shared/anmeldung/einteilungDruck.test.ts`; in der Demo durchgeklickt, PDFs angesehen. Von Hand bleiben Papier, iPad und echtes ChurchTools
- **Demo:** `?demo=einteilung-zwei#/v/7700/einteilung`
- **Historie:** neu am 01.01.2027 (H4, PR 4b)

</details>

### TF-ANM-53 · Gruppen: Mitarbeiter

**Das brauchst du:** Test-Instanz (**nie live**), eine Veranstaltung, deren Formular jede Person fragt „Ich komme als …“ (Teilnehmer, Mitarbeiter, Küche). Dazu je zwei angemeldete Personen mit
jeder Antwort, eine ohne Antwort und eine aus der Leitung. Ein Handy und ein Konto, das nur einteilen darf.

**Das muss passieren:** Mitarbeiter und Teilnehmer werden getrennt gezählt, und niemand verschwindet still aus der Einteilung oder vom Blatt.

1. ⋯ → „Einteilen …“ → neu anfangen: „Mitarbeiter“ ist schon als Antwort gewählt. Die beiden mit dieser Antwort und die Person aus der Leitung stehen unter „Mitarbeiter“, alle anderen sind Teilnehmer, auch die ohne Antwort.
2. ⋯ → „Einstellungen …“ → „Personen“: „Küche“ dazu anhaken. Die Zahl darunter steigt um zwei. „Übernehmen“, dann steht unten „1 Änderung nicht gespeichert“. „Rückgängig“ nimmt es zurück.
3. Noch einmal anhaken, speichern, Seite neu laden: Die Wahl ist noch da.
4. Unter „Gruppen“ drei Gruppen anlegen, die dritte „Küche“ mit „nur Mitarbeiter“. An der Küche steht „0 Mitarbeiter“ statt „0 von …“, bei den anderen ändert sich die Größe durch sie nicht.
5. Ein Kind in die Küche setzen: An der Gruppe steht „1 passt nicht“, in der geöffneten Gruppe am Kind „nicht „nur Mitarbeiter““. Gesperrt ist nichts.
6. Oben „Alle“ → „Mitarbeiter“: Liste, Zahlen und Gruppen zeigen nur sie. Seite neu laden: Die Ansicht ist noch dieselbe. Eine Veranstaltung ohne Mitarbeiter zeigt trotzdem alle.
7. ⋯ → „Suchen und eingrenzen“: „Mitarbeiter“ und „Küche“ zeigen, wer von ihnen noch keine Gruppe hat.
8. „Drucken …“: „Mitarbeiter mit drucken“ ausschalten. Ihre Namen sind weg, die Küche auch, sobald kein Kind mehr darin steht.
9. In ChurchTools die Antwort „Mitarbeiter“ umbenennen in „Helfer“, Seite neu laden: Dieselben Personen sind weiter Mitarbeiter.
10. In ChurchTools das Feld „Ich komme als …“ löschen, Seite neu laden: Ein Hinweis sagt, dass es die Frage nicht mehr gibt.
11. Eine bestehende Einteilung ohne gewählte Frage öffnen: Niemand wechselt von selbst. Unter „Personen“ steht „Vorschlag: Ich komme als … „Mitarbeiter““ zum Anhaken, gültig erst nach „Speichern“.
12. Mit dem Konto, das nur einteilen darf: „Personen“ lässt sich einstellen, unter „Gruppen“ gibt es nur die Liste.
13. Am **Handy**: Das Fenster „Einstellungen“ und der Kopf ragen nicht über den Rand.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/anmeldung/einteilungMitarbeiter.ts`, `shared/anmeldung/einteilungSicht.ts`, `shared/anmeldung/einteilungDruck.ts`, `anmeldungen/src/EinteilungEinstellungen.tsx`, `anmeldungen/src/EinteilungPersonen.tsx`, `anmeldungen/src/EinteilungGruppen.tsx`, `anmeldungen/src/EinteilungFlaechen.tsx`, `anmeldungen/src/EinteilungKachel.tsx`, `anmeldungen/src/einteilungLaden.ts`, `anmeldungen/src/einteilungAnlegen.ts`
- **Automatisiert:** ja – `shared/anmeldung/einteilungMitarbeiter.test.ts`, `shared/anmeldung/einteilungSicht.test.ts`, `shared/anmeldung/einteilungDruck.test.ts`, `anmeldungen/src/EinteilungMitarbeiter.test.tsx`, `anmeldungen/src/EinteilungEinstellungen.test.tsx`, `anmeldungen/src/einteilungAnlegen.test.ts`; in der Demo durchgeklickt. Von Hand bleiben echtes ChurchTools und echte Geräte
- **Demo:** `?demo=einteilung-mitarbeiter#/v/7700/einteilung`
- **Historie:** neu am 01.01.2027 (H4, PR 5a)

</details>

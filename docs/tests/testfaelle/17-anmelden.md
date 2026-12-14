# Anmelden

Die Erweiterung „Anmelden“ (Kürzel `anmelden`, Paket L der Anmeldungen, Anleitung `docs/betrieb/ANMELDUNGEN.md`). Getestet wird
in der **Test-Instanz**, nie in der Live-Instanz der Gemeinde. Das Paket baut `npm run build -w anmelden` und
`npm run paket -w anmelden`; hochladen unter **Administration → Erweiterungen → Erweiterung hinzufügen** mit dem Kürzel
`anmelden`.

### TF-ANMELDEN-01 · Liste der offenen Veranstaltungen mit „Für wen?“ und Etiketten (L1)

**Das brauchst du:** In der Test-Instanz die Erweiterung **Anmelden** mit dem aktuellen Paket und das Recht „Anmelden sehen“ für
eine Testperson mit Familie (z. B. über „Person simulieren“); mindestens zwei offene Veranstaltungen der Anmeldungen, bei einer ist
eine Person der Familie schon angemeldet; dazu eine für Mitglieder offene Gruppe, die keine Anmeldung der Erweiterung ist.

**Das muss passieren:** Oben steht „Für wen?“ mit den Personen der Familie, darunter „Offene Veranstaltungen“ mit Name, Datum
und Ort. Bei der Veranstaltung mit angemeldeter Person steht ein grünes Etikett „<Vorname>: angemeldet“ (bei nur einer anmeldbaren
Person ohne Vornamen). Die fremde Gruppe fehlt in der Liste. Gibt es gar keine offene Veranstaltung, steht dort „Gerade ist nichts
offen – über einen Anmelde-Link geht es wie bisher.“ In L2 hat jede Zeile den Knopf „Anmelden“ (TF-ANMELDEN-02).

1. Als Testperson im Menü auf **Anmelden**: „Hallo …“, „Für wen?“, die Liste.
2. Die Etiketten mit dem Stand in ChurchTools vergleichen (Anmeldung offen oder angefragt).
3. Das Handy-Format (375 px) prüfen: nichts läuft über den Rand, die Etiketten umbrechen unter den Namen.
4. Eine Person ohne das Recht öffnet die Seite: ChurchTools sperrt sie, die Erweiterung zeigt nichts.
5. Netz kurz trennen und neu laden: Meldung mit **Erneut versuchen**, nicht „Gerade ist nichts offen“.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `anmelden/src/App.tsx`, `anmelden/src/laden.ts`, `shared/anmeldung/offene.ts`, `shared/anmeldung/oeffentlich.ts`
- **Automatisiert:** teilweise – `shared/anmeldung/offene.test.ts`, `anmelden/src/laden.test.ts`, `anmelden/src/App.test.tsx` (Filter, Etiketten, leerer Zustand, Fehler); die Antworten von ChurchTools für eine Person ohne Sonderrechte nur in der Test-Instanz
- **Historie:** neu mit L1 (11.12.2026)

</details>

### TF-ANMELDEN-02 · Anmelden im Fenster mit der Familie (L2)

**Das brauchst du:** Wie bei TF-ANMELDEN-01; die Veranstaltung hat Fragen und einen Preis, eine Person der Familie ist schon
angemeldet. **Nur Test-Instanz – es wird wirklich angemeldet** (und es gehen Mails an die Adressen der Testpersonen).

**Das muss passieren:** Zeile mit **Anmelden** → Fenster mit Name und Datum, den Personen zum Anhaken (die schon Angemeldete grau mit
Etikett), dem Kontakt aus dem Profil. **Weiter** zeigt die Fragen je gewählter Person ohne Namensfelder, mit Preisen und
Datenschutz, unten den Hinweis „Jemand fehlt?“ mit dem Link. **Verbindlich anmelden** zeigt die Ergebnis-Seite; nach **Schließen**
steht in der Liste das Etikett. Eine Veranstaltung, bei der alle dabei sind, hat keinen Knopf. Vergangene Veranstaltungen fehlen.

1. Auf **Anmelden** klicken; zwei Personen anhaken, **Weiter**.
2. Fragen beantworten, Datenschutz anhaken, **Verbindlich anmelden**.
3. In ChurchTools in der Gruppe nachsehen: beide Personen drin (oder auf der Warteliste), Angaben je Person richtig, **Name und
   Geburtstag der Person unverändert**.
4. Bei einer vollen Gruppe mit Warteliste: Hinweis „Alle Plätze sind belegt“, Ergebnis „Warteliste“.
5. Netz trennen und abschicken: Meldung „bitte noch einmal versuchen“, die Eingaben stehen noch, nie „angemeldet“. Nur wenn das
   Netz **nach dem Absenden** wegfällt (oder ChurchTools nicht rechtzeitig antwortet, 502–504), heißt es stattdessen „ChurchTools hat nicht
   rechtzeitig geantwortet – vielleicht ist die Anmeldung trotzdem angekommen. Bitte schau erst in dein E-Mail-Postfach …“ (L6, F4); steht die
   Person dann in ChurchTools schon in der Gruppe, zeigt die Ergebnis-Seite sie als angemeldet.
   5a. **Personenliste (L6, F5):** Liefert ChurchTools in der Antwort auf das Formular keine Personenliste, wird nichts geschickt
   („ChurchTools hat die Personen nicht mitgeliefert – bitte die Seite neu laden“); keiner Person wird still die Adresse der angemeldeten
   Person eingesetzt. (Nur in der Test-Instanz nachzustellen, wenn es dort je vorkommt.)
6. Handy-Format (375 px): das Fenster füllt den Bildschirm, nur ein gefüllter Knopf je Ansicht.
7. Eine Person ohne Leserecht auf „Anmeldungen“: der Hinweis steht ohne Link (erwartet).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `anmelden/src/AnmeldeFenster.tsx`, `anmelden/src/senden.ts`, `shared/anmeldung/sendeSchleife.ts`, `shared/anmeldung/senden.ts`, `shared/anmeldung/offene.ts`, `ui/anmeldeformular/AnmeldeFormular.tsx`
- **Automatisiert:** teilweise – `sendeSchleife.test.ts` (Zugang anonym/login, Fehlerzweige, „unklar“ samt Nachsehen, Liste fehlt), `anmelden/src/senden.test.ts` (welcher Fehler „unklar“ heißt), `AnmeldeFormular.login.test.tsx`, `AnmeldeFenster.test.tsx`, `offene.test.ts` (E111); ob ChurchTools Name, Geburtstag und Abmelde-Link im Login richtig behandelt, nur in der Test-Instanz
- **Historie:** neu mit L2 (11.12.2026); Schritte 5/5a erweitert mit L6 (F4, F5)

</details>

### TF-ANMELDEN-03 · Formular-Adresse und Geburtsdatum für Mitglieder ohne Rechte (L2b)

**Das brauchst du:** Eine Person **ohne** Rechte in „Anmeldungen“ (normales Mitglied) mit Familie; eine Veranstaltung, die **nach L2b
einmal in „Anmeldungen“ gespeichert** wurde, fragt das Geburtsdatum und hat im Feld „Link zur Anmeldung“ Platz. **Nur Test-Instanz –
es wird wirklich angemeldet.**

**Das muss passieren:** Im Fenster steht unten bei „Jemand fehlt?“ der **Anmelde-Link** (mit Adresse). Das Geburtsdatum ist bei der
eigenen Person und bei Kindern, die ChurchTools mit Geburtstag nennt, schon eingetragen (änderbar), sonst leer. Die
Bestätigungsmail enthält den Link **„Deine Anmeldung“**. Eine Veranstaltung, die noch nicht neu gespeichert wurde, hat keinen Link
(erwartet).

1. Als Mitglied ohne Rechte **Anmelden** öffnen, Person(en) anhaken, **Weiter**.
2. „Jemand fehlt?“ → Link vorhanden, öffnet das öffentliche Formular dieser Veranstaltung.
3. Geburtsdatum prüfen (Ich/Kind vorbelegt, sonst leer), eines ändern, **Verbindlich anmelden**.
4. In der Mail: Link „Deine Anmeldung“; in ChurchTools: die geänderte Angabe richtig, der Geburtstag der Person nicht verfälscht.
5. In „Anmeldungen“ eine Veranstaltung ändern und speichern: In ChurchTools „Infos“ ändert sich nichts Sichtbares.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `anmeldungen/src/einrichten.ts`, `shared/anmeldung/formular.ts`, `anmelden/src/laden.ts`, `anmelden/src/AnmeldeFenster.tsx`, `ui/anmeldeformular/daten.ts`, `shared/anmeldung/offene.ts`
- **Automatisiert:** teilweise – `einrichten.test.ts` (alle Schreibwege, Aussetzer), `formular.test.ts` (Lesen), `laden.test.ts`, `AnmeldeFenster.test.tsx`, `AnmeldeFormular.login.test.tsx`, `offene.test.ts`; ob ChurchTools `birthday` in `formData` für Kinder liefert, nur in der Test-Instanz
- **Historie:** neu mit L2b (11.12.2026)

</details>

### TF-ANMELDEN-04 · Sortieren nach „Für wen?“ und grau im Fenster (L3)

**Das brauchst du:** In der Test-Instanz eine Testperson mit Familie (z. B. Frau mit Sohn), Zugriff auf „Anmelden“; vier
Veranstaltungen, jede vorher in „Anmeldungen“ gespeichert: eine mit Zielgruppe **Frauen**, eine mit einer **Altersgruppe 0-12** (die
ein Admin einmal in ChurchTools unter den Stammdaten der Gruppen anlegt), eine mit Zielgruppe **Männer** und eine **ohne Angabe**
(TF-ANM-18 stellt sie ein). **Nur Test-Instanz.**

**Das muss passieren:** Oben stehen die Veranstaltungen, die zu mindestens einer Person der Familie passen – die Frauen-Veranstaltung
mit „passt für …“ (nur die Frau), die mit Altersgruppe 0-12 mit dem Kind (wenn ChurchTools dessen Geburtstag nennt; sonst für alle
Kinder), die ohne Angabe ohne Etikett. „Männer“ steht zugeklappt unter **Weitere offene Veranstaltungen (1)** und lässt sich dort
anmelden. Im Fenster ist eine Person, die nicht passt, grau mit „passt laut Ausschreibung nicht“ und nicht vorgewählt, aber
anhakbar.

1. Als Testperson **Anmelden** öffnen: Reihenfolge und Etiketten prüfen.
2. **Weitere offene Veranstaltungen** auf- und zuklappen (auch mit der Tastatur: Tab, Enter).
3. Bei der Altersgruppen-Veranstaltung **Anmelden**: die Erwachsene ist grau und nicht vorgewählt; anhaken geht; **Weiter** geht.
4. Nur Veranstaltungen ohne Einschränkung vorhanden: kein Klappbereich.
5. Das Geburtsdatum des Kindes in ChurchTools ändern (vor/nach dem Beginn der Veranstaltung): Das Alter zählt vom **ersten Tag** der
   Veranstaltung, am Geburtstag selbst schon das neue Alter.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/anmeldung/fuerWen.ts`, `shared/anmeldung/offene.ts`, `anmelden/src/VeranstaltungenListe.tsx`, `anmelden/src/AnmeldeFenster.tsx`, `anmelden/src/laden.ts`
- **Automatisiert:** teilweise – `fuerWen.test.ts` (Männer/Frauen, Altersgrenzen am ersten Tag, offene Grenzen, mehrere Gruppen, unbekannt = passt, Sortieren), `App.test.tsx` (Klappbereich), `AnmeldeFenster.test.tsx` (grau, nicht vorgewählt), `laden.test.ts` (Profil); welche Daten ChurchTools zu Kindern liefert, nur in der Test-Instanz
- **Historie:** neu mit L3 (14.12.2026)

</details>

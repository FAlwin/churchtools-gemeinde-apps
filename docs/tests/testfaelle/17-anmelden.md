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
5. Netz trennen und abschicken: Meldung „bitte noch einmal versuchen“, die Eingaben stehen noch, nie „angemeldet“.
6. Handy-Format (375 px): das Fenster füllt den Bildschirm, nur ein gefüllter Knopf je Ansicht.
7. Eine Person ohne Leserecht auf „Anmeldungen“: der Hinweis steht ohne Link (erwartet).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `anmelden/src/AnmeldeFenster.tsx`, `anmelden/src/senden.ts`, `shared/anmeldung/sendeSchleife.ts`, `shared/anmeldung/senden.ts`, `shared/anmeldung/offene.ts`, `ui/anmeldeformular/AnmeldeFormular.tsx`
- **Automatisiert:** teilweise – `sendeSchleife.test.ts` (Zugang anonym/login, Fehlerzweige), `AnmeldeFormular.login.test.tsx`, `AnmeldeFenster.test.tsx`, `offene.test.ts` (E111); ob ChurchTools Name, Geburtstag und Abmelde-Link im Login richtig behandelt, nur in der Test-Instanz
- **Historie:** neu mit L2 (11.12.2026)

</details>

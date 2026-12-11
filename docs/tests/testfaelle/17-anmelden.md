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
offen – über einen Anmelde-Link geht es wie bisher.“ Es gibt noch keinen Knopf zum Anmelden.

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

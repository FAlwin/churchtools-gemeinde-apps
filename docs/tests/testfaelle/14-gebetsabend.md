# Gemeinde-Stream

Die Erweiterung „Gemeinde-Stream“ (früher Gebetsabend; Kürzel `gebetsabend`, Anleitung `docs/betrieb/GEBETSABEND.md`). Getestet wird in der
**Test-Instanz**, nie in der Live-Instanz der Gemeinde. Das Paket baut `npm run build -w gebetsabend` und
`npm run paket -w gebetsabend`; hochladen unter **Administration → Erweiterungen → Stift beim Modul → ZIP-Datei**.

### TF-GEBET-01 · Einrichten legt beide Kategorien an, ohne Recht gibt es nur den Hinweis

**Das brauchst du:** Die Erweiterung frisch installiert (noch nicht eingerichtet), ein Admin-Konto und eine Person ohne
Recht „Kategorien erstellen“ (z. B. über „Person simulieren“).

**Das muss passieren:** Der Admin sieht „noch nicht eingerichtet“ und einen Knopf **Einrichten**. Danach steht die Karte
„Noch keine Übertragung“ mit dem (ausgegrauten) Knopf „Jetzt zuhören“, und unter Administration → Berechtigungen stehen bei der Erweiterung die Kategorien
„Gemeinde-Stream: Zugang“ und „Gemeinde-Stream: Einstellungen“ – jede genau einmal. Eine Person ohne das Recht sieht keinen
Knopf, sondern den Hinweis, sich an die Verwaltung zu wenden.

1. Als Admin im Menü auf **Gemeinde-Stream**: „noch nicht eingerichtet“ und **Einrichten**.
2. **Einrichten** tippen: Der Knopf zeigt „Wird eingerichtet …“, danach „Noch keine Übertragung“.
3. Die Seite neu laden: weiterhin „Noch keine Übertragung“, kein Knopf „Einrichten“.
4. Unter **Administration → Berechtigungen** bei „Gemeinde-Stream“: beide Kategorien, keine doppelt.
5. Eine Person ohne Recht simulieren und die Seite öffnen: kein Knopf, nur der Hinweis. Simulation beenden.
6. Unten auf der Seite steht die Version des hochgeladenen Pakets.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `gebetsabend/src/Einrichtung.tsx`, `gebetsabend/src/einrichten.ts`, `gebetsabend/src/start.ts`, `shared/gebetsabend/einrichten.ts`
- **Automatisiert:** teilweise – `shared/gebetsabend/einrichten.test.ts`, `gebetsabend/src/start.test.ts` (Regeln und Laden); das echte Anlegen und die Rechte-Seite von ChurchTools nur in der Test-Instanz
- **Historie:** neu mit G1 (05.11.2026)

</details>

### TF-GEBET-02 · Zuhören am iPhone: ein Tippen, gesperrt weiter, Neustart und Ende kommen von selbst

**Das brauchst du:** Ein iPhone (Safari) mit Recht an der Erweiterung und einen Laptop, auf dem jemand aus der Technik
die Gemeinde-Stream-Seite offen hat (TF-GEBET-03).

**Das muss passieren:** Ohne Übertragung ist der Knopf aus und geht von selbst an, sobald gestartet ist. Ein Tippen
bringt Bild und Ton; gesperrt läuft der Ton weiter. Wird neu gestartet, verbindet sich der Player selbst neu; wird
beendet, schließt er sich mit „Die Übertragung ist beendet“.

1. Am iPhone im Menü auf **Gemeinde-Stream**: Karte „Noch keine Übertragung“, Knopf grau.
2. Am Laptop **Übertragung starten**: Nach höchstens 20 Sekunden steht „Läuft seit … Uhr“, der Knopf ist blau.
3. **Jetzt zuhören** tippen: Bild und Ton kommen; unter dem Bild „Der Ton kommt an.“. Bleibt das Bild schwarz,
   zeigt es einen Wiedergabe-Knopf; ein Tippen ins Bild startet es (Hinweis darunter).
4. iPhone sperren, 30 Sekunden warten, entsperren: Ton lief weiter, Bild läuft.
5. Am Laptop **Sender neu starten**: Der Player zeigt kurz „Kurz unterbrochen …“ und spielt danach von selbst weiter.
6. Ins Bild tippen: Apples Leiste erscheint. **Vollbild** (zwei Pfeile) → das Bild füllt den ganzen Bildschirm, auch
   quer und auch in der ChurchTools-App vom Home-Bildschirm; X → zurück, Ton läuft weiter. In **Safari** (nicht in der
   App vom Home-Bildschirm) gibt es dort auch **Bild-in-Bild**.
7. Am Laptop **Übertragung beenden**: Nach höchstens 20 Sekunden ist der Player weg, „Die Übertragung ist beendet“.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `gebetsabend/src/Zuhoeren.tsx`, `gebetsabend/src/Zuhoeren.module.scss`, `gebetsabend/src/lesen.ts`, `shared/gebetsabend/zuhoeren.ts`, `shared/gebetsabend/zustand.ts`, `shared/gebetsabend/links.ts`
- **Automatisiert:** teilweise – `gebetsabend/src/Zuhoeren.test.tsx` (Nachfragen mit Fake-Timern, Herkunft, Neustart, Ende, vorübergehender Fehler, Apple-Leiste und Erlaubnisse des Players), `shared/gebetsabend/zuhoeren.test.ts`, `shared/gebetsabend/zustand.test.ts`; Bild, Ton, Sperren, Vollbild und Bild-in-Bild nur am Gerät
- **Historie:** neu mit G2 (05.11.2026); Grundlage Messung S0/S0b/G0; seit G3 startet und beendet die Technik in der Seite

</details>

### TF-GEBET-03 · Technik: starten, Sender in der Seite, neu geladen, beenden, Einstellungen

**Das brauchst du:** Einen Laptop (Chrome) mit einem Konto der Technik (darf „Gemeinde-Stream: Zugang“ und
„Gemeinde-Stream: Einstellungen“ bearbeiten), ein zweites Gerät zum Zuhören und eine Person ohne diese Rechte (z. B. über
„Person simulieren“).

**Das muss passieren:** Die Technik sieht die Karte „Übertragung“. „Übertragung starten“ setzt neue Zugangsdaten und
startet den Sender in der Seite; erst danach meldet die Seite „läuft“. Auf dem Sender-Gerät gibt es kein Zuhören. Nach
dem Neuladen startet der Sender nicht von selbst, „Sender hier starten“ nimmt dieselben Daten. Beenden fragt nach und
trennt alle. Unter „Einstellungen“ lassen sich Kalender und Suchwort ändern; der Termin folgt sofort. Wer nicht zur
Technik gehört, sieht nichts davon.

1. Als Technik auf **Gemeinde-Stream**: am Computer zwei Spalten – links die Karte „Übertragung“ (rechts im Kopf „nur
   Technik“), „Nicht gestartet“, „Bild + Ton“ gewählt; rechts die Zuhören-Karte. Oben die Reiter **Start ·
   Einstellungen** (der Reiter mit demselben Zahnrad wie „System-Einstellungen“ in ChurchTools; am Handy unten in der Leiste).
2. **Übertragung starten**: Der Browser fragt nach Kamera und Mikrofon (beim ersten Mal) – erlauben. Das Kamerabild
   steht in der Karte, darüber „Läuft seit … Uhr · Sender auf diesem Gerät“. Rechts erscheint die Karte „Wer hört zu?“,
   darunter bei der Zuhören-Karte statt „Jetzt zuhören“ der Hinweis, ein anderes Gerät zu nehmen.
3. Am zweiten Gerät zuhören: Bild und Ton kommen (TF-GEBET-02, Schritt 3).
4. Am Laptop die Seite neu laden: „Läuft – der Sender ist auf diesem Gerät nicht aktiv“, kein Kamerabild. Das zweite
   Gerät zeigt „Kurz unterbrochen …“. **Sender hier starten**: Kamerabild wieder da, das zweite Gerät spielt weiter.
5. **Sender neu starten**: Das Kamerabild lädt neu, das zweite Gerät verbindet sich von selbst wieder.
6. **Übertragung beenden** → Rückfrage → **Beenden**: „Nicht gestartet“; am zweiten Gerät nach höchstens 20 Sekunden
   „Die Übertragung ist beendet“.
7. Noch einmal starten: Am zweiten Gerät öffnet „Jetzt zuhören“ die neue Übertragung (neue Zugangsdaten).
8. **Einstellungen**: Kalender und Wort ändern, **Speichern** – der Termin auf der Seite wechselt sofort. Fenster neu öffnen:
   der gespeicherte Stand steht da.
9. „Nur Ton“ wählen und starten: VDO.Ninja zeigt im Sender eine Geräteauswahl – Mikrofon bestätigen; am zweiten Gerät
   kommt nur Ton. Danach beenden.
10. Die Person ohne Rechte simulieren: nur die Karte „Nächste Übertragung“ (volle Breite), keine „Übertragung“, kein
    Reiter „Einstellungen“ (und keine Reiterleiste). Simulation beenden.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `gebetsabend/src/Technik.tsx`, `gebetsabend/src/Technik.module.scss`, `gebetsabend/src/EinstellungenFenster.tsx`, `gebetsabend/src/App.tsx`, `gebetsabend/src/speicher.ts`, `gebetsabend/src/start.ts`, `shared/gebetsabend/technik.ts`, `shared/gebetsabend/ablage.ts`
- **Automatisiert:** teilweise – `gebetsabend/src/Technik.test.tsx` (Starten erst nach Speichern, Konflikt, vorübergehender Fehler, nie von selbst „hier“, neu starten, beenden mit Rückfrage, fremder Neustart stoppt den Sender, mit Fake-Timern), `gebetsabend/src/EinstellungenFenster.test.tsx`, `gebetsabend/src/Zuhoeren.test.tsx` (kein Zuhören auf dem Sender-Gerät), `shared/gebetsabend/ablage.test.ts`, `shared/gebetsabend/technik.test.ts`; Kamera, Mikrofon und echte Übertragung nur in der Test-Instanz
- **Historie:** neu mit G3 (05.11.2026); Entwurf v3 (`gebetsabend-planung/entwurf/gebetsabend-v3.html`); Aufbau B im
  ChurchTools-Look nach Entwurf v4 (05.11.2026, `gebetsabend-v4.html`)

</details>

### TF-GEBET-04 · „Wer hört zu?“: Namen kommen und gehen, neu verbunden einmal, ohne Namen erkennbar

**Das brauchst du:** Den Laptop der Technik mit laufendem Sender (TF-GEBET-03), ein iPhone und ein zweites Gerät mit
Recht an der Erweiterung, dazu den Zuhörer-Link aus der Kategorie „Zugang“ für einen Aufruf ohne ChurchTools.

**Das muss passieren:** Neben dem Sender (am Handy darunter) steht die Karte „Wer hört zu?“ mit der Zahl im Kopf. Wer über ChurchTools zuhört, steht mit Vor- und
Nachnamen und „seit … Uhr“ da und verschwindet beim Aufhören sofort. Eine stille Neuverbindung bleibt eine Zeile. Ein
Aufruf ohne ChurchTools-Namen steht als „Ohne Namen“. Nach „Sender neu starten“ beginnt die Liste leer und füllt sich
von selbst wieder.

1. Am Laptop: Karte „Wer hört zu?“ mit 0, darunter „Noch hört niemand zu.“
2. Am iPhone zuhören: Nach wenigen Sekunden steht der eigene Name mit Kreis (Initialen) und „seit … Uhr“, die Zahl
   ist 1.
3. Am zweiten Gerät zuhören: zwei Namen, alphabetisch, Zahl 2.
4. iPhone sperren und entsperren: Der Name bleibt (höchstens kurz weg), keine zweite Zeile.
5. Am zweiten Gerät „Nicht mehr zuhören“: Der Name ist sofort weg.
6. Den Zuhörer-Link ohne `&label` in einem Browser öffnen: eine Zeile „Ohne Namen“.
7. **Sender neu starten**: Die Liste ist leer und füllt sich wieder, sobald die Zuhörer neu verbunden sind.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `gebetsabend/src/Sender.tsx`, `gebetsabend/src/WerHoertZu.tsx`, `gebetsabend/src/Technik.tsx`, `gebetsabend/src/Technik.module.scss`, `shared/gebetsabend/werHoert.ts`, `shared/gebetsabend/zustand.ts`
- **Automatisiert:** teilweise – `shared/gebetsabend/werHoert.test.ts` (Kommen, Gehen, altes `new-push-connection`, Name, Zusammenfassen je Person, ohne Namen, Zahl, Reihenfolge), `gebetsabend/src/Sender.test.tsx` (nur Meldungen aus dem eigenen iframe von `https://vdo.ninja`), `gebetsabend/src/WerHoertZu.test.tsx` (Zahl, Namen mit Initialen, Geräte, ohne Namen), `gebetsabend/src/Technik.test.tsx` (eigene Karte nur beim Senden, Neustart leert die Liste); echte Verbindungen nur in der Test-Instanz
- **Historie:** neu mit G4 (05.11.2026); Grundlage Messung G0-3

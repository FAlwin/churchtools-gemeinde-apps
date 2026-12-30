# Testkonzept

Schwerpunkt auf **reiner Logik und serverseitigem Verhalten, das man von Hand kaum
vollständig durchprüfen kann**. Die App hat keine eigene DB; UI-Feinheiten werden
zusätzlich manuell (bzw. auf Staging) geprüft. Stand 15.10.2026 (Scroll-Modus #551): **296 Vitest-Dateien** –
**225 im Client-Lauf (2389 Tests, inkl. `ui/`, `shared/` und Dienstplaner/Anmeldungen)** + **71 Server
(835 Tests)** + **21 Playwright-E2E in 14 Dateien**. Die Zahlen sind mit `npm run test` und `npm run test:e2e`
ausgezählt, nicht fortgeschrieben.

## Umfang

| Ebene                                        | Status               | Tool                         | Ort                                           |
| -------------------------------------------- | -------------------- | ---------------------------- | --------------------------------------------- |
| Unit (Client-Logik)                          | aktiv                | Vitest                       | `client/src/**/*.test.ts(x)`                  |
| Client-Hooks/-Komponenten (Interaktionskern) | aktiv                | Vitest (jsdom)               | `client/src/{hooks,components}/**/*.test.tsx` |
| Server-Services/-Controller/-Middleware      | aktiv                | Vitest (ChurchTools gemockt) | `server/src/**/*.test.ts`                     |
| E2E Render-Smoke (ohne Login)                | aktiv (CI-Job `e2e`) | Playwright                   | `e2e/chart-smoke.spec.ts` (`?demo=chart`)     |
| E2E voller Auth-Flow (Login→Sync)            | aktiv (CI-Job `e2e`) | Playwright + CT-Stub         | `e2e/auth-flow.spec.ts` + `e2e/ct-stub.mjs`   |
| E2E Vollbild-Geometrie (#319)                | aktiv (CI-Job `e2e`) | Playwright                   | `e2e/chart-fullscreen.spec.ts`                |
| E2E Tempo-Menü-Geometrie (#145)              | aktiv (CI-Job `e2e`) | Playwright                   | `e2e/chart-tempo.spec.ts`                     |
| E2E Arrangement-Migration (#320)             | aktiv (CI-Job `e2e`) | Playwright                   | `e2e/chart-arrangement-notizen.spec.ts`       |
| E2E Arrangement-Wechsel (#320)               | aktiv (CI-Job `e2e`) | Playwright + CT-Stub         | `e2e/chart-arrangement-wechsel.spec.ts`       |
| E2E Querformat (zwei Seiten nebeneinander)   | aktiv (CI-Job `e2e`) | Playwright                   | `e2e/chart-querformat.spec.ts`                |
| E2E Ablauf: Punkt hinzufügen/löschen         | aktiv (CI-Job `e2e`) | Playwright + CT-Stub         | `e2e/ablauf-hinzufuegen.spec.ts`              |
| E2E Ablauf: Vorlauf vor dem Beginn (#423)    | aktiv (CI-Job `e2e`) | Playwright + CT-Stub         | `e2e/ablauf-vorlauf.spec.ts`                  |
| E2E Ablauf abschließen/öffnen                | aktiv (CI-Job `e2e`) | Playwright + CT-Stub         | `e2e/ablauf-abschliessen.spec.ts`             |
| E2E Rückgängig nach Löschen/Verschieben      | aktiv (CI-Job `e2e`) | Playwright + CT-Stub         | `e2e/ablauf-rueckgaengig.spec.ts`             |
| E2E Lied-Statistik aus ChurchTools           | aktiv (CI-Job `e2e`) | Playwright + CT-Stub         | `e2e/lied-statistik.spec.ts`                  |
| E2E Scroll-Modus und Pedal (#551)            | aktiv (CI-Job `e2e`) | Playwright                   | `e2e/chart-scrollen.spec.ts`                  |
| E2E Rauchtest je Erweiterung (#845)          | aktiv (CI-Job `e2e`) | Playwright                   | `e2e/erweiterungen-rauch.spec.ts` (`?demo`)   |

**Befehle:** `npm test` (alle Vitest), `npm run test:cov` (mit Coverage),
`npm run test:watch` (Watch-Modus, im Client), `npm run test:e2e` (Playwright).
Der Render-Smoke fährt den Dev-Server hoch und lädt `?demo=chart` (mountet die Chart-Ansicht ohne
ChurchTools-Login) → prüft, dass die PDF-Seiten rendern und keine unbehandelte JS-Ausnahme auftritt.

**Rauchtest je Erweiterung (#845):** Anmeldungen, Dienstplaner, Organigramm, Protokolle, Gemeinde-Stream, Anmelden und Website laufen je mit eigenem
Dev-Server auf eigenem Port (528x, Liste in `e2e/erweiterungen.ts`), weil `?demo` nur dort existiert. Je App:
Startseite da, Klasse `ct-extension` gesetzt, ein Hauptweg führt weiter (nur gegen die Demo, keine echte Instanz), kein Seiten- und kein
Konsolenfehler. Das ist das Netz für den Umbau von Ladeschicht und großen Komponenten.

**Auth-Flow (#174):** Dafür laufen drei Prozesse – der ChurchTools-**Stub** (`e2e/ct-stub.mjs`), der
**echte** Server (mit seiner echten Session-, Rechte- und Proxy-Logik, nur auf den Stub gerichtet) und
der Client. Geprüft wird der Weg, der im Gottesdienst zählt: Anmelden → Terminliste (also Login,
Session-Cookie **und** Rechte-Abfrage) → Ablauf mit Lied-Punkt (#200) → Chart (Seitenstrom aus dem
ChordPro der Stub-Datei) → Strich zeichnen → **`PUT /api/annotations/…` mit Status 200**, wobei der
Schlüssel der Grammatik aus #250 folgen muss. Seit der Ablage in ChurchTools (09.10.2026) heißt 200: Der
Server hat das Bild als Personen-Datei in den Stub hochgeladen UND danach in der Dateiliste gefunden
(der Stub kennt dafür Liste, multipart-Upload, Download und Löschen). Dazu: die geführte Einführung erscheint beim ersten
Öffnen, und ohne Anmeldung steht die Anmeldemaske statt einer „Erneut versuchen"-Sackgasse (#186).
Genau in diesem Bereich lagen die teuersten Fehler dieses Projekts – #186, #211, #245, #256.

## Server-Tests (ChurchTools gemockt)

- `services/setlistBuilder` + `getAgendaItems` – Ablauf-Mapping, Uhrzeiten/Dauer, Diff (LIS), Fingerabdruck
- `services/songUsage` – Spieltermine je Lied, Zukunft ausgeschlossen, Caching
- `services/songVerwaltung` – Lieder anlegen/ändern/löschen (#322): Rechte an alter UND neuer Kategorie,
  CCLI-Doppel (das eigene Lied ausgenommen), die halben Durchläufe („Lied da, Arrangement nicht"), und
  dass vor dem Schreiben frisch gelesen wird
- `services/songPayload` – der Lied-`PUT` aus dem Ist-Zustand (#322): **ein Teil-`PUT` löscht in
  ChurchTools die nicht gesendeten Felder** (gemessen), deshalb steht hier der Test auf **Erhalt**;
  dazu „leeren heißt weglassen" und die Pflichtfelder
- **Ablage in ChurchTools** (09.10.2026): `services/personenAblageUmzug.test` (Umzugsregel im Kern:
  ChurchTools gewinnt je Seite und Einstellung – auch ein dort Gelöschtes –, Felder in EINEM
  Schreibvorgang, zu alte „gesehen" ziehen nicht um, ein zweiter Lauf macht weiter),
  `services/ablageUmzug.test` (Lesen während des Umzugs, ein Zoom nimmt die Volume-Seite mit, gelöscht
  bleibt gelöscht, fertig erst nach Prüfung, Abbau nach 90 Tagen, Staging zieht nicht um),
  `services/ctTeilenServer.test` (noch nicht Umgezogene bleiben sichtbar, in ChurchTools ausgeschaltet
  gilt, ohne Erweiterung die Volume-Liste). Gegen eine Personen-Ablage im Speicher
  (`testHilfen/ablageFake.ts`), die wie gemessen nie überschreibt.
- `services/songTextIndex` – Suche im Liedtext (#322): Akkorde fallen **ersatzlos** weg (sonst wird
  „ge[Am]liebt" nicht bei „geliebt" gefunden), fünf gleichzeitige Suchen ergeben **einen** Index-Aufbau,
  eine Drosselung wird gemeldet statt eine halbe Trefferliste ausgeliefert, und in der Sperrfrist wird
  mit altem Index **nicht** neu gebaut (#456). Treffer und Vorschau nur aus der eigenen Liederliste,
  fehlende Lieder werden nachgeladen statt alles neu (#458).
  Dazu die **Vorschau** (#379): Sie **baut den Index nicht** – steht er frisch, kostet sie keinen
  Download, sonst genau **einen** (gezählt im Test). Und sie nimmt das **Original**-ChordPro, auch wenn
  App-Fassungen davor stehen: Das Testmaterial listet sie deshalb absichtlich **vor** dem Original –
  mit dem Original zuerst wäre der Fehler unsichtbar, und genau daran blieb die erste Gegenprobe grün
- `services/gebuendelterLauf` – Bündelung + Sperrfrist teurer org-weiter Läufe (#300): fünf gleichzeitige
  Aufrufe = ein Lauf, Freigabe auch nach einem Fehler, Sperrfrist mit `Retry-After`
- `services/churchtools.ratelimit` – 429 ist eine **Drosselung, kein Serverfehler** (#300), inzwischen an
  allen **drei** Stellen: `ctGet`, Datei-Download und Schreibpfad (`schreibe`)
- `services/seenSetlists` – Altbestand der „gesehen"-Basislinien (nur noch für den Umzug nach ChurchTools)
- `services/capabilitiesCache` + `churchtools(.capabilities)` – Rechte-Cache, CT-Aussetzer überbrücken
- `services/annotations` – Altbestand der Anmerkungen auf dem Volume: lesen, Konto löschen, Lesefehler
  wirft statt „leer" (#273). Die Schreibfunktionen samt Obergrenzen (#139) sind am 12.10.2026 entfallen.
- `controllers/dateiController.filetype` – Datei-Proxy Content-Type-Whitelist (#138)
- `middleware/session` – signiertes Session-Cookie, Ablauf/Format
- `services/userSettings` – Altbestand der Lied-Einstellungen: Schlüssel-Filter (#215, #145 – jede
  erlaubte Einstellung findet ihr Lied), Lesefehler wirft (#273). `putSettings` samt Obergrenzen
  (#195, #213) ist am 12.10.2026 entfallen. Altdaten legen Tests über `server/src/testHilfen/altbestand.ts` an.
- `client/src/services/schreibSchlange` – die gemeinsame Speicher-Warteschlange (#846), Fake-Timer überall:
  Verzögern/Bündeln (`alle` vs. `je-schluessel`), Merker (bleibt stehen, wenn während des Uploads neu geändert),
  jeder Fehlerzweig einzeln (vorübergehend + Wiederholen, offline ohne Dauerfunken, 413, 401, kein Recht),
  Zurücklegen mit `zusammenfuehren`, abgeschaltet liegen lassen, Schutz (wartend/läuft/Merker), Weglegen mit
  `keepalive`. Dazu an den Diensten: Einstellungen in EINEM Upload, Anmerkungen „neuer Strich gewinnt, alter Zoom
  bleibt“ bei Weiterzeichnen während eines scheiternden Uploads. Gegenprobe je Regel; einzig das Timer-Räumen beim
  Weglegen ist nicht beobachtbar (der alte Timer fände eine leere Schlange)
- `shared/ct/sichereAdresse` – die eine Prüfung für Adressen aus Daten (#849): http(s) mit `//` ja, `javascript:`/`data:`/
  `vbscript:` und Verkleidungen (Großschreibung, Leerraum, Tab) nie, `mailto`/`tel` nur auf Wunsch; `adresseInInstanz` gegen
  ähnliche Hosts, anderes Protokoll und `user@host`. Dazu an den Stellen: Lied-Ansicht im Dienstplaner (`javascript:` wird
  kein Link), Formular-Logo (fremder Host → keins), Protokoll-Links (mailto bleibt). Server `apiEingang`: schreibend
  von `same-site`/`cross-site` → 403, `same-origin` und ohne Kopf durch, lesen von überall. Gegenprobe je Teil
- `ui/ct/mitglieder` – Mitgliedschafts-Baustein (#848): anlegen = `PUT` mit `only_add` (auch gegen ein mitgegebenes
  `only_add: false`), ändern = `PATCH` ohne, entfernen = `DELETE`, Meldung bei fehlendem Recht, 404 = `null`, ein
  vorübergehender Fehler wirft. Wächter `ui/design/eineMitgliedschaft`: keine Einzel-Adresse außerhalb des Bausteins
  (mit Erkennungs-Gegenprobe; Listen, Verlauf, Abläufe und Anwesenheit bleiben erlaubt)
- `ui/ct/useLaden` – das eine Laden der Erweiterungen (#845): lädt → fertig, Fehler über `fehlerMeldung` (401 ohne
  „Erneut versuchen“), auch ein Fehler schon beim Aufruf; eine späte Antwort und ein später Fehler zu alten `deps` zählen
  nicht; `null` = `aus` ohne Aufruf; `neu()` fragt noch einmal. Mit `behalten` bleiben fertige Daten beim Neuladen
  stehen – auch bei einem Fehler im Versprechen oder schon beim Aufruf, der dann als `neuFehler` daneben steht; ein
  gelungenes Neuladen nimmt ihn weg; als Funktion behält `behalten(alt)` nur passende Daten; `null` verwirft sie.
  `setze` gilt sofort, ohne neu zu fragen; `setze((alt) => …)` zweimal kurz hintereinander gilt beides, ohne Geladenes
  ändert es nichts. Gegenprobe je Teil (8 + 4 + 1 + 2 + 2).
  Wächter `ui/ct/ladenAufruf`: in allen Erweiterungen (seit Scheibe 3e-2) kein `let aktuell/aktiv = true`
  mehr, mit Erkennungs-Gegenprobe am Hook selbst. Die Prüfregel `exhaustive-deps` sieht `useLaden` mit an
  (`eslint.config.mjs`, Gegenprobe: fehlende Abhängigkeit wird gemeldet, ohne die Einstellung nicht)
- `ui/design/eineZeitzone` – Wächter (#847): keine eigene Zeitzone (`resolvedOptions().timeZone`, `'Europe/Berlin'`),
  kein eigenes „heute“ (`tagAusIso(new Date()…)`, `getFullYear()`), keine Anzeige in Gerätezeit (`Intl.DateTimeFormat`
  / `toLocale…String` ohne `timeZone`) – mit Gegenprobe, dass jede Form erkannt wird, und Ausnahmen, die es geben
  muss, und `Date.parse(`…T00:00:00Z`) + …` (→ `plusTage`). Dazu Tests mit UTC+14 (kein Testgerät hat sie) in
  `shared/ct/zeit`, `absenceDatum`, `blatt`, `mapEvent`, `zeitstempel`, `ctLesen` und `siteConfigApi.extension`;
  der Server-Test `siteConfigController.trim` prüft, dass `/api/site-config` die Zone mitgibt
- `middleware/apiEingang` – Eingang des Servers (#844), echter Mini-Server mit echtem Fehler-Handler: über dem
  Kontingent kommt 429, **bevor** der Rumpf gelesen wird (kaputtes JSON → 429, nicht 400); 2 MB an eine gewöhnliche
  Route und an den Login → 413 mit Meldung, 500 kB gehen durch, 6 MB Anmerkungen und 2 MB Einstellungen gehen durch,
  über 8 MB nicht; kaputtes JSON → 400 ohne Fehlerzeile im Log. Gegenprobe je Teil (Reihenfolge 1, kleine Grenze 2,
  große Routen 2, Fehler-Handler 4 fallende Tests)
- `utils/ipKey` – Rate-Limit-Schlüssel (#146): gleiches /64 ⇒ gleicher Schlüssel, verschiedene /64
  getrennt, IPv4-mapped wie IPv4, Zone-Index, Normalisierung, unparsebar, leer
- `services/buildSong.head` – Kopfangaben aus der ChordPro-Datei (#236): `{title}`/`{artist}`
  schlagen Liedname/Autor aus ChurchTools, ohne sie bleibt der CT-Wert stehen, ein leeres
  `{title: }` ersetzt nichts. Hängt bewusst an `getSongChart` und damit an der **Verdrahtung** in
  `buildSong` – der Fehler war ja nicht `metaValue`, sondern die fehlende Nutzung
- `middleware/session.crypto` – Cookie-Verschlüsselung (#194): das CT-Cookie steht **nicht** im
  Klartext im App-Cookie, Hin- und Rückweg ergeben dasselbe, jedes Setzen erzeugt einen anderen Wert
  (frischer IV), ein manipulierter Wert gilt als KEINE Session. Dazu die drei **Bestandsformate**
  (mit/ohne Konto-ID, nur CT-Cookie) – sie müssen weiter gelesen werden, sonst meldet ein Update alle
  ab. Und `sessionRateKey`: zwei verschieden verschlüsselte Cookies derselben Sitzung ergeben DENSELBEN
  Rate-Limit-Schlüssel – ohne diese Stabilität wäre das Limit nach #194 still wirkungslos gewesen
- `middleware/session.rolling` – rollierende Verlängerung trägt Login-Zeitstempel **und** Konto-ID
  weiter (#152); Altformat ohne ID bleibt nutzbar
- `controllers/siteConfigController.trim` – `GET /api/site-config` liefert unauthentifiziert **keine**
  `musicianGroupIds`/`noteRoles` (auch nicht bei abgelaufener Session), angemeldet die volle Konfig (#152)
- `services/churchtools.filelimit` – Datei-Proxy (#248): die Obergrenze greift bei der
  **angekündigten** Größe (ohne zu laden), bei **fehlender** und bei **lügender** Ankündigung (dort
  zählt der Leser mit); genau an der Grenze ist noch in Ordnung. Dazu die Fehlerbilder: eine
  Zeitüberschreitung wird **504**, ein echter Netzfehler bleibt er selbst, und der Host-Wächter aus
  #199 fragt eine Fremd-URL gar nicht erst an
- `services/ctFetch` – die eine Stelle für ChurchTools-Aufrufe (#489): Zeitüberschreitung wird **504**
  auf JEDEM Weg (Lesen, Schreiben, alte Schnittstelle, CSRF-Token, Anmelden, Datei), je Weg ein Test;
  Abmelden bleibt still; ein anderer Netzfehler bleibt er selbst; 429 beim Schreiben wird Drosselung;
  `isCtOverloaded` erkennt die Zeitüberschreitung beim Datei-Download (der Liedtext-Index lief dort
  vorher weiter); der `errorHandler` macht aus einer Zeitüberschreitung beim Lesen der Antwort 504
  ohne Stacktrace
- `shared/ct/ablaufAnlegen` – Ablauf anlegen (13.10.2026): welche Termine ohne Ablauf erscheinen
  (nur die gewählten Kalender, seit 05.11.2026 ohne Suchwort), nur passende werden gefragt, Bremse wirft den Lauf,
  andere Fehler lassen nur den Termin weg; Anlegen mit Vorlage/Kopie/leer, vorher nachlesen (409 ohne zu
  schreiben), hinterher nachlesen (502). Dazu `AblaufAnlegenFenster` („Vorlage zuerst", Quelle, Fehler im
  Fenster), `Agenda.ohneAblauf` (nie doppelt, Knopf nur mit Recht, ohne Kalender keine Abfrage; Filter: Startwert der
  Gemeinde, Wahl des Geräts gilt vor, ausblenden auch mit Ablauf, ohne Kalender-Recht keine Abfrage),
  `utils/kalenderFilter` (die Regeln des Filters), `setlistController.ohneAblauf` (Kalender aus der Anfrage, Grenze 50)
  und `e2e/ablauf-anlegen.spec.ts` (Filter → Liste → Anlegen über den echten Server, eigener Stub-Admin; der Musiker
  bekommt „auch ohne Ablauf“ nur für seinen Kalender)
- `shared/ct/ablaufNeu` – Ablauf neu aufsetzen (E6-5b, #691), gegen eine Attrappe, die sich wie gemessen verhält
  (neue Punkt-IDs, geteilter Ablauf, `DELETE` löst nur die Verbindung, abgeschlossen → 403): Vorlage/Kopie/leer,
  412 bei jeder Änderung seit der Nachfrage (Punkte, Stempel, Verbindung, weg – ohne Stempel kein Konflikt), 423
  ohne Schreiben, Kopie aus sich selbst/verbundenem Termin, „Erfolg ohne Wirkung“ → 502 (auch bei gleicher Zahl),
  geteilt für alle bzw. nur für diesen Termin, gescheitertes Anlegen nach dem Lösen; Server-Schema lässt den Stand
  aus `standAus` unverändert durch (`setlistController.gesehen.test.ts`). Jeder Teil einzeln gegengeprüft.
  Dazu die Oberfläche (E6-5b-2): `NeuAufsetzen` (gezeigter Stand geht weiter, bei „Weiter“ frisch gelesen, leer ohne
  Nachfrage, geteilt mit zwei Wegen, Fehler → Meldung und neu laden), der Knopf in `useAblaufBearbeiten` (Anleitung
  genau einmal, abgeschlossen → Sperr-Hinweis), `ConfirmDialog` (zweiter Weg, ohne Abbrechen, beschäftigt),
  `TerminAnsicht` und `e2e/ablauf-neu-aufsetzen.spec.ts`. Die Knopf-Höhe im gestapelten Dialog (`flex: none`) sieht
  nur der Browser – dort gefunden und von Hand geprüft.
- `hooks/abfrageSchluessel` – die Abfrage-Schlüssel (#492): Namen wie gespeichert (Literal, bewusst),
  engere Schlüssel liegen unter den weiteren (Erneuern trifft sie), Vorladen und `useSongChart` bzw.
  Offline-Vorrat und `useAgenda` teilen sich den Eintrag, der Offline-Vorrat holt trotzdem frisch
- `services/updateCheck` – Cache-Fenster: Erfolg lang (6 h), Fehler/Offline nur kurz
  (`ERROR_CACHE_MS` 15 min) und danach erneuter Versuch → schützt das GitHub-Rate-Limit (#152)

## Getestete Client-Logik

### `transpose.ts` – Transponieren

- Einfache Dur-/Moll-Akkorde, Suffix-Erhalt (m7, sus4)
- Bass-Akkorde (Root **und** Bass transponiert, z. B. `E/G#`)
- b- vs. #-Schreibweise (`flat`-Flag)
- Optionale Akkorde in Klammern `(E)` (SongSelect-Dialekt)
- Oktav-Umlauf (B → C)
- Robustheit: leere Eingabe, unbekannter Root (deutsche Notation „H")
- `getSemitoneOffset` (aufwärts umwickelnd, Moll-Suffix ignoriert)
- `shiftKey` (Dur/Moll-Erhalt), Tonart-Listen vollständig (12/12)

### `chordpro.ts` – Parser (zwei Dialekte)

- `parseLine`: Text ohne Akkorde, führender Text, Akkord am Zeilenanfang, leere `[]`
- Standard-Dialekt: `start_of/end_of`-Blöcke, Kurzform `{chorus: 2}`,
  Typ-Normalisierung (`pre-chorus` → `pre_chorus`)
- SongSelect-Dialekt: `{comment: …}` → Typableitung, deutsche/englische Labels
- Sonderfälle: impliziter Vers, Metadaten überspringen, leere Abschnitte verwerfen,
  nachlaufende Leerzeilen entfernen
- `parseMetadata`: bekannte Felder lesen, unbekannte ignorieren

### Interaktionskern (Hooks/Komponenten, #141)

- Liedblatt, aus `ChordChart.tsx` herausgelöst (#465): `hooks/useChartOverlay` (welches Fenster offen ist,
  rein über `fensterAnsicht`), `hooks/useWerkzeugSteuerung` (jeder Knopf setzt das Fenster-Feld genau
  EINMAL; Werkzeug des anderen Lieds öffnet erst nach dem Liedwechsel), `hooks/useLokaleUmzuege`
  (Versions-/Arrangement-Umzug läuft, Einstellungen werden danach neu gelesen). Verhalten vorher/nachher
  im Browser verglichen (Demo-Liedblatt, gleiche Klickfolge, gleiches Ergebnis).
- `hooks/usePageDraw` (jsdom): Laden aus localStorage, Text hinzufügen + **Push-Dedup**
  (unveränderter Re-Render pusht nicht erneut), **Undo/Redo** (Text), **Key-Wechsel** lädt die
  jeweilige Seite. Bewusst ohne echtes Canvas (Strich-Persistenz bleibt manuell/Staging).
- `components/Coachmarks`: Schritte durchlaufen (Fertig → onClose), Überspringen, Auto-Ende ohne
  Ziel-Element, Auto-Skip fehlender Schritte.
- **Das eine Suchfeld (#378, zweiter Anlauf 03.09.2026)** – hier liegt das Teure, denn die Quellen kosten
  sehr Unterschiedliches:
  - `ui/lied/useLiedSuche` (jsdom, **Fake-Timer**): **SongSelect fragt von selbst NUR, wenn die Bibliothek
    zum Begriff leer ist** – findet sie etwas, läuft keine CCLI-Anfrage, nur das Angebot steht. Nie unter
    drei Zeichen, nie ohne Lizenz **und** Anlege-Weg (`kannAnlegen`), eine unvollständige CCLI-Nummer nicht
    von selbst (7 Stellen, gemessen) – über das Angebot aber doch. Ein abgeschickter Begriff gilt nur,
    solange er im Feld steht (die Regel, die vorher im Liederheft als `textSuche === query` stand). Fällt
    die Lizenz weg, verschwinden laufende Treffer – abgeleitet, nicht per Effekt (#283). Die Liedtextsuche
    läuft **nie** von selbst, auch nicht bei leerer Bibliothek. **Fake-Timer sind Pflicht:** Mit echten
    erledigt die Entprellung die Arbeit, die der Test der Regel zuschreibt. Und: **Der Startwert ist nicht
    entprellt** (`useEntprellt` gibt ihn sofort weiter) – ein Test, der „vorher leer" am Startwert prüft,
    prüft eine Annahme, die der Hook nicht macht; das ist am 03.09.2026 einmal passiert.
  - `ui/lied/LiedSucheKopf`: ein Platzhalter, die Eingabetaste schickt nur an SongSelect, wenn es den
    Weg gibt, und es gibt **keinen** Umschalter und keinen Such-Knopf mehr (Gegenprobe zur Entscheidung).
  - `ui/lied/SucheAngebot`: zeigt den Text, meldet den Tipp – die Regeln, WANN er erscheint, liegen im
    Hook.
  - `ui/lied/LiedZeile` (04.09.2026): **Zeile öffnet die Vorschau, Plus fügt ein – getrennt.** Ein Tipp
    auf die Zeile darf NICHT einfügen, das Plus NICHT die Vorschau öffnen; ohne `aktion` gibt es kein
    Plus (Liederheft). Genau diese Trennung ist der Grund für zwei Knöpfe.
  - **Verfügbarkeit (#177, 05.09.2026):** Server `services/absences.test` – Marker entscheidet „eigene",
    kein Doppel bei gleichem Zeitraum, jeder eigene Eintrag lässt sich löschen (Marker-Sperre seit 05.09.2026
    weg; 404 bei fremder ID), Personen-ID aus der
    Sitzung bei Lesen UND Schreiben, Datumsprüfung (Ende vor Anfang, > 1 Jahr); `churchtools.capabilities.test`
    – `computeAvailabilityAllowed` ohne Rollen-Filter, strenger bleibt nur Team-Notizen. Client
    `ui/abwesenheiten/absenceDatum.test` (Tagesvergleich als Text; seit E7-2b Uhrzeit vor ganztägig statt eigene vor manueller), `hooks/useAvailability.test`
    (Schreiben verwirft die Liste, nicht die Termine), `shared/ct/wochen.test` (Montag auch für Sonntage,
    Jahreswechsel, Tages-Helfer), `ui/abwesenheiten/AbsenceSheet.test` (Schnellauswahl
    rechnet die vier Fälle, ein späteres „Von" schiebt „Bis" mit, Löschen nur beim Ändern),
    `pages/Availability.test` (Stand des Neubaus vom 19.09.2026: Kopf mit Schalter Termine | Einträge
    und laufendem Monat, Monatswechsel und „Heute"; Häkchen sind **vorgemerkt**, erst „Speichern"
    schreibt alle, „Verwerfen" nimmt zurück, ein Fehler behält die Vormerkung; ein Termin in einem
    Zeitraum fragt nach (löschen / anpassen); Seite „Einträge" mit Anstehend/Früher und Ändern; Plus
    öffnet „Zeitraum eintragen" – am iPad/Rechner grün im Kopf, am Handy schwebend, beides nicht bei Vorgemerktem
    (S2) –, offline sind Kästchen und Plus gesperrt; Termin-Filter #400: Knöpfe
    nur bei mehr als einer Art, „Sonstige", genau eine Art oder alles, Wahl gemerkt, ungültige
    gemerkte Wahl = „Alle", ein vorgemerkter Haken übersteht den Filterwechsel). Beim Ändern prüft `services/absences.test` die Reihenfolge
    (ERST anlegen, DANN löschen – der Schutz gegen stillen Verlust), dass **Grund und fehlender
    Marker** bei einem ChurchTools-Eintrag erhalten bleiben, 409 nur bei einem ANDEREN eigenen
    Eintrag und `zuGruenden` gegen die gemessene `absent_reason`-Struktur;
    `services/absenceGrund.test` die Übersetzung der Gründe-Schlüssel und den Marker als reines
    Herkunftskennzeichen; `ui/abwesenheiten/AbsenceSheet.test` die Grund-Auswahl (Standard ist NICHT der
    erste der Liste) und die Rückfrage vor dem Löschen (seit E7-2b bei jedem Eintrag). Von Hand bleibt, dass die
    Abwesenheit wirklich in ChurchTools steht, nach dem Ändern genau EIN Eintrag übrig ist und der
    Grund dabei nicht kippt (TF-VERF-01…06).
  - **iOS-Systemleiste (22.09.2026):** `hooks/useSettings.test` hält die Farbe der Systemleiste am
    **Theme der App** fest, nicht am Gerät. Der geprüfte Fall ist bewusst der unbequeme: App auf
    Hell, Gerät auf Dunkel – eine `prefers-color-scheme`-Medienabfrage hätte dort einen dunklen
    Balken über eine weiße App gemalt. Geprüft wird außerdem, dass der Wert aus `--nav-bg` GELESEN
    wird (eine Quelle) und beim Umschalten mitzieht. Gegenproben: ohne das Nachziehen fallen alle
    drei Fälle, mit dem alten Weg über das Gerät ebenfalls.

  - **Code-Check-Runde (21.09.2026) – die Tests, die eine Regel an EINER Stelle festnageln:**
    „heute“ (seit #847 `heuteImKalender` in `shared/ct/zeit.test`, vorher `utils/heute.test`) prüft mit der Zone
    **Europe/Berlin**, dass 22:30 UTC schon der nächste Tag ist – in UTC wären Gemeinde- und UTC-Weg gleich, der
    Test wäre auf der CI wertlos. `utils/ids.test` prüft den Rückfall ohne `crypto.randomUUID` (LAN über HTTP).
    `ui/lied/arrangementFormular.test` hält den Tempo-Bereich gegen `@shared/tempo` statt gegen
    Literale und prüft, dass der Speichern-Knopf bei einem unspielbaren Tempo gesperrt bleibt.
    `components/TerminArtenManager.test` vergleicht die `maxLength` der Felder mit
    `SITE_CONFIG_GRENZEN`, `services/siteConfig.test` das Zod-Schema mit derselben Konstante – beide
    Seiten am Erzeuger, nicht an der Zahl. `services/ctTypes.test` deckt die eine Tempo-Umrechnung ab
    (Leerstring darf nicht `0` werden, Unfug nicht `NaN`), und `services/arrangementPayload.test`
    prüft am Schreib-Payload, dass aus unsinnigem `bpm` **gar kein** Tempo geschickt wird.
    `controllers/arrangementController.arrangement.test` hält die Zod-Form gegen `ArrangementAuftrag`
    über die **Schlüsselmenge** eines `Required<…>`-Auftrags. **Lehre:** Ein Compile-Wächter wie bei
    den Anmerkungen (#115) taugt hier nicht – bei ausschließlich optionalen Feldern ist die Zuweisung
    in beide Richtungen gültig, der Wächter kann nicht fehlschlagen (ausprobiert, ein entferntes
    Feld fiel ihm nicht auf). `config.secret.test` prüft die Geheimnis-Regel (Länge, Platzhalter,
    und dass außerhalb der Produktion nichts geprüft wird).

  - **Release v2.25.0 (20./21.09.2026):** `ui/abwesenheiten/terminFilter.test` (damals `utils/`) (#400: `artVon` = erste passende
    Art, sonst „Sonstige"; `knoepfeAus`; `wirksameAuswahl` verwirft unbekannte IDs und nimmt höchstens
    eine; `filtereTermine`; `umschalten` = eins oder alles) und `components/TerminArtenManager.test`
    (Admin-Pflege). `ui/lied/arrangementFormular.test` (#396: Länge Sekunden ↔ Minuten:Sekunden hin und
    zurück, Formular aus Arrangement, `arrangementBereit` + Hinweis „Liednummer nur mit Quelle",
    `auftragAus` schickt beim Ändern NUR das Geänderte, `hatAenderung`), `components/ArrangementSheet.test`
    (Speichern, Quelle/Liednummer, Standard und Löschen nur beim vorhandenen Arrangement); Server
    `services/arrangementVerwaltung.test` (Lesen, Anlegen nie als Standard, Ändern über
    lesen–ändern–schreiben, Standard über `PATCH …/default` mit Nachsehen, die beiden Geländer beim
    Löschen: letztes und Standard → 409) und `services/ctSongSources.test` (Objekt statt Array,
    Kurzzeit-Memo). `shared/lieder/transpose.test` → `transposeChordpro`/`mitTonart` (#398: Akkorde in `[…]`
    und die `{key}`-Zeile, 0 Halbtöne lässt den Text unangetastet); Server `services/buildSong.head.test`
    → „jede Version kennt ihre Tonart" (`writtenKey` aus der eigenen `{key}`-Zeile, `null` ohne).
    `testHilfen/tempAblage.test` – der gemeinsame Helfer für Temp-Verzeichnisse in Server-Tests
    (`tempVerzeichnis`, `tempDatei`, `leeren` mit Wiederholungen): eindeutig je Lauf, hält paralleles
    Schreiben aus. Er ersetzt sieben handgeschriebene Kopien, deren Aufräumen bei langsamen Tests in
    `ENOTEMPTY` lief (CI-Flackern in `annotations.test`; die langsamen Fälle dort haben jetzt 30 s).
  - **Der Editor nach dem Anlegen und im Stammdaten-Blatt (04.09.2026):** `ui/lied/useNotenblatt` – der
    gemeinsame Kern: Gerüst ohne Abfrage (`hatBlatt: false`), geholtes Blatt (`true`), nachsehen (`null`),
    Speichern verwirft `['song-chart', songId]`, Fehler nennt den Grund, ohne Ziel passiert nichts.
    `components/EditSongSheet` – „Notenblatt bearbeiten" fragt mit `null` nach, Editor ohne Versionsname,
    Speichern meldet über `onSaved`, nichts öffnet sich von selbst. `ui/lied/editor/ChordEditor` – die
    Speichern-Regel gegen die **echte** Komponente: Ohne Versionsname-Feld sperrt der fehlende Name nicht,
    leerer Text sperrt immer. **Lehre (04.09.2026):** Beide Aufrufer-Tests mocken den Editor als Attrappe;
    der Knopf war im Browser dauerhaft grau, die Suite grün. Wer eine Komponente mockt, muss ihre
    Regeln, auf die er sich verlässt, an der Komponente selbst prüfen. `ui/lied/useNeuesLied` – Starttext ist das Gerüst aus dem
    Formular (Titel, Tonart, Nummer) und fragt das Blatt NICHT ab; mit SongSelect-Blatt kommt genau
    dieses; Speichern trifft den Server und zieht das Ergebnis nach; ein Fehlschlag nennt den Grund.
    `ui/lied/NewSongSheet` – der Knopf heißt „schreiben" ohne und „bearbeiten" mit Blatt, der Editor
    (Attrappe) bekommt den Text und `mitVersionsname={false}`, **nichts öffnet sich von selbst**.
    Serverseitig `services/arrangementFileVerwaltung.test.ts` → `originalNotenblattSchreiben`: erst
    hochladen, dann das alte Original löschen (am protokollierten `fetch`), Versionen und PDF bleiben,
    scheitert der Upload wird nichts gelöscht.
  - `shared/lieder/liedtextTeile` (04.09.2026): ChordPro → Abschnitte für die Vorschau, **mit dem Parser des
    Blattes** – beide Dialekte (Standard `{start_of_verse}`, SongSelect `{comment: …}`), Akkorde raus,
    Zeilenumbrüche bleiben, ein Lied nur aus Direktiven ergibt keine Abschnitte.
  - `ui/lied/songFilter`: **die CCLI-Nummer gehört zur Suche** – Treffer über die Nummer und ihren Anfang,
    Nummern-Treffer zählen wie Titel-Treffer (vor Autor-Treffern), `null` stürzt nicht.
  - `ui/lied/SongSelectTrefferListe` + `ui/lied/LiedtextTrefferListe`: die Trefferlisten samt der
    **Regression zum Absturz vom 13.08.2026** (Treffer kommen aus `data.treffer`, nicht aus dem
    Antwort-Objekt), der Unterscheidung „nichts gefunden" / „konnte nicht suchen" (#270) und der
    Gruppen-Überschrift („SongSelect · N Treffer zu …"). Beide rendern `LiedZeile`: Zeile → Vorschau, Plus →
    einfügen bzw. (SongSelect) „Neues Lied" vorbelegt; die Liedtext-Liste ohne `onEinfuegen` (Liederheft)
    hat kein Plus. Der Leer-Begriff-Zweig ist weg: Beide werden nur noch mit abgeschicktem Begriff gerendert.

- **Die Vorschau vor dem Einfügen (#379):**
  - `ui/lied/SongPicker`: **Beim Durchsehen der Liste wird KEIN Liedtext abgefragt** – geprüft am
    `enabled`-Argument beider Hooks, denn eine Vorschau je Zeile hieße eine Anfrage je Zeile. Bei CCLI ist
    das mehr als Sparsamkeit: Aufs Kontingent zählt ein Textabruf laut CCLI nicht, ob er in der
    Nutzungs-Historie erscheint, ist offen. Dazu die zwei
    Wege, die beide gewollt sind: **Antippen → Vorschau** und **„+" → sofort einfügen** (der zweite darf
    keine Textabfrage auslösen). Der Hook `useLiedSuche` ist hier **nicht gemockt** – ein Mock müsste
    seine Quellen-Logik nachbauen; stattdessen läuft er echt, mit Fake-Timern für die Entprellung.
  - `ui/lied/LiedVorschau`: **handlungsfähig in jedem Zustand** – ohne Liedtext, bei einem Ladefehler
    und während des Holens muss Einfügen möglich bleiben. „Kein Text vorhanden", ein **Fehler** und eine
    leere Anzeige sind drei verschiedene Aussagen. Und: **der CCLI-Hinweis wird angezeigt**, wenn die
    Quelle ihn mitschickt – das ist eine Lizenzbedingung, keine Zierde.
- `utils/strokes` (`mergeStrokes`, reine null-Zweige), `utils/vanishedRows` (lokal bemerkte
  Löschungen #178 – seit 12.10.2026 für den Hinweis „Ablauf aktualisiert", `AgendaFullView.test.tsx`) und `utils/annotationKeys` (Schlüssel-Grammatik: Ebenen-Präfix,
  nicht-leere Notizen je Ebene, Ebenen-Gruppierung unter Namensraum, das `_text`-Suffix mit dem
  gespeicherten Format als Literal – #490) rein getestet.
- **Seiten-Engine, seit der Aufteilung von `PageDeck` (#193):**
  - `hooks/usePageCanvases` (jsdom, `getContext` gestubbt): Maße + Seitenverhältnis der Quellseite,
    Striche der sichtbaren Seiten laden, fremde Ebene aufs Overlay, Querformat bedient beide Seiten,
    Zoom-Wiederherstellung nach dem Malen. Vor allem: **ein geänderter Schlüssel zeichnet neu**
    (das war die stille Lücke der abgeschalteten Hook-Prüfungen), ein Render ohne Änderung dagegen
    NICHT. Dazu der Bild-Vorrat der Nachbarseiten inkl. 40er-Deckel und Aufräumen gelöschter Striche.
  - `components/PageTextLayer`: was gezeigt wird (eigene/fremde Texte, Zusammenführen-Vorschau, der
    bearbeitete Text steht genau EINMAL da) und **wann Text anfassbar ist** – mit dem Stift nie
    (man muss darüber zeichnen können), auf der inaktiven Hälfte nie (#53).
  - `utils/pageKeys` (Signaturen: gleiche Schlüssel → gleiche Signatur, jede Änderung schlägt durch,
    kein Verschmelzen) und `utils/textObjStyle` (u. a. Bestandstexte ohne `bold`-Feld bleiben fett).
    ⚠️ **Nicht durch Tests abgedeckt und weiterhin nur am Gerät prüfbar:** Stift/Finger/Marker/
    Radierer, Zwei-Finger-Abbruch, Handballen, Pinch-Zoom und der Slide-Übergang.

### Weitere Client-Logik

`utils/adminDrafts` (#251 – die Vergleiche, die „ungespeicherte Änderungen" erkennen: beide
reihenfolgeunabhängig, und eine Gruppe ohne Rollen zählt als nicht vorhanden – sonst meldet der
Entwurf ein falsches „geändert" und warnt beim Schließen ohne Grund),
`components/DrawToolbar` (#251 – die Leiste, die Musiker im Gottesdienst anfassen, stand bei 0 %:
zweiter Tipp aufs aktive Werkzeug öffnet die Strichstärken statt zu wechseln, Werkzeugwechsel schließt
sie, ausgewählter Text öffnet den Text-Balken von selbst, und das Einklappen landet im **Geräte-**
Namensraum `worship:` statt im Konto-Namensraum), `utils/streamCompose` (#251 – die Zusammensetzung
des Seitenstroms: Reihenfolge, `localPage` je Lied neu gezählt, Versions-Schlüssel je Ebene, ein Lied
ohne Seiten verschiebt die Zuordnung der anderen NICHT, und der Rückfall von einem nicht ladbaren
Dokument auf die Akkorde wird **gemeldet** statt still),
`components/SongMenu` (#198: **eine Umstellung lässt das Menü offen** und zeigt sofort den neuen
Stand, **was etwas anderes öffnet, schließt es vorher**; und was bei einem angezeigten Dokument NICHT erscheinen darf, weil es sich auf den
ChordPro-Text bezieht), `components/ChartAppearanceMenu` (A−/A+ nicht vertauscht, an den Grenzen
bleibt der Wert stehen), `components/SharersSheet` (beide Stufen, und **beide leeren Fälle sagen
einen Satz dazu** – eine stumme leere Liste ist eine Sackgasse), `chartSettings.stepFontSize`
(Zweierschritte, Grenzen halten), `chartSettings.settingsForLevel` (#247: **dieselbe Umrechnung wie
`loadSettings`, nur mit anderer Quelle** – Unsinn ergibt kein NaN, fehlende Werte kommen aus
`DEFAULT_SETTINGS`, und die Schlüssel-Rückfälle `_dlarge`/`_dphone`/song-only gelten auch beim
Ansehen fremder Notizen; dazu der Vertrag „Quelle Gerät liefert dasselbe wie Quelle Tabelle"), `chartPdfOptions.loadSongPdfOpts` (#239: der Weg über den Speicher
kommt zum selben Ergebnis wie der direkte, inkl. Kapo-Abzug; Unsinn im Speicher ergibt **kein** NaN
im Versatz),
`chordPdf.chartHead` (Titel/Autor des Blatts, #236: `{title}`/`{artist}` des **gerenderten** Textes
gehen vor, leerer Wert zählt nicht, eine Version bestimmt den Kopf ihres eigenen Blatts),
`songFilter` (Sortierung/Zeitfilter Lieder), `chartSettings`, `color`, `canvas`,
`chunkReload` (Reload-Schleifenschutz nach Deploy, inkl. `isChunkLoadError` #176),
`clearDeviceData` (Abmelde-Aufräumen), `personenWechsel` (Gerät räumen, wenn ohne Abmelden die Person wechselt), `reachability`/`api.reachability`, `offline.registry`,
`navStorage`, `dndAutoScroll`, `annotations.keys`, `queryClient` sowie die Komponenten
`Section`/`Segment`. Dazu `queryClient.session401` – der **globale 401-Fänger** (#186): ein 401 aus
einer Query **oder** Mutation löst den Sitzung-abgelaufen-Pfad aus, ein 502 (offline) bewusst nicht.
Neu seit v2.14.x: `shared/ct/ablaufZeile` (vorher `utils/agendaItemTitle`; Anzeige-Regeln für Lied-Punkte, #200 – inkl. „keine
Dopplung" und Groß-/Kleinschreibung) und `ui/fenster/useOverlayKeyboardInset` (Tastatur-Aussparung #207, jsdom:
Höhe korrekt, nie negativ, Listener an/ab, Scroll-Reset, kein Absturz ohne `visualViewport`).

**Bekannte Test-Lücken:** derzeit keine offene, die als Issue geführt wird.

⚠️ **Korrektur (31.07.2026):** Hier stand bis heute „`migrateLocalAnnotations` ist weiterhin ungetestet
– Rest von #192". **Das war falsch** – die Funktion ist seit #229 (27.07.) mit 10 Tests abgedeckt, wie
der CHANGELOG-Eintrag zu #229 korrekt sagt; nur diese Seite wurde damals nicht nachgezogen. Die
veraltete Aussage hat prompt Folgefehler erzeugt: Der Prüf-Agent im `/code-check` übernahm sie, und
sie landete unhinterfragt im Issue #246. **Lehre: Auch eine Aussage über Tests im Code gegenprüfen –
und wenn zwei Doku-Stellen dasselbe behaupten, beide nachziehen.**
Die echte Lücke war eine andere und kleinere: von den Fehlerzweigen der Migration waren **401 und 413**
geprüft, der **vorübergehende Netz-/Serverfehler nicht** – genau dort saß #246. Jetzt 14 Tests
(`services/annotations.migrate`): Merker bleibt bei 500/offline/Teilerfolg aus, ein zu großer Eintrag
(413) verhindert den Abschluss dagegen NICHT. **Merkregel: „401 und 413 getestet" heißt nicht
„Fehlerfall getestet" – die Zweige einzeln prüfen.**

Neu abgedeckt: `services/annotations.flush` (#245, 9 Tests) – **der fehlgeschlagene Upload wird
zurückgelegt und wiederholt**, der Pull überschreibt die Seite danach NICHT (das war die eigentliche
Ausfallkette), 413 meldet dem Nutzer die Ursache, 401 schaltet ab ohne Wiederholung, ein neuerer
Strich gewinnt gegen den zurückgelegten und ein anderes Feld überlebt daneben. Aufbau bewusst von
`userSettings.flush.test.ts` (#213) übernommen – gleiche Fehlerklasse, gleicher Test.
Erledigt: `ui/lied/chordPdf.ts` 0 → 87,7 % und `services/annotations.ts` 13 → 53,6 % (#192),
`agendaItemWritePayload` mit 11 Tests (#212).

**Erkannt im Code-Check 31.07.2026 (#251), teils erledigt:** `DrawToolbar.tsx` (479 Z.) ist seit
#251 mit `DrawToolbar.test.tsx` abgedeckt. Offen bei **0 %** bleiben `ChordEditor.tsx`
(360 Z.) und `PageDeck.tsx` (664 Z.) – die Werkzeugleiste ist das, was Musiker im
Gottesdienst tatsächlich anfassen. `client/vitest.config.ts` nimmt zudem `src/pages/**` und `App.tsx`
ganz aus der Messung, die größten Dateien tauchen also nicht einmal in der Statistik auf. Nicht
Coverage jagen, sondern die reinen Teile herauslösen (`commitInlineText`, `layerDown`) und die
Werkzeugleisten-Bedienung in jsdom prüfen; Zeigergerät-Nahes bleibt zu Recht manuell.

✅ **Erledigt in #250 – der Test schützt jetzt:** `services/annotations.keys.test.ts` prüfte `KEY_RE`
gegen **handgeschriebene Literale** statt gegen die Funktionen, die die Schlüssel erzeugen. Lieferte
`modeSeg` künftig `_lyrics` statt `_lyr`, wären alle Client-Tests grün geblieben und der Konto-Sync
still gestorben – also genau der Fehler, den der Test „zementieren" sollte. Seit #250 laufen die
Prüfungen gegen die **Erzeuger** (`drawKeyForOwner`/`zoomKeyBaseForOwner`, siehe Kopfkommentar der
Testdatei); die Literale stehen nur noch als zweite Absicherung des Formats daneben.
**Merkregel bleibt: Tests gegen die Erzeuger schreiben, nicht gegen Literale.**

## Manuelle Tests

Alles, was Finger, Stift, iOS-Tastatur oder echte Netztrennung braucht, steht als Testfall in
[`docs/tests/`](../tests/README.md) – mit Schritten, erwartetem Ergebnis und dem Feld **Betrifft**,
über das `npm run testplan` vor einem Release die betroffenen Fälle auswählt. Aktuell 60 Fälle,
davon 12 „immer prüfen".

## Regel für neue Fehler

Jeder gefundene Bug bekommt **(a)** ein GitHub-Issue (Vorlage „Fehlerbericht"), **(b)** – wenn er
reine Logik betrifft – einen Regressionstest, der nach dem Fix grün ist, und **(c)** – wenn er nur
am Gerät auffällt – einen Testfall in `docs/tests/` mit der Issue-Nummer unter **Historie**. Sonst
wiederholt sich derselbe Fehler in einem halben Jahr.

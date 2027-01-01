# CLAUDE.md – Churchtools Musik App (Worship Charts)

> Dieses Dokument ist die verbindliche Referenz für alle
> Entwicklungssessions in diesem Projekt. Immer zuerst lesen!
> **Grober Fahrplan: `docs/entwicklung/PROJEKTPLAN.md`** · Architektur-Entscheidungen:
> `docs/entwicklung/entscheidungen.md` · Testkonzept: `docs/entwicklung/testkonzept.md` ·
> Konfig/Umgebungen: `docs/entwicklung/konfigurationsmanagement.md` ·
> API des Backends: `docs/entwicklung/api-referenz.md`.
> Release-Notes: `CHANGELOG.md`. Granulare Aufgaben/Bugs: GitHub Issues + Projects-Board.
> **Manuelle Testfälle + Testlauf vor dem Release: `docs/tests/README.md`.**
> **Vor jedem Release: Release-Routine unten beachten.**

## Projektübersicht

- **Was:** Progressive Web App (PWA), die Chord Charts der aktuellen Setlist aus ChurchTools
  abruft, automatisch auf die hinterlegte Tonart transponiert und im Gottesdienst anzeigt.
  Ersetzt WorshipTools Charts. ChurchTools bleibt einzige Datenquelle.
- **Für wen:** Worship-Team der ECG Donrath (Musiker + Bandleiter), oft wenig technikaffin.
- **Status:** Fertig & produktiv – auf dem Synology-NAS deployt, intern im WLAN **und**
  extern unter `https://musik.ecg-donrath.de` live.

  **Stand 24.12.2026: Produktiv läuft `v2.48.0`** – am 24.12.2026 am Bundle **gemessen**, nicht aus der
  Doku übernommen. So misst man die laufende
  Version: Der Versionsstring steckt im ausgelieferten Bundle
  (`curl -s https://musik.ecg-donrath.de/ | grep -oE 'assets/index-[^"]+\.js'`, dann diese Datei holen
  und nach `v2.` greppen). `/api/health` nennt **keine** Version und taugt dafür nicht. Getestet wird
  auf Staging (`musik-test.ecg-donrath.de`). **Seit 23.10.2026 baut Staging NUR auf Zuruf – auch `main`:
  `gh workflow run staging.yml --ref <zweig>`** (vorher überschrieb jeder Push, zuletzt noch jeder `main`-Merge
  einer anderen Sitzung, die eine Test-Instanz mitten in Alwins Test). Die Version nennt den Zweig
  (`staging-feat-editor-l3-<sha>`); am ausgelieferten Bundle prüfen, nicht am Lauf. Vor einem Release `main`
  ausdrücklich draufbauen (`--ref main`).
  **v2.16.2 wurde übersprungen**, siehe unten.

  (Bis zum 23.09.2026 stand hier „Produktiv läuft v2.20.0, nicht ausgeliefert v2.21.0" – seit dem
  13.08. nicht mehr nachgezogen. Beim Release-Abgleich aufgefallen: genau die Doku-Dopplung, vor der
  der Absatz selbst warnte.)

  **Technische Hintergründe aus der Zeit nach v2.21.0** – alles inzwischen ausgeliefert, die
  Release-Notes stehen im CHANGELOG. Hier bleibt, was man beim Weiterbauen wissen muss:
  - die **Dateiverwaltung** eines Arrangements (#321) und die **CCLI-SongSelect-Anbindung**
    (#322, Suche/Abfrage/Notenblatt holen) – beides von Alwin auf Staging geprüft;
  - die **Liedverwaltung KOMPLETT** (#322, Schritte 6–11): Lied-Kategorien samt Rechte-Schnitt
    (`GET /api/song-categories`), **Anlegen** (`POST /api/songs` + `NewSongSheet`, Einstiege im
    Liederheft und im Ablauf) und **Stammdaten ändern/löschen** (`GET …/stammdaten`, `PUT`, `DELETE`
    - `EditSongSheet`, Einstiege im Lied-Menü und im Liederheft). **Noch nicht auf Staging
      durchgeklickt**, weil jeder Lauf echte Lieder in ChurchTools anlegt bzw. löscht (TF-LIB-03,
      TF-LIB-04).
  - **Die Liedwahl liegt seit 06.11.2026 in `ui/lied`** (Dienstplaner E9 „LW1a"): `SongPicker` samt Bausteinen,
    `useLiedSuche`, `suchRegeln.ts` (Titel/CCLI-Nummer, ab wann SongSelect von selbst fragt) und die Abfragen
    `liedDaten.ts` (TanStack Query, Schlüssel und Haltezeiten wortgleich wie vorher). Ihre Daten holt sie über den
    **`LiedZugriff`** der App (`LiedZugriffKontext.Provider`); die Musik-App gibt `hooks/musikLiedZugriff.ts` in `main.tsx`
    (dieselben `churchtoolsApi`-Wege, Liedtext-Suche nur mit `funktionen.liedtextSuche`). `useServices` reicht die
    Abfragen nur weiter. ChordPro-Leser `shared/lieder/chordpro.ts` + `liedtextTeile.ts`, `CenterMessage` und
    `useEntprellt` in `ui/bedienung`. **Seit LW1b-1 auch der Notenblatt-Editor** in `ui/lied/editor/` (`ChordEditor`,
    `ChordProInput` mit CodeMirror, `PdfPreview`, Akkord-Leiste/-Menü/-Fenster, Ablauf-Karte, Einfügen-Menü,
    Liedinfo-Karte), dazu `chordPdf`/`rollenAbbildung`/`blattMasse` und die Formular-Regeln (`liedFormular`,
    `arrangementFormular`, `liedinfoFormular`) in `ui/lied`, `transpose` + `einfuegen` in `shared/lieder`. Was der
    Editor von der App braucht, gibt sie ebenfalls über den `LiedZugriff`: `liedansicht()` (Geräte-Einstellung
    Scrollen/Blättern) und `useBlattLogo()` (Logo der PDF-Kopfzeile). **Jeder Einstieg braucht den Provider** – in
    `main.tsx` umschließt er App UND die Entwicklungs-Demos (`?demo=chart|editor`, sonst e2e rot, #887).
    **Seit LW1b-2 auch „Neues Lied"** in `ui/lied` (`NewSongSheet`, `SongFields`, `LiedSchonVorhanden`,
    `LiedVerknuepfen`, `useNeuesLied`, `useNotenblatt`, `useLiedinfoQuelle`, Gerüst `chordproVorlage` in
    `liedFormular.ts`). Die Abfragen für Kategorien, Stammdaten, Arrangements, Lied anlegen/ändern stehen in
    `liedDaten.ts`; was dort für alle erneuert wird (Liederliste, Stammdaten, Arrangements), steht dort – was nur eine App
    neu laden muss, meldet sie über `nachAenderung` ihres Liedzugriffs (Musik-App: Liedblätter, Abläufe,
    Arrangement-Auswahl). Auch die übrigen Arrangement-Änderungen der Musik-App nutzen `arrangementListenErneuern`
    aus `liedDaten.ts`. „Vielleicht doch angelegt" (Musik-App: 502) entscheidet `anlegenUngewiss` der App.
  - **Die Lied-Wege des Browsers zu ChurchTools liegen seit LW2a (06.11.2026) in `ui/ct/lieder.ts`:** der `leser`
    (`CtLeser`), Liederliste, Liedblatt, Liedtext-Vorschau, Statistik (zehn Minuten gemerkt), Stammdaten/Kategorien
    (je Sitzung gemerkt), SongSelect, der Schreiber samt Liedverwaltung/Notenblättern (`liedSchreiber`), Lied
    anlegen/ändern, Arrangement, Notenblatt. `client/src/services/ctLesen.ts`, `ctSchreiben.ts` und `ctSongSelect.ts`
    reichen sie nur weiter (Wächter `ctLieder.weiterreichen.test.ts`: dieselben Funktionen, also dieselben
    Zwischenspeicher). Der Dienstplaner nutzt sie direkt (LW2b).
  - **Liedauswahl im Dienstplaner seit LW2b (06.11.2026):** `dienstplaner/src/liedZugriff.ts` baut über
    `ui/lied/ctLiedZugriff.ts` den Liedzugriff (ChurchTools direkt über `ui/ct/lieder`), dazu einen eigenen
    `QueryClient`; beide Provider stehen in `dienstplaner/src/App.tsx`. Die Lied-Rechte kommen aus dem Start
    (`startLiederAus` → `rechteAus` + `liedRechteAus`, dieselbe Regel wie die Musik-App). `TerminAblauf` steckt
    `liedWahl` nur mit dem Recht, Lieder zu sehen, ein; sonst bleibt die Lied-Ansicht. Das Fenster wird nachgeladen
    (`dienstplaner/src/LiedWahl.tsx`, `React.lazy`). Gemeinsame Regeln beider Apps: `liedRechteAus`,
    `anlegenUngewissAus` (502), `notenblattTextAus` in `ui/lied/liedZugriff.ts`.
  - **ein Suchfeld, eine Liste, zwei Knöpfe je Zeile** (#378, dritter Anlauf nach Alwins Rückmeldungen vom
    03./04.09.2026). Gesucht wird in Titel, Autor **und CCLI-Nummer** (`SongLibraryEntry.ccli`, pflichtig,
    vom Server aus `CtSongListEntry.ccli`). Eigene Lieder oben, SongSelect darunter mit Überschrift
    („SongSelect · N Treffer zu …") und Nummer in der Unterzeile, am Ende die Liedtexte. **Alle drei Quellen
    rendern dieselbe `ui/lied/LiedZeile.tsx`:** Zeile (mit Auge) = Vorschau, **Plus** = einfügen; bei
    SongSelect öffnet das Plus `NewSongSheet` vorbelegt (Kategorie bleibt Pflicht, Entscheidung Alwin).
    Ohne `aktion` ist `LiedZeile` eine einfache Pfeil-Zeile – so nutzt sie das Liederheft für
    Liedtext-Treffer. **SongSelect fragt von selbst NUR bei leerer Bibliothek** (`bibliothekLeer` vom
    Aufrufer); sonst steht am Ende eine dezente `SucheAngebot`-Zeile („Bei SongSelect nach … suchen"),
    Tipp oder Enter holt nach. Liedtexte laufen nie von selbst. Regeln in `ui/lied/useLiedSuche.ts`, Feld in
    `LiedSucheKopf.tsx` – **das Liederheft nutzt dieselben Bausteine** (hatte eigene Suchfeld-Kopie +
    eigene `textSuche === query`-Regel → weg). **Zwei Anläufe davor:** Umschalter über der Liste (14.08.,
    verlangte die Quellenwahl VOR dem Tippen) und blaue Angebots-Knöpfe unter der Liste (03.09., wirkten
    wie Aktionen zwischen Treffern). Lehre: Bei Bedienelementen entscheidet der Durchklick, nicht die
    Beschreibung – zweimal in einem Feature. **SongSelect nur mit Lizenz UND `kannAnlegen`** („Lied
    hinzufügen" – und seit 18.09.2026 auch „Lied verknüpfen", #391); im Liederheft fehlt es. Dazu `liedAnzahl()` für „1 Lied"/„N Lieder". **Seit 04.09.2026 öffnet „Neues Lied" im Liederheft dieselbe Suche**
    (`SongPicker` mit `oeffnen`: Bibliothekstreffer öffnen das Blatt, kein Plus, keine Vorschau; SongSelect
    wie im Ablauf; `neuesLied={{ label: 'Selbst eintippen' }}` gibt den Suchbegriff als `startName` ins
    leere Formular). Der „Neues Lied"-Kopf rendert im `SongPicker` – nur
    dort ist der Suchbegriff bekannt. **Neue Ablaufpunkte (05.10.2026)** legt derselbe Dialog an wie das
    Bearbeiten (`PunktFenster modus="neu"` in `ui/ablauf`, Liedwahl `LiedVerknuepfen`, Umschalter Programmpunkt · Überschrift, Lied = Programmpunkt mit „Lied verknüpfen", Nutzlast
    `neuerAgendaPunkt`); geöffnet über das schwebende Plus (`SchwebePlus`, auch in den Abwesenheiten).
    **Seit Scheibe S2 (26.10.2026) wie die ChurchTools-App:** Das Plus fragt erst **„Option wählen“**
    (`ui/bedienung/OptionWaehlen.tsx`) – Programmpunkt · Lied (nur mit Liedwahl) · Überschrift; das Punkt-Fenster
    startet entsprechend (`startArt`, `startLied`; „Lied hinzufügen“ ohne Wahl abgebrochen = alles zu). Am Handy als
    Fenster (`AuswahlFenster`, seit 20.11.2026 – vorher Blatt von unten), am iPad/Rechner mit `plusImKopf` grün im Seitenkopf mit Menü
    (`HinzufuegenMenue`, wie „+ Gruppe erstellen“ in CT; Hook liefert `kopfKnopf`). Der Dienstplaner behält das
    schwebende Plus, bekommt aber dasselbe Fenster. Die Abwesenheiten öffnen „Zeitraum eintragen“ direkt – am
    iPad/Rechner als grüner `KopfKnopf neu`, am Handy schwebend; beides nicht, solange etwas vorgemerkt ist.
    Das frühere `AddItemSheet` ist gelöscht.

  - die **Liedtext-Vorschau als Zwischenschritt beim Einfügen** (#379, nach Alwins Rückmeldung vom 14.08.2026 umgebaut): Ein Antippen
    zeigt **erst den Text**, darin steht der Knopf zum Einfügen (Muster ProPresenter). **Seit 04.09.2026 der
    GANZE Text mit Abschnitten:** `GET /api/songs/:id/liedtext-vorschau` liefert das rohe ChordPro
    (`LiedtextVorschau.chordpro`, im Index gehalten), `shared/lieder/liedtextTeile.ts` zerlegt es mit
    `parseChordPro`/`parseLine` – demselben Parser wie das Blatt. Kein zweiter Abschnitts-Parser. Der
    gekürzte 220-Zeichen-Anfang (`vorschauAus`) ist weg. Beim Verknüpfen heißt der untere Knopf
    „Abbrechen" (verlässt die Suche); zur Liste führt nur der Pfeil in der Vorschau (Entscheidung Alwin).
    `ui/lied/LiedVorschau.tsx`, für beide Quellen. Daneben bleibt ein **„+"** in der Bibliothekszeile,
    das sofort einfügt – im Gottesdienst zählt der kurze Weg. Der erste Entwurf („Text zeigen"-Knopf je
    Zeile) ist zurückgebaut: Der Text ist die **Entscheidungsgrundlage**, nicht eine Randnotiz.

    **Nur Liedtext (#1262, 03.12.2026):** Hat CCLI für ein Lied keine Akkorde (kein ChordPro), aber den Text, entsteht ein
    Notenblatt ohne Akkorde: `files/ccli {type:'lyrics'}` → nur die `.txt` lesen (Lizenzhinweis als `{footer}`, Pflicht) →
    `liedtextZuChordPro` (`shared/lieder/liedtextBlatt.ts`) → `notenblattSchreiben`, danach `.txt`/`.sng` löschen
    (`liedtextNotenblattAusSongSelect`, Weiche `notenblattNachArt`, Art `chordPro`|`liedtext`, gleiche Route mit `art`).
    **Die Art bestimmen NUR die Format-Flags (`hasChordPro`/`hasLyrics`), nie ein `catch`** – ein 502 beim ChordPro-Weg
    darf kein Text-Blatt erzeugen. Neues Lied: `notenblattPlan` (`art: chordPro|liedtext|pruefen`, `pruefen` = Nummer von Hand
    → `useNeuesLied` fragt `songSelectLied`); „Dateien verwalten“: `DateiFenster` fragt die Flags, Eintrag „Liedtext aus
    SongSelect holen …“. Siehe `docs/entwicklung/churchtools-songselect.md`.

    **Editor nach dem Anlegen (04.09.2026, Idee Alwin):** In der Erfolgsansicht von `NewSongSheet` steht
    „Notenblatt schreiben" (ohne Blatt: Gerüst aus Titel/Tonart/Nummer via `chordproVorlage`) bzw.
    „Notenblatt bearbeiten" (mit SongSelect-Blatt: dessen ChordPro zum Anpassen). **Ein Angebot, kein
    Schritt** – nichts öffnet sich von selbst (Entscheidung Alwin). Speichern → `PUT /api/songs/:id/arrangements/:arrId/chordpro` → `originalNotenblattSchreiben` in `setlistBuilder.ts`:
    die aus `holeChordProAusSongSelect` herausgezogene Regel „ein Original pro Arrangement, erst hochladen,
    dann löschen, `(App)`-Versionen bleiben" – jetzt EINE Stelle für beide Wege. `ChordEditor` hat dafür
    `mitVersionsname={false}`. Die ChurchTools-Aufrufe liegen in **`ui/lied/useNotenblatt.ts`** (Starttext
    holen oder Gerüst, speichern, `['song-chart', songId]` verwerfen) – **eine** Stelle für `NewSongSheet`
    (über `useNeuesLied`) **und** `OriginalNotenblatt` (laden mit Fehler/„Erneut versuchen“, Editor, speichern) – den
    nehmen „Notenblatt bearbeiten" im Stammdaten-Blatt (`EditSongSheet`) und im Lied-Menü (#1231). Nicht in den Komponenten.
    ⚠️ **Der `ChordEditor` ist kein `Sheet`** (`z-index: 120` im Inhalt): Über einem `Sheet` geöffnet, lag er seit dem
    20.11. UNTER dessen Fenster-Ebene – darum tritt das Stammdaten-Fenster zurück, solange er offen ist (#1231).
    Dasselbe in `NewSongSheet` (#1234, 02.12.2026) in anderer Gestalt: Dort stand er IN den Kindern des Fensters „Lied
    angelegt“ – sichtbar, aber dessen Escape blieb aktiv und schloss alles samt ungespeichertem Text. Jetzt tritt auch
    dieses Fenster zurück, und der Editor steht selbst in der `FensterEbene` (`.editorEbene` auf `--ebene-fenster`), sonst
    läge er im Ablauf unter Vollflächen. **Regel: Der `ChordEditor` steht nie in oder über einem offenen `Sheet`.**
    **Nach jeder Lied-, Arrangement- oder Notenblatt-Änderung lädt `musikLiedZugriff.nachAenderung` auch die Abläufe neu**
    (#1231): Das Liedblatt aus einem Ablauf nimmt Tonart und Text aus der Ablauf-Abfrage, nicht aus `liedblaetter`. **Gegen den Stub nicht
    durchklickbar** – er kann keine Lieder anlegen (kein `POST /api/songs`); der Weg ist TF-LIB-03.

    **Beim Durchsehen der Liste wird nichts abgefragt** – geprüft am `enabled`-Argument beider Hooks.
    Für eigene Lieder nutzt der Server den Suchindex, wenn er frisch ist, sonst lädt er genau ein
    Notenblatt (`GET /api/songs/:songId/liedtext-vorschau`).

    🔑 **CCLIs Liedtext ist jetzt gemessen** (14.08.2026, `probe-ccli-lyrics.ts`): `getCCLILyrics` nimmt
    **`songNumber`** und liefert den Text **strukturiert** (`lyricParts` mit „Vers 1", „Chorus 1") plus
    einen **`disclaimer`**, der **angezeigt werden MUSS** – Lizenzbedingung, keine Zierde
    (`GET /api/songselect/songs/:songNumber/liedtext`).

    **Aufs Download-Kontingent zählt ein Textabruf laut CCLI NICHT** (Liedtexte sind unbegrenzt,
    CCLI-Support, Stand April 2023 – siehe `docs/betrieb/songselect-kontingent.md`). ⚠️ **Ob er in der Nutzungs-Historie
    erscheint, bleibt offen – und ist per API NICHT messbar.**
    Die Antwort enthält kein Feld, das darauf hindeutet (gesucht nach `report`, `usage`, `count` …), aber
    das beweist nichts. Auch die Warnung „wird bei CCLI vermerkt" in `churchtools-songselect.md` ist eine
    **Annahme ohne Beleg**. Belastbar wären nur die Nutzungs-Historie im SongSelect-Konto oder eine
    Auskunft von CCLI/ChurchTools. **Die Vorkehrung ist deshalb strukturell:** Abruf nur beim bewussten
    Öffnen eines Treffers, Zwischenspeicher je Nummer (`staleTime: Infinity`).

    ⚠️ **Dabei ein echter Fehler gefunden – und die erste Diagnose war falsch:** Der Suchindex prüfte mit
    einem **selbst nachgebauten** `!/\(App\)\.chordpro$/i`, obwohl `isOriginalChordpro` in
    `arrangementFiles.ts` genau das schon kann – und zwar für alle drei Marker (`(App)`, `(ECG)`,
    `— Bearbeitet`). Die Folge war **nicht** „das Lied steht doppelt im Index" (`.find()` liefert nur eine
    Datei), sondern: Steht eine alte App-Fassung in der ChurchTools-Antwort **vor** dem Original, wurde
    der **bearbeitete** Text durchsucht. **Meine erste Gegenprobe blieb grün, weil im Testmaterial das
    Original zuerst stand** – erst die umgedrehte Reihenfolge deckte es auf. Merksatz: Bleibt eine
    Gegenprobe grün, ist meist die Diagnose falsch, nicht der Test schwach.

    Dazu die **Suche im Liedtext** (`GET /api/song-text-search`): Weder ChurchTools noch CCLI können
    das (gemessen, `probe-songsuche.ts`), also durchsucht unser Server die ChordPro-Dateien selbst –
    mit Index, eine Stunde gecacht, gebündelt und gedrosselt (`songTextIndex.ts`). **Neue geteilte
    Bausteine dabei:** `gebuendelterLauf.ts` (Bündelung + Sperrfrist, jetzt auch von der Song-Statistik
    genutzt – seit 08.10.2026 nur noch für den einen `getSongStatistic`-Abruf) und `mapLimit.ts` (war privat in `setlistBuilder`).

    ⚠️ **Dabei ein Fund über #322 hinaus – und er saß an DREI Stellen:** Die Regel „429 ist eine
    Drosselung, kein Serverfehler" (#300) galt nur in `ctGet`. `fileDownloadError` machte aus jedem
    Status außer 404 einen 502, `schreibe()` in `ctWrite` ebenso. Läufe mit vielen Dateien konnten eine
    Drosselung also nicht erkennen, und beim Speichern stand „fehlgeschlagen" statt „ChurchTools bremst
    uns aus". Jetzt werfen **alle drei** `CtOverloadedError` mit `Retry-After`. Die dritte Stelle fand
    erst die Dopplungs-Suche beim `/festhalten` – genau dafür ist sie da. **Eine VIERTE kam am
    03.09.2026 dazu** (#381): `login()` in `ctAuth` machte aus einem 429 ebenfalls einen 502 – gefunden
    beim Nachforschen zu einem fehlgeschlagenen Login, nicht bei einer Dopplungs-Suche.

    ⚠️ **Der gefährlichste Punkt darin, gemessen:** `PUT /api/songs/{id}` **ersetzt den ganzen
    Datensatz** – ein Teil-`PUT` löscht Autor, CCLI-Nummer, Copyright und `shouldPractice`. Deshalb
    lesen–ändern–schreiben über `songWritePayload` (wie beim Arrangement-Tempo). Wer dort ein Feld
    ergänzt, muss es in `ZU_ERHALTEN` nennen, sonst geht es beim nächsten Speichern verloren.

  **Deploy-Falle:** Prod zieht den Tag `:2`, und der liegt lokal auf dem NAS bereits – ein
  „Erstellen" im Container Manager nimmt sonst das **alte** Abbild. Erst das Abbild holen
  (`sudo docker pull ghcr.io/falwin/churchtools-musik-app:2`), dann Projekt stoppen → löschen
  (**ohne** Volumes) → erstellen, mit **identischem** Projektnamen (er bestimmt den Volume-Namen).

- **Repository:** öffentliches GitHub-Repo `FAlwin/churchtools-gemeinde-apps` (origin/main), MIT-Lizenz.
  **Am 09.10.2026 umbenannt** von `churchtools-musik-app` (hier entsteht auch der Dienstplaner). GitHub leitet
  den alten Namen weiter (API, Release-Seiten, git) – darum **den alten Namen nie wieder vergeben**, sonst
  verlieren installierte Musik-Apps ihren Update-Hinweis. **Gleich geblieben:** Image
  `ghcr.io/falwin/churchtools-musik-app`, Container- und Projektname auf dem NAS, Kürzel `musik-app`.

## Tech-Stack

| Bereich         | Technologie                                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Frontend        | React + Vite + TypeScript (PWA)                                                                                                                                                      |
| Styling         | SCSS Modules                                                                                                                                                                         |
| Datenfetching   | TanStack Query                                                                                                                                                                       |
| Formulare       | React Hook Form + Zod                                                                                                                                                                |
| Backend         | Node.js + Express + TypeScript                                                                                                                                                       |
| Datenbank       | keine – ChurchTools ist Datenquelle; Anmerkungen/Einstellungen seit 09.10.2026 als Anhänge an der eigenen Person in ChurchTools (`shared/ct/personenAblage`), localStorage als Cache |
| Validierung     | Zod (serverseitig)                                                                                                                                                                   |
| Deployment      | Docker auf Synology NAS (Container Manager)                                                                                                                                          |
| Externer Zugang | Synology Reverse Proxy + DDNS + Let's Encrypt (KEIN Cloudflare)                                                                                                                      |
| Tests           | Vitest (Client-Logik/Hooks/Komponenten + Server, CT gemockt); Playwright gegen einen ChurchTools-Stub (E2E)                                                                          |
| CI              | GitHub Actions: lint + build + test je PR                                                                                                                                            |

## Ordnerstruktur

Monorepo mit npm-Workspaces:

```
churchtools-gemeinde-apps/
├── client/                  # React + Vite PWA
│   ├── public/              # statische Assets (logo.png, PWA-Icons)
│   └── src/
│       ├── components/      # wiederverwendbare UI-Komponenten (+ *.module.scss)
│       ├── pages/           # Screens: Login, Agenda, Setlist, ChordChart, AllSongs, Availability, Settings
│       ├── hooks/           # Geschäftslogik (Custom Hooks)
│       ├── services/        # API-Kommunikation (alle fetch-Aufrufe + TanStack Query)
│       ├── utils/           # reine Hilfsfunktionen: chordpro.ts, transpose.ts
│       ├── types/           # client-spezifische Typen
│       ├── styles/          # main.scss (Tokens + Mixins liegen in ui/design/)
│       └── assets/          # Bilder, Icons, Fonts
├── server/                  # Express-Proxy zu ChurchTools
│   └── src/
│       ├── routes/          # nur Routing
│       ├── controllers/     # Request/Response-Handling
│       ├── services/        # Geschäftslogik (ct*.ts, #280) – HTTP-unabhängig
│       ├── middleware/      # errorHandler, Auth, Rate-Limit
│       ├── types/           # server-spezifische Typen
│       └── utils/           # Hilfsfunktionen (u. a. isoTag.ts = die eine Datums-Formatierung)
├── shared/types/            # geteilte Typen (Service, SetlistSong, Setlist, …)
├── shared/organigramm/      # Regeln des Organigramms: gruppen (Baum, Typen ausblenden; O10-4: Platzhalter `verborgen` für Obergruppen, die man nicht sehen darf, `gehoertZu`), farbe (eigene vor Typ), personen (jede Person einmal), rechte (O1/O2); einsaetze (Einsätze + offene Plätze aus Terminen), sichtbereich (Leitung eines Bereichs), hinweise (O3); praesentation (Bereiche sortiert, Spalten, jede Person einmal – O4); struktur (umhängen/anlegen mit Nachlesen, Ziele ohne Kreis – O5); mitgliedschaft (aufnehmen/Rolle/beenden mit Nachlesen – O6); plan (Plan „neue Gliederung“ als Änderungen gegenüber heute, Umbau-Schritte, Plan-Baum ohne verlorene Kreise – O7); umbau (Schritt ausführen und zurücknehmen mit Nachlesen – O7-3); ansichten (was zu sehen ist: Spitze, auf/zu je Pfad; Anordnung von oben/links/Mindmap als reine Rechnung – O7b; `schalterStummel` für Papier – O7b-4); suche (O10-1: die Lupe im Reiter Organigramm – gefilterter Baum mit Treffern und Weg nach Pfaden, Personen nur dort auffindbar, wo `mitNamen` aus `personen` ihren Namen zeigt; Vergleich über `suchText`/`enthaelt` aus `ansichten`); stellen (O10-2: „Auch unter …“ – Zahl der verschiedenen DIREKTEN Obergruppen je Gruppe im gezeigten Baum, die anderen Stellen mit Weg und Pfad, „liegt unter der Spitze“, Sperre beim Springen; Pfade über `pfadKind`/`GEMEINDE` aus `ansichten`; O10-3: `mehrfachWege` = dieselbe Zählregel mit den Stellen für den Hinweis, `wegText` = EINE Schreibweise „A › B“); gewollt (O10-3: Haken „gewollt“ des Hinweises „mehrere Obergruppen“ – Format, `istGewollt` nur solange die Obergruppen dieselben sind, `aendereGewollt` legt die eigene Änderung bei Konflikt auf den frischen Stand und wiederholt einmal; Speicher `organigramm/src/gewolltSpeicher.ts`, Kategorie `gewollt`, Halter `useGewollt.ts`); gruppenwechsel (O9-1: Wechseltage aus den Sommerferien, wer wechselt, Regeln/Routine/Leiter-Rechte für ChurchTools – Alter über `alterAm` in `shared/ct/datum.ts`, Routinen-Schritte in `shared/ct/routinen.ts`); gruppenwechselEinrichtung (O9-2: Einrichtung im Speicher, streng geprüft), gruppenwechselSicht (O9-2: wer sieht welche Stufen, Wechseljahr und Phase, je Stufe wechseln/bleiben/neu, Daten pflegen; O9-3: `ausnahmeStand` = Schalter oder Hinweis je Kind nach Phase und Recht an der Wechsel-Gruppe, `ausnahmeVomVorjahr`, `teilnehmerRolleAus`); `mitgliedschaft` kennt seit O9-3 auch Ausnahme setzen/aufheben/zurück (Status „zu löschen“, Nachlesen prüft den Status), `rechte` das Recht `statusAendern`; wechseltage (O9-4: welche Jahre in den Regeln von ChurchTools stehen – `jahrStaende` gegen `kinderFenster` aus `gruppenwechsel`, kein Speicher-Feld –, Regel „läuft aus“ `wechseltageStand`, Text für die Leitungen); `rechte` kennt `rechteVerwalten` (churchcore: administer persons)
├── shared/dienstplan/       # Regeln des Dienstplaners: termine (Liste, E3-2), start (Startseite, E3-3), plan (Matrix, E3-4), fenster + werWieOft (E3-5), auswertung (Z6: Einsätze und Verfügbarkeit je Person), sperren + sperrenSpeichern (Z2: Plätze, die der Zauberstab frei lässt; ein Wert je Dienstgruppe in der Entwurfs-Schublade, einziger Weg der Oberfläche `dienstplaner/src/useSperren.tsx`), einteilen (Schreibkern, E4-1), werKann (E4-2)
├── shared/anmeldung/        # Regeln der Anmeldungen: preis, formular (#474), uebersicht (#480), vorlagen, termin, felder, rechte (#486), bezahlung (#507), gestaltung + baukasten (A5)
├── anmeldungen/             # Anmeldungen: ChurchTools-Erweiterung für Veranstalter (#474, nur Erweiterung);
│                            #   Formular-Baukasten = Baukasten.tsx (+ BaukastenLeiste, FeldBearbeiten, useSchlange)
├── formular/                # Anmeldungen: öffentliches Formular, statisch – jede Gemeinde auf ihrem Webspace
├── dienstplaner/            # Dienstplaner: ChurchTools-Erweiterung für alle Dienstgruppen (Bauplan E2, vorerst nur Erweiterung)
├── organigramm/             # Organigramm: ChurchTools-Erweiterung, Gemeinde als Baum + Organisation weiterbauen (nur Erweiterung, Kürzel `organigramm`; Stand O7: Baum, Personen/Hinweise für Leitungen, Präsentation (Admins auch „Neue Gliederung“), Gruppen umhängen/anlegen, Mitglieder pflegen, Seite „Neue Gliederung“ (Plan und Umbau, im ⋯ des Reiters Organigramm, nur Admins), Ansichten Karten/Liste/von oben/von links/Mindmap mit „Anfangen bei“ (O7b), Organigramm als PDF mit Vorschau (O7b-4), Präsentation mit Kacheln/von oben/von links/Mindmap (O7b-5), Reiter „Kinder & Jugend“ (O9-2: Einrichtung aus der Kategorie `gruppenwechsel`, Wechseltage live aus dem Ferienkalender; O9-3: Ausnahme „Bleibt noch ein Jahr“ im Kind-Fenster, `ausnahmeTexte.ts`, Rechte je Wechsel-Gruppe beim Laden; O9-4: Unterreiter „Wechseltage“ für Bereichsleitung/Admins in `Wechseltage.tsx`, Status je Jahr aus den Regeln nur mit „Berechtigungen verwalten“ in `ladeRegelStand.ts`, Kopieren über `ui/bedienung/useKopieren.ts`), geführte Einrichtung des Zugangs (ER-5b, `Zugang*.tsx`, siehe `shared/ct/einrichtung.ts`) – Anleitung `docs/betrieb/ORGANIGRAMM.md`, manuelle Tests TF-ORG)
├── shared/protokolle/       # Regeln der Protokolle: dokument (Ableitung), speicher (Kopf + Teile), aufgaben, einrichten, vorlagen, platzhalter, gruppen (S1), hinweis (fällige To-Dos)
├── protokolle/              # Protokolle: ChurchTools-Erweiterung für Protokolle und To-Dos von Gruppen (Bauplan Protokolle, nur Erweiterung)
├── shared/website/          # Kern der neuen Gemeinde-Website (W1/W1b): modell (Seite = Abschnitte → Spalten → Bausteine, Gestaltung, Einstellungen mit Farben/Schriften/eigenem CSS, Speicherformat `website:v1:`, Gesamtprüfung), theme (Theme-CSS aus den Einstellungen), schriften (feste Schriftauswahl; die 14 WOFF2-Dateien + Lizenzen liegen in `schriften/`), aussehen (W3a-3: Regeln des Reiters Aussehen – Farben, Schriften, Kontrast-Hinweise), einstellungen (W3a-3b: Regeln des Fensters Einstellungen – Formular-Entwurf, Fußzeile, Meldungen), vorlagen (Abschnitt-Vorlagen), markdown (schlank, kein rohes HTML), html (Escape), render (Seite/Abschnitte/Bausteine → HTML, Vorschau = Bau), einrichten (Kategorien `entwuerfe-g<ID>`/`veroeffentlicht-g<ID>`; W3b-4a: die Website erkennt nur `entwuerfe-g`, je direkte Untergruppe eine `veroeffentlicht-g<Untergruppe>`, Untergruppen über `kinderVon` aus `shared/organigramm/gruppen.ts`), rechte (W3b-1: Stufen Kein Zugriff/Redakteur/Leitung je Gruppenrolle – Soll-Rechte, Stufe aus den gelesenen Rechten, Hinweis beim Start; W3b-4a: dasselbe `sollRechte` mit `unter` für die Rollen einer Untergruppe, `stufenZumNachziehen`, Hinweise je Untergruppe; die Mechanik steht in `shared/ct/rollenRechte.ts`), zugang (aus den EIGENEN Rechten am Modul und – W3b-4b – den eigenen Mitgliedschaften: `Zugang = { sieht, leitet }`, je „alle“ oder Untergruppen; `darfEigenesHtml`/`darfAussehenUndMenue` nur Website-Leitung, `darfFreigeben(zugang, bereich)` je Bereich, `sichtbareSeiten`, `bereicheFuerNeueSeite`), speicher (Kopf + Teile im Erweiterungs-Speicher, der EINE Anschluss, W3a-1), seitenListe (Pfade, neue Seite/Startseite, Menü), bearbeiten (W3a-2: Rechenregeln des Editors – Abschnitte einfügen/verschieben/kopieren/löschen, Spalten ändern ohne Verlust, Bausteine, Prüfung vor dem Speichern, Menü), schlange (Speichern eins nach dem anderen, Fehler zerstört nichts), sperre (wer bearbeitet gerade – eigener Wert je Seite und für die Einstellungen; die Regel steht in `shared/ct/sperre.ts`), status (W3b-2: Freigabe-Status je Seite als EIGENER Wert in Entwürfe – eingereicht/zurück mit Anmerkung/Löschen angefragt –, nach dem Vorbild der Sperre; kein Wert = Entwurf), freigabe (W3b-2: Online-Vergleich Entwurf ↔ „Veröffentlicht“ per Prüfsumme – seit W3b-4b je Bereich (`onlineSicht`), Freigeben in die Kategorie des Bereichs, Verschieben neu → nachlesen → alt löschen, Liste und Zähler je Rolle, Freigeben/Offline nehmen/Alles freigeben – schreibt den Entwurf unverändert mit demselben Anschluss wie das Speichern, liest nach, entfernt den Status erst danach), mailWerte (W3b-3: drei eigene Werte in Entwürfe – `website-leitung` = Rollen der Leitung (seit W3b-4a je Gruppe, der Wert der Website ohne `gruppe`), einziger Schreiber der Admin beim Festlegen der Stufen; `website-mail` = Schalter „Mails im Freigabe-Weg“, kein Wert = an; W3b-4c: `website-empfaenger` = Personen-IDs der Leitung der Website, Schreiber die Leitung der Website beim Öffnen, nur bei Abweichung, nie nach Lesefehler/leerer Liste), mail (W3b-3: reine Regeln – Empfänger je Anlass (`leitungVon` → `ohneMich`: erst vereinigen, dann je Person einmal, dann ohne den Handelnden), Bündeln je Person, Texte kurz mit Link (W3b-4c: mit Bereich), Absender-Gruppe `mailGruppe`, HTML-Schutz über `html.ts`), `website.css` (das eine Stylesheet, Gemeinde-Design – NICHT von den Quelltext-Wächtern `ui/design/*` erfasst), beitraegeTermine (W5-5-2: das EINE Abbild ChurchTools-Beiträge/Termine → `Beitrag`/`Termin`, wirft `InhalteUnlesbar` statt still leer zu sein, nie der Verfasser; `bildreihenfolgeFestigen` für die Bildreihenfolge), inhalteHolen (W5-5-3: holt Beiträge/Termine über einen hereingereichten Abruf – nur was eine Seite zeigt, `/posts` zweimal, Termine heute bis +6 Monate; nicht öffentlicher Kalender → `KalenderNichtOeffentlich`, der Dienst hält an), reinText (Beitragstext als HTML, kein Markdown), Bildansicht je Beitrag in `render.ts`/`bau/websiteBauen.ts`, reservierte Seitenadressen (`BAU_ORDNER`, `istReservierterPfad` in `modell.ts`)
├── shared/ct/rollenRechte.ts # Rechte an Gruppenrollen (`/permissions/group_role/{rolle}`): `Recht`, Nummern aus den Definitionen (`datenRechteNummernAus`), Soll gegen Ist (`rechteVergleichen`: setzen, entziehen nur was `verwaltet` meldet, `nachschieben`), der Ablauf mit Nachlesen (`rechteAusrichten`), `darfVerwalten`, Rollen lesen (`gruppenRollenAus`) – EINE Stelle für Protokolle und Website (W3b-1); Rechte an Gruppenart-Rollen bleiben in `gruppenart.ts`
├── shared/ct/mitglieder.ts  # Mitglieder und Rollen aus CT (isLeader/sortKey) für alle Apps; `shared/organigramm/mitglieder.ts` leitet nur weiter. „Mitgliedschaft aktiv“ = `istAktiveMitgliedschaft` in `shared/ct/gruppen.ts`
├── shared/ct/einrichtung.ts # Einrichtungsassistent aller Erweiterungen (ER-2, Bauplan `einrichtung-planung/`): Soll als Punkte (Ablage, Rechte, eigener Punkt), `einrichtungPruefen` (nur lesend; Lesefehler = „nicht prüfbar“, nie „fehlt“), `einrichtungAusfuehren` (nach Vorschau, erst Ablagen, dann Rechte, jeder Schritt nachgelesen, nie entziehen; `nachAblagen` = Auswahl merken). Oberfläche `ui/einrichtung/` (Fenster, Prüfliste). Je App nur das Soll als Daten + Wächter gegen die Rechte-Tabelle der Anleitung – Vorbild `shared/gebetsabend/einrichtungSoll.ts`, Dienstplaner `shared/dienstplan/einrichtungSoll.ts` (ER-3: Rechte je Rolle und Gruppe, auch außerhalb der Erweiterung über `FremdesRecht`; 301/306 nur geprüft), zweite App `shared/anmeldung/einrichtungSoll.ts` (ER-6a: kein stilles Setzen mehr für Einstellungen/Vorlagen/Ansichten; `vonHand` = nur prüfen, `fremd` = Ablagen der Nachweise gehören nicht dazu), Musik-App `shared/musik/einrichtungSoll.ts` (ER-5a, nur Erweiterung: Dienst `client/src/services/ctEinrichtung.ts`, Zeile unter Einstellungen → Verwaltung über `hooks/useEinrichtung.ts`; Team-Gruppen stehen NUR in `musicianGroupIds`/`noteRoles`; jede Admin-Person gibt sich ihre Rechte selbst, `shared/musik/eigenerZugang.ts`; Demo `cd client && npx vite --mode extension` → `…/ccm/musik-app/?demo=einrichtung&fall=neu`); Organigramm `shared/organigramm/zugangSoll.ts` (ER-5b, Grund-App: Dienst `organigramm/src/zugangDaten.ts`, Fenster `Zugang*.tsx` – „Einrichten…“-Dateien dort gehören zu Kinder & Jugend; Auswahl wird NICHT gespeichert, jeder heutige Träger ist ein Punkt; Demo `?demo=zugang…` in `demoZugang.ts`). Träger lesen, Namen und Status-/Rollen-Wahl für Anmeldungen und Organigramm gemeinsam: `shared/ct/einrichtungAuswahl.ts`, `ui/einrichtung/traeger.ts`, `ui/einrichtung/ZugriffWahl.tsx` – nie nachbauen
├── shared/ct/sperre.ts      # die Schreibsperre „eine Person schreibt, alle lesen“ (Regel, Zehn-Minuten-Grenze, Typen): `sperreLage`, `sperreVon` – EINE Stelle für Protokolle (Sperre im Kopf der Sitzung) und Website (eigener Wert je Seite)
├── shared/ct/teile.ts       # große Werte in Teilen (Kopf + gepackte Teile, 10.000 Zeichen je Wert): `teileBauen`, `textAusTeilen`, `pruefsumme` – EINE Stelle für Protokolle und Website
├── shared/ct/teileSpeichern.ts # der EINE Ablauf zum Speichern in Teilen (Teile → nachlesen → Kopf → nachlesen → alte weg), Protokolle (auch Beginnen) und Website
├── shared/propresenter/     # Regeln für ProPresenter (Dienstplaner A17, ohne Netz): soll (Ablauf → Soll-Liste der Playlist, Lieder über `vergleich` in NFC, Arrangement), zusammenfuehren (Aktualisieren über die Merkliste – Vorbereitetes bleibt, Kniff `zurueck`, `merklisteNachSchreiben`), mitschalten (nur live, Stelle über `liveListe`), abgleich (Pause bei Live, erstes Befüllen immer), termin (welcher Termin gilt, 1 h Nachlauf, `playlistName` = Datum, bei zwei Terminen am Tag mit Uhrzeit), ablage (A17-2a: Lebenszeichen/Merkliste/Auftrag in der Kategorie `dienstplaner-propresenter`, je Rechner eine eigene Kennung, „verbunden“ < 5 Min, Stand eines Auftrags erst über die Quittung), einrichten (A17-6f: `instanzAus` – die EINE Regel, mit welchen Adressen die Brücke spricht: `https://<ein Name>.church.tools`, geprüft am getippten Text; Brücke und `brueckeOffenFuer` im Dienstplaner, eigene Domains nicht; A17-6d: `ppAblageEinrichten` – erst suchen, nur Fehlendes anlegen über `kategorieSicherstellen`, nachlesen, Lesefehler = nichts schreiben, keine Rechte; `EINRICHT_ZEILE` = die Zeilen aus `docs/betrieb/PROPRESENTER.md` (nur dort), `BRUECKE_AKTUELL` = `BRUECKE_VERSION` der Skripte (Wächter-Test), `brueckeVeraltet` für „Neue Version“; Oberfläche `dienstplaner/src/PpEinrichten.tsx`, Knopf nur mit `create custom category` am Modul UND „Berechtigungen verwalten“ – sonst „Nicht prüfbar“, Einrichtungs-Bauplan Regel 3); geschaltet wird über `shared/ct/liveKlick.ts` (`wechselSchreiben` – dieselbe Abfolge wie ein Klick in der Live-Ansicht), angemeldet mit der Cookie-Regel `shared/ct/sitzungCookie.ts`; Schlüssel `p:<id>`/`h:vor`/`h:beginn` in `typen.ts` sind Datenvertrag der Merkliste
├── shared/gebetsabend/      # Regeln des Gemeinde-Streams (früher Gebetsabend): zugang (StreamID/Passwort), links (VDO.Ninja), zustand (Player-Meldungen), einrichten (G1)
├── gebetsabend/             # Gemeinde-Stream (früher Gebetsabend; Kürzel `gebetsabend` bleibt): ChurchTools-Erweiterung, überträgt interne Veranstaltungen per VDO.Ninja an Mitglieder (Bauplan Gebetsabend, nur Erweiterung)
├── bruecke/                 # ProPresenter-Brücke des Dienstplaners (A17-2b, A17-2c-1, A17-2c-2, Probe 2d am 11.12.2026 in der Test-Instanz): Node-Programm auf dem PP-Rechner, läuft mit tsx (`npm start -w bruecke -- --ordner <pfad>`); Anschluss an ChurchTools = `shared/ct/ctVerbindung.ts` (seit W5-2 geteilt mit dem Bau-Dienst; Test-Attrappe `ctVerbindung.testutil.ts`) (Anmeldung über `whoami?login_token=` – der gemessene Weg, die alte Schnittstelle braucht die Sitzung; der Schlüssel in keiner Meldung –, Sitzung nach 23 h erneuert – sie lebt genau 24 h –, 401 → `whoami` entscheidet wie `fehlerAus` im Browser, höchstens eine Anmeldung je Minute, Bremse nach 429, Uhr aus dem `Date`-Kopf; `modulPort`/`altPort` wie im Browser), `pp.ts` (Strom `/v1/status/updates` mit Neuverbinden und Stille-Wächter), `runde.ts` (A17-2c-1: jede Minute Termin wählen, Soll-Liste, Pause, Playlist ganz schreiben und nachlesen, Merkliste in der Ablage – die Merkliste in der Hand ist maßgeblich, vor dem nächsten Schreiben nach PP muss sie in der Ablage stehen –, Lebenszeichen in der Uhr von CT bei Änderung oder alle 2 Min, Auftrag während der Pause alle 10 s, Quittung erst nach dem Lesen bzw. Nachlesen der Playlist; Sperre fürs Mitschalten um das eigene Schreiben nach PP), `mitschalten.ts` (A17-2c-2: PP live → Live-Agenda wie ein Klick – `mitschaltZiel`, `wechselSchreiben` mit `wechselLageAus` aus `shared/ct/liveKlick.ts` (dieselbe Lage wie die Live-Ansicht, wirksame Zusatzzeit), danach `verlaufSchreiben` mit `anlegen: false` (Kategorie „Live-Verlauf“ nie anlegen); Meldung + vorige beim Eintreffen festgehalten, Startwert nach jedem Verbinden, Vorprüfung ohne Anfrage, eine Schlange; nicht gespeicherte Wechsel bleiben in der Hand und werden jede Minute nachgetragen, Überschriebenes steht wieder aus – `gelesenUebernehmen` in `shared/ct/liveVerlauf.ts`, dieselbe Regel wie `useVerlauf`), `ablage.ts` (Kategorie nur finden, nie anlegen; jeder Wert nachgelesen; nie zweimal anlegen), `ppPlaylist.ts` (Playlist lesen/anlegen/schreiben, Bibliotheken, Arrangements, Reparatur nach §9), `aufwachen.ts` (Ruhezustand), `einstellungen.ts` (Datei + Schlüssel-Datei mit chmod 600, eigene Kennung beim ersten Start; `instanzPruefen` = Regel `instanzAus` für Datei und Seite, vor jeder Anfrage; andere Instanz (`andereInstanz`) → alter Schlüssel zuerst weg, neue Kennung, Modul zurück auf Vorgabe; seit A17-5c atomar geschrieben von der Seite: `einrichtungPlanen`/`tokenSchreiben`/`portSpeichern`); **Einrichtungsseite (A17-5)**: `seite/server.ts` + `seite/wache.ts` (nur `127.0.0.1`, Port 47817 oder ausweichen, `Host`/`Origin`/`Sec-Fetch-Site`/JSON geprüft, CSP ohne Fremdes), `seite/inhalt.ts` (HTML/CSS/JS als Text, nur `textContent`), `seite/stand.ts` (Zeilen aus dem Stand), `seite/wege.ts` (A17-5c: die Wege und ihre Regeln – anmelden nur ohne Betrieb oder bei abgelehntem Schlüssel, nie zwei Vorgänge gleichzeitig, ein unveränderter Port wird nicht festgeschrieben, Port ändern = öffnen → speichern → umleiten → alten schließen; `start.ts` verdrahtet nur), `protokoll.ts` (Ringpuffer 200, schwärzt Geheimnisse roh und URL-kodiert), **als Programm (A17-6b):** `version.ts` (fest eingesetzt von `bruecke/buendeln.mjs` – der EINEN Stelle für esbuild, auch fürs Paket –, aus dem Repo `package.json`; `--version`), Standardordner `standardOrdner()` in `einstellungen.ts` (Mac `~/Library/Application Support/ProPresenter-Bruecke`, Windows `%LOCALAPPDATA%\ProPresenter-Bruecke`; `~/propresenter-bruecke` nur noch mit `--ordner`), `laeuft.ts` + `programm.ts` (nur eine Brücke je Ordner: `laeuft.json` exklusiv angelegt, gilt nur bei lebendem Prozess UND gleicher Lauf-Kennung unter `GET /programm`; ein zweiter Start endet vor dem Öffnen der Seite mit 0; der Betrieb startet erst, wenn der Ordner gehalten ist; entfernt wird nur der eigene Eintrag), `protokollDatei.ts` (`protokoll.txt` mit Datum, 1 MB + `protokoll.alt.txt`, schreibt erst nach `freigeben()`, Fehler leise; Absturzgrund über `absturzHaken`), Probe `bruecke/probe-programm.mjs` (CI-Schritt „ProPresenter-Brücke als Programm“), **Paket und Einrichtung (A17-6c):** `paket.mjs` (ruft nur `buendeln()`, Version aus dem Tag `bruecke-v*`, Node 26 von nodejs.org mit Version + SHA-256 aus `bruecke/node.json`, je System ein Archiv mit `programm/` + `SHA256SUMS`; reine Regeln getestet in `paket.test.mjs`, dort auch der Wächter: Version, Ordnername, Archivnamen, Autostart-Name gleich in Skripten, Probe und Workflow), `einrichten.sh`/`einrichten.ps1` (eine Zeile aus `main`, Version im Skript, `--quelle` für den Trockenlauf; tauschen nur `programm/`, vor dem Tausch ändert nichts, neue meldet sich nicht → alte zurück; beendet wird nur node aus dem eigenen `programm/`; Mac LaunchAgent `io.github.falwin.propresenter-bruecke` mit Neustart nur nach Fehler-Ende, Windows Run-Eintrag + Startmenü über `conhost.exe --headless`; entfernen fragt vor den Daten, nie etwas in ChurchTools), `probe-einrichten.mjs` + Workflow `bruecke-release.yml` (bauen → prüfen auf macos-15, macos-15-intel, windows-2025 → erst dann veröffentlichen, `make_latest: false`; PRs auf `bruecke/**` = Trockenlauf, `shared/` nicht – vor dem Release von Hand auf `main`), `spiegel.ts` (A17-6a: Spiegel der Merkliste `merkliste.json`), `betrieb.ts` (der Betrieb, startbar/anhaltbar ohne Neustart), `einrichten.ts` (A17-5c: Passwort → ggf. Zwei-Faktor-Code (halbe Sitzung ≤ 5 Min) → Anmelde-Schlüssel → Probe-Anmeldung mit dem Schlüssel, dieselbe Person → Dateien schreiben und nachlesen; Regeln aus `shared/ct/anmeldung.ts`, Bremse 5 Fehlversuche/1 Min; nichts wirft, geloggt wird, solange das Passwort geschwärzt ist; nie `DELETE …/logintoken`), `ppSuchen.ts` (Mac: `defaults read com.renewedvision.propresenter networkPort` + `/version`); ein abgelehnter Schlüssel (`ctVerbindung.schluesselAbgelehnt()`) bietet neu anmelden an und löscht nichts; Tests laufen im Client-Testlauf mit. 403 von ChurchTools oder dazwischen: `shared/ct/verbot.ts` (Browser und Brücke)
├── baudienst/               # Bau-Dienst der Website (W5-2, lokal): Node-Programm (`npm run lokal -w baudienst`, Werte aus `baudienst/.env.lokal`), ein Lauf = Veröffentlicht-Kategorien lesen (Lese-Konto, nur lesend) → `bauStand`/`websiteBauen` (W5-1) → Bilder (anonym) und eigene Schriften (Sitzung) holen → nach `ZIEL_ORDNER/aktuell` schreiben. `lauf.ts` (Ablauf, Abbruchregeln, Fingerabdruck-Abkürzung), `ziel.ts` (Fremd-Schutz `fremdeNamen`, Tausch `.neu-`/`.alt-`), `einstellungen.ts`, `start.ts` (ohne Logik), `sperre.ts` (Lauf-Sperre `.baudienst-sperre/` auf dem Webspace, nur ein Schreiber gleichzeitig, W5-4d-1), `Dockerfile` (W5-4c, Image `churchtools-website-baudienst`, Tag `baudienst-v*`, `baudienst-release.yml`, CI-Job `baudienst-image`). Blockierende Warnungen (`istBlockierend` in `shared/website/bau/bauStand.ts`) = nichts schreiben. Seit W5-5-3 holt `lauf.ts` Beiträge und Termine OHNE Anmeldung (`ctVerbindung.oeffentlich`, `shared/website/inhalteHolen.ts`) vor `websiteBauen`; Fehler dabei = abbrechen, nie „leer“; kein eigener Fingerabdruck (der von `websiteBauen` enthält sie schon). Siehe `docs/betrieb/WEBSITE.md`, „Bau-Dienst (W5-2, lokal)“; Tests laufen im Client-Testlauf mit
├── anmelden/                # Anmelden: ChurchTools-Erweiterung für ALLE Gemeindeglieder mit Login (Paket L der Anmeldungen, nur Erweiterung, Kürzel `anmelden`, Menüpunkt „Anmelden“; Stand L1: „Für wen?“ (`signUpPersons`) + Liste der offenen Veranstaltungen der Anmeldungen mit Etikett „angemeldet“/„angefragt“, nur lesen – `laden.ts` liest `/groups?is_open_for_members=true` + je Gruppe `/publicgroups/{id}`, ob eine Gruppe zur Erweiterung gehört, entscheidet `veranstaltungAus` in `shared/anmeldung/oeffentlich.ts`, Regeln in `shared/anmeldung/offene.ts`; eigene ZIP am Release der Anmeldungen `anmeldung-v*`, kein eigener Tag – `anmeldungen-release.yml`, EIGENER Schritt mit `VITE_KEY: anmelden`; Demo `npm run dev -w anmelden` → `…:5195/ccm/anmelden/?demo`, `?demo=leer`, `?demo=fehler`; Testfälle TF-ANMELDEN)
├── website/                 # Website: ChurchTools-Erweiterung, die Website der Gemeinde pflegen (Bauplan Website, nur Erweiterung, Kürzel `website`; Stand W3b-4c (nach W3c-3): Einrichten, Seitenliste, Vorschau, Seiten anlegen/löschen, **Bearbeiten direkt in der Vorschau** (Bedien-Schicht im iframe + Nachrichten nur aus dem eigenen iframe, Fenster Einfügen/Gestalten/Baustein/Seite einstellen, Speichern von selbst, Sperre je Seite; **W3c-1: neue Schicht** – `ebene.skript.txt` (alles Sichtbare, Ereignisse) + `ebene.kern.txt` (Kollisionsregel und Textmodell ohne Seite prüfbar, Lesen/Zeichnen des bearbeiteten Textes ohne `execCommand`) + `ebene.css`, `ebene.testutil.ts` spielt sie in den Tests nach; **Text direkt tippen** mit `textAenderung.ts` (tippbare Felder, Text → Seite, Gegenprobe) und `nachricht.ts` (Punkt 5: der Text ist die einzige Nachricht mit Inhalt); **W3c-2: Ziehen** (Griffe in `ebene.skript.txt`, die Rechnung nur in `shared/website/bearbeiten.ts` – `abschnittVerschiebenNach`/`bausteinVerschieben`, Nachricht `verschieben`) und **Rückgängig/Wiederholen** (`seitenVerlauf.ts`, Knöpfe + Strg/Cmd+Z in `Seitenarbeit.tsx`); **W3c-3: Maße ziehen** (Spalten-Griff rastet auf Aufteilungen gleicher Spaltenzahl – `aufteilungZiehen` in `shared/website/bearbeiten.ts`; Abstand-Pille mit am Stylesheet gemessenen Stufen – `gestaltungAendern`, eine Regel für Fenster und Ziehen; Nachrichten `aufteilung`/`abstand`); Markdown mit **Escape** (`\*` …) und Rückweg `markdownAusBloecken` in `shared/website/markdown.ts`, Vergleich mit dem Stand davor in `markdown.golden.json`), **Aussehen** (W3a-3a: Farben/Schriften/CSS, Kontrast-Hinweis, Schriften als `data:`-Teile des Bündels; Ablauf Sperre+Schlange gemeinsam in `useSperrarbeit`), **Einstellungen** (W3a-3b: Fenster über den letzten Reiter; Aussehen + Fenster teilen EINEN Arbeitsstand samt Sperre im `EinstellungenProvider`), **Nachziehen** (W3a-3c: nach dem Speichern der Einstellungen liest der Reiter Seiten nur sie neu – zweiter `useLaden`) **Rechte** (W3b-1: Stufen je Rolle beim Einrichten in `Einrichtung.tsx`, später „Wer darf was“ im Fenster Einstellungen in `WerDarfWas.tsx`, Schreibteil `rechte.ts`, Start-Prüfung `RechteHinweis.tsx`; Redakteure sehen kein Aussehen/Einstellungen/Menü/Eigenes HTML; **W3b-4a Untergruppen:** je direkte Untergruppe ein Abschnitt in „Wer darf was“, `untergruppeRechteSetzen` = Kategorie → Rechte der Untergruppe → Website-Rollen nachziehen → Leitung festhalten) **Bereiche** (W3b-4b: Feld `bereich` an der Seite, `Zugang = { sieht, leitet }` in `shared/website/zugang.ts` – Untergruppen sehen nur ihre Seiten (`sichtbareSeiten`), ihre Leitung gibt nur sie frei (`darfFreigeben(zugang, bereich)`), Website-Mitgliedschaft geht vor, ohne Bereich Hinweis; Vorschau/Adressen/„Neue Seite“ mit ALLEN Seiten; „Bereich“ in `SeiteEinstellen.tsx` nur Website-Leitung; Freigeben in die Kategorie des Bereichs, Verschieben = neu schreiben → nachlesen → alt löschen (`bleibtIn`), Online-Vergleich je Bereich `onlineSicht`) **Freigabe** (W3b-2: `Freigaben.tsx` = Reiter mit Liste, Vorschau, Freigeben/Zurück/Löschen/Offline/Alles freigeben; `FreigabeLeiste.tsx` = Etikett + Einreichen/Veröffentlichen an der Seite; `freigabeAnzeige.ts` = Worte; der Rahmen `App.tsx` liest Entwurf + Online-Stand für Liste UND Zähler am Reiter; Redakteure reichen ein und fragen das Löschen nur an) **Mails** (W3b-3: `mailVersand.ts` stellt Schalter, Leitung, Mitglieder und den Baustein `ui/ct/mailSenden.ts` zusammen – nie vor dem nachgelesenen Status, nie ein Fehler der Handlung; `MailSchalter.tsx` = Haken im Fenster Einstellungen, `leitungFehler.ts`; Hinweise in `freigabeAnzeige.ts`; **W3b-4c Mails je Bereich:** Seite eines Bereichs → Leitung der Untergruppe live + Leitung der Website aus `website-empfaenger`, den `empfaengerNachziehen` beim Öffnen (Effekt in `App.tsx`) festhält; gesendet mit einer Gruppe, in der der Handelnde Mitglied ist) **Bilder (W4-2a):** Fenster „Bild wählen“ (`BildWaehlen.tsx`, zweites `Sheet` über dem Baustein, Kachel `ui/bedienung/BildKachel`) und Bildfeld (`BildFeld.tsx`) in Bild, Bild + Text, Galerie (Mehrfachwahl, E-W37) und Abschnitt-Hintergrund; die Ablage liest der `BilderProvider` einmal je Seite (`bildablage.ts`, Regeln in `shared/website/bilder.ts`: nur Einträge mit Bild-Kennung, neueste zuerst; Hochladen gilt erst, wenn das Bild in der neu gelesenen Liste steht, auch nach einem Fehler beim Hochladen); verkleinert wird im Browser (`bildVorbereiten.ts`, Kern `ui/dateien/bildVerkleinern.ts` – auch für die Antrag-Bilder der Anmeldungen: 2400 px, PNG bleibt PNG, sonst JPEG, SVG nie, höchstens 40 MB); die Adresse eines Bildes im Editor immer über `bildAdresseFuer` (`vorschauHtml.ts`); „Keine Beschreibung“ = `ohneBeschreibung: true` am Baustein, der Renderer schreibt dann `alt=""` (`bildAlt` in `render.ts`) **Bilder (W4-2b):** Bildbeschreibung ist Pflicht (E-W35) – `shared/website/bildPflicht.ts` (`bilderOhneBeschreibung`/`fehltVorDemOnline`: Bild, Bild + Text, jedes Galerie-Bild; leer, Leerzeichen oder der Vorlagen-Text `PLATZHALTER_ALT` ohne Haken, oder noch das Platzhalter-Bild; Hintergründe nie); gesperrt sind nur Einreichen (`statusSetzen`) und Veröffentlichen (`gibFrei` – Editor, Reiter „Freigaben“, „Alles freigeben“), Speichern geht immer, Online-Seiten bleiben unberührt; „Löschen“ im Fenster „Bild wählen“ nur für die Leitung der Website (`darfAussehenUndMenue`, über `Seiten` → `Seitenarbeit` → `BilderProvider loeschen=`): `shared/website/bildBenutzung.ts` zählt Entwürfe + JEDE Veröffentlicht-Kategorie + Logo, jeder Lesefehler/unlesbare Stand = „unklar“ = gesperrt, `ablageBildLoeschen` (`bilder.ts`) prüft frisch, löscht per `DELETE /files/<dateiId>` und belegt per Neulesen; `BAUSTEIN_NAMEN` liegt seitdem in `shared/website/bausteinNamen.ts`; **W4-3a Logo:** Karte `LogoKarte.tsx` im Reiter „Aussehen“ (`App.tsx` stellt den Reiter in einen `BilderProvider`), wählt über dasselbe Fenster „Bild wählen“ (`benutztAls` → `ausserdemName` in `bildBenutzung`: „Logo“ statt „Dieser Baustein“), „Entfernen“ lässt die Datei in der Ablage, Name/Maße über `useBildAuskunft` (`bildAuskunft.ts`), Demo `?demo=logo` **W4-3b Eigene Schrift:** Fenster `SchriftWaehlen.tsx` (nur WOFF2 bis 1 MB, `schriftPruefen.ts` vor jedem Hochladen), Schriften liegen in derselben Wiki-Seite wie die Bilder (`ablageSchriftenAus` neben `ablageBilderAus`, EIN Lesen, `BilderLage.schriften`, allgemeines `ablageHochladen`); `datei` einer eigenen Schrift = ChurchTools-Dateinummer als Zeichenfolge, überall derselbe Schlüssel (`schriftDateien`, `schriftAdresse`, `Schriftspeicher`), im CSS die interne Familie `w-eigen-<Nummer>` (`eigeneFamilie`); Vorschau: drei Zustände in `useSchriften` (Liste nicht da = still, Datei nicht in der Liste = „Schrift fehlt“ abgeleitet, Laden scheitert = vorübergehend), die Vorschau steht in Seitenarbeit, Aussehen und Freigaben unter einem `BilderProvider`; Demo `?demo=schrift` – Anleitung `docs/betrieb/WEBSITE.md`, Testfälle TF-WEBSITE)
└── ui/                      # gemeinsame Browser-Bausteine aller Apps (Alias @ui, Dienstplaner E1, Anmeldungen #474)
    ├── design/              # _variables.scss (Tokens; helle Farben im Mixin `hell` in _farben.scss), _mixins.scss, _grundregeln.scss (Reset + Erweiterungs-Lehren),
    │                        # thema.ts (hell/dunkel wie ChurchTools, docs/entwicklung/dunkelmodus.md)
    ├── icons/               # icons.tsx (Line-Icons)
    ├── fenster/             # Sheet (Modal), FensterEbene (jedes Fenster ganz oben, unter #root), useOverlayKeyboardInset, appHeight
    ├── bedienung/           # Segment, Schalter, KopfKnopf (Seitenkopf, `neu` = grün), OptionWaehlen (S2), ZeilenKnopf (eckig in Listen), useNeuAnlegen (Anlegen: groß grüner KopfKnopf, Handy SchwebePlus – Abwesenheiten, Lieder), FilterKnopf + ZeitraumKnopf + useAufklapp (aus dem Dienstplaner, auch Abwesenheiten), SchwebePlus, ReiterLeiste (unten/oben), useMedienAbfrage (HANDY_BREITE), DatumKachel
    ├── teilen/              # shareFile, sharePdf (+ oeffnePdf), listenPdf, qr; svgSeitenPdf (SVG-Seiten → PDF), pdfSchrift (PDF-Schrift „Gemeinde Sans“ = gekürzte Lato, `schrift/` + HERKUNFT + OFL)
    ├── anmeldeformular/     # Anmeldeformular, wie Gäste es sehen (A5): Baukasten + Vorschau in der Erweiterung, öffentlich ab A6
    ├── ct/                  # Verbindung einer Erweiterung zu ChurchTools: verbindung.ts, fehler.ts (ApiError), basis.ts,
    │                        #   fehlerMeldung.ts (was bei Fehlern gesagt wird), ich.ts (wer angemeldet ist, Gemeinde, Gruppen),
    │                        #   logo.ts (Logo der Gemeinde fürs Papier), mailSenden.ts (der EINE Sende-Baustein für Mails über
    │                        #   ChurchTools: `sendEMailToPersonIds`, Nachlesen im Protokoll, `UnklarObVerschickt` – Anmelde-Tool UND Website, W3b-3)
    └── erweiterung/         # Erweiterungs-Bau: viteErweiterung (fasst zusammen), cssBereich, kopfInDenInhalt;
                             #   ErweiterungsSeite (Kopf, Laden, Fehler, Version; Reiter, Gruß, unten), ErweiterungsRahmen (ohne Kopf), FehlerKasten
```

## Konventionen

- **Mehrere Sitzungen arbeiten gleichzeitig in diesem Repo – zwei Regeln seit 22.10.2026 (Alwin):**
  1. **CHANGELOG-Einträge nie direkt in `CHANGELOG.md`**, sondern als eigene Datei je PR in `changelog.d/`
     (Zweig ohne Präfix als Name, Format in `changelog.d/README.md`). Sonst macht jeder fremde Merge den eigenen
     PR konflikthaft. Der Release führt sie zusammen (`npm run changelog -- --version X.Y.Z`).
  2. **Staging nur auf Zuruf – auch `main` (seit 23.10.):** Nichts baut mehr von selbst. Wer Alwin etwas zeigen
     will: `gh workflow run staging.yml --ref <zweig>`, dann die Version (`staging-<zweig>-<sha>`) nennen.

### Allgemein

- TypeScript überall – kein `any` ohne Kommentar und Begründung
- Zentrale/geteilte Typen in `shared/types/` – niemals lokal duplizieren
- Commits auf Deutsch mit Conventional-Commit-Präfix (`feat:`/`fix:`/`docs:`/`ui:`/`chore:`),
  klein und präzise; pro abgeschlossenem Teilschritt ein Commit
- **Große Dateien wachsen nicht weiter** (`ui/design/dateiGroesse.test.ts`, #1317): höchstens 800 Zeilen bzw. die
  eingetragene Obergrenze – Obergrenzen nie erhöhen und keine neuen Einträge, sondern etwas herauslösen
- **Formatierung macht Prettier, nicht die Hand** (#198): `npm run format` vor dem Commit; die CI
  prüft es mit `npm run format:check` und schlägt sonst fehl. Wichtig zu wissen: **ESLint prüft
  Formatierung NICHT** – `eslint-config-prettier` schaltet alle Formatregeln ab (steht in
  `eslint.config.mjs` deshalb ZULETZT). Vor diesem Schritt war der Stil unbemerkt auseinandergelaufen
  (86 Dateien). Betroffen sind `ts/tsx/scss/json/md`, also auch `CHANGELOG.md` und die `docs/`.
- **ESLint: EINE Flat Config im Wurzelverzeichnis** (`eslint.config.mjs`, ESLint 9 – #279). Vorher lagen
  vier fast identische `.eslintrc.cjs` in `client/`, `server/`, `shared/` und `e2e/`; `no-explicit-any`
  stand viermal da. `npm run lint` = `eslint .` prüft jetzt **alles**, auch `shared/`, `e2e/` und
  `scripts/` (die fielen vorher stillschweigend heraus). Zu wissen:
  - **Null Warnungen, erzwungen** (#406): `npm run lint` läuft mit `--max-warnings 0`, die CI ruft genau
    dieses Skript. Eine Warnung ist damit ein Fehler. Kein `eslint-disable` als Ausweg – die vier
    Warnungen, die dauerhaft leuchteten, ließen sich alle an der Ursache beheben.
  - **Typbewusste Regeln sind an** (`recommendedTypeChecked`). Damit greifen `no-floating-promises`
    und `no-misused-promises` – ein vergessenes `void`/`await` ist ein Fehler, keine Stilfrage.
  - **`no-console` gilt im Server** (`warn`/`error` erlaubt, `console.log` pro Stelle freizugeben).
  - Bewusste Ausnahmen, jeweils im Config-Kommentar begründet: `checksVoidReturn.attributes` aus
    (React-Idiom `onClick={async …}`), in Testdateien die `no-unsafe-*`-Familie aus (feuert auf
    `JSON.parse`/Mocks), Tooling- und Sonden-Dateien ohne Typprüfung.
  - ⚠️ **ESLint 9 meldet ungenutzte `eslint-disable`-Kommentare von selbst.** Dadurch fielen fünf
    wirkungslose `no-console`-Ausnahmen auf – die Regel war gar nicht aktiv. Ein Disable ohne aktive
    Regel ist Deko; jetzt zeigt der Lauf das.

### Frontend

- Komponenten: PascalCase (`ChordChart.tsx`)
- Hooks: camelCase mit use-Prefix (`useSetlist.ts`)
- Services: camelCase (`churchtoolsApi.ts`)
- Styles: `Component.module.scss` – eine Datei pro Komponente
- Globale Variablen nur aus `ui/design/_variables.scss`. **Einzige Ausnahme: `--sat`** – die
  iOS-Safe-Area oben wird in `main.tsx` gemessen (siehe unten), kommt also aus JS, nicht aus SCSS.
- **Abstand nach oben immer `max(20px, var(--sat, env(safe-area-inset-top, 0px)))`, NIE `env()` direkt**
  (#187): iOS setzt `env(safe-area-inset-top)` beim Schließen eines Modals kurz auf 0 → mit `env()`
  schrumpft die Kopfleiste im Transient und die ganze Leiste springt sichtbar. `main.tsx` misst den
  echten Wert über ein verstecktes Probe-Element und hält ihn stabil in `--sat`; nur eine echte
  Orientierungsänderung darf ihn senken. `env()` bleibt Fallback → keine Regression ohne JS-Messung.
- **Dialoge müssen die iOS-Tastatur aussparen** (#207): Jedes Vollbild-Overlay mit Eingabefeldern ist
  `position: fixed` (NIE `absolute` – sonst scrollt es mit dem Dokument mit) und nutzt den Hook
  `ui/fenster/useOverlayKeyboardInset` + `padding-bottom: calc(… + var(--kb, 0px))`. Der Hook misst die
  Tastaturhöhe am `visualViewport` und holt den von iOS hinterlassenen Dokument-Scroll zurück; ohne
  ihn liegen Trefferlisten/Knöpfe unter der Tastatur und die Kopfleiste bleibt verrutscht. Gilt für
  `Sheet` (alle Dialoge), das Punkt-Fenster (`ui/ablauf/PunktFenster`, mit `LiedVerknuepfen`) und den `ChordEditor`.
  **Eine Tastatur gibt es nur, solange in einem Feld geschrieben wird** (`schreibtGerade`, 30.10.2026): iOS meldet
  den `visualViewport` manchmal noch klein, wenn sie längst zu ist – dann zeigte jedes neue Fenster nur den Schleier
  (0 px hoch). Zusätzlich behält ein Overlay immer `FENSTER_PLATZ_PX`.
  **Ruhe statt Pixel-Verfolgung** (18.11.2026): iOS feuert während der Tastatur-Animation viele `visualViewport`-Ereignisse –
  `--kb` wird deshalb erst `TASTATUR_RUHE_MS` nach dem letzten geschrieben (Schließen = 0 gilt sofort), der Dokument-Scroll
  wird dagegen bei jedem Ereignis zurückgeholt – **immer mit `seiteNachOben()`** (`behavior: 'instant'`), nie mit einem
  schlichten `scrollTo` auf 0/0: ChurchTools setzt `scroll-behavior: smooth` auf `html`, die Seite kroch dann ~4 s ruckelnd
  zurück (Quelltext-Wächter `quelltexteSeiteNachOben.test.ts`). Solange die Tastatur offen ist, trägt der Overlay `data-tastatur`:
  `Sheet.module.scss` verankert das Fenster dann OBEN (Kopf steht, nur die Unterkante folgt) und das fokussierte Feld
  wird in seinem Scrollbereich ins Bild geholt – von Hand (`feldZeigen` mit `listenScroll`), **nie `scrollIntoView`**:
  das scrollt alle Behälter darüber und verschob in ChurchTools schon die ganze Seite (`feldInsBild: false` für den
  Lied-Editor, dessen CodeMirror den Cursor selbst führt). Neue Overlays mit Eingabefeldern: Hook + `[data-tastatur]`-Regel übernehmen.
- **Ein 401 heißt „Sitzung abgelaufen" und führt zum Login** (#186, #210, #211): Der globale Fänger
  sitzt in **`services/api.ts`** (`setSessionExpiredHandler`, registriert in `App.tsx`) – bewusst in
  `apiFetch` und nicht mehr am QueryClient, denn `services/annotations.ts` und
  `services/userSettings.ts` rufen `apiFetch` direkt auf; am QueryClient blieben ihre 401er
  unsichtbar (#211). Kein Screen darf 401 selbst als „Erneut versuchen" anbieten – das war die alte
  Sackgasse, aus der nur Ab-/Neuanmelden half.
  ⚠️ **Ausnahme `/api/auth/…`** (`isAuthPath`): Dort ist 401 = „falsches Passwort", nicht
  „Sitzung abgelaufen". Ohne die Ausnahme löste ein Tippfehler beim Login das Abmelden samt
  Geräte-Aufräumen aus und **löschte die Offline-Reserve** (#210).
  **Seit dem 23.09.2026 kommt davor ein stilles Erneuern** (Alwin: „Warum muss man sich nach jedem
  Update neu anmelden?"). Die App bewahrte nur die ChurchTools-Sitzung auf, und die lebt **rund einen
  Tag** (gemessen: `Max-Age=86399`) – unsere 30 Tage halfen nichts. Jetzt holt `postLogin` den
  persönlichen **Anmelde-Schlüssel** (`GET /persons/{id}/logintoken`, liefert den vorhandenen, erzeugt
  keinen neuen) und legt ihn verschlüsselt ins Cookie (`Sitzung.loginToken`). `getMe` holt damit bei
  einem ChurchTools-401 still eine neue Sitzung (`sitzungAusSchluessel`: `whoami` mit
  `Authorization: Login …`), und `apiFetch` fragt bei jedem 401 EINMAL `/api/auth/me`, bevor es
  abmeldet (eine Rückfrage für alle gleichzeitigen 401; „unklar" meldet nicht ab). Regeln: Schlüssel
  nie im Log, nie auf dem Server gespeichert, **nie widerrufen** (kein `DELETE …/logintoken` – ihn
  gibt es je Person nur einmal); die 30/90 Tage gelten weiter, `issuedAt` wandert beim Erneuern mit.
  Konten, die ihren Schlüssel nicht abrufen dürfen, laufen wie bisher. **Folge:** Ein Abmelden in
  ChurchTools meldet die App NICHT mehr ab – nur „Abmelden" in der App oder ein neu erzeugter
  Schlüssel.
- API-Calls ausschließlich über `services/` + TanStack Query
- **Abfrage-Schlüssel aus `hooks/abfrageSchluessel.ts`** (#492): Ein Schlüssel, der an mehr als einer
  Stelle steht (Abruf und Erneuern, mehrere Abrufe), kommt dorthin; Ablauf und Liedblatt haben
  `queryOptions`-Fabriken (`agendaAbfrage`, `liedblattAbfrage`), die Anzeige, Vorladen und
  Offline-Vorrat teilen. Die Namen sind Teil des gespeicherten Zwischenspeichers – nicht umbenennen.
- Keine Geschäftslogik in Komponenten (→ in `hooks/`)
- Keine Inline-Styles, außer für dynamische Laufzeitwerte
  (Schriftgröße, Akkordfarbe, Canvas-Position)

### Backend

- Routen enthalten keine Geschäftslogik
- Geschäftslogik gehört ausschließlich in `services/`
- Jede Route validiert Input mit Zod vor der Verarbeitung
- Fehlerbehandlung zentral in `middleware/errorHandler.ts`
- **ChurchTools nur über `ctFetch` ansprechen (#489).** Es setzt die Zeitgrenze und übersetzt
  **429 → `CtOverloadedError` (503 mit `Retry-After`, #300)** und **Zeitüberschreitung →
  `CtTimeoutError` (504)**. Vorher riefen neun Stellen `fetch` selbst auf; eine Zeitüberschreitung kam
  außer beim Datei-Download als 500 „Interner Serverfehler" heraus. Was ein Status sonst bedeutet
  (401/403/404), bleibt beim Aufrufer. 429 bewusst nicht als 429 nach außen: Der Client würde das als
  „zu viele Anmeldeversuche" deuten, und ein 503 **mit** unserem `{error}`-Rumpf kippt die App dank #296
  nicht in den Offline-Zustand. Läuft erst das Lesen der Antwort in die Zeitgrenze, macht der
  `errorHandler` daraus ebenfalls 504. Massenläufe brechen beim ersten Vorkommen ab: `isCtOverloaded`
  erkennt Drosselung, `CtTimeoutError` und die rohe Zeitüberschreitung.
- **401 vs. 403 streng trennen (#152):** `ctGet` gibt nur echte **401** als 401 weiter („Session
  abgelaufen"); ein **403** von ChurchTools bleibt **403**. Grund: Seit #186 löst jeder 401 einen
  Zwangs-Logout samt Geräte-Aufräumen aus – ein transienter Proxy-/Rechte-403 würde den Nutzer sonst
  grundlos abmelden. Umgekehrt mappt `getCsrfToken` eine tote CT-Session bewusst auf **401** (nicht
  502), damit ein Aussetzer beim Speichern ebenfalls sauber zum Re-Login führt statt als „offline"
  zu erscheinen.
- 🔴 **CT hat das Session-Cookie UMBENANNT (#381, gemessen 03.09.2026 an CT 3.136.2):** Die Antwort
  auf `/api/login` traegt `ChurchToolsV2_ct_<gemeinde>=<wert>` und **loescht** das alte
  `ChurchTools_ct_<gemeinde>` mit zwei `Set-Cookie`-Zeilen (`Max-Age=0`, `expires=1970`). Der frühere
  Ausdruck in `extractSessionCookie` (`/^(ChurchTools_[^=]+=[^;]+)/`) fand davon **nichts** – beim
  neuen Namen steht hinter `ChurchTools` ein `V2` statt `_`, beim alten ist der Wert leer. Folge:
  **niemand konnte sich mehr anmelden** (`502 Keine Session von ChurchTools erhalten.`, und der
  Zweig war stumm). `extractSessionCookie` liest jetzt `ChurchTools(V<n>)?_…` und nimmt bei mehreren
  Treffern die **hoechste Fassungsnummer** – ein kuenftiges `V3` traegt die Stelle damit von selbst.
  Der Wert darf **nicht leer** sein (`[^;]+`, kein `*`): Ein Loesch-Cookie ist keine Sitzung.
- ⚠️ **Und die Folge davon: Eine tote CT-Session kommt NICHT als 401 (#381):**
  `GET /api/whoami` antwortet ohne gültige Session mit **200** und einem Phantom-Nutzer
  `{"id":-1,"lastName":"Anonymous"}`; `GET /api/permissions/global` mit **200** und lauter `false`.
  Nur `/api/csrftoken` liefert noch 401. Der gesamte Ausgesperrt-Schutz hing an diesem 401 – ohne ihn
  hielt die App den Phantom-Nutzer für angemeldet und zeigte „kein Zugriff" (Sackgasse, heraus nur
  über das Löschen der Website-Daten). **`whoami()` in `ctAuth` prüft deshalb per `ctId`, ob die
  Antwort überhaupt eine Person beschreibt (`id > 0`), und wirft sonst 401.** Das ist im **Server** die
  einzige Stelle, die `/api/whoami` ruft – alle Aufrufer (`getUserId`, `getMe`, Team-Notizen,
  `getCapabilities`, Anmerkungen, Einstellungen, Setlist) gehen darüber. Die Regel selbst liegt in
  `@shared/ct/whoami` (`whoamiId`: ID / `0` = niemand / `null` = unlesbar). **Im Browser** (Erweiterungen)
  nimmt jede Stelle `angemeldeteId` aus `ui/ct/ich.ts`: niemand → 401, **unlesbar → 503** (#491) –
  vorher galt „unlesbar" in der Musik-App als abgemeldet und schaltete den Anmerkungs-Abgleich ab. Merkmal ist die **ID**, nicht
  `lastName === 'Anonymous'`: Der Name ist Anzeigetext und in einer anderen Spracheinstellung anders.
  Nebenwirkung, die damit ebenfalls weg ist: Die `-1` floss über `getUserId` in Dateinamen
  (`annotations.ts` → `-1.json`, `userSettings.ts` → `settings--1.json`) – zwei Menschen mit toter
  Session hätten sich eine Anmerkungs-Datei geteilt.
- ⚠️ **Ein fehlgeschlagener Login war stumm (#381):** Der `errorHandler` loggt nur nicht-`HttpError`,
  ein Request-Log gibt es nicht – die beiden 502-Zweige in `login()` hinterließen also **keine** Spur
  im Container-Log. Genau daran scheiterte die Aufklärung des Vorfalls vom 03.09.2026. Beide loggen
  jetzt den echten CT-Status (dieselbe Lehre wie `ctCsrf` seit #296); ein 401 („falsches Passwort")
  bewusst **nicht**, das würde nur Rauschen erzeugen.
- ChurchTools-Login-Daten verlassen den Browser nicht dauerhaft –
  Session läuft serverseitig, Client bekommt signiertes httpOnly-Cookie

### Sicherheit

- Secrets ausschließlich über `.env`
- `.env` wird nie committet – nur `.env.example` mit Platzhaltern
- `npm audit` regelmäßig ausführen

## Design & Branding (feste ChurchTools-Version)

> **Bedienregeln – verbindlich seit 20.11.2026 („Ruhige Bedienung“, alle Apps):** Neue oder geänderte Oberflächen folgen
> den Regeln **R1–R13** und **„Fenster sind immer Modale“** in `docs/entwicklung/design-system.md` (Abschnitt „Ruhige
> Bedienung: Regeln R1–R13“, je Regel Baustein + Wächter). Kurz: ein gefüllter Knopf je Ansicht; „Neu anlegen“ grün über
> `useNeuAnlegen`/`HinzufuegenMenue` (am Handy das schwebende Plus); eine `Werkzeugzeile`, Seltenes im `MehrMenue` (⋯);
> Reiter unterstrichen, „Einstellungen“ immer der letzte Reiter; ein `Etikett` in vier Farben; am Handy jeder Knopf mit
> Rahmen; Auswahlen am Handy als `AuswahlFenster`, jedes Fenster ein `Sheet` über `FensterEbene`. Die Wächter in
> `ui/design/` (u. a. `bedienKnoepfe`, `neuNurSchwebend`, `einstellungenReiter`, `ebeneFenster`) lassen die CI bei
> Verstößen rot werden – **Obergrenzen nie erhöhen**, einen Baustein nehmen. Planung: `../bedienung-planung/docs/bauplan.md`.

Das frühere White-Label (Farb-/Logo-Anpassung pro Gemeinde) wurde **zurückgebaut**: Die App ist eine
**feste ChurchTools-Version** mit eigenem Schallwellen-Logo. Aussehen = ChurchTools-Designsprache
(helle gruppierte Listen auf Grau, **blaue** Primärfarbe `#155DFC` – seit #654 (22.10.2026) der Look der
ChurchTools-**Weboberfläche** für alle Apps, auch die PWA; löst #393 (App-Look) ab: 8-px-Karten mit Rand und
leichtem Schatten, Knöpfe 4 px, Schrift Lato; untere Tab-Bar, Light/Dark). Alle Design-Tokens in `ui/design/_variables.scss` (Single Source); `applyBranding.ts` setzt
**keine** Laufzeit-Farben mehr. Logo-Assets in `client/public/` (`logo-rund-hell/-dunkel.png`,
`icon-192/512.png`, `favicon.svg`); PWA-Manifest ist **statisch** (`public/manifest.webmanifest`).

**Einziger anpassbarer Wert:** der **Gemeinde-Name** (`orgName`) – ein ChurchTools-**Admin** ändert ihn
im Reiter „Einstellungen“ (früher „Mehr“; `pages/Settings.tsx` → Verwaltung: `hooks/useVerwaltung.ts`, `components/VerwaltungFenster.tsx`; `PUT /api/site-config`); persistiert in `site.json` (Volume,
`SITE_CONFIG_PATH`). Admin-Recht über `ADMIN_PERMISSION` (Default `churchcore:administer persons`).
`SiteConfig` (`shared/types`) hat zehn Felder: `appName`(fest), `description`(fest), `orgName`, `links`, `musicianGroupIds`, `noteRoles?`, `terminArten?` (#400), `standardAnsicht?` (07.10.2026, Akkorde/PDF zuerst; Regel in `client/src/utils/standardAnsicht.ts`, auf dem Gerät gemerkt in `devicePrefs`), `liedblattLogo?` (19.10.2026, Logo aufs Liedblatt; Regel `logoZeigen` in `client/src/utils/logoAsset.ts`, gelesen NUR über `hooks/useAppLogo` – Liedblatt, Teilen, Liederheft, Editor-Vorschau) und `ablaufAnlegen?` (13.10.2026; **seit 05.11.2026 nicht mehr einstellbar, nur noch Startwert** des Filters der Terminliste – `client/src/utils/kalenderFilter.ts`, auf dem Gerät gemerkt). Nur die ersten drei und `standardAnsicht` sind reine Anzeige-Werte. **Ein neues Feld muss mit:** Typ + `DEFAULT_SITE_CONFIG` (`shared/types`), Schema + `EinstellbareWerte` + `einstellungenZusammensetzen` (`shared/ct/einstellungen.ts` – Server und Erweiterung lesen und speichern beide darüber), und, falls öffentlich, die beschnittene Antwort in `getSiteConfigCtrl`.

**Navigation:** untere Tab-Bar `Termine`/`Lieder`/`Abwesenheiten`/`Einstellungen` (früher „Mehr“ – R13, 20.11.2026; die interne ID bleibt `mehr`, weil `useAppNav` sie gespeichert hat; `components/TabBar.tsx` – füllt die
gemeinsame `ui/bedienung/ReiterLeiste`, die auch der Dienstplaner am Handy nutzt; der
Abwesenheiten-Tab trägt die ID `verfuegbarkeit` und erscheint nur für Mitglieder der `musicianGroupIds`), Detailseiten
(Setlist, Chart) als Vollbild-Push.

**Keine Kopfleiste mit Titel mehr (22.09.2026).** Die vier Tabs haben oben gar keine Leiste; ihr Titel
steht im Scroll-Inhalt und scrollt mit weg. Grund: iOS 26/27 legt über die oberen ~95 pt ein
Unschärfe-Band (Liquid Glass), alles darin wird weich – **auch Symbole** (Screenshot Alwin,
02.10.2026; die frühere Annahme „Symbole verträgt es" war falsch). **Seitenkopf im ChurchTools-Look (Scheibe S, 26.10.2026; Alwin: die runden Knöpfe wirkten „wie eine
iOS-App“):** `SeitenKopf` steht IM Inhalt (unter dem Band, scrollt mit) – Detailansichten als weiße Karte mit
„← Ziel“ (`KopfZurueck`) und eckigen Knöpfen mit Beschriftung (`KopfKnopf`, Hauptaktion blau – im Ablauf nur „Fertig“, „Bearbeiten“ grau seit 28.10.2026; seit B8 (21.11.2026) liegen „Spalten“, „Teilen“, „Als Vorlage …“, „Neu aufsetzen …“ und „Ablauf abschließen“ im ⋯-Menü (`MehrMenue`), abgeschlossen steht „Öffnen“ sichtbar; ein Tipp auf einen Ablaufpunkt öffnet die Einzelansicht `ui/ablauf/PunktAnsicht` (Handy Seite, sonst Fenster), die Lied-Karte das Liedblatt –, am Handy nur Symbol
per CSS; `neu` grün wie „+ Gruppe erstellen“, S2), Übersichten mit Titel links und Knöpfen rechts – die Seiten hinter einem Reiter (Termine, Lieder, Abwesenheiten, Einstellungen) seit
28.10.2026 OHNE sichtbare Überschrift: an ihrer Stelle der Wähler (`stattTitel`: Kommende/Vergangene, Suche, Termine/Einträge,
Gemeinde-Karte), wie „Kalender“/„Beiträge“ in der ChurchTools-App; der Titel bleibt für Screenreader. Die Kopfkarte
schneidet nicht ab (`overflow: visible`), damit ein Menü unter einem Kopfknopf hinausragen kann. Knöpfe in
Listenzeilen (Plus, Stift, „+ Anlegen“) sind seit S2 eckig mit Rahmen (`ZeilenKnopf`, `m.aktionKnopf`) statt rund.
Reiter am iPad/Rechner **oben** als Textreiter
(`ReiterLeiste oben`), am Handy unten (`HANDY_BREITE`). Vom 02.10. bis 26.10. schwebten stattdessen runde Knöpfe
(`KnopfReihe`) unter dem Band – mit Scheibe B1 (28.10.2026) auch aus dem Liedblatt verschwunden und gelöscht. **Am Gerät widerlegt (02.10.2026):** Eine deckende
Statusleiste (`status-bar-style=default`) beseitigt das Band NICHT – nicht noch einmal versuchen. Der
Abstand oben kommt für JEDEN Kopf aus `--inhalt-pad-top` (`ui/design/_variables.scss`; seit 29.10.2026 auch der
Lied-Editor, der als letzter mit `--bar-pad-top` im Band stand – niemand rechnet selbst aus der Safe-Area oben,
`obenBand.test.ts`); der Abstand unter das Band gilt nur für unsere App – die ChurchTools-App vom
Home-Bildschirm ist auch „standalone“, in den Erweiterungen setzt `.ct-extension` ihn zurück (`standalone.test.ts`,
28.10.2026). Alles am unteren Rand rechnet mit `--unten-strich` (Home-Strich, gemessen in `ui/fenster/appHeight.ts`, 29.10.2026 – nie selbst `env(safe-area-inset-bottom)`, `homeStrich.test.ts`); Hover-Farben nur mit Maus: jede `:hover`-Regel steht in `@media (hover: hover)` – am Handy bliebe sie sonst auf dem zuletzt angetippten Element hängen (29.10.2026, `hoverNurMaus.test.ts`); das schwebende Plus steht 16px über `--plus-boden` (Reiterleiste oder Home-Strich), Listen darunter halten `--plus-boden` + 78px frei. Die App zeichnet hinter der Statusleiste (`black-translucent`,
`client/index.html`). **Liedblatt-Kopf = Kopfkarte (`components/BlattKopf.tsx`, Scheibe B1+B2, 28.10.2026; Bauplan
`bauplan-blatt-ct-look.md`, Messung `messung-b0-28.10.md`):** seit 29.10.2026 keine schwebende Karte mehr, sondern eine
Fläche in Kartenfarbe bis an den oberen Rand (Alwin: Karte „verloren, zu klein“); Inhalt unter dem Band; am Handy
hochkant größer (Zeile 44px über `--knopf-hoehe`, Raster 60px). **Bauplan B0–B5 abgeschlossen am 30.10.2026**
(B3 Fußleiste #799, B4 Scroll-Modus #802, B5 Einführung).
Drei Aufbauten nach gemessener Kopfbreite und Fensterhöhe (`kopfAufbau` in `utils/werkzeuge.ts`, nicht nach
Gerätenamen): **breit** (iPad quer UND hochkant) Titelzeile „← Ablauf · Termin · Vollbild“, darunter Ablauf-Leiste
und beschriftete Knöpfe in EINER Zeile; **kompakt** (Handy hochkant) ohne Titelzeile, Zurück/Vollbild als Symbol
neben der Leiste, Knöpfe im Raster mit Kurzwort (`KopfKnopf raster`); **flach** (Höhe < 500, Handy quer) alles in
einer Zeile, Knöpfe nur Symbol – eine zweite Zeile ließe dort nur ~150 px Blatt. Titel und Zurück-Ziel gibt der
Aufrufer (`kopf` von `App.tsx`: aus dem Ablauf Termin + `terminZeile`, aus der Liederliste der Liedname).
**Ablauf-Leiste (`AblaufLeiste`):** alle Lieder nummeriert (Einzellied ohne Nummer), Titel über `chartHead` wie auf
dem Blatt; sichtbare grau, gewähltes unterstrichen mit Tonart · Fassung · Tempo und Pfeil; ein Tipp tut, was
`leistenTipp` sagt (gewähltes → Lied-Menü, beim Ansehen fremder Notizen nichts; anderes sichtbares → wählen ohne
Sprung; sonst → `goToSong`); waagerecht scrollbar, scrollt beim Blättern mit (Effekt-Rumpf in `{ }`, Chrome 152).
**Knöpfe** wirken auf das GEWÄHLTE Lied (die eigenen Knöpfe je Hälfte aus #421 sind weg), welche es gibt regelt
`verfuegbareWerkzeuge`; Klick läuft/Zeichnen/Ansehen = `aktiv` (der Puls schlägt im Tempo-Knopf, `KlickPunkt`; ohne Leisten links oben im Blattrand, `PulsAmRand`), offenes Fenster = `offen`; beim Zeichnen „Anmerken
beenden“, beim Ansehen nur „Zurück zu den eigenen Notizen“. Jeder Knopf setzt das Overlay-Feld genau EINMAL.
**Fenster darunter** (Aussehen, Tempo, Hinweis „Ablauf geändert“) hängen an der GEMESSENEN Unterkante
(`--blatt-kopf-unten` im Blatt, `--blatt-kopf-unten-fix` für `fixed`; `--chart-kopf-unten` nur noch Vorgabe) und
öffnen unter ihrem Knopf (`--werkzeug-links`). Das **Lied-Menü** ist seit 29.10.2026 ein Fenster in der Mitte (`Sheet`)
mit Übersicht – seit OS5 (18.12.2026) Variante B3: Kacheln Tonart · Kapo · Arrangement (`ui/bedienung/WertKachel`), Ablauf als
Kürzel (`ui/lied/KuerzelLeiste`, Regel `ablaufChips` in `utils/teilFuerTeil.ts`; im Scroll-Modus springt ein Tipp zum Teil über
`teilSprungRef` in `ScrollDeck`), Anzeige als eine Reihe, „Als PDF teilen“ und „Bearbeiten ›“ – und Unterseiten mit „‹“
(`Sheet zurueck`): Ablauf („Auf meinem Blatt“, „Ablauf ändern …“ nur hier), Bearbeiten, Arrangement & Version
(`SongMenu.tsx`). „Abschnitte transponieren“ öffnet aus „Tonart wählen“ (`KeyPicker abschnitte`), sein „‹“ führt dorthin. Die Kachel „Kapo“ öffnet die `KapoSeite` (Bund 0–11 je Lied; „Akkord ohne Kapo“ für alle Lieder als Konto-Einstellung
`utils/ohneKapo.ts`, Regel `ui/lied/ohneKapo.ts`, Vorgabe `OHNE_KAPO_VORGABE`). **Farben des Blatts** (Kasten Punkt 4, auch
für OS4): Regeln `ui/lied/blattFarben.ts` (7 feste, bis zu 7 eigene, auf dem anderen Blatt auf Kontrast 4,5 angepasst –
`farbeRgb` ist die EINE Stelle), Auswahl `ui/lied/BlattFarbWahl` (speichert erst beim Schließen des Farbwählers), Konto-Liste
`utils/eigeneFarben.ts` (`worship_eigenefarben_0`); eine entfernte eigene Farbe liest jeder Verwender als seine Vorgabe. **Größen und Farben je Textart (OS4, 22.12.2026):** Fenster `GroessenFarbenFenster` aus
„Aussehen“; Regeln `ui/lied/blattStil.ts` (Größe = Abstand zum Text in A−/A+-Einheiten, pt NUR über `satzPt`/`textPt`, ohne
Wert die alten Formeln), Speicher `client/src/utils/blattStil.ts` (`worship_stil_<Lied>_<Version>`, „Alle Lieder“
`worship_stil_0`). Gelesen über `buildSettings` → `SongSettings.stil` (Lied vor Konto je Feld; Konto nur für die eigene
Quelle, wie `nurTextVorgabe`), umgerechnet in `pdfOptionsForSong` (`farben`, `groessen`, `ausblenden`). Im Lied wird auch die
Vorgabe ausdrücklich gespeichert; „Eigene Werte entfernen“ nimmt auch `fs` und `lyrics`. Gelesen fürs Blatt nur in
`pdfOptionsForSong`; in `chordPdf` rechnet `akkordGruppe` die Breite für Umbruch UND Zeichnen – nie getrennt. Die Seite
des Lied-Menüs hält das Blatt (`menueSeite`), damit „‹“ aus Dateien/Ablauf auf die Unterseite zurückführt. Die Fußleiste nutzt
`--blatt-fuss-polster` (in der Erweiterung schmal wie `--reiter-polster`; `ui/design/polster.test.ts` verlangt für
jedes `…-polster` das Gegenstück). Seit B3 (30.10.2026) ist die Fußleiste „‹ Zurück“ · „Nächstes
Lied: …“ · „Weiter ›“ aus `KopfKnopf` (`symbolHinten`), am Handy nur Pfeile + „Nächstes: …“; die Punktreihe ist weg
(Springen über die Ablauf-Leiste), die Seitenangabe bleibt als Schild auf dem Blatt (`PageDeck`). Routing in `App.tsx` über `tab` + `view` (rechteabhängig).
**Einstellungen = Übersicht mit Unterseiten** (28.12.2026): Bereiche und Stand-Texte in `utils/einstellungenBereiche.ts`, Liste
`ui/bedienung/EinstellungsListe` (auch Dienstplaner), am Handy Unterseite mit „‹ Einstellungen“, am iPad Liste links und
Bereich rechts; welcher Bereich offen ist, hält `App` (`hooks/useEinstellungenSeite`: Verlaufseintrag nur am Handy, ohne
Änderung der Adresse). Eine neue Einstellung gehört in einen Bereich, nicht auf die erste Seite.

**Abwesenheiten sind terminfein, nicht tagesfein (22.09.2026).** Ein Haken an einem Termin trägt in
ChurchTools das **Zeitfenster dieses Termins** ein (`startTime`/`endTime`, ISO-Zeitpunkte) – nur so
lassen sich zwei Termine am selben Tag einzeln abhaken. Ganztägig (`null`) gilt weiter für jeden
Termin des Tages und ist das, was das Plus (Zeitraum, Urlaub) schreibt. **Seit 18.11.2026 (E5c-1a):** Das
Fenster endet **eine Minute vor dem Termin-Ende**, und `decktTermin` rechnet die Grenze **geschlossen** – gemessen:
ChurchTools wertet schon das Berühren als Überschneidung, das volle Fenster sperrte also einen direkt folgenden Termin
mit (`dienstplaner-planung/docs/messung-e5c.md`, Test `shared/absences/zeitfenster.test.ts`). Die Regel steht **einmal**
in `shared/absences/index.ts` (`decktTermin`, `zeitfensterFuer`), weil App und Server sie beide
brauchen: die App für die Häkchen, der Server für die Doppel-Erkennung. **Wer ein Feld an
`NeueAbsence` ergänzt, muss es auch in `neueAbsenceSchema` (`absencesController.ts`) eintragen** –
zod entfernt Unbekanntes stillschweigend, genau daran ist die Uhrzeit beim ersten Anlauf gescheitert.
Der Schlüsselmengen-Wächter dort schlägt jetzt an (der frühere konnte bei optionalen Feldern nicht
fehlschlagen).

**Der Tag eines Termins ist der Tag IN DER GEMEINDE (#414, 24.09.2026).** ChurchTools liefert
Zeitpunkte in UTC; `tagAusIso` (`server/src/utils/isoTag.ts`, die eine Stelle) rechnet sie in die
Zeitzone aus `ZEITZONE` um (Standard `Europe/Berlin`, ein Tippfehler bricht den Start ab; seit #847 geht sie über
`GET /api/site-config` auch an die App – die Erweiterung liest sie aus ChurchTools `/api/config`). ChurchTools
selbst rechnet genauso – gemessen: eine Abwesenheit ab `23:30Z` legt es am Folgetag an. **Mit Uhrzeit
gehen die Tage einer Abwesenheit als Zeitpunkte an ChurchTools** (`fuerChurchTools` in `ctWrite.ts`):
Seit dem 24.09.2026 lehnt ChurchTools `endDate: YYYY-MM-DD` neben einer `startTime` ab („'endDate'
darf nicht vor 'startTime' liegen") – ohne neue Versionsnummer; am 22.09. ging derselbe Aufruf noch
durch. Unser Rumpf (`absenceBody`) behält die Tage, weil Doppel-Erkennung und Antwort sie brauchen;
nur die Leitung ist anders.

**Ein Gerüst für alle Bildschirme: `components/SeitenGeruest.tsx`.** Es setzt `Screen` + `Scroll` +
`SeitenKopf` (Titel, „← Ziel“, `KopfKnopf`-Aktionen, Vollbild ganz rechts) zusammen; `Agenda`, `AllSongs`, `Availability`, `Settings`
und `Setlist` rendern nur noch Inhalt (`children`) und Schwebendes (`ueberlagerung` – Plus-Knopf,
Speichern-Leiste, Fenster, Meldungen; steht NEBEN dem Scroll-Bereich, sonst scrollt es mit weg).
Vorher setzte jede Seite dasselbe Muster selbst zusammen – und genau dort liefen sie auseinander
(Alwin, 22.09.2026: „bei Abwesenheit und Termine ist das Neuladen nicht richtig"). **`onNeuLaden`
ist mit Absicht `() => Promise<unknown>`**: Eine Funktion ohne Rückgabe lehnt der Compiler ab, damit
niemand wieder ein `void`-Neuladen einhängt, dessen Ladeanzeige sofort verschwindet. Neue Bildschirme
nutzen das Gerüst – wer `Screen` direkt verwendet, braucht einen Grund (Login, Chart, Ladeschirme).

**Design-Regeln (verbindlich):** `docs/entwicklung/design-system.md` – Farben nur über Tokens (es gibt **kein**
`--orange`/`--teal`/`--chord`; Akzent = Blau, Destruktiv = Rot), Schrift Lato wie ChurchTools, gemeinsame Bausteine
(SCSS-Mixins `ui/design/_mixins.scss`, `<Segment>`, `Icon`/Line-Icons statt Emojis).

## Akkord-Ansicht: durchgehender Seiten-Strom + Anmerkungen

Die Akkord-Ansicht ist **kein** Live-HTML-Chart mehr, sondern ein **Seiten-Strom aus Canvas-Seiten**.
`ui/lied/chordPdf.ts` baut aus ChordPro ein A4-PDF (SongSelect-Look, alles schwarz, Logo oben rechts);
`generateSetlistPdfWithOwners` erzeugt daraus **eine** kombinierte PDF + `owners[]` (welche Seite zu
welchem Lied/Seite/Version gehört).

`hooks/useSetlistPages.ts` fügt daraus + aus **hochgeladenen Dokumenten** (PDF/Bild) **einen
durchgehenden Strom** zusammen: je Lied steuert – nach `viewSource` – entweder seine Akkord-Seiten
**oder** sein gewähltes Dokument bei (Dokument-Canvas je Datei-ID gecacht). Ergebnis: `pages[]`
(Canvas) + erweiterte `owners[]` (`kind: 'chord' | 'doc'`).
`components/PageDeck.tsx` ist die **gemeinsame 2-Seiten-Engine**, die diesen Strom rendert (pdf.js/
Bild → Canvas): Hochformat 1 Seite, **Querformat 2 Seiten nebeneinander** über Liedgrenzen, je Seite
eigener Zoom. `StreamView`/`DocumentView` gibt es nicht mehr (durch PageDeck ersetzt).
Blättern schiebt horizontal ein (Slide-Übergang). _(Live-Chart-Reste `useDrawing.ts`/
`usePagedColumns.ts`/`constants.ts` wurden früher entfernt.)_ PageDeck delegiert (seit #140) die
querschneidenden Belange an eigene Hooks: `useZoomPersistence` (Zoom je Seite+Geräteklasse laden/
speichern + `restoreVisibleZoom`), `useKeyboardInsets` (iOS-Tastatur-Hub), `useSlideTransition`
(Blätter-Animation) und `usePointerStrokes` (Zeichen-Engine Stift/Marker/Radierer inkl. aller
Touch-Regeln); `composePane` bleibt bewusst in PageDeck.

**Scroll-Modus (#551, 14.10.2026):** Einstellungen › Blättern und Tippen → Liedansicht: **Blättern / Scrollen**, je Gerät
(`devicePrefs.getLiedansicht`, `worship:liedansicht`). Scrollen zeigt die Seiten untereinander, jede in voller
Breite, nahtlos (`components/ScrollDeck.tsx`). **Seit #607 ist jedes Lied dort EINE lange Seite** („Rolle“:
`generateChordPdf(…, { rolle: true })`, eine Spalte, kein Umbruch, CCLI direkt unter dem letzten Teil; Höhe per
Probesatz `rollenHoehe`, 120 mm bis 5 m). **Anmerkungen sind gemeinsam (#614):** gespeichert bleiben sie auf
den A4-Seiten; die Rolle hat KEINE eigenen (`drawKeyForPage` liefert für sie `null`) und zeigt die aller A4-Seiten
ihres Lieds umgerechnet. Dafür schreibt `generateChordPdf` beim Setzen die **Stücke** mit (Teil × Spalte × Seite,
`satzplaene`), `ui/lied/rollenAbbildung.ts` macht daraus Streifen (Kern + Lücke; Lücken → ans Ende des vorigen
Stücks, 2 Spalten → an den linken Rand gerückt; der Platz unter dem letzten Teil ist ein Kern, und die Rolle wächst,
soweit dort etwas steht – `rollenUnterkante`, in `ScrollSeite`; beim Malen bleibt die Höhe stehen, die Mal-Ebene
kommt erst nach dem Ausmessen, `kerneAufSeite` schreibt nur zurück, was die Rolle abdeckt, #626),
`anmerkungsquelleFuer` (chartPageKeys) liefert je Seite die
Schlüssel. **Notizen am Teil (OSN, seit 21.12.2026 im Bau, Vorschlag `musik-planung/docs/vorschlag-notizen-am-teil.md`):**
Eine Text-Notiz kann einen `anker` tragen (`TeilAnker`: Teil im Original, Vorkommen, Anteile im Teil, Lage-Stempel) –
gerechnet NUR über `textZuAnker`/`ankerZuText` (`rollenAbbildung.ts`), der Stempel NUR über `lageStempel` (`chordPdf.ts`,
jede neue `ChordPdfOptions` muss in `SETZT_DEN_SATZ` eingeordnet werden). N1 = Datenform und Rechnen; seit N2 trägt jede Blatt-Seite (Blättern und Rolle) den A4-Satzplan ihres Lieds
(`SetlistPageOwner.satz` → `StreamOwner.satz`). **Seit N3a zeigt und schreibt das Blättern sie:** jede Seite trägt den
Stempel ihres Satzes (`lage`, aus `lageStempel` mit `blattSignatur`); `utils/teilNotizen.ts` verteilt die Texte BEIDER
Darstellungen des Lieds auf die Seiten (`verteilen`) und rechnet jede Änderung zurück (`aenderungen`) – geschrieben wird
IMMER unter dem Schlüssel, unter dem die Notiz liegt (Herkunftsseite; `usePageDraw` mit `TextUmleitung`, PageDeck routet
an die offene Seite oder schreibt Gerät + Konto). Nur Anzeigen schreibt nie. Quellen über den Präfix (`teilQuellen.ts`),
auch Seiten, die es nach Schrumpfen nicht mehr gibt. Vor jeder Einstellungsänderung macht `festmachenRef` (ChordChart →
PageDeck) eigene Notizen ohne Anker fest. Dasselbe gilt für „Eigener Ablauf“ je Lied, „Akkord ohne Kapo“, „Größen und Farben“ und das Überschreiben eines Texts (Version, Original-Notenblatt). **Wer am offenen Blatt etwas ändert, das den Satz verschiebt, geht über `onStilAendern(…, fuerAlle)` bzw. `updateSetting`** (Regel in `utils/festmachenVor.ts`: bei Werten für alle jedes Lied des Hefts, derselbe Wert noch einmal = nichts); aus den Einstellungen (`Settings.tsx`) wird nichts festgemacht. „Anmerkungen übernehmen“ lässt den Anker fallen, wo er nicht mehr passt. **N6:** „Als PDF teilen“ setzt jedes Lied über `a4Setzen` (`chordPdf.ts`, EINE Stelle mit dem Seitenstrom) und gibt den Seiten Satzplan und Stempel; die Texte holt `texteDerSeite` (`anmerkungsEbene.ts`) über `verteilen` – wie im Liedblatt, „bei jedem Chorus“ an jedem. Fremde Notizen (Team-Notizen) gehen beim Blättern, im Streifen und auf der Rolle über `fremdeTexte` (`teilQuellen.ts`): verankerte stehen am Teil, nur die angesehene Ebene. Team-„Übernehmen“ (ohne Blattmaß) behält den Anker, mit Blattmaß fällt er weg (`textEinpassen`). **N7a (Striche am Teil, unsichtbar):** Jede Seite speichert zu ihren Strichen `strichLage` (Lage-Stempel, A4-Satzplan, Abdruck des Bildes – `ui/lied/strichLage.ts`, Gerät `worship_doclage_…`, Ablage-Feld `anno:<key>:lage`); sie gilt NUR, wenn der Abdruck zum Bild passt (`lageFuerBild`), sonst Altbestand. Jedes Strich-Speichern geht über `stricheSchreiben` (`services/annotations.ts`) – nie Bild ohne Lage schreiben; Festmachen vor A−/A+ über `stricheFestmachenAuf`. Umsetzen in einen anderen Satz rechnet NUR `stricheUmsetzen` (`ui/lied/strichGruppen.ts`, Strichgruppen über `textZuAnker`/`ankerZuText`, fehlendes Vorkommen bleibt stehen). **N7b (Blättern):** Striche wandern an **Zeile und Wort** (Alwin 23.12.2026, nach dem iPad-Test: anteilig im Teil rutschten sie weg): Der Satz schreibt je gesetzte Zeile ihre Herkunft mit (`strichZeilen` – Teil, Vorkommen, Zeile im Teil, Beginn in der ungebrochenen Zeile, Schrift; `StrichZeile` in `shared/types`, gespeichert in der Lage), `zeilenZiel` (`strichGruppen.ts`) setzt eine Gruppe in dieselbe Zeile, waagerecht mit der Schrift skaliert, bei anderem Umbruch in die passende Umbruch-Zeile, und die Gruppe wächst um ihre Mitte mit der Schrift (`skala`/`um` an der `Verschiebung`, gezeichnet in `stricheImSatz`; Alwin 23.12.2026); ohne Zeilen (Lagen aus N7a, Titelkopf) anteilig im Teil. Der Leser `stricheImSatz` (`utils/stricheImSatz.ts`) rechnet aus ALLEN Seiten der eigenen Ebene (gefunden am Präfix), was im jetzigen Satz auf welcher Seite steht (`umzugsPlan` in `ui/lied/strichUmzug.ts`); `useStricheImSatz` zeigt es im `PageDeck` (`usePageCanvases` `bildFuer`/`anzeigeSig`, auch der Blätter-Streifen) und merkt den Umzug vor (`umzugVormerken`). Anzeigen schreibt nie; der erste `stricheSchreiben` im neuen Satz zieht vorher alle Seiten um (erst alle im Gerät, nachlesen, bei Fehler zurück, dann zum Konto). Solange gerechnet wird, ist Malen gesperrt (`malModus`); ein Satzwechsel leert den Strich-Verlauf (`satzLage` an `usePageDraw`). **N7c (Rolle):** `ScrollSeite` holt dieselben umgerechneten Bilder über `useStricheImSatz` (Ziel = eigene Ebene, Satz `abbildung.a4`, Stempel der Rolle) und gibt den Leser `lies` an Anzeige, Ausmessen und `RollenMalen` weiter; Entwurf, Zurückschreiben und Lasso (`rolleSpeichern.ts`) lesen NUR über ihn, nie roh aus dem Gerät – sonst mischte ein Bild zwei Sätze unter der neuen Lage. **Beim Beenden** (Stift aus, andere Mal-Seite) bleibt die Mal-Ebene stehen – ohne Leiste und Eingaben (`beenden`) –, bis ihr Speichern fertig ist (`onBeendet`) und die Seite den gespeicherten Stand gezeichnet hat (`abschluss` in `ScrollSeite`); sonst sprang ein Strich kurz an die alte Stelle (Alwin 23.12.2026). Gemalt wird erst, wenn für den Satz ein Ergebnis vorliegt (`bereit`); ein späteres Neurechnen (Abgleich, nach jedem Speichern) schließt die Mal-Ebene NICHT – sie verlöre Entwurf und Rückgängig –, nur ihr gesammeltes Speichern wartet (`warten`). **N7d-1 (Teilen, Übernehmen):** „Als PDF teilen“ holt die Striche über denselben Leser (`eigeneEbeneFuer()` je Teilen-Lauf, `stricheDerSeite` in `anmerkungsEbene.ts`: gewandert = alte Seite leer, nie aufs Gespeicherte zurückfallen). „Anmerkungen übernehmen“ setzt Striche zwischen „Nur Text“ und „Akkorde & Text“ DERSELBEN Version und desselben Arrangements am Teil um (`umsetzbar` + alle Quellseiten mit Lage, `stricheAusEbene` in `stricheImSatz.ts`, `Umgesetzt` an `anmerkungenKopieren`: eigene Ebene vorher umziehen, Dazulegen im Satz des Blatts, Ersetzen fürs ganze Blatt, verankerte Notizen nicht doppelt, „Rückgängig“ legt alle berührten Seiten samt Lage zurück; Bilder anders breit als das Blatt oder eigene Striche unlesbar → einpassen); andere Versionen, Dateien und Striche ohne Lage bleiben beim Einpassen. Dafür merkt der Satz je Zeile, wo ihr Text steht (`StrichZeile.textStellen`: Stelle in der Zeile ↔ Stelle im reinen Text wie „Nur Text“ ihn schreibt – Akkord-Platz, Ausricht-Leerzeichen, Silbentrenner, Leerzeichen am Umbruch; gemessen bis 10 mm), `zeilenZiel` rechnet über `zumText`/`ausText` (ohne Textstellen wie bisher) und senkrecht von der Unterkante, in der Zeile geklemmt, wenn die Zeile nicht wie die Schrift wächst. Der Baustein „Quelle am Teil ins Blatt“ ist `insBlattUmsetzen` (`utils/insBlatt.ts`) – auch für N7d-2. **N7d-2 (Team-Notizen im eigenen Layout):** Die Strich-Lage geht durch den Teilen-Weg (`SharedPage.strichLage`, optional – ältere App-Stände und Daten ohne sie; `geteilteAnmerkungen` reicht sie nur mit Bild durch), der Spiegel legt sie unter `TEAM_VIEW_LAGE_NS` ab (`loadViewMirror`/`clearViewMirror`), `strichLageLesen` liest auch dort (geschrieben wird nur die eigene). Ansehen im **eigenen** Layout nur, wenn `eigenesLayoutMoeglich` (`utils/fremdesLayout.ts`): jede Seite mit Strichen hat eine gültige Lage, jede Text-Notiz einen Anker, das Arrangement ist das des Blatts – entschieden in `viewLevel`, gemerkt als `viewing.eigenesLayout`; Einstellungen dann `loadSettings` mit ihrer Version und Darstellung, sonst ihr Layout (`settingsForLevel`) wie bisher. Die fremden Striche laufen beim Blättern und auf der Rolle durch denselben Leser (`useStricheImSatz`, Umzug NUR für die eigene Ebene `ANNO_DRAW_NS`) – umgerechnet NUR im eigenen Layout (`fremdUmrechnen`), in ihrem stehen sie, wie gespeichert; scheitert das Umrechnen (`unlesbar`), schalten `PageDeck`/`ScrollDeck` über `onFremdUnlesbar` → `inIhrLayout` zurück. „Übernehmen“ im eigenen Layout: `insBlattUmsetzen` aus dem Spiegel ins gezeigte Blatt, verankerte Texte mit (`Umgesetzt.verankerteMit`), nur Version und Darstellung umgestellt; scheitert das Speichern, bleibt alles; passt das Blatt nicht, der alte Weg mit ihrer Ansicht. In ihrem Layout legt `insBlattRoh` ihre Striche unverändert und die eigenen im Satz des Blatts ab, mit dessen Lage. Ziel ist das Blatt des ANGESEHENEN Lieds (`blattDesAngesehenen` in `ChordChart`). E2E: `?demo=chart&team=1`, Wartesignal `data-seiten-stand`. **N3b:** Kommt der Teil einer ausgewählten Notiz mehrmals
vor (`wiederholungFuer`: verschiedene Vorkommen, nicht Stücke), zeigt die Text-Spalte der Leiste das Kettenglied
(`Icon kette`, „Bei jedem Chorus zeigen“ über `beiJedem` – Name aus `sections` des aktiven Lieds); `setWiederholung`
legt den Schalter am angezeigten Anker um, `nachAenderung` schreibt ihn (aus = Feld weg). Jede Notiz mit dem Schalter
trägt klein das Kettenglied (`.wiederholt`). Einmaliger Hinweis `HINT_JEDE_WIEDERHOLUNG` über `Coachmarks hinweis`. **N4a:** Die Rolle ZEIGT die Notizen wie das Blättern: `notizLageRolle` (`chartPageKeys`, Satz `abbildung.a4`,
derselbe Stempel) → `verteilenAufRolle` (je A4-Seite `verteilen`) → `textAufRolle`; ohne eigene Ebene keine eigenen Notizen.
**N4b:** Beim Malen auf der Rolle arbeiten die Werkzeuge auf derselben Anzeige (`utils/rollenNotizen.ts`: `rollenAnzeige` = alle eigenen Texte
aller A4-Seiten in Rollen-Lage, Kern und Lücke; `aenderungenRolle` rechnet in Rollen-Koordinaten zurück, unbewegte Texte
behalten ihre A4-Lage bitgenau, und ruft `aenderungen` mit `je` – Seite und Schlüssel je neuem Text). `TextUmleitung.rechnen`
schaltet das in `usePageDraw` ein; geschrieben wird über `utils/texteSchreiben.ts` (`texteAendern`, auch für PageDeck).
Der Entwurf der Rolle hält seitdem nur Striche, `speichern('texts')` schreibt nie. Beim Malen zeigt die Seite selbst keine
eigenen Texte (sonst doppelt); Kettenglied und `festmachenRef` (`festmachenAuf` in `teilQuellen.ts`) gelten auch beim Scrollen. Blatt-Maße EINMAL in `ui/lied/blattMasse.ts`. Achtung: `composeStream` übernimmt `localPage` und
`abbildung` aus dem Blatt (nicht neu zählen!). jsPDF-`addPage()` ohne Format nimmt das der VORIGEN Seite. Leinwand-Deckel für iOS
`ui/teilen/leinwand.ts` (seit E8-1 in `ui/`, mit der PDF-Vorschau). Hochgeladene PDFs bleiben Seiten. Die Editor-Vorschau folgt der Liedansicht.
**Neuer Lied-Editor in Scheiben L0–L6** (seit 22.10.2026; Bauplan + L0-Messung außerhalb des Repos in
`~/ecg-donrath/gemeinde-apps/musik-planung/docs/`): gespeichert bleibt ChordPro Zeichen für Zeichen, neu ist nur
die Darstellung. L1 = Kopf im CT-Look + Karten (breit Text/Vorschau nebeneinander, schmal `Segment` „Text | Vorschau“,
die Text-Karte bleibt gemountet). L2 = `AblaufKarte` (Kärtchen ↔ `{flow}` über `flowSetzen`, eine Änderung im
Editor, Rückgängig inklusive; die Flow-Zeile blendet `ChordProInput` aus; breit eingeklappt mit Kurzform und
Marke „Eigener Ablauf“, Ziehen mit `CSS.Translate` – `Transform` streckt verschieden breite Kärtchen). L3 = Akkord-Kärtchen, Teil-Bänder
(`abschnittsKopf` – EINE Regel mit `parseChordPro`) und Pedal-Linie als Ersetzungen mit `atomicRanges`, Schalter
„ChordPro-Text“ (Compartment); am echten iPad vor dem Merge geprüft (TF-EINST-15). **„Nur Text“** (29.10.2026,
`Segment` „Akkorde & Text | Nur Text“ vorn in der Werkzeugleiste, Name „Darstellung“): Akkorde als unsichtbare
`atomicRanges` statt Kärtchen (`nurTextFeld`), Akkord-Leiste aus; eine einzelne Rücktaste/Entf neben einem
unsichtbaren Akkord löscht den sichtbaren Buchstaben, nicht den Akkord (`nurTextLoeschen`, Transaktionsfilter);
markiert samt Text gelöscht, geht der Akkord mit (TF-EINST-22). Der Schwanz aus Leerzeichen und Akkorden am
Zeilenende (`SCHWANZ`) ist bei „Nur Text“ als Ganzes unsichtbar – WebKit brach die Ausricht-Leerzeichen von SongSelect
sonst in eine leere zweite Bildschirmzeile um (Chromium nicht, deshalb prüft der Test den gezeichneten Text). L5-1 = `AkkordLeiste` (Tonart über
`tonartAkkorde`, „Im Lied“ über `akkordeImText`, Gedrückthalten = Varianten) und `AkkordFenster` (Eintippen über
`akkordLesen`; Akkord-Grammatik EINMAL in `akkordTeile`, auch fürs Transponieren). L5-2 = Tipp aufs Kärtchen →
`AkkordMenue` (Schieben über `akkordVerschieben`, Rahmen über das Feld `aktivFeld` in `ChordProInput` – eine
CodeMirror-Markierung um ein ersetztes Kärtchen wird nicht gezeichnet; `AkkordWidget.ignoreEvent` lässt
`mousedown` durch; Klammer-Grammatik der Kärtchen EINMAL in `AKKORD_KLAMMER`). L5-3 = **Schreibansicht** (`schreiben` = Tastatur offen
UND Fokus im Text): Ablauf, Fassung, Umschalter weg, `AkkordLeiste kompakt` in der Werkzeugleiste („Im Lied“ als
Ausklappmenü, darin „Anderer Akkord“ – sonst wird die Zeile zu eng), endet erst mit Tastatur-zu. Tastaturhöhe EINMAL in `ui/fenster/useTastaturOffen.ts` (`tastaturHoehe`, 0 ohne
Schreibfeld im Fokus – `schreibtGerade`, auch für `syncAppHeight` –,
gemessen gegen die beim Tippen eingefrorene `--app-h` – iOS verkleinert manchmal das Fenster; auch für
`useOverlayKeyboardInset` und `useKeyboardInsets`); Knöpfe um den Text mit `onMouseDown`-`preventDefault`, damit sie
dem Text den Fokus (und damit die Tastatur) nicht nehmen. L4 = **Liedinfo** (Titel, Autor, CCLI, Copyright am Lied; Tempo, Takt am
Arrangement) aus ChurchTools: Regeln `shared/ct/liedinfo.ts`, Formular `ui/lied/liedinfoFormular.ts` auf den Formularen
des Stammdaten-Blatts, Laden/Speichern `ui/lied/useLiedinfoQuelle`. Kopfzeilen verlassen die Datei erst, wenn
ChurchTools den Wert NACH dem Speichern meldet (`liedinfoSpeichern`, `liedinfoBeimImport` beim SongSelect-Import);
ungespeicherte Lieder behalten den Vorrang der Datei. `{key}` bleibt als notierte Tonart (in der Datei; im Text seit L6
ausgeblendet, `TONART_ZEILE`). L6 = Menü **„Einfügen“** (`EinfuegenMenue`, Variante B) statt Format-Menü: Teile (Name über
`neuerTeilName`, „Vers“ nummeriert sich; eingefügt HINTER der Cursor-Zeile, `insert(…, { amZeilenende })`), Pedal-Halt,
„Eigener Name …“ (Feld im Menü), Abschnitt **„Liedinfo“** mit allen Kopfangaben des alten Format-Menüs (`KOPFANGABEN`,
aus `LIEDINFO_FELDER` + Tonart): mit Liedinfo öffnet ein Tipp dort das Feld (`LiedinfoKarte fokus`, `data-feld`), ohne
kommt `{tag: }` in den Text – nie unsichtbar in den Text, denn dort würde sie ausgeblendet. „Nur für andere Programme“
(Kapo, Spalte, Seite, Untertitel). Ende-Marken `{end_of_…}` im Text ausgeblendet (`ENDE_ZEILE`, EINE Regel mit
`parseChordPro`). Zieh-Einstellungen aller Listen: `ui/bedienung/useZiehSensoren`. Im
Scroll-Modus kein Spalten-Schalter (`ohneSpalten`). Welche
eigene Ebene gilt, entscheidet für Blättern UND Scrollen `pageKeys.eigenerSchluessel`.
Leinwände nur in Bildschirmnähe (IntersectionObserver), sonst freigegeben. Die **Seite in der Bildmitte** ist
die aktive (Kopfzeile, Ablauf-Leiste) – ganz oben die erste, ganz unten die letzte (`seiteInDerMitte`, B4: ein kurzes
letztes Lied erreichte die Mitte sonst nie). **Nach einem Sprung** (Lied-Tipp, Pedal, Pfeil, Sprungleiste) gilt das
angesprungene Lied, bis jemand weiterscrollt (`fest` in `ScrollDeck`; auch über Neuaufbau und neue Größe) – sonst war bei
kurzen Liedern schon das nächste gewählt, samt Klick, Malen und Live. **Malen (#608):** direkt auf der Seite in der Bildmitte
(`components/RollenMalen.tsx`) – derselbe Kern wie beim Blättern (`usePageDraw`, `usePointerStrokes`,
`PageTextLayer`, `PageDrawToolbar`, Text-Bedienung in `hooks/useTextEingabe.ts`, aus `PageDeck` herausgelöst).
Bei der Rolle wird in einem nur lokalen **Entwurf** gemalt (Kerne der A4-Seiten in Rollen-Koordinaten,
Schlüssel `worship:rolle-entwurf:…`); `utils/rolleSpeichern.ts` schreibt jede Änderung Kern für Kern auf die
A4-Seiten zurück (Striche gesammelt nach 700 ms und beim Verlassen; Texte seit OSN N4b über den Anker, siehe oben).
**Striche in der Luft** zwischen zwei Teilen und am `----` (nur auf der Rolle) rücken dabei an den Nachbarteil
(`ui/lied/strichLuft.ts`, 30.12.2026 – vorher verloren): Zusammenhängendes als Ganzes, was frei in derselben Luft steht gemeinsam; quer
von Teil zu Teil bleiben beide Enden, das Stück dazwischen entfällt. Gerechnet bei jedem Speichern aus dem Entwurf, der
selbst nie rückt – die neue Stelle zeigt die Rolle nach dem Beenden.
Ein Finger malt, **zwei Finger scrollen** (selbst gemacht in `ScrollDeck`, die Mal-Leinwand hat
`touch-action: none`); ein Tipp schaltet beim Malen keine Leisten. Gemalt wird auf EINER Seite (`malSeite`,
beim Einschalten die in der Bildmitte); ein Tipp auf eine andere macht sie dazu, die übrigen sind abgeblendet
(wie `slotInactive` im Querformat, #53). Der Scroll-Container trägt
`data-eigener-scroll` – `useKeyboardInsets` setzt ihn beim Tippen NICHT auf 0. **Lasso (#615):**
`components/LassoEbene.tsx`, ein Baustein für Blättern und Rolle (liegt als `children` in `PageTextLayer`, Rechnung
in `utils/lasso.ts`). Striche werden ausgeschnitten und schweben bis zum Ablegen (dann `strichSpeicherFuer` – mit dem
Schlüssel vom Zeitpunkt der Auswahl, weil schon weitergeblättert sein kann); Texte bewegen sich live
(`aendereTexte`). Ein Verlaufsschritt; Rückgängig/Wiederherstellen/Löschen legen über `setAbschliessen` zuerst ab
(und lassen den Schritt im Verlauf). Auf der Rolle holt `vorAuswahl` die Lücken-Striche von den A4-Seiten
(`lueckenStricheHolen`, nur über Kernen; Texte stehen seit OSN N4b ohnehin in der Anzeige) und `ablegbar` (`lassoAblegbar`
in `strichLuft.ts`, dieselben Blöcke wie beim Speichern) sperrt nur neben dem schmalen 2-Spalten-Streifen und über den Rand
der Rolle hinaus; in der Luft zwischen den Teilen legt es ab wie der Stift. Geprüft wird
nur die Fläche mit Strichen (`Auswahl.striche` aus `inhaltRahmen`, mitgeführt über `innenVerwandelt`), nicht der gezogene
Rahmen – Texte gar nicht; der Hinweis steht weg von der gesperrten Stelle (`hinweisUnten`). **„⋯“ an der Auswahl (LM1, 23.12.2026):** `LassoMenue` (Lage,
Ausweichen vor der Werkzeugleiste, einmaliger Hinweis `HINT_LASSO_MENUE`) um den Baustein `ui/bedienung/SchwebeMenue`;
beim Ziehen weg. **Löschen** legt nicht ab – der Verlaufsschritt vom Auswählen holt alles zurück. **Duplizieren** legt das
Original ab (unbewegt auch dort, wo nichts gespeichert würde) und behält diesen Schritt; die Kopie (`Auswahl.kopie`) wird immer gespeichert, auch unbewegt, und liegt an der
ersten Stelle aus `kopieVersatz`, die auf der Seite und `ablegbar` ist. Text-Kopien nur über `kopieVon` (`teilNotizen.ts`):
neue ganzzahlige Kennung, ohne `quelle` und Anker – den rechnet `aenderungen` neu, „bei jedem Chorus“ geht nicht mit.
„Malt Striche?“ ist EINE Regel
(`utils/malwerkzeug.ts`). Demo mit langem Lied: `?demo=chart&lied=lang`. Die Position (`ScrollPosition`
in `utils/scrollPosition.ts`) überdauert einen Neuaufbau der Seiten – auch wenn die gewählte Seite dabei eine neue Nummer
bekommt (`nachUmbau`) – und eine neue Breite (Drehen, Sprungleiste): `groessePruefen` stellt dann dieselbe Stelle her
(`versatzBei`; Safari verankert beim Umbruch nicht selbst).
Ein Tipp aufs Blatt = Leisten aus/ein. **Doppeltipp in die Mitte schließt das Blatt** (#1419, 21.12.2026, je Gerät
`worship:doppeltipp-schliesst`, Vorgabe aus; Einstellungen › Blättern und Tippen, Vorschlag nach 3× „← Ablauf“ in 10 Min.,
`utils/zurueckVorschlag.ts`): Zonen und Erkennung EINMAL in `utils/doppeltipp.ts` für Blättern UND Scrollen, Zeitfenster
300 ms bis zum AUFSETZEN des zweiten Fingers, 80 px Abstand; ist es an, wartet ein einfacher Tipp in die Mitte. Direkt vor
dem Schließen schluckt `nachklickSchlucken` 0,8 s lang jeden Klick am Dokument – am iPad öffnete der nachgereichte Klick
sonst im Ablauf darunter ein Lied (`preventDefault` am `touchend` reichte nicht; Chromium und WebKit-Simulation zeigten es
nicht). **Pedal-Tasten** für beide Modi stehen EINMAL in `utils/pedalTasten.ts`
(→/↓/Bild↓/Leertaste weiter, ←/↑/Bild↑/Umschalt+Leertaste zurück; nicht bei gedrückt gehaltener Taste, mit
Strg/⌘/Alt, in Eingaben oder Leertaste auf einem Knopf); im Scroll-Modus geht ein Tritt **Teil für Teil**
(#609): zur nächsten Halte-Stelle (Titel, Teil-Anfang, `----`), wenn sie schon zu sehen ist, sonst – seit OS2 – an
der ersten Zeile, die noch nicht ganz zu sehen war (`zeilen` des Satzplans, `zeilenStellen`); ⅔ Bildschirm
(`SCHRITT_ANTEIL`, Alwin: 85 % war zu weit) nur noch ohne Zeilen (hochgeladene PDFs) – Regel `pedalZiel`
(`utils/pedalSchritt.ts`), Halte-Stellen `pedalHalte` (`ui/lied/rollenAbbildung.ts`) = Oberkanten der `teile` des
Satzplans. **„Teil für Teil“ (OS2, Entwurf 4):** Die Rolle hat zwischen den Teilen und am `----` feste Luft
(`TEIL_LUFT_UNTEN`, `TRENNBALKEN`, `TEIL_LUFT_OBEN` in `blattMasse.ts`, NUR auf der Rolle – A4 und damit Teilen/Drucken
bleiben, wie sie waren; `streifen()` rechnet je Stück über `rollenStelle`, ein `----` teilt das Stück auch auf A4).
Trennbalken, blaue Markierung des Teils oben, Aufleuchten nach dem Sprung und die Sprungleiste
(`ui/lied/Sprungleiste.tsx`) zeichnet `ScrollDeck` als Ebenen über der Rolle (Rechnung `utils/teilFuerTeil.ts`), nicht
ins Blatt. Die drei Einstellungen (aufleuchten, Sprungleiste, Gleiten/Sofort) je Gerät in `devicePrefs`
(`useTeilFuerTeil`), in den Einstellungen UND im Menü „Aussehen“. Mit Sprungleiste hält das Blatt rechts
`--sprung-rand` frei; an/aus behält die Stelle (Anteil der Seitenhöhe). Hochgeladene PDFs halten am Anfang jeder Seite
(OS1, `halteStellen`). Die Fußpfeile ebenso. **Seit OS1
(Bühne/OnSong) rechnet ein Tritt vom ZIEL der noch laufenden Bewegung** (`pedalAusgang`, ohne Zeitgeber: gilt, solange
`scrollTop` zwischen Start und Ziel liegt; Finger/Rad vergessen es) – vorher ging der zweite schnelle Tritt verloren.
Ein Neuaufbau der Seiten mit unveränderten Maßen (z. B. neu geladene Einstellungen beim Liedwechsel) setzt `scrollTop`
während eines Pedal-Schritts NICHT mehr hart – das hielt die weiche Bewegung mittendrin an (`masse()` in `ScrollDeck`).
Unter dem Ende des Ablaufs liegt genau so viel Platz, dass die letzte Halte-Stelle oben ankommt (`platzUnten`); ein
⅔-Schritt läuft nicht hinein (`ende` in `pedalZiel`), und „ganz unten“ in `seiteInDerMitte` misst ohne ihn. Die
Ansicht schreibt die Halte-Stellen bei jedem Tritt nach `data-halte`, das Inhalt-Ende nach `data-ende`, die Zeilen nach
`data-zeilen` (für den E2E). E2E: `e2e/chart-scrollen.spec.ts` (dort auch „zweimal schnell = zwei Teile“).

**Gesten:** **ein Finger blättert, zwei Finger zoomen + verschieben** (auch im Zeichenmodus – ein
begonnener Strich wird bei Zweitfinger verworfen; Apple Pencil zeichnet, Finger zoomen). Pinch zoomt
und **speichert automatisch** (kein „Fertig"-Modus); Zurücksetzen über den Knopf in der Kopfleiste.
Im 2-up ist beim Anmerken nur die **aktive** Seite beschreibbar (die andere ausgegraut/gesperrt).

**Dunkles Blatt (OS3, Bühne/OnSong, 18.12.2026):** „Liedblatt: Hell · Dunkel · Wie die App“ je Gerät
(`devicePrefs` `worship:blatt`, Vorgabe hell; `hooks/useBlatt.ts`, „Wie die App“ beobachtet `html[data-theme]`, das App
UND Erweiterung setzen; Umschalter `components/BlattWahl.tsx` in Einstellungen → Darstellung und im Menü „Aussehen“).
`chordPdf` setzt mit `dunkel` weiß auf fast Schwarz (Farbsatz `DUNKEL`, jede Seite mit `PAPIER_DUNKEL` #18181b gefüllt, kein Abstand anders; die Fläche darum `UMGEBUNG_DUNKEL` #27272a, damit man den Rand sieht – beide EINMAL in `ui/lied/papier.ts`, der Wächter `papier.test.ts` hält das SCSS gleich, Alwin 23.12.2026) –
gesetzt **nur in `useChartStream`**, nie in `pdfOptionsForSong` (Teilen/Drucken bleiben hell, Test in
`chartPdfOptions.test.ts`); das Logo bekommt dort `logoFuerDunkel` (weißer Grund durchsichtig). Alles Übrige rechnet
`utils/dunkelAnzeige.ts` mit EINER Umkehrung (`invert(1) hue-rotate(180deg)`): Leinwände, die **gespeichert** werden
(`.annoCanvas`, `.malLeinwand`) und die Texte bekommen sie als CSS-Filter (`--anmerkung-filter`, gesetzt mit
`data-blatt="dunkel"` am Blatt-Bereich in `ChordChart`) – nie die Bildpunkte, sonst speicherte das nächste Malen die
falsche Farbe; Leinwände, die nur gezeigt werden (Rolle in `ScrollSeite`, Streifen in `composePane`), über
`anmerkungenZeichnen` in JS, Dokument-Seiten als Kopie (`useSetlistPages`, der Vorrat bleibt hell). `data-blatt` und die
`dunkel`-Props kommen von `useSetlistPages().dunkel` – mit den Seiten veröffentlicht, damit nichts vor dem Blatt umspringt.
Papierfarben `--papier-*` in `ui/design/_variables.scss`; hochgeladene Dokumente hebt `aufGrund` (`dunkelAnzeige.ts`) auf denselben Grund.

**Anmerkungen** kapselt `hooks/usePageDraw.ts` **pro Seite**: Striche (Stift/Marker/Radierer) auf einer
Anno-Canvas + Textfelder + **Rückgängig/Wiederholen**. Text wird **inline direkt auf der Seite**
bearbeitet (Tipp = Cursor an der Stelle; außerhalb tippen legt fest; **ein** Tipp auf einen Text
öffnet ihn direkt zum Bearbeiten; ziehen = verschieben, Ecken-Ziehknopf = Größe; Zeilenumbrüche
erlaubt). **Text-Format je Block** (fett/kursiv/unterstrichen + links/mitte/rechts) als optionale
Felder in `AnnotationText` (`shared/types`; `PageTextObj` ist seit #490 nur noch ein Alias darauf –
ein neues Formatfeld kommt dort hin, der Compile-Wächter im `annotationsController` meldet dann das
fehlende Zod-Feld; `DEFAULT_TEXT_STYLE` = normal & mittig; Bestandstexte ohne `bold`-Feld gelten als
fett → Fallback). Das `_text`-Suffix der Text-Schlüssel nur über `textSchluessel`/`ohneTextSuffix`
aus `utils/annotationKeys.ts`. Marker als **eine** halbtransparente Linie (Schnappschuss-Technik).
Werkzeugleiste `components/DrawToolbar.tsx`: Farbknopf mit Aufklapp-Palette (vier Farben
Rot/Blau/Grün/Orange + freier Picker). **Einheitliche Bedienung:** erster Tipp wählt ein Werkzeug,
zweiter Tipp klappt dessen Einstellungen links auf Höhe des Werkzeugs auf (`expandedTool`) –
Strichstärke bei Stift/Marker/Radierer, Text-Einstellungen als **senkrechte Spalte** (Größe in
„pt" · Format · Ausrichtung); ein dezenter Punkt-Hinweis (`.moreHint`) am aktiven Werkzeug zeigt
das an.

**Speicherung pro Konto (Server, geräteübergreifend):** Anmerkungen + Zoom laufen über
`services/annotations.ts` (localStorage = Cache, debounced Push, Pull beim Laden/Rückkehr/30 s; Pull
überspringt Seiten mit noch nicht hochgeladener **oder gerade laufender** Änderung; ausstehende
Uploads werden beim App-Verlassen sofort via `keepalive` geschickt). Pro-Lied-Einstellungen über
`services/userSettings.ts` (`utils/songVersions.ts`). **Extension (#334):** Beide Dateien haben oben
eine Weiche `weg` (`istExtension` aus `services/ctRuntime.ts`) – in der Extension holen und schreiben
sie über `services/personenAblage.ts` (Personen-Dateien in ChurchTools: je Seite ein PNG
`musikapp_<schlüssel>.png`, alles andere in `musikapp_daten.json`, Feld-Merge nach Zeitstempel).
**Warteschlange, Wiederholen, Merker und Fehlerzweige liegen EINMAL in `services/schreibSchlange.ts`** (#846) –
beide Dienste liefern nur Transport und Wert (Einstellungen gebündelt, Anmerkungen je Seite mit Feld-Merge); nie
in die Ablage oder einen Dienst kopieren. `fehlerBewerten` gilt auch für Abgleich und Migration: `KeinSpeicherRecht`
(fehlendes Recht, auch das irreführende CT-401) schaltet ab und meldet es, 401 schaltet ab, 413 ist endgültig.

**Zwei Auslieferungen (Extension, #335):** `vite build --mode extension` (`npm run build:extension -w
client`, Kürzel `VITE_KEY`) baut die App als ChurchTools-Erweiterung unter `/ccm/<Kürzel>/`. Regeln:

- **Den Modus liest nur `client/src/services/modus.ts`** (ohne Importe – sonst Kreis `api` →
  `reachability` → `ctRuntime` → `api`). Gefragt wird er nur in der Service-Schicht und beim Start
  (`main.tsx`, Klasse `ct-extension`) – **nie in Komponenten oder Hooks**.
- **Logik des Servers, die die Extension braucht, wird nach `shared/ct/` VERSCHOBEN, nicht kopiert**
  (`setlistKern.ts` mit `CtLeser`, Rechte, Bremse, Diff, Zeitzone …); die alten Server-Pfade leiten
  weiter. Der Browser-Leser steht in `client/src/services/ctLesen.ts`, Sitzung/Bremse/Fehler in
  `ui/ct/verbindung.ts` (für alle Erweiterungen, #474; die Musik-App stellt sie in `ctRuntime.ts` ein und
  reicht sie weiter – nach 429 gerätweit keine Anfrage bis `Retry-After`/120 s). **Schreiben (3b):** Regeln
  in `shared/ct/schreibKern.ts` (Anschluss `CtSchreiber`), Server über `ctWrite.schreibe`, Browser über
  `ctSchreiben.ts`; Fehler wie im Server („… fehlgeschlagen (Status)" als 502, fehlendes Recht mit der
  Meldung des Auftrags).
- **ChurchTools-Einbettung (gemessen 07.10.2026):** nur der Inhalt der `index.html` wird übernommen
  (Kopf fällt weg → Plugin `kopfInDenInhalt`), `<base href>` auf die Instanz (Pfade absolut, Logos über
  `BASE_URL`), CSP verbietet Inline-Skripte und `blob:`-Worker (pdf.js-Worker als Datei,
  `pdfWorkerDatei.ts`), App liegt unter 56 px ChurchTools-Leiste (`.ct-extension #root { transform }`).
  **Unsere globalen Stilregeln dürfen ChurchTools nicht treffen** (ChurchTools legt seine Regeln in
  Tailwind-`@layer`, unsere ohne Ebene gewinnen immer): Der Extension-Build schreibt `:root`/`html`/
  `body`/`*`/Elemente auf `:where(#root, [data-gemeinde-app])` um (Gewicht 0 – `:is` schlug alle Klassen der App) (`ui/erweiterung/cssBereich.ts`),
  `scripts/paket-erweiterung.mjs` bricht ab, wenn im gebauten CSS noch eine globale Regel steht (Kürzel
  liest es aus dem gebauten `index.html`). Was an `body` hängt (Coachmarks), setzt `BEREICH_ATTRIBUT`
  aus `cssBereich.ts` (hieß bis #474 `data-musikapp`). Nur EIN `css`-Schlüssel in `vite.config.ts`.
- Was es in der Extension noch nicht gibt, meldet `ohneServer` (501) – und die Oberfläche zeigt es gar
  nicht erst: **Komponenten fragen `services/funktionen.ts`** (Offline, Abmelden, Liedtext-Suche …), Bearbeiten
  hängt an den Rechten (`ctLesen.meineRechte` meldet, was noch fehlt, als `false` – seit 3b-2 nur
  noch SongSelect, `canUseCcli`). Lieder/Notenblätter: Regeln in `shared/ct/liedVerwaltung.ts`,
  `notenblaetter.ts`, `stammdaten.ts`, `altSchnittstelle.ts`; Server-Anschluss `ctVerwalter.ts`. Ein Hinweis in „Einstellungen“
  (`ServerVarianteHinweis`). Manueller Test: TF-EXT-01 bis 05. **Anzeige-Einstellungen (Spalten `cols`,
  Textgröße `fs`) werden geräteübergreifend synchronisiert** (kein Geräte-Suffix); **NUR der Zoom
  bleibt pro Geräteklasse getrennt**. **Schlüssel** je Eintrag: `song<id>_v<versionKey>_<seite>` (Zoom zusätzlich
  `_d<geräteklasse><spalten>`, z. B. `_dlarge2`; **`KEY_RE` in `annotations.ts` UND die Server-Zod-Regel
  müssen diese Layout-Ziffer erlauben** – sonst wird der Querformat-Zoom nicht gesynct; Regressionstest
  `annotations.keys.test.ts`). Die **Anmerkungs-Typen** (`AnnotationText`, `PageAnnotation`,
  `SharedPage`) leben EINZIG in `shared/types/index.ts` (seit #137); Client und Server importieren von
  dort, und ein **Compile-Wächter** in `annotationsController.ts` bricht den Build, wenn das Zod-Schema
  vom Typ abweicht – neue Felder also IMMER an beiden Stellen ergänzen (Zod würde sie sonst beim
  Speichern still wegschneiden, Ursache von #115). Dokument-Anmerkungen nutzen `worship_docdraw_<fileId>_<seite>`.
  Geräteklasse `phone` vs `large` via `utils/deviceClass.ts`. Versions-Helfer: `utils/songVersions.ts`.

## Domänen-Besonderheiten

- **ChordPro:** zwei Dialekte unterstützen – Standard (`{start_of_verse}`) UND
  SongSelect (`{comment: Vers}`, optionale Akkorde `[(E)]`, Bass-Akkorde `[E/G#]`)
  - **`{flow: …}`** (#606) ordnet die Teile nach ihrer Überschrift (`teileImFlow` in `shared/lieder/chordpro.ts`;
    Nicht-Genanntes fällt weg, kein Treffer → alles wie im Text; `index` = Stelle im Original für die
    Abschnitts-Transponierung). **Seit OS1 auch OnSong:** `Flow:` ohne Klammern (eine Regel `FLOW_ZEILE` für Blatt,
    Metadaten, Editor, Suche – nie als Liedtext), Kurzform mit Leerzeichen „V1 C1a V2“ (`flowEintraege`), Zuordnung voller
    Name → Kürzel genau (OnSong-Anfangsbuchstaben oder `kuerzelZumLesen`, das auch frühere Kürzel kennt: „It“ für „Zwischenspiel“, jetzt „Zw“) → Kürzel ohne Nummer, erster Treffer gewinnt
    (`teilFuerEintrag`). Nur das Blatt (`chordPdf`) nutzt den Flow – Liedtext-Vorschau und
    Abschnitts-Menü bleiben beim Original. **Seit #1216 nach Wunsch:** `ChordPdfOptions.eigenerAblauf` =
    `text` (Vorgabe) | `hinweis` (nur Kopfzeile „Ablauf: …“) | `gesungen` (Kopfzeile + Umsortierung), gesetzt NUR in
    `pdfOptionsForSong` aus der persönlichen Auswahl `utils/eigenerAblauf.ts` („Eigener Ablauf“, `worship_ablauf_0`,
    Konto-Einstellung wie „Lieder öffnen mit“; gespeichert `hinweis`/`an` – `an` vom früheren Schalter = gesungen;
    `useChartStream` baut beim Umschalten neu); die Editor-Vorschau setzt `gesungen`. **Kopfband (#1221):** Titel,
    eine Infozeile (Autor · Tonart · Takt · Tempo) und Ablauf auf hellem Band im CT-Stil (Farben wie `ui/design/_farben.scss`), Ablauf „Dezent / Kürzel /
    Groß“ (`ablaufSchrift`, Regel `shared/lieder/ablaufKuerzel.ts`, `worship_kuerzel_0`: `an` = Kürzel, `gross`). **Zeilenvorschübe des Kopfs NIE
    ändern** – der Text muss dort beginnen wie bisher, sonst verrutschen alle Anmerkungen (`kopfHoehe.test.ts`,
    Momentaufnahme vom alten Kopf; nicht neu schreiben). Am Blatt: Lied-Menü › Ablauf (Mehr ›) › Ablauf ändern …
    (`AblaufFenster`, `flowSetzen` auf den gespeicherten Versionstext, Schreiben über `versionSchreiben` aus
    `useChartEditor`; am Original neue Version). **Eigene Einträge** (24.12.2026, „Zwischenspiel“): ein Name im Flow ohne Teil im Text. Was im
    Ablauf steht, sagt NUR `teileImFlow().ablauf` (`teil: null` = eigener Eintrag) – für Kopfband, Kürzel-Leiste, Karte und
    Blatt; Eingabe über `eigenerEintrag`. Der Platz im Kopf wird nur an den echten Teilen gemessen, eigene Einträge passen
    sich ein. Als schmale Zeile im Blatt nur mit `eigeneImBlatt` (`worship_eigenimblatt_0`, Vorgabe aus) UND `gesungen` –
    kein Stück, kein Bereich, kein Anker; aus = `undefined`, nie `false` (Lage-Stempel). **`----`** allein in einer Zeile = Weiterschalt-Punkt
    (`ChordProSection.umbrueche`), nirgends als Text.
- **Transponieren:** Original-Tonart aus der .chordpro-Datei, Ziel-Tonart aus dem
  ChurchTools-Arrangement-Feld; manuelles Transponieren nur lokal, kein Zurückschreiben
- **CCLI:** Lizenznummer 2395145, SongSelect Premium; CCLI-Infos pro Song anzeigen
- **Farben:** Primär Blau `#155DFC`, Destruktiv Rot `#E7000B` (seit #654, ChurchTools-Web); Akkorde im Chart schwarz/fett
  (SongSelect-Stil). Details: `docs/entwicklung/design-system.md`

## Onboarding / Geführte Einführung (VERBINDLICH)

Neue Nutzer bekommen beim ersten Mal eine geführte Einführung mit Hinweisblasen am echten Element
(`components/Coachmarks.tsx`; Schritte + „gesehen"-Merker in `utils/onboarding.ts`; Ziele per
`data-tour="…"`-Attribut). Verbindliche Regel bei **jeder** Änderung/**jedem** neuen Feature:

1. **Einführung mitdenken:** Ändert oder ergänzt ein Feature die Bedienung (neuer Knopf, neue Geste,
   neuer Bereich), MUSS die Einführung dazu passen – Schritt ergänzen/anpassen in `utils/onboarding.ts`
   und ggf. ein `data-tour`-Attribut am neuen Element setzen. Betrifft es einen bestehenden Bereich,
   fügt man den Schritt in die passende Gruppe (`TERMINE_STEPS` / `CHART_STEPS`) ein.
   **Fehlt das Ziel eines Schritts, überspringt `Coachmarks` ihn stillschweigend** – für das Liedblatt klickt
   `e2e/blatt-einfuehrung.spec.ts` die Tour deshalb in allen Größen durch (Scheibe B5, 30.10.2026).
2. **Damit es beim ersten Öffnen nach dem Update erscheint:** die betroffene Tour-**Version** erhöhen
   (`TOUR_TERMINE = 'termine-v1'` → `'termine-v2'` bzw. `TOUR_CHART`). Der Merker in localStorage
   passt dann nicht mehr → die (aktualisierte) Einführung erscheint bei allen automatisch beim ersten
   Öffnen. Ohne Versionserhöhung sehen Bestandsnutzer den neuen Schritt NICHT.
3. **Für ganz neue Bereiche** eine neue Tour-Gruppe + `TOUR_*`-Konstante anlegen und dort auslösen
   (Muster: `App.tsx` für Termine, `ChordChart.tsx` für die Chart-Ansicht – Start erst, wenn die
   Ziel-Elemente gerendert sind).

## Tests & CI

- **Befehle:** `npm test` (alle Unit-/Server-Tests), `npm run test:cov` (Coverage), im Client
  `npm run test:watch`; `npm run test:e2e` (Playwright).
- ⚠️ **`npm test` allein reicht als Freigabe NICHT:** Der Client-Build fährt `tsc && vite build`, und
  `tsc` typprüft die **Testdateien mit**. Ein Tippfehler im Typ eines Tests lässt alle Tests grün
  durchlaufen und bricht trotzdem den Build (und damit die CI). Vor dem Push deshalb immer auch den
  Build des **betroffenen Teilprojekts** (z. B. `npm run build -w client`) – den Gesamt-Build fährt die CI.
- **vitest 4, Spione frisch je Test** (#405): Beide Testkonfigurationen setzen `restoreMocks: true`.
  vitest 4 ÜBERNIMMT bei einem zweiten `vi.spyOn` auf dieselbe Methode den bestehenden Spion samt
  Aufrufen – ohne die Einstellung liest ein Test womöglich die Logzeile des vorigen. Typen: ein bloßes
  `vi.fn()` ist nicht mehr als Rückruf zuweisbar (`vi.fn<() => void>()`), und die Node-Typen kommen im
  Client nicht mehr mit (`/// <reference types="node" />` in der Testdatei, die sie braucht).
- **Umgebung je Testdatei:** Standard ist `node` (reine Logik). Tests, die DOM/localStorage/jsPDF
  brauchen, setzen selbst `// @vitest-environment jsdom` als ERSTE Zeile – fehlt sie, scheitern sie
  mit „window is not defined".
- **Umfang:** Vitest für reine Logik (`shared/lieder/transpose.ts`, `chordpro.ts`, …), den
  Interaktionskern (`hooks/usePageDraw` Undo/Redo/Push-Dedup/Key-Wechsel), Basis-Komponenten
  (`Coachmarks`) und alle Server-Services/-Controller/-Middleware (ChurchTools gemockt).
  Coverage schließt `utils/`, `components/`, `hooks/`, `services/` ein.
- **E2E (Playwright):** zwölf Spec-Dateien in `e2e/` – Render-Smoke gegen `?demo=chart`, der volle
  Auth-Flow und die Abläufe (Hinzufügen, Vorlauf, Abschließen, Rückgängig, Statistik, Liedblatt) gegen
  den ChurchTools-Stub `e2e/ct-stub.mjs` (#174). Playwright startet Stub, echten Server und Client selbst;
  die Tests laufen **parallel gegen EINEN Stub** – wer den Ablauf ändert, braucht einen eigenen
  Stub-Termin. Läuft im CI-Job `e2e`, nicht gegen die Staging-Instanz. **Lokal** übernimmt Playwright laufende
  Server (`reuseExistingServer`) – aber nur aus DIESER Arbeitskopie: Läuft auf einem der Ports (4599, 3001, 5173,
  528x) ein Server aus einem anderen Ordner, bricht der Lauf mit Port und Ordner ab (`scripts/fremde-server.mjs`,
  06.11.2026 – vorher testete er still fremden Code). Dann warten oder den anderen Server stoppen.
  **Alle Tests kommen von EINER Adresse:** Unangemeldet zählen ihre Anfragen auf denselben Schlüssel des API-Limits
  (600 je 15 Minuten) und der Anmelde-Bremse (50 je 15 Minuten; ein Lauf brauchte 45). Darum setzt
  `playwright.config.ts` dem Testserver `API_LIMIT_TEST` und `LOGIN_LIMIT_TEST` (`pruefeTestLimit` in
  `server/src/config.ts`, in Produktion ignoriert) – vorher scheiterten bei 133 Tests die letzten an der Anmeldung
  („ChurchTools antwortet gerade nicht“, OSN N4b, 22.12.2026). Scheitern nur die letzten Tests mit Login, zuerst an ein
  Limit denken.
- **CI:** `.github/workflows/ci.yml` – Job `build-and-test` (`lint` + `build` + `test`) **und**
  Job `e2e` (Playwright-Smoke, Chromium) bei jedem PR und Push auf `main`. Kein DB-Service nötig.
- **Wer prüft was (seit 16.11.2026):** Die **volle** Prüfkette läuft nur auf GitHub – mehrere Sitzungen mit
  kompletten lokalen Läufen haben den Entwickler-Mac regelmäßig ausgelastet. Lokal vor dem Push nur gezielt:
  - die Tests der geänderten Dateien: `TZ=UTC npx vitest related <dateien> --run` im betroffenen Teilprojekt
    (die CI läuft in UTC);
  - **dazu immer die Quelltext-Wächter** (`ui/design/*.test.ts`, z. B. `eineZeitzone`, `festeWerte`):
    `cd client && TZ=UTC npx vitest run ../ui/design`. Sie lesen den Quelltext ALLER Apps und hängen nicht per Import
    an den geänderten Dateien – `related` findet sie deshalb nie (19.11.2026: `shared/website/render.ts` mit fester
    Zeitzone fiel erst in der CI auf);
  - der Build des betroffenen Teilprojekts (s. o.) und `npx eslint <geänderte dateien>`;
  - die billigen Textprüfungen, die sonst gern erst in der CI scheitern: `npm run format:check`,
    `npm run doc-check`, `npm run changelog -- --pruefen`, `npm run testplan -- --pruefen`.

  **Nicht lokal:** `npm test` über alles, Gesamt-Build, `build:extension`, `paket`, `npm audit`, `test:e2e` –
  und `npm ci` nur, wenn sich `package-lock.json` geändert hat oder `node_modules` fehlt. Ist die CI rot, nur
  den roten Schritt lokal einzeln nachstellen (bei e2e `npx playwright test <datei>`).

- **Regel:** Jeder Bug → Issue (Vorlage „Fehlerbericht"); betrifft er reine Logik,
  zusätzlich ein Regressionstest.

## Security-Checkliste

- [x] .env + .gitignore korrekt eingerichtet
- [x] Zod-Validierung auf allen API-Routen
- [x] helmet eingerichtet
- [x] express-rate-limit eingerichtet, VOR dem Lesen des Rumpfs (zusätzlich striktes Limit am Login)
- [x] Öffentliches Repo unter MIT-Lizenz (`FAlwin/churchtools-gemeinde-apps`); keine Secrets im Code/in der Historie (`.env` nie eingecheckt)
- [x] Authentifizierung: persönlicher ChurchTools-Login, Session in signiertem httpOnly-Cookie
- [x] HTTPS extern via Synology Reverse Proxy + Let's Encrypt (`musik.ecg-donrath.de`)
- [x] npm audit: zuletzt geprüft am 05.11.2026 (#844, #849) – `npm audit --omit=dev` meldet **0 Schwachstellen**.
      zod ist seit #849 auf 4.6.7 (GHSA-mrhx-c7xc-m3w5); zod 4 prüft `datetime` strenger (mit Sekunden, Abstand mit
      Doppelpunkt) – ChurchTools liefert so, gemessen. `body-parser` (DoS, anonym erreichbar), `dompurify` (über jsPDF,
      `.html()` ungenutzt) und `qs` gezielt angehoben. Die übrigen Funde des vollen `npm audit` betreffen Build-/
      Test-Werkzeuge (vite, vitest, glob …). **Bewerten nach Erreichbarkeit, nicht nach Prod/Dev** – die frühere
      Aussage „ausschließlich Build-Werkzeuge“ (26.07.) stimmte am 04.11. nicht mehr.
- [x] Eingang des Servers (`middleware/apiEingang.ts`, #844): **erst Rate-Limit, dann Rumpf lesen**; Rumpf-Grenze
      1 MB, 8 MB nur für `/api/annotations` und `/api/settings`. Zu groß → 413, kaputtes JSON → 400 (vorher 500).

## Deployment

- **Synology NAS via Docker** (Container Manager, Projekt `worship-charts`) → **umgesetzt & live**.
- **docker-compose.yml + Dockerfile:** vorhanden; ein Container liefert API + App aus (Port 3001).
- **Intern (WLAN):** `http://<NAS-IP>:3001`.
- **Extern (HTTPS):** `https://musik.ecg-donrath.de` über **Synology Reverse Proxy** → `localhost:3001`,
  DNS via DDNS (`<euer-ddns>.synology.me`) + CNAME, Zertifikat Let's Encrypt,
  Portweiterleitung 443/80 im Router (DSM-Admin-Ports bleiben zu). **Kein Cloudflare.**
- **Anleitung (hostende Gemeinden):** `INSTALL.md` (image-basiert, empfohlen) + `UPDATE.md`.
  Build-aus-Quellcode-Variante: `docs/betrieb/DEPLOYMENT.md`.
- **Images:** `.github/workflows/staging.yml` baut **auf Zuruf** (`gh workflow run staging.yml --ref <zweig>`, seit 23.10.2026; vorher bei jedem Push, #386) ein `:staging`-Image
  (amd64) nach GHCR; `release.yml` baut bei Tag `vX.Y.Z` Multi-Arch mit den Tags `vX.Y.Z`, `X.Y`,
  \*\*`X` (Major, z. B. `2`)\*\* und `latest`.
- **Test-Instanz (Auto-Deploy):** `deploy/docker-compose.staging.yml` (Container `musik-app-test`, Port
  3002, `:staging`, Scope `musik-app-test`, 60 s) zieht automatisch – über den **gepflegten
  Watchtower-Fork `nickfedor/watchtower`** (Original `containrrr` ist unmaintained / Docker-29-inkompatibel).
- **Prod-Instanz (bewusstes Update, seit v2.2.0):** `deploy/docker-compose.prod.yml` (Container `worship-charts` – wie das Projekt, #385;
  Port 3001) ist auf **`:2` gepinnt** und hat **keinen Auto-Pull**. Aktualisiert wird bewusst per
  `docker compose pull && up -d` (SSH) bzw. im Container Manager (Volume `worship-data` behalten).
- **Repo-Vorlagen (seit #35):** generische Container-Namen (`musik-app`/`-test`) für andere Gemeinden;
  **Volume-Keys (`worship-data`/`worship-data-test`) bleiben bewusst** → kein Datenverlust.
- **Stand ECG-Prod (seit v2.10.0-Deploy 13.07.2026):** Läuft als Container-Manager-Projekt
  **`worship-charts`** (Container `worship-charts`, Volume `worship-charts_worship-data`), Compose mit
  fixem **`name: worship-charts`** + **`COOKIE_SECURE: true`** (real erst am **2026-07-13** auf
  Prod aktiviert + verifiziert – zuvor lief der Container trotz gegenteiliger Doku ohne die Variable,
  also mit Default `false`; Container-Env `docker inspect … | grep cookie` = `COOKIE_SECURE=true`,
  Login live gegengeprüft: `/api/auth/login`+Folge-Calls alle `200`) + **Port nur lokal gebunden**
  (`127.0.0.1:3001:3001`, seit v2.10.0-Deploy: kein direkter LAN-Zugriff mehr, nur via Reverse
  Proxy/HTTPS; der Synology-RP erreicht `localhost` – verifiziert);
  NAS-Compose unter `/volume1/docker/churchtools-musik-app/docker-compose.yml`. Der `name:`-Eintrag
  fixiert den Volume-Präfix unabhängig vom CM-Projektnamen (Lehre aus dem Volume-Vorfall, s. u.).
- **Frontend-Update auf den Geräten (Service Worker, seit v2.5.0):** Nach dem Server-Update holt sich
  jedes Gerät den neuen Frontend-Build selbst – zuverlässig beim **Kaltstart/kompletten Neu-Öffnen**
  (bzw. Neuladen) und auf Knopfdruck über **„Nach Updates suchen“** auf der ersten Seite der „Einstellungen“ (nur eigene App; eine
  gefundene Version bietet der Balken zum Laden an). Wegen `skipWaiting` + `clientsClaim` hat die neue Version dann meist
  schon übernommen; auch das erkennen Balken und Suche (`useSwUpdate`, behoben am 30.12.2026, noch nicht
  veröffentlicht). Der schwebende **„Neue Version verfügbar"-Balken** ist der passive Bonus-Weg (auf
  iOS unzuverlässig). Davon getrennt: der ältere Hinweis **„Neue Version X verfügbar – Was ist neu"**
  (`useUpdateCheck`) verlinkt nur die GitHub-Release-Notes. `registerType: 'prompt'` lädt nie
  ungefragt mitten in der Nutzung neu.
- **Gemeinden:** `deploy/docker-compose.yml` ist auf `:2` gepinnt; Update per `update.command`/`update.bat`.
- **Env (Volume `/app/data`, alle im Dockerfile gesetzt):** `SITE_CONFIG_PATH=/app/data/site.json`,
  `ANNOTATIONS_PATH=/app/data/annotations` (bis zum Umzug nach ChurchTools der Altbestand je Konto;
  dauerhaft `sharing.json` – Verzeichnis der Team-Notizen –, `abmeldungen.json` – beendete Anmeldungen,
  #460 – und `ablage-umzug.json` – Umzugsstand je Konto),
  `CAPABILITIES_CACHE_PATH=/app/data/capabilities-cache.json` (Rechte-Cache, überbrückt CT-Aussetzer),
  `SEEN_SETLISTS_PATH=/app/data/seen-setlists.json` (nur noch Altbestand für den Umzug – „gesehen" liegt
  seit v2.33.0 in ChurchTools)
  – beim Re-Deploy **Volume behalten**.

## Release-Routine (JEDES Mal vor einem Tag durchgehen)

Diese Checkliste wird **bei jedem Release** abgearbeitet – nichts überspringen. Am bequemsten über
den Skill `/festhalten`, der genau das automatisiert.

1. **Code grün:** Die GitHub-CI auf dem Release-Stand von `main` ist grün (`lint`, `build`, `test`, `e2e`) –
   lokal wird dafür nicht noch einmal alles gefahren (siehe „Wer prüft was").
2. **Einführung geprüft:** Bringt das Release ein neues/geändertes Bedienelement? Dann die geführte
   Einführung angepasst (Schritt + `data-tour`) UND die betroffene Tour-Version erhöht, damit sie
   beim ersten Öffnen erscheint (siehe „Onboarding / Geführte Einführung"). Wenn nein: bewusst nichts.
3. **Doku & Struktur aktuell:** Root enthält nur das Nötigste (`README.md`, `INSTALL.md`,
   `UPDATE.md`, `CHANGELOG.md`, `LICENSE`, `CLAUDE.md`); alles andere liegt geordnet in
   `docs/{betrieb,entwicklung,archiv}/`. Keine veralteten Aussagen, keine toten Verweise
   (z. B. auf gelöschte Dateien), keine Doppelungen (Changelog/API nur an einer Stelle).
   **README-Bilder (bei JEDEM Release, Alwin 16.11.2026):** `npm run readme-bilder -- --offen` zeigt die seit dem
   letzten Bilder-Stand gemergten PRs mit dem Label „README-Bilder“ – das setzt die CI (`readme-bilder.yml`), wenn ein
   PR eine Demo-Ansicht einer veröffentlichten App sichtbar ändert. Steht dort etwas: `npm run readme-bilder` (braucht
   `ffmpeg`, startet und beendet die Dev-Server selbst), Videos ansehen, mit dem Release committen. Steht dort nichts:
   nicht neu erzeugen – jede GIF ist danach ein anderes Binärfile im Verlauf. **Erstes Release einer neuen App:** in
   `scripts/readme-bilder.mjs` Server (`SERVER`), Ablauf (`aufnehmen`), GIF (`gifsBauen`) und Standbilder
   (`STANDBILDER`) ergänzen, ihren Ordner in `readme-bilder.yml` unter `paths` eintragen, im README einen
   Download-Knopf im Kopf (Badge mit `filter=<Release-Name>*`), eine Zeile in „Die Apps“ und einen eigenen Abschnitt
   anlegen – alle sieben Stellen, sonst fehlt sie im README oder in der Erinnerung. (Den Rundgang aller Apps als GIF
   ganz oben gibt es seit 18.11.2026 nicht mehr – Alwin: jede App stellt sich in ihrem Abschnitt vor.)
4. **Installations-Anleitung gegen die Realität prüfen:** `INSTALL.md` + `UPDATE.md` +
   die Setup-/Update-Skripte in `deploy/` müssen zum tatsächlichen Vorgehen passen.
5. **CHANGELOG pflegen:** Die Einträge liegen seit 22.10.2026 als Dateien in `changelog.d/` (eine je PR,
   siehe `changelog.d/README.md`). `npm run changelog -- --version X.Y.Z` setzt sie unter `## [X.Y.Z] – Datum`
   in `CHANGELOG.md` (neueste zuerst, dazu was noch direkt unter `[Unreleased]` stand) und löscht die Dateien;
   danach lesen und gegen den Code prüfen. Versionierung nach SemVer.
   **Die Release-Beschreibung auf GitHub baut `scripts/release-notizen.mjs` je App** (seit 30.10.2026, Alwin: nur
   die Features dieser App, nicht alle): was seit dem vorigen Tag derselben App in `CHANGELOG.md` + `changelog.d/`
   dazukam und in der Klammer der Überschrift die App oder „alle Apps“ nennt; „Intern“ nie. Alle drei
   Release-Workflows rufen es auf (`release.yml`, `erweiterung-release.yml`, `anmeldungen-release.yml`) –
   `generate_release_notes` (jeder PR aller Apps) ist aus. Vorschau:
   `node scripts/release-notizen.mjs --app musik-app --tag vX.Y.Z` (Tag muss lokal existieren).
6. **Taggen:** `git tag vX.Y.Z && git push origin vX.Y.Z` → CI baut `:latest` + `:X.Y` + `:X`
   (Major-Tag, damit Gemeinden sicher auf `:2` bleiben können). Prod-Deploy bewusst, nicht nebenbei.
   **Die Anmeldungen haben einen eigenen Weg:** Tag `anmeldung-vX.Y.Z` (erste Version v1.0.0) →
   `anmeldungen-release.yml` → Release mit `anmeldungen-vX.Y.Z.zip`, **immer `make_latest: false`**
   (sonst zeigt `/releases/latest` den Musik-Apps ein Anmelde-Release als Update). Anleitung:
   `docs/betrieb/ANMELDUNGEN.md`.
   **Der Dienstplaner ebenso:** Tag `dienstplan-vX.Y.Z` → `dienstplaner-release.yml` → gemeinsame Vorlage
   `erweiterung-release.yml` (dort steht `make_latest: false` fest) → `dienstplaner-vX.Y.Z.zip`. Anleitung:
   `docs/betrieb/DIENSTPLANER.md`. Seine Zweige heißen `feat/dienstplaner-…` – die baut Staging nicht.
7. **Memory aktualisieren:** Projekt-Memory + `MEMORY.md`-Index auf den neuen Stand bringen.

**⚠️ Prod-Deploy & Daten-Volume (Lehre aus dem Vorfall 2026-07-08):** Beim Aktualisieren im
Container Manager IMMER das **bestehende** Projekt neu aufbauen – **nie ein neues Projekt anlegen**.
Konkreter Ablauf im Synology Container Manager (es gibt KEINEN Knopf „Zurücksetzen"): **Schritt 0 –
Trockenlauf per SSH: `sudo docker pull ghcr.io/falwin/churchtools-musik-app:2`** und erst weitermachen,
wenn er durch ist (`denied: denied` = totes gespeichertes GHCR-Login → `sudo docker logout ghcr.io`;
Details unter „Deployment-Stand", #387). Dann das Projekt
öffnen → **Stopp** → **Aktion › Löschen** (dabei **KEINE** Volumes/Daten mitlöschen anhaken) →
**Projekt › Erstellen**. Nur so wird eine geänderte Compose (z. B. neue Env wie `COOKIE_SECURE`)
wirklich übernommen; ein reiner **Neustart** übernimmt Env-Änderungen NICHT. Das benannte Volume
überlebt das Löschen und wird beim Erstellen dank fixem `name:` wieder eingehängt. Der interne Volume-Name ist `<projektname>_<volume-key>`; ein abweichender
Projektname hängt den Container an ein **neues, leeres** Volume (Gemeindename/Links und der noch
nicht umgezogene Anmerkungs-Altbestand wirken „weg", liegen aber unversehrt im alten Volume). Absicherung: Die Compose-Dateien setzen
`name:` fest (Prod `worship-charts`, Test `worship-charts-test`) → der Volume-Präfix ist damit
unabhängig vom Container Manager fixiert (`name` **nie** ändern). Vor größeren Eingriffen ein
Volume-Backup ziehen: `sudo tar czf ~/backup.tar.gz -C /volume1/@docker/volumes/<vol>/_data .`.
Recovery bei falsch eingehängtem Volume: Daten per `cp -a` ins aktuell gemountete Volume kopieren
(altes Volume nie löschen). Docker löscht benannte Volumes nie von selbst → Daten sind wiederherstellbar.

## Changelog

Release-Notes & Versionshistorie: siehe `CHANGELOG.md` (Single Source – hier nicht doppelt pflegen).

## So startest du die App lokal

```
cd ~/ecg-donrath/gemeinde-apps/code
npm install        # einmalig
npm run dev:client # Frontend -> http://localhost:5173 (braucht das laufende Backend + echten
                   # ChurchTools-Login; es gibt KEINE Mock-Daten. Für UI-Prüfungen ohne Login:
                   # ?demo=chart / ?demo=pdf / ?demo=editor, siehe client/src/dev/)
npm run dev:server # Backend (Health-Endpoint) -> http://localhost:3001
```

## Stand & nächster Schritt

- **v2.48.0 (24.12.2026) = Klick-Fenster, eigene Einträge im Ablauf.** Klick-Fenster nach
  Entwurf 4 (#1458, #1461, #1463): Einzählen mit Länge und „Nach dem Einzählen“, Signale Ton/Puls/Rand/Zahl, „Beim
  Weiterblättern starten“, „Nur für dieses Lied“ (je Gerät, `klickLauf.ts` + `devicePrefs`), Betonung und Unterteilung je
  Lied-Version (Konto); eigene Einträge wie „Zwischenspiel“ (#1462); Anmerkungen blinken nicht mehr, „Rückgängig“ nach dem
  Radieren leert die Seite nicht mehr (#1460); Arrangement-Links gelesen, ohne Oberfläche (#1459). In der Test-Instanz
  abgenommen (ZIP `test-24.12f`, dort noch Kürzel „It“ statt „Zw“). Tour `chart-v10` nicht erhöht (Alwin, 24.12.), Text
  nachgezogen; README: zwei Standbilder (Zahl am Tempo-Knopf) und das Video neu (#1465). **Ausliefern: erst das NAS, dann die Erweiterungs-ZIP** (übliche Reihenfolge; die
  Erweiterung speichert direkt in ChurchTools). Falle beim Zurück auf v2.47.0 mit noch offener neuer App: Der
  Server v2.47.0 kennt die Einstellungen `unter`, `beton` und `eigenimblatt` nicht. Er lässt sie still weg und meldet trotzdem Erfolg (`SETTINGS_BASES`). Schon gespeicherte Werte bleiben in
  ChurchTools liegen und gelten mit v2.48.0 wieder; was eine noch offene v2.48.0-App in der Zwischenzeit umstellt, geht
  verloren (der Abgleich nimmt es auch vom Gerät). Eigene Einträge zeigt v2.47.0 rot als „fehlt im Text“, das Blatt
  lässt sie weg. Bekannt: Im Querformat mit zwei Seiten zählt das letzte Lied beim Weiterblättern nicht ein
  (TF-CHART-34; danach behoben: ein weiteres „Weiter“ wählt das rechte Lied; mit „Live“ an,
  wenn dort nichts zu schalten ist, behoben am 30.12.2026, noch nicht veröffentlicht); bei ausgeblendeten Leisten ist der Puls nicht zu sehen (danach behoben, `PulsAmRand`); „Auf meinem Blatt“ und „Akkord ohne Kapo“ machen
  Anmerkungen vor dem Umschalten nicht fest; „Eigene Einträge auch im Blatt“ gilt für alle Lieder, festgemacht wird aber nur
  das offene Lied und nur aus dem Lied-Menü, aus den Einstellungen (`Settings.tsx`) nichts (am offenen Blatt danach behoben, Zweig
  `fix/notizen-festmachen`; `Settings.tsx` weiterhin nicht). **Auf dem NAS
  seit 24.12.2026** (Bundle `v2.48.0`).
- **v2.47.0 (23.12.2026) = Anmerkungen am Liedteil, Größen und Farben.** OSN: Text-Notizen
  und Striche hängen an Teil, Zeile und Wort – Blättern, Scrollen, Teilen-PDF, Übernehmen, Team-Notizen im eigenen Layout
  (#1430, #1431, #1433, #1435, #1437–#1439, N7 #1443–#1448); „Bei jedem Chorus zeigen“; Größen und Farben je Textart (OS4,
  #1440); Lasso „⋯“ Duplizieren/Löschen (#1452); dunkles Blatt mit Rand (#1449); lange Titel (#1428), Transponieren mit E#/B#
  (#1441). Tour `chart-v10` nicht erhöht – die zwei neuen Bedienelemente erklären sich über einmalige Hinweise; README-Bilder
  unverändert gültig. **Ausliefern: erst das NAS, dann die Erweiterungs-ZIP** – der Server v2.46.0 kennt `anker`
  nicht: Text-Notizen, die über ihn gespeichert werden, verlieren Teil und Kettenglied (auch bei einem Zurück auf v2.46.0). Bekannt: Striche in der Luft
  zwischen zwei Teilen der Rolle gehen weiter verloren (TF-CHART-25; behoben nach v2.48.0, `ui/lied/strichLuft.ts`); festgemacht werden ältere
  Anmerkungen nur in der gezeigten Darstellung des offenen Lieds, nicht in der anderen und nicht in anderen Liedern
  (andere Lieder: bei Werten für alle im offenen Ablauf behoben nach v2.48.0, noch nicht veröffentlicht). **Auf dem NAS seit
  23.12.2026** (Bundle `v2.47.0`).
- **v2.46.0 (21.12.2026) = Bühne/OnSong OS1–OS3 + OS5 und Anmerkungen.** Pedal rechnet vom Ziel der laufenden Bewegung,
  OnSong-`Flow:` (#1401); „Scrollen“ Teil für Teil mit Trennbalken, Markierung und Sprungleiste (#1403, #1424); dunkles
  Liedblatt (#1404); Lied-Menü B3 mit Kacheln, Kapo-Seite und eigenen Farben (#1408, #1409); eigener Ablauf je Lied
  (#1406, #1412); Tonart wählen statt eintippen (#1407); Anmerkungen aus anderer Version/Datei übernehmen (#1414),
  Text-Anmerkungen mit der Maus (#1421); Versionen in der Liste umbenennen/löschen (#1422); Doppeltipp schließt das
  Blatt (#1419); Zuständige im Vollbild (#1415). Touren `chart-v10` und neu `teil-fuer-teil-v1` (nur wer scrollt). Im
  Changelog nur Musik-/alle-Apps-Einträge (Alwin, 21.12.), die übrigen bleiben in `changelog.d/`. iPad-Abnahme OS1–OS5
  mit ZIP `test-21.12`. README-Video neu (Skript kennt das Lied-Menü B3). Bekannt: Striche in der Luft zwischen zwei
  Teilen der Rolle gehen verloren (TF-CHART-25) – behoben erst nach v2.48.0. **Auf dem NAS seit 22.12.2026** (Bundle `v2.46.0`,
  `doppeltipp-schliesst` im `index`-Chunk).
- **`anmeldung-v1.1.0` (27.12.2026) = geführt einrichten (ER-6a, #1472).** Assistent mit Vorschau und Prüfliste, kein
  stilles Setzen mehr für Einstellungen, Vorlagen und Ansichten. „Anmelden“ nur mit genauerer Meldung bei fehlendem Recht,
  Formular unverändert im Verhalten (kein neuer Upload). In der Test-Instanz abgenommen (TF-ANM-16/23). Nicht geprüft:
  Gruppentyp anlegen mit nur den zwei Rechten. Nachweise richten sich beim Öffnen weiter still ein (spätere Scheibe). Keine
  Tour, README-Video neu.
- **`anmeldung-v1.0.0` (21.12.2026) = erste veröffentlichte Version der Anmeldungen.** Drei ZIPs an einem Release:
  Erweiterung `anmeldungen`, Seite `anmelden` (Paket L) und das öffentliche Formular für den eigenen Webspace. Vorher in
  der Test-Instanz abgenommen: Nutzertest in zwei Runden, Sicherheitsprüfung mit vier Funden (#1379 fremde Gruppe und
  Logo-Adresse, #1380 nur der Schlüssel in der Mail, #1381 Ansichten nicht öffentlich). README mit eigenem Abschnitt;
  keine Einführung (die Erweiterungen haben keine Tour). Pilot: Bibel Action Tag 2027 und Mittagessen Eislaufen.
- **v2.45.1 · `protokolle-v1.12.1` (14.12.2026) = zwei kleine Fix-Releases.** Musik-App: „Akkordblatt (PDF) aus SongSelect
  holen …“ nur, wenn SongSelect eines hat (#1286); Anmerken-Leiste am Handy quer mehrspaltig (#633, PR #1347,
  `client/src/utils/leistenSpalten.ts` – Spalten aus der gemessenen Höhe der Malfläche). Protokolle: „⋯“-Menü im Reiter
  „Termine“ nicht mehr abgeschnitten (#1283), Meldung „nicht übernommen“ statt „antwortet nicht“ und Schreibsperre bei
  `pagehide` frei (#1320/#1324). Keine Einführung geändert, README-Bilder aktuell (Stand 07.12.).
- **`gebetsabend-v1.0.0` (23.12.2026) = Gemeinde-Stream: neuer Name, geführt einrichten (ER-2, #1451), Datenschutz (#1352, #1357).**
  Erster Einrichtungsassistent aller Erweiterungen (`shared/ct/einrichtung.ts`, `ui/einrichtung/`; Rechte nur nach Vorschau, nie
  entziehen, „nicht prüfbar“ ≠ „fehlt“), Prüfliste unter Einstellungen → Einrichtung. Passwort und Zuhörername hinter dem `#`,
  keine Herkunft an VDO.Ninja. In der Test-Instanz abgenommen (Einrichtung ZIP `test-23.12er2d`, echte Übertragung mit „Wer hört
  zu?“ am 14.12. mit `test-14.12`, seitdem nicht erneut). Erster Release unter dem Titel „Gemeinde-Stream“ (README-Filter). Pilot
  mit einem echten Abend (G6) steht noch aus; v1.0.0 auf Alwins Wunsch. Keine Tour.
- **`organigramm-v1.1.0` (29.12.2026) = geführt einrichten (ER-5b, #1492).** Assistent mit Vorschau und Prüfliste (Einstellungen →
  Einrichtung, dafür genügt „Berechtigungen verwalten“); entzieht nie ein Recht, die Auswahl wird aus ChurchTools abgelesen, nicht
  gespeichert. In der Test-Instanz abgenommen (TF-ORG-29, auch mit genau den zwei Rechten samt Gruppentyp-Rolle). Die Anleitung
  zu v1.0.0 nannte für „Was das Organigramm zeigt“ nur „Daten sehen“ – ohne „Kategorien sehen“ wirkt das Ausblenden nicht, daher der
  Update-Hinweis. Nicht geprüft: echte Bremse von ChurchTools, Zugang allein über die Gruppentyp-Rolle. Keine Tour (das Organigramm
  hat keine), README unverändert.
- **`organigramm-v1.0.0` (07.12.2026) = Suchen und Finden (O10-1 bis O10-4, #1245/#1251/#1256/#1266).** Lupe für Gruppen
  und Personen in allen Ansichten; „2×“ und „Auch unter“ mit „Dorthin“/„zurück“; Hinweis „Gruppen unter mehreren
  Obergruppen“ mit Haken „gewollt“ (Kategorie `gewollt` „Geprüfte Hinweise“: Kategorien sehen + Daten sehen für alle mit
  Hinweisen, Daten bearbeiten für Leitungen – der erste Admin-Haken legt sie an); unsichtbare Obergruppen als grauer Kasten
  mit Schloss (`/groups/hierarchies` ist rechteunabhängig, `/groups/{id}/parents` verschweigt sie). In der Test-Instanz
  abgenommen (TF-ORG-25–28, ZIP `test-07.12`, Spike simuliert). Organigramm hat keine Einführung.
- **`protokolle-v1.12.0` (07.12.2026) = Punkt vorschlagen von überall (W17, #1279) + „Neu ⌄“ auf der Startseite (W18, #1281).**
  W17: „Punkt vorschlagen“ auch in „Alle Gruppen“, in einer geöffneten kommenden Sitzung und aus einem To-Do; Vorschlag ohne
  Sitzung „vormerken“. W18: ein grünes „Neu ⌄“ im Kopf von „Nächste Sitzungen“ mit allem, was man darf – je unter dem Reiter als
  Überschrift (`Option.ueberschrift` in `ui/bedienung/OptionWaehlen`), Feld „Gruppe“ im Fenster (`GruppeFeld`), Rechte aus
  `shared/protokolle/zugang.ts`. In der Test-Instanz abgenommen (ZIPs 07.12, 07.12b–d).
- **`dienstplan-v2.13.0` (31.12.2026) = „Wer darf noch mehr?“ (ER-4a Teil 1, #1534).** Freiwillige Zusatzrechte für planende Rollen (332, 333, 303, 307/10321)
  im eigenen Kasten unter der Prüfliste; Regeln `shared/dienstplan/einrichtungMehr.ts`. **Abwählen entzieht nichts** – schon vergebene Rechte bleiben in
  ChurchTools, der Kasten sagt es. Dazu #1560 (Fenster bleibt beim Markieren offen, alle Apps). In der Test-Instanz (ZIP `test-30.12v213`) mit Admin (TF-ABLAUF-90) und mit einem
  Konto ohne Admin-Rechte geprüft: Ablauf, Infos und Vorlagen wirken nur im gewählten Kalender, sonst lehnt ChurchTools ab. Nicht geprüft: Abläufe
  schreiben ohne „Ablauf sehen“, mehrere Dienstgruppen auf einmal. Keine Tour.
- **`dienstplan-v2.12.0` (30.12.2026) = Antworten aus und nach Excel (Z3–Z5: #1501, #1508, #1519, #1511, #1558).** CSV-Export und -Import in „Planen“ → ⋯,
  Abfrage als Gruppenbeitrag (Haken beim Start). **Der Import schreibt einen „Nachtrag“** (`shared/dienstplan/nachtrag.ts`): eigener Wert je Person neben
  ihren Antworten, die fasst er nie an. Was gilt, sagt nur `geltenderStand` (`verfuegbarkeit.ts`) – nie Rohwerte lesen. „Alles zurückgezogen“ ist
  seitdem ein leerer Wert, kein gelöschter; ist eine Ablage vorübergehend nicht lesbar, wird nichts gespeichert. **Zurück auf v2.11.0:** Nachträge
  zeigt sie nicht, sie bleiben aber liegen. **Leere Felder löschen nie**, die Prüfseite sagt es (#1558, Alwins Fund). Dazu #1520, #1523
  und B-Tonarten in der Editor-Vorschau (#1554). In der Test-Instanz abgenommen (ZIPs `test-30.12nacht` und `test-30.12leer`; TF-ABLAUF-89,
  TF-VERF-29; Export → Numbers → Import von Alwin). Nicht geprüft: Excel selbst, die Fälle mit einem zweiten Konto. Keine Tour.
- **`dienstplan-v2.11.0` (28.12.2026) = Einrichtung einfacher (#1485/#1486/#1487).** Alwins Funde aus dem ersten echten Lauf (154 Punkte, mittendrin
  angehalten). **Warten:** `shared/ct/lauf.ts` – wiederholt wird immer ein ganzer Schritt, der zuerst nachliest, nie blind ein Schreibaufruf; gilt für
  alle Apps mit Einrichtung. Mehrere Ablagen in einem Aufruf nur bei Status und Gruppenrolle (nur dort gemessen). **„Live-Verlauf“** gehört zum Soll
  „Mitmachen“. **Kacheln je Dienstgruppe** (Alwins Wahl B): Regeln `shared/ct/einrichtungKacheln.ts`, freiwillige Angabe `kacheln`; gewählt, gezählt und
  geschrieben wird weiter der einzelne Punkt. In der Test-Instanz abgenommen (ZIP `test-28.12kacheln`). Nicht geprüft: eine echte Bremse von
  ChurchTools. Keine Tour (der Dienstplaner hat keine).
- **`dienstplan-v2.10.0` (28.12.2026) = geführt einrichten (ER-3, #1474/#1476).** Assistent mit Vorschau und Prüfliste, Rechte an den
  **Rollen je Gruppe** (Soll `shared/dienstplan/einrichtungSoll.ts`, Leitungen planen ohne neues Recht, „Planungsrecht“ nur für eigens gewählte
  Rollen), klare Sätze statt leerem „Planen“. Rechte am Gruppentyp zählen mit; `+see group` gehört dazu, sonst nennt ChurchTools die eigene Gruppe
  nicht. In der Test-Instanz durchgespielt (TF-ABLAUF-84) und von Alwin getestet. Nicht geprüft: mehrere neue Dienstgruppen auf einmal in
  ChurchTools, Konto mit nur einem der zwei Einrichtungs-Rechte. Schritte 7–9 folgen mit ER-4. Keine Tour (der Dienstplaner hat keine).
- **`dienstplan-v2.9.1` (28.12.2026) = richtiger Beginn nach „Zurück“ (#1477).** Fund aus dem Gottesdienst am 27.12.: „Abschluss“ stand
  40 s zu früh offen, gezeigt wurde dieser Klick. Welcher Lauf der Beginn war, sagt NUR `beginnLauf` (`shared/ct/liveVerlauf.ts`), für
  Live-Ansicht und Rückblick. Dazu #1473 (Tonart in der Editor-Vorschau) und der Fehlertext der Brücke (#1471). Geprüft mit Tests und den
  nachgestellten Klickzeiten, nicht eigens in der Test-Instanz. ER-3 (geführte Einrichtung) ist noch nicht dabei.
- **`dienstplan-v2.9.0` (26.12.2026) = echte Beginnzeiten in der Live-Ansicht (#1467).** Unter der geplanten Uhrzeit der
  tatsächliche bzw. voraussichtliche Beginn, ab einer Minute Abweichung (rot später, grün früher). Eine Rechnung für Live-Ansicht
  und Bühne: `beginnJePunkt`/`voraussichtKonto` in `shared/ct/liveVerlauf.ts`; ein Vorsprung aus dem Vorlauf zieht das Ende nicht
  mehr vor. Über den gemeinsamen Lied-Editor kommt „Eigener Eintrag …“ (#1462) mit. In der Test-Instanz abgenommen (ZIP `test-25.12zeiten`, TF-ABLAUF-81). Keine Tour (der Dienstplaner hat keine).
- **`dienstplan-v2.8.0` (24.12.2026) = Dauer der Ablaufpunkte, PDF „Personen“, Einstellungen kompakt (#1417, #1418, #1413, E8-5
  #1450, #1432, EO-2/EO-3 #1402/#1405, #1407).** Auswertung der Dauer und „Dauer nachtragen“; PDF „Personen“ wie am Bildschirm
  (Regeln `shared/dienstplan/planPersonen.ts`, Satz `ui/teilen/planPersonenPdf.ts`); Personen-Ansicht mit dem Terminkopf der Matrix.
  **Brücken-Einrichtung (A17-6d) nur in der Test-Instanz** (#1455): `ERLAUBTE_INSTANZ` in `shared/propresenter/einrichten.ts` gilt
  für Brücke UND Dienstplaner – seit Paket 6f heißt die Regel `instanzAus` und nimmt jede `….church.tools`-Adresse. In der Test-Instanz abgenommen (ZIP `23.12pdf`).
  Keine Tour (der Dienstplaner hat keine).
- **`dienstplan-v2.7.0` (18.12.2026) = Zauberstab-Regeln, Plätze sperren, Auswertung (Z1-1 bis Z1-3 #1382/#1384/#1387, Z2
  #1392/#1394, Z6 #1389/#1390/#1393/#1396/#1397/#1398, EO-1 #1395, #1391, #1366).** Zauberstab-Regeln je Dienstgruppe
  (`shared/dienstplan/zauberstab.ts`), Sperren (der Zauberstab lässt gesperrte Plätze frei), „Auswertung“ statt „Wer wie oft?“ mit
  Statistik (`shared/dienstplan/statistik.ts`, `statistikTermine.ts`), Einstellungen als Übersicht mit Unterseiten, Filter „Alle |
  Keine“, Kategorienamen „Dienstplaner: …“. Die ProPresenter-Brücke (A17-5) läuft weiter nur gegen die Test-Instanz. In der
  Test-Instanz abgenommen (ZIPs bis `16.12z9`, dann `17.12b` und `17.12c`). Keine Tour (der Dienstplaner hat keine), Hilfetexte nachgezogen.
- **`dienstplan-v2.6.0` (14.12.2026) = ProPresenter und Bühne (A17-3, #1355 A17-4, #1362 A17-4b).** Abschnitt „ProPresenter“
  in den Einstellungen (Stand der Brücke, Schalter „schaltet die Live-Ansicht mit“, Band „In ProPresenter aktualisieren“);
  Bühne `…/#/buehne` (Titel, Restzeit, Zeitkonto; Schrift nach der Form) und Ansicht „Ablauf“ als Papierrolle (`ui/buehne/rolle.ts`,
  Entwurf C „Lesefenster“); Abschnitt „Bildschirme“ mit „Adresse zusammenstellen …“ (Login-Token des Kontos „Bühne“ nur in der
  kopierten Adresse, nie gespeichert; `hintergrund=schwarz` für Browser-Bildschirme). Die Brücke selbst läuft vorerst nur gegen die
  Test-Instanz. Von Alwin am 14.12.2026 freigegeben (ZIP `dienstplaner-test-14.12lesefenster`).
- **`dienstplan-v2.5.0` (07.12.2026) = Live-Ansicht kompakt am Handy, Tabelle am iPad, Dauer je Punkt (#1278).** Am Handy
  scrollt alles zusammen, eine feste Zeile (Titel, Restzeit, Zeitkonto) erscheint, sobald die Überschrift unter „Jetzt“ aus dem
  Bild ist; am iPad eine Tabelle mit je Dienstgruppe einer Info-Spalte (quer Kreis daneben, hochkant darüber). Dauer je Punkt aus
  `dauerJePunkt` (`shared/ct/liveVerlauf.ts`), der laufende ohne ±. In der Test-Instanz abgenommen (ZIP 07.12c, Termin 397).
- **v2.45.0 · `dienstplan-v2.4.0` (07.12.2026) = Ablauf abschließen/öffnen ohne „Bearbeiten“ (#1273) + Live-Ansicht:
  Grund unter dem Zeitkonto bei Start vor dem Termintag (#1274), lange Zahl im Ring kleiner (#1275).** Gemeinsamer Baustein
  `ui/ablauf/useAblaufAbschluss.tsx` (⋯ „Ablauf abschließen …“ mit Rückfrage, „Öffnen“ ohne Rückfrage), geschrieben nur über
  `ablaufAbschliessen` (`shared/ct/schreibKern.ts`); Ring-Schrift nach `ringLaenge()` (`shared/ct/liveAgenda.ts`). Musik-App
  bringt dazu #1260 (Lied-Leiste), #1262 (Notenblatt aus Liedtext), #1267 (CCLI-Lizenzhinweis), #1270 (kompaktes Blatt).
  Tour `setlist-v3` bewusst nicht erhöht (Alwin, 07.12.: nur Text ergänzt). In der Test-Instanz abgenommen (ZIPs 04.12a,
  07.12/07.12b; #1260/#1267 am 07.12. lesend nachgeprüft, #1262 nur per Tests – SongSelect-Kontingent).
- **`dienstplan-v2.3.0` (03.12.2026) = Termin bearbeiten wie in ChurchTools (T3, #1257/#1258/#1265) + Live-Start nur am
  Termintag (#1259).** Stift „Termin bearbeiten“: Titel/Zeit/Kalender über den Kalendereintrag (Teilen wie Protokolle K2b-2,
  gemeinsamer Baustein `shared/ct/terminSerie.ts`), Rückfrage bei Serien; „Absagen …“ per `POST /events/{id}/cancel`
  (+ optional `DELETE`); „Verantwortlich“ per `PATCH adminIds` (nur mit `edit masterdata`, 401 dort ≠ Abmeldung). Messung
  `dienstplaner-planung/docs/messung-t3.md`. In der Test-Instanz abgenommen (ZIPs 03.12b–d).
- **v2.44.0 · `dienstplan-v2.2.0` · `protokolle-v1.11.1` (03.12.2026) = veraltete ChurchTools-APIs umgestellt (#1239).**
  `candidates` statt `possiblepersons`, Termin-Infos und Ablaufpunkt (Termin + Vorlage) per `PATCH` mit nur den geänderten
  Feldern, SongSelect-Suche/-Angaben über `/api/ccli/songs` (bis 300 Treffer, „gemeinfrei“ weg, 401 ohne „use ccli“ ≠
  Abmeldung), Notenblatt über `files/ccli`, neu **Akkordblatt (PDF) aus SongSelect** (#1223). Liedtext-Vorschau bleibt
  bewusst auf `getCCLILyrics` (CT-Support um Lese-Weg gebeten). In der Test-Instanz abgenommen (ZIPs 03.12 / 03.12b).
- **v2.43.0 (02.12.2026) = Weg zum Notenblatt, Tonart sofort richtig.** Lied-Menü › Bearbeiten mit „Notenblatt
  bearbeiten“ (Original, Baustein `OriginalNotenblatt`), „Eigene Version anlegen“ und „Lied und Arrangements …“ (#1231,
  Entwurf A). Der Editor liegt nie mehr unter einem `Sheet` (Stammdaten #1232, „Neues Lied“ #1234). Nach jeder Lied-,
  Arrangement- oder Notenblatt-Änderung lädt `nachAenderung` auch die Abläufe neu; Tonart in der Liedinfo umstellen
  fragt „Akkorde transponieren?“ (#1235); das Blatt zeichnet bei jeder Änderung seines Inhalts neu (`blattSignatur`,
  vorher nur Textlängen, #1240). Liedleiste auf einer Grundlinie. In der Test-Instanz von Alwin abgenommen (ZIP 02.12e).
  Im Changelog nur die Musik-Einträge; Protokolle, Anmeldungen und Dienstplaner bleiben in `changelog.d/`.
- **`protokolle-v1.11.0` (30.11.2026):** Gruppen-Filter mit „Alle“ und „Keine“ in To-Dos und Sitzungen (#1224, gemeinsamer Baustein `gruppenAbschnitt` in `ui/bedienung/filterAbschnitt.ts`). In der Demo am PC und Handy geprüft.
- **`protokolle-v1.10.0` (30.11.2026) = Baustein „Reihe“.** S1–S4 (#1206, #1210, #1213, #1215) und die Funde aus dem Handtest (#1218: Vorbelegung Kalender/Vorlage, Hinweistext, „Reihe löschen“). Handtest in der Test-Instanz am 30.11. (`test-30.11`): Reihe anlegen, Events einzeln und gesammelt anlegen (Dienste aus der Vorlage, keine Mail), Übertragen (Infos, Ablauf aus Vorlage, Predigtserie – in ChurchTools nachgelesen), zweites Übertragen ohne Änderung, „schon da“ statt Doppel. Nicht von Hand: Konten ohne Rechte, Flugmodus, abgeschlossener Ablauf.
- **`protokolle-v1.9.0` (27.11.2026):** Reiter „Sitzungen“ startet mit „Alle Gruppen“ (#1192); im Fenster „In Kalender
  eintragen“ mehrere Ressourcen per Häkchen (`ui/bedienung/MehrfachWahl`, neuer Baustein) und „Status für alle“ (#1194);
  Auswahlfelder mit dem Mixin `auswahlpfeil` (in Protokolle global über `main.scss`), „Vorschlag“ neben Vorlauf/Nachlauf,
  Reiterlinie nicht mehr über dem Kasten „Aus …“ (#1193). „Alle Gruppen“ ohne eigene Abnahme veröffentlicht (Alwin).
- **`dienstplan-v2.1.0` (02.12.2026) = Predigtserie.** Serie über dem Ablauf, im Spaltenkopf von Planen, in „Ablauf zeigen“ und im
  Termin-PDF, setzbar im Bearbeiten (`serieSetzen`, nur `{ series }`, #1200); Schloss bei abgeschlossenem Ablauf; Zuständige bei
  Davor/Danach (auch Musik-App); Gesamtdauer im Ablauf (#1212); Erinnerungen je Dienstgruppe schaltbar, **Standard aus** (#1226);
  „Als Nächstes“ = eigener Termin, Termine ohne sichtbaren Platz fallen weg (#1196). Predigtserie in der Test-Instanz angesehen
  (`dienstplaner-test-28.11ps2`, Termin 240).
- **`dienstplan-v2.0.0` (27.11.2026) = Abfragen und Verfügbarkeit.** Die zurückgestellte Etappe „Abfragen“ (Frist, Stand, automatische Erinnerungen über die Hilfsgruppe + ChurchTools-Routine, „Einrichten …“) geht mit Entwurf V „Verfügbarkeit“ (V-1–V-6, Mailtext je Art, „Vertretung suchen“ bei „Nur abwesend“ #1183) zusammen raus – Alwin hat sie damit freigegeben, als Major wegen der stark geänderten Bedienung. Abnahme `dienstplaner-test-27.11v7` (Vertretung suchen als Anna, Technik auf „Nur abwesend“). Nicht am Gerät durchgespielt: eine laufende Abfrage mit „Fertig“ (verschickt echte Mails).
- **`protokolle-v1.8.2` (27.11.2026):** Kleinkram aus den Handtests (#1189): Tags-Zeile sagt „keine (weiteren) Termin-Tags“
  statt leer zu bleiben; Personensuche liefert `bild` (aus `imageUrl`) – „Im Auftrag von“ und Organigramm „Person aufnehmen“
  zeigen das Profilbild; „Nur verknüpfen“ mit gewähltem Bild sagt, dass es nicht hochgeladen wird.
- **v2.42.1 und `protokolle-v1.8.1` (27.11.2026) = leere Datumsfelder unter iOS.** Ein leeres Datumsfeld zeigt unter iOS
  nichts und fiel ohne greifende feste Höhe auf Rand und Polster zusammen (Liederheft Von/Bis wegen `flex: 1` in der
  Spalte, Dienstplaner Abfrage/Person ohne `height`). Fix im Baustein `datumsfeld`: `::-webkit-date-and-time-value
{ min-height: 1lh }` (#1182, Wächter `datumsfeld.test.ts`), im iPad-Simulator gemessen. Gab es schon vor v2.42.0.
  **Dienstplaner bewusst zurückgestellt** (Alwin): ein Release brächte die nicht abgenommene Etappe „Abfragen“ mit.
  `protokolle-v1.8.1` bringt dazu die Anwesenheit im Dunkeln mit: Kasten `--bg` statt `--surface3`, sonst hatten die
  Knöpfe „Anwesend/Abwesend“ dessen Farbe (#1186, gefunden bei TF-PROT-33 Schritt 10).
- **v2.42.0 (26.11.2026) = iPad-Kopf scharf, Ablaufpunkt als Seite, Infos in der Zelle.** Am iPad (installierte App,
  iPadOS 26) steht der Kopf ohne Reiter jetzt unter dem Unschärfe-Band – die iPad-Ausnahme für `--inhalt-pad-top` ist weg
  (#1174, Wächter in `reiterObenRand.test.ts`). Dazu seit v2.41.0: Ablaufpunkt öffnet überall eine Seite (`PunktSeite`),
  Infos der Dienstgruppen direkt in der Zelle bearbeiten (Tour `setlist-edit-v9`), Datumsfelder in Safari mittig. Auf
  Alwins Wunsch ohne eigene Abnahme in der Test-Instanz veröffentlicht. Dienstplaner, Protokolle, Website, Anmeldungen
  bleiben bei ihren eigenen Tags.
- **`protokolle-v1.8.0` (26.11.2026):** Termin-Fenster komplett wie der CT-Dialog „Termin erstellen“: **„Im Auftrag von“**
  (Vorschläge beim Tippen, `PersonenSuche` mit `beimTippen`, #1165/#1170) und **„Bild“** (Upload nach dem Anlegen über
  `appointment_image`, nachgelesen, #1170). Mail-Regel: Einlader = `imAuftrag ?? ich` (`mailsAnAndere`, gemessen 26.11.2026,
  #1167); Vorlagen-Events im CT-Format `events: [{eventTemplate: "0"}]` (#1167); Reiter „Termine“ zeigt in CT gelöschte Termine
  als gelöscht (nur 404, #1168).
- **`protokolle-v1.7.1` (25.11.2026):** Reiter „Termine“ (und Start, To-Dos, Suche) fragt jede Adresse nur einmal je Ladevorgang
  (`einmalLesen()` in `protokolle/src/lesen.ts` auf `merkeVersprechen`; live vorher 95 Abrufe, 52 doppelt, #1158).
- **`protokolle-v1.7.0` (25.11.2026):** W15 komplett – das Fenster „In Kalender eintragen“ hat jetzt alle Reiter des
  ChurchTools-Dialogs „Termin erstellen“: dazu **Events** (Zeile je Einzeltermin, `terminReihe.ts` rechnet die Reihe wie CT inkl.
  Überlauf beim 31./29.02., #1136), **Besprechungsanfragen** (nur Gruppenkalender, Mail-Schutz, `mailsAnAndere` als eine Regel, #1150)
  und **Anmeldung** (Anmeldegruppen, CT legt sie sofort an, #1152); am Handy Auswahl „Bereich“ statt Reiterleiste. Dazu W16-Folgen:
  Löschen vermerkt Termin-Stände als gelöscht (#1145), „Schreibt mit“ ohne Sicht ist nicht Leitung (#1146), entfernter
  Termin-Baustein wird als gelöscht vermerkt (#1148).
- **`protokolle-v1.6.0` (24.11.2026):** W16 (Mitlesen `useMitlesen`, Anwesenheit als Schnappschuss `zumLesen`, Stufe „Schreibt mit“ –
  `shared/protokolle/zugang.ts`, #1132), W15-1/-2 (Termin-Fenster wie der ChurchTools-Kalender: Reiter Kalender + Ressourcen, #1127/#1131;
  Events/Besprechungsanfragen/Anmeldung folgen) und #1125 (Rückgängig nach KI, Kalender-Link).
- **`protokolle-v1.5.1` (21.11.2026):** Live-Fund – der Protokoll-Kasten (`card-list`, `overflow: hidden`) schnitt die
  Aufklapp-Felder der Bausteine am Protokollende ab; `.blatt` jetzt `overflow: visible`, Wächter
  `ui/design/protokollBlattUeberlauf.test.ts` (#1119).
- **`protokolle-v1.5.0` (21.11.2026) = Funde aus der ersten echten Sitzung** (W11–W14, #1110/#1114/#1115/#1116): Tabellen
  (Zellfarbe, Text-Aufzählung in Zellen, Unterzeile „↳“ und „Nur zur Info“ „ⓘ“ als Präfix der ersten Zelle,
  `shared/protokolle/tabellenZeile.ts`), Aufzählungszeichen • ◦ – aus `shared/protokolle/aufzaehlung.ts` (SCSS bewacht ein
  Wächter), „Mit KI füllen“ mit vorhandenem Text (Z-Kennungen, `ersetzt`/`nach`, `doppelt.ts`), Bausteine Stil A, Reiter
  „Termine“ (Kern `protokolle/src/terminAnlegen.ts` mit `planen.ts` geteilt; ganztägig = Tag + `allDay`). Handtests
  TF-PROT-28 bis 31 offen.
- **`protokolle-v1.4.0` (21.11.2026) = W10 „Jeder für sich“ nachgeschärft** (#1103): Ein Mitarbeiter sieht nur seinen Teil
  (`standFuer`/`sichtFuer` in `shared/protokolle/aufgaben.ts`), den Verlauf nur die Leitung, im Fenster klappbare Abschnitte
  (`protokolle/src/Klappbar.tsx`). Live, lesend geprüft, iPhone und Zwei-Konten-Abnahme (TF-PROT-27) bestanden. **Das
  Datumsfeld-Mixin `datumsfeld` (Datum in Safari mittig) gilt für alle Apps** – ausgeliefert ist es bisher nur in den
  Protokollen; Musik-App, Dienstplaner, Anmeldungen bekommen es mit ihrem nächsten Release.
- **v2.41.0 (20.11.2026) = „Ruhige Bedienung“ (Bauplan `bedienung-planung`, Scheiben B1–B9, Ablauf, R13, Abnahme-Funde
  #1064–#1094).** Weniger und leisere Knöpfe in allen Apps: Werkzeugzeilen mit ⋯-Menü, Reiter unterstrichen, ein Seitenkopf,
  ein Status-Etikett, „Einstellungen“ als letzter Reiter (Musik-App: „Mehr“ → „Einstellungen“, Ablaufvorlagen unter
  Termine → ⋯), Ablauf wie in der ChurchTools-App (Einzelansicht, Kopf in Stufen, kein Stift an der Zeile), „Neu anlegen“ am
  Handy als schwebendes Plus, **Fenster statt Blatt von unten, jedes Fenster ganz oben** (`ui/fenster/FensterEbene.tsx`).
  Touren `setlist-v3`/`setlist-edit-v8` (Ablauf-Einführungen starten einmal neu). In der Test-Instanz abgenommen. Mit
  demselben Stand: `dienstplan-v0.12.0` (dazu Personenliste PL-1/PL-2), `protokolle-v1.3.0` (dazu W9 Rechte im To-Do,
  To-Do-Vorschläge), `organigramm-v0.4.0`, `gebetsabend-v0.2.0`. Anmeldungen und Website bleiben unveröffentlicht.
- **v2.40.1 (19.11.2026) = Fenster und Tastatur am iPhone.** Nur Fehlerbehebungen aus `ui/`: Fenster bei offener Tastatur
  oben verankert und entprellt (#1023), Dokument-Scroll sofort zurück über `seiteNachOben` (ChurchTools setzt
  `scroll-behavior: smooth`, #1026), Menüs im Bild, Esc. Kein neues Bedienelement → Touren unverändert. Mit demselben
  Stand: `organigramm-v0.3.3` (Stufenwahl `TitelWahl`, #1022) und `gebetsabend-v0.1.1`. README-Bilder: offen ist nur #1031
  (Dienstplaner E5c, unveröffentlicht) → mit dem nächsten Dienstplaner-Release aufnehmen.
- **v2.40.0 (17.11.2026) = Ablaufvorlagen (E10).** Musik-App: **Mehr → Abläufe → Ablaufvorlagen** (seit 20.11.2026: **Termine → ⋯ → Ablaufvorlagen**) (ansehen, mit Recht
  `edit agenda templates` je Kalender anlegen/bearbeiten/umbenennen/löschen, #991) und **„Als Vorlage …“** im
  Bearbeiten-Modus des Ablaufs (neue Vorlage oder vorhandene ersetzen, nichts vorausgewählt, #999); Kern #979, gemeinsamer
  Baustein mit dem Dienstplaner (#986, dort seit `dienstplan-v0.8.0`). Beide Betriebsarten; neue Server-Routen
  `/api/ablauf-vorlagen/…` + `…/agenda/als-vorlage` – in der Test-Instanz (Erweiterung) durchgeklickt, **Server-Betrieb nur
  über Tests geprüft** → nach dem NAS-Deploy einmal echt prüfen. Esc schließt Bestätigungsfenster (#970). Touren
  `vorlagen-v1`, `vorlage-v1`, `setlist-edit-v7`. Dazu Dienstplaner v0.3.2–v0.8.0, Protokolle v1.0.x, Organigramm,
  Anmeldungen F1d–F5.
- **v2.39.2 (13.11.2026) = Reiter oben am iPad wieder sichtbar und scharf.** Einzige sichtbare Musik-App-Änderung seit
  v2.39.1 (#931, #932): In der installierten App standen die oberen Reiter (seit #739) unter der Statusleiste und im
  Unschärfe-Band, das iPadOS inzwischen wie iOS hat. `--band-unten` (Safe-Area + 36) gilt jetzt für Köpfe und Reiter;
  Erweiterungen unverändert. Am iPad auf Staging abgenommen. Liedblatt/Editor am iPad bleiben bei `--bar-pad-top` + 4
  (ungeprüft). Intern: ChordChart weiter aufgeteilt (#918). Dazu Organigramm, Protokolle S6, Dienstplaner v0.3.1, Anmeldungen F1.
- **v2.39.1 (09.11.2026) = „Darunter einfügen“ als Menü am Knopf.** Einzige Musik-App-Änderung seit v2.39.0 (#905,
  F2 aus dem Dienstplaner-Test): am Rechner/iPad Menü nach oben am Knopf, am Handy weiter das Blatt; gemeinsamer
  Baustein `KnopfMitMenue`. Einführung bewusst unverändert (kein `data-tour` am Knopf). Gleichzeitig `dienstplan-v0.3.0`
  (Einteilen + Senden in der Termin-Ansicht #910, Filter nach Kalender #909). Dazu Dienstplaner v0.2.0/LW, Protokolle
  S5-4, Gebetsabend v0.1.0, #845-Scheiben.
- **v2.39.0 (06.11.2026) = Termine-Filter, Ablauf-Tabelle, Sicherheit/Betrieb.** Filter in der Terminliste statt
  „Termine ohne Ablauf“ unter Mehr (#878), Termin-Blatt teilen (#862), Info-Spalten als Tabelle + Einfügen an einer
  Stelle (#823 ff.), Dateien/Versionen umbenennen (#818, #814), „Lieder öffnen mit: Nur Text“ (#812), geteiltes Gerät
  (#813), Abwesenheiten in der Erweiterung (#834), Uhr der Gemeinde (#847). Betrieb: Docker zweistufig + `TRUST_PROXY`
  (Vorgabe „an“, bestehende Compose-Dateien unverändert; #849 S3), body-parser (#844), Warteschlange (#846), zod 4.
  Einführung: `termine-v4` (Filter). Release-Prüfung auf `f376218e`: 7/7 + Erweiterungs-Bau grün (Tests mit
  `TZ=UTC`), E2E 125/125. Filter in der Test-Instanz abgenommen (ZIP `test-05.11k`). Dazu Dienstplaner E6b–E9/T1–T2,
  Anmeldungen A9/K1, Protokolle K3/S5-3, Gebetsabend G1–G4.
- **v2.38.0 (30.10.2026) = Lied-Editor + ChurchTools-Look.** Lied-Editor L1–L6 und „Nur Text“ (#790); Seitenköpfe
  S/S2, Liedblatt B0–B5 (Kopf mit Lied-Leiste, Fußleiste #799, Scroll-Modus #802, Einführung #805), Lied-Menü als
  Fenster (#779), „zuletzt gesungen“ (#792), Abwesenheiten wie Dienstplaner (#760); iPhone: unterer Rand gemessen
  (#769), Editor-Kopf unter dem Band (#786), Hover nur mit Maus (#776); CI prüft auch die Testfälle (#803).
  Einführung: Texte nachgezogen, nicht neu gezeigt (`chart-v9`, Alwin 28.10.). Abnahme in der Test-Instanz am
  30.10.2026 (ZIP 30.10c). Dazu aus dem anderen Teil des Repos Dienstplaner E6, Anmeldungen A8–A9/U1–U2, Protokolle
  S2–S7/K1–K2, Organigramm O2–O7b.
- **v2.37.0 (22.10.2026) = Rückmeldung des Musik-Bereichsleiters + Dev-Stammtisch-Fragen.** Flow-Zeile
  `{flow:}` (#606), Scroll-Modus mit einer langen Seite je Lied (#607) und gemeinsamen Anmerkungen (#614), Malen
  darauf (#608), Lasso (#615), Notizen unter dem Liedende (#626), Pedal Teil für Teil mit `----` (#609),
  Dunkelmodus wie ChurchTools (#565), Logo auf dem Liedblatt schaltbar (Verwaltung), Ablauf-Abgleich 30 s
  (#557), Inhaltsverzeichnis der Team-Notizen (#554); Fix #651 (eigene Texte beim Stift-an auf der Rolle).
  Einführung: nur Text, nicht neu gezeigt (Alwin). Dazu aus dem anderen Teil des Repos Dienstplaner E6,
  Anmeldungen A6-5/A7 und Protokolle S1. Offen in #557: Limit bei ChurchTools erfragen, nachmessen.
- **v2.36.0 (15.10.2026) = Scroll-Modus + Pedal-Tasten** (PR #567, #551; dazu aus dem anderen Teil des
  Repos Dienstplaner E4-3-1 bis E4-3-3). Mehr → Liedansicht: Blättern / Scrollen je Gerät; Scrollen zeigt
  dieselben Seiten nahtlos untereinander in voller Breite (`ScrollDeck`), Malen über die einzeln geöffnete
  Seite (`PageDeck einzeln`), Pedal ⅔ Bildschirm. Pedal-Regel für beide Modi in `utils/pedalTasten.ts`.
  Idee vom ChurchTools-Dev-Stammtisch (14.10.2026); von dort auch #552/#553 (Ideen), #554 (Teilende-Suche
  skaliert nicht), #557 (Polling gemessen), #565 (Dunkelmodus wie ChurchTools, nach A6-2).
- **v2.35.1 (14.10.2026) = Hotfix Endlosschleife #555** (PR #556; dazu aus dem anderen Teil des Repos
  Dienstplaner E3-4/E3-5/E4-1/E4-2, Anmeldungen A5/A6-1 und die gemeinsamen Fixes #536 Monatsnamen, #538
  kein Scrollen im Scrollen in Fenstern, #540 Datumsfelder). Seit v2.34.1 (#484) speicherte die App beim
  ERSTEN Öffnen eines Ablaufs (noch kein Gesehen-Stand) den Stand in einer Schleife, ~6 ChurchTools-Anfragen
  pro Sekunde je Gerät, solange die Ablauf-Ansicht offen war: Das `setQueryData` nach dem Merken erzeugte
  einen neuen `dataUpdatedAt`, `ohneMarkierungen` ließ `changed` aber `undefined`. Gefunden bei der
  Polling-Messung (Ergebnis in #557). **Lehre:** Tests eines Effekts, der an `dataUpdatedAt` hängt, mit der
  echten Abfrage verdrahten – handgereichte Props sehen die Rückkopplung nicht.
- **v2.35.0 (13.10.2026) = Ablauf in der App anlegen** (PR #515, dazu aus dem anderen Teil des Repos
  Dienstplaner E3-2/E3-3, Anmeldungen A4 und die schmalere Reiterleiste in den Erweiterungen #504).
  Terminliste zeigt Veranstaltungen OHNE Ablauf aus den in der Verwaltung gewählten Kalendern (+ Suchwort,
  weil Gottesdienst und Gebetsabend bei der ECG im selben Kalender liegen; **seit 05.11.2026 wählt das jede Person
  im Filter der Terminliste, ohne Suchwort, nur in Kalendern mit Ablauf-Recht**) mit „Anlegen" – aus einer
  Vorlage (vorausgewählt), wie eine frühere oder leer. Regeln in `shared/ct/ablaufAnlegen.ts`; eigene
  Abfrage `/api/services/ohne-ablauf`, die bestehende Terminliste bleibt „nur mit Ablauf". ChurchTools:
  `PUT /events/{id}/agenda` (`template_id` / `event_id`), gemessen an der Test-Instanz. Abgeschlossener
  Ablauf: kein Kasten mehr, „Ablauf öffnen" als Knopf oben rechts, Änderungsversuche → Hinweis. Verwaltung
  erst nach geladener SiteConfig. Neuer Wächter `client/src/cssKlassen.test.ts`. **Testen solcher
  Schreib-Funktionen nur in der Test-Instanz** – Staging hängt am echten ChurchTools.
- **v2.34.2 (13.10.2026) = Code-Check-Funde #489–#492** (PRs #494, #497, #500, #506; dazu #487 Compose
  reicht `.env`-Werte durch, TF-CHART-03 #488 und aus dem anderen Teil des Repos Dienstplaner E2/E3-1 und
  Anmeldungen A3). Server spricht ChurchTools nur über `ctFetch` (Zeitüberschreitung 504 statt 500,
  Liedtext-Index bricht danach ab); Erweiterung wertet „Anmeldung unlesbar" als vorübergehend
  (`angemeldeteId`); ein Anmerkungstyp, `_text`-Suffix an einer Stelle; Abfrage-Schlüssel in
  `hooks/abfrageSchluessel.ts`. Die untere Leiste der Musik-App ist seit #502 `ui/bedienung/ReiterLeiste`
  (anderer Teil des Repos, CSS laut dortigem Vergleich gleich). Offen: #459 (NAS-Messung TF-AUTH-07).
- **v2.34.1 (12.10.2026) = Schildchen verschwinden mit dem Hinweis** (PR #484, dazu die Anmelde-Startseite
  #481 aus dem anderen Teil des Repos). Alwin: „nur ein kurzer Hinweis und fertig" – `useKurzerHinweis`
  steuert Hinweis und Schildchen gemeinsam (6 s), die `AenderungsMeldung` beschreibt nur den jeweiligen
  Schub. Nach dem Gesehen-Merken nimmt `useMarkSetlistSeen` die Markierungen auch aus dem gespeicherten
  Ablauf (`ohneMarkierungen`), gemerkt wird erst nach `AgendaFullView.onSichtbar` (die Ablaufseite wird
  nachgeladen). v2.34.0 wurde nie eingespielt.
- **v2.34.0 (12.10.2026) = Ablauf-Änderungen ohne Animation + Rückgängig** (PRs #477, #482). Das
  Zerfallen gelöschter Punkte fotografierte per `html2canvas` die ganze Seite ab und ließ die Erweiterung
  hängen; jetzt ein dunkler Hinweis unten (`AblaufHinweis`, 6 s) und Schildchen „neu"/„geändert"
  (ab v2.34.1 nur so lange wie der Hinweis, `useKurzerHinweis`). „Gesehen" gilt nach dem Anzeigen (`useMarkSeenAfterShown`), nicht mehr beim
  Verlassen – in der Erweiterung verlässt man die ganze Seite. Rückgängig für Löschen/Verschieben
  (`punktLoeschen` liefert einen Merkzettel, `punktWiederherstellen`). Gemessen und behoben: das alte `PUT` auf
  einen Punkt ohne `serviceGroupNotes` leerte sie (seit #1239 ändert ein `PATCH` den Punkt, das lässt sie stehen); CT zieht `eventStartPosition` beim Löschen nicht mit.
  `Toast` hängt per Portal an `body`. Ref-Vergleich im Render ist unter StrictMode unsicher → Zustand
  (`AgendaFullView`, `usePageDraw`).
- **v2.33.0 (12.10.2026) = Ablage in ChurchTools + Ablauf abschließen + Code-Check #455–#466**
  (PRs #467, #470, #471, #472). Anmerkungen, Lied-Einstellungen, „gesehen" und Teilen der Server-App
  liegen jetzt als Personen-Anhänge in ChurchTools (`shared/ct/personenAblage.ts`, dieselbe Ablage wie
  die Erweiterung); Altbestand zieht je Konto beim ersten Zugriff um (`ablageUmzug.ts`, ChurchTools
  gewinnt, NAS-Daten 90 Tage nach geprüftem Umzug gelöscht, Staging zieht nicht um). Abgeschlossene
  Abläufe melden das statt „Keine Berechtigung" und lassen sich in der App öffnen/abschließen
  (`POST …/agenda/lock|unlock`). Design/Icons/Grundbausteine liegen in `ui/` (#469). Offen: #459
  (NAS-Messung), danach ungenutzte NAS-Schreibfunktionen entfernen.
- **v2.32.0 (09.10.2026) = Lied-Statistik aus ChurchTools + Vollbild-Knopf + getrennte Umschalter**
  (PRs #452, #453). Vollbild (nur Erweiterung): ein Knopf auf jeder Seite ganz rechts oben legt `#root`
  per `data-vollbild` über die ChurchTools-Leiste (`useAppVollbild`, z-index 2500 < Coachmarks 3000) –
  das Browser-Vollbild (Fullscreen-API) war am iPad unruhig (Safari-X, Hinweis, Flackern) und fehlt in
  ChurchTools als Homescreen-App ganz. Umschalter: eine Vorlage `auswahlKnopf` für `Segment` und die
  Liedblatt-Menüs. Fix: `useAppNav` stellt den gemerkten Gottesdienst nur noch für Ablauf/Liederheft
  wieder her (warf vorher Lieder aus der Liederliste zurück). Einmaliger Hinweis `HINT_VOLLBILD_KNOPF`.
  Alles von Alwin in der Test-Instanz abgenommen. Die Statistik im Einzelnen: Der
  eigene Lauf über alle Abläufe (~250 Anfragen, Wurzel von #300) ist weg; Server und Erweiterung holen
  `getSongStatistic` (alte Schnittstelle, EIN Aufruf) über `shared/ct/liedStatistik.ts`. Live gegen
  den alten Server verglichen: 62/64 gleich, die zwei Abweichungen am 28.06.2026 (zwei Gottesdienste an
  einem Tag). Keine Vier-Jahres-Grenze mehr, Cache 10 min. Braucht das Recht `view song statistics` je
  Person („Song-Statistik sehen") – **nur die Musiker sollen es haben** (Alwin). Deshalb prüft der
  Server es VOR seinem org-weiten Zwischenspeicher (`getSongUsageCtrl`, 403), und beide Varianten
  zeigen die Reiter nur mit `canViewSongStatistics`. Damit gibt es „Häufigkeit/Zuletzt" auch in
  der Erweiterung; weggelassen bleibt nur die Suche im Liedtext. Seit 30.10.2026 steht „zuletzt TT.MM.JJJJ“ in
  jeder Liedzeile (Liederliste, Lied-Auswahl; `statLabel`, Optik `liedNotiz`) und oben im Lied-Menü – über alle
  Termine, nicht nur über den Zeitraum.

- **v2.31.0 (08.10.2026) = SongSelect in der Erweiterung (3b-5) + #444** (PRs #448, #449): Regeln in
  `shared/ct/songselect.ts`; innerer CCLI-Status wird geprüft; „keine Rechte für Lieder und Abläufe"
  bekommt einen eigenen Hinweis. In der Test-Instanz mit „Treu" (4328979) durchgeklickt – sie hängt am
  echten SongSelect-Konto der ECG. Offen von der Erweiterung nur 3b-3 (Abwesenheiten).

- **v2.30.0 (08.10.2026) = Teilen mit Vorschau und Herunterladen** (`PdfSeitenVorschau`, `downloadPdf`);
  Staging baut jetzt auch `feat/**`, der fehlende Watchtower der Test-Instanz läuft wieder. Von Alwin
  abgenommen (Staging `staging-6db4f70` + Erweiterungs-Paket).

- **v2.29.0 (08.10.2026) = Erweiterung schreibt + „PDF zuerst" + Teilen mit Anmerkungen** (PRs #436–#443):
  Extension 3b-1 (Ablauf, Tempo), 3b-2 (Lieder), 3b-4a (Gemeinde-Einstellungen in den Daten der
  Erweiterung), 3b-4b (Team-Notizen); für beide Varianten: Lieder ohne ChordPro öffnen ihr PDF,
  Gemeinde-Einstellung „PDF zuerst", Teilen-Fenster mit Anmerkungen und Dokument-Seiten, Versionsname bei
  Bindestrich (+ Schlüssel-Umzug). Alles in der Test-Instanz durchgeklickt; **der Staging-Test am iPad
  (TF-EINST-12 Teilen-Menü, TF-CHART-16 PDF zuerst) wurde vor dem Tag NICHT gemacht** – Alwin wollte
  das Release zum Abschluss des Tages. Offen: 3b-3 Abwesenheiten, 3b-5 SongSelect, #444.

- **v2.28.0 (07.10.2026) = ChurchTools-Erweiterung + robustere Terminliste** (PRs #426–#433; kein
  Staging-Test nötig für die PWA – sichtbar ändert sich dort nichts). Die Erweiterung (Lesen, Anteasern,
  Paket, Update-Hinweis) ist in der Test-Instanz durchgeklickt; das Release hängt erstmals
  `musik-app-v2.28.0.zip` an. Für die PWA: Die Terminliste wirft bei Drosselung als Ganzes (setlistKern).
  Offen: Extension 3b (Schreiben, #335).

- **07.10.2026 – nach v2.27.0:** PR #426 (Token-Test deckt alle 18 Schreiber ab + Vollständigkeits-
  Wächter) gemergt, kein Release. **#177 Excel-Sync zurückgestellt** (Alwin): Die Musiker nutzen die App
  noch nicht, und die Planung soll ganz aus Excel heraus – ein Abgleich lohnt dann nicht; Zweig
  `feature/177-excel-sync` bleibt liegen. **#333 Extension-Spike, API-Teil gemessen** – Ergebnisse in
  `docs/entwicklung/plan-extension.md` §2a. Kern: Nicht-Admins dürfen in Custom-Module-Daten schreiben,
  aber **ohne Schutz je Eintrag** (bewusst hingenommen), `domainId`/`domainType` werden verworfen,
  fehlendes Recht antwortet mit **401 „Session abgelaufen"**. Browser-Teil ebenfalls gemessen: kein
  zweites Login, aber ChurchTools bettet nur den Inhalt der `index.html` ein (mit `<base>` auf die
  Instanz) – Pfade absolut, CSS als Datei. **Spike damit abgeschlossen**, Testaufbau (Modul
  `ecg-musik-test`, Kategorien, Werte, Probe-Datei) am 07.10. wieder abgeräumt; für Phase 2 neu anlegen
  (Modul per `POST /api/custommodules` mit `inMenu`, Rechte von Hand – §2a nennt den Satz).
  **Danach (07.10.) für #334 nachgemessen, §2b:** Custom-Data-Werte max. **10.000 Zeichen**, kein
  Filter beim Laden (immer alle Musiker) – taugen nicht. **Entscheidung: alles als Personen-Dateien**
  (`/files/person/<eigene id>`, mit Mitglieds-Rechten möglich, fremde ändern → 403, aber für Mitglieder
  lesbar; `PATCH securityLevelId` antwortet 204 und wirkt nicht).
  **#334 gemergt** (PR #428). **#335 Phase 3a (Lesen) gebaut** – Phase 3 in 3a Lesen / 3b Schreiben /
  3c Massenläufe (weglassen) geschnitten; in der Test-Instanz durchgeklickt (Modul `musik-app-test`).
  Offen: Die Erweiterung erscheint **nicht** in der ChurchTools-App (iPhone).

- **v2.27.0 (05.10.2026) = Ablauf und Felder** (PR #425 Squash `1447d65`; Staging `staging-a5e6782` von
  Alwin getestet, Baum von `main` identisch). #423 Vorlauf vor dem Gottesdienstbeginn (Grenze
  `eventStartPosition`, nur sie wird geschrieben; Linie „Beginn"), Schalter „Uhrzeit ausblenden" entfernt
  (das CT-Auge nimmt den Punkt aus der Zeitrechnung); Liedblatt-Werkzeuge im Hochformat einzeln nach
  Fensterbreite (`werkzeugeEinzeln`, Tour `chart-v9`); schwebendes Plus + „Neuer Eintrag" im
  Bearbeiten-Dialog (Programmpunkt · Überschrift, Tour `setlist-edit-v5`), `AddItemSheet` und der
  Ablauf-Weg von „Neues Lied" (`eventId`) entfernt – alte App bekommt 410; ein Feld-Aussehen
  (`m.eingabefeld`) statt neun Kopien, Suchfeld/Von–Bis waren unsichtbar (`--surface3` = `--bg`).
  Offen: #424 Beginnzeit ändern (Spike, Serientermine), `isLocked`-Erkennung (Idee). **Lehre:** Eine
  Fehlermeldung „Keine Berechtigung" hieß diesmal „ChurchTools war weg" – erst messen, dann bauen.

- **v2.26.1 (03.10.2026) = iPad-Korrekturen** (PR #422 Squash `48766c7`; Staging `staging-8b68c34` von
  Alwin am iPad getestet, Baum von `main` identisch). #420 Zoom als Ausschnitt des Blatts (übersteht
  Vollbild und Drehen; `fx`/`fy` im gespeicherten Zoom, Server-Schema mit Wächter); #421 Querformat
  mit Titel-Kapsel und einzelnen Werkzeugen je Lied, Menüs unter ihrem Knopf, Tipp aufs Blatt = nur
  Vollbild; iPad-Kopf schmal. **Lehre:** Der Vollbild-E2E prüfte den Zoom-FAKTOR und war grün bei genau
  dem gemeldeten Fehler – ein Test muss messen, was der Nutzer sieht. Prod-Deploy (v2.26.0 + v2.26.1
  zusammen) am 04.10. abends.

- **v2.26.0 (02.10.2026) = runde Knöpfe statt milchiger Leisten + Express 5** (PR #418 Squash
  `11b2306`, PR #419 Squash `ffb57ff`; Staging `staging-c3d6a77` von Alwin am iPhone getestet, der Baum
  von `main` ist identisch). Setlist und Liedblatt haben oben keine Leiste mehr, sondern runde Knöpfe
  unter dem iOS-Band; das Liedblatt bündelt seine Werkzeuge hinter EINEM Knopf (`WerkzeugMenu`, Tour
  `chart-v7`); Umschalter mit sichtbarer Schiene; Seitenanzeige im Vollbild über dem Home-Strich.
  **Lehre:** Alwin wählt am Bild – drei Entwurfsrunden fürs Liedblatt, jede mit Mockup; und eine
  deckende Statusleiste gegen das Band ist am Gerät widerlegt (nicht noch einmal versuchen). Offen:
  Zweig `test/schreiber-token-vollstaendig` (lokal, vom alten main), dann #177 (Auslöser entschieden:
  jede Minute 6–23 Uhr + Knopf, Sammelabruf `/api/groups/{id}/absences` belegt), dann Extension.

- **v2.25.4 (24.09.2026) = angemeldet bleiben + Abwesenheiten mit Uhrzeit wieder möglich + #413/#414**
  (PR #416 Squash `7538cb9`, PR #417 Squash `77349bb`; Staging `staging-a60fbeb` von Alwin getestet,
  der Baum von `main` ist identisch mit `a60fbeb`). **Anlass für die Eile:** ChurchTools lehnt seit dem
  24.09.2026 jede Abwesenheit mit Uhrzeit und reinem `endDate` ab – ohne neue Versionsnummer (3.136.2,
  Build 32882); am 22.09. ging derselbe Aufruf noch durch. Das Abhaken einzelner Termine war damit
  auf Prod kaputt. Gefunden zufällig beim Messen für #414, direkt nach einem Totalausfall des
  ChurchTools-Hostings (503 für alle Instanzen, ca. 12:00–12:29). **Lehre:** Ein Fremdsystem kann sein
  Verhalten unter derselben Versionsnummer ändern – eine alte Messung ist kein Beleg für heute; das
  Probe-Skript noch einmal laufen zu lassen, hat den Unterschied in einer Minute gezeigt. Offen: #415
  (Express 5, eigener PR), Zweig `test/schreiber-token-vollstaendig` (Token-Test um die sieben Lied-
  und Arrangement-Schreiber, lokal, Konflikt mit den Abwesenheits-Schreibern beim Aufsetzen auf main
  auflösen), dann #177.

- **v2.25.3 (23.09.2026) = die acht Issues aus den Code-Checks** (PR #412, Squash `43e0bf5`; Staging
  als `staging-43e0bf5` verifiziert, von Alwin getestet). #403 Abmelden ohne Netz (Merker
  `worship:abmelden-ausstehend`, Nachholen beim Start – das httpOnly-Cookie hätte sonst die nächste
  Person als die vorige angemeldet), #404 alle sechs Ablagen über `jsonStore`, #405 vitest 4.1.11 +
  Patch-Updates → `npm audit` 0, **ohne** Express 5, #406 Lint mit `--max-warnings 0`, #407
  `Settings.tsx` in Bausteine (Tests vorher gegen den alten Stand), #408 ein Abstand am Listenende,
  #409 COOKIE_SECURE-Warnung, #410 Kleinkram. Neu offen: #413 (ein Schalter-Baustein), #414 (Termine
  nach Mitternacht auf dem Vortag), #415 (Express 5 als Wartung).

- **v2.25.2 (23.09.2026) = iOS-27-Kopfzeile, Seiten-Gerüst, Abwesenheiten mit Uhrzeit** (Zweig
  `fix/kopfleisten-deckend`, als ein Squash-Commit gemergt; Staging zuletzt als `staging-aee2ccd`
  verifiziert, von Alwin getestet). Keine Kopfleiste mehr mit Titel, große Überschrift im Inhalt;
  alle Bildschirme über `components/SeitenGeruest.tsx`; Pull-to-Refresh mit festem Anzeiger unter dem
  Unschärfe-Band; aktiver Tab scrollt nach oben; Abwesenheiten terminfein (Zeitfenster), ganztägige
  Einträge mit Rückfrage. **Beim Update nichts zu tun** – `apple-mobile-web-app-status-bar-style` ist
  unverändert `black-translucent`, geändert hat sich nur die `theme-color` (live gelesen). **Vor dem
  Tag Code-Check** mit zwei Agenten: ein hoher Fund (ganztägiger Eintrag verschwand stumm für beide
  Termine eines Tages – hätte jeden Bestandseintrag getroffen), dazu elf mittlere/niedrige, alle
  behoben; #407–#410 offen. **Drei Lehren:** (1) Der CHANGELOG-Eintrag war über viele Runden
  fortgeschrieben und behauptete drei Dinge, die zwischendurch galten, im Endstand aber nicht (u. a.
  „erst nach Neu-Hinzufügen sichtbar") – beim Release gegen den Code aus dem Diff zum letzten Tag
  neu geschrieben. (2) Der Zod-Compile-Wächter der Anmerkungen hätte #115 selbst nicht gefangen; die
  Schwäche war am 21.09. bei den Arrangements erkannt, aber mit der falschen Begründung „dort sind
  die Felder Pflicht" nicht übertragen worden. Jetzt ein Baustein (`utils/schemaSpiegel.ts`) an allen
  drei Stellen. (3) Beim Durchklicken sahen zweimal Umgebungsfehler wie Codefehler aus: ein alter
  Server-Prozess (`pkill -f "workspace=server"` erwischt das Kind `tsx src/index.ts` nicht) und
  Termine ohne Endzeit aus dem Zwischenspeicher der App.

- **v2.25.1 (21.09.2026) = Code-Check nach v2.25.0** (PR #402, `1b573ea`; Staging als `staging-1b573ea` verifiziert): zwei Prüf-Agenten
  (Qualität, Sicherheit), jeder Fund selbst nachgelesen. **Kein kritischer oder hoher Sicherheitsfund.**
  Behoben: doppelter Tempo-Bereich (`ARRANGEMENT_GRENZEN.tempo` kommt aus `@shared/tempo`), dreifache
  Tempo-Umrechnung (jetzt `arrangementTempo` in `ctTypes.ts`, samt `NaN`-Fehler im Schreib-Payload),
  „heute" in zwei Zeitzonen (Client: `utils/heute.ts`, LOKAL; Server: `utils/isoTag.ts`, UTC – die
  Trennung ist Absicht und in beiden Dateien begründet), Typ-Dopplung `ArrangementOverrides`,
  handgeschriebene Feldgrenzen (`SITE_CONFIG_GRENZEN`), kopiertes `genId` (`utils/ids.ts`),
  `SESSION_SECRET`-Prüfung (Länge + Platzhalter, nur in Produktion), `.dockerignore` für `.env.*`,
  vier hohe `npm audit`-Meldungen. **Zwei Lehren:** (1) Ein Compile-Wächter nach dem Muster der
  Anmerkungen taugt **nicht** für Typen mit ausschließlich optionalen Feldern – er kann nicht
  fehlschlagen (ausprobiert); es braucht einen Test über die Schlüsselmenge mit `Required<…>`.
  (2) Eine meiner Diagnosen war falsch: Die Arrangement-Ansicht schrieb **kein** `NaN`, sie hatte
  sechs Zeilen weiter einen zweiten Schutz – der Test blieb ohne den Fix grün und hat das gezeigt.
  Offen als Issues: #403 (Geräte-Aufräumen nur bei erfolgreichem Logout), #404 (`jsonStore` in zwei
  Ablagen ungenutzt), #405 (Express 5 / vitest 4), #406 (drei stehende Lint-Warnungen).
  **Beim Prod-Deploy dieser Fassung zuerst die Länge des `SESSION_SECRET` prüfen** – unter 32 Zeichen
  startet der Container bewusst nicht mehr (`awk -F= '/^SESSION_SECRET=/{print length($2)}' .env`).
  Für fremde Gemeinden steht derselbe Hinweis in `UPDATE.md`.

- **v2.25.0 (21.09.2026): sechs Squash-Merges seit v2.24.1** – #391 „Neues Lied" auch in „Lied
  verknüpfen" (PR #392), #393 Design-Tokens im Look der ChurchTools-App (#394), #398 Editor in der
  Tonart des Blatts + `SongVersion.writtenKey` (#399), #177 Phase 1 Tab „Abwesenheiten" inkl. #395
  „Dieses Lied gibt es schon" (#390), #396 Arrangements verwalten (#397), #400 Termin-Filter nach
  einstellbaren Termin-Arten – genau eine oder alle (#401). Tour-Versionen: `chart-v6`,
  `setlist-edit-v4`, `verfuegbarkeit-v5`, neu `lied-stammdaten-v1`. Neue optionale Env
  `CHURCHTOOLS_ABSENCE_REASON_ID` (Standard 1 im Code – alte Compose läuft weiter). **Nächster
  Schritt: #177 Phase 2, der Excel↔ChurchTools-Sync** als eigener Mini-Dienst (`feature/177-excel-sync`,
  Plan in `docs/entwicklung/plan-verfuegbarkeit-phase1.md`).
  - ⚠️ **Squash-Merges gestapelter Branches:** Beim Hineinmergen von `main` in einen Branch, der die
    Historie eines schon gesquashten Nachbarn trägt, sind fast alle Konfliktzonen „ours ergänzt,
    theirs leer" – und git kann dabei Funktionen **doppelt** anlegen (`createAbsence`/`deleteAbsence`
    zweimal in `ctWrite.ts`, byteweise gleich). `tsc` findet das, die Tests nicht. Und: nie
    `git add -A` in einem Skript, solange Konfliktmarker im Baum sein können – so ging einmal ein
    Merge-Commit MIT Markern auf einen Branch (per `reset --hard HEAD~1` + `--force-with-lease`
    repariert).
  - **Messen statt raten – zweimal in einer Woche:** Für #396 „gingen" Standardwechsel und Quelle
    angeblich nicht über die API; die richtigen Wege standen im JavaScript der ChurchTools-Oberfläche
    (`cs_song.js`: `PATCH …/arrangements/:id/default`, `sourceId` aus `getMasterData → songsource`).
    Für #400 war der erste Bau (Kalender-Filter) an der Test-Instanz plausibel und bei der ECG falsch –
    dort liegt alles in EINEM Kalender; ein Termin bringt außer dem Kalender nur seinen Namen mit.
- **Bis 13.08.2026 in `main`: die Liedverwaltung, Schritte 6/7/10a** (#322, PRs #373–#375); 10b, die
  Oberfläche, kam mit v2.24 – Plan in `docs/entwicklung/plan-liedverwaltung.md`.
- **Seit v2.16.0 in `main` (längst ausgeliefert): die vier hohen Code-Check-Funde behoben** – #273, #274,
  #275, #276. Alle vier waren dieselbe Lehre („vorübergehend ≠ ungültig"), und bei jedem wurde zuerst
  nach der zweiten Stelle gesucht:
  - **#273** `read()` cachte `{}` bei JEDEM Lesefehler → der nächste Schreibvorgang überschrieb die
    Kontodatei. Es waren **sechs** Ablagen mit derselben Kopie; vier davon zerstörend (Anmerkungen,
    Einstellungen, Teilen-Tabelle für ALLE, Branding). Neu `services/jsonStore.ts` als einzige Stelle
    für Lesen/Schreiben; nur `ENOENT` heißt „leer". Die zwei reinen Caches (`seenSetlists`,
    `capabilitiesCache`) bleiben **bewusst** tolerant, mit Begründung im Code.
  - **#274** Download-Fehler wurde zu einem leeren Lied. Dafür musste `404` erst unterscheidbar
    werden (vorher wurde jede nicht-ok-Antwort zu 502) – die Zeile stand **zweimal** wortgleich, also
    neu der Helfer `fileDownloadError`. Das Lied trägt jetzt `chordproFailed`; Chart-Ansicht meldet es,
    „Als PDF teilen" fragt nach.
  - **#275** Dem Zwilling `client/src/services/userSettings.ts` fehlten **drei** Härtungen aus
    `annotations.ts` (grep: 19 Treffer dort, 0 hier). Sie werden jetzt **geteilt**, nicht nachgebaut:
    neu `services/pendingKeys.ts` (Merker in localStorage) und `services/appHidden.ts`
    (`visibilitychange`/`pagehide`); `annotations.ts` wurde auf beide umgestellt, sonst wäre es die
    dritte Kopie. Dazu `resumePendingSettings()` beim Start, `inflight`-Schutz im Pull.
  - **#276** „Teilen abschalten" meldete Erfolg ohne zu speichern. Zustandsmaschine dafür jetzt in
    `hooks/useSharing.ts` statt als `.catch(() => …)`-Einzeiler in `Settings.tsx`.
    Tests **Client 410 / Server 236 / 5 E2E**, 59 manuelle Testfälle (neu TF-EINST-08). Erledigt
    nebenbei zwei Punkte aus #283 (Settings-`catch`, veralteter Kommentar in `userSettings.flush.test`).
    ⚠️ **Gelernt:** `userSettings.flush.test.ts` und `.reset.test.ts` brauchen jetzt
    `@vitest-environment jsdom` – seit `pushSetting` den Merker schreibt, gibt es ohne jsdom
    „localStorage is not defined".
- **v2.16.1 PRODUKTIV LIVE ✅ (06.08.2026, verifiziert).** Digest `sha256:a8c61358…` auf
  `:2`/`:2.16`/`:2.16.1`/`:latest` (direkt bei GHCR abgefragt – **der Digest aus dem Build-Log ist NICHT
  der Image-Digest**, das habe ich einmal verwechselt). Verifikation: `v2.16.1` im `index`-Chunk,
  `2.16.0` = 0 Treffer, `/api/update-check` = laufende Version. Die neuen Funktionen stecken in
  **nachgeladenen Chunks**, nicht im Haupt-Bundle – gesucht über die Liste in `/sw.js` (dort stehen die
  Pfade OHNE führenden Schrägstrich): `usageAvailable`+„Statistik lädt" in `useSongFilter`, „weiter
  sichtbar" in `Settings`, die Akkord-Meldung in `ChordChart`, und die #296-Logik
  (`` `error` in r `` + `[502,503,504]`) in `appHeight`.
  **⚠️ Serverseitige Neuerungen (503 bei Drosselung, Notbremse, Token-Cache) sind von außen NICHT
  auslösbar** – ohne Anmeldung oder absichtliche Überlastung. Dass sie live sind, folgt daraus, dass
  Client und Server aus DEMSELBEN Image kommen. Das ist eine Schlussfolgerung, keine Messung.
- **ERSTE ECHTE ZAHLEN aus dem Betrieb (die Vermessung konnte nur schätzen):**
  `[songUsage] Lauf beendet: 48 Termine, 175 übersprungen, … 2.3 s` → **223 Termine** im
  4-Jahres-Fenster, davon nur **48 mit Ablaufplan**, Laufzeit **2,3 s**. Daraus drei Folgerungen:
  (1) Der Burst ist kleiner/schneller als gedacht – eine ausgehende Drossel wäre womöglich schädlicher
  als hilfreich. (2) **78 % der Anfragen gehen an Termine ganz ohne Lieder** – das klingt nach der
  großen Optimierung, wurde nach Gegenrechnung aber verworfen (siehe v2.16.3 weiter unten). (3) Die **Grundlast**
  (~180 Anfragen/min bei 5 Geräten) ist der größere Posten als der Burst.
- **Davor getaggt (06.08.2026).** 14 Issues: alle
  Code-Check-Funde außer #280, plus die vier, die erst beim Testen auf der Instanz auffielen: #294
  (CSRF-Retry), #296 (ein ChurchTools-Fehler kippte die App in „offline"), #298 (CSRF-Token wird
  zwischengespeichert), **#300 (die Wurzel: die Lied-Statistik hat ChurchTools mit ~250 Anfragen
  überlastet → 429, danach scheiterten Anmeldung, Rechte und Speichern)**.
  Reihenfolge der PRs: #285 (#273), #286 (#276), #287 (#274), #288 (#275), #289 (#281/#282),
  #290 (#277/#278/#279 Teil 1), #291 (#279 Teil 2), #292 (#283), #295 (#294), #297 (#296),
  #299 (#298), #301 (#300). Tests **Client 428 / Server 294 / 5 E2E**, 59 manuelle Testfälle.
  ⚠️ **ChurchTools' Limit ist weiterhin unbekannt** – deshalb steht im Code KEINE geratene Rate.
  Klärung per Anfrage an ChurchTools oder mit `server/scripts/probe-ratelimit.ts` (Messung an der
  echten Instanz – nur wochentags abends, stoppt beim ersten 429, Trockenlauf ohne `--ja-ich-will`).
- **Nach v2.16.3 in `main` (inzwischen mit v2.17.0–v2.20.0 ausgeliefert): #280 – der letzte Monolith ist aufgeteilt.**
  `churchtools.ts` (1137 Z.) → neun Module, größtes 244 Z., Abhängigkeiten nur in eine Richtung:
  `ctTypes`/`ctHttp`/`ctSessionMemos` als Wurzeln, darüber `ctAuth`/`ctRead`/`ctFiles`/`ctCsrf`,
  darüber `ctCapabilities` (→ ctAuth) und `ctWrite` (→ ctCsrf, ctRead). **In ZWEI Schritten:** erst
  aufteilen mit `churchtools.ts` als Re-Export – dann laufen alle Tests unverändert weiter und
  beweisen, dass die Oberfläche gleich blieb; erst danach den Re-Export auflösen, wobei der Compiler
  jede der 27 Importstellen zeigt. **Diesen Zwischenschritt beim nächsten Mal wieder so machen** –
  fällt ein Test, ist sofort klar, ob es am Schnitt oder am Import liegt.
  **Der Fund dabei:** Die Issue-Frage „baut ein herausgelöster Block eine Regel NACH?" war mit **ja**
  zu beantworten – sieben Schreibfunktionen hatten Token-Holen, Kopfzeile und Ablehnungs-Behandlung
  wortgleich stehen, obwohl der Kommentar an `csrfWriteDenied` selbst davor warnte. Jetzt Helfer
  `schreibe`; ein Test prüft die Regel für **jede der sieben einzeln** (Gegenprobe: umgeht EINE
  Funktion den Helfer, fällt genau ihr Test).
  **Beim Durchlesen der erzeugten Module gefunden** (Compiler und Tests belegen nur das Verhalten,
  nichts über Kommentare): `forgetSession` räumte drei Speicher, aber nicht den laufenden
  Token-Abruf – ein Abmelden mitten im Holen schrieb das Token danach doch noch hinein. Dazu vier
  Doku-Aussagen, die nicht mehr stimmten (u. a. „weil sieben Schreibfunktionen …" bei genau einem
  Aufrufer, und `logout` **und** `forgetSession` beanspruchten beide, DIE Stelle zu sein).
  **Daraus eine neue Dauerprüfung: `npm run doc-check`** findet verwaiste Doc-Kommentare (zwei Blöcke
  direkt hintereinander = der obere beschreibt etwas, das nicht mehr darunter steht). Projektweit
  **sieben** solcher Stellen gefunden, die schlimmste beschrieb über `DisintegratingRow` eine ganz
  andere Komponente. Diese Fehlerklasse ist unsichtbar für Compiler und Tests – deshalb jetzt in der CI.
  ⚠️ **Fallstrick beim Aufteilen: `vi.mock('./altesModul.js')` zeigt danach ins Leere, ohne dass ein
  Test rot wird.** Fünf Testdateien waren betroffen; eine brauchte zwei Mocks, weil ihre zwei Symbole
  in verschiedene Module gingen. Nach jedem Aufteilen also `grep` auf den alten Modulnamen – auch in
  Tests. Vorher ungetestet und jetzt abgesichert: `getActiveMemberships` (filtert Ausgetretene – die
  Liste entscheidet über Bearbeitungsrechte mit) und `getAllSongs` (blättert). Tests **Server 322 →
  345**, an `main` gemessen.

- **Nach v2.16.3 in `main` (inzwischen mit v2.17.0–v2.20.0 ausgeliefert): die Lehre aus #306 auf alle Speicher übertragen.**
  Beim `/festhalten` nach dem Deploy zeigte die Dopplungs-Suche, dass ich `ttlMemo` zwar herausgezogen,
  die Lehre aber nur auf `versionMemo` übertragen hatte – **drei weitere** handgeschriebene TTL-Maps
  standen weiter in `churchtools.ts` (Konto-ID, Rechte, CSRF-Token), eine davon mit dem Kommentar
  „wie `userIdCache`" als Beleg fürs Abschreiben. Alle drei laufen jetzt über den Baustein.
  **Dabei ein echter Fund, den erst der Compiler zeigte:** `logout` räumte nur die Konto-ID; Rechte
  und CSRF-Token hingen am selben Cookie und blieben stehen – ein abgemeldetes Cookie hätte bis zu
  fünf Minuten gecachte Rechte geliefert, ohne ChurchTools zu fragen. Im Alltag nicht erreichbar (die
  App-Sitzung endet beim Abmelden), aber wieder „die Regel gilt für A, B, C – C fehlt". Es gibt jetzt
  **eine** Stelle `forgetSession(cookie)`, die alle Sitzungs-Speicher kennt.
  Zwei der drei Speicher hatten **keinerlei Tests** – neu: `churchtools.sessionMemos.test.ts`
  (9 Fälle). Drei getrennte Gegenproben, jede lässt genau ihren Teil fallen (1 / 3 / 1 Test).
  Tests **Client 433 / Server 322 / 5 E2E**, 60 manuelle Fälle.

- **Nach v2.16.3 in `main` (inzwischen mit v2.17.0–v2.20.0 ausgeliefert): #314 – auch der letzte Monolith im CLIENT ist aufgeteilt.**
  `ChordChart.tsx` 860 → 503 Zeilen. Der Grund war nicht die Zeilenzahl: Die Datei hatte **keinen
  einzigen Test** und enthielt dabei die Entscheidung, auf welcher Ebene ein gezeichneter Strich
  landet – genau dort saßen #199 und #250. Diese Entscheidung steht jetzt rein und geprüft in
  `utils/chartPageKeys.ts`; dazu `utils/activeSongView.ts`, die Hooks `useChartSync`/`useChartStream`/
  `useAppLogo` und vier Komponenten (`ChartHeader`, `ChartFooter`, `ChartOverlays`,
  `ChartTeamNotesBars`). `headInfo` liefert seither **Daten statt ReactNode** – vorher hing die
  Ableitung am Stylesheet und war nur mit gerendertem Baum prüfbar.
  **Drei Funde nebenbei:** (1) Das App-Logo wurde an **drei** Stellen vorgeladen, obwohl es dafür
  längst `loadAppLogo()` gibt – und nur diese Fassung behandelt `onerror`; der neue Hook wäre die
  dritte Kopie geworden. Gefunden nur, weil die Issue-Auflage „baut ein herausgelöster Block eine
  Regel nach?" wirklich abgearbeitet wurde. (2) **Testing Library räumte nie auf**, weil das Projekt
  bewusst ohne `globals: true` läuft: Jeder in einem Test montierte Hook blieb samt seiner
  `window`-Listener am Leben, ein `dispatchEvent` später löste sie alle mit aus – ein Test zählte
  **acht** Aufrufe statt einem. Betraf alle sieben Dateien mit `renderHook` → einmal zentral in
  `client/src/test-setup.ts` + `setupFiles`. (3) Elf »Betrifft«-Zeilen im Testplan zeigten auf
  `pages/ChordChart.tsx` für Logik, die längst woanders liegt; `--pruefen` blieb grün, weil die Datei
  ja noch existiert – **die Prüfung sieht nur, ob ein Pfad da ist, nicht ob er noch stimmt.**
  Die drei bereits ausgelagerten, aber ungetesteten Hooks haben jetzt ein Netz (`useChartNavigation`
  14, `useChartEditor` 10, `useTeamNotesImport` 12). **14 Gegenproben, jede Regel einzeln
  zurückgenommen** – eine blieb leer, und die war die lehrreichste: Die Prüfung
  `s.id === viewing.songId` ist heute unerreichbar, weil `viewSettings` immer nur ein Lied enthält.
  **Meine Diagnose war falsch, nicht der Test schwach**; sie bleibt als Absicherung stehen, ist aber
  im Code UND im Test als nicht festhaltbar ausgewiesen, statt eine Absicherung zu behaupten.
  Zusätzlich **im Browser durchgeklickt** (`?demo=chart`, Auflage aus #283).
  Tests **Client 528 / Server 347 / 5 E2E**, 60 manuelle Fälle.

- **v2.16.3 PRODUKTIV LIVE ✅ (06.08.2026, verifiziert). v2.16.2 wurde übersprungen.**
  Digest `sha256:bacc1775…` (direkt aus der GHCR-Registry gelesen, amd64+arm64, Tag `2` zeigt darauf).
  **Verifikation am ausgelieferten Bundle** – zwei unabhängige Belege: `v2.16.3` steht im
  `index`-Chunk (aus `VITE_APP_VERSION`, beim Bauen eingebrannt), `2.16.1` und `2.16.2` = **0
  Treffer**; und der Fix selbst ist drin (`refetchQueries({queryKey:["services"],exact:!0})` – eine
  Zeile, die es vorher nirgends gab). Die zweite Probe ist die bessere: Eine Versionsnummer kann aus
  einem Cache stammen, eine vorher nicht existierende Codezeile nicht.

  **⚠️ Die Lehre dieses Releases: erst die Release-Prüfung, DANN taggen.** v2.16.2 war getaggt, bevor
  die Prüfung durch war – und die fand danach einen Rückschritt, den #306 selbst eingebaut hatte:
  Der pausierte Takt wurde beim Zurückwechseln **nicht** nachgeholt (React Query startet dabei nur den
  Timer neu). Die Terminliste konnte nach einem Ausflug ins Liederheft zehn Minuten alt sein, während
  der CHANGELOG „wird sofort aktualisiert" behauptete. Empirisch nachgestellt: 0 zusätzliche Aufrufe.
  Wieder **eine Regel in zwei Hälften** – „Takt pausiert" und „beim Zurückkommen frisch" standen
  getrennt; die zweite Hälfte fehlte schlicht. Sie liegt jetzt IM Hook neben dem Takt.
  Dabei ein **React-Query-Fallstrick**: Solange von einem Query-Ergebnis **kein** Feld gelesen wird,
  meldet der Observer jede Änderung. Sobald während des Renderns eines gelesen wird, kommt es in ein
  kumulatives `trackedProps`-Set (`queryObserver.js`, `shouldNotifyListeners`) – und danach lösen nur
  noch Änderungen an **getrackten** Feldern ein Rendern aus. Wird nur `refetch` gelesen (eine stabile
  Referenz, die sich nie ändert), rendert die Komponente nie wieder. Ein Test blieb dadurch ewig
  `pending`. Nachladen deshalb über den QueryClient, ohne das Ergebnis anzufassen.
  Und: **`server/scripts/` stand nicht in der TypeScript-Prüfung** und war still verrottet
  (`test-pipeline.ts` 12 Fehler, `test-editor.ts` 2 – gelöschte Funktionen aufgerufen) → entfernt,
  Ordner wird geprüft, Gegenprobe mit Absichtsfehler bestätigt exit 2. Ein Skript hatte ich zudem
  **ungelesen mitcommittet** – entfernt. Tests jetzt **Client 433 / Server 311 / 5 E2E**.
  ⚠️ Beim Zählen von Fehlern IMMER die Projektprüfung nehmen (`npm run build`), nicht ein
  freistehendes `tsc` auf die Einzeldatei – das meldet zusätzliche Auflösungsfehler (21 statt 12) und
  hätte hier eine falsche Zahl in den CHANGELOG getragen.

- **Inhalt von v2.16.2 (in v2.16.3 enthalten).** Senkt die **Grundlast**, die sich nach v2.16.1
  als der größere Posten herausstellte (~180 CT-Anfragen/Minute bei 5 Geräten gegenüber 224 pro
  Stunde beim Statistik-Burst): **#306** – Termin-Untertitel 10 min gemerkt (Poll kostet `1 + N` statt
  `1 + 2N`) und der 60-Sekunden-Takt läuft nur noch bei **sichtbarer** Terminliste; der Kommentar
  behauptete das vorher, tatsächlich pausierte nur der Browser beim Tab-Wechsel und im Liederheft lief
  er weiter. Wirkung: Gerät auf der Liste ~17 → ~9 Anfragen/min, Gerät im Liederheft ~17 → **0**.
  Dazu **#304** (die Protokollzeile zählte Termine ohne Ablaufplan als Fehler → dauerhaft
  `vollständig=false`; eine Warnung, die immer leuchtet, wird ignoriert).
  Neue geteilte Bausteine: `services/ttlMemo.ts` (Zwischenspeicher mit Verfallszeit – stand vorher
  handgeschrieben in `versionMemo`) und `accountKey` in `middleware/session.ts` (Konto-Kennung für
  Speicher-Schlüssel, stand wortgleich an zwei Stellen). Tests damals **Client 431 / Server 311 / 5 E2E**.
  **BEWUSST VERWORFEN:** ein Merker für „Termine ohne Lieder" (78 % der Statistik-Anfragen gehen an
  solche). Er spart ~150 Anfragen/Stunde gegen bis zu 10.800/Stunde Grundlast – **~1,4 %**, bei
  dauerhaftem Risiko, dass nachgetragene Lieder still verschwinden. Und ChurchTools liefert kein
  Kennzeichen dafür – **zweifach belegt**: in der öffentlichen OpenAPI-Spezifikation der Instanz
  (`/system/runtime/swagger/openapi.json`, HTTP 200 ohne Anmeldung – ab jetzt DIE Quelle für
  CT-API-Fragen; `?include=` kennt nur `eventServices`) UND empirisch durch einen Lauf gegen die
  echte Instanz (`server/scripts/probe-events-agenda.ts`: kein Feld der Termin-Liste deutet auf einen
  Ablauf hin). Die Spezifikation sagt außerdem, bei `from`/`to` würden `page`/`limit` ignoriert; auch
  das bestätigte der Lauf – 223 Zeilen trotz Standard-`limit=10`, **die Terminliste wird also nicht
  still gekürzt**.
  Neue geteilte Bausteine, die dabei entstanden sind – bei Änderungen IMMER dort ansetzen, nicht
  danebenbauen:
  - `server/src/services/jsonStore.ts` – Lesen/Schreiben ALLER JSON-Ablagen. Nur `ENOENT` heißt „leer".
  - `client/src/services/pendingKeys.ts` – Merker für ausstehende Uploads (Anmerkungen UND Einstellungen).
  - `client/src/services/schreibSchlange.ts` – die Speicher-Warteschlange selbst (Anmerkungen UND Einstellungen, #846).
  - `shared/ct/sichereAdresse.ts` – `sichererLink` (nur http(s) und nur mit `//`, auf Wunsch `mailto`/`tel` oder
    nur https) und `adresseInInstanz` für JEDE Adresse aus ChurchTools-Daten in `href`/`src` (#849; React blockt `javascript:` nicht). ESLint sperrt geschriebene
    `javascript:`-Adressen.
  - `server/src/middleware/apiEingang.ts` `nurEigeneSeite` – schreibende Anfragen nur mit `Sec-Fetch-Site: same-origin`
    (#849; SameSite=Lax lässt andere `*.ecg-donrath.de`-Seiten durch). Fehlt der Kopf, bleibt es beim alten Verhalten.
  - `ui/ct/mitglieder.ts` – eine Mitgliedschaft lesen/anlegen/ändern/entfernen (#848): anlegen nur `PUT` + `only_add`,
    ändern nur `PATCH` (PUT-Ändern löscht Kommentar/Enddatum, #759), 404 = nicht dabei. Wächter
    `ui/design/eineMitgliedschaft.test.ts`: niemand sonst baut `/groups/${g}/members/${p}`.
  - `shared/ct/zeit.ts` `gemeindeZeitzone`/`heuteImKalender` – Zeitzone der Gemeinde aus `/api/config` und „heute“ (#847,
    Entscheidung in `docs/entwicklung/entscheidungen.md`). Nie `Intl…timeZone`, `'Europe/Berlin'` oder `toLocaleString` ohne Zeitzone danebenschreiben – Anzeigen über `uhrText`/`datumUhrText`; der Wächter `ui/design/eineZeitzone.test.ts` hält das fest.
  - `client/src/services/appHidden.ts` – `visibilitychange`/`pagehide` an einer Stelle.
  - `server/src/utils/songIdsQuery.ts` – `?songs=…` auswerten (Express liefert dort auch Arrays/Objekte).
  - `shared/keys` `songIdOfAnnoKey`/`songIdOfSettingsKey` – zu welchem Lied ein Schlüssel gehört (stand
    dreimal von Hand im Server; die Extension braucht dieselbe Regel, #334).
  - `shared/types` `GesehenerStand`/`GESEHEN_MAX_ALTER_MS` – „gesehen"-Stand für Server UND Extension.
  - `fileDownloadError` in `ctHttp.ts` – 404 bleibt 404, alles andere 502.
  - `eslint.config.mjs` – EINE Flat Config statt vier (siehe Konventionen).
    ⚠️ **Zwei Lehren aus diesem Durchgang, die über das Projekt hinausgehen:**
  1. **Sobald mehrere unabhängige Zustände zu EINEM zusammengelegt werden, wird die Reihenfolge der
     Setter-Aufrufe bedeutsam.** Bei #283 rief `SongMenu.pick()` erst die Aktion, dann `onClose()` –
     mit dem gemeinsamen `overlay`-Zustand schloss „Transponieren" das Menü, ohne die Tonart-Auswahl
     zu öffnen. **Build, Lint, 672 Tests und 5 E2E waren grün.** Gefunden nur durch Durchklicken im
     Browser (`?demo=chart`). Bei solchen Zusammenlegungen alle Aufrufer einzeln ansehen.
  2. **Typbewusste Lint-Regeln finden echte Fehler, die keinem auffallen:** `?songs=…` wurde an drei
     Stellen als String behandelt, obwohl Express dort auch Objekte liefert.
- **CODE-CHECK 05.08.2026 (nach v2.16.0): Qualität Note 1,7 „professionell, in Teilen
  herausragend", Sicherheit 0 kritische / 0 hohe Funde.** Gelobt: 0× `any`, 0× `@ts-ignore`, nur 5
  Non-null-Assertions im Produktionscode; Kommentare durchweg mit _warum_ + Issue-Nummer; die
  Dopplungs-Disziplin bei Schlüsseln (`shared/keys`), PDF-Optionen und Einstellungs-Umrechnung
  wirklich gelöst; SSRF doppelt zu, Path-Traversal ausgeschlossen, CSP ohne `unsafe-inline`,
  Rate-Limit-Schlüssel nicht manipulierbar; **jede Route einzeln geprüft – der „Custom-Route vor
  Sub-Router"-Footgun existiert hier nicht**; keine versionierten Geheimnisse (ganze Historie, neun
  Token-Muster).
  **Kritik: viermal dieselbe Lehre nicht angewandt – „vorübergehend ≠ ungültig" (#270).** Vier hohe
  Funde: #273 (`read()` cacht `{}` bei JEDEM Lesefehler → der nächste Schreibvorgang überschreibt die
  Kontodatei; `write()` setzt den Cache außerdem VOR dem Schreiben), #274 (Download-Fehler wird zu
  einem leeren Lied, und `Setlist.tsx:212` filtert es dann stumm aus der Sammel-PDF), #275 (dem
  Zwilling `client/src/services/userSettings.ts` fehlen DREI Härtungen, die `annotations.ts` hat – grep:
  19 Treffer dort, 0 hier; Folge: offline geänderte Tonart ist nach App-Neustart still weg), #276
  („Teilen abschalten" meldet Erfolg ohne zu speichern – privatsphäre-relevant). Mittel: #277, #278
  (`shared/` wird nicht gelintet), #279 (ESLint 8 EOL, keine typbewussten Regeln), #280
  (`churchtools.ts` 870 Z. aufteilen). Niedrig: #281 (**#268 ist unvollständig – ein Cookie ohne
  `s:`-Präfix landet nur in `req.cookies`, empirisch mit `cookie-parser` nachgestellt**), #282
  (`canUseGlobalNotes` wird aus dem Rechte-Cache überbrückt, obwohl es Lesezugriff auf FREMDE
  Anmerkungen gibt – #249-Begründung nicht übertragen), #283 (Sammel).
  **Zwei Agenten-Behauptungen selbst nachgeprüft und korrigiert:** „unsigniertes Cookie = dauerhafte
  401-Sackgasse" ist überzeichnet (ein Login überschreibt es – Ballast, kein Bypass), und
  „`shared/keys` wird nicht typgeprüft" ist falsch (`tsc --listFiles` zeigt die Datei in BEIDEN
  Builds; es fehlt nur der Lint). **Drei veraltete Aussagen in `testkonzept.md` und eine falsche
  `SiteConfig`-Angabe in CLAUDE.md + api-referenz.md dabei korrigiert** – in genau der Datei, die vor
  dieser Fehlerklasse warnt.
- **Aktuell (03.08.2026): v2.16.0 PRODUKTIV LIVE - verifiziert.** Digest
  `sha256:f8e177c6...` auf `:2`/`:2.16`/`:2.16.0`/`:latest` (amd64+arm64), GitHub-Release LATEST.
  Verifikation am ausgelieferten Bundle: `v2.16.0` im `index`-Chunk, `2.15.0` = **0 Treffer**, die in
  v2.16.0 NEUE Meldung „ChurchTools antwortet gerade nicht" im selben Chunk, `/api/update-check`
  = 2.16.0 = laufende Version (kein Update-Hinweis mehr). **Serverseitig gegengeprüft, nicht nur am
  Bundle:** Eine Anfrage an `/api/auth/me` mit kaputtem `ct_session` bekommt
  `Set-Cookie: ct_session=; Expires=Thu, 01 Jan 1970` zurück (#268 ist live), ohne Cookie kommt
  **kein** `Set-Cookie`, geschützte Endpunkte antworten 401. Cookie trägt `Secure` → `COOKIE_SECURE`
  ist in Prod an.
  **13 Issues in diesem Release** (#194, #245, #246, #247, #248, #249, #250, #251, #256, #174, #196,
  #268, #270); neun davon Fehler mit stillem Datenverlust, wegfliegender Anmeldung oder
  Ausfallrisiko. **#268 und #270 kamen erst aus Alwins Staging-Test** – ohne diesen Lauf wären sie in
  Produktion gegangen. Tests **Client 383 / Server 205 / 5 E2E** (vorher 319 / 168 / 1). Nutzersichtbar: Anmerkungen gehen bei Netzaussetzern
  und beim Schließen der App nicht mehr verloren (#245/#256), „Notizen von …" zeigt wieder die Ansicht
  des Kollegen (#247), eine übergroße ChurchTools-Datei legt die App nicht mehr lahm (#248), entzogene
  Admin-Rechte wirken sofort (#249), ein nicht ladbares Dokument wird gemeldet statt still durch
  Akkorde ersetzt (#251). Intern: **Sitzungs-Cookie verschlüsselt** (#194 – der CT-Anteil ist nicht
  mehr auslesbar; abwärtskompatibel, niemand wird abgemeldet), Schlüssel-Grammatik in `shared/keys`
  (#250) und ein **E2E-Auth-Flow gegen einen ChurchTools-Stub** (#174: Anmelden → Termin → Chart →
  Anmerkung → `PUT` mit 200). ⚠️ Beim Deploy: `SESSION_SECRET` unverändert lassen (der
  Verschlüsselungsschlüssel wird daraus abgeleitet). #196 blieb damals offen (die Compose-Härtung lag
  im Repo, das Anwenden auf dem NAS stand aus) – **am 07.08.2026 erledigt**, siehe unten.
- **Davor (31.07.2026): v2.15.0 PRODUKTIV LIVE ✅ – verifiziert.** `/api/health` ok/production,
  Version **2.15.0** im ausgelieferten `index`-Bundle (`2.14.2` = 0 Treffer), der in v2.15.0 neue Text
  „Lieder konnten nicht geladen werden." im `AllSongs`-Chunk, die Menü-Texte der drei neuen
  Komponenten im `ChordChart`-Chunk. `/api/update-check` meldet 2.15.0 = laufende Version → kein
  Update-Hinweis mehr. ⚠️ **Gelernt: Zwischen Tag und Deploy sehen ALLE Nutzer „neue Version"** –
  `useUpdateCheck` vergleicht das GitHub-Release (LATEST) mit der laufenden Version, nicht mit dem
  Server-Stand. Tag und Deploy zeitlich zusammenlegen.
  ⚠️ **Auch gelernt: v2.15.0 brachte KEINEN neuen sichtbaren Text mit** (nur Umbauten und
  Rechenkorrekturen). Für die Deploy-Verifikation musste der Marker maschinell gesucht werden
  (String-Literale heute gegen den Vorgänger-Tag) – bei reinen Refactoring-Releases ist die aus
  `VITE_APP_VERSION` injizierte Versionsnummer der Hauptbeleg.
  Testlauf-Issue: **#242** (auf 16 Pflichtfälle gekürzt, auf Staging `staging-41a710a` abgenommen).
  In v2.15.0 enthalten: Seiten-Engine aufgeteilt (#193), Ablauf-Ansicht und `setlistBuilder`
  aufgeteilt (#232/#230), Persistenz raus aus den Komponenten (#231), Prettier-Prüfung in der CI
  (#233), Testmanagement für die manuellen Tests (#234, `docs/tests/` + `npm run testplan`),
  Kleinkram aus den Sammel-Issues (#229 → #215/#199/#192), `{title}`/`{artist}` aus dem ChordPro
  (#236) und die Chart-Ansicht entlastet (#198 abgeschlossen: Lied-Menü, Aussehen-Menü und
  „Notizen von …"-Wähler heraus, `ChordChart` 1053 → 812 Zeilen). Nutzersichtbar davon: #236, der
  Kapo im geteilten PDF (#239 – dabei gefunden), Querformat nach Rückkehr aus dem Hintergrund und
  die einheitliche Titel-Darstellung (beide #215) – der Rest ist intern.
  Davor v2.14.1: Titel eines Lied-Punkts ist
  änderbar und wird zusammen mit dem Liednamen angezeigt – wie in ChurchTools (Lied – Du großer Gott)
  (#200); Konto-Obergrenze für Lied-Einstellungen (#195); Login-Bremse wirkt auch bei IPv6 (#146);
  Datei-Abrufe folgen keinen Weiterleitungen (#199); iOS-Tastatur in Dialogen sperrt die Trefferliste
  nicht mehr aus und die Kopfleiste bleibt sitzen (#207, v2.14.1).
  Davor (v2.13.6): Abgelaufene Anmeldung führt überall sauber zum
  Login statt in eine „Erneut versuchen"-Sackgasse (#186, globaler 401-Fänger), Kopfleiste springt
  nicht mehr beim Schließen eines Dialogs (#187, stabile Safe-Area `--sat`), Delta-Nachschliff (#152).
  Davor: gelöschte Ablaufpunkte lösen sich immer sichtbar auf (#178), ErrorBoundary heilt Chunk-Fehler
  (#176), UI-Monolithen aufgeteilt + Interaktionskern getestet (#140/#141, v2.13.4/.5).
  Live-Aktualisierung (Terminliste + offener Ablauf gleichen sich selbst ab), Ablauf-Änderungs-
  Markierung (#143/#161: geänderte Punkte leuchten auf, entfernte lösen sich im „poof"-Partikel-Effekt
  auf – seit 12.10.2026 ersetzt durch kurzen Hinweis unten + Schildchen, die mit ihm verschwinden), Lied-Statistik mit Zeitfilter (#158) + volle sortierbare Lied-Auswahl beim Hinzufügen/
  Verknüpfen (#157), Bearbeiten-Dialog „alles erst mit Speichern", Code-Check-Härtungen (u.a.
  sha256-Fingerprint, seen-setlists aufs Volume, Datei-Proxy). Davor: Team-Notizen (#124, v2.9.0,
  PCO-Modell), Rechte-Cache (v2.8.1), Code-Splitting (#142). Onboarding-Pflege ist verbindlich →
  Sektion „Onboarding / Geführte Einführung".
- **Fertig & produktiv:** App funktional vollständig (Charts + automatisches Transponieren,
  ChordPro-Editor, Dokumenten-Viewer, kompletter Ablauf + Bearbeiten, „Alle Lieder" mit
  Statistik, rechtebewusste UI). Auf dem NAS deployt (Container Manager, `worship-charts`),
  **intern** `http://<NAS-IP>:3001` und **extern** `https://musik.ecg-donrath.de` live.
- **Redesign live (19.06.2026):** ChurchTools-Look ist auf `main` und **produktiv** unter
  `https://musik.ecg-donrath.de`. (Aktuelle Testzahlen stehen NUR in `docs/entwicklung/testkonzept.md` –
  hier bewusst keine Zahl, damit sie nicht doppelt gepflegt werden muss.)
- **Test-Instanz dauerhaft (seit 25.06.2026):** `worship-charts-test` läuft image-basiert
  mit **Auto-Deploy** (Staging-Image) – Abnahme neuer Features vor dem Prod-Release.
  **Seit 07.08.2026 (#196) nur noch über `https://musik-test.ecg-donrath.de`** – Port 3002 ist an
  `127.0.0.1` gebunden, davor liegt ein Synology-Reverse-Proxy mit eigenem Let's-Encrypt-Zertifikat.
  Über `http://<NAS-IP>:3002` ist sie **nicht mehr** erreichbar (und wäre es, würde `COOKIE_SECURE`
  die Anmeldung verhindern).
- **Verteilung an andere Gemeinden:** abgeschlossen (öffentliches Repo, MIT, GHCR-Images, `deploy/`-Paket
  mit Setup-Skripten). Selbst-Hosting-Anleitung: `INSTALL.md` + `UPDATE.md`.
- **🔴 CODE-CHECK 31.07.2026 (nach v2.15.0): Qualität professionell, Note 2 · Sicherheit 0 kritische,
  0 hohe Funde.** Gelobt: **kein einziges `any`** im Produktivcode (als Fehler erzwungen), kein
  `@ts-ignore`, ausnahmslos gelebte Server-Schichtung, der Compile-Wächter Zod↔Typ in
  `annotationsController.ts:38-45`, CSP ohne `unsafe-inline` mit automatisch nachgezogenem
  Script-Hash (live gegen Prod verifiziert), kein IDOR, kein Path-Traversal, SSRF im Datei-Proxy
  doppelt zu (Host-Präfix **plus** `redirect: 'manual'`), `npm audit --omit=dev` = 0. **Der
  Sub-Router-Footgun aus dem Geräteverleih existiert hier NICHT** (jede Route einzeln geprüft).
  **Alle Funde als Issues: #245–#251.** ⚠️ **Die drei hohen Funde sind ALLE dieselbe Fehlerklasse –
  „dieselbe Regel an einer zweiten Stelle, Korrektur nur an einer":** #245 (`annotations.ts` fehlt die
  Härtung, die `userSettings.ts` unter #213 schon hat → Anmerkung verschwindet nach fehlgeschlagenem
  Upload), #246 (Migrations-Merker wird auch nach Fehlschlag gesetzt → Übernahme dauerhaft verpasst),
  #247 (`settingsForLevel` ohne `intOr` – **40 Zeilen unter der Funktion, die am selben Tag dagegen
  eingeführt wurde**). Dazu #250: `annotationKeys.ts` nennt sich „zentrale Grammatik", die Erzeuger in
  `ChordChart.tsx:340-369` bauen die Schlüssel aber selbst – und der Test dazu prüft **Literale statt
  Erzeuger**, bleibt also bei genau diesem Fehler grün. **Konsequenz: Pflichtschritt „nach der zweiten
  Stelle suchen" ist jetzt in der globalen CLAUDE.md und als Schritt 1b im `/festhalten`-Skill
  verankert.**
- **Zuletzt erledigt (31.07.2026): v2.15.0 getaggt.** Vier nutzersichtbare Korrekturen – `{title}`/
  `{artist}` aus dem ChordPro werden übernommen (#236), „Als PDF teilen" rechnet den Kapo mit (#239),
  Querformat nach Rückkehr aus dem Hintergrund und einheitliche Ablauf-Titel (beide #215) – plus
  **#198 komplett abgeschlossen** (alle sieben Pakete, im Code gegengeprüft). Tests Client 319 /
  Server 168, 57 manuelle Testfälle. Keine neuen Bedienelemente → Einführung bewusst unverändert;
  gegengeprüft, dass die vier aufgeteilten Dateien kein `data-tour`-Ziel verloren haben (Coachmarks
  überspringen fehlende Ziele STILL).
- **Davor (27.07.2026): v2.14.2 – in Prod, am ausgelieferten Bundle verifiziert.**
  Enthält die drei Folgefehler aus #186: **#210** (falsches Passwort löscht die Offline-Reserve),
  **#211** (401-Fänger wandert nach `services/api.ts`, sieht jetzt auch Anmerkungs-/Einstellungs-Sync),
  **#218** (Offline→Online-Hänger im Login) sowie #212 (`agendaItemWritePayload` ausgelagert + 11
  Tests), #213 (Konto-Limit blockiert Aufräumen nicht mehr), #214 (`trust proxy: 'loopback'`, echter
  Express-Test), #197 (Liederheft-PDF raus aus dem Render), #192 (Tests `chordPdf`/`annotations`),
  #198/#215 (Nachschliff, u. a. `ctCookie()` statt 29 `as string`). Tests: Client 185 / Server 150.
  Davor v2.14.0 (#200 Titel bei Lied-Punkten, #195, #146) und v2.14.1 (#207 iOS-Tastatur in Dialogen);
  v2.13.6: globaler 401-Fänger (#186), Safe-Area `--sat` (#187), Nachschliff (#152).
- **Bestätigte ChurchTools-Eigenheit (26.07.2026, am Gerät verifiziert):** Ein Lied-Punkt hat in CT
  einen **eigenen Titel UND** ein verknüpftes Lied. CT **behält** einen selbst gesetzten Titel und
  zeigt beides an; der Titel ist unabhängig vom Lied schreibbar (`title` + `arrangementId` in EINEM
  PUT). Bei der ECG heißen die Lied-Punkte per Vorgabe schlicht `Lied`.
- **Onboarding bewusst NICHT angepasst** (Release-Routine Schritt 2): #200 brachte kein neues
  Bedienelement (das Titelfeld gab es schon, es war nur gesperrt) und der Tour-Text „…um Titel,
  Dauer, Zuständige zu ändern…" stimmt jetzt sogar erst; #207 ist ein reiner Layout-Fix.
- **#193 erledigt (27.07.2026, am iPad geprüft):** `PageDeck` 1161 → **713 Zeilen**, abgeschaltete
  Hook-Prüfungen **13 → 1**. Neu: `hooks/usePageCanvases` (Seiten malen + Bild-Vorrat),
  `hooks/useZoomOrchestration` (Pinch-Zoom **komplett** – vorher 3 Refs, 4 Effekte und 4
  Gesten-Callbacks verstreut), `hooks/usePageNavigation`, `components/PageTextLayer`, `SlidePanes`,
  `PageDrawToolbar`, `utils/textObjStyle` (Textstil stand 3× fast gleich da → Drift lässt Text beim
  Blättern springen, #113), `utils/pageKeys` + `hooks/useLatestRef`/`useRefPair`.
  **Das Muster zum Merken:** `drawKeyFor`/`zoomKeyBaseFor` sind Props und je Render NEUE Funktionen –
  deshalb waren die Prüfungen aus. Abhängigkeit ist jetzt ihr **Ergebnis** (Signatur über die
  Seitenschlüssel + `useMemo`), nicht die Funktion. Das schloss eine stille Lücke: Ein
  Schlüsselwechsel ohne Seiten-/Sync-Wechsel ließ den alten Strich-Stand stehen.
  ⚠️ Das eine verbliebene Disable ist begründet (`overlayTexts`: `syncTick` ist ein reines
  Speicher-geändert-Signal, das der Rumpf nicht liest).
- **Offen / optional:** CT-Cookie nicht mehr im App-Cookie (#194, Architektur); Staging härten
  (#196, reine NAS-/Konfigurationsarbeit); Restpunkte aus #198/#215 und Kleinkram-Rest (#199);
  `migrateLocalAnnotations` weiter ohne Test (Rest von #192).
  Dazu: Musik-Verfügbarkeit/Abwesenheiten als App-Modul (#177, Plan in
  `docs/entwicklung/plan-verfuegbarkeit-phase1.md`); voller Auth-Flow-E2E mit CT-Stub (#174);
  Push-Benachrichtigung (#144), BPM-Puls (#145), Objektradierer/Vektor-Striche (#134).
  Erledigt: #193/#200/#195/#146(komplett)/#207/#186/#187/#152/#178/#176/#140/#141/#161/#124/#32/#45/#46/#47.
  **#175 (OAuth-Spike) am 27.07.2026 als überholt GESCHLOSSEN:** In einer ChurchTools-Extension
  (`/ccm/`) läuft die Anmeldung automatisch über die CT-Session im gleichen Context – dort braucht
  es kein OAuth, und der Session-Proxy entfällt von selbst. Wieder aufmachen nur, falls die
  Extension-Schiene scheitert; die offene Frage wäre dann unverändert der Umfang eines Access-Tokens.

## Deployment-Stand (NAS) – wichtige Lernpunkte

- Prod läuft image-basiert (GHCR) im Container Manager (Projekt `worship-charts`, Port 3001).
- **⚠️ Reihenfolge beim Prod-Update (zwei Vorfälle am 26.07.2026):**
  **1. `sudo docker pull ghcr.io/falwin/churchtools-musik-app:2`** ausführen und den Erfolg prüfen,
  **2. erst dann** Stopp → Aktion › Löschen (Volumes NICHT) → Projekt › Erstellen.
  Gründe – beide real passiert:
  - **Der Pull IST der Update-Schritt.** Compose/Container Manager ziehen bei vorhandenem Tag **nicht**
    neu, sondern nehmen das lokal liegende `:2`-Image. Ohne Pull läuft nach dem „Erstellen" die ALTE
    Version weiter (so blieb v2.14.1 unbemerkt auf v2.14.0 stehen). Gegenprobe:
    `sudo docker images --digests | grep churchtools-musik-app` → Digest muss zum Release passen.
  - **Erst löschen, dann pullen = Ausfall.** Scheitert der Pull, steht Prod ohne Container da (HTTP 502).
    Genau das passierte, weil ein **veralteter `ghcr.io`-Login auf dem NAS** jeden Pull mit
    `denied: denied` abwies – obwohl das Image öffentlich ist: Docker nutzte die kaputten
    gespeicherten Zugangsdaten statt anonym zu ziehen. **Fix: `sudo docker logout ghcr.io`.**
    Die Meldung führt auf die falsche Spur (klingt nach fehlenden Rechten bei GitHub).
- **Verifikation nach dem Deploy** (nicht nur `/api/health`, das sagt nur „irgendeine Version läuft"):
  ausgeliefertes Bundle prüfen – `curl -s https://musik.ecg-donrath.de/ | grep -o '/assets/index-[^"]*\.js'`,
  dann in dieser Datei die Versionsnummer suchen. Bei Änderungen in nachgeladenen Seiten (Setlist,
  ChordChart) zusätzlich die Chunks aus `/sw.js` prüfen – Code-Splitting heißt, dass ein neuer
  Setlist-Fix NICHT im Haupt-Bundle steckt.
  ⚠️ **Nicht über Chunk-Dateinamen verifizieren** (27.07.2026 nachgemessen): Zwei lokale Builds
  desselben Commits erzeugen bei mehreren Chunks (`index`, `Setlist`, `ChordChart`, `Settings`,
  `AllSongs`, `logoAsset`, `dndAutoScroll`, `useSongFilter`) **unterschiedliche Hashes** – der Build
  ist nicht reproduzierbar, ein Hash-Unterschied zu Prod beweist also gar nichts. Verlässlich sind
  nur **Inhalte**: `VITE_APP_VERSION` (die Versionsnummer steckt im `index`-Bundle) und ein
  markanter Text-/Code-Schnipsel des jeweiligen Fixes.
- Prod-`.env` auf dem NAS: `CHURCHTOOLS_BASE_URL` + `SESSION_SECRET` (**kein** Login-Token!).
- **Cookie `secure` per Env `COOKIE_SECURE`:** In Prod **`true`** (seit 13.07.2026; Zugang nur über
  HTTPS via Synology-Reverse-Proxy, Prod-Port an `127.0.0.1:3001` gebunden). `trust proxy` ist in Prod
  gesetzt. Bei reinen HTTP-Instanzen (z. B. andere Gemeinden im LAN) `COOKIE_SECURE` weglassen/`false`,
  sonst speichert der Browser das Session-Cookie nicht → „nicht angemeldet" nach Login.
- **Daten-Volume behalten:** `worship-data:/app/data` hält `site.json` (Gemeindename), den Umzugsstand und
  bis zum Umzug die alten Anmerkungen (seit 09.10.2026 liegen sie in ChurchTools).
  Beim Neu-Erstellen des Projekts das Volume behalten – sonst fallen die Werte auf Defaults zurück.
- **Bekannte Datenlücke:** Nicht alle Arrangements haben eine `.chordpro`-Datei (manche nur
  `.sng`/`.txt`) → Frontend zeigt dann „keine Akkord-Datei hinterlegt".

## API des eigenen Backends

Vollständige Endpunkt-Referenz: `docs/entwicklung/api-referenz.md`.

## ChurchTools-Schreibzugriff Ablauf – Eigenheiten (verifiziert 12.06.2026, Event 1500)

- **Umsortieren:** `PUT /api/events/{id}/agenda` mit `{items:[…]}` (ganze Liste, position = Index).
- **Einzelpunkt:** `PATCH /…/agenda/items/{id}` mit nur den geänderten Feldern (seit #1239; das `PUT` ist veraltet) – ignoriert `position`, lässt Weggelassenes (auch `serviceGroupNotes`) stehen.
- **`responsible` als String** senden (Text), nicht als Objekt – Personen bleiben erhalten.
- **KRITISCH Lied-Punkte:** Verknüpfung als **top-level `arrangementId`**, NICHT verschachteltes
  `song:{…}` – sonst stuft CT den Punkt unwiderruflich auf `text` herab.
- **Text↔Lied umwandeln (verifiziert 14.06., Event 776):** `PUT` mit `type:'song'` + top-level
  `arrangementId` macht aus einem `text`-Punkt sauber ein Lied; `PUT` mit `type:'text'` ohne
  `arrangementId` löst die Verknüpfung wieder (Titel bleibt). Kein Downgrade.
- **`responsible` ist ein TEXTFELD (max 1000 Zeichen), KEIN Personen-Objekt** (Objekt → 400).
  Dienst-Tokens wie `[Musik]`/`[Predigt]` als Text senden – CT expandiert sie selbst zu den im
  Dienstplan zugewiesenen Personen (`persons[]`, `person:null` solange unbesetzt → CT zeigt rote `?`).
  Dienst-Liste: `GET /api/services` (id, name). Personen-Objekte lassen sich hier NICHT schreiben.
- Payload immer aus **frischen Live-Daten** bauen (Backup-Daten → 422). CSRF-Token nötig.
- **Das „Auge" (verifiziert 26.06.2026, Wirkung nachgemessen 05.10.2026):** `POST /…/agenda/items/{id}/hide`
  bzw. `/unhide` (leerer Body, HTTP 204). Der Zustand steht NICHT in `start` (bleibt immer gefüllt!),
  sondern in **`startTimes[eventId]`**: `null` = ausgeblendet, sonst die Zeit. Beim Lesen die Uhrzeit
  IMMER aus `startTimes[eventId]` ableiten, nicht aus `start`. Diagnose-Skript: `server/scripts/probe-agenda-hidden.ts`.
  **Es blendet nicht nur die Uhrzeit aus:** Der Punkt zählt dann nicht mehr zur Zeitrechnung, die
  Punkte danach rücken um seine Dauer auf. Die App beschriftete das monatelang als „Uhrzeit
  ausblenden" – seit #423 gibt es den Schalter in der App nicht mehr (nur noch in ChurchTools).
- **Vorlauf vor dem Beginn (#423, gemessen an der Test-Instanz 05.10.2026):** Der Ablauf hat die
  Grenze **`eventStartPosition`** („Beginn der Veranstaltung"). Punkte mit `position` darunter sind
  Vorlauf (`isBeforeEvent: true`) und werden **rückwärts** ab Veranstaltungsbeginn gerechnet.
  `isBeforeEvent` je Punkt zu schreiben wird **ignoriert**. Geschrieben wird nur die Grenze:
  `PUT /api/events/{id}/agenda {calendarId, eventStartPosition}` **ohne `items`** – Punkte, IDs und
  Liedverknüpfungen bleiben unberührt (`setAgendaItemVorBeginn`). Die Grenze ist eine **Platznummer**:
  Umsortieren lässt sie stehen, ein darüber geschobener Punkt wechselt die Seite.
- **Beginnzeit der Veranstaltung (#424, offen):** `PUT /api/events/{id}` nimmt nur `adminIds`,
  `isCanceled`, `note` – ein `startDate` darin beantwortet ChurchTools mit **200 und ändert nichts**.
  Die Zeit hängt am Kalendertermin (`PUT /api/calendars/{c}/appointments/{a}` schreibt den GANZEN
  Termin; bei Serien braucht ein einzelner Sonntag ein Aufteilen der Serie). Bis zum Spike nicht bauen.
- **Rechte „Liederbuch für alle Mitglieder":** CT-Rolle braucht „Veranstaltungen sehen (view)"
  - „Einzelne Song-Kategorien sehen (view songcategory)" – sonst nichts. Kein Service-Konto nötig.
    In der Erweiterung dazu „Musik App" sehen + Sehen der Kategorie „Einstellungen der Musik App". Die
    ECG gibt Mitgliedern bewusst KEINE Abläufe (Alwin, 08.10.2026) – Satz in `docs/betrieb/ERWEITERUNG.md`.

## Berechtigungsmodell (Capabilities)

- Server liest beim Login `/api/permissions/global` (Modul `churchservice`) → `parseCapabilities`
  (`server/src/services/ctCapabilities.ts`) leitet ab: `canViewSongs`/`canViewAgendas`/`canEditSongs`/
  `canEditAgendas` (aus `view/edit songcategory|agenda`; **ob ein bestimmter Ablauf bearbeitbar ist, sagt erst
  `darfAblaufBearbeiten`** in `shared/ct/ablaufRecht.ts` – Kalender des Termins, Termin-Admin, #635) + `isAdmin` (aus `ADMIN_PERMISSION`, Default
  `churchcore:administer persons`; **Admin ⇒ alles**). Die Fähigkeiten steuern die Client-UI (`App.tsx`,
  Tabs/Knöpfe); serverseitig erzwungen wird `requireSession` (alle Datenrouten) + `requireAdmin`
  (`PUT /api/site-config`, `GET /api/groups`, `GET /api/groups/:id/roles`). Fachliche Schreibrechte
  setzt ChurchTools selbst durch (die App reicht das Nutzer-Cookie durch und gibt 403 weiter).
- **Musiker-Gruppen (v2.8.0, Fundament für #124):** `canUseGlobalNotes` = aktives Mitglied **einer** der
  in `site.json` konfigurierten **`musicianGroupIds`** (Admin wählt sie im Reiter „Einstellungen“ per Mehrfachauswahl,
  Dropdown aus `GET /api/groups`). Check: `getActiveGroupIds(cookie,userId)` → `/api/persons/{id}/groups`
  (Filter `groupMemberStatus==="active"` + kein `memberEndDate`; Gruppen-ID steckt in
  `group.domainIdentifier`). ECG-Musikteam = Gruppe 9. **Kein Admin-Bypass** („nur Musiker"). Die
  eigentlichen Team-Notizen sind **seit v2.9.0 fertig** (#124 geschlossen, PCO-Modell: Anmerkungen
  bleiben pro Konto, wer mag teilt sie, Berechtigte sehen/importieren sie – `teamNotesController.ts`).
  Die früher geplante gemeinsame „Team-Ebene" (`_shared.json`) wurde bewusst verworfen.
- **Verfügbarkeit (#177, 05.09.2026):** `canUseAvailability` = **auf dem NAS** aktives Mitglied **einer** der
  `musicianGroupIds` – **ohne** Rollen-Filter (die `noteRoles` regeln nur Team-Notizen). Dieselbe
  Mitgliedschafts-Abfrage liefert beide Ableitungen (`computeTeamNotesAllowed` /
  `computeAvailabilityAllowed`). Der Bereich arbeitet nur auf dem eigenen Konto: Die Personen-ID kommt
  aus der Sitzung, jeder eigene Eintrag darf geändert und gelöscht werden (keine Marker-Sperre, s. u.),
  ChurchTools entscheidet den Rest. Der Bereich zeigt **alle** Termine, die das Konto sehen darf –
  unabhängig von der Dienst-Einteilung; die Überschrift sagt das, weil beim Durchklicken die Frage kam,
  ob es die eigenen Dienste seien. Seit #400 lässt sich nach **Termin-Art** filtern: Suchwort im
  Terminnamen (`ui/abwesenheiten/terminFilter.ts`), Arten pflegt der Admin in `SiteConfig.terminArten`, genau
  eine Art oder alles, Wahl je Gerät gemerkt.
  Kern: `services/absences.ts` – dort auch die Regel, dass **Ändern = neu anlegen, dann alten
  löschen** ist (ChurchTools kennt kein Ändern von Abwesenheiten; die Reihenfolge ist der Schutz gegen
  stillen Verlust) und dass dabei **Grund und Herkunft erhalten bleiben**.
  **Der Marker ist kein Bearbeitungsrecht** (05.09.2026): In der App darf jeder eigene Eintrag
  geändert werden – gemessen trug keiner der 31 ECG-Bestände einen Marker. Er steuert nur den
  Excel-Sync und die Rückfrage vor dem Löschen.
  **Abwesenheitsgründe** kommen aus `getMasterData` → `absent_reason` (dieselbe alte Schnittstelle wie
  die Lied-Kategorien; `/api/masterdata/absencereasons` gibt es nicht). Die Namen sind
  Übersetzungsschlüssel (`absent.reason.vacation`) – lesbar macht sie `grundLesbar` in
  `@shared/absences`, eigene Gründe der Gemeinde gehen unverändert durch.
  **Client seit 19.09.2026 (acht Entwurfsrunden, Vorbild die kleine Abwesenheits-App des Teams):** Tab
  heißt **„Abwesenheiten"** (Icon `user-slash`, Tab-ID bleibt `verfuegbarkeit`), Kopfleiste nur mit
  Titel. `pages/Availability.tsx`: Schalter **Termine | Einträge**; seit 28.10.2026 **Zeitraum-Knopf und
  Filter-Knopf wie im Dienstplaner** (`ui/bedienung/ZeitraumKnopf`, `ui/bedienung/FilterKnopf`, Regel
  `shared/ct/zeitraum.ts`; ab heute = vier Wochen, Monatsfelder (seit E9-3, Vergangenes gesperrt), eigener Zeitraum; nur nach vorn, ein Jahr
  vorab geholt, ein eigener Zeitraum darüber hinaus holt nach; Filter mit Häkchen = ausgeblendete Arten,
  `worship:abwesenheiten-ausgeblendet`, die alte Einzelwahl wird einmal umgerechnet). Vorher Monats-Kapseln
  (`MonatsLeiste`, gelöscht). Je Termin ein **Abhakfeld** – Häkchen sind nur **vorgemerkt** (blauer Ring), die
  Speichern-Leiste schreibt alle auf einmal (`speichernAlles` in der Seite; erst anlegen, dann löschen,
  nacheinander; **kein Bearbeiten-Modus**, Entscheidung Alwin + Frau: wie im alten Planner). Ein Termin in
  einem mehrtägigen Zeitraum fragt über `ZeitraumFrage.tsx` (löschen vormerken / anpassen). Das
  runde Plus (am iPad/Rechner seit S2 der grüne Kopfknopf) öffnet `AbsenceSheet.tsx` („Zeitraum
  eintragen", Schnellwahl); „Einträge" zeigt
  Anstehend/Früher, Vergangenes mit `nurLesen`. Der Wochenstreifen (`WochenStreifen.tsx`, `wochenAb`) ist
  weg; `shared/ct/wochen.ts` behält nur Tages-Helfer (UTC-Rechnen), während **„welcher Tag ist heute"**
  seit #847 `heuteImKalender` (`shared/ct/zeit.ts`) in der Uhr der Gemeinde rechnet – UTC lieferte zwischen 0 und
  2 Uhr den Vortag (vorher `utils/heute.ts`, lokal). Server: `GET /api/absences/events?to=` (Tag statt
  Wochen). Tour `verfuegbarkeit-v5` (v5 = Schritt „Nur bestimmte Termine", #400), Testfälle TF-VERF-01…09.
  **Kein Excel im App-Code** – der ECG-Sync ist ein eigener Dienst (`excel-sync/`, PR 2).
  **Seit Dienstplaner E7-2 (04.11.2026): gemeinsamer Baustein, auch in ChurchTools.** Die Seite samt Fenstern und
  Helfern liegt in `ui/abwesenheiten/` (`AbwesenheitenSeite.tsx`, Daten/Schreiben/Rahmen kommen je App von außen);
  `pages/Availability.tsx` ist nur noch der Rahmen der Musik-App (Seitengerüst, Zwischenspeicher, Tour). **In der
  Erweiterung** liest und schreibt sie direkt (`ui/abwesenheiten/ctDienst.ts` → Kern `shared/absences/abwesenheiten.ts`
  → `ui/ct/abwesenheitPort.ts`): Ändern = `PUT` auf dieselbe ID, mit Uhrzeit nur `startTime/endTime`, Liste einen Tag
  weiter lesen, Löschen nachlesen, Gründe aus `/event/masterdata`. **Kein Kennzeichen mehr** (Alwin 04.11.2026): neue
  Einträge ohne `[Musikteam]`, alle sehen gleich aus, Löschen fragt immer nach; der NAS-Server schreibt weiter mit
  Marker und bleibt unberührt (fällt weg).
  **Reiter in ChurchTools für alle, die die App öffnen** (Rechtekonzept E2, Alwin 04.11.2026): `meineRechte` setzt
  `canUseAvailability: true`; die Musikteam-Gruppen gelten dort nur noch für Team-Notizen.
- **Rechte-Übersicht (05.11.2026): EINE Stelle für alle Rechte der Musik App** – `docs/betrieb/ERWEITERUNG.md`,
  Abschnitt „Rechte einrichten“ (Häkchen-Tabelle der Erweiterung + „Weitere Rechte – Vorschlag“; jede Release-Notiz
  verlinkt dorthin). **Braucht eine Funktion ein neues ChurchTools-Recht, kommt es dort in die Tabelle.**
  `shared/ct/rechteDoku.test.ts` wacht darüber: Er findet über einen mitschreibenden Proxy jedes Recht, das
  `rechteAus` oder `dienstgruppenSichtAus` tatsächlich auswertet, und verlangt es in Backticks im Abschnitt. Rechte am
  eigenen Modul („Daten in Kategorie …“) liest die App nicht vorab – die von Hand nachziehen.

## Schreibzugriff (Editor) – ChurchTools-Eigenheiten

- Schreibende Calls brauchen ein CSRF-Token (`GET /api/csrftoken`) + Session-Cookie.
- Upload: `POST /api/files/song_arrangement/{arrId}` multipart, Feld `files[]`.
- Löschen: `DELETE /api/files/{fileId}` (fileId aus der fileUrl `?…id=` extrahiert).
- Versionen werden als separate `"<Titel> — <Name> (App).chordpro"` gespeichert (Original bleibt
  unangetastet); abwärtskompatibel zu Bestandsdateien `"(ECG)"` sowie alt `"— Bearbeitet.chordpro"`/
  `"— ECG.chordpro"` (Name „Bearbeitet"). Marker `(App)` ist bewusst gemeinde-neutral (früher `(ECG)`).
  Erkennung/Slug in `shared/ct/arrangementFiles.ts` (`versionNameOf`, `versionSlug`).
- Rechte regelt ChurchTools (403 → Hinweis im Editor). Verifiziert an Test-Lied „Treu" (songId 21).
- Datei-Download braucht die volle fileUrl (nur `id` reicht nicht); Browser lädt nur über den Proxy.

## ChurchTools-API – bestätigtes Datenmodell (11.06.2026, Instanz v3.133.0)

Erkundet mit `server/scripts/probe-*.ts` (persönlicher Login-Token, nur lesend).

- **Gottesdienste:** `GET /api/events?from=YYYY-MM-DD&to=YYYY-MM-DD`
  (kommende Events haben oft noch KEINE Agenda – die wird erst kurz vorher angelegt)
- **Setlist:** `GET /api/events/{id}/agenda` → `data.items[]`; Song-Items haben `item.song`:
  `{ songId, arrangementId, title, arrangement, category, key, bpm, isDefault }`
  → **`item.song.key` = Ziel-Tonart für diesen Gottesdienst**
- **Song/Arrangement:** `GET /api/songs/{id}` → `arrangements[]` mit
  `key` / `keyOfArrangement` (Standardtonart), `bpm`, `beat`, `tempo`, `files[]`
- **Dateien:** `arrangements[].files[]` – Formate `.chordpro` (SongSelect-Dialekt!),
  `.txt`, `.sng` (SongBeamer), `.pdf`. `.chordpro` ist das richtige für uns.
  `file.fileUrl` ist eine `?q=public/filedownload&id=…`-URL.
- **Datei-Download (wichtig):** Der `Authorization: Login <token>`-Header funktioniert für
  `/api/*`, aber NICHT für `public/filedownload` (Redirect-Loop). Lösung: mit
  `GET /api/whoami?login_token=<token>` ein Session-Cookie holen, dann die Datei mit
  diesem Cookie laden. Im Backend (Schritt 7) hält der Proxy ohnehin die Session.
- **Original- vs. Ziel-Tonart:** `.chordpro` enthält `{key:}` (Original) → transponieren auf
  `item.song.key` (Ziel aus der Agenda).
- **2-Faktor:** kein Problem – Login-Token-Zugriff klappt.

## Offene Punkte (optional)

- [x] **Login-Token in der lokalen Dev-`.env`: bewusste Entscheidung, er BLEIBT (07.08.2026).**
      `CHURCHTOOLS_LOGIN_TOKEN` ist gefüllt (256 Zeichen, im Sicherheits-Review nachgeprüft, ohne den
      Wert auszugeben) und trägt die vollen persönlichen ChurchTools-Rechte. **Der Server liest die
      Variable nicht** (#384, per grep belegt) – sie ist reines Entwickler-Werkzeug; `.env.example` sagt
      das seit dem 05.09.2026 ausdrücklich, damit hostende Gemeinden keinen zwecklosen Token anlegen.
      **Warum er bleibt:** Die sieben `server/scripts/probe-*.ts` brauchen ihn, und die haben echte
      Erkenntnisse gebracht – dass das Uhrzeit-Ausblenden in `startTimes[eventId]` steckt (drei
      falsche Annahmen widerlegt) und die Rate-Limit-Messung nach #300.
      **Wie groß das Risiko wirklich ist – geprüft, nicht vermutet:** `.env` steht in `.gitignore`
      (Zeile 11), war in der **gesamten Historie über alle Branches nie eingecheckt**, und
      `.env.example` enthält nur den leeren Namen. Das Repo liegt auf der lokalen Platte, **nicht** in
      einem synchronisierten Ordner. Das Risiko ist damit rein lokal: Geräteverlust, unverschlüsseltes
      Backup, Schadsoftware mit Dateizugriff. **Nicht** GitHub, **nicht** NAS.
      ⚠️ **Merksatz: Bei Verlust, Reparatur oder Verkauf des Macs zuerst den Token in ChurchTools
      widerrufen** (Profil → Sicherheit → Login-Token). Ein neuer ist in einer Minute erzeugt.
      _Historie: Am 31.07.2026 stand hier „zu tun: widerrufen"; die Memory vom 26.06.2026 sagte „kann
      bleiben". Diese Uneinigkeit wurde mehrfach als feststehende Aufgabe weitergetragen – jetzt
      einmal entschieden, damit Doku und Wirklichkeit übereinstimmen._
- [x] **Funde aus dem Code-Check 05.08.2026 abgearbeitet** (07.08.2026) – vier hohe (#273, #274,
      #275, #276), vier mittlere (#277, #278, #279, #280), drei niedrige (#281, #282, #283), alle
      geschlossen. Die vier hohen waren viermal dieselbe Lehre („vorübergehend ≠ ungültig").
- [x] **#196 auf dem NAS angewendet** (07.08.2026) – Reverse Proxy
      `musik-test.ecg-donrath.de` → `localhost:3002` samt Let's-Encrypt-Zertifikat, Compose auf dem
      NAS auf den Stand aus PR #264 gebracht (sie war sogar älter als #130 – die `name:`-Zeile
      fehlte), Projekt neu erstellt. **Belegt statt behauptet:** Port 3002 im LAN geschlossen,
      HTTPS liefert 200, ausgeliefertes Bundle meldet `staging-…` (Live meldet `v2.16.3`), und die
      Antwort auf ein absichtlich kaputtes Cookie trägt `Secure` – identisch zur Live-App als
      Vergleichsprobe. Anmeldung von Alwin bestätigt.
- [x] Test-Service-Konto/Token #1012 in ChurchTools gelöscht (14.06.2026)
- [x] White-Label (Farb-Anpassung) verworfen → feste CT-Version (Redesign live, 19.06.2026)
- [x] Verteilung an andere Gemeinden (Selbst-Hosting) – abgeschlossen (öffentlich, MIT, `INSTALL.md`)
- [x] Offline-Reserve (Issue #32) – umgesetzt & produktiv seit v2.6.0; Plan bleibt als Referenz:
      `docs/entwicklung/plan-offline-reserve.md`
- [x] Musik-Verfügbarkeit/Abwesenheiten als App-Modul – umgesetzt seit v2.25.0 (Tab „Abwesenheiten",
      `client/src/pages/Availability.tsx`, `server/src/routes/absences.ts`); offen bleibt aus #177 nur der
      optionale Excel↔ChurchTools-Sync (Plan `docs/entwicklung/plan-verfuegbarkeit-phase1.md`)

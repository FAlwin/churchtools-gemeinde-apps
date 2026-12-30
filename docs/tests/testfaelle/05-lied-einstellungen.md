# Tonart, Kapo und Darstellung

Zwei Menüs, die hier immer wieder vorkommen:

- **Lied-Menü** – oben das **gewählte Lied** noch einmal antippen. Ein Fenster in der Mitte mit den Gruppen
  Tonart, Anzeige, Version, Bearbeiten und Teilen; Seltenes liegt eine Ebene tiefer („›“, zurück mit „‹“).
- **Darstellung** – oben rechts **Werkzeuge → Aussehen**. Darin: Schriftgröße und Spalten.

### TF-EINST-01 · Tonart und Kapo ändern

**Das muss passieren:** Nach Schritt 3 stehen **alle** Akkorde zwei Halbtöne höher – auch geteilte
wie `E/G#`. Nach Schritt 5 zeigt die Kopfzeile Tonart **und** Kapo an, und die Griffe sind
entsprechend verschoben.

1. Ein Lied öffnen.
2. Oben auf den **Liedtitel** tippen.
3. Die Kachel **Tonart** antippen, im Fenster „Tonart wählen" eine Tonart zwei Halbtöne höher wählen
   (z. B. von G nach A) und das Menü schließen.
4. Wieder auf den Titel tippen.
5. Die Kachel **Kapo** antippen, mit **+** auf „Bund 2“ stellen und das Fenster schließen.
6. **Mit b:** Kapo wieder auf „Ohne Kapo“, Tonart **Eb** wählen. Kopf, Lied-Leiste und Lied-Menü sagen „Eb“, die
   Akkorde heißen Eb, Ab, Bb – nirgends D#, G#, A#. Dasselbe in **Als PDF teilen**.
7. Tonart **E**, Kapo **Bund 1** → „Kapo 1 (Eb)“, gegriffen wird mit b. Tonart zurücksetzen: Die Akkorde stehen wieder
   genau wie in der Datei.
8. Ein Lied mit eigenen Notizen und Strichen nach **Eb** stellen: Sie stehen weiter bei ihrer Zeile.

<details><summary>Technisches</summary>

- **Priorität:** kritisch
- **Betrifft:** `client/src/pages/ChordChart.tsx`, `client/src/components/SongMenu.tsx`, `client/src/utils/chartSettings.ts`, `shared/lieder/transpose.ts`, `client/src/components/KeyPicker.tsx`, `client/src/components/KapoSeite.tsx`, `ui/lied/chordPdf.ts`, `ui/lied/schreibweise.ts`, `client/src/hooks/useSongSettings.ts`, `client/src/utils/activeSongView.ts`, `client/src/components/ChartOverlays.tsx`
- **Automatisiert:** teilweise – `shared/lieder/transpose.test.ts`, `client/src/hooks/useSongSettings.test.tsx`
  und seit #314 `client/src/utils/activeSongView.test.ts` (Kapo wird ABGEZOGEN – „klingt A, Kapo 2 →
  Griff G"; dazu die Info-Zeile im Kopf), `client/src/utils/chartPdfOptions.test.ts` (Schreibweise mit b auf dem Blatt),
  `client/src/utils/schreibweiseAnmerkungen.test.ts` (Notizen und Striche bei anderem Umbruch)
- **Historie:** Schreibweise mit b 30.12.2026

</details>

### TF-EINST-02 · Jede Version hat ihre eigenen Einstellungen

**Das brauchst du:** Ein Lied mit mindestens **zwei Fassungen** – also Original plus eine selbst
angelegte Version (siehe TF-VER-01).

**Das muss passieren:** Bei Schritt 5 stehen **die eigenen, noch unberührten Werte** der zweiten
Version – nicht die vom Original. Nach Schritt 8 sind beim Original Tonart, Kapo 2 und zwei Spalten
**unverändert** da.

Das ist der wichtigste Fall in dieser Datei: Geht er schief, steht im Gottesdienst die falsche
Tonart auf dem Blatt.

1. Ein Lied mit zwei Fassungen öffnen. Sicherstellen, dass **Original** gewählt ist (Liedtitel
   antippen → Version).
2. Tonart um +2 ändern.
3. Kapo auf 2 setzen.
4. Über **Werkzeuge → Aussehen** auf **2 Spalten** stellen.
5. Liedtitel antippen → **Version** → die zweite Fassung wählen. Hinschauen.
6. Dort Kapo auf **4** setzen.
7. Über **Werkzeuge → Aussehen** auf **1 Spalte** stellen.
8. Liedtitel antippen → **Version** → zurück auf **Original**. Hinschauen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/pages/ChordChart.tsx`, `client/src/utils/chartSettings.ts`, `client/src/utils/songVersions.ts`, `client/src/hooks/useSongSettings.ts`, `client/src/utils/activeSongView.ts`
- **Automatisiert:** ja – `client/src/hooks/useSongSettings.test.tsx`
- **Historie:** –

</details>

### TF-EINST-03 · Version und PDF gelten fürs ganze Lied

**Das brauchst du:** Ein Lied mit hochgeladenem PDF **und** mit mehreren Fassungen.

**Das muss passieren:** Nach Schritt 4 ist **weiterhin das PDF** zu sehen – es darf nicht zu den
Akkorden zurückspringen. Nach Schritt 6 sind dieselbe Version und wieder das PDF aktiv.

1. Das Lied öffnen.
2. Oben auf den **Liedtitel** tippen.
3. Unter der Liste der Dateien das **PDF** wählen.
4. Wieder auf den Titel tippen → **Version** → die andere Fassung wählen. Hinschauen.
5. Die App schließen und neu öffnen.
6. Dasselbe Lied aufrufen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/pages/ChordChart.tsx`, `client/src/utils/chartSettings.ts`, `client/src/utils/songVersions.ts`, `client/src/hooks/useSongSettings.ts`, `client/src/utils/activeSongView.ts`, `client/src/hooks/useChartEditor.ts`
- **Automatisiert:** ja – `client/src/hooks/useSongSettings.test.tsx`
- **Historie:** –

</details>

### TF-EINST-04 · Spalten, Schriftgröße und „Nur Text"

**Das muss passieren:** Zwei Spalten brauchen **weniger** Seiten, größere Schrift **mehr** – die
Seitenzahl unten rechts ändert sich entsprechend. „Nur Text" blendet die Akkorde aus, der Liedtext
bleibt vollständig.

1. Ein mehrseitiges Lied öffnen und die Seitenzahl unten rechts merken.
2. Oben rechts **Werkzeuge → Aussehen → 2 Spalten**. Seitenzahl vergleichen.
3. Dreimal auf **A+** tippen. Seitenzahl vergleichen.
4. Liedtitel antippen → **Nur Text** einschalten.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/pages/ChordChart.tsx`, `client/src/utils/chartSettings.ts`, `ui/lied/chordPdf.ts`, `client/src/utils/chartPdfOptions.ts`, `client/src/hooks/useSongSettings.ts`, `client/src/utils/activeSongView.ts`, `client/src/utils/chartPageKeys.ts`
- **Automatisiert:** teilweise – `ui/lied/chordPdf.test.ts` und seit #314
  `client/src/utils/chartPageKeys.test.ts`: dass „Nur Text" eine EIGENE Notiz-Ebene hat und der
  Wechsel erst mit den sichtbaren Seiten greift (nicht schon beim Umschalten). Von Hand bleibt, dass
  der Umbruch auf dem Gerät gut aussieht.
- **Historie:** –

</details>

### TF-EINST-05 · Nur einen Abschnitt transponieren

**Das muss passieren:** Nur der Refrain steht höher, die Verse bleiben wie sie waren. Nach Schritt 6
ist wieder alles einheitlich.

1. Ein Lied öffnen, oben auf den **Liedtitel** tippen.
2. Die Kachel **Tonart** antippen, darunter **Einzelne Abschnitte** › **Abschnitte transponieren** wählen (seit OS5).
3. Beim **Refrain** auf +2 stellen, die Verse auf 0 lassen.
4. Schließen und das Blatt ansehen.
5. Wieder in **Abschnitte transponieren** gehen (Tonart › Einzelne Abschnitte).
6. Den Refrain zurück auf **0** stellen und schließen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/SectionTransposeSheet.tsx`, `client/src/utils/chartSettings.ts`, `client/src/pages/ChordChart.tsx`, `ui/lied/chordPdf.ts`, `client/src/hooks/useSongSettings.ts`, `client/src/components/ChartOverlays.tsx`
- **Automatisiert:** nein
- **Historie:** #16

</details>

### TF-EINST-06 · Einstellungen sind auf dem zweiten Gerät da

**Das brauchst du:** Zwei Geräte, beide mit demselben Konto angemeldet.

**Das muss passieren:** Alle drei Lieder sehen auf Gerät B genauso aus wie auf A.

1. Auf **Gerät A** drei verschiedene Lieder öffnen und bei jedem Tonart, Kapo und Schriftgröße
   ändern.
2. Eine Minute warten.
3. Auf **Gerät B** die App schließen und neu öffnen.
4. Dieselben drei Lieder nacheinander aufrufen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/services/userSettings.ts`, `client/src/services/schreibSchlange.ts`, `server/src/services/userSettings.ts`, `server/src/controllers/userSettingsController.ts`
- **Automatisiert:** teilweise – `server/src/services/userSettings.test.ts`
- **Historie:** #195, #213

</details>

### TF-EINST-07 · Geteiltes PDF sieht aus wie der Bildschirm (auch mit Kapo)

**Das brauchst du:** Ein Lied mit Akkorden. Am besten ein Gerät, auf dem du das PDF gleich ansehen
kannst.

**Das muss passieren:** Die Akkorde im PDF sind **dieselben** wie auf dem Bildschirm. Auch die
Kopfzeile („Tonart – …") stimmt überein. Bis Version 2.14 stand im geteilten PDF bei gesetztem Kapo
eine andere Tonart als auf dem Blatt – bei Kapo 2 zwei Halbtöne zu hoch.

1. Ein Lied öffnen und oben auf den **Liedtitel** tippen.
2. Bei **Kapo** die 2 wählen.
3. Die Akkorde der ersten Zeile auf dem Bildschirm aufschreiben oder merken.
4. Wieder auf den Titel tippen und **Als PDF teilen** wählen – im Fenster „Lied teilen" warten, bis
   „Fertig" steht, dann **Teilen**.
5. Das PDF ansehen (z. B. in Dateien speichern oder sich selbst schicken).
6. Die erste Zeile im PDF mit dem Zettel aus Schritt 3 vergleichen.
7. Zur Gegenprobe: Kapo zurück auf **0**, noch einmal teilen – auch dann müssen Bildschirm und PDF
   übereinstimmen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/pages/ChordChart.tsx`, `client/src/utils/chartPdfOptions.ts`, `client/src/utils/songPdfOpts.ts`, `ui/teilen/sharePdf.ts`, `ui/lied/chordPdf.ts`, `client/src/hooks/useAppLogo.ts`
- **Automatisiert:** teilweise – `client/src/utils/chartPdfOptions.test.ts` (die Rechnung inkl. Kapo und der Weg über den Speicher); von Hand bleibt der Teilen-Dialog des Geräts und das Ansehen der fertigen Datei
- **Historie:** #239

</details>
### TF-EINST-08 · Ohne Netz geänderte Tonart übersteht das Schließen der App

**Das brauchst du:** Ein iPad/iPhone mit der App als PWA und ein zweites Gerät (oder denselben
Browser am Rechner), um gegenzuprüfen. Ein Lied, dessen Tonart du gefahrlos ändern kannst.

**Das muss passieren:** Die ohne Netz geänderte Tonart ist nach dem Neustart **noch da** und landet
auf dem Konto. Bis Version 2.16 war sie still weg: Der Merker für den ausstehenden Upload lebte nur
im Speicher, und beim nächsten Öffnen spiegelte der Abgleich den älteren Server-Stand zurück. Die
Anmerkungen hatten diesen Schutz schon, die Einstellungen nicht.

1. Das Lied öffnen und die aktuelle Tonart notieren.
2. **Flugmodus einschalten** (oder WLAN aus – die App muss wirklich ohne Netz sein).
3. Auf den Liedtitel tippen und eine **andere Tonart** wählen. Sie gilt sofort auf dem Blatt.
4. Die App **ganz schließen** (App-Umschalter, nach oben wegwischen – nicht nur in den Hintergrund).
5. Flugmodus wieder aus.
6. Die App öffnen und dasselbe Lied ansehen: Es muss die **in Schritt 3 gewählte** Tonart stehen.
7. Gegenprobe auf dem zweiten Gerät (bzw. nach Ab- und Neuanmelden): Dort muss ebenfalls die neue
   Tonart erscheinen – dann ist sie wirklich auf dem Konto und nicht nur auf dem ersten Gerät.

**Zweiter Durchgang (kürzer):** Schritte 1–3 wiederholen, dann die App **sofort** wegwischen, ohne
eine halbe Sekunde zu warten. Auch das darf die Änderung nicht kosten (iOS friert dabei die
Sammel-Pause ein).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/services/userSettings.ts`, `client/src/services/schreibSchlange.ts`, `client/src/services/pendingKeys.ts`, `client/src/services/appHidden.ts`, `client/src/pages/ChordChart.tsx`, `client/src/hooks/useChartSync.ts`
- **Automatisiert:** teilweise – `client/src/services/userSettings.pending.test.ts` (Merker, Abgleich-Schutz, Flush beim Weglegen) und `client/src/services/pendingKeys.test.ts`; von Hand bleiben der echte Flugmodus, das echte Beenden durch iOS und das Zusammenspiel zweier Geräte
- **Historie:** #275 (Vorbild: #245/#256 bei den Anmerkungen)

</details>

### TF-EINST-09 · Dateien eines Arrangements verwalten

**Das brauchst du:** Ein Konto, das Lieder in ChurchTools bearbeiten darf, und ein Lied mit
mindestens einer Datei. **Am besten auf einem Testlied** – hier wird wirklich in ChurchTools
geschrieben.

**Das muss passieren:** Im Lied-Menü unter **Bearbeiten** steht direkt **„Dateien verwalten"**. Dahinter liegt alles, was am Arrangement
hängt – auch Dateien, die die App sonst nirgends zeigt (z. B. eine MP3).

1. **Liste:** Oben steht die sprechende Bezeichnung („Notenblatt (ChordPro)", „Version „Akustik""),
   klein darunter der echte Dateiname. Bei PDF und Bild ist der Dateiname die Überschrift.
   Wo ChurchTools keine Größe liefert, steht **nichts** – kein Gedankenstrich.
2. **Herunterladen:** Eine Zeile antippen → auf dem iPad öffnet sich das Teilen-Menü, am Rechner
   wird geladen. Die Datei ist vollständig und lässt sich öffnen.
3. **Hochladen:** „Datei hinzufügen …", ein PDF wählen → es erscheint in der Liste **und** im
   Lied-Menü unter „Anzeige“ als weitere Datei in der Reihe (mit Symbol und Namen).
4. **Gleicher Name:** Dieselbe Datei nochmal wählen → Warnung, dass ChurchTools **nicht ersetzt**
   und sie danach zweimal daliegt. Abbrechen → nichts passiert.
5. **Zu groß:** Eine Datei über 50 MB wählen → Meldung **bevor** etwas übertragen wird.
6. **Löschen:** Papierkorb rechts → die Rückfrage nennt die **Folge**. Beim Original-ChordPro muss
   dort stehen, dass die App danach keine Akkorde mehr zeigt. Abbrechen → nichts passiert.
7. **Umbenennen (Datei):** Stift bei einem PDF → das Fenster zeigt den Namen im Feld und **„.pdf“ fest daneben**;
   „Umbenennen“ bleibt grau, bis sich etwas ändert. Neuer Name → Meldung „Datei heißt jetzt „….pdf““, die Liste und
   ChurchTools zeigen den neuen Namen. War das PDF im Lied-Menü gewählt, bleibt es gewählt, und Anmerkungen darauf
   sind noch da. Der Name einer anderen Datei → Meldung im Fenster, nichts umbenannt.
8. **Umbenennen (Version):** Stift bei einer Version → im Feld steht nur ihr Name („Akustik“). Neuer Name → im
   Lied-Menü heißt die Version so; war sie gezeigt, bleibt sie gezeigt, mit derselben Tonart, Schrift und denselben
   eigenen Anmerkungen. In ChurchTools liegt danach genau eine Datei dieser Version.
9. **Original nicht zur Version machen:** Stift beim Original-ChordPro, Name „… — X (App)“ → das Fenster sagt, dass so
   nur Versionen heißen; „Umbenennen“ bleibt grau.
10. **Ohne Berechtigung** (Konto ohne „Lieder bearbeiten") erscheint „Dateien verwalten" gar nicht. Ein Konto, das
    Lieder bearbeiten, aber nicht Admin ist, kann umbenennen (gemessen bisher nur als Admin).
11. **Ohne Netz** (Flugmodus): Das Blatt sagt „Keine Verbindung zum Server", nicht endlos
    „wird geladen".

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Warum:** schreibt in ChurchTools
- **Betrifft:** `client/src/components/ArrangementFilesSheet.tsx`, `client/src/components/DateiUmbenennenFenster.tsx`, `client/src/hooks/useArrangementDateien.ts`, `client/src/utils/dateiVerwaltung.ts`, `client/src/services/versionUmbenannt.ts`, `shared/ct/notenblaetter.ts`, `shared/ct/arrangementFiles.ts`, `server/src/services/setlistBuilder.ts`, `server/src/controllers/dateiController.ts`, `server/src/services/arrangementFiles.ts`
- **Automatisiert:** weitgehend – `ArrangementFilesSheet.test.tsx` (die drei leeren Fälle, alle drei
  Knöpfe je Zeile), `dateiVerwaltung.test.ts` (Größe, Doppel, Wortlaut der Rückfrage, Namensregel beim Umbenennen),
  `useArrangementDateien.test.tsx` (Meldung hängt nicht am Auffrischen; Datei- und Versionsweg beim Umbenennen),
  `DateiUmbenennenFenster.test.tsx`, `arrangementFileVerwaltung.test.ts` (Zugehörigkeit, Reihenfolge, Umbenennen mit
  Nachlesen; Original ersetzen nur, wenn das neue nachgelesen dasteht, #842), `ctWrite.test.ts` (Version ändern und
  umbenennen: alte Datei erst weg, wenn die neue mit dem richtigen Namen dasteht, #842), `dateiController.umbenennen.test.ts`, `e2e/dateien-umbenennen.spec.ts` (Kette mit echtem Server). Von Hand bleiben das **Teilen-Menü auf dem iPad** (Punkt 2), der
  Blick nach ChurchTools (Punkte 3, 7, 8) und das Recht eines Nicht-Admins (Punkt 10).
- **Historie:** #321; Umbenennen 31.10.2026 (gemessen: `musik-planung/docs/messung-datei-umbenennen-31.10.md`)

</details>

### TF-EINST-10 · Notenblatt aus CCLI SongSelect holen

**Das brauchst du:** Ein Lied mit **CCLI-Nummer** in einem Arrangement **ohne** Notenblatt, und eine
Gemeinde mit aktiver SongSelect-Integration. **Achtung: Der Abruf wird bei CCLI vermerkt.**

**Das muss passieren:** In „Dateien verwalten" steht **„Notenblatt aus SongSelect holen …"** – aber **nur**,
wenn noch keines da ist.

1. **Arrangement ohne Notenblatt** → der Knopf ist da. Rückfrage lesen: Sie nennt Lied,
   CCLI-Nummer, Arrangement und dass die Tonart **des Arrangements** verwendet wird.
2. **Holen** → Meldung „Notenblatt aus SongSelect geholt", die Datei erscheint, der Knopf
   **verschwindet**. Das Lied zeigt Akkorde.
3. **Tonart prüfen:** Hat das Arrangement z. B. D, müssen die Akkorde in D stehen – nicht in der
   Standard-Tonart des Liedes.
4. **Zweites Arrangement** mit anderer Tonart → dort kommt die eigene Fassung.
5. **Kein zweiter Knopf:** Wo schon ein Notenblatt liegt, erscheint er nicht (das **Akkordblatt** schon –
   TF-EINST-23).
6. **Ohne CCLI-Nummer** am Lied erscheint er ebenfalls nicht.
7. **In ChurchTools nachsehen:** Genau **eine** ChordPro-Datei im Arrangement – keine Doppel. Seit dem
   02.12.2026 legt ChurchTools die Datei beim Holen selbst an und die App ersetzt damit das alte Blatt; es darf also
   **keine zweite `Treu.chordpro`** (die Zwischendatei) und kein leeres Notenblatt zurückbleiben.
8. **Stimmt die CCLI-Nummer am Lied nicht (mehr)** (z. B. in ChurchTools geändert, während die App offen war), kommt
   die Meldung, die abweichende Nummer anzugleichen – es wird **nichts** geholt.

Erscheint nach dem Holen **keine** Datei, obwohl Erfolg gemeldet wurde: **melden.** Genau dieser
Fall hat schon einmal ein vorhandenes Notenblatt gekostet (#322).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Warum:** schreibt in ChurchTools und wird bei CCLI vermerkt
- **Betrifft:** `server/src/services/ctSongSelect.ts`, `shared/ct/songselect.ts`, `server/src/services/setlistBuilder.ts`, `client/src/components/ArrangementFilesSheet.tsx`, `client/src/hooks/useArrangementDateien.ts`
- **Automatisiert:** weitgehend – `shared/ct/songselect.test.ts` (jeder Fehlerzweig gegen eine ChurchTools-Attrappe: CCLI-Nummer,
  Tonart, Datei fehlt beim Nachlesen, nur die Zwischendatei wird aufgeräumt, BOM, Erfolg), `ctSongSelect.test.ts` (Antwortformen
  von `/api/ccli/songs`, Seiten, Lizenz, keine Interna nach außen, 401 = Recht fehlt), `arrangementFileVerwaltung.test.ts`
  (erst holen/hochladen, dann löschen; Pfad, Rumpf und Status-Meldungen von `files/ccli`). Von Hand bleibt der Blick nach
  ChurchTools und auf die **echte Tonart** im Blatt.
- **Historie:** #322; `files/ccli` statt `getCCLIChordPro` #1239

</details>

### TF-EINST-11 · Im Editor in der angezeigten Tonart arbeiten

**Das brauchst du:** Ein Lied, dessen Original in einer Tonart steht (z. B. G), und das Recht,
Versionen anzulegen. Ein Testlied ist besser als ein echtes – Versionen landen in ChurchTools.

**Das muss passieren:** Der Editor zeigt dieselben Akkorde wie das Blatt, und nach dem Speichern
stimmt das Blatt weiter – ohne dass du irgendwo rechnen musst.

1. Das Lied öffnen, auf den Titel tippen und die Tonart auf **D** stellen. Das Blatt zeigt
   D-Akkorde.
2. Titel → **Neue Version**. Der Editor zeigt **D-Akkorde** (nicht G), im Kopf unter dem Titel steht
   „Tonart **D**". Im Text steht eine Zeile `{key: D}`.
3. Einen Akkord ändern, bei **Fassung** einen Namen eingeben, **Speichern**. Das Blatt zeigt die neue Version
   **in D** – nicht plötzlich in G.
4. Diese Version erneut bearbeiten: Der Editor zeigt wieder D. Die Vorschau rechts steht auf ±0
   und sieht aus wie das Blatt.
5. Bei der Version die Tonart auf **A** stellen, dann bearbeiten: Der Editor zeigt A-Akkorde und
   „Tonart **A**". Speichern → das Blatt zeigt A, und in ChurchTools steht in der Datei `{key: A}`.
6. **Kapo:** Bei der Version Kapo 2 setzen. Das Blatt zeigt gegriffene Akkorde (eine Tonart
   tiefer). Bearbeiten: Der Editor zeigt trotzdem die **klingende** Tonart und sagt „mit Kapo 2
   gegriffen als …".
7. **Gleiche Tonart, nichts umgeschrieben:** Ein Lied mit b-Akkorden (z. B. Bb, Eb) in seiner
   eigenen Tonart bearbeiten, ohne zu transponieren. Der Editor zeigt die Akkorde **genauso
   geschrieben** wie in der Datei – kein Bb wird zu A#.
8. **Bestehende Version in anderer Tonart:** Eine Version, deren Text in D steht, während das
   Original in G ist, und die noch keine `{key}`-Zeile hat, zeigt weiterhin die alte Anzeige. Sie
   einmal öffnen und speichern – dann bekommt sie ihre `{key}`-Zeile und wird ab da richtig
   angezeigt.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/hooks/useChartEditor.ts`, `shared/lieder/transpose.ts`, `client/src/utils/songVersions.ts`, `client/src/utils/chartPdfOptions.ts`, `client/src/utils/activeSongView.ts`, `ui/lied/editor/ChordEditor.tsx`, `server/src/services/setlistBuilder.ts`
- **Automatisiert:** teilweise – `shared/lieder/transpose.test.ts` (ganzer Text, `{key}`-Zeile, 0 Halbtöne buchstäblich), `client/src/utils/songVersions.test.ts` (Tonart je Version), `client/src/utils/chartPdfOptions.test.ts` (Versatz je Version), `client/src/hooks/useChartEditor.test.ts` (öffnet in Blatt-Tonart, Wahl geht in neue Version mit), `ui/lied/editor/ChordEditor.test.tsx` (Tonart-Zeile), `server/src/services/buildSong.head.test.ts` (`writtenKey` aus der Versions-Datei); von Hand bleibt, dass ChurchTools die Datei mit der `{key}`-Zeile wirklich so ablegt
- **Historie:** #398 (20.09.2026), Wunsch Alwin nach einem Abend Zurückrechnen

</details>

### TF-EINST-12 · Teilen mit oder ohne Anmerkungen, auch mit PDFs aus ChurchTools – mit Vorschau und Herunterladen

**Das brauchst du:** Einen Ablauf mit einem Lied mit Akkorden und einem Lied, das sein **PDF** zeigt
(nur PDF in ChurchTools, oder im Liedmenü aufs PDF umgestellt). Auf beiden etwas angemerkt (Stift und
Text). Ein iPad/iPhone und, wenn möglich, einen Drucker.

**Das muss passieren:** Ohne Anmerkungen ist das PDF sauber; mit Anmerkungen stehen Striche und Texte
**an derselben Stelle** wie auf dem Bildschirm – auf der Akkord-Seite UND auf der PDF-Seite. Das Lied
mit PDF fehlt nicht. Auf dem iPhone/iPad öffnet „Teilen" das Teilen-Menü (kein stiller Download).
Vor dem Teilen zeigt das Fenster die Seiten; „Herunterladen" speichert ohne Teilen-Menü.

1. Ablauf öffnen, oben auf das **Teilen**-Symbol → Fenster „Ablauf teilen", nach kurzer Zeit
   „Fertig · N Seiten". **Teilen** → Teilen-Menü → in Dateien sichern, ansehen: keine Anmerkungen.
2. Noch einmal, **Meine Anmerkungen** einschalten → warten bis „Fertig" → **Teilen** → ansehen:
   Anmerkungen da, an der richtigen Stelle, auch auf der PDF-Seite.
3. Fenster schließen, wieder öffnen → der Schalter steht noch auf „an" (das Gerät merkt es sich).
4. Ein Lied öffnen, das sein PDF zeigt, Titel antippen → **Als PDF teilen** gibt es jetzt auch hier.
5. Eine Gemeinde/ein Ablauf **nur mit PDFs** (keine Akkorde): Das Teilen-Symbol im Ablauf ist da.
6. **Vorschau:** Im Fenster stehen die Seiten als kleine Blätter. Eine antippen → sie erscheint groß,
   **‹ ›** blättert, **Alle Seiten** führt zurück. **Meine Anmerkungen** umschalten → die Vorschau zeigt
   das neue PDF (mit bzw. ohne Striche).
7. **Herunterladen** → die Datei landet ohne Teilen-Menü auf dem Gerät (iPad im Browser: Dateien →
   Downloads; in der App vom Homescreen kann iOS eine Ansicht mit Teilen-Knopf zeigen). Das Fenster
   bleibt offen und zeigt „Heruntergeladen".
8. **Termin-Blatt** (E8-1b): Oben im Fenster „**Liedblätter | Termin-Blatt**“ → **Termin-Blatt** → „Termin teilen“
   wie im Dienstplaner (Dienste, Ablauf, Infos; Unterseiten; Vorschau). In ChurchTools stehen die Dienste des Termins
   oben auf dem Blatt; auf dem eigenen Server sagt die Zeile „Dienste“: „Die Dienste zeigt die Musik-App nur in
   ChurchTools.“ **Liedblätter** führt zurück.
9. Ein Ablauf **ohne Lieder** → „Teilen“ ist trotzdem da und öffnet gleich das Termin-Blatt (ohne Wahl oben).
10. **Notizen am Teil (OSN N6):** Im Lied eine Text-Notiz in einen späteren Teil setzen, eine zweite in einen Chorus
    mit **Kettenglied** („Bei jedem Chorus“). Dann **A+** (größere Schrift), sodass der Teil auf eine andere Seite rutscht,
    und **so lassen**. **Als PDF teilen** mit **Meine Anmerkungen**: Die erste Notiz steht am Teil (auf der neuen Seite),
    die zweite an **jedem** Chorus – genau wie im Liedblatt. Danach die Schrift wieder zurückstellen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/teilen/TerminTeilenFenster.tsx`, `shared/dienstplan/terminBlattDienste.ts`, `client/src/services/ctLesen.ts`, `client/src/components/TeilenFenster.tsx`, `ui/teilen/PdfSeitenVorschau.tsx`, `ui/teilen/pdfSeiten.ts`, `ui/teilen/sharePdf.ts`, `ui/teilen/shareFile.ts`, `client/src/utils/ablaufPdf.ts`, `client/src/utils/anmerkungsEbene.ts`, `client/src/utils/dokumentSeiten.ts`, `client/src/pages/Setlist.tsx`, `client/src/pages/ChordChart.tsx`, `client/src/components/SongMenu.tsx`
- **Automatisiert:** teilweise – `ablaufPdf.test.ts` (Reihenfolge, Dokument-Seiten, Ersatz/Fehlen,
  Seitenbesitzer und Ebene je Seite, Satzplan und Stempel je Lied ab Seite 0), `notizenTeilen.test.ts` (Notizen am Teil im
  PDF gegen echte Sätze), `TeilenFenster.test.tsx` (Vorgabe, Merken, veraltetes PDF, Vorschau, Großansicht, Herunterladen);
  gegen den ChurchTools-Stub durchgeklickt und das heruntergeladene PDF angesehen. Termin-Blatt (E8-1b):
  `Setlist.teilen.test.tsx` (Wahl, ohne Lieder gleich das Blatt, Dienste/Server/Fehler, Lied mit Arrangement),
  `shared/dienstplan/terminBlattDienste.test.ts` (nur vollständig sichtbare Dienste), `churchtoolsApi.terminDienste.test.ts`. Von Hand bleibt das
  Teilen-Menü auf iOS (frisches Antippen) und ein Ausdruck
- **Historie:** Anfrage BG Korntal (Teilen-Knopf fehlte ohne ChordPro), Alwin 07.10.2026 (Anmerkungen
  wählbar), Alwin 08.10.2026 (Vorschau und Herunterladen), OSN N6 22.12.2026 (Notizen am Teil im PDF)

</details>

### TF-EINST-13 · Versionen bei Liedern mit Bindestrich im Titel

**Das brauchst du:** Ein Lied mit Bindestrich im Titel (z. B. „Herr-lich") mit einer Version, an der
schon Tonart und Anmerkungen hängen – angelegt mit einer App **vor** dem Update.

**Das muss passieren:** Nach dem Update heißt die Version richtig („Akustik", nicht „lich — Akustik").
Beim ersten Öffnen ist die Version weiter gewählt, Tonart und Anmerkungen sind da – auch auf einem
zweiten Gerät.

1. Lied öffnen, auf den **Titel** tippen → unter **Version** steht der richtige Name, mit Haken.
2. Tonart und Anmerkungen ansehen – wie vor dem Update.
3. Version **umbenennen** → der Name wird nicht länger, in ChurchTools liegt genau eine Datei.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/arrangementFiles.ts`, `shared/ct/setlistKern.ts`, `shared/ct/notenblaetter.ts`, `client/src/utils/versionMigration.ts`, `client/src/pages/ChordChart.tsx`
- **Automatisiert:** weitgehend – `versionMigration.test.ts` (Erkennung, Kopien, gewählte Version),
  `setlistKern.test.ts` (`alterKey`), `ctWrite.test.ts` (Version über den alten Schlüssel gefunden).
  Von Hand: dass der Umzug VOR dem Lesen der Einstellungen läuft (erstes Öffnen) und ein zweites Gerät
- **Historie:** Durchklick 3b-2 (07.10.2026)

</details>

### TF-EINST-14 · Lied-Editor: neuer Aufbau auf iPad und Handy

**Das brauchst du:** Das Recht, Versionen anzulegen; ein iPad (oder breites Fenster) und ein Handy. Ein
Testlied ist besser als ein echtes – Versionen landen in ChurchTools.

**Das muss passieren:** Der Editor sieht aus wie ChurchTools (weißer Kopf statt blauer Leiste), und am
Text ändert sich durch den neuen Aufbau nichts.

1. Ein Lied öffnen, Titel → **Neue Version**. Oben steht ein weißer Kopf: **Abbrechen**, der Titel, darunter
   die Tonart, rechts **Speichern**.
2. **iPad:** Links die Karte **Fassung** mit Namensfeld, darunter **Akkord**, **Format** und rechts
   **Rückgängig / Wiederholen**, darunter der Text. Rechts daneben die **Vorschau** mit Transponieren.
3. **Handy:** Unter dem Kopf der Umschalter **Text | Vorschau**. Der Titel ist ganz zu lesen. Etwas tippen,
   auf **Vorschau** und zurück auf **Text** wechseln: Der Text und **Rückgängig** sind noch da.
4. Speichern, die Version erneut bearbeiten: Der Text steht genau so da wie vorher – keine Zeile mehr oder
   weniger.
5. **Dunkelmodus** einschalten und den Editor öffnen: dunkler Kopf und dunkle Karten, alles lesbar.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/lied/editor/ChordEditor.tsx`, `ui/lied/editor/ChordEditor.module.scss`, `client/src/dev/DemoEditor.tsx`
- **Automatisiert:** weitgehend – `ChordEditor.test.tsx` (breit beide Karten, schmal Umschalter und Text-Karte
  bleibt erhalten, Rückgängig in der Text-Karte), `e2e/editor-aufbau.spec.ts` (iPad- und Handy-Breite, Titel
  nicht abgeschnitten, Speichern liefert den Text Zeichen für Zeichen). Von Hand: echtes iPad/Handy mit
  Bildschirmtastatur, Dunkelmodus
- **Historie:** Neuer Lied-Editor, Scheibe L1 (22.10.2026, Entwurf C); Alwin: „zu kompliziert und zu altbacken"

</details>

### TF-EINST-15 · Lied-Editor: Akkorde als Kärtchen, Teile als Band – am echten iPad

**Das brauchst du:** Ein iPad (und gern ein Handy) mit Bildschirmtastatur, das Recht, Versionen anzulegen, und
ein Testlied. **Auf Staging nicht speichern** – Staging hängt am echten ChurchTools.

**Das muss passieren:** Im Text stehen keine Klammern mehr: Akkorde sind blaue Kärtchen, jeder Teil beginnt mit
einem grauen Band, `----` ist die Linie „Pedal hält hier“. Tippen, Löschen und Rückgängig verhalten sich rund um
ein Kärtchen so, wie man es erwartet – ein Kärtchen verschwindet immer ganz oder gar nicht.

1. Ein Lied öffnen → Version bearbeiten. Akkorde sind Kärtchen, „VERS“ / „CHORUS“ stehen als Band darüber.
2. Mit dem Finger **direkt hinter** ein Kärtchen tippen, auf der Bildschirmtastatur **Löschen**: das ganze
   Kärtchen ist weg (nicht nur ein Teil, kein Buchstabe davor). **Rückgängig** → es ist wieder da.
3. **Direkt vor** ein Kärtchen tippen und ein Wort schreiben: es steht vor dem Akkord, das Kärtchen bleibt heil.
4. Mitten in einem Wort hinter einem Kärtchen **Diktieren** und einen Satz sprechen; **Autokorrektur** ein
   Wort ersetzen lassen: Kärtchen bleiben, wo sie waren.
5. Im Ablauf einen Chorus dazu: Am Band steht „2× im Ablauf“.
6. **ChordPro-Text** antippen: der rohe Text mit `[E]` und `{comment: Vers}`; noch einmal → wieder Kärtchen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/lied/editor/ChordProInput.tsx`, `ui/lied/editor/ChordEditor.tsx`, `shared/lieder/chordpro.ts`
- **Automatisiert:** teilweise – `e2e/editor-text.spec.ts` (Kärtchen und Bänder, Rücktaste löscht den ganzen
  Akkord, Rückgängig, Tippen davor, „× im Ablauf“, rohe Ansicht; Chromium in der CI, WebKit/Mac-Safari von Hand
  am 22.10.2026 grün). **Von Hand bleibt das echte iPad**: Bildschirmtastatur, Diktieren, Autokorrektur – die
  lassen sich nicht nachbilden (Messung L0). Klappt Schritt 2 nicht, liegt im Versuchszweig `spike/editor-l0`
  ein eigener Lösch-Griff (`kaertchenLoeschen`) bereit.
- **Historie:** Neuer Lied-Editor, Scheibe L3 (22.10.2026) – vor dem Mergen von L3 am echten iPad zu prüfen

</details>

### TF-EINST-16 · Lied-Editor: Akkorde einfügen mit der Leiste – am echten iPad

**Das brauchst du:** Ein iPad mit Bildschirmtastatur, das Recht, Versionen anzulegen, und ein Testlied mit Tonart.
**Auf Staging nicht speichern** – Staging hängt am echten ChurchTools.

**Das muss passieren:** Unter der Werkzeugleiste stehen die Akkorde der Tonart (in E: E, F#m, G#m, A, B, C#m),
daneben „Im Lied“ und „Anderer Akkord“. Ein Tipp setzt den Akkord an die Cursorstelle; die Tastatur bleibt dabei
offen, und man kann direkt weiterschreiben.

1. Lied öffnen → Version bearbeiten. In den Text tippen (Tastatur geht auf), dann in der Leiste **A** antippen:
   Das Kärtchen „A“ steht an der Cursorstelle, **die Tastatur bleibt offen**, weitertippen geht dahinter.
2. **E** in der Leiste **gedrückt halten**: Es erscheinen „Varianten von E“ (Em, E7, Em7, Esus4 …), kein
   iOS-Menü (Kopieren/Nachschlagen). **Esus4** antippen → gesetzt. Nur E selbst wurde nicht gesetzt.
3. **Anderer Akkord** → `em7` eintippen → Eingabetaste: Das Fenster schließt, „Em7“ steht im Text und
   vorne unter **Im Lied**. Kein zusätzlicher Zeilenumbruch.
4. **Anderer Akkord** → G, sus4, /B antippen: Die Vorschau zeigt „Gsus4/B“; **Einfügen** ist ohne Scrollen zu
   sehen.
5. Etwas Unlesbares eintippen (`Vers`) → rot, „Einfügen“ gesperrt.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/lied/editor/AkkordLeiste.tsx`, `ui/lied/editor/AkkordFenster.tsx`, `ui/lied/editor/ChordEditor.tsx`, `shared/lieder/transpose.ts`, `shared/lieder/chordpro.ts`
- **Automatisiert:** weitgehend – `transpose.test.ts` (`tonartAkkorde`, `akkordLesen`, `akkordTeile`),
  `chordpro.test.ts` (`akkordeImText`), `AkkordLeiste.test.tsx` (Gruppen, Gedrückthalten mit Fake-Timern),
  `AkkordFenster.test.tsx`, `ChordEditor.test.tsx` (Tonart aus `{key}`), `e2e/editor-akkorde.spec.ts`
  (antippen + weitertippen, eintippen + Eingabetaste ohne Zeilenumbruch, Gedrückthalten). **Von Hand bleibt das
  echte iPad**: Tastatur bleibt offen, Gedrückthalten mit dem Finger ohne iOS-Menü.
- **Historie:** Neuer Lied-Editor, Scheibe L5-1 (22.10.2026), Entwurf Variante A; Alwin: „Akkorde einfügen ist
  noch nicht so intuitiv“

</details>

### TF-EINST-17 · Lied-Editor: Akkord-Kärtchen antippen – am echten iPad

**Das brauchst du:** Ein iPad, das Recht, Versionen anzulegen, und ein Testlied mit Akkorden. **Auf Staging nicht
speichern** – Staging hängt am echten ChurchTools.

**Das muss passieren:** Ein Tipp auf ein Akkord-Kärtchen setzt **nicht** den Cursor, sondern öffnet darunter ein
kleines Menü (‹ › Ändern Entfernen); das Kärtchen ist blau umrahmt. Die Tastatur geht dabei nicht auf und nicht zu.

1. Lied öffnen → Version bearbeiten. Mit dem Finger auf ein Kärtchen (z. B. „A“) tippen: Menü erscheint, das
   Kärtchen ist umrahmt, **kein Cursor** springt davor oder dahinter, kein iOS-Menü (Auswählen/Einsetzen).
2. Dreimal **›** antippen: Das Kärtchen wandert Buchstabe für Buchstabe nach rechts, Menü und Rahmen gehen mit.
   Steht ein anderer Akkord direkt daneben, springt es über ihn hinweg.
3. **Rückgängig** → ein Schritt zurück.
4. Kärtchen antippen → in der Leiste **C#m** antippen: Das Kärtchen wird zu C#m (kein zweiter Akkord).
5. Kärtchen antippen → **Ändern** → Art „7“ → **Übernehmen**. Kärtchen antippen → **Entfernen**.
6. Neben das Menü in den Text tippen: Menü zu, Cursor steht dort.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/lied/editor/ChordProInput.tsx`, `ui/lied/editor/AkkordMenue.tsx`, `ui/lied/editor/ChordEditor.tsx`, `shared/lieder/chordpro.ts`
- **Automatisiert:** weitgehend – `chordpro.test.ts` (`akkordVerschieben`: Nachbarzeichen, Nachbar-Akkord,
  Zeilenrand), `e2e/editor-akkord-menue.spec.ts` (schieben + Menü wandert mit + Rahmen, Rückgängig, Entfernen,
  Ändern, Leiste und „Anderer Akkord“ ersetzen, Zeilenrand gesperrt). **Von Hand bleibt das echte iPad**: Auf
  dem Touchscreen könnte iOS beim Tipp aufs Kärtchen selbst einen Cursor setzen oder die Tastatur öffnen, bevor
  der Editor den Tipp sieht – das lässt sich am Mac nicht nachstellen.
- **Historie:** Neuer Lied-Editor, Scheibe L5-2 (23.10.2026), Entwurf Variante A

</details>

### TF-EINST-18 · Lied-Editor: Schreibansicht bei offener Tastatur – am echten iPad

**Das brauchst du:** Ein iPad (quer und hochkant) und gern ein Handy, das Recht, Versionen anzulegen, ein Testlied.
**Auf Staging nicht speichern** – Staging hängt am echten ChurchTools.

**Das muss passieren:** Sobald du in den Liedtext tippst und die Tastatur aufgeht, verschwinden Ablauf, Fassung und
„ChordPro-Text“. Format, die Akkorde der Tonart, **Im Lied ▾** und Rückgängig stehen in einer Zeile über dem
Text – mit Luft zwischen den Knöpfen, nichts gequetscht. Über der Tastatur ist Platz für deutlich mehr als zwei Zeilen. Tastatur zu → alles wie vorher.

1. Lied öffnen → Version bearbeiten → in den Text tippen. Die Ansicht räumt auf, die eine Zeile passt am iPad quer
   ganz (nichts abgeschnitten).
2. **Im Lied** antippen → die übrigen Akkorde des Lieds klappen auf; einen antippen → er steht an der Cursorstelle,
   die Tastatur bleibt offen. Noch einmal **Im Lied** → zu. Unten im Menü: **Anderer Akkord** → das Fenster.
3. **Format** antippen → das Menü öffnet, die Tastatur bleibt offen; „Weiterschalt-Punkt“ wählen.
4. Ein Akkord-Kärtchen **direkt über der Tastatur** antippen: Das Menü klappt **nach oben** auf, nicht unter die
   Tastatur.
5. Tastatur schließen (Taste unten rechts): Ablauf und Fassung sind wieder da. Ins Feld **Fassung** tippen:
   Die Ansicht bleibt, wie sie ist (nur der Liedtext löst die Schreibansicht aus).
6. Mit angesteckter Hardware-Tastatur: keine Schreibansicht (es ist ja Platz).
7. **Mehrmals hintereinander** (Tastatur zu, wieder in den Text tippen; auch nach Drehen des iPads und nach „Im
   Lied“/„Einfügen“): Die eine Zeile kommt **jedes Mal** – nicht nur manchmal.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/lied/editor/ChordEditor.tsx`, `ui/lied/editor/AkkordLeiste.tsx`, `ui/lied/editor/AkkordMenue.tsx`, `ui/lied/editor/ChordProInput.tsx`, `ui/fenster/useTastaturOffen.ts`
- **Automatisiert:** weitgehend – `useTastaturOffen.test.tsx` (Formel, Schwelle für die Hardware-Tastatur-Leiste),
  `e2e/editor-schreiben.spec.ts` mit nachgestellter Tastatur (`visualViewport` schrumpft): Ablauf/Fassung weg, eine
  Zeile, Platz für den Text, „Im Lied“ auf/zu/einfügen, Menü klappt über das Kärtchen, iOS verkleinert das
  Fenster statt die Tastatur darüberzulegen, kurzer Fokusverlust, Tastatur für die Fassung, am Handy eine Zeile
  zum Wischen statt Umbruch. **Von Hand bleibt das echte
  iPad**: ob Format/Rückgängig/„Im Lied“ die Tastatur wirklich offen lassen, Hardware-Tastatur.
- **Historie:** Alwin am iPad, 23.10.2026 („das Bearbeitungsfenster ist bei aufgeklappter Tastatur deutlich zu
  klein“), Entwurf A mit „Im Lied“ als Ausklappmenü; Lied-Editor L5-3. Nachtest am selben Abend: „manchmal
  funktioniert's mit der einen Zeile, manchmal nicht“ → gegen die eingefrorene App-Höhe messen, Ansicht bis
  Tastatur-zu halten

</details>

### TF-EINST-19 · Lied-Editor: Liedinfo aus ChurchTools – speichern und umräumen

**Das brauchst du:** Die **Test-Instanz** (hier wird gespeichert – nicht Staging, das hängt am echten ChurchTools),
das Recht, Lieder zu bearbeiten, und ein Testlied, dessen Notenblatt oben `{title}`, `{artist}`, `{tempo}` trägt –
z. B. frisch aus SongSelect geholt.

**Das muss passieren:** Die Liedinfo zeigt die Werte aus ChurchTools. Wo das Notenblatt etwas anderes sagt, steht es
am Feld mit „übernehmen“. Nach dem Speichern stehen die Werte in ChurchTools (Stammdaten-Blatt, Arrangement), die
Kopfzeilen sind aus dem Notenblatt verschwunden, `{key}` ist noch da.

1. Lied öffnen → Version bearbeiten. Im Text stehen **keine** `{title}`/`{artist}`-Zeilen; „ChordPro-Text“ zeigt sie.
2. Rechts **Liedinfo**: Titel, Autor, Tonart, Tempo, Takt, CCLI, Copyright. Bei einem abweichenden Autor:
   „Im Notenblatt steht: …“ → **übernehmen**.
3. Tempo ändern → **Vorschau**: Der Kopf zeigt das neue Tempo.
4. **Speichern**. Danach: Lied-Menü → Bearbeiten › **Lied und Arrangements …** zeigt den neuen Autor; das Arrangement das neue Tempo.
   „ChordPro-Text“ im Editor: keine `{title}`/`{artist}`/`{tempo}`-Zeilen mehr, `{key}` steht noch da.
5. **Ohne Recht** (Person ohne Lied-Bearbeiten): Liedinfo nur zum Ansehen, Kopfzeilen im Text sichtbar; Speichern
   lässt sie im Notenblatt.
6. **Neues Lied mit SongSelect-Notenblatt**: Danach hat das Lied in ChurchTools Tempo und Takt (wenn vorher leer),
   im Notenblatt fehlen die Kopfzeilen bis auf `{key}`.
7. **Tonart umstellen (#1235):** Liedinfo › Tonart antippen → Fenster „Tonart wählen“ (wie beim Transponieren, seit
   18.12.2026 statt Eintippen) → F → Frage
   „Akkorde nach F transponieren?“ (blauer Knopf). **Transponieren:** Alle Akkorde und `{key}` stehen sofort in F (in
   b-Tonarten mit b, wie die Akkord-Leiste: „Bb“ statt „A#“), der Kopf sagt „Tonart F“, Rückgängig nimmt es zurück.
   **Nur Tonart:** Der Text bleibt in E. Für denselben Wert wird nicht noch einmal gefragt. Speichern → das Liedblatt
   zeigt die Akkorde in F, ohne erst „Transponieren“ zu tippen – beim Original wie bei einer eigenen Version, am Rechner
   und am Handy (Reiter „Infos“).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/lieder/transpose.ts`, `client/src/hooks/useChartEditor.ts`, `client/src/components/OriginalNotenblatt.tsx`, `shared/ct/liedinfo.ts`, `shared/ct/liedinfoImport.ts`, `shared/ct/songselect.ts`, `ui/lied/liedinfoFormular.ts`, `ui/lied/useLiedinfoQuelle.ts`, `ui/lied/editor/LiedinfoKarte.tsx`, `ui/lied/editor/ChordEditor.tsx`, `ui/lied/editor/ChordProInput.tsx`
- **Automatisiert:** weitgehend – `liedinfo.test.ts` (Felder, zwei `{artist}`, Vergleich, Entfernen nur mit Wert,
  Grammatik = Ausblenden), `liedinfoFormular.test.ts` (Start, Vorbelegen, Änderung, Speichern: Erfolg, Feld trotz
  Speichern leer, Fehler, ohne Recht, nichts geändert), `LiedinfoKarte.test.tsx`, `ChordEditor.test.tsx` (Fehler →
  kein Speichern), `liedinfoImport.test.ts` (füllen, nie überschreiben, frisch nachlesen, Ablehnung),
  `ctSongSelect.test.ts`, `e2e/editor-liedinfo.spec.ts`; Tonart umstellen (#1235): `transpose.test.ts`
  (`inTonartUmschreiben`), `ChordEditor.test.tsx` (Frage, Transponieren, Nur Tonart), `useChartEditor.test.ts` und
  `EditSongSheet.test.tsx` (Blatt übernimmt die Tonart). **Von Hand bleibt** der Weg gegen das echte ChurchTools
  (Test-Instanz): Rechte, Arrangement-Tempo, Erweiterung.
- **Historie:** Lied-Editor L4 (23.10.2026); Entscheidungen Alwin: bis zum Speichern bleibt alles wie heute,
  Hinweis am Feld, ein „Speichern“, SongSelect füllt leere Felder; #1235 (Alwin 02.12.2026): beim Umstellen der
  Tonart erst nachfragen, auch bei Versionen

</details>

### TF-EINST-20 · Lied-Editor: Menü „Einfügen“, Tonart- und Ende-Zeilen ausgeblendet

**Das brauchst du:** Ein Lied mit `{start_of_verse}` … `{end_of_verse}` und `{key}`-Zeile (z. B. das „L4-Testlied“ der
Test-Instanz), das Recht, Lieder zu bearbeiten; iPad quer und Handy.

**Das muss passieren:** Statt „Format“ gibt es **Einfügen**: oben die Teile (auch mit eigenem Namen), darunter der
Pedal-Halt, der Abschnitt **Liedinfo** (Titel, Interpret, Tonart, Tempo, Takt, CCLI, Copyright – alles, was das alte
Format-Menü hatte) und abgesetzt „Nur für andere Programme“. Im Text sind weder `{key}` noch `{end_of_…}` zu sehen; im
„ChordPro-Text“ stehen beide noch da.

1. Version bearbeiten: Über dem ersten Teil steht keine `{key: …}`-Zeile, unter den Teilen kein `{end_of_verse}`.
   **ChordPro-Text** → beide sind da.
2. Cursor **mitten** in eine Zeile, **Einfügen → Refrain**: Ein Band „Refrain“ erscheint **unter** dieser Zeile (sie
   wird nicht geteilt), der Cursor steht in der leeren Zeile darunter – lostippen.
3. **Einfügen → Vers**: Das Band heißt „Vers 2“ (gibt es schon „Vers 1“ und „Vers 3“: „Vers 4“).
4. **Einfügen → Pedal-Halt**: Linie „Pedal hält hier“ an der Cursorstelle.
5. **Einfügen → Kapo**: `{capo: }` mit dem Cursor vor der Klammer; der Hinweis im Menü sagt, dass es in der App
   nichts bewirkt.
6. Mit offener Tastatur (Schreibansicht): **Einfügen** steht in der einen Zeile, das Menü lässt sich öffnen, ohne
   dass die Tastatur zugeht.
7. Speichern → Vorschau und Blatt zeigen die neuen Teile in der richtigen Reihenfolge.
8. **Einfügen → Eigener Name …** → „Tag“ eintippen → **Hinzufügen**: Band „Tag“ unter der Cursor-Zeile.
9. **Einfügen → Tempo (BPM)**: Rechts öffnet sich die **Liedinfo**, im Feld Tempo blinkt der Cursor (Handy: Reiter
   „Infos“). Beim Original-Notenblatt (ohne Liedinfo) kommt stattdessen `{tempo: }` in den Text.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/lied/editor/EinfuegenMenue.tsx`, `shared/lieder/einfuegen.ts`, `ui/lied/editor/ChordEditor.tsx`, `ui/lied/editor/ChordProInput.tsx`, `shared/lieder/chordpro.ts`, `shared/ct/liedinfo.ts`
- **Automatisiert:** weitgehend – `chordpro.test.ts` (`neuerTeilName`, `ENDE_ZEILE` = Regel des Blatts),
  `liedinfo.test.ts` (`TONART_ZEILE`, `{key}` bleibt beim Speichern), `EinfuegenMenue.test.tsx` (alle Kopfangaben da,
  gegen `LIEDINFO_FELDER` geprüft; eigener Name), `ChordEditor.test.tsx`, `e2e/editor-einfuegen.spec.ts` (hinter der Zeile,
  Nummerieren, Pedal-Halt, Ende-Marken, Kapo, eigener Name, Kopfangabe mit/ohne Liedinfo, Handy), `e2e/editor-liedinfo.spec.ts` (`{key}` ausgeblendet),
  `e2e/editor-schreiben.spec.ts` (eine Zeile). **Von Hand bleibt** die Bedienung am echten iPad (Tastatur bleibt offen).
- **Historie:** Lied-Editor L6 (24.10.2026); Entscheidungen Alwin: Variante B (ein Menü „Einfügen“), seltene
  Angaben unter „Nur für andere Programme“, `{key}` und Ende-Marken ausblenden

</details>

### TF-EINST-21 · Lied-Menü als Fenster mit Unterseiten

**Das brauchst du:** Ein Lied mit einer zweiten Version oder einem zweiten Arrangement und einem PDF, das Recht, Lieder
zu bearbeiten; Handy hochkant und iPad. Ein zweites Konto ohne dieses Recht.

**Das muss passieren:** Das gewählte Lied in der Leiste noch einmal antippen → ein Fenster **in der Mitte**, egal
welches Lied gewählt ist (vorher klappte es unter dem Lied auf und wanderte mit). Oben der Liedtitel, darunter seit
OS5 (18.12.2026) die Kacheln **Tonart** · **Kapo** · **Arrangement**, die Ablauf-Kürzel (Mehr ›), **Anzeige** (Akkorde &
Text · Nur Text · jede Datei) und unten **Als PDF teilen** und **Bearbeiten ›** („Notenblatt bearbeiten“ · „Eigene
Version anlegen“ · „Dateien verwalten“ · „Lied und Arrangements …“, seit #1231). Kacheln, Kürzel und Abschnitte prüft
TF-CHART-27.

1. **Bearbeiten ›** → Unterseite mit „‹“ vor dem Titel; **‹** führt zurück, das Fenster bleibt offen.
2. Kachel **Tonart** → das Fenster schließt, die Tonart-Auswahl öffnet (ebenfalls in der Mitte).
3. Kachel **Arrangement** → ein anderes Arrangement bzw. eine andere Version wählen → das Blatt wechselt, das Fenster
   ist zu; beim nächsten Öffnen steht die Wahl in der Kachel.
4. Unter **Anzeige** das PDF wählen → das PDF wird gezeigt; beim nächsten Öffnen ist es in der Reihe gewählt.
5. Beim PDF: Die Tonart-Kachel ist nur eine Anzeige (ein PDF lässt sich nicht transponieren), **Kapo** bleibt
   antippbar, die Ablauf-Kürzel fehlen, die Arrangement-Kachel nennt keine Version, unter **Bearbeiten ›** stehen nur
   „Dateien verwalten“ und „Lied und Arrangements …“ (kein Editor).
6. Beim Original: **Eigene Version anlegen** → der Editor öffnet für eine neue Fassung. Bei einer benannten Version
   heißt der Eintrag **Version bearbeiten**, rechts ihr Name. **Notenblatt bearbeiten** (Untertitel „Text des
   Liedes“) öffnet immer das **Original** des gezeigten Arrangements – auch wenn gerade eine eigene Version gezeigt wird
   (#1231). „Lied und Arrangements …“ trägt den Untertitel „Name, Tonart, Autor, CCLI“.
7. **Ohne** Bearbeitungsrecht: kein **Bearbeiten ›**, „Als PDF teilen“ bleibt.
8. Daneben tippen und X schließen, ohne etwas zu ändern. Unten steht kein „Schließen“ (seit 02.11.2026).
9. Aus dem Lied-Menü **Tonart**, **Kapo**, **Dateien verwalten** und **Lied und Arrangements …** öffnen:
   Jedes Fenster hat „‹“ vor dem Titel → zurück ins Lied-Menü, und zwar dorthin, wo man war (Tonart/Kapo → Übersicht,
   Dateien/Lied und Arrangements → „Bearbeiten“, „Ablauf ändern …“ → Seite Ablauf); das X schließt ganz. Neu geöffnet
   beginnt das Menü wieder auf der Übersicht. **Abschnitte transponieren**
   (aus „Tonart wählen“) führt mit „‹“ zurück zu „Tonart wählen“. In „Stammdaten“ ein Arrangement
   öffnen → „‹“ und „Abbrechen“ führen zurück zu den Stammdaten, das X schließt beide. In „Dateien verwalten“ beim
   Stift einer Version steht unter dem Feld „Datei in ChurchTools: …“ mit dem künftigen Dateinamen.
10. Liederheft › **Neues Lied** → „Selbst eintippen“ → im Formular führt „‹“ zurück zur Suche.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/SongMenu.tsx`, `client/src/components/SongMenu.module.scss`, `ui/fenster/Sheet.tsx`, `client/src/components/ChartOverlays.tsx`, `client/src/components/EditSongSheet.tsx`, `client/src/components/ArrangementSheet.tsx`, `client/src/components/DateiUmbenennenFenster.tsx`, `client/src/pages/ChordChart.tsx`, `client/src/pages/AllSongs.tsx`
- **Automatisiert:** weitgehend – `SongMenu.test.tsx` (Gruppen der Übersicht, „Notenblatt bearbeiten“, „Eigene Version
  anlegen“/„Version bearbeiten“ samt Wert,
  Unterseite hin und zurück ohne Schließen, Unterseite mit einem Punkt entfällt, Dokument-Wert, jede Auswahl schließt, Arrangement/Version/Dateien auf ihren
  Unterseiten), `SongMenu.order.test.tsx` (erst schließen, dann handeln), `ui/fenster/Sheet.test.tsx` („‹“),
  `e2e/chart-arrangement-wechsel.spec.ts` (Arrangement über Version ›), `ChartOverlays.zurueck.test.tsx`,
  `EditSongSheet.test.tsx`, `DateiUmbenennenFenster.test.tsx` und `e2e/fenster-zurueck.spec.ts` (Punkte 8–10). **Von
  Hand bleibt** der Blick am echten Gerät.
- **Historie:** Alwin am iPhone 29.10.2026 („an verschiedenen Positionen runterklappt … Untermenüs“); entschieden
  Variante 1 (Fenster) mit der Aufteilung aus Variante 2; Gruppe „Bearbeiten“ nach dem ersten Blick am iPhone (Editor
  unter „Lied ›“ nicht gefunden), das Wort „Version“ bleibt; #1231 (Alwin 02.12.2026, Entwurf A): eigener Eintrag
  „Notenblatt bearbeiten“, „Stammdaten …“ → „Lied und Arrangements …“

</details>

### TF-EINST-22 · Lied-Editor: „Nur Text“ – Text und Zeilen ohne Akkorde bearbeiten

**Das brauchst du:** Ein Lied mit Akkorden, das Recht, Lieder zu bearbeiten; iPhone (installierte App) und iPad.

**Das muss passieren:** In der Werkzeugleiste des Editors steht vorn der Umschalter **„Akkorde & Text | Nur Text“**.
Bei **Nur Text** verschwinden die Akkord-Kärtchen und die Akkord-Leiste, die Teile bleiben als Band. Gespeichert wird
trotzdem mit allen Akkorden.

1. **Nur Text** → nur noch Text, keine Kärtchen. **Akkorde & Text** → alles wieder da.
2. Bei Nur Text mitten in einer Zeile **Enter** → die Zeile bricht um; mit „Akkorde & Text“ nachsehen: Die Akkorde
   stehen weiter über ihren Wörtern.
3. Ein Wort korrigieren (Buchstaben mit der **Rücktaste** löschen und neu tippen), über dem ein Akkord stand → der
   Akkord ist danach noch da.
4. Ein ganzes Wort samt Akkord **markieren und löschen** → der Akkord ist mit weg (so entschieden).
5. Ein Lied aus SongSelect (Akkorde mit vielen Leerzeichen ausgerichtet): Bei Nur Text stehen die Zeilen dicht
   untereinander, **keine leeren Zwischenzeilen** (30.10.2026 am iPhone gefunden).
6. Speichern → im Blatt stehen Text und Akkorde wie erwartet.
7. Am Handy: Umschalter, „Einfügen“ und „ChordPro-Text“ sind gleich hoch; „Akkorde & Text“ bricht nicht um.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/lied/editor/ChordEditor.tsx`, `ui/lied/editor/ChordProInput.tsx`, `ui/lied/editor/ChordEditor.module.scss`
- **Automatisiert:** weitgehend – `e2e/editor-nur-text.spec.ts` (Ausblenden und zurück samt unverändertem Speichern,
  Rücktaste und Entf neben einem unsichtbaren Akkord, markiertes Wort samt Akkord, Enter, Leerzeichen-Schwanz am
  Zeilenende unsichtbar und erhalten). **Von Hand bleibt** die
  Bildschirmtastatur am echten iPhone/iPad (Rücktaste dort über die Eingabe des Systems).
- **Historie:** Alwin am iPhone 29.10.2026; Entwurf Variante B (Umschalter wie im Lied-Menü), Löschen: „Akkord geht
  mit“

</details>

### TF-EINST-23 · Akkordblatt (PDF) aus CCLI SongSelect holen

**Das brauchst du:** Ein Lied mit **CCLI-Nummer** und einer Tonart am Arrangement, eine Gemeinde mit aktiver
SongSelect-Integration, ein Konto mit den Rechten „CCLI nutzen" und „Liedkategorie bearbeiten". **Achtung: Der Abruf wird
bei CCLI vermerkt** – am besten am Test-Lied „Treu" und danach die PDFs in ChurchTools wieder löschen.

**Das muss passieren:** In „Dateien verwalten" steht unter „Notenblatt aus SongSelect holen …" der Knopf
**„Akkordblatt (PDF) aus SongSelect holen …"** – auch dann, wenn schon ein Notenblatt da ist. Das PDF kommt
**zusätzlich**, nichts wird ersetzt oder gelöscht.

1. **Dateien verwalten** → **Akkordblatt (PDF) aus SongSelect holen …** → das Fenster „Akkordblatt aus SongSelect" zeigt
   „„Titel" · CCLI Nummer", die **Tonart** (vorbelegt mit „E (Tonart des Arrangements)" bzw. dem Vorschlag von CCLI, sonst
   „Tonart wählen …" und **Holen** ist gesperrt), den Umschalter **Einspaltig | Zweispaltig** (Standard einspaltig) und den
   Hinweis „Das PDF kommt zusätzlich in „…". Vorhandene Dateien bleiben."
2. Bei einem Moll-Arrangement (z. B. Am) werden nur Moll-Tonarten angeboten.
3. **Holen** (einspaltig) → „Wird geholt …", dann die Meldung „Akkordblatt aus SongSelect geholt.", das Fenster schließt, in
   der Liste steht **„Titel - Tonart.pdf"**. Öffnen: Akkorde über dem Text, einspaltig, in der gewählten Tonart.
4. Dasselbe **zweispaltig** → die Datei heißt **„Titel - Tonart (zweispaltig).pdf"**, die einspaltige bleibt daneben.
5. **Dieselbe Tonart noch einmal holen** → im Fenster steht „Das Akkordblatt in … gibt es hier schon – zum Neuholen erst die
   vorhandene Datei löschen." Das Fenster bleibt offen, es wurde **nichts** geholt (in ChurchTools gibt es keine zweite
   gleichnamige Datei). Eine andere Tonart geht.
6. **Ohne CCLI-Nummer** am Lied oder ohne Lizenz erscheint der Knopf nicht.
7. **In ChurchTools nachsehen:** die PDFs liegen im Arrangement, das Notenblatt (`.chordpro`) und die Versionen sind unberührt.
   Die Test-PDFs am Ende löschen.

Erscheint nach dem Holen **keine** Datei, obwohl Erfolg gemeldet wurde, oder bleibt eine zweispaltige Datei ohne den Zusatz
„(zweispaltig)" liegen: **melden.**

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Warum:** schreibt in ChurchTools und wird bei CCLI vermerkt
- **Betrifft:** `shared/ct/songselect.ts`, `server/src/services/setlistBuilder.ts`, `server/src/controllers/songSelectController.ts`, `client/src/components/AkkordblattFenster.tsx`, `client/src/components/ArrangementFilesSheet.tsx`, `client/src/components/DateiFenster.tsx`, `client/src/hooks/useArrangementDateien.ts`
- **Automatisiert:** weitgehend – `shared/ct/songselect.test.ts` (ein-/zweispaltig, Umbenennen, „gibt es schon" ohne Abruf, CCLI-Nummer,
  Tonart), `arrangementFileVerwaltung.test.ts` (Server-Anschluss), `songSelectController.akkordblatt.test.ts` (Eingabe),
  `AkkordblattFenster.test.tsx`, `DateiFenster.test.tsx`, `useArrangementDateien.test.tsx`. Von Hand bleiben das echte PDF
  (Spalten, Akkorde, Tonart) und der Blick nach ChurchTools.
- **Historie:** #1223 (Entwurf Alwin 02.12.2026), `files/ccli` #1239

</details>

### TF-EINST-24 · Versionen in der Liste umbenennen und löschen („⋯“)

**Das brauchst du:** Ein Lied mit mindestens zwei eigenen Versionen (z. B. „Akustik“ und „Live“), Recht zum Bearbeiten
der Lieder. Am besten am Test-Lied „Treu“ – Umbenennen und Löschen schreiben in ChurchTools.

**Das muss passieren:** Jede eigene Version hat in der Versionsliste rechts ein **„⋯“** mit **„Umbenennen …“** und
**„Löschen …“** – auch, wenn gerade eine andere Version oder das Original gezeigt wird. Das **Original** hat keins. Unter
der Liste steht keine Zeile „„…“ löschen“ mehr.

1. Das **Original** zeigen. Lied-Menü › Kachel **Arrangement/Version** → bei „Akustik“ und „Live“ steht ein „⋯“, beim
   Original nicht.
2. Bei „Live“ auf **„⋯“** tippen: ein kleines Fenster „„Live““ mit **Umbenennen …** und **Löschen …**. Die Version wird
   dabei **nicht** gewählt.
3. **Umbenennen …** → Fenster „Version umbenennen“ mit „Live“ im Feld (ohne Dateinamen – den bildet ChurchTools). In „Live 2“
   ändern → **Umbenennen** → Meldung „Version heißt jetzt „Live 2"“. Das Blatt zeigt weiter das **Original**.
4. **„‹“** im Fenster „Version umbenennen“ (statt Umbenennen) führt zurück auf die Versionsliste.
5. Die gezeigte Version umbenennen („Akustik“ zeigen, dann bei „Akustik“ **⋯ › Umbenennen …**): Das Blatt bleibt auf
   ihr – Tonart, Aussehen und deine Anmerkungen sind unter dem neuen Namen da.
6. **Löschen …** bei einer **nicht** gezeigten Version → Rückfrage nennt ihren Namen → **Löschen**: Sie ist aus der Liste
   weg, das Blatt bleibt auf der gezeigten Version.
7. **Löschen …** bei der **gezeigten** Version → danach zeigt das Blatt das Original.
8. Ohne Recht zum Bearbeiten: kein „⋯“, kein „Neue Version…“.
9. In ChurchTools nachsehen: Die Datei der umbenannten Version heißt „Titel — Live 2 (App).chordpro“, die gelöschte ist
   weg, das Original unberührt.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Warum:** schreibt in ChurchTools; Löschen ist endgültig
- **Betrifft:** `client/src/components/SongMenu.tsx`, `client/src/components/DateiUmbenennenFenster.tsx`, `client/src/hooks/useChartEditor.ts`, `client/src/services/versionUmbenannt.ts`, `client/src/pages/ChordChart.tsx`
- **Automatisiert:** weitgehend – `SongMenu.test.tsx` („⋯“ je Version, nicht beim Original, meldet DIESE Version, erst
  schließen), `useChartEditor.test.ts` (fremde/gezeigte Version löschen und umbenennen), `DateiUmbenennenFenster.test.tsx`
  (Version ohne Dateieintrag), `useArrangementDateien.test.tsx` (derselbe Kern). Von Hand bleiben der Blick nach
  ChurchTools und das Aussehen am Handy.
- **Historie:** Alwin 21.12.2026 („direkt löschbar, nicht erst nach dem Auswählen“, Variante „⋯-Menü je Zeile“, dazu
  Umbenennen)

</details>

### TF-EINST-25 · Eigene Einträge im Ablauf („Zwischenspiel“)

**Das brauchst du:** Ein Lied mit Akkorden, Recht zum Bearbeiten der Lieder. Am besten das Test-Lied „Treu“ –
Speichern schreibt in ChurchTools.

**Das muss passieren:** Im Ablauf lässt sich etwas eintragen, das es im Liedtext nicht gibt. Es steht überall schräg an
seiner Stelle. Im Blatt selbst steht es nur, wenn der Schalter **„Eigene Einträge auch im Blatt“** an ist und das Lied
**„Wie gesungen“** gezeigt wird.

1. Lied-Menü › **Ablauf** › **Ablauf ändern …** › **Eigener Eintrag …** → ein Feld mit „Zwischenspiel“ → **Hinzufügen**
   → am Ende steht ein schräges, gestricheltes Kärtchen „Zwischenspiel · nicht im Text“. Am Griff zwischen zwei Teile
   ziehen → speichern.
2. **Eigener Eintrag …** und den Namen eines Teils eintippen (z. B. „Chorus“ oder „C“) → das Feld sagt, für welchen Teil
   das steht, **Hinzufügen** ist gesperrt. Ein Komma im Namen wird beim Hinzufügen zum Leerzeichen.
   Solange das Feld offen ist, ist **Speichern** gesperrt (**Doch nicht** schließt es ohne Eintrag).
3. Kopf des Blatts mit **Mit Ablaufhinweis**: „Zwischenspiel“ steht schräg an seiner Stelle – mit **Kürzel** und
   **Groß** als „Zw“. Der Liedtext darunter ist **nicht** verrutscht, deine Anmerkungen sitzen wie vorher.
4. Lied-Menü: In der Kürzel-Leiste ist der eigene Eintrag schräg und gestrichelt. Bei **Scrollen** springt ein Tipp auf
   einen Teil dorthin, ein Tipp auf den eigenen Eintrag tut nichts.
5. Lied-Menü › **Ablauf**: Ohne „Wie gesungen“ ist **Eigene Einträge auch im Blatt** gesperrt und sagt „Geht nur mit
   „Wie gesungen““. **Wie gesungen** wählen, Schalter an → im Blatt steht eine schmale Zeile „Zwischenspiel“ zwischen
   den Teilen – beim **Blättern**, beim **Scrollen** und in **Als PDF teilen**.
6. Vorher an einen Teil unterhalb der Zeile eine Notiz und einen Strich setzen, dann den Schalter aus und an → beide
   bleiben an ihrem Teil.
7. **Einstellungen › Liedblatt**: derselbe Schalter steht unter „Eigener Ablauf eines Lieds“. Auf einem zweiten Gerät ist er nach kurzer Zeit
   genauso gestellt.
8. Alle Teile entfernen, sodass nur „Zwischenspiel“ bleibt → die Karte sagt, dass das Blatt das Lied wie im Text zeigt.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Warum:** verschiebt mit dem Schalter den Satz des Blatts – Anmerkungen müssen mitwandern
- **Betrifft:** `shared/lieder/chordpro.ts`, `shared/lieder/ablaufKuerzel.ts`, `ui/lied/chordPdf.ts`, `ui/lied/rollenAbbildung.ts`, `ui/lied/KuerzelLeiste.tsx`, `ui/lied/editor/AblaufKarte.tsx`, `client/src/utils/eigenerAblauf.ts`, `client/src/utils/teilFuerTeil.ts`, `client/src/components/SongMenu.tsx`, `client/src/pages/Settings.tsx`
- **Automatisiert:** weitgehend – `e2e/editor-ablauf.spec.ts` (eintragen, speichern), `eigeneEintraege.test.ts` (Kopf ohne Verrutschen, schmale Zeile auf A4 und Rolle,
  Notizen wandern mit), `chordpro.test.ts` (Reihenfolge, Namen, Hin- und Rückweg), `AblaufKarte.test.tsx` (Feld),
  `ablaufChips.test.ts`, `eigenerAblauf.test.ts`, `chartPdfOptions.test.ts`, `SongMenu.test.tsx` (Schalter, Sperre). Von
  Hand bleiben das Aussehen am iPad und Handy, der Strich und der Blick auf ein zweites Gerät.
- **Historie:** Wunsch Alwin 24.12.2026 („Vers, Chorus, Vers, Chorus, Zwischenspiel, Chorus“)

</details>

### TF-EINST-26 · Lied-Editor: Tonart im Kopf der Vorschau beim Transponieren

**Das brauchst du:** Recht zum Bearbeiten der Lieder. Ein Lied mit `{key}`-Zeile, am besten das Test-Lied „Treu“ –
nichts speichern.

**Das muss passieren:** Die Vorschau im Editor zeigt beim Transponieren die neue Tonart und in Klammern die alte. Das
Liedblatt selbst bleibt, wie es war.

1. Lied im Editor öffnen (**Neue Version** oder **Notenblatt bearbeiten**), Vorschau ansehen: Im Kopf steht nur
   „Tonart G“ (bzw. die Tonart des Lieds).
2. Bei **Transponieren** zweimal **+** → Kopf: „Tonart A (Original G)“, die Akkorde darunter in A.
3. Zurück auf **±0** → wieder nur „Tonart G“. Ein Lied in Bb zeigt bei ±0 „Bb“, nicht „A#“.
4. Zweimal **−** → „Tonart F (Original G)“, einmal **+** → „Tonart Ab (Original G)“ mit Ab, Db, Eb. Ein Moll-Lied in Am, zweimal **+** → „Tonart Bm (Original Am)“.
5. iPad hochkant und Handy, Lied mit langem Autor, Takt und Tempo: Die Zeile wird etwas kleiner, der Autor bleibt
   lesbar (erst bei sehr langen Namenslisten endet er mit „…“).
6. **Abbrechen** (ohne zu speichern), Lied-Menü › Tonart umstellen → auf dem Liedblatt und in **Als PDF teilen** steht
   nur die Tonart, ohne „(Original …)“.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/lied/editor/PdfPreview.tsx`, `ui/lied/chordPdf.ts`
- **Automatisiert:** weitgehend – `PdfPreview.test.tsx`, `chordPdf.test.ts`, `chartPdfOptions.test.ts`; von Hand bleibt der Blick am iPad und Handy
- **Historie:** Wunsch Alwin 26.12.2026 (E16h der Store-App)

</details>

### TF-EINST-27 · Lied-Editor: Rückgängig und Wiederholen auch bei schmaler Text-Karte

**Das brauchst du:** Recht zum Bearbeiten der Lieder, iPad und Handy oder ein schmales Browserfenster – nichts
speichern.

**Das muss passieren:** Die beiden Pfeile ↶ ↷ sind immer ganz zu sehen und antippbar. Reicht der Platz nicht, stehen
sie in einer zweiten Zeile.

1. Lied im Editor öffnen, iPad **hochkant** (Text und Vorschau nebeneinander) → beide Pfeile liegen ganz in der
   Text-Karte.
2. Ein Zeichen tippen, Tastatur schließen, **↶** und **↷** antippen → das Zeichen verschwindet und kommt wieder.
3. **Nur Text** und **ChordPro-Text** umschalten → Pfeile bleiben sichtbar.
4. **Einfügen** öffnen → das Menü ist vollständig zu sehen.
5. Am Computer das Fenster auf etwa 500 px Breite ziehen → wie oben.
6. Am iPad in den Text tippen (Tastatur offen) → Einfügen, Akkorde und Pfeile stehen in **einer** Zeile.
7. **Abbrechen** (ohne zu speichern).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/lied/editor/ChordEditor.module.scss`
- **Automatisiert:** `e2e/editor-werkzeugleiste.spec.ts`, `e2e/editor-schreiben.spec.ts` (Chromium); von Hand bleibt Safari am iPad
- **Historie:** Meldung Alwin 28.12.2026 (Pfeile abgeschnitten, iPad und schmales Fenster)

</details>

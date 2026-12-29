# ChurchTools-Erweiterung

Dieselbe App, als Erweiterung direkt in ChurchTools (Plan: `docs/entwicklung/plan-extension.md`).
Getestet wird in der **Test-Instanz**, nie in der Live-Instanz der Gemeinde. Das Paket baut
`npm run build:extension -w client` (mit `VITE_KEY` = Kürzel des Moduls); hochladen unter
**Administration → Erweiterungen → Stift beim Modul → ZIP-Datei**.

### TF-EXT-01 · Erweiterung öffnen, Ablauf und Liedblatt ansehen

**Das brauchst du:** In der Test-Instanz ein Modul (z. B. „Musik App (Test)", Kürzel
`musik-app-test`) mit dem aktuellen Paket, einen Gottesdienst mit Ablauf und ein Lied mit
ChordPro-Datei.

**Das muss passieren:** Du bist ohne eigene Anmeldung drin. Termine, Ablauf und Liedblatt erscheinen
**unter** der ChurchTools-Leiste – kein Fenster rutscht darunter. Das Liedblatt zeigt Akkorde und Text
(es bleibt nicht bei „Lieder werden vorbereitet…" hängen).

1. In ChurchTools im Menü auf **Musik App (Test)** tippen.
2. Bei **Termine** einen Gottesdienst öffnen (alte Termine: **Vergangene** → **Mehr laden**).
3. Ein Lied im Ablauf antippen – das Liedblatt erscheint.
4. Unten auf **Lieder**: Die Liste zeigt die Lieder der Gemeinde. Beim Stift an einem Lied öffnet sich
   ein Fenster – es beginnt unter der ChurchTools-Leiste, die nicht abgedunkelt wird.
5. Unten auf **Einstellungen**: Oben steht der Name der Gemeinde aus ChurchTools.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/services/ctLesen.ts`, `client/src/services/ctRuntime.ts`, `ui/ct/verbindung.ts`, `client/src/services/modus.ts`, `ui/teilen/pdfSetup.ts`, `ui/teilen/pdfWorkerDatei.ts`, `ui/erweiterung/viteErweiterung.ts`, `client/src/styles/main.scss`, `client/vite.config.ts`, `ui/erweiterung/cssBereich.ts`, `shared/ct/setlistKern.ts`
- **Automatisiert:** teilweise – `ctLesen.test.ts` und `ctRuntime.test.ts` gegen ein nachgebautes
  ChurchTools; was nur in der echten Einbettung auffällt (CSP, `<base href>`, Kopf verworfen, Leiste
  von 56 px), prüft nur dieser Fall
- **Historie:** #335 (Durchklick 07.10.2026: blob-Worker von der CSP blockiert, Vollbild-Fenster unter
  der Leiste – beides behoben)

</details>

### TF-EXT-02 · Anmerkungen wandern über ChurchTools auf ein anderes Gerät

**Das brauchst du:** TF-EXT-01 auf zwei Geräten (oder zwei Browsern) mit demselben Konto.

**Das muss passieren:** Was du auf Gerät A malst, siehst du auf Gerät B nach dem Öffnen desselben
Lieds. In ChurchTools hängt an deiner Person unter **Anhänge** je bemalter Seite **ein** Bild
`musikapp_….png` und **eine** Datei `musikapp_daten.json` – auch nach mehrmaligem Ändern nicht mehr.

1. Gerät A: Liedblatt öffnen, oben auf den **Stift**, etwas malen, den Stift wieder schließen.
2. Gerät B: dasselbe Lied öffnen.
3. Gerät A: noch etwas dazumalen. Gerät B: Lied neu öffnen.
4. In ChurchTools oben im Menü **Personen** (nicht „Mein Profil“), dich in der Liste anklicken, in der
   aufgeklappten Ansicht ganz unten **„Anhänge >>“**.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/services/personenAblage.ts`, `client/src/services/annotations.ts`, `client/src/services/schreibSchlange.ts`, `client/src/services/userSettings.ts`
- **Automatisiert:** teilweise – `personenAblage.test.ts`; der Weg über die echte
  Einbettung nur hier
- **Historie:** #334, #335

</details>

### TF-EXT-03 · Was es in der Erweiterung nicht gibt, ist nicht zu sehen

**Das brauchst du:** TF-EXT-01, mit einem Admin-Konto (dann sähe man am meisten).

**Das muss passieren:** Kein Knopf führt ins Leere. Unter **Einstellungen** gibt es kein „Als App
installieren", keinen Bereich „Offline" und kein „Abmelden" – dafür unten den Hinweis „Erweiterung für
ChurchTools" mit **Mehr erfahren**. In der **Verwaltung** fehlen „Organisation / Name" und
„Termin-Arten“ (der Rest: TF-EXT-06, TF-EXT-07). Bei **Lieder** bietet ein langer Suchbegriff
keine Suche im Liedtext an (die Reiter „Häufigkeit/Zuletzt" gibt es seit v2.32: TF-EXT-10). Bei den Terminen
fehlt das Wolken-Symbol „Für offline speichern". (Ablauf und Tempo gibt es seit 3b-1 – TF-EXT-04; Lieder
verwalten seit 3b-2 – TF-EXT-05.)

1. Unten auf **Einstellungen**, ganz nach unten scrollen, auf **Mehr erfahren** tippen – es öffnet sich die
   Projektseite beim Abschnitt „Für andere Gemeinden".
2. Unten auf **Lieder**, in die Suche einen Satz aus einem Lied tippen.
3. Unten auf **Termine**: kein Wolken-Symbol an den Gottesdiensten.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/services/funktionen.ts`, `client/src/components/ServerVarianteHinweis.tsx`, `client/src/pages/Settings.tsx`, `client/src/services/ctLesen.ts`
- **Automatisiert:** teilweise – `Settings.extension.test.tsx` (Mehr) und `ctLesen.test.ts`
  (Liedverwaltung aus); Lieder, Suche und Termine nur hier
- **Historie:** #336; #335 (3b-1: Tempo-Menü und „Ablauf bearbeiten" nach TF-EXT-04 gewandert; 3b-2:
  Liedverwaltung nach TF-EXT-05; 3b-4a: Verwaltung nach TF-EXT-06)

</details>

### TF-EXT-04 · Ablauf bearbeiten und Tempo speichern in der Erweiterung

**Das brauchst du:** TF-EXT-01 mit einem Konto, das in ChurchTools den Ablauf bearbeiten und Lieder
bearbeiten darf, und einen **Test-Gottesdienst** mit Ablauf und mindestens einem Lied.

**Das muss passieren:** Jede Änderung steht danach **auch in ChurchTools** (Ablauf dort neu laden) –
mit derselben Reihenfolge, denselben Liedern und unveränderter Verantwortlichkeit. Ein Lied-Punkt
bleibt ein Lied (er wird nicht zu einem Textpunkt). Das gespeicherte Tempo steht in ChurchTools am
Arrangement, **Tonart und Dauer des Arrangements sind unverändert**.

1. Gottesdienst öffnen, **Ablauf bearbeiten**: zwei Punkte per Ziehen vertauschen, fertig.
2. **Neuer Eintrag** → **Lied verknüpfen**: beim Lied das **Auge** antippen – der Liedtext erscheint
   (kein „gibt es noch nicht"). Dann das Lied übernehmen und den Eintrag anlegen.
3. Einen Punkt antippen, die Notiz ändern, speichern.
4. Einen Punkt weiter unten antippen, **Vor Gottesdienstbeginn** einschalten, speichern – nur er rückt direkt über
   „Beginn“, die Punkte dazwischen bleiben im Gottesdienst.
5. Den neuen Punkt wieder löschen.
6. Ein Lied öffnen, oben **Tempo**, ein anderes Tempo einstellen, ganz unten **… in ChurchTools speichern**.
7. In ChurchTools den Ablauf und das Lied ansehen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/ct/lieder.ts`, `client/src/services/ctSchreiben.ts`, `ui/ct/schreiber.ts`, `shared/ct/schreibKern.ts`, `shared/ct/liedtext.ts`, `shared/ct/agendaPayload.ts`, `shared/ct/arrangementPayload.ts`, `client/src/services/ctRuntime.ts`, `ui/ct/verbindung.ts`, `client/src/components/TempoMenu.tsx`
- **Automatisiert:** teilweise – `ctSchreiben.test.ts` gegen ein nachgebautes ChurchTools (Rümpfe
  gegen die Erzeuger, Fehlerzweige einzeln); ob ChurchTools die Rümpfe aus dem Browser genauso annimmt
  wie vom Server, nur hier
- **Historie:** #335 (3b-1)

</details>

### TF-EXT-05 · Lieder, Arrangements, Notenblätter und Dateien in der Erweiterung

**Das brauchst du:** TF-EXT-01 mit einem Konto, das Lieder bearbeiten darf (in mindestens einer
Kategorie), eine kleine PDF-Datei. Alles, was du anlegst, am Ende wieder löschen.

**Das muss passieren:** Jede Änderung steht danach **auch in ChurchTools** (Lied dort öffnen). Die
Auswahl der Kategorie zeigt nur die, in denen du Lieder bearbeiten darfst. Kein Knopf führt ins Leere.
(SongSelect: TF-EXT-08.)

1. **Lieder** → **Neues Lied**: Name, Kategorie, Tonart → anlegen. Das Lied öffnet sich.
2. Ein zweites Lied mit **derselben CCLI-Nummer** wie ein vorhandenes anlegen → die App lehnt ab.
3. Am Lied über den Stift die **Stammdaten** ändern (Autor) → gespeichert.
4. **Arrangements**: ein zweites anlegen, zum **Standard** machen, das alte löschen. Eine Liednummer
   ohne **Quelle** → die App sagt, dass ChurchTools eine Liednummer nur zusammen mit einer Quelle speichert.
5. **Notenblatt bearbeiten** (Original) → speichern. Dann **Neue Version…** anlegen, umbenennen,
   löschen. In ChurchTools liegt danach je Version genau eine Datei.
6. **Dateien**: die PDF hochladen, herunterladen, **umbenennen** (Stift; die Endung bleibt), löschen.
7. Das Lied löschen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/ct/lieder.ts`, `client/src/services/ctSchreiben.ts`, `ui/ct/schreiber.ts`, `client/src/services/ctLesen.ts`, `client/src/services/ctRuntime.ts`, `ui/ct/verbindung.ts`, `shared/ct/liedVerwaltung.ts`, `shared/ct/notenblaetter.ts`, `shared/ct/stammdaten.ts`, `shared/ct/altSchnittstelle.ts`
- **Automatisiert:** teilweise – die Regeln über die Server-Tests (laufen durch den Kern),
  `ctSchreiben.lieder.test.ts` für den Weg des Browsers (alte Schnittstelle, Upload, Umbenennen, CSRF); ob
  ChurchTools Upload und alte Schnittstelle aus der Einbettung genauso annimmt, nur hier
- **Historie:** #335 (3b-2)

</details>

### TF-EXT-06 · Gemeinde-Einstellungen in der Erweiterung

**Das brauchst du:** TF-EXT-01 mit einem Admin-Konto, dazu ein zweites Konto **ohne** Admin-Rechte
(ein Musiker) und ein Lied mit PDF und ChordPro in ChurchTools.

**Das muss passieren:** Was der Admin unter **Einstellungen → Verwaltung** einstellt, steht danach in ChurchTools
und gilt auf jedem Gerät – auch für den Musiker, sobald seine Gruppe die Kategorie sehen darf. Ohne
dieses Recht bekommt der Musiker „Akkorde", aber keine Fehlermeldung.

1. Als Admin unter **Einstellungen › Verwaltung → Standard-Ansicht** auf **PDF zuerst** stellen →
   **Speichern**. Unter **Links verwalten** einen Link anlegen → **Speichern**.
2. Seite neu laden: Der Link steht unter **Weitere Angebote**, die Standard-Ansicht zeigt „PDF zuerst".
3. Als Musiker die Erweiterung öffnen, das Lied öffnen → es zeigt die **Akkorde** (Recht fehlt noch).
4. In der **Rechteverwaltung** der Gruppe des Musikers für die Musik App „view custom category" und „view
   custom data" für „Einstellungen der Musik App" geben. Als Musiker neu laden, ein anderes Lied mit PDF
   öffnen → es zeigt das **PDF**.
5. Den Link als Admin wieder löschen und die Standard-Ansicht zurückstellen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/services/ctEinstellungen.ts`, `client/src/services/ctLesen.ts`, `client/src/services/siteConfigApi.ts`, `client/src/components/VerwaltungZeilen.tsx`, `shared/ct/einstellungen.ts`
- **Automatisiert:** teilweise – `ctEinstellungen.test.ts` (Anlegen, Ändern, Nachlesen, fremde Werte,
  fehlendes Recht, vorübergehender Fehler, Prüfung beim Lesen), `Settings.extension.test.tsx` (welche
  Zeilen); ob die Rechte in ChurchTools so greifen, nur hier
- **Historie:** #335 (3b-4a)

</details>

### TF-EXT-07 · Team-Notizen in der Erweiterung

**Das brauchst du:** TF-EXT-06, ein Admin-Konto und ein zweites Konto (Musiker), beide **aktive
Mitglieder** einer Gruppe mit einer Rolle; der Musiker mit Rechten für Lieder (Bereich Events) und auf
„Team-Notizen der Musik App" mit „view custom category", „view custom data", „create custom data" und
„delete custom data". Ein Lied mit ChordPro.

**Das muss passieren:** Wer teilt, dessen Anmerkungen sieht der andere im Lied unter „Notizen von …" –
an derselben Stelle, in der Ansicht der teilenden Person. Wer nicht (mehr) teilt, taucht dort nicht auf.

1. Als Admin unter **Einstellungen → Verwaltung → Anmerkungen** die Gruppe wählen und die Rolle freigeben →
   **Speichern**. Unter **Einstellungen** erscheint „Team-Notizen" mit „Meine Anmerkungen teilen".
2. Als Musiker die Erweiterung öffnen, **Meine Anmerkungen teilen** einschalten, das Lied öffnen und
   etwas zeichnen.
3. Als Admin dasselbe Lied öffnen → **Pfeil neben „Anmerken“** → den Musiker antippen: Seine Striche stehen
   auf dem Blatt.
4. Als Musiker das Teilen ausschalten. Als Admin das Lied neu öffnen → der Musiker steht nicht mehr unter
   „Notizen von …".
5. Eine Person ohne Mitgliedschaft (oder mit nicht freigegebener Rolle) sieht unter **Einstellungen** keine
   „Team-Notizen".

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/services/ctTeilen.ts`, `client/src/services/personenAblage.ts`, `client/src/services/ctModulDaten.ts`, `client/src/services/ctLesen.ts`, `client/src/services/teamNotes.ts`, `shared/ct/gruppen.ts`
- **Automatisiert:** teilweise – `ctTeilen.test.ts` (Verzeichnis, Reihenfolge, Gegenprüfung an der
  eigenen Datei, Name, ohne Zoom, Recht aus Gruppe/Rolle), `siteConfigApi.extension.test.ts` (Admin
  legt das Verzeichnis an); ob die Rechte in ChurchTools so greifen und die Striche richtig liegen, nur
  hier
- **Historie:** #335 (3b-4b)

</details>

### TF-EXT-08 · CCLI SongSelect in der Erweiterung

**Das brauchst du:** Eine ChurchTools-Instanz **mit SongSelect-Abo** (in ChurchTools unter Lieder
eingerichtet) und ein Konto mit „SongSelect nutzen" (`use ccli`) und dem Recht, Lieder zu bearbeiten.
Alles, was du anlegst, am Ende wieder löschen.

**Das muss passieren:** Suchen, Vorschau, Anlegen und Notenblatt-Holen funktionieren wie in der
Server-Variante – aus dem Browser, ohne eigenen Server. Ohne `use ccli` ist SongSelect nirgends zu sehen.

1. **Lieder** → oben **Neues Lied** → einen Titel eintippen, der in der Bibliothek nicht vorkommt →
   darunter erscheinen SongSelect-Treffer. (In der Suche der Liederliste selbst gibt es bewusst kein
   SongSelect – #378.)
2. Bei einem Treffer das **Auge** → der Liedtext erscheint mit dem Hinweis von CCLI darunter.
3. Den Treffer **anlegen** → Titel, Autoren und Copyright sind ausgefüllt; nach dem Anlegen hat das Lied
   ein Notenblatt in der Tonart des Arrangements (in ChurchTools nachsehen: genau eine `.chordpro`).
4. Bei einem Lied **mit** CCLI-Nummer, aber **ohne** Notenblatt: Lied öffnen → gewähltes Lied antippen → Bearbeiten → **Dateien verwalten** →
   **Notenblatt aus SongSelect holen …** → Rückfrage bestätigen → das Notenblatt erscheint (in ChurchTools genau eine
   `.chordpro`). Hat das Lied schon eines, wird der Knopf nicht angeboten – der Knopf **Akkordblatt (PDF) aus SongSelect
   holen …** schon (TF-EINST-23, auch in der Erweiterung).
5. Mit einem Konto **ohne** `use ccli`: keine SongSelect-Treffer, kein Menüpunkt.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/ct/lieder.ts`, `client/src/services/ctSongSelect.ts`, `client/src/services/ctSchreiben.ts`, `ui/ct/schreiber.ts`, `client/src/services/ctRuntime.ts`, `ui/ct/verbindung.ts`, `shared/ct/songselect.ts`
- **Automatisiert:** teilweise – `ctSongSelect.test.ts` (Weg des Browsers: Funktion, CSRF,
  `X-Requested-With`, Lizenz, Reihenfolge, Tonart, `files/ccli` samt Status-Meldungen), Server-Tests über dieselben Regeln
  (`shared/ct/songselect.test.ts`); ob ChurchTools `files/ccli` und den Liedtext aus dem Browser annimmt, nur hier
- **Historie:** #335 (3b-5)

</details>

### TF-EXT-09 · Ohne Rechte für Lieder und Abläufe: klarer Hinweis

**Das brauchst du:** Ein Konto, das den Menüpunkt der Musik App sehen darf, aber im Bereich **Events**
weder „Lieder sehen" (`view songcategory`) noch „Abläufe sehen" (`view agenda`) hat.

**Das muss passieren:** Nach ein paar Sekunden (die App versucht es erst automatisch erneut) steht da:
„Dir fehlen in ChurchTools die Rechte für Lieder und Abläufe. Bitte frag die Verantwortlichen deiner
Gemeinde." – mit Schloss und „Erneut versuchen". NICHT „Berechtigungen konnten nicht geladen werden".

1. Mit diesem Konto die Erweiterung öffnen und warten.
2. In ChurchTools „Lieder sehen" für eine Kategorie geben, in der App **Erneut versuchen** → die App
   öffnet sich mit dem Tab „Lieder".
3. Gilt genauso in der Server-Variante (Anmeldung mit einem solchen Konto).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/rechte.ts`, `client/src/services/churchtoolsApi.ts`, `client/src/App.tsx`
- **Automatisiert:** teilweise – `churchtools.test.ts` (echte Antwort vs. leere, an der gemessenen Form),
  `churchtoolsApi.rechte.test.ts` (Fehlertyp); der Text im Fehlerschirm nur hier
- **Historie:** #444

</details>

### TF-EXT-10 · Lied-Statistik (Häufigkeit, zuletzt) aus ChurchTools

**Das brauchst du:** Ein Konto mit „Song-Statistik sehen" (`view song statistics`, Bereich Events) und
ein zweites ohne dieses Recht. Ein paar Lieder, die in vergangenen Gottesdiensten im Ablauf standen.

**Das muss passieren:** Bei **Lieder** gibt es die Reiter „Häufigkeit" und „Zuletzt" mit Zeitraum, und
die Zahlen passen zu ChurchTools (Lieder → ein Lied → Statistik). Ohne das Recht gibt es die Reiter nicht
(nur „A–Z"), die Liederliste bleibt vollständig. Gilt genauso in der Server-Variante – dort auch dann,
wenn kurz vorher ein Musiker die Statistik geladen hat.

1. Mit dem ersten Konto: **Lieder** → Reiter **Häufigkeit** → ein Lied, das am letzten Sonntag dran war,
   steht mit passender Zahl da; unter **Zuletzt** mit dem richtigen Datum.
2. Den Zeitraum oben enger stellen → die Zahlen werden kleiner.
3. Beim Hinzufügen eines Lieds zum Ablauf: die Lied-Auswahl sortiert sich ebenso nach Häufigkeit; unter jedem
   Lied steht schon bei A–Z grau „zuletzt TT.MM.JJJJ“ (seit 30.10.2026).
4. Ein Lied im Liedblatt öffnen, das gewählte Lied antippen: Oben im Lied-Menü steht **„Zuletzt gesungen“** mit
   demselben Datum.
5. Mit dem zweiten Konto (in der Server-Variante direkt nach Schritt 1): **Lieder** zeigt nur die
   Liste ohne „Häufigkeit/Zuletzt" und ohne „zuletzt …“, kein Fehler, alle Lieder sind da. Ebenso in der
   Lied-Auswahl; im Lied-Menü keine Zeile „Zuletzt gesungen“.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/ct/lieder.ts`, `shared/ct/liedStatistik.ts`, `shared/ct/rechte.ts`, `client/src/services/ctLesen.ts`, `server/src/services/setlistBuilder.ts`, `server/src/controllers/liederController.ts`
- **Automatisiert:** teilweise – `liedStatistik.test.ts` (Auswertung, Zeitzone, Zukunft), `songUsage.test.ts`
  (Server: merken, bündeln, Drosselung, fehlendes Recht), `ctLesen.statistik.test.ts` (Weg des Browsers),
  `SongPicker.test.tsx`/`SongMenu.test.tsx` („zuletzt …“ mit und ohne Recht), `e2e/lied-statistik.spec.ts` (Lied-Menü);
  ob die Zahlen zu ChurchTools passen, nur hier
- **Historie:** Alwin 08.10.2026 (Vergleich mit echten Daten: 62 von 64 identisch)

</details>

### TF-EXT-11 · Vollbild-Knopf: die App liegt über der ChurchTools-Leiste

**Das brauchst du:** Die Erweiterung in ChurchTools – am iPad in Safari, am besten zusätzlich mit
ChurchTools als Homescreen-App (Safari → Teilen → „Zum Home-Bildschirm"). Wenn zur Hand: ein iPhone
und ein Rechner mit Chrome oder Edge. Ein Lied mit Notenblatt, ein Ablauf.

**Das muss passieren:** Der Knopf mit den vier Ecken steht auf **jeder** Seite an derselben Stelle,
ganz rechts oben (Termine, Lieder, Abwesenheiten, Mehr, Ablauf, Liedblatt – „Abwesenheiten" gibt es in der Erweiterung seit
Dienstplaner E7-2b). Er legt die App über die
Leiste von ChurchTools – in jedem Browser, ohne X
und ohne Hinweis von Safari, ohne Flackern. Mit ChurchTools als Homescreen-App ist dann der ganze
Bildschirm die App. Der Zustand bleibt beim Wechsel zwischen Liste, Ablauf und Liedblatt.

1. **Lieder** → Knopf oben rechts → die ChurchTools-Leiste ist weg, der Knopf zeigt jetzt die nach
   innen zeigenden Ecken („Vollbild beenden").
2. Ein Lied öffnen → weiter ohne ChurchTools-Leiste; ganz rechts, abgesetzt von den Werkzeugen, steht
   „Vollbild beenden".
3. In die Mitte des Blatts tippen → wie immer verschwinden zusätzlich unsere Leisten; nochmal tippen
   holt sie zurück. Kein Flackern.
4. Zurück zur Liste → weiter ohne ChurchTools-Leiste. Knopf antippen → die Leiste ist wieder da.
5. **Termine**, **Einstellungen**, ein Ablauf: Der Knopf steht jeweils ganz rechts oben (im Ablauf rechts neben
   Teilen/Bearbeiten).
6. Am iPhone (oder schmalem Fenster): Im Liedblatt steht der Vollbild-Knopf als Symbol rechts neben der
   Lied-Leiste (Kopfkarte kompakt, Scheibe B1) – nicht zwischen den Werkzeug-Knöpfen.
7. In der Server-App (Homescreen-App der Musik App) gibt es den Knopf nicht.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/hooks/useAppVollbild.ts`, `client/src/components/VollbildKnopf.tsx`, `client/src/components/SeitenGeruest.tsx`, `client/src/components/BlattKopf.tsx`, `client/src/styles/main.scss`
- **Automatisiert:** teilweise – `useAppVollbild.test.tsx` (Attribut, ein Zustand, bleibt beim Wechsel),
  `VollbildKnopf.test.tsx`, `SeitenGeruest.test.tsx` (jede Seite, ganz rechts), `BlattKopf.test.tsx`
  (Knopf da/nicht da, Name wechselt, kompakt und flach als Symbol neben der Leiste); ob die
  ChurchTools-Leiste wirklich verdeckt wird, nur hier
- **Historie:** Alwin 08.10.2026 – erster Versuch mit dem Browser-Vollbild verworfen (Safari-X,
  Hinweis, Flackern; in der Homescreen-App gar nicht verfügbar)

</details>

### TF-EXT-12 · Am iPhone/iPad: Fenster erscheinen, untere Leisten über dem Home-Strich

**Das brauchst du:** ChurchTools als Homescreen-App auf einem iPhone mit Home-Strich (ab iPhone X) und, wenn zur Hand,
auf einem iPad. Organigramm und Musik-App in der Test-Instanz, ein Konto mit „Gruppen verwalten“.

**Das muss passieren:** Ein Fenster erscheint immer ganz – nie nur der dunkle Schleier –, auch nachdem vorher
geschrieben wurde oder die App im Hintergrund lag. Untere Leisten liegen über dem Home-Strich, nichts wird von den
runden Ecken angeschnitten.

1. Organigramm, Reiter unten: „Organigramm“, „Personen“, „Hinweise“, „Neue Gliederung“ stehen ganz über dem Strich,
   die äußeren Beschriftungen sind vollständig zu sehen.
2. **Präsentieren**: „Zurück“, „Übersicht“ und „Weiter“ stehen über dem Strich, die Knöpfe sind ganz zu sehen.
3. In **Einstellungen** etwas in die Suche tippen, Tastatur schließen, Fenster schließen. Die App kurz in den
   Hintergrund legen und zurückholen. **Einstellungen** erneut öffnen → das Fenster ist ganz zu sehen.
4. In der Suche tippen: Das Fenster rückt über die Tastatur, Kopf und Knöpfe bleiben sichtbar.
5. Musik-App: ein Lied im Editor bearbeiten, Editor schließen, dann das Lied-Menü öffnen → das Fenster ist da.
6. Im Browser am Rechner: Reiterleiste und Präsentation sehen aus wie vorher (kein zusätzlicher Rand unten).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/fenster/useTastaturOffen.ts`, `ui/fenster/useOverlayKeyboardInset.ts`, `ui/fenster/appHeight.ts`, `ui/design/_variables.scss`, `organigramm/src/Praesentation.module.scss`
- **Automatisiert:** teilweise – `useTastaturOffen.test.tsx` (keine Tastatur ohne Schreibfeld, Häkchen zählt nicht,
  `syncAppHeight` mit derselben Regel), `useOverlayKeyboardInset.test.tsx` (kein Platz ohne Schreibfeld,
  Sicherheitsnetz), `polster.test.ts` (Reiterleiste ganz über dem Strich), `homeStrich.test.ts` (jede Vollbild-Ansicht
  der Erweiterungen mit Abstand zum Strich); ob iOS die Tastatur falsch meldet und wie es am Gerät aussieht, nur hier
- **Historie:** Alwin 29.10.2026 (iPhone, Lied-Menü nach dem Editor nur Unschärfe) und 30.10.2026 (iPad,
  „Einstellungen“ im Organigramm; iPhone, Reiterleiste und Präsentation zu tief)

</details>

### TF-EXT-13 · Ein Seitenkopf in jeder Erweiterung: Einstellungen als letzter Reiter, ein Status-Etikett

**Das brauchst du:** In der Test-Instanz die Erweiterungen Dienstplaner, Organigramm, Protokolle, Website, Anmeldungen und
Gemeinde-Stream mit dem aktuellen Paket; eine Person mit Admin-Recht (sieht alle Einstellungen) und eine ohne.

**Das muss passieren:** Jede Erweiterung beginnt gleich: oben klein der **App-Name** (ohne Gemeindenamen – der steht schon in
der ChurchTools-Leiste), darunter die unterstrichenen Reiter. **„Hallo …“** steht nur auf der Startseite. Alle Apps nutzen
die volle Fensterbreite. **Einstellungen** ist in jeder App, die welche hat (Organigramm, Anmeldungen, Gemeinde-Stream), der
**letzte Reiter** ganz rechts – am Handy ganz rechts unten in der Leiste mit Zahnrad – und nur für die, die sie heute
auch öffnen dürfen. Status-Wörter („Leitung“, „eingerichtet“, „Warteliste 2“, „offen“ …) sehen überall gleich aus: eine Form,
vier Farben (grau, blau, grün, rot).

1. In jeder der sechs Apps die Startseite öffnen: App-Name klein oben, Reiter darunter, „Hallo …“ darunter. Den Reiter
   wechseln (z. B. Dienstplaner **Dienste**, Organigramm **Personen**, Protokolle **To-Dos**): „Hallo …“ ist weg, der Reiter
   bleibt unterstrichen.
2. Als Admin im **Organigramm**, in den **Anmeldungen** und im **Gemeinde-Stream** (Technik): Der letzte Reiter heißt
   **Einstellungen**. Anklicken öffnet dasselbe Fenster wie früher der Knopf neben „Hallo …“ (der ist weg); schließen – die
   Seite dahinter ist unverändert. In den Anmeldungen steht **Neue Veranstaltung** weiterhin rechts neben „Hallo …“.
3. Als Person ohne das Recht: kein Reiter **Einstellungen** (Anmeldungen und Gemeinde-Stream dann ganz ohne Reiterleiste).
4. Der **Dienstplaner** hat keine Einstellungen: Dort ist nichts verschwunden. Die **Website** hat ebenfalls den letzten
   Reiter **Einstellungen** (Fenster). In den **Protokollen** heißt der letzte Reiter (nur Admins) seit „Ruhige Bedienung“ R13 **Einstellungen** – vorher
   „Verwaltung“; er zeigt eine Seite statt eines Fensters.
5. Am Handy (schmal): die Reiter stehen unten; **Einstellungen** ist der letzte, in den Anmeldungen und im Gemeinde-Stream gibt
   es nur **Start** und **Einstellungen**.
6. Status-Etiketten ansehen: Anmeldungen (Startseite „Leitung“/„Mitglied“, „Warteliste 2“, Zahlung „offen“), Protokolle
   („eingerichtet“, „Entwurf“, „freigegeben“), Organigramm (Kinder & Jugend: „wechselt“, „wird 18“; Neue Gliederung: „neu“,
   „wird archiviert“), Dienstplaner (Planen: „nur ansehen“, Startseite „Du: … · zugesagt“). Alle haben dieselbe Kapsel in
   derselben Größe; grün = in Ordnung, rot = braucht Aufmerksamkeit, blau = deine Rolle oder wartet auf dich.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/erweiterung/ErweiterungsSeite.tsx`, `ui/bedienung/Etikett.tsx`, `ui/bedienung/Etikett.module.scss`, `organigramm/src/App.tsx`, `anmeldungen/src/App.tsx`, `gebetsabend/src/App.tsx`, `dienstplaner/src/App.tsx`, `protokolle/src/App.tsx`
- **Automatisiert:** ja – `ErweiterungsSeite.test.tsx` (Kopf ohne Gemeinde, „Hallo …“ nur auf dem ersten Reiter, Einstellungen als letzter Reiter, Handy), `App.test.tsx` je App (Organigramm, Anmeldungen, Gebetsabend mit und ohne Recht; Dienstplaner und Protokolle „Hallo …“ nur auf Start), `Etikett.test.tsx`, Wächter `etiketten.test.ts` (keine eigene Pille in den Apps); das Aussehen am Rechner und Handy prüft nur dieser Fall
- **Historie:** Ruhige Bedienung B8b (20.11.2026, Entwurf „Restliche Bildschirme“ v2, R8/R9/E24)

</details>

### TF-EXT-14 · Musik-App geführt einrichten

**Das brauchst du:** Die Test-Instanz mit dem aktuellen Paket der Musik-App, zwei Personen mit Admin-Recht und eine Person
mit dem Status „Mitglied“. Für Schritt 1 bis 4 eine Musik-App, die noch nie eingerichtet wurde (sonst mit Schritt 5 anfangen).

**Das muss passieren:** Die App führt mit zwei Fragen durch die Einrichtung, zeigt jede Änderung vorher und prüft danach,
ob alles stimmt. Ohne deinen Klick ändert sich in ChurchTools nichts, und es wird nie ein Recht weggenommen.

1. Als Admin **Einstellungen** öffnen: An „Verwaltung“ steht rot **offen**, darin an der Zeile **Einrichtung** ebenso.
2. **Einrichtung → Einrichten …**: „Mitglied“ ist vorgeschlagen. **Weiter**, eine Gruppe wählen, eine Rolle anhaken,
   **Weiter**.
3. Vorschau ansehen, **Mehr** öffnen. Fenster schließen → in ChurchTools ist nichts angelegt.
4. Noch einmal bis zur Vorschau, dann einrichten → „Die Musik App ist startklar“. In der Rechteverwaltung von ChurchTools
   nachsehen: Der Status und die Rolle haben genau die Rechte aus der Anleitung, nirgends „-- Alle --“.
5. Läuft die App schon von Hand eingerichtet: kein rotes „offen“. **Einrichtung → Auswahl festlegen …** übernimmt die
   heutigen Gruppen; fehlt kein Recht, wird auch keines vergeben. Links und Standard-Ansicht sind danach unverändert.
6. Nach dem Schließen steht an der Zeile grün **eingerichtet** (vor der ersten Prüfung steht dort nichts). In ChurchTools dem Status bei „Einstellungen der Musik App“ das Recht „Daten in Kategorie sehen“ nehmen, dann
   **Einrichtung** öffnen → „1 Punkt offen“, genau dieses Recht ist genannt. **Beheben …** stellt es wieder her.
7. Als zweite Admin-Person ohne Rechte an den Ablagen: rotes „offen“, **Rechte geben …** → danach steht die Prüfliste da.
   In ChurchTools gibt es weiter genau zwei Ablagen der Musik App.
8. Als Mitglied: Die App läuft wie bisher, von der Einrichtung ist nichts zu sehen. In der Musik-App mit eigenem
   Server gibt es die Zeile „Einrichtung“ auch für Admins nicht.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/components/einrichtung/Einrichtung.tsx`, `client/src/components/einrichtung/Assistent.tsx`, `client/src/hooks/useEinrichtung.ts`, `client/src/services/ctEinrichtung.ts`, `shared/musik/einrichtungSoll.ts`, `shared/musik/eigenerZugang.ts`
- **Automatisiert:** teilweise – `ctEinrichtung.test.ts` (ganzer Lauf, zweiter Durchlauf, Abbruch, Lücke, nicht prüfbar, zweite
  Admin-Person), `einrichtungSoll.test.ts` (Soll gegen die Tabelle der Anleitung), `Settings.extension.test.tsx` (Zeile und Etikett);
  ob ChurchTools die Rechte an einer Ablage annimmt, die man selbst nicht sieht (Schritt 7), zeigt nur dieser Fall
- **Historie:** ER-5a (28.12.2026)

</details>

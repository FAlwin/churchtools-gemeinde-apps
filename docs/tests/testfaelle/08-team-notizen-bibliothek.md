# Team-Notizen, Lieder-Suche, eigene Versionen, Verwaltung

### TF-TEAM-01 · Notizen von anderen ansehen und übernehmen

**Das brauchst du:** Zwei Konten. Das zweite hat bei einem Lied seine Notizen geteilt (unter
**Einstellungen → Team-Notizen**). Dein Konto braucht das Recht, Team-Notizen zu sehen.

**Das muss passieren:** In Schritt 3 siehst du **deren** Notizen, deine eigenen sind ausgeblendet.
In Schritt 4 liegen beide übereinander. Nach Schritt 5 ist deren Version aktiv und deren Spalten
und Schriftgröße übernommen – **deine Tonart und dein Kapo bleiben aber deine**.

1. Das Lied öffnen.
2. Oben rechts den **Pfeil neben „Anmerken“** tippen („Notizen von …“). Solange man fremde Notizen ansieht, ist der
   Knopf oben rechts ein **blaues Personen-Symbol** – ein Tipp darauf führt zurück zu den eigenen.
3. Die Person auswählen und hinschauen.
4. **Zusammenführen** einschalten und hinschauen.
5. **Übernehmen** tippen.
6. Oben auf den Liedtitel tippen und Tonart und Kapo prüfen.
7. **Notizen am Teil (OSN N6):** Das zweite Konto setzt eine Text-Notiz in einen späteren Teil und stellt danach seine
   Schrift größer, sodass der Teil auf eine andere Seite rutscht. Ansehen: Die Notiz steht **am Teil**, so wie das zweite
   Konto sie sieht – beim Blättern und beim Scrollen. Nach **Übernehmen** bleibt sie am Teil, auch wenn du danach deine
   Schrift änderst. Das Blatt erscheint beim Ansehen weiter im Layout der anderen Person (bis N7).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/hooks/useTeamNotesImport.ts`, `client/src/services/teamNotes.ts`, `client/src/utils/teilQuellen.ts`, `client/src/services/annotations.ts`, `client/src/components/PageTextLayer.tsx`, `client/src/utils/annotationKeys.ts`, `client/src/utils/strokes.ts`, `client/src/components/ChartTeamNotesBars.tsx`
- **Automatisiert:** teilweise – `client/src/services/annotations.keys.test.ts`, `client/src/utils/strokes.test.ts`,
  `client/src/utils/notizenTeilen.test.ts` (fremde Notizen am Teil), `client/src/components/ScrollDeck.test.tsx` (Rolle), `client/src/components/PageDeck.fremd.test.tsx` (Blättern; der Wisch-Streifen nur von Hand),
  `client/src/services/annotations.kopieren.test.ts` (Übernehmen behält den Anker)
- **Historie:** #124, OSN N6 22.12.2026 (fremde Notizen am Teil)

</details>

### TF-TEAM-02 · Ohne Berechtigung keine fremden Notizen

**Das brauchst du:** Ein Konto **ohne** das Team-Notizen-Recht.

**Das muss passieren:** Neben „Anmerken“ fehlt der Pfeil, und in der Mal-Leiste fehlt der Personen-Knopf. Keine Fehlermeldung,
kein leerer Eintrag.

1. Mit diesem Konto anmelden.
2. Ein Lied öffnen, bei dem jemand Notizen geteilt hat.
3. Die obere Leiste ansehen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `server/src/services/ctCapabilities.ts`, `server/src/controllers/teamNotesController.ts`, `client/src/pages/ChordChart.tsx`, `client/src/utils/chartPageKeys.ts`
- **Automatisiert:** teilweise – `server/src/services/churchtools.capabilities.test.ts`
- **Historie:** #149, #152

</details>

### TF-TEAM-03 · Werkzeugleiste: Zoom vorn, Notizen am Pfeil und in der Mal-Leiste

**Das brauchst du:** Ein zweites Konto, das bei dem Lied Notizen teilt; dein Konto darf Team-Notizen sehen. iPad und
Handy, Liedansicht einmal **Blättern**, einmal **Scrollen**.

**Das muss passieren:** Die Zahl beim Zoom stimmt, ohne dass das Blatt ruckelt; beim Wählen einer Person aus der
Mal-Leiste geht kein Strich und kein Text verloren.

1. Ins Blatt zoomen: Ganz vorn in der Leiste steht die Größe in Prozent (blau), sie läuft beim Zoomen mit. Im
   Querformat mit verschieden großen Seiten gilt die Seite, die gerade aktiv ist. Antippen → Blatt wieder normal.
2. **Klick starten:** Der Puls ist am Metronom-Symbol zu sehen, nichts rückt.
3. **Pfeil neben „Anmerken"**: Darunter geht das kleine Fenster „Notizen von …" auf. **Anmerken** selbst malt sofort.
4. **Anmerken**, einen Strich und einen Text setzen (Text noch offen), dann unten in der Mal-Leiste den
   **Personen-Knopf**: Die Liste steht direkt daneben mit Spitze auf den Knopf.
5. Fenster ohne Wahl schließen: Du malst weiter.
6. Erneut öffnen, Person und ggf. Version wählen: Das Malen endet, du siehst ihre Notizen. **Zurück zu den eigenen
   Notizen**: Strich und Text von Schritt 4 sind noch da.
7. Am Handy quer: Die Liste bleibt im Bild und lässt sich bei vielen Personen scrollen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/components/BlattKopf.tsx`, `client/src/components/DrawToolbar.tsx`, `client/src/components/SharersSheet.tsx`, `client/src/components/WerkzeugFenster.tsx`, `client/src/hooks/useNachDemMalen.ts`, `client/src/utils/zoomAnzeige.ts`, `client/src/utils/leistenSpalten.ts`
- **Automatisiert:** teilweise – `client/src/components/BlattKopf.test.tsx`, `client/src/components/DrawToolbar.test.tsx`, `client/src/hooks/useNachDemMalen.test.tsx`, `e2e/chart-werkzeugleiste.spec.ts`
- **Historie:** Werkzeugleiste 28.12.2026

</details>

### TF-TEAM-04 · „Notizen von …“ zeigt Laden und Fehler

**Das brauchst du:** Zwei Konten wie bei TF-TEAM-01 und ein Gerät, dessen Netz du abschalten kannst.

**Das muss passieren:** Die App behauptet nie „niemand teilt“, solange sie noch lädt oder das Laden gescheitert ist.
Fehler stehen als Satz im Fenster, mit „Erneut versuchen“. Eine schon gezeigte Personen-Liste bleibt stehen.

1. Lied öffnen, **ohne Netz**, und „Notizen von …“ öffnen, ohne dass die Liste vorher geladen war: „Die Notizen konnten
   nicht geladen werden.“
2. Netz wieder an, **Erneut versuchen**: kurz „Wird geladen …“, dann die Personen.
3. Netz aus, die Person antippen: Kringel an der Zeile, dann „Die Notizen von … konnten nicht geladen werden.“ Die Liste
   bleibt.
4. Netz an, **Erneut versuchen**: Ihre Ebenen erscheinen.
5. Zurück zu den Personen, eine Person antippen und das Fenster **sofort schließen**: Danach springt nichts um.
6. Notizen einer Person ansehen, dann über „Andere Person“ eine zweite antippen und das Fenster **ohne Wahl** einer
   Ebene schließen: Es bleiben vollständig die Notizen und die Ansicht der ersten.
7. Lässt sich eine einzelne teilende Person gerade nicht lesen (ChurchTools bremst), steht „Nicht alle geteilten Notizen
   konnten geladen werden.“ mit „Erneut versuchen“ – nie „teilt niemand“. Von Hand schwer herzustellen, automatisiert
   geprüft.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/hooks/useTeamNotesImport.ts`, `client/src/components/SharersSheet.tsx`, `client/src/services/teamNotes.ts`, `shared/ct/teilen.ts`, `server/src/services/ctTeilenServer.ts`
- **Automatisiert:** ja – `client/src/hooks/useTeamNotesImport.test.ts`, `client/src/components/SharersSheet.test.tsx`,
  `client/src/services/teamNotes.spiegel.test.ts`,
  `client/src/hooks/useTeamNotesImport.spiegel.test.ts`, `client/src/services/ctTeilen.test.ts`,
  `server/src/services/ctTeilenServer.test.ts`
- **Historie:** –

</details>

### TF-LIB-01 · Lieder suchen und filtern

**Das muss passieren:** Die Suche findet auch bei einem Wortteil. Der Filter macht die Liste kürzer.
Beim Lied steht grau **„zuletzt TT.MM.JJJJ“** bzw. **„noch nie gesungen“** – seit 30.10.2026 in jeder
Sortierung, auch bei A–Z; bei „Häufigkeit“ mit der Anzahl davor („3× · zuletzt …“). Das Datum zählt über alle
Termine, nicht nur über den Zeitraum; **künftige** Termine zählen nicht mit.

1. Unten auf **Lieder** tippen – über der Liste steht nur das Suchfeld (das ist der Anfang).
2. Oben einen Teil eines Liedtitels eintippen (drei, vier Buchstaben). Prüfen: Lieder, die das Wort im
   **Titel** haben, stehen **vor** denen, die es nur im Autor tragen (bei „A–Z").
3. Auf **Häufigkeit** stellen und den Zeitraum über **Von**/**Bis** eingrenzen (z. B. die letzten 12
   Monate), danach **Alle**. (Die Felder gibt es nur mit dem Recht für die Lied-Statistik.)
4. Ein Lied antippen, das kürzlich im Gottesdienst war.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/pages/AllSongs.tsx`, `ui/lied/songFilter.ts`, `ui/lied/SongStatsBar.tsx`, `server/src/services/setlistBuilder.ts`
- **Automatisiert:** teilweise – `ui/lied/songFilter.test.ts` (auch: Datum bei A–Z, über alle Termine),
  `server/src/services/songUsage.test.ts`, `e2e/lied-statistik.spec.ts` („zuletzt …“ ohne Umschalten)
- **Historie:** #157, #158; „zuletzt gesungen“ in jeder Zeile 30.10.2026 (Alwin beim Planen)

</details>

### TF-LIB-02 · Lied direkt zum Ablauf hinzufügen

**Das brauchst du:** Einen **Test-Termin**.

**Das muss passieren:** Der Punkt steht an der gewählten Stelle, und in ChurchTools ist es ein
richtiger **Lied-Punkt** mit Arrangement – kein reiner Text-Punkt.

1. Unten auf **Lieder** tippen und ein Lied suchen.
2. Das Lied antippen und **Zum Ablauf hinzufügen** wählen.
3. Den Test-Termin und eine Position auswählen.
4. Bestätigen.
5. In ChurchTools den Ablauf öffnen und den neuen Punkt ansehen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/AddToAgendaSheet.tsx`, `client/src/pages/AllSongs.tsx`, `server/src/services/agendaPayload.ts`
- **Automatisiert:** teilweise – `server/src/services/agendaPayload.test.ts`
- **Historie:** #15

</details>

### TF-LIB-05 · Im Liedtext suchen

**Das brauchst du:** Ein Wort, das du in einem Liedtext kennst und das **nicht** im Titel vorkommt.

**Das muss passieren:** Das Lied wird gefunden, und die Zeile mit dem Wort steht darunter. Beim ersten
Mal dauert es ein paar Sekunden (die App holt dafür jeden Liedtext einmal), danach ist es sofort da.

1. Unten auf **Lieder** tippen und das Wort eingeben – die Liste zeigt vermutlich keine Treffer.
2. Unter der leeren Liste **„Auch in den Liedtexten nach … suchen"** antippen. Das Angebot verschwindet,
   darunter erscheinen die Treffer als eigene Gruppe („N Lieder mit … im Text").
3. Warten: Es muss ein Hinweis erscheinen, dass die Liedtexte durchsucht werden.
4. Die Trefferliste ansehen: Liedname und darunter der **Textausschnitt** mit dem Wort.
5. Einen Treffer antippen – das Lied öffnet sich wie aus der normalen Liste.
6. Dasselbe Wort erneut suchen: Jetzt muss die Antwort **sofort** kommen (der Bestand ist vorgehalten).
7. Ein Wort suchen, das **nirgends** vorkommt: Es muss dastehen, dass es auch in den Texten nicht steht –
   nicht einfach eine leere Liste.
8. Das Feld **leeren** und nur **zwei** Zeichen eintippen: Das Angebot „Auch in den Liedtexten …" darf
   **nicht** erscheinen – und **nichts geladen werden.** Das ist der teure Fall: Erst ab dem dritten
   Zeichen gibt es das Angebot, und erst der Tipp darauf baut den Index.
9. Ein Zeichen im Suchfeld ändern, während Treffer zu sehen sind: Die Gruppe verschwindet, das Angebot
   ist wieder da – Treffer gelten nur für den Begriff, für den sie geholt wurden.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `server/src/services/songTextIndex.ts`, `server/src/services/gebuendelterLauf.ts`, `server/src/services/mapLimit.ts`, `ui/lied/LiedtextTrefferListe.tsx`, `ui/lied/useLiedSuche.ts`, `client/src/pages/AllSongs.tsx`, `client/src/hooks/useServices.ts`
- **Automatisiert:** teilweise – `server/src/services/songTextIndex.test.ts` (Akkorde ersatzlos entfernen, ein Aufbau bei fünf Suchen, Drosselung, Sperrfrist mit altem Index #456, nur eigene Lieder #458), `server/src/services/gebuendelterLauf.test.ts`, `ui/lied/useLiedSuche.test.ts` (Schwelle und dass ein Reiterwechsel allein nichts auslöst), `ui/lied/LiedtextTrefferListe.test.tsx`; von Hand bleibt das Zusammenspiel mit ChurchTools und die Wartezeit beim ersten Aufbau
- **Historie:** #322, #378

</details>

### TF-LIB-03 · Neues Lied anlegen (CCLI und selbst eingetippt)

**Das brauchst du:** Ein Konto, das in ChurchTools Lieder bearbeiten darf. **Achtung: Dieser Test
legt echte Lieder in ChurchTools an** – auch von der Test-Instanz aus, denn beide sprechen dieselbe
ChurchTools-Instanz. Räum sie hinterher in ChurchTools wieder weg; die App kann keine Lieder löschen.

**Das muss passieren:** Das Lied steht in ChurchTools mit Kategorie, Autor, CCLI-Nummer, Copyright
und einem **Standard-Arrangement** in der gewählten Tonart. Beim CCLI-Weg hängt am Arrangement auch
gleich das **Notenblatt** – die App zeigt danach Akkorde, ohne dass man etwas hochladen muss.

1. Test-Termin öffnen → **Bearbeiten** → schwebendes **Plus** → **Lied verknüpfen**. SongSelect gibt es **hier und beim
   Verknüpfen** (und nur mit SongSelect-Lizenz) – nicht im Liederheft.
2. Einen Titel eintippen, den es bei euch **nicht** gibt (mindestens drei Zeichen): Die Bibliothek zeigt
   „Keine Treffer", und kurz nachdem du aufhörst zu tippen, erscheint **von selbst** die Gruppe
   **„SongSelect · N Treffer zu …"** – ohne Knopfdruck. Achte darauf, dass sie nicht bei jedem Buchstaben
   neu lädt. Gibt es das Wort bei euch doch, steht stattdessen **„Bei SongSelect nach … suchen"** unter
   den Treffern – antippen. Dann dasselbe mit einer **CCLI-Nummer** (7 Ziffern): genau ein Treffer. Eine
   kürzere Nummer läuft nicht von selbst, nur über das Angebot. Eine erfundene Nummer muss den Hinweis
   bringen, dass man auch den Titel eintippen kann.
3. Einen Treffer antippen: erst die **Vorschau** mit dem Liedtext (TF-LIB-07), darin **„Als neues Lied
   anlegen …"**. **„Neues Lied" öffnet sich gefüllt:** Titel, Autoren, Nummer und Tonart stehen drin, das
   Copyright erscheint einen Moment später.
4. **Ohne Kategorie** prüfen, dass „Lied anlegen" **gesperrt** ist. Dann eine Kategorie antippen.
5. **Lied anlegen** – in der Erfolgsansicht steht bei einem SongSelect-Lied **„Notenblatt bearbeiten"**
   (04.09.2026): Antippen zeigt das geholte ChordPro im Editor; eine Zeile ändern. **Am Rechner jetzt Escape
   drücken:** Der Editor bleibt offen, die Änderung steht noch da (02.12.2026 – vorher schloss Escape das Fenster
   samt Editor, aus dem Ablauf heraus wurde dabei schon verknüpft). Dann **Speichern**: Der Editor schließt sich,
   die Erfolgsansicht steht wieder da. Dann
   **Lied öffnen**: Das Blatt muss Akkorde **und die Änderung** zeigen. In ChurchTools liegt weiter genau
   **eine** `<Titel>.chordpro` – ersetzt, nicht danebengelegt.
6. In ChurchTools nachsehen: Kategorie, Autor, CCLI, Copyright, Arrangement, Notenblatt.
7. Jetzt der Weg für **eigene** Lieder: unten auf **Lieder**, dann am iPad/Rechner oben rechts der grüne Knopf
   **„+ Neues Lied"**, am Handy das runde **grüne Plus** unten rechts (seit 29.10.2026, grün seit B8).
   Es öffnet sich **dieselbe Suche** wie im Ablauf (04.09.2026). Einen Titel tippen, den es bei euch
   gibt: Ein Tipp auf die Zeile **öffnet das Blatt** – kein Plus, keine Vorschau (nichts anzulegen).
   Einen Titel tippen, den es nirgends gibt, dann oben rechts **„Selbst eintippen"**: Das leere Formular
   kommt **mit dem getippten Titel als Liedname**. Kategorie wählen, die **Tonart** antippen und im Fenster „Tonart
   wählen“ (wie beim Transponieren, seit 18.12.2026 statt Eintippen) z. B. **G** wählen, anlegen. In der Erfolgsansicht
   steht jetzt **„Notenblatt schreiben"** (04.09.2026): Antippen öffnet den Editor **ohne
   Versionsname-Feld**, mit `{title: …}`, `{key: …}` und – falls eingetragen – `{ccli: …}` als Gerüst.
   Ein paar Zeilen tippen, **Speichern**: Der Editor schließt sich, der Satz heißt „… ist angelegt – mit
   Notenblatt". **Lied öffnen**: Das Blatt zeigt den Text. In ChurchTools liegt am Arrangement genau
   **eine** Datei `<Titel>.chordpro`. Nichts öffnet sich von selbst – der Editor ist ein Angebot.
   Wer den Knopf nicht drückt, bekommt ein Lied ohne Notenblatt – das ist weiterhin richtig.
8. Einen Namen eintippen, den es schon gibt: Es muss eine **Warnung** erscheinen, das Anlegen aber
   erlaubt bleiben.
9. Dasselbe mit einer **CCLI-Nummer, die es schon gibt**: Hier muss der Server **ablehnen** und sagen,
   welches Lied sie schon hat.
10. Zum Schluss den Ablauf-Weg zu Ende: Nach dem Anlegen aus Schritt 1–5 **„Zurück zum Eintrag"** → im
    Fenster **„Neuer Eintrag"** steht das neue Lied, **Hinzufügen** → es steht **im Ablauf**, genau
    einmal (seit 05.10.2026 trägt „Neues Lied" nichts mehr selbst ein).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/lied/NewSongSheet.tsx`, `ui/lied/editor/ChordEditor.tsx`, `ui/lied/SongPicker.tsx`, `ui/lied/useLiedSuche.ts`, `ui/lied/SongSelectTrefferListe.tsx`, `ui/lied/useNeuesLied.ts`, `server/src/services/setlistBuilder.ts`, `ui/lied/liedFormular.ts`, `client/src/pages/AllSongs.tsx`, `server/src/services/songVerwaltung.ts`, `server/src/services/ctSongCategories.ts`, `ui/lied/LiedVerknuepfen.tsx`
- **Automatisiert:** teilweise – `ui/lied/liedFormular.test.ts`, `ui/lied/useNeuesLied.test.tsx` (Gerüst vs. geholtes Blatt, Speichern zieht das Ergebnis nach), `ui/lied/NewSongSheet.test.tsx` (Knopf, Editor ohne Versionsname, nichts öffnet sich von selbst; Escape im Editor schließt und verknüpft nicht, das Fenster tritt zurück, der Editor liegt in der Fenster-Ebene), `server/src/services/arrangementFileVerwaltung.test.ts` (`originalNotenblattSchreiben`: erst hochladen, dann ersetzen; Versionen bleiben), `ui/lied/SongSelectTrefferListe.test.tsx`, `server/src/services/songVerwaltung.test.ts`; von Hand bleibt das Zusammenspiel mit ChurchTools und CCLI
- **Historie:** #322, #378 (Wegwahl weg, Suche im Einfüge-Dialog), 02.12.2026 (Escape im Editor – zweite Stelle zu #1231, #1234); 02.12.2026 Handtest `staging-main-4430e9d` in der Test-Instanz: Escape im Notenblatt-Editor nach dem Anlegen – aus dem Liederheft („Neues Lied“) und aus dem Ablauf („Lied verknüpfen“): Editor bleibt offen, Änderung bleibt stehen, aus dem Ablauf wird nichts verknüpft – bestanden

</details>

### TF-LIB-06 · Ein Suchfeld beim Einfügen – Bibliothek zuerst, SongSelect und Liedtexte darunter

**Das brauchst du:** Einen **Test-Termin** und ein Konto **mit** dem Recht, Lieder zu bearbeiten – wenn
möglich zusätzlich eines **ohne**.

**Das muss passieren:** Es gibt **keinen Umschalter** über der Liste – nur ein Suchfeld. Die Bibliothek
filtert beim Tippen; **unter** den Treffern stehen die Angebote **„Auch in den Liedtexten nach … suchen"**
und **„Bei SongSelect nach … suchen"**. Findet die Bibliothek **nichts**, sucht SongSelect **von selbst**.

1. Test-Termin öffnen → **Bearbeiten** → schwebendes **Plus** → **Lied verknüpfen**. Über der Liste steht **nur ein
   Suchfeld** – kein Bibliothek/Liedtexte/SongSelect.
2. Ein Wort tippen, das ein eigenes Lied trifft (z. B. den Anfang eines Titels): Die Bibliothek zeigt
   Treffer. **Darunter** stehen die beiden Angebote. Es darf **keine** SongSelect-Anfrage gelaufen sein –
   keine SongSelect-Treffer, kein Ladehinweis.
3. Auf **„Bei SongSelect nach … suchen"** tippen: Die Treffer erscheinen darunter mit der Überschrift
   **„SongSelect · N Treffer zu …"**. Ein Zeichen im Suchfeld ändern: Die SongSelect-Gruppe verschwindet,
   das Angebot ist wieder da.
4. Ein Wort tippen, das **kein** eigenes Lied trifft (z. B. „Wo ich auch stehe"): Unter „Keine Treffer"
   erscheint **ohne weiteren Tipp** die SongSelect-Gruppe – nach einem kurzen Moment (die Suche wartet, bis
   man aufhört zu tippen).
5. Auf **„Auch in den Liedtexten nach … suchen"** tippen: Die Treffer erscheinen mit dem Ausschnitt um die
   Fundstelle. Die Liedtextsuche läuft **nie** von selbst – auch nicht bei „Keine Treffer".
6. Im Ablauf einen **vorhandenen** Eintrag antippen → **Lied verknüpfen**: dasselbe Suchfeld, **mit**
   SongSelect und **„Neues Lied"** oben rechts (seit #391). Beides führt ins Anlege-Formular; danach steht
   das Lied im Dialog **vorgemerkt** („Wird beim Speichern verknüpft.") – geschrieben wird erst mit
   **Speichern** (TF-EDIT-07). Die Liedtexte gibt es hier auch.
7. Unten auf **Lieder** (Liederheft): dasselbe Suchfeld, dieselbe Sortierleiste, **kein SongSelect**.
   Unter einer leeren oder gefüllten Liste steht „Auch in den Liedtexten nach … suchen". Bei **einem**
   Lied muss im Listenkopf **„1 Lied"** stehen, nicht „1 Lieder". Erst **„Neues Lied"** (grüner Knopf bzw.
   Plus) öffnet die Suche **mit** SongSelect (siehe TF-LIB-03, Schritt 7).
8. Mit einem Konto **ohne** das Recht, Lieder zu bearbeiten: **SongSelect** fehlt überall, „Neues Lied"
   ebenso (weder grüner Knopf noch Plus). **Liedtexte** bleibt – Suchen darf jeder.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/lied/useLiedSuche.ts`, `ui/lied/LiedSucheKopf.tsx`, `ui/lied/SucheAngebot.tsx`, `ui/lied/SongPicker.tsx`, `client/src/pages/AllSongs.tsx`, `ui/lied/LiedVerknuepfen.tsx`
- **Automatisiert:** teilweise – `ui/lied/useLiedSuche.test.ts` (SongSelect fragt von selbst NUR bei leerer Bibliothek, nie unter drei Zeichen, nie ohne Lizenz/Anlege-Weg; Angebot schickt sofort; Treffer gelten nur, solange der Begriff steht; Liedtexte nie von selbst), `ui/lied/SongPicker.test.tsx` (Angebot statt Anfrage bei Treffern, automatische Suche bei leerer Bibliothek, kein SongSelect ohne Anlege-Weg, kein Umschalter), `ui/lied/LiedSucheKopf.test.tsx`, `ui/lied/SucheAngebot.test.tsx`, `ui/lied/songFilter.test.ts` (die Einzahl); von Hand bleibt das Zusammenspiel gegen echtes SongSelect und dass im Liederheft wirklich kein SongSelect erscheint (beim Verknüpfen gibt es ihn seit #391 – TF-EDIT-07)
- **Historie:** #378 (erster Anlauf Umschalter 14.08.2026, umgebaut nach Rückmeldung Alwin 03.09.2026)

</details>

### TF-LIB-04 · Stammdaten eines Liedes ändern und löschen

**Das brauchst du:** Ein Konto, das in ChurchTools Lieder bearbeiten darf, und ein **Testlied** aus
TF-LIB-03 – **nicht ein echtes Gemeindelied.** Dieser Test schreibt und löscht in ChurchTools.

**Das muss passieren:** Geänderte Felder stehen in ChurchTools – und **die nicht angefassten Felder
stehen unverändert daneben.** Das ist der eigentliche Prüfpunkt: ChurchTools ersetzt beim Speichern
den ganzen Datensatz, und die App muss den Rest bewahren.

1. Ein Lied öffnen, das gewählte Lied oben antippen, **Bearbeiten › „Lied und Arrangements …"** wählen. Prüfen: Alle Felder sind mit dem
   gefüllt, was in ChurchTools steht.
2. **Speichern muss gesperrt sein**, solange nichts geändert ist.
3. Nur den **Namen** ändern und speichern. Danach in ChurchTools nachsehen: Der Name ist neu –
   **Autor, CCLI-Nummer und Copyright stehen unverändert da.**
4. Den **Autor leeren** und speichern. In ChurchTools muss das Feld nun leer sein, die übrigen
   unberührt.
5. Die **Kategorie** wechseln (z. B. auf „Inaktive Songs") und speichern; in ChurchTools prüfen.
6. Eine **CCLI-Nummer eintragen, die ein anderes Lied schon hat**: Das muss abgelehnt werden, mit
   Nennung des anderen Liedes. Die eigene Nummer erneut zu speichern muss dagegen gehen.
7. Zurück im **Liederheft**: den **Stift** in der Liedzeile antippen – dasselbe Blatt, gleicher Ablauf.
   Dort auf **„Notenblatt bearbeiten"** (04.09.2026): Der Editor öffnet sich **ohne Versionsname-Feld**
   mit dem aktuellen Original-Notenblatt (oder einem Gerüst, wenn es keines gibt). Eine Zeile ändern,
   **Speichern**: Editor zu, Meldung „Das Notenblatt von … wurde gespeichert." Das Lied öffnen – das
   Blatt zeigt die Änderung. In ChurchTools: weiter genau **eine** `<Titel>.chordpro`, eigene Fassungen
   `(App)` unverändert.
   **Seit #1231 auch aus dem geöffneten Lied:** Lied-Menü › „Lied und Arrangements …" › **„Notenblatt bearbeiten"** –
   der Editor liegt **sichtbar oben** und lässt sich bearbeiten; das Stammdaten-Fenster ist so lange weg (vorher öffnete
   der Editor unsichtbar darunter, man hing im Fenster fest). Vorher den Liednamen ändern, ohne zu speichern, dann
   „Notenblatt bearbeiten" → **Abbrechen**: Das Stammdaten-Fenster ist wieder da, der geänderte Name steht noch drin.
   Derselbe Editor kommt direkt über Lied-Menü › **„Notenblatt bearbeiten"**; Speichern → Meldung, zurück im Blatt.
   Im Flugmodus „Notenblatt bearbeiten" → das Fenster sagt „Das Notenblatt konnte nicht geladen werden.“ mit
   „Erneut versuchen“ (vorher geschah still nichts).
8. **Löschen:** unten „Lied löschen …". Die Rückfrage muss die **Folgen** nennen (Arrangements,
   Notenblätter, Dateien, Ablauf). **Abbrechen** darf nichts tun.
9. Nun wirklich löschen. Aus dem geöffneten Lied heraus muss die App die Blatt-Ansicht **verlassen**;
   im Liederheft verschwindet das Lied aus der Liste. In ChurchTools nachsehen: Es ist weg.
10. Zum Schluss mit einem Konto **ohne** das Recht „Lieder bearbeiten" nachsehen: Weder „Lied und Arrangements …"
    im Lied-Menü noch der Stift im Liederheft dürfen erscheinen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/EditSongSheet.tsx`, `client/src/components/OriginalNotenblatt.tsx`, `ui/lied/useNotenblatt.ts`, `ui/lied/SongFields.tsx`, `ui/lied/liedFormular.ts`, `client/src/components/SongMenu.tsx`, `client/src/pages/AllSongs.tsx`, `server/src/services/songPayload.ts`, `server/src/services/songVerwaltung.ts`, `server/src/services/ctWrite.ts`
- **Automatisiert:** teilweise – `server/src/services/songPayload.test.ts` (Feld-Erhalt!), `server/src/services/songVerwaltung.test.ts`, `ui/lied/liedFormular.test.ts`, `client/src/components/EditSongSheet.test.tsx` (auch „Notenblatt bearbeiten": Editor ohne Versionsname, Speichern meldet; seit #1231: Fenster weg, solange der Editor offen ist, Eingaben bleiben, Ladefehler mit „Erneut versuchen“), `ui/lied/useNotenblatt.test.tsx`; von Hand bleibt, dass ChurchTools die Felder wirklich behält und das Original ersetzt statt danebengelegt wird
- **Historie:** #322; #1231 (Editor lag unter dem Stammdaten-Fenster, Alwin 02.12.2026)

</details>

### TF-LIB-10 · Neue Tonart steht sofort im Ablauf

**Das brauchst du:** Ein Konto mit „Lieder bearbeiten“, ein **Testlied** (nicht ein echtes Gemeindelied) in einem
Ablauf, Rechner, iPad und Handy. Dieser Test schreibt in ChurchTools – am Ende die alte Tonart wieder eintragen.

**Das muss passieren:** Nach dem Speichern einer neuen Tonart zeigt das offene Liedblatt sie **sofort** – im Kopf des
Blatts, in der Ablauf-Leiste oben und in der Liederliste. Vorher dauerte es bis zum nächsten Abgleich (Minuten).

1. Den Ablauf öffnen, das Testlied aufschlagen, die Tonart oben in der Leiste merken (z. B. „E“).
2. Lied-Menü › „Lied und Arrangements …“ › das Standard-Arrangement › **Tonart** ändern (z. B. „F“) › **Speichern** ›
   **Schließen**.
3. Ohne Neuladen: Leiste oben und Blattkopf zeigen „F“. Zurück in den Ablauf und wieder hinein: weiter „F“.
4. Liederheft: In der Zeile des Liedes steht „F“.
5. Dasselbe mit „Notenblatt bearbeiten“ (eine Zeile ändern, speichern): Das offene Blatt zeigt den neuen Text sofort.
6. **Leiste oben:** Nummer, Titel, Tonart und Fassungsname („1 Treu E · Alwin Test ⌄“) stehen auf **einer**
   Grundlinie – am Rechner, am iPad und am Handy hochkant (dort größere Schrift).
7. **Leiste und Blatt gleich (#1240):** Nach jeder Tonart-Änderung (Arrangement, Editor mit „Transponieren“) zeigen
   die Leiste oben und der Blattkopf dieselbe Tonart, und die Akkorde stehen darin – **ohne** „Transponieren“ ›
   Original. Auch nach Verlassen und erneutem Öffnen des Liedes. Hattest du das Original vorher persönlich
   transponiert, gilt nach dem Umschreiben im Editor wieder die Tonart des Arrangements.
8. Tonart wieder auf den alten Wert stellen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/hooks/musikLiedZugriff.ts`, `client/src/utils/blattSignatur.ts`, `client/src/hooks/useServices.ts`, `ui/lied/liedDaten.ts`, `ui/lied/useNotenblatt.ts`, `client/src/components/AblaufLeiste.tsx`, `client/src/components/BlattKopf.module.scss`
- **Automatisiert:** weitgehend – `client/src/hooks/aenderungErneuertAblauf.test.tsx` (Arrangement ändern, Standard wechseln, Notenblatt speichern → Ablauf veraltet), `client/src/hooks/musikLiedZugriff.test.ts`, `client/src/components/ablaufLeisteGrundlinie.test.tsx` (Aufbau + Grundlinien-Regel), `client/src/utils/blattSignatur.test.ts` (Blatt zeichnet bei neuer Tonart neu, #1240); von Hand bleibt der Blick aufs Gerät
- **Historie:** #1231 (Alwin 02.12.2026). Nachgemessen in der Test-Instanz: ChurchTools liefert die neue Tonart im Ablauf sofort (`agenda` → `song.key`), es fehlte nur das Neuladen in der App. Gemessen im Browser (Demo): vorher saßen Nummer und Tonart 1 px über der Grundlinie des Titels, danach alle gleich (Rechner, iPad, Handy).

</details>

### TF-VER-01 · Eigene Fassung anlegen, ändern, löschen

**Das brauchst du:** Ein Lied, das du bearbeiten darfst.

**Das muss passieren:** „Akustik" steht zur Auswahl, deine Änderung erscheint im Blatt. In
ChurchTools liegt eine Datei mit erkennbarem Namen („… — Akustik (App).chordpro"). Nach dem Löschen
ist sie weg und die App zeigt wieder das Original.

1. Das Lied öffnen, oben auf den **Liedtitel** tippen.
2. **Neue Version…** wählen und „Akustik" als Namen eintragen.
3. Im Editor eine Textzeile ändern und **Speichern**.
4. Das Blatt ansehen.
5. In ChurchTools beim Lied nachsehen, welche Datei dort liegt.
6. In der App: Liedtitel → **„Akustik" bearbeiten** → Namen ändern und speichern; danach Liedtitel →
   Version → löschen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/lied/editor/ChordEditor.tsx`, `ui/lied/editor/ChordProInput.tsx`, `server/src/services/arrangementFiles.ts`, `server/src/services/setlistBuilder.ts`
- **Automatisiert:** teilweise – `server/src/services/setlistBuilder.test.ts` (Namensgebung)
- **Historie:** #37, #34

</details>

### TF-VER-02 · Tastatur im Editor

**Das brauchst du:** iPhone oder iPad.

**Das muss passieren:** Die Schreibstelle bleibt **über** der Tastatur sichtbar. Nach dem Schließen
sitzt die Ansicht wieder normal.

1. Ein Lied öffnen, Liedtitel antippen, eine eigene Version zum Bearbeiten öffnen.
2. **In die Mitte** des Textes tippen.
3. Fünf, sechs Zeilen eintippen.
4. Schließen und die obere Leiste ansehen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/lied/editor/ChordEditor.tsx`, `ui/fenster/useOverlayKeyboardInset.ts`
- **Automatisiert:** teilweise – `ui/fenster/useOverlayKeyboardInset.test.tsx`
- **Historie:** #207

</details>

### TF-VER-03 · Eigene Überschrift für ein Lied setzen

**Das brauchst du:** Ein Lied, das du bearbeiten darfst, und einen Ablaufplan, in dem es vorkommt.

**Das muss passieren:** Die neue Überschrift steht **auf dem Blatt** – und zwar dieselbe, die du in
der Vorschau rechts gesehen hast. Sie steht auch oben in der Kopfzeile und im Ablaufplan.

**Eine Stelle ändert sich absichtlich NICHT:** Unter **Lieder** steht weiter der Name, den das
Lied in ChurchTools trägt. Das ist so gewollt und kein Fehler – die Liste kennt den Liedtext nicht.

1. Das Lied öffnen, oben auf den **Liedtitel** tippen und **Bearbeiten (neue Version)** (bzw.
   „„…" bearbeiten") wählen – der Editor öffnet sich.
2. In der Zeile `{title: …}` die Überschrift ändern, z. B. auf
   `{title: Mottosong AC26 - Auf dich will ich bauen}`.
3. Die **Vorschau rechts** ansehen und dir die Überschrift merken.
4. **Speichern** und zurück zum Blatt.
5. Die Überschrift auf dem Blatt mit der aus Schritt 3 vergleichen – sie muss gleich sein.
6. Oben in die **Kopfzeile** schauen.
7. Zum Ablaufplan des Gottesdienstes wechseln, in dem das Lied vorkommt.
8. Unten auf **Lieder** tippen und das Lied suchen (hier steht der ChurchTools-Name).
9. Zurück in den Editor: die Zeile `{title: …}` ganz löschen und speichern. Jetzt muss überall
   wieder der ChurchTools-Name stehen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/lied/chordPdf.ts`, `ui/lied/editor/PdfPreview.tsx`, `server/src/services/setlistBuilder.ts`, `server/src/services/chordproMeta.ts`
- **Automatisiert:** teilweise – `server/src/services/buildSong.head.test.ts`, `ui/lied/chordPdf.test.ts` (`chartHead`); von Hand bleibt das Zusammenspiel aus Vorschau, Kopfzeile, Ablaufplan und Bibliothek
- **Historie:** #236

</details>

### TF-ADMIN-01 · Verwaltung nur für Berechtigte

**Das brauchst du:** Ein Konto **ohne** Admin-Recht und eines **mit**.

**Das muss passieren:** Die Verwaltungs-Einstellungen erscheinen **nur** beim Admin. Beim normalen
Konto sind sie gar nicht sichtbar – nicht ausgegraut, sondern weg.

1. Mit dem normalen Konto anmelden, unten auf **Einstellungen** tippen, ganz durchscrollen.
2. Abmelden, mit dem Admin-Konto anmelden.
3. Wieder **Einstellungen** öffnen und vergleichen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/pages/Settings.tsx`, `client/src/components/VerwaltungFenster.tsx`, `client/src/components/VerwaltungZeilen.tsx`, `client/src/hooks/useVerwaltung.ts`, `server/src/controllers/siteConfigController.ts`, `server/src/routes/siteConfig.ts`
- **Automatisiert:** teilweise – `server/src/controllers/siteConfigController.trim.test.ts`
- **Historie:** #152

</details>

### TF-ADMIN-02 · Hinweis auf eine neue Version

**Das muss passieren:** Der Hinweis erscheint unten über der Tab-Leiste; **Jetzt laden** lädt neu. Danach steht unter **Einstellungen** die
neue Versionsnummer.

1. Nach einem Release die App öffnen (oder offen lassen).
2. Im Hinweis unten auf **Jetzt laden** tippen.
3. Unten auf **Einstellungen** und ganz unten die Versionsnummer ansehen.
4. Beim nächsten Release: App offen lassen, kurz in eine andere App und zurück, etwas warten → der Hinweis kommt von
   selbst. **Später** tippen, dann **Einstellungen** → **Nach Updates suchen**: „Neue Version gefunden“, der Hinweis ist
   wieder da, **Jetzt laden** lädt die neue Version.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/hooks/useUpdateCheck.ts`, `client/src/hooks/useSwUpdate.tsx`, `client/src/components/UpdateBanner.tsx`, `server/src/services/updateCheck.ts`
- **Automatisiert:** teilweise – `server/src/services/updateCheck.test.ts`, `client/src/hooks/useSwUpdate.test.tsx`
- **Historie:** –

</details>

### TF-LIB-07 · Liedtext-Vorschau vor dem Einfügen

**Das brauchst du:** Einen **Test-Termin**, zwei Lieder mit **gleichem oder ähnlichem Titel** und ein
Lied **ohne** Notenblatt als Gegenprobe. Für Schritt 6 ff. ein Konto mit SongSelect-Lizenz.

**Das muss passieren:** Jede Zeile hat **zwei Knöpfe**: das **Auge** (oder ein Tipp auf die Zeile) zeigt
**erst den Liedtext**, und darin steht der Knopf zum Einfügen; das **Plus** fügt sofort ein. Beim
Durchsehen der Liste passiert von allein nichts.

1. Test-Termin öffnen → **Bearbeiten** → schwebendes **Plus** → **Lied verknüpfen**.
2. Ein Lied **antippen** (oder auf das **Auge** rechts in der Zeile): Es muss die **Vorschau** kommen –
   Titel, Autor, Tonart und der **ganze Liedtext mit Abschnitten** (Vers 1, Chorus …, wie auf dem
   Blatt), bei langen Liedern **scrollbar** – **und das Lied darf NICHT sofort im Ablauf landen.**
   Der **Pfeil** neben dem Titel führt zur Liste zurück, der Suchbegriff steht noch da. Beim
   **Verknüpfen** heißt der Knopf unten **„Abbrechen"** und verlässt die Suche ganz.
3. In der Vorschau **„Mit diesem Eintrag verknüpfen"** → im Fenster „Neuer Eintrag" **Hinzufügen**: Jetzt steht
   es im Ablauf, genau einmal.
4. Erneut **Plus** → **Lied verknüpfen**, diesmal das **Plus** rechts in der Zeile: Das Lied muss **sofort** ins
   Fenster „Neuer Eintrag" übernommen werden, **ohne** Vorschau – dann **Hinzufügen**. Das ist der kurze
   Weg für den Gottesdienst.
5. Ein Lied **ohne Notenblatt** antippen: Es muss dastehen, dass kein Liedtext vorliegt – und
   **Einfügen muss trotzdem gehen**. Keine leere Fläche, keine Fehlermeldung.
6. Einen Titel tippen, den es bei euch **nicht** gibt – die Gruppe **„SongSelect · N Treffer"**
   erscheint darunter. Eine SongSelect-Zeile **antippen**: Die Vorschau zeigt CCLIs Liedtext **mit
   Abschnitten** („Vers 1", „Chorus 1"), Autoren, **CCLI-Nummer** rechts oben und darunter den
   **CCLI-Lizenzhinweis** („For use solely with the SongSelect Terms of Use …"). **Der Hinweis MUSS da
   sein** – CCLI schickt ihn mit dem Text mit.
7. **Zurück** und denselben Treffer **erneut** antippen: Der Text muss **sofort** da sein. Das belegt den
   Zwischenspeicher – ein Lied wird bei CCLI nur **einmal** abgerufen.
8. In der Vorschau **„Als neues Lied anlegen …"**: Es öffnet sich das gefüllte Formular. Dasselbe muss
   das **Plus** an einer SongSelect-Zeile tun – direkt, ohne Vorschau. (Weiter wie in TF-LIB-03 –
   **Achtung, das legt ein echtes Lied in ChurchTools an.**)
9. Zwei gleichnamige Lieder nacheinander in der Vorschau ansehen und am Text erkennen, welches das
   gesuchte ist. Das ist der eigentliche Zweck.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/lied/LiedVorschau.tsx`, `ui/lied/LiedZeile.tsx`, `ui/lied/SongPicker.tsx`, `client/src/hooks/useServices.ts`, `server/src/services/ctSongSelect.ts`, `server/src/services/songTextIndex.ts`, `server/src/controllers/liederController.ts`, `server/src/controllers/songSelectController.ts`
- **Automatisiert:** teilweise – `ui/lied/LiedZeile.test.tsx` (Zeile = Vorschau, Plus = einfügen, getrennt), `ui/lied/SongPicker.test.tsx` (in der Liste wird NICHT abgefragt, Antippen führt in die Vorschau, Plus fügt sofort ein, Plus an der SongSelect-Zeile öffnet das Formular ohne Textabruf), `ui/lied/LiedVorschau.test.tsx` (ohne Text bleibt Einfügen möglich, Fehler ≠ „kein Text", der CCLI-Hinweis wird gezeigt), `server/src/services/songTextIndex.test.ts` (Index wird benutzt statt gebaut, genau ein Download); von Hand bleibt das Zusammenspiel mit CCLI und die Frage, ob die Vorschau im Gottesdienst als Umweg stört
- **Historie:** #379 (als Zwischenschritt umgebaut, Rückmeldung Alwin 14.08.2026; zwei Knöpfe je Zeile, Rückmeldung Alwin 04.09.2026)

</details>

### TF-LIB-08 · Das Lied gibt es schon – die Rückfrage

⚠️ **Legt ein echtes Lied in ChurchTools an** (Schritt 5) – hinterher dort wieder wegräumen.

**Das brauchst du:** SongSelect-Lizenz, das Recht, Lieder zu bearbeiten, und ein Lied in eurer
Bibliothek, dessen **CCLI-Nummer** du kennst (in der Liederliste unter dem Titel, oder in ChurchTools
am Lied).

**Das muss passieren:** Die App fragt **vor** dem Anlegen, statt hinterher eine Fehlermeldung zu
zeigen. Und während ein Lied angelegt wird, warnt sie **nicht** vor dem Lied, das sie gerade selbst
anlegt (#395).

1. Termin öffnen → **Bearbeiten** → schwebendes **Plus** → **Lied verknüpfen**. Die CCLI-Nummer eines vorhandenen
   Liedes eintippen: Es steht in der Bibliothek ganz oben. **Nicht** antippen, sondern über
   **„Neues Lied"** ins Formular gehen und die Nummer im Feld **CCLI-Nummer** eintragen. Kategorie
   wählen, **Lied anlegen**.
2. Es öffnet sich **„Dieses Lied gibt es schon"** mit Name, Autor, Nummer und Tonart des vorhandenen
   Liedes. **In ChurchTools ist nichts angelegt worden.**
3. **„<Name>" verwenden** antippen: Das vorhandene Lied steht im Fenster „Neuer Eintrag"; **Hinzufügen** →
   es steht im Ablauf – kein zweites Lied. Gegenprobe
   in ChurchTools: Es gibt den Titel weiterhin nur einmal.
4. Dasselbe im Fenster **Lied verknüpfen** (Punkt antippen → Lied verknüpfen → Neues Lied): Dort wird
   das vorhandene Lied **vorgemerkt** („Wird beim Speichern verknüpft."), geschrieben erst mit
   **Speichern**. Und im **Liederheft** („Neues Lied" im Listenkopf): Dort **öffnet** sich das
   vorhandene Lied.
5. **Trotzdem neu anlegen:** Schritte 1–2 wiederholen, diesmal **„Trotzdem neu anlegen"**. Das Lied
   entsteht – in ChurchTools **ohne** CCLI-Nummer (die bleibt beim vorhandenen). Kam der Weg über
   einen SongSelect-Treffer, hängt das **Notenblatt trotzdem** am Arrangement.
6. **Zurück zum Formular:** Schritte 1–2, dann **„Zurück zum Formular"** – alle Eingaben stehen noch,
   nichts wurde angelegt.
7. **Die falsche Warnung von früher:** Ein Lied über einen **SongSelect-Treffer** anlegen (Titel, den
   es bei euch nicht gibt). Während der Knopf **„Wird angelegt …"** zeigt, darf **keine** Warnung
   „… gibt es schon" erscheinen. Vorher tat sie das – für das Lied, das die App selbst gerade anlegte.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `ui/lied/LiedSchonVorhanden.tsx`, `ui/lied/NewSongSheet.tsx`, `ui/lied/liedFormular.ts`, `shared/lieder/index.ts`, `ui/lied/LiedVerknuepfen.tsx`, `client/src/pages/AllSongs.tsx`
- **Automatisiert:** teilweise – `ui/lied/NewSongSheet.test.tsx` (Rückfrage statt Anlegen, verwenden, trotzdem ohne Nummer, zurück, keine Warnung während des Anlegens), `ui/lied/liedFormular.test.ts` (`vorhandenesLied`: führende Null, Leerzeichen, eigenes Lied; `notenblattPlan` fällt auf den Treffer zurück), `ui/lied/LiedVerknuepfen.test.tsx` (vorgemerkt statt geschrieben); von Hand bleibt, dass ChurchTools wirklich kein zweites Lied anlegt und das Notenblatt am zweiten Lied hängt
- **Historie:** #395 (20.09.2026), gemeldet von Alwin beim Durchklicken von #391

</details>

### TF-LIB-09 · Arrangements verwalten

**Das brauchst du:** Ein **Testlied**, das du anlegen und wieder löschen darfst – wie in TF-LIB-03,
**nicht ein echtes Gemeindelied.** Dieser Test schreibt in ChurchTools, und zwar für alle. Lege dem
Testlied vorher in ChurchTools ein **zweites Arrangement** an oder mache das hier in Schritt 6.

Führt eure Gemeinde **keine Liedquellen** (ChurchTools → Einstellungen → Liedquellen), fehlen
„Quelle" und „Liednummer" im Fenster. Das ist richtig so – dann überspringst du Schritt 3.

**Das muss passieren:** Was du hier änderst, steht danach **genauso in ChurchTools** – und nichts
anderes hat sich dabei verändert. Genau darauf zielt Schritt 2: Ein unvollständiger Schreibvorgang
würde Tonart, Tempo und Länge löschen, und das ließe sich über die App nicht zurückholen.

1. **Liederheft** → beim Testlied auf den **Stift** tippen. Unter den Stammdaten steht
   **„Arrangements"** mit allen Arrangements; beim Standard steht „STANDARD". Unter dem Namen
   stehen Tonart, Tempo, Takt, Länge und – falls gesetzt – Quelle und Liednummer.
2. **Ein Arrangement antippen** und **nur die Tonart** ändern, dann **Speichern**. Die Tonart wird nicht
   eingetippt: Ein Tipp auf das Feld öffnet **„Tonart wählen“** mit Dur und Moll – dasselbe Fenster wie beim
   Transponieren, die aktuelle Tonart ist blau. Eine Tonart antippen → das Fenster schließt, das Feld zeigt sie;
   „Ohne Tonart“ leert es. In ChurchTools nachsehen: Die Tonart ist neu, **Tempo, Takt, Länge und Beschreibung stehen
   unverändert da**.
3. Dasselbe Arrangement erneut öffnen, eine **Liednummer** eintippen, ohne eine Quelle zu wählen.
   Unter dem Feld steht der Hinweis, dass ChurchTools das nicht speichert, und **„Speichern" bleibt
   grau**. Eine **Quelle** wählen → der Hinweis ist weg, Speichern geht. Danach steht in ChurchTools
   beides.
4. **Länge** auf `4` : `05` setzen, speichern. ChurchTools zeigt **4:05** – nicht 4 Sekunden und
   nicht 245 Minuten. Dann **Tempo** auf `5` setzen: Unter dem Feld steht, dass das Tempo zwischen
   20 und 300 liegen muss, und **„Speichern" bleibt grau** – dasselbe bei `400`. Mit `120` ist der
   Hinweis weg und Speichern geht. (Vorher nahm das Fenster 1 bis 999 an; gespeichert wurde es, aber
   Metronom und Tempo-Puls spielten es dann nicht, ohne ein Wort dazu.)
5. Ein Arrangement öffnen, das **nicht** der Standard ist → **„Zum Standard machen"**. In der Liste
   wandert die Marke, und in ChurchTools ist es ebenfalls der Standard. Beim Standard-Arrangement
   selbst gibt es diesen Knopf **nicht**.
6. **„Weiteres Arrangement"** → Namen eintippen → Speichern. Es erscheint in der Liste und **ist
   nicht** der Standard.
7. **Löschen:** Beim Standard-Arrangement gibt es **kein** „Arrangement löschen". Bei einem anderen
   schon; die Rückfrage nennt die Folgen und, falls welche dranhängen, die **Anzahl der Dateien**.
   Bestätigen → es ist weg, auch in ChurchTools. Bleibt nur noch **ein** Arrangement übrig, ist der
   Löschen-Knopf wieder verschwunden.
8. Zum Schluss das Testlied löschen (**„Lied löschen …"**).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/components/ArrangementSheet.tsx`, `ui/lied/TonartFeld.tsx`, `ui/lied/TonartFenster.tsx`, `client/src/components/ArrangementListe.tsx`, `ui/lied/arrangementFormular.ts`, `client/src/components/EditSongSheet.tsx`, `server/src/services/arrangementVerwaltung.ts`, `server/src/services/arrangementPayload.ts`, `server/src/services/ctSongSources.ts`, `server/src/services/ctWrite.ts`
- **Automatisiert:** teilweise – `server/src/services/arrangementVerwaltung.test.ts` (beide Löschsperren, Quelle unbekannt, Liednummer ohne Quelle, Standardwechsel wird nachgesehen, unsinniges Tempo wird `null` statt `NaN`), `server/src/services/arrangementPayload.test.ts` (nichts nebenbei löschen, alle acht Felder, aus unsinnigem `bpm` gar kein Tempo), `ui/lied/arrangementFormular.test.ts` (Länge hin und zurück, nur Geändertes schicken, Tempo-Bereich gegen `@shared/tempo`), `client/src/components/ArrangementSheet.test.tsx` und `EditSongSheet.test.tsx` (welche Knöpfe wann); von Hand bleibt, dass ChurchTools die Werte wirklich so übernimmt und beim Schreiben nichts verliert
- **Historie:** #396 (20.09.2026), gemessen mit `server/scripts/probe-arrangements.ts` und `-alt.ts`; Schritt 4b aus dem Code-Check (v2.25.1, 21.09.2026); Tonart wählen statt eintippen (Alwin, 18.12.2026, `ui/lied/TonartFeld.test.tsx`)

</details>

### TF-LIB-11 · Notenblatt aus dem Liedtext von SongSelect (Lied ohne Akkorde)

**Das brauchst du:** SongSelect-Recht in ChurchTools, die Test-Instanz und ein **Lied, zu dem CCLI keine Akkorde (kein
ChordPro), aber den Liedtext hat** – in der SongSelect-Suche steht dann „nur Text“ in der Unterzeile. Ein **Testlied**,
das du anlegen und wieder löschen darfst (wie in TF-LIB-03). Dieser Test schreibt in ChurchTools.

**Das muss passieren:** Das Lied bekommt ein Notenblatt **nur mit dem Text** (ohne Akkorde), darin der **Lizenzhinweis von
CCLI**. Es bleibt **keine** `.txt` und keine `.sng` im Arrangement zurück – nur das Notenblatt.

1. Plus › in der SongSelect-Suche das Lied „nur Text“ antippen › Kategorie wählen › **Anlegen**. Die Erfolgsansicht sagt
   „… mit Notenblatt aus dem Liedtext von SongSelect“ und darunter, dass die Akkorde im Editor ergänzt werden können.
2. **Notenblatt bearbeiten** tippen: Der Editor zeigt die Abschnitte („Vers 1“, „Chorus 1“ …) mit dem Text, ohne Akkorde.
   Der Hinweis von CCLI („For use solely with the SongSelect Terms of Use …“) ist Teil der Datei (Kopfzeile `{footer: …}`).
3. Lied-Menü › Bearbeiten › **Dateien verwalten**: Es liegt **ein** Notenblatt (`….chordpro`), **keine** `.txt`/`.sng`.
4. **Bestehendes Arrangement:** Ein zweites Testlied **ohne Notenblatt** und mit dieser CCLI-Nummer anlegen (z. B. über
   „Trotzdem neu anlegen“ ohne Nummer abbrechen, dann in ChurchTools die Nummer eintragen). **Dateien verwalten**: Dort
   steht **„Liedtext aus SongSelect holen …“** (nicht „Notenblatt aus SongSelect holen …“) – antippen, bestätigen. Das
   Notenblatt erscheint, `.txt`/`.sng` nicht.
5. Ein Lied **mit** Akkorden bei CCLI: Dort heißt der Eintrag weiterhin „Notenblatt aus SongSelect holen …“.
6. Beide Testlieder löschen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/lieder/liedtextBlatt.ts`, `shared/ct/songselect.ts`, `ui/lied/liedFormular.ts`, `ui/lied/useNeuesLied.ts`, `ui/lied/NewSongSheet.tsx`, `client/src/components/DateiFenster.tsx`, `client/src/components/ArrangementFilesSheet.tsx`, `client/src/hooks/useArrangementDateien.ts`, `server/src/controllers/songSelectController.ts`
- **Automatisiert:** weitgehend – `shared/lieder/liedtextBlatt.test.ts` (Umwandlung, Lizenzhinweis, BOM/CRLF), `shared/ct/songselect.test.ts` (Ablauf mit Attrappe: Import → schreiben → `.txt`/`.sng` gelöscht, Fehlerzweige, 502 beim ChordPro-Weg ergibt KEIN Text-Blatt), `ui/lied/liedFormular.test.ts` und `ui/lied/useNeuesLied.test.tsx` (Plan nach Format-Flags, Hand-Nummer), `client/src/components/DateiFenster.test.tsx` (welcher Eintrag), `server/src/services/arrangementFileVerwaltung.test.ts`; von Hand bleibt, dass ChurchTools `lyrics` wirklich so liefert und aufräumbar anlegt
- **Historie:** #1262 (gemessen 03.12.2026 an der Test-Instanz, ChurchTools 3.139.1)

</details>

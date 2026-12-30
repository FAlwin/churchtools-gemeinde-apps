# Liedblätter anzeigen und blättern

Der Bereich mit den meisten Reparaturen. Fast nichts davon lässt sich vom Rechner aus prüfen – das
braucht echte Finger auf einem echten Gerät.

### TF-CHART-01 · Das Liedblatt erscheint

**Das muss passieren:** Die Akkorde stehen genau über den richtigen Silben. Vers und Refrain sind
voneinander abgesetzt. Oben stehen Titel, Tonart und Tempo.

1. Unten auf **Termine** tippen, einen Gottesdienst öffnen.
2. Ein Lied antippen.
3. Das Blatt ansehen.

<details><summary>Technisches</summary>

- **Priorität:** kritisch
- **Betrifft:** `client/src/pages/ChordChart.tsx`, `ui/lied/chordPdf.ts`, `client/src/hooks/useSetlistPages.ts`, `client/src/components/PageDeck.tsx`, `client/src/hooks/useChartStream.ts`
- **Automatisiert:** teilweise – `e2e/chart-smoke.spec.ts`, `ui/lied/chordPdf.test.ts`
- **Historie:** –

</details>

### TF-CHART-02 · Blättern per Wischen und Tippen

**Das brauchst du:** Ein Lied mit mehreren Seiten, in einem Ablauf mit mehreren Liedern.

**Das muss passieren:** Jeder Schritt blättert **genau eine** Seite – nie zwei auf einmal. Schritt 5
wechselt zum nächsten Lied.

1. Ein mehrseitiges Lied öffnen.
2. Nach links wischen.
3. Ganz am **rechten Rand** einmal tippen.
4. Ganz am **linken Rand** einmal tippen.
5. So oft weiterblättern, bis du über die letzte Seite hinaus bist.

<details><summary>Technisches</summary>

- **Priorität:** kritisch
- **Betrifft:** `client/src/hooks/usePageNavigation.ts`, `client/src/components/PageDeck.tsx`, `client/src/hooks/useChartNavigation.ts`
- **Automatisiert:** nein – Wischgesten nur am Gerät
- **Historie:** –

</details>

### TF-CHART-03 · Querformat zeigt zwei Seiten

**Das brauchst du:** Ein iPad. Ein mehrseitiges Lied und ein Lied, bei dem in ChurchTools ein PDF
hochgeladen ist.

**Das muss passieren:** Im Querformat liegen immer **zwei** Seiten nebeneinander – auch beim PDF.
Geblättert wird um eine Seite. Am Ende steht die letzte Seite **rechts** neben ihrer Vorgängerin –
nie allein links mit leerer rechter Hälfte. Hat das Ganze nur eine einzige Seite, steht sie mittig.
Im Hochformat wieder eine Seite. Nach dem Drehen darf keine Seite vergrößert hängen bleiben.

1. Ein mehrseitiges Lied öffnen.
2. Das iPad ins **Querformat** drehen.
3. Einmal weiterblättern.
4. Bis **ganz ans Ende** blättern: Das letzte Bild ist ein volles Paar, die letzte Seite steht rechts.
5. Zum Lied mit dem PDF wechseln.
6. Zurück ins **Hochformat** drehen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/hooks/useLandscape.ts`, `client/src/components/PageDeck.tsx`, `client/src/hooks/usePageCanvases.ts`
- **Automatisiert:** teilweise – `client/src/hooks/usePageCanvases.test.tsx` und seit #314
  `client/src/hooks/useChartNavigation.test.ts` (die Regel „nie eine Seite allein links", auch beim
  Schrumpfen des Stroms); das Drehen selbst und die PDF-Seiten bleiben von Hand
- **Historie:** #20, #52

</details>

### TF-CHART-04 · Vergrößerung bleibt beim Blättern erhalten

**Das brauchst du:** Ein Lied mit mehreren Seiten.

**Das muss passieren:** Nach Schritt 5 und nach Schritt 6 ist die Seite **noch genauso vergrößert**
und zeigt denselben Ausschnitt. Nach Schritt 7 ist die Vergrößerung dauerhaft weg – sie darf beim
Blättern nicht zurückkommen.

1. Ein mehrseitiges Lied öffnen.
2. Mit zwei Fingern die Seite aufziehen, bis sie deutlich größer ist.
3. Mit zwei Fingern den Ausschnitt nach unten schieben.
4. Nach links wischen (eine Seite weiter).
5. Zurückwischen und hinschauen.
6. Zu einer anderen App wechseln und wieder zurückkommen.
7. Mit zwei Fingern ganz herauszoomen, dann zweimal hin- und herblättern.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/hooks/useZoomOrchestration.ts`, `client/src/hooks/useZoomPersistence.ts`, `client/src/components/PageDeck.tsx`
- **Automatisiert:** nein – Zwei-Finger-Geste, nur am Gerät
- **Historie:** #33

</details>

### TF-CHART-05 · Die obere Leiste bleibt, wo sie ist

**Das brauchst du:** iPhone oder iPad, die App vom **Startbildschirm** aus geöffnet (nicht im
Browser).

**Das muss passieren:** Die obere Leiste sitzt nach jedem Schritt an derselben Stelle. Keine Lücke
darüber, keine verschobenen Symbole, nichts rutscht aus dem Bild. **Ein Fenster mit Tastatur steht ruhig:**
Der Kopf des Fensters bleibt oben stehen, nur die Unterkante rückt kurz nach der Tastatur einmal hoch – kein
Ruckeln, kein Hoch und Runter, das angetippte Feld bleibt sichtbar. Tastatur zu → das Fenster ist wieder
so groß wie vorher.

1. Einen Termin öffnen, oben rechts auf **Bearbeiten** tippen.
2. Einen Eintrag antippen, **Lied verknüpfen**, etwas eintippen, einen Treffer wählen.
3. **Speichern** tippen und auf die obere Leiste schauen.
4. Zu einer anderen App wechseln und zurückkommen.
5. Das Gerät drehen und wieder zurückdrehen.
6. **Nur am iPhone:** in der Protokolle-App ein Treffen öffnen, **Punkt vorschlagen** tippen und ins Feld **Thema**
   tippen. Die Tastatur fährt hoch – das Fenster darf nicht in Sprüngen schrumpfen oder auf und ab rutschen, und
   „Thema“ muss über der Tastatur zu sehen sein. Dann die Tastatur schließen (Tipp auf den Fensterkopf): das
   Fenster wird sofort wieder groß.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/main.tsx`, `ui/fenster/appHeight.ts`, `ui/fenster/useOverlayKeyboardInset.ts`, `ui/fenster/seiteNachOben.ts`, `ui/fenster/Sheet.module.scss`, `client/src/components/Screen.tsx`
- **Automatisiert:** teilweise – `ui/fenster/useOverlayKeyboardInset.test.tsx` (Entprellung, Kennzeichen, Feld ins Bild; das echte Tastatur-Verhalten nur am Gerät)
- **Historie:** #56, #187, #207, 18.11.2026 (Fenster ruckelte bei offener Tastatur; danach: Seite kroch in ChurchTools langsam zurück – `scroll-behavior: smooth`, jetzt `seiteNachOben`)

</details>

### TF-CHART-06 · Beim Blättern blitzt nichts auf

**Das brauchst du:** Ein Lied, auf dessen Seiten du schon gemalt und Text gesetzt hast.

**Das muss passieren:** Die Notizen wandern **mit der Seite mit**. Es darf nichts von der vorigen
Seite kurz aufblitzen und die Textgröße darf im Moment des Umblätterns nicht springen.

1. Das Lied öffnen.
2. Fünfmal zügig hin- und herblättern.
3. Dabei nur auf deine Notizen achten.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/hooks/useSlideTransition.ts`, `client/src/components/SlidePanes.tsx`, `client/src/utils/textObjStyle.ts`
- **Automatisiert:** teilweise – `client/src/utils/textObjStyle.test.ts`
- **Historie:** #113, #26

</details>

### TF-CHART-07 · Die Fußzeile springt nicht

**Das muss passieren:** Unten stehen „‹ Zurück“ (Rahmen), in der Mitte „Nächstes Lied: …“ und „Weiter ›“ (blau) –
seit Scheibe B3 (30.10.2026) ohne Punktreihe; am Handy nur die Pfeile und „Nächstes: …“. Der Text wechselt ruhig mit
und zeigt nie kurz etwas Falsches. Beim letzten Lied steht „Letztes Lied“, „Weiter“ ist gesperrt.

1. Ein Lied öffnen.
2. Mit **Weiter** durch drei bis vier Lieder blättern, dabei unten auf den Text schauen.
3. Bis zum letzten Lied: „Letztes Lied“, Weiter ausgegraut. **Zurück** geht wieder.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/pages/ChordChart.tsx`, `client/src/hooks/useChartNavigation.ts`, `client/src/components/ChartFooter.tsx`
- **Automatisiert:** teilweise – `e2e/blatt-fussleiste.spec.ts` (Wörter auf den Knöpfen, keine Punkte, über die
  Liedgrenzen bis „Letztes Lied“, Handy nur Pfeile + „Nächstes: …“). Von Hand bleibt, ob der Text ruhig wechselt.
- **Historie:** #21; Scheibe B3 30.10.2026

</details>

### TF-CHART-08 · Schriftgröße ändern blockiert die App nicht

**Das brauchst du:** Einen Ablauf mit **vielen** Liedern. Wenn vorhanden, ein älteres iPad – dort
zeigt sich das Problem am deutlichsten.

**Das muss passieren:** Das Menü reagiert **sofort** auf jeden Tipp. Die alten Seiten bleiben
sichtbar, bis die neuen fertig sind. Die App darf nicht mehrere Sekunden stehen.

1. Ein Lied öffnen.
2. Oben rechts **Werkzeuge → Aussehen** tippen.
3. Fünfmal zügig hintereinander auf **A+** tippen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/pages/ChordChart.tsx`, `client/src/components/ChartAppearanceMenu.tsx`, `ui/lied/chordPdf.ts`, `client/src/utils/chartPdfOptions.ts`, `client/src/components/ChartOverlays.tsx`
- **Automatisiert:** teilweise – `client/src/utils/chartPdfOptions.test.ts`, `client/src/components/ChartAppearanceMenu.test.tsx`
- **Historie:** #197

</details>

### TF-CHART-09 · Der Klick ist im Takt zu sehen

**Das brauchst du:** Ein Lied, bei dem in ChurchTools ein **Tempo** hinterlegt ist, und ein
Metronom (eine Handy-App genügt). Wenn möglich zusätzlich ein Lied **ohne** Tempo.

**Das muss passieren:** Ohne Ton sieht man den Takt am Punkt im Tempo-Knopf – genau im Tempo des Lieds. Die
Kopfzeile wackelt dabei nicht.

1. Ein Lied mit Tempo öffnen. Vor der Zahl steht ein **Metronom-Symbol**, es blinkt nichts.
2. **Tempo** → **Einzählen ›** → **Takt läuft weiter**, zurück mit **‹**. Als **Signal** nur **Puls** an. Der Knopf
   heißt **Einzählen & los** → antippen: Das Fenster schließt, der Punkt schlägt, „Tempo“ ist blau umrandet.
3. Das Metronom auf dasselbe Tempo stellen und **eine halbe Minute** mitlaufen lassen: Beide bleiben zusammen.
4. **Die Eins** ist am Punkt größer als die übrigen Schläge.
5. Zu einem Lied **ohne** Tempo blättern: Der Punkt steht still. Im Fenster ist das Feld leer, der Startknopf grau,
   darunter steht „Kein Tempo eingestellt“. Mit **+** oder **Tippen** lässt sich eins einstellen, ohne zu speichern.
6. Takt laufen lassen und aufs Blatt tippen (Leisten aus): Der Punkt schlägt jetzt klein links oben im leeren Rand, neben
   dem Text – auf hellem und dunklem Blatt, beim Blättern und Scrollen, am Handy unter der Uhr. Leisten wieder an: Der
   Punkt am Rand ist weg. Ist **Puls** aus oder steht der Takt, erscheint er nicht.
7. Das Liederheft verlassen und neu öffnen: Es läuft nichts.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/KlickAnzeigen.tsx`, `client/src/utils/schlagAnzeige.ts`, `client/src/utils/bpmPulse.ts`, `client/src/components/BlattKopf.tsx`, `client/src/hooks/useMetronome.ts`, `client/src/utils/activeSongView.ts`
- **Automatisiert:** weitgehend – `useMetronome.test.ts` (Raster mit gestellter Uhr, auch ohne Ton), `schlagAnzeige.test.ts`,
  `BlattKopf.test.tsx`, `e2e/chart-puls.spec.ts` (Punkt am Rand ohne Leisten: Lage, wann er erscheint). Von Hand bleibt der
  Abgleich gegen ein echtes Metronom.
- **Historie:** #145; seit 24.12.2026 ist der Puls ein Signal des Klicks statt eines eigenen Schalters

</details>

### TF-CHART-10 · Tipp in die Mitte blendet die Leisten aus

**Das brauchst du:** Ein iPad oder Handy, ein Lied mit mehreren Seiten.

**Das muss passieren:** Ein Tipp in die **Mitte** des Blattes blendet Kopf- und Fußzeile aus – das
Blatt bekommt die ganze Fläche und wird sichtbar größer. Beim **ersten** Mal erscheint kurz der
Hinweis „Leisten ausgeblendet – nochmal in die Mitte tippen holt sie zurück." Ein weiterer Tipp
holt sie zurück. Die Ränder blättern weiter wie bisher.

1. Ein Lied öffnen, in die **Mitte** tippen → Leisten weg, Hinweis erscheint.
2. Nochmal in die Mitte tippen → Leisten zurück.
3. Am **linken** und **rechten** Rand tippen → es wird geblättert, die Leisten bleiben wie sie sind.
4. Ins **Querformat** drehen (zwei verschiedene Lieder nebeneinander), in die rechte Bildhälfte
   (aber nicht an den Rand) tippen → **nur** die Leisten verschwinden; das aktive Lied wechselt
   NICHT (#421). Ausgewählt wird über die Lied-Leiste der Kopfkarte (siehe TF-KOPF-01).
5. Mit zwei Fingern hineinzoomen, dann in die Mitte tippen → **was man sieht, bleibt genau so**:
   dieselbe Stelle des Blatts in der Mitte, die Schrift gleich groß; nur die Leisten verschwinden
   (#420 – vorher verrutschte der Ausschnitt und das Blatt wurde größer). Nochmal tippen → Leisten
   zurück, Ausschnitt immer noch derselbe.
   **Eine Minute stehen lassen** – auch der Hintergrund-Abgleich darf nichts daran ändern.
   Danach zu einem anderen Lied und wieder zurück blättern → die Vergrößerung ist ebenfalls noch da.
   (Bis v2.18 setzte das Umschalten den Zoom zurück; das war ein Missverständnis meinerseits.)
   **Drehen (#420):** Im Hochformat hineinzoomen, ins Querformat drehen → das Blatt steht ganz da
   (oder im Querformat-Zoom, falls dort einer gespeichert ist – nie angeschnitten). Zurückdrehen →
   derselbe Ausschnitt wie vorher.
6. **Am großen Bildschirm, Fenster hoch und schmal** (nicht am Handy!): einmal in die Mitte tippen
   und wieder zurück → die Seite muss am Ende wieder in die Fläche passen. Nur in einem hohen
   Fenster ist die Seite höhenbegrenzt; im Hochformat am Handy begrenzt die Breite und der Fehler
   bleibt unsichtbar.
7. **Anmerkungsmodus** einschalten und in die Mitte tippen → es passiert nichts (der Finger gehört
   dem Stift).
8. Das Liederheft verlassen und neu öffnen → die Leisten sind wieder da.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/hooks/usePageNavigation.ts`, `client/src/pages/ChordChart.tsx`, `client/src/components/PageDeck.tsx`, `client/src/utils/onboarding.ts`, `client/src/hooks/useZoomPersistence.ts`, `client/src/hooks/useZoomOrchestration.ts`, `client/src/utils/zoomAusschnitt.ts`
- **Automatisiert:** weitgehend – `client/src/hooks/usePageNavigation.test.ts` (Zonen,
  Zeichenmodus, der nach einem Touch nachgereichte Klick), dazu `useZoomOrchestration.test.ts`
  (dass das Umschalten NICHT am Zoom rührt – seit v2.19.0 behält das Vollbild die Vergrößerung),
  `client/src/utils/zoomAusschnitt.test.ts` und `useZoomPersistence.test.ts` (Ausschnitt statt
  Pixel, #420).
  **Punkt 5 und 6 deckt
  `e2e/chart-fullscreen.spec.ts` ab** – bewusst als E2E, weil es um echte Geometrie geht
  (gerenderte Seiten, CSS, Zoom-Bibliothek) und die Messung nur in einem hohen Fenster etwas
  aussagt. Von Hand bleibt der Eindruck am Gerät: ob es sich beim echten Pinch richtig anfühlt,
  zeigt nur das Gerät.
- **Historie:** #319; #420 (Ausschnitt statt Pixel – der E2E prüfte bis dahin den Zoom-FAKTOR und
  war grün bei genau dem Fehler); #421 (Mitte wählt im Querformat keine Hälfte mehr)

</details>

### TF-CHART-11 · Tempo einstellen, antippen, speichern

**Das brauchst du:** Ein Lied mit Tempo, ein Metronom, und ein Konto, das Lieder in ChurchTools
bearbeiten darf. Zusätzlich ein Lied **ohne** hinterlegtes Tempo.

**Das muss passieren:** Es gibt **eine** Tempo-Zahl, und alle Wege ändern dieselbe: Drehrad, − und +, Eintippen,
Tippen. Der Klick läuft mit **diesem** Wert, bevor man ihn speichert. Was man gerade antippt, springt nie weg.

1. Lied mit Tempo öffnen, **Tempo** antippen. In der Radmitte steht das Tempo aus ChurchTools. „Zurücksetzen“ und
   „in ChurchTools speichern“ sind **nicht** zu sehen.
2. Auf **+** tippen → die Zahl steigt um 1, die **Kopfzeile zeigt denselben Wert**. Ganz unten erscheinen
   **Zurücksetzen** und **… in ChurchTools speichern**; darüber bleibt alles stehen.
3. Die Zahl antippen (sie leert sich), 96 eintippen. 999 eingeben und danebentippen → 300, mit der Meldung
   „Höchstens 300 – auf 300 gesetzt“.
4. Viermal im Takt auf **Tippen** → die Zahl folgt deinem Takt. **Zurücksetzen** → wieder das Tempo aus ChurchTools.
5. **Einzählen ›** → **Takt läuft weiter**, Signal **Ton** an, starten. Metronom danebenlegen und **eine Minute**
   laufen lassen → kein Auseinanderdriften. **Tempo** öffnen → der Knopf heißt **Stoppen** und hält an.
6. Am iPhone den **Stummschalter** umlegen → der Ton verstummt womöglich. Das ist eine Eigenheit von iOS; das
   Sichtbare läuft weiter.
7. Ein Tempo einstellen und **speichern** → das Fenster schließt, die Kopfzeile zeigt den neuen Wert. **Anschließend
   in ChurchTools nachsehen:** Tonart, Taktart und Dauer des Arrangements müssen unverändert sein. (Ein `PUT`
   ersetzt dort den ganzen Datensatz – deshalb dieser Punkt.)
8. Mit einem Konto **ohne** Bearbeitungsrecht: Statt des Speichern-Knopfs steht dort, dass die Berechtigung fehlt.
   Einstellen und Starten gehen trotzdem.
9. Lied **ohne** Tempo: Auf **+** tippen → es beginnt bei 121 (Startwert 120, plus eins). Speichern → ab jetzt hat
   das Lied ein Tempo.
10. Ein Tempo einstellen und **zum nächsten Lied blättern** → dort gilt dessen eigenes Tempo.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Warum:** Punkt 7 schreibt in ChurchTools
- **Betrifft:** `client/src/components/TempoMenu.tsx`, `client/src/hooks/useTempoSteuerung.ts`, `client/src/hooks/useMetronome.ts`, `client/src/utils/metronome.ts`, `client/src/utils/tapTempo.ts`, `server/src/services/arrangementPayload.ts`, `server/src/services/ctWrite.ts`
- **Automatisiert:** weitgehend – `metronome.test.ts`, `tapTempo.test.ts`, `useMetronome.test.ts`, `TempoMenu.test.tsx`,
  `e2e/chart-tempo.spec.ts` (nichts springt) und `arrangementPayload.test.ts` (nichts nebenbei löschen). Von Hand
  bleiben der Klang, der Abgleich gegen ein echtes Metronom, der Stummschalter und Punkt 7.
- **Historie:** #145

</details>

### TF-CHART-12 · Schläge je Takt (6/8 und schnelles 4/4)

**Das brauchst du:** Ein Lied im **6/8** und ein schnelles Lied im **4/4**, dazu ein Metronom.
Wenn möglich auch eins im 3/4.

**Das muss passieren:** Auf den Knöpfen steht, wie viele Schläge du je Takt zählst. Die Zahl in der Radmitte ändert
sich dabei **nicht**; sie geht so nach ChurchTools.

1. **6/8-Lied öffnen**, **Tempo** → **Takt & Klang ›**. Unter **Schläge je Takt** stehen **Auto · 6 · 3 · 2**, „Auto“
   ist gewählt. (Die Tempo-Zahl ist bei 6/8, 9/8, 12/8 der gefühlte Schlag, das punktierte Viertel, wie bei CCLI.)
2. Starten → **zwei** Schläge je Takt, nicht sechs, die Eins auf dem Taktanfang. Gegen ein Metronom prüfen.
3. Auf **6** stellen → sechs Schläge, dreimal so schnell; auf **3** → anderthalbmal so schnell. Läge das Tempo damit
   außerhalb von 20–300, ist der Startknopf grau und darunter steht „Zu langsam/schnell …“.
4. **Schnelles 4/4-Lied**: Dort stehen nur **Auto · 4 · 2**, der vierte Knopf trägt einen **Strich** und ist gesperrt.
5. Im **3/4** ist es umgekehrt: 3 und 1 sind wählbar, der Zweier trägt den Strich.
6. **Tippen:** Im 6/8 auf **Auto** im Takt der Dreiergruppen tippen → genau deine Tipp-Rate. Im **4/4** auf **2**
   stellen und in Zweien tippen → das **Doppelte**. Richtig so: Gespeichert wird das Tempo des Lieds.
7. **Merken:** Umstellen, Lied verlassen, wieder öffnen → die Einstellung ist noch da, bei anderen Liedern nicht.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/utils/metronome.ts`, `client/src/components/TempoMenu.tsx`, `client/src/utils/chartSettings.ts`, `client/src/hooks/useSongSettings.ts`, `client/src/hooks/useTempoSteuerung.ts`
- **Automatisiert:** weitgehend – `metronome.test.ts`, `TempoMenu.test.tsx`, `chartSettings.test.ts`,
  `useTempoSteuerung.test.ts` (Zählweise im Lauf). Von Hand bleibt der Abgleich gegen ein echtes Metronom.
- **Historie:** #145

</details>

### TF-CHART-13 · Das Arrangement steht in der Info-Zeile

**Das brauchst du:** Ein Lied, das in ChurchTools **mehrere Arrangements** hat, und eines mit nur
einem.

**Das muss passieren:** Bei mehreren Arrangements steht der Name des geltenden in der Info-Zeile –
zwischen Tonart und Tempo. Bei genau einem steht dort **nichts** zusätzlich.

1. Lied mit **mehreren** Arrangements öffnen → der Name des geltenden erscheint (z. B.
   `G · Akustik` und das Tempo mit dem Metronom-Symbol davor).
2. Lied mit **einem** Arrangement öffnen → keine zusätzliche Angabe.
3. Hat das Lied auch eine eigene **Version**, steht das Arrangement **davor** – die Versionen sind
   ChordPro-Dateien innerhalb eines Arrangements, die Reihenfolge spiegelt die Schachtelung.
4. **Deine Anmerkungen** sind unverändert da (siehe TF-CHART-14).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/types/index.ts`, `server/src/services/setlistBuilder.ts`, `client/src/utils/activeSongView.ts`
- **Automatisiert:** ja – `client/src/utils/activeSongView.test.ts` (zeigen/schweigen, Reihenfolge)
- **Historie:** #320

</details>

### TF-CHART-15 · Arrangement umschalten

**Das brauchst du:** Ein Lied mit **mehreren** Arrangements, deren Tonart oder Tempo sich
unterscheiden.

**Das muss passieren:** Der Wechsel gilt **nur für dich** – in ChurchTools ändert sich nichts.

1. Lied öffnen, auf den **Titel** tippen → unter **Arrangement** stehen alle, das geltende mit
   Haken. Es steht **über** der Version.
2. Ein anderes wählen → das Blatt wird neu geladen, Tonart und Tempo in der Info-Zeile wechseln mit.
3. **In ChurchTools nachsehen:** Der Ablauf ist **unverändert**. Ein anderes Teammitglied sieht
   weiterhin das ursprüngliche Arrangement.
4. Lied verlassen und wieder öffnen → deine Wahl gilt noch. Auf einem **zweiten Gerät** anmelden →
   sie ist auch dort da.
5. Zurück auf das Arrangement aus dem **Ablauf** wählen → gilt wieder; danach ändert das Team den
   Ablauf, und die App folgt (die Wahl wurde als „keine eigene" gemerkt, nicht als Nummer).
6. **Anmerkungen:** Auf einem Arrangement malen, umschalten → das andere hat seine eigenen Notizen.
   Zurückschalten → die ersten sind wieder da.
7. Bei einem Lied mit nur **einem** Arrangement erscheint der Abschnitt gar nicht.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/hooks/useArrangementUeberschreibung.ts`, `client/src/components/SongMenu.tsx`, `client/src/utils/chartSettings.ts`, `client/src/pages/ChordChart.tsx`
- **Automatisiert:** weitgehend – `SongMenu.test.tsx` (zeigen/schweigen, „keine Wahl"),
  `chartSettings.test.ts` (Speichern, Konto-Sync), und `e2e/chart-arrangement-wechsel.spec.ts` gegen
  den ChurchTools-Stub: die ganze Kette Menü → Einstellung → Abruf → Ersetzung, inklusive Neustart.
  Von Hand bleiben Punkt 3 (der Blick nach ChurchTools) und Punkt 4 auf einem zweiten Gerät.
- **Historie:** #320

</details>

### TF-CHART-14 · Anmerkungen überleben das Arrangement im Schlüssel

**Das muss passieren:** Alle bestehenden Notizen sind nach dem Update **sofort da** – ohne
Aufblitzen, ohne Nachladen.

1. Ein Lied öffnen, auf dem du schon **gemalt und Text gesetzt** hast → alles unverändert da.
2. Beide **Darstellungsarten** prüfen (Akkorde & Text sowie „Nur Text") – eigene Ebenen.
3. Ein **mehrseitiges** Lied durchblättern, auch im Querformat.
4. Ein Lied mit eigener **Version** prüfen.
5. **Zoom:** hineinzoomen, wegblättern, zurück → derselbe Ausschnitt.
6. **Team-Notizen** eines Kollegen ansehen → unverändert. Hat er ein **anderes Arrangement**
   gewählt als du, müssen seine Striche trotzdem erscheinen; in der Auswahl stehen zwei
   Arrangements mit gleichnamigen Versionen getrennt (#320, 3c).

Fehlt irgendwo etwas: **nichts weiter tun und melden.** Es ist nichts verloren – die alten
Schlüssel liegen unverändert daneben, es wurde kopiert und nicht umbenannt.

<details><summary>Technisches</summary>

- **Priorität:** kritisch
- **Warum:** Nutzerdaten
- **Betrifft:** `shared/keys/index.ts`, `client/src/utils/arrangementMigration.ts`, `client/src/utils/streamKeys.ts`, `client/src/utils/annotationKeys.ts`, `client/src/pages/ChordChart.tsx`
- **Automatisiert:** weitgehend – `arrangementMigration.test.ts` (was kopiert wird, nichts
  überschreiben, wiederholbar), `annoKeyGrammatik.test.ts` (Erzeuger gegen Prüfmuster),
  `annotations.keys.test.ts` (Segment im Schlüssel), `e2e/chart-arrangement-notizen.spec.ts` (die
  Naht: läuft die Migration beim Öffnen wirklich). Von Hand bleibt der Blick auf **echte**
  Anmerkungen – die Testdaten sind erfunden.
- **Historie:** #320

</details>

### TF-CHART-16 · Lieder ohne ChordPro öffnen ihr PDF; Gemeinde-Einstellung „PDF zuerst"

**Das brauchst du:** Ein Lied, das in ChurchTools **nur ein PDF** hat (keine `.chordpro`-Datei), und
ein Lied mit ChordPro **und** PDF. Für Schritt 4 ein Admin-Konto.

**Das muss passieren:** Ein Lied ohne ChordPro öffnet direkt sein PDF – niemand muss umstellen. Was
jemand an einem Lied selbst wählt, bleibt, auch gegen die Einstellung der Gemeinde. Angestoßen von
einer Gemeinde ohne SongSelect Premium (07.10.2026).

1. Das Lied **nur mit PDF** öffnen → das PDF erscheint, nicht eine leere Akkord-Seite.
2. Das Lied **mit ChordPro und PDF** öffnen → die Akkorde erscheinen (Standard).
3. Bei diesem Lied über den **Titel** auf das PDF umstellen, Lied verlassen, wieder öffnen → das PDF
   bleibt. Zurück auf **Akkorde & Text** stellen.
4. Als Admin: **Einstellungen › Verwaltung › Standard-Ansicht** → **PDF zuerst** → Speichern. Die
   Zeile zeigt „PDF zuerst".
5. Ein anderes Lied mit ChordPro **und** PDF öffnen → jetzt erscheint das PDF. Das Lied aus Schritt 3
   zeigt weiter die **Akkorde** (eigene Wahl geht vor).
6. Abmelden, ohne Netz neu öffnen (oder Flugmodus) → die Einstellung gilt weiter.
7. Einstellung wieder auf **Akkorde** stellen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/utils/standardAnsicht.ts`, `client/src/utils/chartSettings.ts`, `client/src/hooks/useSiteConfig.ts`, `client/src/utils/devicePrefs.ts`, `client/src/components/VerwaltungFenster.tsx`, `client/src/components/VerwaltungZeilen.tsx`, `server/src/services/siteConfig.ts`
- **Automatisiert:** weitgehend – `standardAnsicht.test.ts` (Regel, eigene Wahl, Abmelden),
  `useSiteConfig.ansicht.test.tsx` (offline nicht zurückfallen), `siteConfig.test.ts` und
  `siteConfigController.trim.test.ts` (Speichern, Einlesen, öffentlich). Von Hand bleibt, dass ein
  echtes PDF aus ChurchTools erscheint, und Schritt 6
- **Historie:** Anfrage einer Gemeinde, 07.10.2026

</details>

### TF-CHART-17 · Scroll-Modus und Pedal

**Das brauchst du:** Ein iPad und ein iPhone (oder eins von beiden), einen Gottesdienst mit mehreren
Liedern, davon eins mit Anmerkungen. Wenn vorhanden: ein Bluetooth-Pedal (AirTurn, PageFlip …).

**Das muss passieren:** Mit **Einstellungen › Blättern und Tippen › Liedansicht: Scrollen** stehen die Lieder untereinander, jedes Lied
als **eine lange Seite** so breit wie der Bildschirm – quer am iPad **eine**, nicht zwei. Keine Lücken: weder
am Ende einer früheren A4-Seite noch zwischen Outro und CCLI-Angabe (#607). Die Anmerkungen stehen an derselben Stelle wie beim Blättern. Ein Pedal-Tritt holt **den nächsten Teil** an
den oberen Rand – bzw. die nächste Stelle mit `----` (#609). Ist ein Teil länger als der Bildschirm, geht es erst
an der ersten Zeile weiter, die noch nicht ganz zu sehen war (OS2), damit nichts übersprungen wird; hochgeladene PDFs halten am Anfang jeder Seite (OS1, siehe TF-CHART-24). Zurück: an den Anfang des
aktuellen bzw. vorigen Teils. Eine gestrichelte Linie gibt es nicht mehr (21.12.2026); wo es weitergeht, zeigen
Trennbalken und der blaue Strich links, der beim letzten Teil bis zum Ende des Liedblatts reicht. Gedrückt
halten löst keinen Dauerlauf aus. Ein Tipp aufs Blatt blendet die Leisten aus und wieder ein. Die
Einstellung gilt nur auf diesem Gerät.

1. **Einstellungen › Blättern und Tippen › Liedansicht: Scrollen** wählen.
2. Einen Gottesdienst öffnen, ein Lied antippen. Mit dem Finger nach unten wischen: Die Kopfzeile zeigt
   immer das Lied in der Bildmitte, die Ablauf-Leiste oben folgt und scrollt mit. Ganz nach unten wischen: das
   **letzte** Lied ist gewählt, auch wenn es kurz ist; ganz nach oben: das erste (B4, 30.10.2026).
3. Das Pedal treten (oder ↓ / Leertaste auf einer Tastatur): Der nächste Teil steht oben, die Linie blitzt kurz
   auf. Am oberen Rand schaut nichts von der Zeile davor (oder vom Liedkopf über dem ersten Teil) herein. Ein Lied mit `----` im Text: Das Pedal hält auch dort. Am Emporen-Monitor (oder einem kleinen Fenster)
   ein Teil, der nicht ganz passt: weiter an einer ganzen Zeile – die erste, die noch nicht ganz zu sehen war, steht
   oben; keine Zeile fehlt, keine ist angeschnitten (OS2). Rückwärts mit dem anderen Pedal (↑ /
   Umschalt+Leertaste) an den Anfang des Teils.
4. Einmal aufs Blatt tippen → Leisten weg; nochmal → Leisten da.
5. Ein anderes Lied in der Ablauf-Leiste oben antippen → dieses Lied steht oben (seit B3 statt der Punkte unten) und ist
   in der Leiste gewählt – auch ein **kurzes**, unter dem schon das nächste zu sehen ist. Ebenso mit Pedal, Pfeil und
   Sprungleiste. Erst wenn man mit dem Finger weiterscrollt, gilt wieder das Lied in der Bildmitte.
6. Ein Lied, das beim Blättern zwei Seiten hat: Beim Scrollen läuft es ohne Lücke durch. Was man beim
   Blättern auf Seite 1 UND Seite 2 gemalt oder geschrieben hat, steht beim Scrollen am selben Teil (#614).
   Etwas in die leere Lücke am Ende von Seite 1 malen → beim Scrollen am Ende des Teils davor. Im
   Aussehen-Menü gibt es keine Spalten. Ein Lied bearbeiten: Die Vorschau zeigt ebenfalls die lange Seite.
7. **Malen beim Scrollen (#608):** Stift an → die übrigen Lieder werden blass; ein Tipp auf eines macht es
   zum Mal-Lied. Mit Finger UND Pencil malen, mit **zwei Fingern** scrollen (der
   Strich bricht dabei ab, wie beim Zoomen). Marker, Radierer, Text (iPhone-Tastatur: das Lied springt dabei
   NICHT an den Anfang), Rückgängig, „Alles löschen" ausprobieren. Stift aus → das Gemalte bleibt. Auf
   **Blättern** umstellen → es steht dort am selben Teil, auch auf Seite 2.
8. Das iPad drehen: Hoch- und Querformat zeigen jeweils eine Seite in voller Breite. Oben steht danach dieselbe Stelle wie
   vorher – besonders in einem **mehrseitigen Notenblatt (PDF)**, z. B. mitten auf Seite 3.
9. **Liedansicht: Blättern** wählen → alles wie bisher. Auf einem zweiten Gerät bleibt die eigene Wahl.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/components/ScrollDeck.tsx`, `client/src/components/RollenMalen.tsx`, `client/src/utils/rolleSpeichern.ts`, `client/src/hooks/useTextEingabe.ts`, `ui/lied/rollenAbbildung.ts`, `client/src/pages/ChordChart.tsx`, `client/src/utils/pedalTasten.ts`, `client/src/utils/pedalSchritt.ts`, `client/src/hooks/useChartNavigation.ts`, `client/src/components/PageDeck.tsx`, `client/src/utils/devicePrefs.ts`, `client/src/pages/Settings.tsx`
- **Automatisiert:** weitgehend – `e2e/chart-scrollen.spec.ts` (Seiten nahtlos und voll breit, Pedal Teil für
  Teil samt Zeile für Zeile bei langen Teilen und Halt am `----`,
  Kopfzeile folgt der Mitte, Tipp, Lied in der Leiste, angesprungenes kurzes Lied bleibt gewählt, Fußpfeil, `blatt-leiste.spec.ts` (Leiste folgt und scrollt mit,
  Ende = letztes Lied), `scrollPosition.test.ts` (Rand-Regel), Malen einzeln und zurück an dieselbe Stelle, quer
  eine Seite, je Lied eine Rolle), `chordPdf.test.ts` (Rolle), `pedalTasten.test.ts`, `pedalSchritt.test.ts`, `ScrollDeck.test.tsx`,
  `useChartNavigation.test.ts`, `e2e/chart-scrollen-noten.spec.ts` (Stelle im mehrseitigen PDF nach dem Drehen und wenn
  ein Lied davor mehr Seiten bekommt). Von Hand bleiben
  ein echtes Pedal, das Wischen mit dem Finger und das Drehen am Gerät
- **Historie:** #551 (ChurchTools-Dev-Stammtisch, 14.10.2026), #607 (eine lange Seite je Lied, 17.10.2026),
  #614 (gemeinsame Anmerkungen), #608 (Malen auf der langen Seite), #609 (Pedal Teil für Teil)

</details>

### TF-CHART-18 · Ablauf als Kärtchen und Weiterschalt-Punkt im Editor

**Das brauchst du:** Ein Lied, das du bearbeiten darfst, mit mehreren Teilen (z. B. Vers 1, Chorus, Vers 2).

**Das muss passieren:** Über dem Text steht die Karte **Ablauf** – am iPad eingeklappt als eine Zeile: „Wie im
Text“ oder, bei eigenem Ablauf, die Marke **Eigener Ablauf** mit der Reihenfolge. **Bearbeiten** klappt sie auf:
ein Kärtchen je Teil (ohne eigenen Ablauf: die Teile wie im Text). Kärtchen lassen sich am Griff verschieben
(ohne sich zu verziehen), mit × entfernen und mit
**+ Teil** anhängen; die Vorschau zeigt die Teile in dieser Reihenfolge, Wiederholungen voll, nicht genannte
Teile nicht, oben im Blatt „Ablauf: …“. **Wie im Text** stellt die Reihenfolge des Texts wieder her. Im
Text selbst sieht man keine `{flow: …}`-Zeile. `----` erscheint nirgends.

1. Lied öffnen → Version bearbeiten (oder neue Version). Die Karte **Ablauf** ist eine Zeile „Wie im Text“ →
   **Bearbeiten** → die Teile wie im Text.
2. **+ Chorus** antippen, dann **Vers 2** am Griff hinter den letzten Chorus ziehen → Vorschau: Chorus
   zweimal, „Ablauf: …“ im Kopf.
3. **Rückgängig** (in der Text-Karte) → die letzte Änderung am Ablauf ist zurück.
4. Ein Kärtchen mit **×** entfernen → der Teil fehlt in der Vorschau. **Fertig** → die Zeile zeigt **Eigener
   Ablauf** und die Reihenfolge. **Bearbeiten** → **Wie im Text** → alles wie vorher.
5. Ein Lied, in dessen Ablauf ein Name steht, den es nicht gibt (z. B. `Refrain`) → dieses Kärtchen ist
   gestrichelt umrandet, schräg geschrieben und sagt „nicht im Text“ (eigene Einträge: TF-EINST-25).
6. **Handy:** Umschalter **Ablauf** → eine Liste mit Griff und großem ×, darunter „Teil hinzufügen“.
7. **Einfügen → Pedal-Halt** mitten in einem Vers → im Text die Linie „Pedal hält hier“. Bei **Liedansicht: Blättern**
   ist er in der Vorschau unsichtbar; bei **Scrollen** steht dort ein grauer Trennbalken mitten im Vers (wie über jedem
   Teil) – so sieht man vor dem Speichern, dass der Vers geteilt wird (21.12.2026). Nach dem Speichern hält das Pedal
   in der Scroll-Ansicht genau dort.
8. Speichern, Lied im Ablauf öffnen → mit **Einstellungen › Liedblatt › Eigener Ablauf › Wie gesungen** zeigt das Blatt dieselbe
   Reihenfolge, „Als PDF teilen“ ebenso; mit „Wie im Text“ (Standard) steht das Blatt wie im Text (siehe
   TF-CHART-22). Die Vorschau im Editor zeigt den Ablauf immer.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/lieder/chordpro.ts`, `ui/lied/chordPdf.ts`, `ui/lied/editor/ChordEditor.tsx`, `ui/lied/editor/AblaufKarte.tsx`, `ui/lied/editor/ChordProInput.tsx`, `shared/ct/liedtext.ts`
- **Automatisiert:** weitgehend – `chordpro.test.ts` (Flow, Rückfall, Einfügestelle, `----`),
  `chordPdf.test.ts` (Reihenfolge, Wegweiser, `----` unsichtbar, Transponierung bei Wiederholung),
  `ChordEditor.test.tsx` (Ablauf-Karte: hinzufügen, entfernen, „Wie im Text“, unbekannte Namen, eingeklappt),
  `songTextIndex.test.ts` (Suche), `e2e/editor-ablauf.spec.ts` (hinzufügen, ziehen, Rückgängig, Handy;
  gespeichert genau die Flow-Zeile von `flowSetzen`, im Text unsichtbar; beim Ziehen nichts gestreckt;
  eingeklappt). Von Hand bleibt Ziehen mit dem
  Finger am iPad und Handy
- **Historie:** #606 (Rückmeldung Musik-Bereichsleiter, 17.10.2026), Ablauf als Kärtchen: Lied-Editor L2
  (22.10.2026); eingeklappt + Ziehen ohne Strecken nach Alwins iPad-Test (22.10.2026); seit #1216 (30.11.2026) zeigt das Blatt
  den Ablauf nur nach der persönlichen Auswahl „Eigener Ablauf“, die Editor-Vorschau immer

</details>

### TF-CHART-19 · Logo auf dem Liedblatt ein- und ausblenden (Admin)

**Das brauchst du:** Ein Admin-Konto und ein Lied im Ablauf. Am besten in der Test-Instanz, denn der Schalter gilt
für die ganze Gemeinde.

**Das muss passieren:** Mit **Logo zeigen** aus stehen die bunten Balken oben rechts auf **keinem** Liedblatt mehr –
nicht in der Anzeige, nicht im geteilten PDF, nicht im Liederheft und nicht in der Editor-Vorschau. Der Liedtext
rückt oben etwas nach oben. Wieder an → überall wieder da.

1. **Einstellungen › Verwaltung → „Logo zeigen“** ausschalten.
2. Ein Lied öffnen: oben rechts kein Logo.
3. Im Lied **Als PDF teilen** → im PDF kein Logo.
4. Im Ablauf **Als PDF teilen** (Liederheft) → auf keiner Seite ein Logo.
5. Ein Lied bearbeiten: Die Vorschau zeigt ebenfalls kein Logo.
6. Mit einem zweiten Konto (kein Admin) dasselbe Lied öffnen: auch dort kein Logo.
7. Den Schalter wieder einschalten → Schritte 2–5 zeigen das Logo wieder.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/hooks/useAppLogo.ts`, `client/src/utils/logoAsset.ts`, `client/src/components/VerwaltungZeilen.tsx`, `client/src/hooks/useVerwaltung.ts`, `ui/lied/editor/PdfPreview.tsx`, `client/src/pages/Setlist.tsx`, `shared/ct/einstellungen.ts`
- **Automatisiert:** weitgehend – `e2e/chart-logo.spec.ts` (Liedblatt mit und ohne Logo, am gezeichneten Bild),
  `useAppLogo.test.ts`, `Settings.test.tsx` (Schalter, Fehler), `siteConfig.test.ts` und `ctEinstellungen.test.ts`
  (Speichern im Server bzw. in ChurchTools). Von Hand bleiben Liederheft, geteiltes PDF und Editor-Vorschau
- **Historie:** Alwin, 19.10.2026

</details>

### TF-CHART-20 · Einführung im Liedblatt

**Das brauchst du:** Ein Gerät, auf dem die Einführung noch nicht lief – oder unter **Einstellungen** die Einführung erneut
starten; iPad und Handy, einmal mit **Liedansicht: Scrollen**.

**Das muss passieren:** Beim ersten Öffnen eines Lieds erklärt die Einführung drei Dinge und zeigt dabei jeweils auf
die richtige Stelle: **Blättern & Zoomen** (das Blatt; im Scroll-Modus **Scrollen**), **Lieder im Ablauf** (die Leiste
oben) und **Werkzeuge** (die Knöpfe Aussehen, Tempo, Anmerken). „Schritt 1 von 3“ … „3 von 3“, keiner fehlt.

1. Ein Lied öffnen → Schritt 1 zeigt aufs Blatt; der Text nennt Wischen, „Weiter“/„Zurück“ unten und den Tipp in die
   Mitte.
2. **Weiter** → Schritt 2 zeigt auf die Ablauf-Leiste; der Text nennt das Fenster des Lieds (Tonart und Kapo, Akkorde
   oder nur Text, Version, „Bearbeiten“).
3. **Weiter** → Schritt 3 zeigt auf die Knöpfe. **Fertig** → die Einführung ist weg und kommt nicht wieder.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/utils/onboarding.ts`, `client/src/components/Coachmarks.tsx`, `client/src/components/BlattKopf.tsx`, `client/src/components/AblaufLeiste.tsx`, `client/src/pages/ChordChart.tsx`
- **Automatisiert:** weitgehend – `e2e/blatt-einfuehrung.spec.ts` (iPad quer, hochkant, Handy, Scroll-Modus: jeder
  Schritt erscheint in seiner Reihenfolge; Titel aus `onboarding.ts`), `onboarding.chartSchritte.test.ts`. Von Hand
  bleibt, ob die Hervorhebung am echten Gerät gut sitzt.
- **Historie:** Scheibe B5 (30.10.2026); Tour bleibt `chart-v9` (Alwin, 28.10.2026: nur neue Nutzer)

</details>

### TF-CHART-21 · Lieder und Werkzeuge in der oberen Leiste auseinanderhalten

**Das brauchst du:** Ein iPad (quer und hochkant) oder einen Rechner; einen Termin mit mehreren Liedern.

**Das muss passieren:** In der oberen Leiste des Liedblatts sieht man auf einen Blick, wo die Lieder enden und die
Werkzeuge beginnen: **Zoom** (nur reingezoomt), **Aussehen**, **Tempo** und **Anmerken** (mit Pfeil) sitzen
gemeinsam auf einer leicht grauen Fläche. Darin gibt es keine Striche, auch keinen davor: Zoom, „Aussehen und Tempo“
und Anmerken sind nur durch etwas mehr Abstand getrennt. Am iPad hochkant steht nur ein kurzer Name („Aa“), damit mehr
Lieder Platz haben.

1. Termin öffnen → ein Lied antippen. Rechts von den Liedern beginnt ohne Strich die graue Fläche mit den
   Werkzeugen.
2. iPad quer oder Rechner: Die Knöpfe tragen ihre vollen Namen („Aussehen“, „Anmerken“).
3. iPad hochkant: „Aa“ statt „Aussehen“; lange Drücken bzw. Maus darauf zeigt den vollen Namen.
4. Jedes Werkzeug antippen: Das Menü öffnet wie bisher direkt darunter.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/BlattKopf.tsx`, `client/src/components/BlattKopf.module.scss`, `client/src/utils/werkzeuge.ts`
- **Automatisiert:** teilweise – `client/src/components/BlattKopf.test.tsx` (Fläche, keine Striche, kurze Namen unter
  1100 px); von Hand bleibt, ob die Trennung am Gerät gut zu sehen ist
- **Historie:** #1205 (Alwin am iPad und Mac 27.11.2026, Variante A; am iPad bestätigt 28.11.2026); Striche wieder entfernt am
  28.12.2026

</details>

### TF-CHART-22 · Eigener Ablauf nur auf Wunsch und direkt am Blatt einstellen

**Das brauchst du:** Ein Lied mit mehreren Teilen (z. B. Vers 1, Chorus, Vers 2) und ein Konto, das Lieder bearbeiten
darf. Für Schritt 6 zusätzlich ein Konto ohne Bearbeiten-Recht. Am besten in der Test-Instanz, denn ein geänderter
Ablauf gilt für alle.

**Das muss passieren:** Hat ein Lied einen eigenen Ablauf, steht das Blatt **standardmäßig wie im Text**: ohne
„Ablauf: …“ oben, jeder Teil einmal in der Reihenfolge des Texts. In **Einstellungen › Liedblatt › Eigener Ablauf** wählt man
**Mit Ablaufhinweis** (oben „Ablauf: …“, Teile weiter je einmal wie im Text) oder **Wie gesungen** (oben „Ablauf: …“,
Teile in Ablauf-Reihenfolge, Wiederholungen ausgeschrieben) – auf dem Bildschirm, in „Als PDF teilen“ und im PDF des
ganzen Termins. Die Auswahl gilt auf allen eigenen Geräten und steht auch im **Lied-Menü › Ablauf (Mehr ›) › Auf meinem
Blatt** (wirkt sofort, ohne Speichern, auch ohne Bearbeiten-Recht). Im **Lied-Menü › Ablauf (Mehr ›) › Ablauf ändern …**
(seit OS5 nur dort) stellt man den
Ablauf für alle ein, ohne den Editor zu öffnen: dieselben Kärtchen, der Hinweis, dass der Ablauf für alle gilt, und
„Speichern“ – die eigene Anzeige steht dort bewusst nicht.

1. Einstellungen › Liedblatt → **Eigener Ablauf** steht auf **Wie im Text**. Ein Lied mit eigenem Ablauf öffnen → das Blatt steht
   wie im Text, oben kein „Ablauf: …“.
2. Lied-Menü (Tipp aufs gewählte Lied) → neben „Ablauf“ **Mehr ›** → unter „Für alle“ **Ablauf ändern …** antippen.
   Das Fenster zeigt die Kärtchen. **+ Chorus** → **Speichern** → Meldung „Ablauf gespeichert.“ Das Blatt ändert sich
   nicht („Wie im Text“).
3. Lied-Menü → **Mehr ›** → unter „Auf meinem Blatt“ „Mit Ablaufhinweis“ → das Menü bleibt offen, der Haken sitzt dort, **X** → das Blatt zeigt oben
   „Ablauf …“, die Teile bleiben je einmal wie im Text. „Wie gesungen“ → die Teile stehen in Ablauf-Reihenfolge,
   Wiederholungen ausgeschrieben. Mit einem Konto ohne Bearbeiten-Recht ist **Mehr › Auf meinem Blatt** genauso da.
   3a. **Je Lied (18.12.2026):** Ein zweites Lied mit eigenem Ablauf öffnen → es steht weiter nach der Vorgabe aus
   Einstellungen (hier „Wie im Text“), nicht nach der Wahl am ersten Lied. Einstellungen › Liedblatt → **Eigener Ablauf** → „Wie
   gesungen“ → das zweite Lied folgt, das erste bleibt bei seiner eigenen Wahl. Am ersten Lied **Mehr › Auf meinem Blatt ›
   Vorgabe** (darunter „Wie gesungen – aus Einstellungen“) → es folgt wieder der Vorgabe. Im Ablauf mit beiden Liedern
   zeigt jedes Blatt seine eigene Wahl.
4. „Als PDF teilen“ und im Termin „Teilen“ → beide PDFs folgen der Wahl (alle drei Stufen einmal ansehen).
5. Am **Original** des Lieds **Ablauf ändern** öffnen → zusätzlich ein Feld „Name der neuen Version“; ohne Namen ist
   **Als Version speichern** grau. Vorher am Original eine andere Tonart wählen (z. B. D). Namen eintragen, speichern →
   das Blatt wechselt auf die neue Version, in derselben Tonart (D); das Original bleibt unverändert.
6. Mit einem Konto ohne Bearbeiten-Recht: Auf der Seite Ablauf fehlt **Ablauf ändern …** (und **Bearbeiten ›** fehlt ganz).
7. Am zweiten Gerät mit demselben Konto: **Eigener Ablauf** und die Wahl je Lied stehen wie auf dem ersten. Wer den früheren Schalter
   „Eigenen Ablauf zeigen“ eingeschaltet hatte, landet auf „Wie gesungen“.
8. **Handy:** Schritte 2 und 3 – das Fenster passt auf den Bildschirm, die Kärtchen lassen sich mit dem Finger ziehen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/lied/chordPdf.ts`, `client/src/utils/chartPdfOptions.ts`, `client/src/utils/eigenerAblauf.ts`, `client/src/hooks/useEigenerAblauf.ts`, `client/src/hooks/useChartStream.ts`, `client/src/components/AblaufFenster.tsx`, `client/src/components/SongMenu.tsx`, `client/src/hooks/useChartEditor.ts`, `client/src/utils/songVersions.ts`, `client/src/pages/Settings.tsx`, `ui/lied/editor/AblaufKarte.tsx`, `ui/lied/editor/PdfPreview.tsx`
- **Automatisiert:** weitgehend – `chordPdf.test.ts` (alle drei Stufen, vertippter Flow ohne Wegweiser),
  `chartPdfOptions.test.ts` (Bildschirm-/Teilen-Weg und Ablauf-PDF-Weg bis zum fertigen Blatt, alle drei Stufen),
  `liedPdf.test.ts` (Teilen trägt die Auswahl), `useChartStream.test.ts` (Umschalten baut neu),
  `eigenerAblauf.test.ts` (Konto-Schlüssel, alter Wert „an“ = Wie gesungen, Neu-Rendern; je Lied: Wahl vor Vorgabe,
  „Vorgabe“ nimmt sie heraus, Schlüssel `worship_ablauf_<Lied>`), `useChartStream.test.ts` auch: Wahl an EINEM Lied baut neu, `AblaufFenster.test.tsx` (Flow-Zeile von `flowSetzen` auf
  dem gespeicherten Text, Original → neue Version mit Namen, Fehler bleibt im Fenster), `useChartEditor.test.ts`
  (neue Version mit gleichem Text nimmt Tonart und Abschnitte mit), `SongMenu.test.tsx`
  (Eintrag nur mit Recht und bei Akkorden), `PdfPreview.test.tsx` (Editor-Vorschau immer mit Ablauf). Von Hand
  bleiben Ziehen mit dem Finger und der Abgleich zwischen zwei Geräten
- **Historie:** #1216 (Alwin 28.11.2026: Standard „wie im Text“, Kopfzeile + Umsortierung nur zusammen und persönlich;
  Recht wie der Editor, am Original neue Version, Entwurf freigegeben 30.11.2026; drei Stufen „Wie im Text / Mit
  Ablaufhinweis / Wie gesungen“ statt Schalter, Alwin 30.11.2026). Anmerkungen, die auf dem
  umsortierten Blatt gezeichnet wurden, sitzen nur bei „Wie gesungen“ an der richtigen Stelle – von Alwin in Kauf genommen.
  Wahl je Lied mit Vorgabe aus Einstellungen: Alwin 18.12.2026 („bei einem wie gesungen, beim anderen wie im Text“)

</details>

### TF-CHART-23 · Kopfband und Ablauf als Kürzel

**Das brauchst du:** Ein Lied mit eigenem Ablauf und eins ohne, beide schon mit eigenen Anmerkungen (Striche) von
vor dem Update.

**Das muss passieren:** Oben auf jedem Liedblatt liegt ein helles Band mit feinem Rand: Titel, darunter EINE ruhige
Zeile „Autor · Tonart E · Takt 4/4 · 72 BPM“ (Autor grau, Werte fett), bei eigenem Ablauf darunter „Ablauf“ in Blau. Der Liedtext beginnt **genau dort
wie vorher** – die alten Anmerkungen sitzen unverändert auf ihren Zeilen. Unter **Einstellungen › Liedblatt › Ablauf darstellen**
wählt man „Kürzel“: oben steht dann z. B. „Ablauf V · C · V · C²“ (C² = zweimal Chorus), unbekannte Teilnamen bleiben
ausgeschrieben.

1. Lied ohne eigenen Ablauf öffnen → Band mit Titel und Infozeile, kein „Ablauf“. Anmerkungen sitzen wie vorher.
   Ein sehr langer Autorname wird mit „…“ gekürzt, Tonart und Takt bleiben ganz.
2. Lied mit eigenem Ablauf, **Eigener Ablauf › Mit Ablaufhinweis** → im Band „Ablauf Vers – Chorus …“ mit etwas Luft
   über und unter der Infozeile.
3. **Ablauf darstellen › Kürzel** → sofort „Ablauf V · C · …“, Wiederholungen hochgestellt. **› Groß** → dieselben
   Kürzel deutlich größer, sie berühren weder die Infozeile darüber noch den ersten Teil. Der Liedtext bleibt stehen.
4. Mit Logo der Gemeinde: Das Logo steht rechts neben dem Band, nicht darin.
5. „Als PDF teilen“ und Termin „Teilen“ → beide PDFs haben das Band; einmal ausdrucken: Band und Infozeile sind auch
   schwarz-weiß zu erkennen.
6. **Scrollen-Ansicht und Handy:** Band oben auf der langen Seite, Pedal hält am ersten Teil ohne Bandkante am Rand.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/lied/chordPdf.ts`, `shared/lieder/ablaufKuerzel.ts`, `client/src/utils/eigenerAblauf.ts`, `client/src/hooks/useAblaufSchrift.ts`, `client/src/utils/chartPdfOptions.ts`, `client/src/hooks/useChartStream.ts`, `client/src/pages/Settings.tsx`, `client/src/components/SongMenu.tsx`
- **Automatisiert:** weitgehend – `kopfHoehe.test.ts` (Momentaufnahme der Textpositionen vom alten Kopf, Kürzel = gleiche
  Lage, Groß ebenso, auch bei umbrechendem Ablauf, Band im Rand und über dem ersten Teil), `ablaufKuerzel.test.ts` (Verzeichnis,
  Zusammenfassen), `chordPdf.test.ts` (Kürzel-Zeile, hochgestellt, Groß größer), `chartPdfOptions.test.ts` (beide Wege),
  `useChartStream.test.ts` (Neubau), `eigenerAblauf.test.ts` (Konto-Schlüssel), `Settings.test.tsx`. Von Hand bleiben
  der Ausdruck und der Blick, ob alte Anmerkungen wirklich sitzen
- **Historie:** #1221 (Alwin 30.11.2026: Kopfband CT-1, gleiche Höhe wie bisher, Schreibweise persönlich; Vorbilder
  Planning Center und eine Gemeinde-Vorlage; nach der ersten Abnahme Kopf K2 ohne Etiketten, „Auf meinem Blatt“ ins
  Lied-Menü unter Anzeige)

</details>

### TF-CHART-24 · Bühne: zweimal schnell, Ende des Ablaufs, PDF und OnSong-Flow

**Das brauchst du:** Ein iPad (am besten mit Pedal oder Klicker, sonst eine Bluetooth-Tastatur), einen Gottesdienst
mit drei oder mehr Liedern, davon eines mit hochgeladenem PDF statt ChordPro. Für Schritt 5 ein Lied, das du bearbeiten
darfst (am besten in der Test-Instanz).

**Das muss passieren:** In der Liedansicht **Scrollen** geht jeder Tritt genau einen Teil weiter – auch wenn man
zweimal kurz hintereinander tritt, während das Blatt noch gleitet (vorher ging der zweite Tritt verloren). Am Ende des
Ablaufs kommt auch der letzte, kurze Teil an den oberen Rand; darunter ist nur so viel leere Fläche wie dafür nötig.
In einem hochgeladenen PDF hält das Pedal am Anfang jeder Seite. Eine Zeile `Flow: …` ohne geschweifte Klammern
(Schreibweise von OnSong) steht nie als Liedtext auf dem Blatt; ihr Ablauf gilt, auch als Kurzform `V1 C V2`.

1. **Einstellungen › Blättern und Tippen › Liedansicht: Scrollen**, ein Lied aus dem Ablauf öffnen.
2. Zweimal schnell hintereinander treten (oder ↓ ↓): Das Blatt gleitet **zwei** Teile weiter. Dasselbe rückwärts
   (↑ ↑): zwei Teile zurück. Dasselbe mit dem Pfeil **›** unten in der Fußleiste, zweimal schnell getippt.
   Fünfmal schnell hintereinander über ein Liedende hinweg: Das Blatt gleitet ohne Halt bis zum fünften Teil und
   bleibt nicht mitten in einem Teil stehen.
3. Bis ans Ende des Ablaufs treten: Der letzte Teil des letzten Lieds steht oben, darunter leere Fläche; ein weiterer
   Tritt bewegt nichts mehr. Kopfzeile und Ablauf-Leiste zeigen das letzte Lied. Mit dem Finger ganz nach unten wischen:
   ebenfalls das letzte Lied.
4. Ein Lied mit hochgeladenem PDF: Ein Tritt holt den Anfang der nächsten Seite nach oben, wenn er schon zu sehen ist;
   ist die Seite höher als der Bildschirm, geht es erst ⅔ weiter.
5. Ein Lied bearbeiten, oben `Flow: V1 C V2 C` (ohne Klammern) eintragen, die Teile heißen „Vers 1“, „Chorus“,
   „Vers 2“. Vorschau: die Teile in dieser Reihenfolge, „Ablauf: …“ im Kopf, **keine** Zeile „Flow: …“ im Liedtext. Im
   Text ist die Zeile unsichtbar. In der Ablauf-Karte ein Kärtchen verschieben → speichern → im Text steht genau
   **eine** Zeile `{flow: …}`.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/components/ScrollDeck.tsx`, `client/src/utils/pedalSchritt.ts`, `shared/lieder/chordpro.ts`, `shared/ct/liedtext.ts`, `ui/lied/editor/ChordProInput.tsx`
- **Automatisiert:** weitgehend – `pedalSchritt.test.ts` (Ziel der laufenden Bewegung vor/zurück, dreimal schnell,
  Finger übernimmt, Platz unten, ⅔ nicht in den Platz, PDF-Seitenanfänge), `ScrollDeck.test.tsx` (Verdrahtung, Finger vergisst das Ziel, Neuaufbau mit gleichen Maßen hält die Bewegung nicht an), `e2e/chart-scrollen.spec.ts` („zweimal schnell = zwei Teile“ vor, zurück und mit dem Fußpfeil;
  letzter Teil kommt oben an), `chordpro.test.ts` (`Flow:` nie Liedtext, Kurzform, Rangfolge, erster Treffer gewinnt,
  eine Flow-Zeile nach `flowSetzen`), `songTextIndex.test.ts` (Suche). Von Hand bleiben ein echtes Pedal, ein echtes
  hochgeladenes PDF und der Blick am Apple-TV-Bildschirm
- **Historie:** OS1 aus dem Bauplan „Bühne/OnSong“ (Vorführung bei einem Worship-Team, 17.12.2026: der Sprung war bei
  schnellen Tritten nicht sauber)

</details>

### TF-CHART-25 · Teil für Teil: Balken, Markierung, Aufleuchten, Sprungleiste

**Das brauchst du:** Ein iPad (am besten mit Pedal oder Klicker, sonst eine Bluetooth-Tastatur) und ein iPhone, einen
Gottesdienst mit drei oder mehr Liedern, davon eines mit `----` mitten in einem Teil und eines mit einem langen Teil
(mehr als ein Bildschirm, z. B. mit großer Schrift).

**Das muss passieren:** In der Liedansicht **Scrollen** steht über jedem Teil ein grauer Balken, der Teil oben hat links
einen blauen Strich. Jeder Tritt holt den nächsten Teil (oder das Stück nach `----`) nach oben; er leuchtet kurz blau
auf. Passt ein Teil nicht aufs Bild, geht es an einer ganzen Zeile weiter. Rechts steht die Sprungleiste mit den
Kürzeln des Lieds, ein Tipp springt hin. Alle drei Einstellungen gelten nur für dieses Gerät. Beim **Blättern** und
beim **Teilen als PDF** ändert sich nichts.

1. **Einstellungen › Blättern und Tippen:** Erst bei Liedansicht **Scrollen** stehen darunter „Nach dem Sprung aufleuchten“, „Sprungleiste am
   Rand“ (beide an) und „Weiterschalten: Gleiten · Sofort“ (Gleiten), jeweils mit „neu“ (bei „Blättern“ fehlen die drei).
2. Ein Lied öffnen: Beim ersten Mal erscheint eine kurze Einführung mit zwei Schritten („Teil für Teil“,
   „Sprungleiste“). Danach nicht mehr – auch nicht nach einem Neustart der App.
3. Treten: Der nächste Teil steht oben, der blaue Strich wandert mit, der Teil leuchtet etwa zwei Sekunden auf. Am
   `----` hält das Pedal ebenfalls; dort gibt es keinen eigenen Knopf in der Sprungleiste.
4. Das lange Lied: Ein Tritt geht an einer ganzen Zeile weiter – oben steht die Zeile, die vorher unten angeschnitten
   war; keine Zeile fehlt. Zurück (↑) an die vorige Stelle.
5. **Sprungleiste:** Ein Tipp auf ein Kürzel springt zu diesem Teil, der Pfeil nach oben zum Liedanfang. Der aktuelle Teil
   ist in der Leiste blau umrandet. Beim Scrollen ins nächste Lied zeigt die Leiste dessen Teile.
6. Im Liedblatt **Aussehen** öffnen: „Teil für Teil“ mit denselben Schaltern. „Sprungleiste am Rand“ aus → die Leiste
   verschwindet, das Blatt wird breiter, **dieselbe Stelle** bleibt oben. Wieder an → wieder schmaler, dieselbe Stelle.
7. „Nach dem Sprung aufleuchten“ aus → Treten leuchtet nicht mehr. „Weiterschalten: Sofort“ → das Blatt springt ohne
   Gleiten (über Apple TV ruhiger). In den Einstellungen stehen dieselben Werte.
8. Auf dem iPhone: die Einstellungen sind dort noch auf der Vorgabe (je Gerät). Sprungleiste und Balken wie am iPad.
9. Etwas auf einen Teil malen und schreiben (Anmerken) → beim **Blättern** steht es an derselben Stelle wie vorher.
   **Lied teilen → PDF:** keine Balken, keine zusätzliche Luft zwischen den Teilen.
10. **In die Luft malen:** Anmerken, zwischen zwei Teile dicht unter den Balken „2x“ schreiben und daneben einen Pfeil
    malen. Solange der Stift an ist, bleibt beides, wo es ist; Radierer und Rückgängig wirken. **Anmerken beenden** → beides
    rückt gemeinsam ein kleines Stück an den näheren Teil und bleibt da, auch nach dem Neuladen und beim **Blättern**.
    Dasselbe am `----`.
11. Danach noch zweimal anderswo etwas malen und beenden → „2x“ und Pfeil rücken nicht weiter.
12. Einen langen Strich von einem Teil über den Balken in den nächsten ziehen, beenden → beide Enden stehen genau, wo du sie
    gemalt hast; nur zwischen den Teilen ist eine Lücke. Beim **Blättern** ist der Strich durchgehend.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/components/ScrollDeck.tsx`, `client/src/utils/teilFuerTeil.ts`, `client/src/utils/pedalSchritt.ts`, `ui/lied/Sprungleiste.tsx`, `ui/lied/chordPdf.ts`, `ui/lied/strichLuft.ts`, `client/src/utils/rolleSpeichern.ts`, `ui/lied/rollenAbbildung.ts`, `client/src/utils/devicePrefs.ts`, `client/src/hooks/useTeilFuerTeil.ts`, `client/src/pages/Settings.tsx`, `client/src/components/ChartAppearanceMenu.tsx`, `client/src/utils/onboarding.ts`
- **Automatisiert:** weitgehend – `chordPdf.test.ts` (Luft zwischen den Teilen, Bereiche und Zeilen nur auf der Rolle,
  A4 unverändert), `rollenAbbildung.test.ts` (Anmerkungen je Stück umgerechnet, `----` mitten im Teil), `kopfHoehe.test.ts`
  (A4-Kopf unverändert), `pedalSchritt.test.ts` (Zeile für Zeile), `teilFuerTeil.test.ts` (Bereiche, Sprungleiste),
  `ScrollDeck.test.tsx` (Balken, Markierung, Leiste, Aufleuchten, Sofort, Rand), `Settings.test.tsx`,
  `devicePrefs.teilFuerTeil.test.ts`, `e2e/chart-scrollen.spec.ts` (Zeile für Zeile im langen Lied),
  `e2e/blatt-einfuehrung.spec.ts` (kurze Einführung einmal), `strichLuft.test.ts` und `e2e/chart-rolle-luft.spec.ts`
  (Striche in der Luft). Von Hand bleiben echtes Pedal, Apple TV und das Gefühl
  beim Gleiten
- **Historie:** OS2 aus dem Bauplan „Bühne/OnSong“ (Entwurf 4, 18.12.2026); Striche in der Luft gingen bis 30.12.2026
  beim Speichern verloren (Schritte 10–12)

### TF-CHART-26 · Dunkles Blatt: weiß auf fast Schwarz, Rand sichtbar, Teilen bleibt hell

**Das brauchst du:** Ein iPad und ein iPhone, einen Gottesdienst mit zwei oder mehr Liedern, davon eines mit
hochgeladenem PDF (Anzeige auf das PDF gestellt) und eines mit eigenen Anmerkungen (ein Strich in Blau, ein Text, eine
Stelle mit dem Textmarker).

**Das muss passieren:** Mit **Liedblatt: Dunkel** steht das Blatt weiß auf fast Schwarz (#18181b), die Fläche darum
ist etwas heller (#27272a) – man sieht, wo das Blatt endet. Das Logo steht ohne weißen Kasten da. Das hochgeladene PDF
ist umgekehrt und steht auf demselben Grund wie die übrigen Blätter (heller Text, Farben bleiben erkennbar). Anmerkungen sind gut zu sehen: dunkle Striche und Texte hell. **Gespeichert** bleibt ihre Farbe: Zurück auf
„Hell“ ist alles wie vorher. „Als PDF teilen“ bleibt immer schwarz auf weiß. Die Einstellung gilt nur für dieses Gerät.

1. **Einstellungen › Aussehen:** Unter „Erscheinungsbild“ steht „Liedblatt: Hell · Dunkel · Wie die App“ mit „neu“, auf
   **Hell**. **Dunkel** wählen.
2. Ein Lied öffnen (Blättern): Blatt fast schwarz, die Fläche daneben heller – der Rand ist zu sehen, hoch und quer.
   Schrift weiß, Kopfband dunkelgrau und vom Blatt abgehoben, Ablauf-Kürzel hellblau. Das
   Logo oben rechts ohne weißen Kasten. Zum nächsten Lied blättern: Während des Wischens sehen die Anmerkungen genauso
   aus wie danach.
3. Das Lied mit dem PDF: umgekehrt, heller Text auf demselben Grund wie die anderen Blätter (kein schwarzer Kasten). Das Lied mit Anmerkungen: der blaue Strich hellblau, der
   Text hell. Der **Textmarker** ist dunkler als auf dem hellen Blatt – lesbar bleibt der Text darunter.
4. **Anmerken** auf dem dunklen Blatt: in Blau malen, einen Text schreiben, beenden. Im Liedblatt **Aussehen** öffnen:
   „Blatt“ zeigt **Dunkel**; auf **Hell** stellen → das Blatt ist sofort wieder hell, der neue Strich **dunkelblau**,
   der Text in seiner Farbe.
5. **Liedansicht Scrollen** (Einstellungen): dasselbe auf der Rolle – Blatt und der Platz unter dem Liedende fast
   schwarz, daneben die hellere Fläche, die Trennbalken zwischen den Teilen gut zu sehen, Anmerkungen hell.
6. Wieder **Dunkel**, dann **Lied teilen → PDF** (auch „Mit Anmerkungen“) und ein ganzes Liederheft teilen: schwarz auf
   weiß, Logo wie immer, Anmerkungen in ihrer Farbe.
7. **Wie die App** wählen: Bei „Erscheinungsbild: Hell“ ist das Blatt hell, bei „Dunkel“ dunkel – umschalten, das Blatt
   zieht mit. In der ChurchTools-Erweiterung folgt es dem Aussehen von ChurchTools.
8. Auf dem iPhone steht die Einstellung noch auf **Hell** (je Gerät).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/lied/chordPdf.ts`, `ui/lied/papier.ts`, `ui/lied/blattFarben.ts`, `client/src/hooks/useChartStream.ts`, `client/src/hooks/useSetlistPages.ts`, `client/src/hooks/useBlatt.ts`, `client/src/utils/dunkelAnzeige.ts`, `client/src/utils/devicePrefs.ts`, `client/src/components/BlattWahl.tsx`, `client/src/components/ChartAppearanceMenu.tsx`, `client/src/components/PageDeck.tsx`, `client/src/components/ScrollDeck.tsx`, `client/src/pages/ChordChart.tsx`, `ui/design/_variables.scss`
- **Automatisiert:** weitgehend – `papier.test.ts` (SCSS und `papier.ts` gleich, Rand sichtbar, Kontrast gegen das
  neue Papier), `chordPdf.test.ts` (jede Seite mit dem Grund des dunklen Blatts, Kopfband abgehoben, weiße Schrift, hell unverändert, kein Abstand
  anders), `useChartStream.test.ts` (Option, Neuaufbau beim Umschalten), `chartPdfOptions.test.ts` (Teilen setzt nie
  „dunkel“), `useSetlistPages.test.ts` (Dokumente als Kopie umgekehrt, Vorrat bleibt hell), `dunkelAnzeige.test.ts`
  (Umrechnung, Dokumente auf dem Blattgrund, Logo ohne Weiß, Anmerkungen auf eigener Ebene), `useBlatt.test.ts` („Wie die App“ zieht mit),
  `Settings.test.tsx`. Von Hand bleiben echtes PDF, Textmarker und der Blick auf den Bühnen-Bildschirm
- **Historie:** OS3 aus dem Bauplan „Bühne/OnSong“ (Entwurf 4, 18.12.2026); Blatt #18181b auf #27272a, die Farben von ChurchTools (Alwin, 23.12.2026)

</details>

### TF-CHART-27 · Lied-Menü: Kacheln, Ablauf-Kürzel und Abschnitte unter der Tonart

**Das brauchst du:** Ein iPad und ein iPhone, einen Gottesdienst mit einem Lied **mit** eigenem Ablauf (`{flow: …}`,
ein Teil kommt zweimal vor), einem Lied **ohne** eigenen Ablauf und einem Lied mit hochgeladenem PDF. Ein Konto mit
Bearbeiten-Recht für Lieder und eins ohne.

**Das muss passieren:** Das Lied-Menü zeigt oben Tonart · Kapo · Arrangement, darunter den Ablauf als Kürzel und die
Anzeige als eine Reihe. Im Scroll-Modus springt ein Kürzel zum Teil, beim Blättern nicht. „Ablauf ändern …“ gibt es nur
auf der Seite Ablauf. „Tonart wählen“ sieht aus wie vorher und hat darunter „Einzelne Abschnitte“.

0. Nach dem Update ein Liedblatt öffnen: Die Einführung des Liedblatts erscheint einmal (Tour `chart-v10`), ihr Schritt
   an der Lied-Leiste nennt Kacheln, Kürzel, „Bearbeiten“ und „Abschnitte transponieren“. Danach nicht mehr.
1. Lied mit eigenem Ablauf öffnen (Blättern), auf das gewählte Lied in der oberen Leiste tippen: Oben ggf. „Zuletzt
   gesungen“, dann drei Kacheln **Tonart** (Tonart, darunter „Original“ bzw. die Originaltonart), **Kapo** („–“, „ohne
   Kapo“), **Arrangement** (Name, darunter „Version: …“). Darunter **Ablauf · Wie im Text** mit den Kürzeln (z. B. „V1 C
   V2 C C“) und dem Satz „Springen geht bei der Liedansicht „Scrollen““, dann **Anzeige**, unten **Als PDF teilen** und
   **Bearbeiten ›**.
2. Am iPhone hochkant: Tonart und Kapo nebeneinander, Arrangement darunter über die ganze Breite. Nichts ragt über den
   Rand.
3. **Tonart** antippen: „Tonart wählen“ öffnet sich wie bisher. Darunter steht **Einzelne Abschnitte** › **Abschnitte
   transponieren** mit „–“. Antippen → die Liste der Teile, unten der Hinweis auf einen eigenen Teil „Chorus 2“. Einen
   Teil +2 setzen, **‹** führt zurück zu „Tonart wählen“, dort steht jetzt „1 aktiv“. Das Blatt zeigt den Teil höher,
   die Tonart-Kachel „1 Abschn. verschoben“. Zurücksetzen.
4. **Einstellungen › Blättern und Tippen › Liedansicht: Scrollen**, das Lied öffnen, Menü öffnen: Der Satz lautet jetzt „Tippen springt zum
   Teil.“ Ein Kürzel weiter hinten antippen → das Menü schließt, die Rolle gleitet zu diesem Teil (Teil oben, kurz
   blau). Bei „Auf meinem Blatt: Wie im Text“ landet das zweite „C“ beim (einzigen) Chorus; bei „Wie gesungen“ beim
   zweiten Chorus auf der Rolle.
5. **Mehr ›**: Seite Ablauf mit „Dieses Lied“, **Auf meinem Blatt** (Wahl wirkt sofort, das Menü bleibt offen) und – mit Recht –
   **Für alle › Ablauf ändern …**. Ohne Recht fehlt dieser Teil. Unter **Bearbeiten ›** steht kein „Ablauf ändern“ mehr.
6. Lied **ohne** eigenen Ablauf: Gruppe heißt **Teile · kein eigener Ablauf**, jeder Teil einmal. Mit Recht: **Mehr ›** →
   „Das Lied hat noch keinen eigenen Ablauf …“ und **Ablauf anlegen …**. Ohne Recht gibt es kein „Mehr ›“.
7. **Anzeige**: „Akkorde & Text“, „Nur Text“ und das PDF mit Symbol und Namen in einer Reihe; das Gezeigte ist gewählt.
   PDF antippen → das Menü bleibt offen, dahinter steht das PDF, die Ablauf-Gruppe ist weg (gehört zu den Akkorden).
8. **Arrangement**-Kachel: öffnet „Arrangement & Version“ wie bisher. Ohne Recht, mit einem Arrangement und ohne
   Versionen ist die Kachel nur eine Anzeige.
9. **Kapo**-Kachel: öffnet die Kapo-Seite (TF-CHART-28).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/components/SongMenu.tsx`, `client/src/components/ChartOverlays.tsx`, `client/src/components/KeyPicker.tsx`, `client/src/components/SectionTransposeSheet.tsx`, `client/src/components/ScrollDeck.tsx`, `client/src/pages/ChordChart.tsx`, `client/src/utils/teilFuerTeil.ts`, `ui/bedienung/WertKachel.tsx`, `ui/lied/KuerzelLeiste.tsx`
- **Automatisiert:** weitgehend – `SongMenu.test.tsx` (Kacheln, Kürzel, Sprung erst nach dem Schließen, Seite Ablauf,
  Bearbeiten, Anzeige-Reihe, Versionen), `ChartOverlays.zurueck.test.tsx` (Abschnitte unter der Tonart, „‹“ dorthin),
  `ablaufChips.test.ts` (Kürzel und Sprungziel je Anzeige). Von Hand bleiben der Sprung auf der echten Rolle und das
  Aussehen am iPhone
- **Historie:** OS5 aus dem Bauplan „Bühne/OnSong“ (Entwurf 4, Variante B3, 18.12.2026)

</details>

### TF-CHART-28 · Kapo-Seite: Bund −/+ und Akkord ohne Kapo

**Das brauchst du:** Ein iPad und ein iPhone, ein Lied mit Akkorden in G (oder einer anderen Tonart) und zwei Geräte
mit demselben Konto. Am besten ein Lied mit eigenen Anmerkungen (ein Strich über einem Akkord).

**Das muss passieren:** Die Kachel „Kapo“ öffnet die Seite „Kapo“. Der Bund wirkt sofort, das Fenster bleibt offen. Mit
Kapo stehen die gegriffenen Akkorde da und der Kopf nennt „Kapo n (Griff)“. „Akkord ohne Kapo“ zeigt auf Wunsch den
klingenden Akkord dahinter oder davor – auf dem Bildschirm, in „Als PDF teilen“ und auf jedem Gerät des Kontos.
**Achtung:** Ein zweiter Akkord macht die Akkordzeile breiter, Zeilen können anders umbrechen – gezeichnete Anmerkungen
können dadurch neben ihrer Stelle liegen. Das ist erwartet; „Nicht zeigen“ stellt das alte Blatt wieder her.

1. Lied öffnen, Lied-Menü, Kachel **Kapo** („–“, „ohne Kapo“) antippen: Seite „Kapo“ mit **Ohne Kapo** und − / +, der
   Satz „Ohne Kapo steht nur ein Akkord da.“, darunter **Akkord ohne Kapo: Nicht zeigen** und eine Vorschau „(Beispiel
   mit Kapo 2)“ mit F und C.
2. **+** zweimal: „Bund 2“, das Fenster bleibt offen, „Gegriffen wird in F, ohne Kapo ist es G.“ Das Blatt dahinter
   zeigt F statt G, der Kopf „Tonart G · Kapo 2 (F)“. − bei „Ohne Kapo“ und + bei „Bund 11“ sind gesperrt.
3. **Dahinter**: Schreibweise, Größe und Farbe erscheinen. Vorschau und Blatt zeigen „F G“ (G blau). **F (G)** →
   „F (G)“. **Davor** → „(G) F“. **Kleiner** → der klingende Akkord kleiner. Eine andere Farbe → Vorschau und Blatt in
   dieser Farbe. Mit dunklem Liedblatt (TF-CHART-26) ist die Farbe hell genug.
   **Eigene Farbe:** „+“ antippen, im Farbwähler ein helles Gelb wählen und schließen → ein neuer Farbpunkt, gewählt,
   darunter „Farbe ändern“ und „Entfernen“; Vorschau und Blatt gelb. Auf „Dunkel“ umschalten (TF-CHART-26): das Gelb
   steht genau so da. Zurück auf „Hell“ und „Als PDF teilen“: dort ist es dunkler, aber lesbar. „Farbe ändern“ → neuer
   Ton auf dem Blatt. Bis zu sieben eigene, dann verschwindet das „+“. **Entfernen** → Blau ist wieder gewählt. Am
   zweiten Gerät (Schritt 7) stehen dieselben eigenen Farben.
4. Dichte Akkorde (eine Zeile mit vielen Akkorden): Kein Akkord liegt über einem anderen, die Zeile bricht notfalls um.
5. **Als PDF teilen**: dasselbe Blatt, mit Kopf „Kapo 2 (F)“ und den zwei Akkorden. Im Ablauf **Teilen** (PDF des
   Termins) ebenso.
6. **‹** führt zurück ins Lied-Menü; die Kachel zeigt „2 · Bund 2 · Griff F“.
7. Am zweiten Gerät: Das Lied hat dort den Kapo dieses Lieds, „Akkord ohne Kapo“ steht wie auf dem ersten.
8. **Nicht zeigen** und Bund auf „Ohne Kapo“ zurück: Das Blatt sieht aus wie vorher, Anmerkungen liegen wieder richtig.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/components/KapoSeite.tsx`, `ui/lied/BlattFarbWahl.tsx`, `ui/lied/blattFarben.ts`, `client/src/utils/eigeneFarben.ts`, `ui/lied/ohneKapo.ts`, `ui/lied/chordPdf.ts`, `client/src/utils/ohneKapo.ts`, `client/src/utils/chartPdfOptions.ts`, `client/src/hooks/useChartStream.ts`, `client/src/components/ChartOverlays.tsx`, `shared/keys/index.ts`
- **Automatisiert:** weitgehend – `chordPdf.test.ts` (Kopf, Reihenfolge, Klammern, Breite beim Zeichnen UND beim
  Umbruch, Farbe, Größe), `chartPdfOptions.test.ts` (Bildschirm und Speicher-Weg tragen Kapo und Einstellung, Vorgabe
  wird nicht gespeichert), `useChartStream.test.ts` (Neuaufbau beim Umschalten), `KapoSeite.test.tsx` (−/+, Grenzen,
  Vorschau aus derselben Regel), `ChartOverlays.zurueck.test.tsx` (Fenster bleibt offen), `blattFarben.test.ts`
  (lesbar auf dem anderen Blatt, Liste prüfen, höchstens sieben), `BlattFarbWahl.test.tsx` (anlegen erst beim Schließen,
  ändern, entfernen → Vorgabe), `eigeneFarben.test.ts` (Speicher, entfernte Farbe → Blau, „Farbe ändern“ baut neu). Von
  Hand bleiben das echte PDF, das dunkle Blatt, der Farbwähler des Geräts und das zweite Gerät
- **Historie:** OS5 aus dem Bauplan „Bühne/OnSong“ (Entwurf 4, 18.12.2026); Palette mit eigenen Farben, Vorgabe „Nicht
  zeigen“ und Kopf „Kapo n (Griff)“ auch im geteilten PDF entschieden von Alwin am 18.12.2026

</details>

### TF-CHART-29 · Doppeltipp in die Mitte schließt das Lied

**Das brauchst du:** Ein iPad und ein iPhone, einen Gottesdienst mit zwei oder mehr Liedern.

**Das muss passieren:** Ist **Doppeltipp schließt das Lied** an, führt zweimal schnell in die Mitte des Liedblatts zurück
zum Ablauf (bzw. zur Liederliste). Ein einfacher Tipp in die Mitte blendet die Leisten einen Moment später (0,3 s) aus
und ein. An den Rändern blättert ein Tipp sofort. Beim Anmerken, mit zwei Fingern und mit dem Pedal ändert sich nichts.
Ist die Einstellung aus, ist alles wie bisher. Nach dreimal „← Ablauf“ innerhalb von 10 Minuten kommt einmal der
Vorschlag, sie einzuschalten.

1. **Einstellungen › Blättern und Tippen:** „Doppeltipp schließt das Lied“ mit „neu“ steht auf **aus**. Ein Lied öffnen:
   Ein Tipp in die Mitte schaltet die Leisten sofort, zwei schnelle Tipps schalten zweimal – das Blatt bleibt offen.
2. Im Liedblatt dreimal hintereinander über **„← Ablauf“** zurück und das Lied wieder öffnen. Nach dem dritten Mal steht
   im Ablauf unten: „Schneller zurück: Zweimal schnell in die Mitte des Liedblatts tippen schließt es.“ mit **Nein danke**
   und **Einschalten**. Er bleibt stehen, bis man antwortet, und verdeckt nichts Wichtiges – auch am iPhone nicht (das
   Plus und ein Hinweis „Ablauf aktualisiert“ bleiben erreichbar).
3. **Einschalten** tippen: kurz „Eingeschaltet. Ändern kannst du das unter Einstellungen › Blättern und Tippen.“ In den
   Einstellungen steht der Schalter jetzt auf **an**. Weitere „← Ablauf“ bringen den Vorschlag nicht mehr.
4. Ein Lied öffnen (Blättern): **Einmal** in die Mitte tippen → die Leisten gehen kurz danach weg; der Hinweis nennt jetzt
   auch „zweimal schnell schließt das Lied“. Noch einmal → sie kommen zurück. **Zweimal schnell** in die Mitte → zurück im
   Ablauf, ohne dass die Leisten vorher umschalten. Im Ablauf öffnet sich dabei **kein** Lied von selbst (der Finger
   lag beim Schließen dort, wo jetzt die Liste steht).
   **Am iPad ganz normal doppeltippen**, nicht besonders schnell und ohne genau zu zielen (ein Finger breit daneben
   ist in Ordnung): Es gelingt beim ersten Versuch, fast jedes Mal.
5. Am **linken und rechten Rand** tippen und wischen: Das Blatt blättert sofort, ohne Warten. Mit **zwei Fingern** zoomen:
   Die Leisten schalten dabei nicht um.
6. **Anmerken** einschalten und zweimal schnell in die Mitte tippen: Es entsteht ein Punkt, das Blatt bleibt offen.
   Anmerken beenden.
7. **Pedal** (oder Pfeiltasten): weiter und zurück wie immer.
8. **Liedansicht Scrollen:** zweimal schnell in die Mitte → zurück im Ablauf; ein Tipp an den Rand schaltet die Leisten
   sofort; die Sprungleiste springt wie gewohnt.
9. Aus der **Liederliste** ein Lied öffnen und zweimal in die Mitte tippen → zurück in der Liederliste.
10. Auf dem iPhone steht die Einstellung noch auf **aus** (je Gerät). Dasselbe in der ChurchTools-Erweiterung.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/utils/doppeltipp.ts`, `client/src/hooks/useMitteTipp.ts`, `client/src/hooks/usePageNavigation.ts`, `client/src/components/PageDeck.tsx`, `client/src/components/ScrollDeck.tsx`, `client/src/pages/ChordChart.tsx`, `client/src/pages/Settings.tsx`, `client/src/utils/zurueckVorschlag.ts`, `client/src/components/ZurueckVorschlag.tsx`, `client/src/utils/devicePrefs.ts`, `client/src/App.tsx`, `ui/fenster/Toast.tsx`
- **Automatisiert:** weitgehend – `doppeltipp.test.ts` (Zeitfenster, Abstand, Abbrechen; Fake-Timer),
  `useMitteTipp.test.ts` (aus = sofort, Malen/Verlassen lässt den wartenden Tipp verfallen), `usePageNavigation.test.ts`
  (Stelle, Klick nach dem zweiten Tipp verworfen, zweiter Finger), `ScrollDeck.test.tsx` (Zonen, zweiter Finger),
  `zurueckVorschlag.test.ts` (3× in 10 Minuten, einmal je Gerät); Fenster bis zum Aufsetzen, 80 px Abstand und die
  Klick-Sperre nach dem Schließen ebenfalls dort. Von Hand bleibt das Gefühl am echten Gerät
- **Historie:** Wunsch Alwin 20.12.2026, Entwurf `musik-planung/entwurf/doppeltipp-schliessen-v1` (Variante A, 300 ms,
  entschieden 21.12.2026)

</details>

### TF-CHART-30 · Größen und Farben je Textart

**Das brauchst du:** Ein iPad und ein iPhone mit demselben Konto, zwei Lieder mit Akkorden, eines davon mit einer
gezeichneten Anmerkung und einer Text-Notiz.

**Das muss passieren:** „Aussehen › Größen und Farben …“ öffnet ein Fenster mit Vorschau des offenen Lieds. Jede Textart
(Titel, Angaben, Teil-Überschrift, Akkorde, Text) hat − / + und eine Farbe; Angaben, Teil-Überschrift und Akkorde ein
Auge. Alles wirkt sofort auf dem Blatt. „Dieses Lied“ gilt nur hier, „Alle Lieder“ für alle Lieder ohne eigene Werte.
Ohne eigene Werte sieht das Blatt aus wie vorher.

1. Lied öffnen, **Aussehen** → unten die Zeile **Größen und Farben … ›** (mit Rahmen, wie eine Listenzeile). Antippen:
   Fenster mit „Gilt für: Dieses Lied | Alle Lieder“, Vorschau mit Titel, Angaben und den ersten Zeilen des Lieds (in der
   Schrift des Blatts), darunter fünf Zeilen. Bei Text 20 stehen dort Titel 30, Angaben 17, Teil-Überschrift 20, Akkorde 18.
2. **Titel +** zweimal → 34, Vorschau und Blatt mit größerem Titel. Text-Notiz und Strich stehen danach
   noch an ihrem Teil, ein Hinweis erscheint nicht. (Bekannte Grenze: Ältere Anmerkungen desselben Lieds in der anderen
   Darstellung – „Nur Text“ oder „Akkorde & Text“ – werden dabei nicht festgemacht und können neben ihrer Stelle liegen.)
3. **Auge bei Teil-Überschrift** → durchgestrichenes Auge, Zeile grau, Größe und Farbe gesperrt; im Blatt fehlen „VERS 1“
   usw. Noch einmal → wieder da. Ebenso **Angaben**.
4. **Farbpunkt bei Akkorde** → Palette, **Blau**: Vorschau und Blatt blau. Der Punkt zeigt die Farbe groß, der Ring den
   Grund des Blatts.
5. **‹** führt zurück ins Menü „Aussehen“; **A+** macht alles zusammen größer (der Titel bleibt um denselben Abstand
   größer als der Text).
6. Anderes Lied öffnen: alles wie vorher.
7. **Alle Lieder**, Akkorde **Orange**, Text **+** (nach dem + steht unten „In Liedern außerhalb dieses Ablaufs können ältere Anmerkungen
   danach neben ihrer Stelle liegen.“, auch ohne Anmerkungen im offenen Lied; nach der Farbe allein nicht): das andere Lied hat orange Akkorde und größeren Text. Im ersten Lied
   stehen bei „Alle Lieder“ blaue Punkte an Titel, Teil-Überschrift, Akkorde (und Text, wenn dort A−/A+ benutzt wurde),
   dazu „Dieses Lied hat eigene Werte – sie gelten hier weiter.“ Die Werte im Fenster zeigen die für alle (nicht die des
   Lieds).
8. **Auge bei Akkorde** unter „Alle Lieder“: Lieder ohne eigene Wahl zeigen sofort nur Text, auch das offene, wenn es
   keine eigene hat. Hat es eine (blauer Punkt bei Akkorde), bleibt es dabei. In den Einstellungen steht „Lieder öffnen
   mit: Nur Text“.
9. Im ersten Lied **Dieses Lied** → **Eigene Werte dieses Lieds entfernen**: es folgt „Alle Lieder“ (orange, Größe für
   alle). **Alle Lieder auf Vorgabe zurücksetzen** → alles wie am Anfang.
10. **Für alle Lieder übernehmen:** Im ersten Lied unter **Dieses Lied** Akkorde blau und Text + einstellen, dann **Für
    alle Lieder übernehmen** → das Fenster springt auf „Alle Lieder“ und zeigt Blau und die größere Schrift, ohne blaue
    Punkte. Das andere Lied hat jetzt ebenfalls blaue Akkorde und größere Schrift. Ein drittes Lied mit eigenen Werten
    behält seine.
11. Mit dunklem Liedblatt (TF-CHART-26) und dunkler App: Farben lesbar, Vorschau dunkel, Augen klar erkennbar.
12. **Als PDF teilen**: dieselben Größen und Farben (hell). Am zweiten Gerät dieselben Werte; am iPhone stehen Name und
    Knöpfe einer Zeile untereinander.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/components/GroessenFarbenFenster.tsx`, `ui/lied/blattStil.ts`, `client/src/utils/blattStil.ts`, `client/src/utils/chartSettings.ts`, `client/src/utils/chartPdfOptions.ts`, `ui/lied/chordPdf.ts`, `client/src/hooks/useChartStream.ts`, `client/src/components/ChartOverlays.tsx`, `client/src/components/ChartAppearanceMenu.tsx`, `client/src/pages/ChordChart.tsx`, `client/src/hooks/useTeamNotesImport.ts`, `client/src/utils/songVersions.ts`, `shared/keys/index.ts`
- **Automatisiert:** weitgehend – `chordPdf.test.ts` (Farbe und Größe je Textart, Augen, ohne Werte wie bisher, Lage-Stempel
  nur bei Größen/Augen anders), `ui/lied/blattStil.test.ts` (Lied vor Konto je Feld, ausdrückliche Vorgabe im Lied, Abstand
  zum Text, Grenzen, `satzPt` = alte Formeln), `client/src/utils/blattStil.test.ts` (über `loadSettings`, Schrift für
  alle, fremde Notizen ohne eigenes „Alle Lieder“, Entfernen auch alter Schlüssel), `GroessenFarbenFenster.test.tsx`
  (−/+, Augen, blaue Punkte, Festmachen, Hinweis auf andere Lieder, Vorschau), `kopfHoehe.test.ts` unverändert. Von Hand bleiben PDF, dunkles
  Blatt, Anmerkungen nach dem Umbruch und das zweite Gerät
- **Historie:** OS4 aus dem Bauplan „Bühne/OnSong“, Entwurf `musik-planung/entwurf/os4-groessen-farben-v1` (Variante A,
  entschieden von Alwin am 22.12.2026); erste Fassung nur mit Farben, nach Alwins Test am 22.12.2026 mit Größen, Augen
  und Vorschau des offenen Lieds; „Für alle Lieder übernehmen“ auf Alwins Wunsch (22.12.2026)

</details>

### TF-CHART-31 · Striche bleiben an ihrem Teil (Blättern)

**Das brauchst du:** Ein iPad mit der Test-Instanz, ein Lied zum Wegwerfen (die Striche werden umgeschrieben) mit
mindestens drei Teilen und zwei Seiten. **Blättern** (Einstellungen › Blättern und Tippen › Liedansicht); die Rolle prüft TF-CHART-32.

**Das muss passieren:** Ein gezeichneter Strich (Kringel um einen Akkord, Pfeil, Wort) bleibt an seiner Zeile und
seinem Wort, wenn die Schrift größer oder kleiner wird, die Spalten wechseln oder der Ablauf anders gezeigt wird – auch
wenn die Zeile dabei umbricht oder der Teil auf eine andere Seite rutscht. Er wird nicht verzerrt. Rückgängig geht nach dem Umstellen nicht in den alten Satz zurück.

1. Lied öffnen (Blättern), **Anmerken**: einen Kringel um einen Akkord im **dritten** Teil, einen Pfeil im ersten Teil.
2. **Aussehen › A+** zwei- bis dreimal: Beide Striche stehen weiter bei ihrem Akkord bzw. Wort (nicht nur in der
   richtigen Zeile, auch waagerecht). Bricht eine Zeile um, steht der Kringel in der Umbruch-Zeile beim Akkord. Kringel und
   Unterstriche werden mit der Schrift größer (nicht verzerrt), ein Unterstrich bleibt so lang wie sein Wort. Rutscht der dritte Teil
   auf Seite 2, ist der Kringel dort und nicht mehr auf Seite 1.
3. **A−** zurück auf den Anfang: Beide stehen wieder genau dort, wo sie gemalt wurden.
4. **A+**, dann **Anmerken** und einen neuen Strich irgendwo. Danach Lied schließen und neu öffnen: Alle drei Striche
   stehen da, wo sie zu sehen waren, jeder genau einmal (kein Doppel an der alten Stelle).
5. Gleich nach einem **A+** **Rückgängig** antippen: Es ist ausgegraut (der Verlauf gehört zum alten Satz).
6. **Papierkorb** auf der Seite, auf die ein Kringel gewandert ist: Er ist weg und kommt auch nach dem Neuöffnen nicht von
   seiner alten Seite zurück.
7. Spalten **1 ↔ 2** und (falls das Lied einen eigenen Ablauf hat) **Ablauf › Wie gesungen / Wie im Text**: Die Striche
   folgen. Kommt ein Chorus in der neuen Darstellung nur einmal vor, bleibt ein Strich am zweiten Chorus an seiner alten
   Stelle stehen – er wird nicht auf den ersten geschoben. Bekannt: Malt man danach auf dieser Seite, gehört er zum
   neuen Satz und findet nicht mehr zu seinem Chorus zurück.
8. Am zweiten Gerät (Abgleich): dieselben Striche an denselben Stellen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/utils/stricheImSatz.ts`, `client/src/hooks/useStricheImSatz.ts`, `client/src/hooks/usePageCanvases.ts`, `client/src/hooks/usePageDraw.ts`, `client/src/components/PageDeck.tsx`, `client/src/services/annotations.ts`, `ui/lied/strichUmzug.ts`, `ui/lied/strichGruppen.ts`, `ui/lied/strichLage.ts`, `ui/lied/chordPdf.ts`
- **Automatisiert:** weitgehend – `ui/lied/strichUmzug.test.ts` (welche Seite was bekommt, Altbestand, Seiten außerhalb
  des Satzes), `ui/lied/strichGruppen.test.ts` (an Zeile und Wort, Schriftmaßstab, Umbruch-Zeile), `annotations.strichUmzug.test.ts` (Umzug beim
  ersten Schreiben, nur einmal, Papierkorb, Zurückrollen bei vollem Speicher), `usePageDraw.strichLage.test.tsx`
  (Verlauf nach Satzwechsel), `e2e/chart-striche-am-teil.spec.ts` (A+ → Strich wandert, Anzeigen schreibt nichts,
  nächster Strich zieht um). Von Hand bleiben echte Finger/Stift, Seitenwechsel eines Teils, Spalten, Ablauf, zweites
  Gerät.
- **Historie:** OSN N7b (23.12.2026); erste Fassung (anteilig im Teil) rutschte im iPad-Test waagerecht und bei Umbrüchen
  weg – seitdem an Zeile und Wort (`zeilenZiel`, Alwin 23.12.2026)

</details>

### TF-CHART-32 · Striche bleiben an ihrem Teil (Scrollen / Rolle)

**Das brauchst du:** Ein iPad mit der Test-Instanz, ein Lied zum Wegwerfen mit mindestens drei Teilen.
**Einstellungen › Blättern und Tippen › Liedansicht › Scrollen.**

**Das muss passieren:** Wie TF-CHART-31, nur auf der Rolle: Striche bleiben an Zeile und Wort und wachsen mit der Schrift
– beim Ansehen und beim Malen. Was auf der Rolle gemalt wird, steht danach beim Blättern an derselben Stelle.

1. Lied öffnen, **Anmerken**: einen Kringel um einen Akkord im dritten Teil, einen Unterstrich unter ein Wort im ersten
   Teil. **Anmerken beenden.**
2. **Aussehen › A+** zwei- bis dreimal: Beide stehen weiter bei ihrem Akkord bzw. Wort und sind mit der Schrift
   gewachsen. Kein kurzes Aufblitzen an der alten Stelle.
3. **Anmerken** (der Stift kommt erst, wenn die Striche umgerechnet sind): Kringel und Unterstrich stehen auch jetzt an
   ihrer Stelle. Einen neuen Strich dazu, **Anmerken beenden**: Alle drei stehen da, jeder genau einmal.
4. **Lasso** um den Kringel, etwas verschieben und – während die Auswahl noch schwebt – **Anmerken beenden**: Er
   bleibt, wo abgelegt, und springt auch nicht kurz an die alte Stelle zurück. Dasselbe mit einem frischen Strich, der
   gleich danach beendet wird.
5. **Einstellungen › Blättern und Tippen › Liedansicht › Blättern**, dasselbe Lied: Alle drei Striche stehen bei ihrem Akkord bzw. Wort.
6. Zurück auf **Scrollen**, **A−** auf den Anfang: Die ersten beiden stehen wieder dort, wo sie gemalt wurden.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/components/ScrollDeck.tsx`, `client/src/components/RollenMalen.tsx`, `client/src/utils/rolleSpeichern.ts`, `client/src/hooks/useStricheImSatz.ts`
- **Automatisiert:** teilweise – `e2e/chart-striche-am-teil.spec.ts` (Rolle: A+ → der nächste Strich zieht die A4-Seite
  um, der erste steht genau einmal tiefer, rechts und gewachsen). Die Anzeige ohne Stift, das Lasso, der Wechsel zum
  Blättern und echte Finger bleiben von Hand.
- **Historie:** OSN N7c (23.12.2026); Rücksprung beim Beenden behoben (Alwin, iPad, 23.12.2026 – die Mal-Ebene steht,
  bis gespeichert und neu gezeichnet ist; e2e `chart-lasso` „gleich beendet“, `chart-scrollen` „Anmerken beenden“)

</details>

### TF-CHART-33 · Klick-Fenster: Einzählen, Signale, Takt & Klang

**Das brauchst du:** iPad und Handy mit Ton, ein Lied im **4/4** und eins im **6/8**, je mit Tempo.

**Das muss passieren:** Ein schmales Fenster, ein Startknopf. Nach „Stille“ hört wirklich alles auf.

1. **Tempo** antippen: Zeiger auf dem Knopf, am iPad schmal, am Handy volle Breite. Quer und hochkant drehen: Alles
   ist erreichbar, auch mit offener Tastatur.
2. Vorgabe: **1 Takt, dann Stille**, Signal **Puls** und **Zahl**. **Einzählen** → das Fenster schließt, die große
   **Zahl** zählt über dem Blatt 1–4, dann ist alles aus, auch der Punkt.
3. **Einzählen ›**: **2 Takte** und **Takt läuft weiter** → der Knopf heißt **Einzählen & los**; nach dem Einzählen
   läuft der Takt ohne Lücke weiter. **Aus** → der Knopf heißt **Los**, „Nach dem Einzählen“ ist gesperrt.
4. **Signal:** Jedes einzeln und gemischt: **Ton** hört man, **Puls** ist der Punkt am Knopf, **Rand** der Rahmen
   ums Blatt, **Zahl** die große Zahl. Das letzte lässt sich nicht ausschalten.
5. Im laufenden Takt **Ton** aus- und wieder einschalten: sofort stumm bzw. zu hören, der Takt springt nicht.
6. Im laufenden Takt am **Drehrad** ziehen: Er rattert nicht und übernimmt das Tempo, sobald das Rad ruht.
7. **Takt & Klang ›**: **Betonung** antippen (betont → normal → stumm), **Unterteilung**, **Lautstärke** – man hört
   es sofort, ohne Neustart. Beim Einzählen sind immer alle Schläge zu hören. Im **6/8** sind Triolen gesperrt.
8. **Nur für dieses Lied** an, etwas ändern, zum nächsten Lied: Dort gilt es nicht. Wieder aus: Es gilt, was für alle
   gilt.
9. Liederheft schließen und neu öffnen: Alles ist gemerkt. Betonung, Schläge und Unterteilung kommen auch aufs
   zweite Gerät, der Rest gehört zu diesem Gerät.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Warum:** Ton und Timing hört nur ein Mensch
- **Betrifft:** `client/src/components/TempoMenu.tsx`, `client/src/components/KlickAnzeigen.tsx`, `ui/bedienung/Drehrad.tsx`, `ui/bedienung/SchlagPunkte.tsx`, `client/src/hooks/useMetronome.ts`, `client/src/hooks/useTempoSteuerung.ts`, `client/src/utils/klickLauf.ts`, `client/src/utils/klickTon.ts`, `client/src/utils/devicePrefs.ts`
- **Automatisiert:** weitgehend – `klickLauf.test.ts`, `useMetronome.test.ts`, `useTempoSteuerung.test.ts`,
  `TempoMenu.test.tsx`, `e2e/chart-tempo.spec.ts`. Von Hand bleiben Klang, Drehgefühl und die Tastatur auf dem Gerät.
- **Historie:** K1–K4 (23./24.12.2026), schlankes Fenster nach Entwurf 4 (24.12.2026)

</details>

### TF-CHART-34 · Beim Weiterblättern zählt das nächste Lied ein

**Das brauchst du:** iPad mit Kopfhörer, wenn möglich mit Fußpedal, und einen Ablauf mit mindestens drei Liedern in
verschiedenen Tempi.

**Das muss passieren:** Beim Vorwärtsgehen zählt das neue Lied kurz darauf in **seinem** Tempo ein – zu sehen und zu
hören. Sonst startet nichts von selbst.

1. **Tempo** → Signal **Ton** dazu, **Beim Weiterblättern starten** an. Fenster schließen, das Liederheft neu öffnen:
   Es läuft nichts.
2. **Vorwärts** zum nächsten Lied: mit **Wischen**, mit **Weiter ›**, mit einem Tipp in die Lied-Leiste und mit dem
   **Fußpedal** (auch als allererste Bedienung nach dem Öffnen). Jedes Mal zählt das neue Lied ein, dann Stille.
   **Kommt der Ton jedes Mal?**
3. Dasselbe mit Liedansicht **Scrollen**, mit Finger und Pedal.
4. **Zurück** blättern, innerhalb eines langen Lieds blättern, das iPad drehen: Es startet nichts.
5. Schnell über mehrere Lieder blättern: Nur das letzte zählt ein.
6. Im **Anmerken** weiterblättern: Es startet nichts.
7. Bei einem Lied **Nur für dieses Lied** an und den Schalter aus: Dieses Lied bleibt still, die anderen nicht.
8. Schalter für alle aus, **Takt läuft weiter**, starten und blättern: Der Takt geht im Tempo des neuen Lieds weiter,
   ohne neues Einzählen. Blätterst du noch **während** des Einzählens, ist danach Stille.

9. **iPad quer** mit zwei Seiten bis zum Ende blättern: Rechts steht das letzte Lied, gewählt ist noch das linke, es
   startet nichts. Noch einmal **Weiter** (Knopf, Wisch, Pedal): Das Blatt bleibt stehen, das rechte Lied ist gewählt und
   zählt ein. Ein weiteres Weiter tut nichts.

**Bekannt:** Mit **Live** an geht „Weiter“ am Ende wie bei TF-CHART-35. Beim **Scrollen** gilt das Lied in der Bildmitte: Es zählt ein, sobald es dort ist – oben kann dann noch das Ende des
vorigen stehen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Warum:** iOS lässt Ton nur nach einer Berührung zu – ob er nach Pedal und Wischen kommt, zeigt nur das Gerät
- **Betrifft:** `client/src/hooks/useTempoSteuerung.ts`, `client/src/hooks/useChartNavigation.ts`, `client/src/components/ScrollDeck.tsx`, `client/src/components/PageDeck.tsx`, `client/src/utils/klickLauf.ts`, `client/src/utils/klickTon.ts`
- **Automatisiert:** weitgehend – `klickLauf.test.ts` (`nachLiedwechsel`), `useTempoSteuerung.test.ts`,
  `useChartNavigation.test.ts` (`zug`, letztes Lied im Querformat), `ScrollDeck.test.tsx`, `e2e/chart-tempo.spec.ts`. Von Hand bleibt der Ton.
- **Historie:** 24.12.2026 (Entwurf 4)

</details>

### TF-CHART-35 · Live mitschalten: Beim Weiterblättern geht die Live-Ansicht mit

**Das brauchst du:** zwei Geräte und einen Termin von **heute** in der **Test-Instanz**, mit mindestens drei Liedern, einem
Gebet dazwischen und einem Punkt nach dem letzten Lied. Du bist dort in einem Dienst mit „Live-Agenda steuern“ eingeteilt.
Auf dem zweiten Gerät steht die Live-Ansicht im Dienstplaner offen.

**Das muss passieren:** Ist „Live“ am Blatt an, schaltet Weiterblättern vom laufenden Lied die Live-Ansicht genau **einen**
Punkt weiter – mit Verlauf, wie bei einem Klick dort. Ist „Live“ aus, schaltet nichts.

1. Schalter **Einstellungen › Im Gottesdienst › Live mitschalten** aus: Am Blatt gibt es keinen Knopf „Live“.
2. Schalter an, Blatt öffnen: Der Knopf **Live** ist da und aus. Weiterblättern ändert auf dem zweiten Gerät nichts.
3. **Live** antippen: Eine kurze Erklärung erscheint, der Knopf bekommt den roten Punkt. Oben steht „Live ist noch nicht
   gestartet“ → **Starten**: Die Live-Ansicht läuft auf dem ersten Punkt.
4. Weiter bis ins erste Lied, dann weiterblättern: Kommt ein Gebet, steht oben **„Jetzt: Gebet“**. **Lied beginnt** schaltet
   auf das Lied.
5. **Rückgängig** in der Meldung unten antippen: Beides geht zurück. Dasselbe, wenn du innerhalb von 8 Sekunden
   zurückblätterst. Später zurückgeblättert bewegt sich nur das Blatt, oben steht „Du schaust nur“.
6. **iPad quer:** Am letzten Paar bleibt das Blatt stehen, die Markierung springt nach rechts, danach kommt der letzte Punkt.
   Läuft dort gerade Gebet oder Predigt, wählt **Weiter** nur das rechte Lied und schaltet nichts.
7. **iPad:** Menü **Ablauf** → Tipp auf ein Lied öffnet nur das Blatt, **Live hierher** schaltet.
8. **Handy:** Unten den Ablauf durchwischen: Es schaltet nichts und dreht von selbst zurück. Ein Tipp auf „Gebet“ schaltet.
9. Mit dem **Fußpedal** weiterblättern, auch gleich nachdem du „Lied beginnt“ angetippt hast.
10. Auf dem **zweiten Gerät** weiterschalten: Dein Blatt bleibt stehen, das Band sagt, was läuft.
11. Liedansicht **Scrollen**: Pedal und Finger scrollen nur. Der rote Knopf **Live weiter: …** schaltet.
12. **WLAN aus**, weiterblättern: Das Blatt geht weiter, eine Meldung mit **Nochmal** erscheint. Von selbst wird nichts
    nachgeschaltet. Blätterst du weiter, verschwindet die Meldung. Hängt das WLAN nur (verbunden, aber ohne Internet), kommt
    die Meldung nach 20 Sekunden; WLAN wieder da: Der rote Punkt kommt zurück, ohne aus- und einzuschalten.
13. **Anmerken** an und weiterblättern: Es schaltet nichts.
14. Als jemand **ohne** Dienst mit „Live-Agenda steuern“: kein Knopf „Live“.
15. Einen Schritt weiterblättern (Live geht mit), innerhalb von 8 Sekunden die Schrift ändern (**A+**), dann
    zurückblättern: Blatt und Live-Ansicht gehen beide zum vorigen Lied.
16. Mit langsamem Netz **Live** antippen und sofort die Schrift ändern: Sobald der Stand da ist, springt das Blatt trotzdem
    zum laufenden Lied.
17. Auf dem zweiten Gerät im Ablauf vor dem laufenden Lied ein Lied einfügen und am Blatt neu laden: Schon während die
    Seiten neu entstehen, öffnet ein Tipp im Menü **Ablauf** das richtige Lied, und **Live hierher** trifft das gezeigte.
18. **iPad:** Weiterblättern (Live geht mit), innerhalb von 8 Sekunden drehen und zurückblättern: Live geht mit zurück. In
    beide Richtungen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Warum:** Zwei Geräte, echtes ChurchTools und das Fußpedal gibt es im Test nur nachgebaut
- **Betrifft:** `client/src/hooks/useLiveBlatt.ts`, `client/src/utils/liveBlatt.ts`, `client/src/utils/liveSteuerung.ts`, `client/src/components/LiveTeile.tsx`, `ui/bedienung/TextRad.tsx`, `client/src/services/liveMitschalten.ts`, `shared/live/mitschalten.ts`, `shared/live/blaettern.ts`, `client/src/utils/seiteNachUmbau.ts`, `client/src/hooks/useHeftSeiten.ts`, `client/src/utils/heft.ts`
- **Automatisiert:** weitgehend – `liveBlatt.test.ts`, `liveSteuerung.test.ts`, `useLiveBlatt.test.tsx` (ganzer Ablauf = dieselben
  Wechsel wie mit Klicks), `liveMitschalten.test.ts`, `liveMitschalten.server.test.ts` (Zeitgrenzen), `useHeftSeiten.test.ts` (geänderter Ablauf),
  `TextRad.test.tsx`, `e2e/chart-live.spec.ts`. Von Hand bleiben echtes
  ChurchTools, das Pedal und die Bedienung am Gerät.
- **Historie:** LK1/LK2 (26.12.2026)

</details>

### TF-CHART-36 · Ablauf im Liedblatt (ohne Live)

**Das brauchst du:** einen Termin mit Ablauf, mindestens drei Liedern und einem Punkt ohne Lied (z. B. Gebet). Handy und iPad.

**Das muss passieren:** Der Ablauf steht am Liedblatt, ein Tipp auf ein Lied öffnet es, sonst ändert sich nichts – es wird
nichts live geschaltet.

1. Schalter **Einstellungen › Im Gottesdienst › Ablauf im Liedblatt** aus: Das Blatt sieht aus wie immer.
2. Schalter an, **Handy**: Unten steht der Ablauf statt „Nächstes: …“. Durchwischen ändert nichts und dreht von selbst
   zurück. Tipp auf ein Lied: Sein Blatt erscheint. Tipp auf „Gebet“: nichts.
3. **iPad und Rechner:** Oben steht „←“ und **Ablauf**. **Ablauf** öffnet die Liste von links, mit Tonart und Tempo bei den
   Liedern. Tipp auf ein Lied öffnet es, „←“ führt zurück zum Ablauf. Unten steht weiter „Nächstes Lied: …“.
4. Steht dasselbe Lied **zweimal** im Ablauf: Der Tipp auf das zweite führt zum zweiten.
5. **iPad quer:** Tipp auf das Lied rechts wählt es nur aus, das Blatt bleibt stehen.
6. **Scrollen:** Menü und Fußleiste gehen genauso, das Blatt scrollt zum Lied.
7. Ein Lied aus der **Liederliste** öffnen: kein Ablauf.
8. Zusätzlich „Live mitschalten“ an und **Live** am Blatt an: alles wie in TF-CHART-35. Live wieder aus: Der einfache Ablauf
   steht wieder da, ohne roten Punkt, „läuft“ und „Live hierher“.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Warum:** Wischen und Größen zeigt erst das Gerät
- **Betrifft:** `client/src/pages/ChordChart.tsx`, `client/src/components/AblaufMenue.tsx`, `client/src/utils/blattAblauf.ts`, `client/src/utils/liveBlatt.ts`, `ui/bedienung/TextRad.tsx`
- **Automatisiert:** weitgehend – `blattAblauf.test.ts`, `e2e/chart-ablauf.spec.ts` (auch: keine Live-Anfrage)
- **Historie:** 27.12.2026

</details>

### TF-CHART-37 · Lied-Menü bleibt nach einer Umstellung offen

**Das brauchst du:** Ein iPad und ein iPhone, einen Gottesdienst mit einem langen Lied (zwei Seiten, mit „Nur Text“ nur
eine), direkt danach ein weiteres Lied. Ein Lied mit eigenem Ablauf, mit zwei Arrangements, einer eigenen Version und
einem PDF.

**Das muss passieren:** Wer im Lied-Menü etwas umstellt, bleibt im Menü und sieht dort sofort den neuen Stand. Von selbst
schließt es nur, wenn etwas anderes aufgeht oder ein Kürzel zum Teil springt.

1. **Anzeige:** „Nur Text“, dann „Akkorde & Text“ und das PDF antippen → das Menü bleibt jedes Mal offen, der gewählte
   Knopf wechselt, dahinter ändert sich das Blatt.
2. **Mehr › Auf meinem Blatt:** alle drei Stufen und „Vorgabe“ antippen → der Haken wandert, die Seite bleibt.
3. **Arrangement**-Kachel: anderes Arrangement antippen → Haken sofort dort, auch wenn „Arrangement wird geladen“ noch
   läuft. Dann eine Version antippen → Haken wandert. **‹** → die Kachel nennt beides.
4. **Zweite Seite (Blättern):** Beim langen Lied auf die zweite Seite blättern, Menü öffnen, „Nur Text“ → das Menü gehört
   weiter zum selben Lied, nicht zum nächsten.
   4a. Ebenso mit einem **mehrseitigen PDF**: letzte PDF-Seite, Menü, „Akkorde & Text“ → weiter dasselbe Lied.
5. **Scrollen:** Beim langen Lied bis kurz vor sein Ende scrollen, Menü öffnen, „Nur Text“, **X**, ein wenig scrollen →
   gewählt ist weiter dasselbe Lied.
6. **Tonart**, **Kapo**, **Als PDF teilen**, **Bearbeiten ›** → Einträge, „Neue Version…“, „⋯“ › Umbenennen, „Anmerkungen
   übernehmen“, „Ablauf ändern …“ → das Menü ist weg, nur das Neue ist offen.
7. **X**, Tipp daneben und Escape (Tastatur) schließen wie bisher.
8. **Aussehen:** Beim langen Lied auf der letzten Seite (Blättern) **A−** antippen, bis eine Seite wegfällt → weiter
   dasselbe Lied, der nächste Tipp stellt noch dieses um. Ebenso **A+** zurück, „2 Spalten“ und im Querformat mit dem
   Lied in der rechten Hälfte. Beim Scrollen dasselbe.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/components/SongMenu.tsx`, `client/src/components/ScrollDeck.tsx`, `client/src/hooks/useChartNavigation.ts`, `client/src/pages/ChordChart.tsx`
- **Automatisiert:** weitgehend – `SongMenu.test.tsx` (bleibt offen, neuer Stand, erst schließen dann öffnen),
  `useChartNavigation.test.ts` (selbes Lied nach jedem Neuaufbau), `ScrollDeck.test.tsx` (kürzer gewordenes Lied bleibt in
  der Mitte), `e2e/chart-arrangement-wechsel.spec.ts`. Von Hand bleiben das iPad und das echte zweite Arrangement
- **Historie:** 28.12.2026 (Muster Pages/Keynote) – das Menü war nach jeder Auswahl weg

</details>

### TF-CHART-38 · Anhören: Links zu den Aufnahmen

**Das brauchst du:** ein Lied, an dessen Arrangement in ChurchTools Links stehen (z. B. Spotify, YouTube und eine andere Seite), und
eins ohne Links. iPad und Handy.

**Das muss passieren:** Der Knopf steht nur bei dem Lied mit Links. Ein Tipp auf eine Zeile öffnet die Aufnahme außerhalb der App.

1. Lied mit Links öffnen → in der Leiste steht **Anhören** (Kopfhörer). Zum Lied ohne Links blättern → der Knopf ist weg.
2. **Anhören** antippen → ein Fenster hängt unter dem Knopf und nennt je Aufnahme den Namen und wo sie sich öffnet. Am Handy
   quer und hochkant ist alles zu lesen.
3. Eine Zeile antippen → die Aufnahme öffnet in einem neuen Tab bzw. in der App des Anbieters. Zurück in der Musik-App steht
   das Liedblatt noch da.
4. Tipp daneben und Escape (Tastatur) schließen das Fenster.
5. Dasselbe in der Erweiterung (ChurchTools im Browser und in der ChurchTools-App).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/AnhoerenFenster.tsx`, `client/src/utils/anhoeren.ts`, `client/src/components/BlattKopf.tsx`, `client/src/utils/werkzeuge.ts`, `shared/ct/arrangementLinks.ts`
- **Automatisiert:** weitgehend – `anhoeren.test.ts`, `AnhoerenFenster.test.tsx`, `BlattKopf.test.tsx`, `arrangementLinks.test.ts`.
  Von Hand bleiben ein echter Link aus ChurchTools und das Öffnen in der App des Anbieters.
- **Historie:** 30.12.2026 (Entwurf „Audio je Lied“, Stufe a)

</details>

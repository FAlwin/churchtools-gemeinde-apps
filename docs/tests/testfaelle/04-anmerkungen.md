# Notizen auf dem Liedblatt

Hier geht es um Stift, Finger und Handballen. Nichts davon lässt sich vom Rechner aus prüfen – bitte
wirklich am iPad mit dem Stift durchgehen.

Der Anmerkungsmodus wird immer gleich eingeschaltet: **Lied öffnen → oben rechts auf den Stift.** Am
iPad (hochkant wie quer) steht er einzeln oben; im schmalen Fenster und am iPhone steckt er hinter dem
runden **Werkzeuge**-Knopf (drei Regler) → „Anmerken". Dann erscheint die Werkzeugleiste am rechten
Rand, und der Knopf wird zum **blauen Haken** bzw. der Stift blau – damit verlässt man den Modus wieder
(seit 02.10.2026, einzeln im Hochformat seit 05.10.2026).

### TF-ANNO-01 · Malen mit Stift, Marker und Radierer

**Das muss passieren:** Der Strich folgt dem Stift ohne Verzögerung und ohne Lücken. Der Marker ist
durchscheinend, der Liedtext bleibt darunter lesbar. Der Radierer entfernt nur Gemaltes.

1. Lied öffnen, oben rechts **Werkzeuge → Anmerken**.
2. In der Leiste rechts das **Stift-Symbol** wählen und eine Linie über die Seite ziehen.
3. Das **Marker-Symbol** wählen und eine Textzeile markieren.
4. Das **Radierer-Symbol** wählen und die Hälfte der Linie wegwischen.
5. Auf den **farbigen Kreis** oben in der Leiste tippen, eine andere Farbe wählen, erneut malen.
6. Auf das schon gewählte Stift-Symbol **noch einmal** tippen und die Strichstärke ändern, dann
   noch einmal malen.

<details><summary>Technisches</summary>

- **Priorität:** kritisch
- **Betrifft:** `client/src/hooks/usePointerStrokes.ts`, `client/src/hooks/usePageDraw.ts`, `client/src/components/PageDeck.tsx`, `client/src/components/DrawToolbar.tsx`
- **Automatisiert:** nein – Zeichnen auf echter Zeichenfläche
- **Historie:** –

</details>

### TF-ANNO-02 · Der Handballen malt nicht mit

**Das brauchst du:** iPad mit Apple Pencil.

**Das muss passieren:** Nur der Stift malt. Der Handballen hinterlässt **nichts** und blättert auch
nicht weiter.

1. Lied öffnen, Anmerkungsmodus einschalten, Stift-Werkzeug wählen.
2. Die Hand ganz normal auf dem Bildschirm ablegen, wie beim Schreiben auf Papier.
3. Mit dem Apple Pencil ein paar Wörter schreiben.
4. Die Hand kurz anheben und wieder ablegen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/hooks/usePointerStrokes.ts`
- **Automatisiert:** nein – braucht eine echte Hand
- **Historie:** –

</details>

### TF-ANNO-03 · Zweiter Finger bricht den Strich ab und zoomt

**Das muss passieren:** Der begonnene Strich **verschwindet ganz** – es darf kein Reststrich stehen
bleiben. Stattdessen wird die Seite größer. Der Anmerkungsmodus bleibt eingeschaltet.

1. Anmerkungsmodus einschalten, Stift-Werkzeug wählen.
2. Mit **einem Finger** anfangen, eine Linie zu ziehen – und den Finger **auf dem Bildschirm
   lassen**.
3. Einen **zweiten Finger** aufsetzen und beide auseinanderziehen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/hooks/usePointerStrokes.ts`, `client/src/hooks/useZoomOrchestration.ts`
- **Automatisiert:** nein
- **Historie:** –

</details>

### TF-ANNO-04 · Text schreiben – die Tastatur verdeckt nichts

**Das brauchst du:** iPhone oder iPad.

**Das muss passieren:** Der blinkende Cursor steht **genau da, wo du getippt hast**. Die Tastatur
geht **sofort** auf, nicht erst beim zweiten Tipp. Die Schreibstelle bleibt über der Tastatur
sichtbar. Nach Schritt 5 steht der Text fest an seiner Stelle.

1. Anmerkungsmodus einschalten.
2. In der Leiste rechts auf das **T** tippen.
3. **Weit unten** auf eine freie Stelle der Seite tippen.
4. „Einsatz Bass" eintippen.
5. Neben den Text tippen, um ihn zu übernehmen.
6. **Am PC mit der Maus** (Chrome) dasselbe einmal beim **Blättern** und einmal im **Scroll-Modus** (Einstellungen ›
   Liedansicht: Scrollen): Ein Klick mit dem **T** öffnet das Feld mit Cursor, der getippte Text bleibt stehen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/components/PageTextLayer.tsx`, `client/src/hooks/useKeyboardInsets.ts`, `client/src/components/PageDeck.tsx`, `client/src/hooks/useTextEingabe.ts`
- **Automatisiert:** teilweise – `client/src/components/PageTextLayer.test.tsx`, `client/src/hooks/useTextEingabe.test.tsx` (Maus unterdrückt das folgende `mousedown`)
- **Historie:** #207; 21.12.2026 – am PC im Scroll-Modus verschwand das Textfeld sofort wieder (Schritt 6)

</details>

### TF-ANNO-05 · Text verschieben, vergrößern, formatieren

**Das brauchst du:** Einen Text auf der Seite (siehe TF-ANNO-04).

**Das muss passieren:** Das Format bleibt so, wie du es eingestellt hast – auch nach dem Warten und
nach dem Neuladen. Schritt 6 ist Absicht: Normaler Text wurde früher nach ein paar Sekunden von
selbst fett.

1. Anmerkungsmodus einschalten, **T** wählen.
2. Den vorhandenen Text antippen – ein gestrichelter Rahmen erscheint.
3. Den Text an eine andere Stelle ziehen.
4. Am **blauen Punkt** unten rechts ziehen, bis der Text größer ist.
5. In der Leiste nacheinander **B** (fett), **I** (kursiv) und **U** (unterstrichen) antippen und wieder aus.
6. Eine Minute nichts tun und dann hinschauen.
7. Die App schließen und neu öffnen, dasselbe Lied aufrufen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/PageTextLayer.tsx`, `client/src/components/PageDrawToolbar.tsx`, `client/src/utils/textObjStyle.ts`, `client/src/hooks/usePageDraw.ts`
- **Automatisiert:** teilweise – `client/src/utils/textObjStyle.test.ts`, `client/src/components/PageTextLayer.test.tsx`
- **Historie:** #115

</details>

### TF-ANNO-06 · Rahmen und offene Eingabe bleiben nicht hängen

**Das muss passieren:** Nach Schritt 3 ist der gestrichelte Rahmen **sofort** weg – nicht erst, wenn
du weiterblätterst. Nach Schritt 6 ist die Eingabe zu und du kannst normal malen.

1. Anmerkungsmodus einschalten, **T** wählen.
2. Einen vorhandenen Text antippen (Rahmen erscheint).
3. Oben rechts auf den **blauen Haken** tippen, um den Anmerkungsmodus zu verlassen. Hinschauen.
4. Anmerkungsmodus wieder einschalten, **T** wählen.
5. Auf eine freie Stelle tippen und etwas eintippen – **nicht** bestätigen.
6. In der Leiste auf das **Stift-Symbol** wechseln.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/PageDeck.tsx`, `client/src/components/PageDrawToolbar.tsx`, `client/src/hooks/usePageDraw.ts`
- **Automatisiert:** teilweise – `client/src/components/PageTextLayer.test.tsx`
- **Historie:** #114, #39

</details>

### TF-ANNO-07 · Im Querformat ist nur eine Seite beschreibbar

**Das brauchst du:** iPad im Querformat, sodass zwei Seiten nebeneinander stehen.

**Das muss passieren:** Auf der grauen Seite entsteht **kein** Strich. Der Tipp in Schritt 4 macht
sie aktiv, **ohne** dabei einen Punkt zu hinterlassen – danach ist die andere Seite grau.

1. Ein mehrseitiges Lied im Querformat öffnen.
2. Anmerkungsmodus einschalten. Eine der beiden Seiten ist jetzt leicht grau.
3. Auf der **grauen** Seite versuchen zu malen.
4. Einmal auf die graue Seite tippen.
5. Jetzt dort malen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/hooks/usePointerStrokes.ts`, `client/src/components/PageTextLayer.tsx`, `client/src/components/PageDeck.tsx`
- **Automatisiert:** teilweise – `client/src/components/PageTextLayer.test.tsx`
- **Historie:** #53

</details>

### TF-ANNO-08 · Rückgängig, Wiederherstellen, Alles löschen

**Das muss passieren:** Rückgängig nimmt Striche **und** Texte in umgekehrter Reihenfolge zurück.
„Alles löschen" leert nur die Seite, auf der du gerade bist – die anderen bleiben unberührt.

1. Anmerkungsmodus einschalten.
2. Drei Striche malen und einen Text setzen.
3. Viermal auf den **Pfeil nach links** (Rückgängig) tippen.
4. Zweimal auf den **Pfeil nach rechts** (Wiederherstellen) tippen.
5. Auf das **Mülleimer-Symbol** tippen und bestätigen.
6. Eine Seite weiterblättern und dort nachsehen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/hooks/usePageDraw.ts`, `client/src/components/PageDrawToolbar.tsx`
- **Automatisiert:** teilweise – `client/src/hooks/usePageDraw.test.tsx` (nur Texte)
- **Historie:** –

</details>

### TF-ANNO-09 · Notizen sind nach dem Neustart und auf dem zweiten Gerät da

**Das brauchst du:** Zwei Geräte, beide mit demselben Konto angemeldet.

**Das muss passieren:** Alles ist nach dem Neustart wieder da. Auf Gerät B steht es an **derselben
Stelle** in **derselben Größe**.

1. Auf **Gerät A** ein Lied öffnen, malen und einen Text setzen.
2. Die App auf Gerät A ganz schließen (aus dem App-Umschalter wischen).
3. App neu öffnen, dasselbe Lied aufrufen.
4. Auf **Gerät B** die App neu laden und dasselbe Lied öffnen.

<details><summary>Technisches</summary>

- **Priorität:** kritisch
- **Betrifft:** `client/src/services/annotations.ts`, `client/src/services/schreibSchlange.ts`, `client/src/hooks/usePageDraw.ts`, `server/src/services/annotations.ts`, `server/src/controllers/annotationsController.ts`
- **Automatisiert:** teilweise – `client/src/services/annotations.sync.test.ts`, `server/src/services/annotations.test.ts`
- **Historie:** #124

</details>

### TF-ANNO-10 · Die Werkzeugleiste bleibt am Gerät

**Das brauchst du:** Zwei Geräte am selben Konto.

**Das muss passieren:** Auf Gerät A sind Position und Zustand nach dem Neustart erhalten. Auf Gerät B
ist die Leiste **unverändert** – das ist Absicht: Wo die Leiste sitzt, hängt am Gerät und nicht am
Konto.

1. Auf **Gerät A** den Anmerkungsmodus einschalten.
2. Die Leiste am **Griff ganz oben** anfassen und nach unten ziehen.
3. Auf den **Pfeil unten** an der Leiste tippen, um sie einzuklappen.
4. App schließen und neu öffnen, Anmerkungsmodus wieder einschalten.
5. Auf **Gerät B** dasselbe Lied öffnen und den Anmerkungsmodus einschalten.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/DrawToolbar.tsx`, `client/src/utils/devicePrefs.ts`
- **Automatisiert:** nein – Ziehen
- **Historie:** –

</details>

### TF-ANNO-11 · Ein Netzaussetzer beim Zeichnen kostet keine Anmerkung

**Das brauchst du:** Ein Gerät, an dem du das WLAN kurz aus- und wieder einschalten kannst.

**Das muss passieren:** Der Strich **bleibt** – auch nachdem die App im Hintergrund weiter mit dem
Server abgeglichen hat. Bis Version 2.15.0 verschwand er in dieser Situation sichtbar wieder: Der
Upload scheiterte, wurde nicht wiederholt, und der nächste Abgleich holte den älteren Stand vom
Server zurück.

1. Ein Lied öffnen und den **Anmerkungsmodus** einschalten.
2. **WLAN und Mobilfunk ausschalten.**
3. Einen deutlich sichtbaren Strich über die Seite ziehen.
4. Ein paar Sekunden warten, dann **WLAN wieder einschalten**.
5. **Eine Minute warten**, ohne etwas zu tun (in dieser Zeit gleicht die App ab).
6. Die Seite ansehen – der Strich muss noch da sein.
7. Zur Gegenprobe: App schließen, neu öffnen, dasselbe Lied aufrufen. Der Strich ist da.
8. **Der härtere Fall (#256):** Nochmal WLAN aus, einen zweiten Strich ziehen, und die App **sofort
   vollständig schließen** (aus dem App-Umschalter wischen) – noch ohne Netz. Dann WLAN einschalten,
   App öffnen, Lied aufrufen und eine Minute warten. Auch dieser Strich muss bleiben; er wird beim
   Öffnen nachträglich hochgeladen.

**Wenn dein Konto voll ist:** Dann erscheint jetzt ein Hinweis unten am Bildschirm („Speicher-
Obergrenze erreicht"). Vorher verschwand die Anmerkung in diesem Fall stillschweigend. Lokal auf dem
Gerät bleibt sie erhalten.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/services/annotations.ts`, `client/src/services/schreibSchlange.ts`, `client/src/services/reachability.ts`, `client/src/App.tsx`
- **Automatisiert:** teilweise – `client/src/services/annotations.flush.test.ts` (Zurücklegen, Wiederholung, Pull-Schutz, 413/401); von Hand bleibt die echte Netztrennung am Gerät
- **Historie:** #245

</details>

### TF-ANNO-12 · App und Erweiterung zeigen dieselben Anmerkungen

**Das brauchst du:** Ein Konto, das die Musik App mit eigenem Server (Staging oder Prod) UND die
ChurchTools-Erweiterung benutzen kann. ⚠️ Staging hängt bei der ECG am echten ChurchTools – was du dort
zeichnest, liegt in deinen echten Personen-Dateien.

**Das muss passieren:** Was du in der einen Form zeichnest, siehst du in der anderen.

1. In der Server-App ein Lied öffnen, eine Seite anmerken (Strich und eine Textnotiz).
2. Eine Minute warten (Abgleich), dann in ChurchTools die Erweiterung öffnen und dasselbe Lied mit
   derselben Version aufrufen: Strich und Text sind da.
3. In der Erweiterung auf einer anderen Seite etwas zeichnen.
4. Zurück in der Server-App das Lied neu öffnen: auch das ist da.
5. In ChurchTools unter **Personen → du selbst → Anhänge** liegen die Bilder `musikapp_….png` und eine
   `musikapp_daten.json`.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/ct/personenAblage.ts`, `server/src/services/ctPersonenAblage.ts`, `server/src/services/kontoAblage.ts`, `client/src/services/personenAblage.ts`
- **Automatisiert:** teilweise – `e2e/auth-flow.spec.ts` (Anmerkung geht über den Server in die Personen-Dateien des Stubs), `server/src/services/ablageUmzug.test.ts`; von Hand bleibt das echte ChurchTools mit beiden Formen
- **Historie:** Ablage in ChurchTools, 09.10.2026

</details>

### TF-ANNO-13 · Beim ersten Öffnen ziehen die alten Notizen um

**Das brauchst du:** Prod nach dem Update (Staging zieht nicht um) und ein Konto mit Anmerkungen aus der
Zeit davor. Zugriff auf das Container-Log hilft.

**Das muss passieren:** Nach dem Update sind alle bisherigen Anmerkungen sofort zu sehen. Ein paar
Minuten später liegen sie auch in ChurchTools – und damit in der Erweiterung.

1. Nach dem Update die App öffnen und ein Lied mit alten Anmerkungen aufrufen: Sie sind da.
2. Ein paar Minuten warten. Im Container-Log erscheint `[ablage] Umzug Konto … fertig und geprüft`.
3. Dasselbe Lied in der Erweiterung öffnen: die Anmerkungen sind da.
4. Gegenprobe „ChurchTools gewinnt": Eine Seite, die du schon vor dem Update in der Erweiterung bemalt
   hattest, zeigt den Stand aus der Erweiterung, nicht den älteren aus der Server-App.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `server/src/services/ablageUmzug.ts`, `server/src/services/altbestand.ts`, `shared/ct/personenAblage.ts`
- **Automatisiert:** teilweise – `server/src/services/ablageUmzug.test.ts`, `server/src/services/personenAblageUmzug.test.ts`; von Hand bleibt der echte Altbestand auf dem NAS
- **Historie:** Ablage in ChurchTools, 09.10.2026

</details>

### TF-ANNO-14 · Lasso: auswählen, verschieben, vergrößern, duplizieren, löschen

**Das brauchst du:** Ein Lied mit ein paar Strichen und einem Text. Für Schritt 8 im Scroll-Modus ein Lied, bei dem
beim Blättern unten auf Seite 1 etwas in die leere Lücke gemalt wurde.

**Das muss passieren:** Was du einkreist, ist ausgewählt (gestrichelter Rahmen) – Striche UND Texte. Es lässt sich
verschieben, am blauen Punkt gleichmäßig vergrößern und über **„⋯“** duplizieren oder löschen. Nach dem Ablegen steht es an der neuen Stelle, auch nach dem
Neuladen und beim Blättern bzw. Scrollen. **Rückgängig** nimmt die ganze Lasso-Bewegung auf einmal zurück. Nichts
verschwindet und nichts steht doppelt da.

1. Anmerkungsmodus einschalten, in der Leiste das **Lasso** wählen (Symbol Schlinge).
2. Mit dem Finger um einen Strich und einen Text herumfahren – loslassen. Ein Rahmen erscheint.
3. Im Rahmen ziehen: beides wandert mit.
4. Am **blauen Punkt** unten rechts ziehen: beides wird größer, ohne zu verzerren.
5. Daneben tippen → abgelegt. **Rückgängig** → alles wieder wie vorher, ein Tipp genügt.
6. Erneut auswählen und verschieben, dann statt daneben zu tippen den **Stift** wählen → ebenfalls abgelegt.
7. App schließen, neu öffnen: es steht an der neuen Stelle.
8. **Scroll-Modus:** Was beim Blättern in der Lücke am Ende von Seite 1 steht, erscheint über dem Anfang des nächsten
   Teils. Mit dem Lasso einkreisen und an die richtige Stelle schieben. Auf **Blättern** umstellen: Es steht jetzt
   am selben Teil – und NICHT zusätzlich noch in der Lücke.
9. **Scroll-Modus, Lied mit 2 Spalten:** Eine Auswahl nach rechts neben den schmalen Streifen des Lieds schieben und
   daneben tippen → Hinweis „Hier wird nichts gespeichert – bitte aufs Lied schieben“, die Auswahl bleibt. Stift
   aus → sie springt an ihre alte Stelle zurück.
10. **Scroll-Modus:** Eine Auswahl in die Luft zwischen zwei Teilen schieben und daneben tippen → abgelegt; nach **Anmerken
    beenden** steht sie am näheren Teil (TF-CHART-25). Ganz am Liedanfang über den oberen Rand der langen Seite hinaus
    schieben und daneben tippen → der Hinweis steht **unter** der Auswahl (nicht über der Stelle, an die du
    schieben willst). Ragt sie unten hinaus oder steht sie ganz daneben, steht er darüber.
11. **Scroll-Modus:** Einen kleinen Strich mitten in einem Teil mit einem **großen** Lasso einkreisen, dessen Rand
    oben bis in die Luft über dem Teil reicht. Etwas verschieben, daneben tippen → abgelegt, kein Hinweis. Geprüft
    wird nur, wo Striche stehen; Texte dürfen überall hin (sie hängen sich an den nächsten Teil).
12. **Scroll-Modus:** Beim Blättern ganz unten auf die letzte Seite schreiben (unter den letzten Teil). Auf
    **Scrollen** umstellen: Die Notiz steht genauso weit unter dem letzten Teil, die lange Seite ist dafür länger
    geworden. Mit dem Lasso etwas nach oben schieben, auf **Blättern** zurück: Sie steht dort ebenfalls höher.
13. **Löschen:** Einen Strich und einen Text einkreisen, oben rechts am Rahmen **„⋯“** › **Löschen**. Beides ist sofort
    weg, ohne Rückfrage. **Ein** Tipp auf Rückgängig holt beides zurück. (Beim allerersten Einkreisen erklärt ein
    Hinweis die drei Punkte.)
14. **Duplizieren:** Wieder einkreisen, **„⋯“** › **Duplizieren**. Das Original bleibt stehen, die Kopie liegt schräg
    daneben und ist ausgewählt. Ziehen bewegt nur die Kopie. Daneben tippen → abgelegt. **Ein** Tipp auf Rückgängig
    nimmt die Kopie samt Verschieben zurück, das Original steht wie vorher.
15. Beim Ziehen und Vergrößern sind „⋯“ und Menü weg, danach ist der Knopf wieder da.
16. Schritte 13 und 14 beim **Scrollen**, dann auf **Blättern** umstellen: Es steht dasselbe da. Einmal auf dem
    **dunklen Blatt** und einmal am **Handy** (Rahmen bis unter die Werkzeugleiste): „⋯“ ist gut zu sehen und zu treffen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/LassoEbene.tsx`, `client/src/components/LassoMenue.tsx`, `ui/bedienung/SchwebeMenue.tsx`, `client/src/utils/lasso.ts`, `client/src/utils/teilNotizen.ts`, `client/src/utils/rolleSpeichern.ts`, `ui/lied/rollenAbbildung.ts`, `ui/lied/strichLuft.ts`, `client/src/hooks/usePageDraw.ts`, `client/src/components/RollenMalen.tsx`, `client/src/components/PageDeck.tsx`, `client/src/components/DrawToolbar.tsx`
- **Automatisiert:** weitgehend – `e2e/chart-lasso.spec.ts` (Blättern: verschieben + Rückgängig, Griff +
  Werkzeugwechsel; Rolle: Hinweis unter der Auswahl, wenn sie oben hinausragt, großer Rahmen mit Strich im Teil, verschieben, Lücken-Text, Lücken-Strich, Text und Strich unter dem letzten Teil, die Rolle
  wächst für eine Notiz weit unten, Sperre neben dem 2-Spalten-Streifen mit Rückgängig und mit Stift aus; Menü „⋯“: Löschen und Duplizieren beim Blättern
  und auf der Rolle samt Rückgängig, Kopie an gesperrter Stelle, Menü am Rand), `LassoEbene.test.tsx` (Verlaufsschritte,
  neue Kennungen und Anker der Kopie, Menü beim Ziehen weg), `lasso.test.ts` (auch der Versatz der Kopie), `rollenNotizen.test.ts` (Texte auf der Rolle, auch beide Wiederholungen zusammen), `rollenAbbildung.test.ts`. Von Hand
  bleiben Finger/Pencil am Gerät, Zwei-Finger-Zoom bzw. -Scrollen während einer Auswahl und das Querformat (Lasso nur
  auf der aktiven Seite)
- **Historie:** #615 (Alwin, 17.10.2026: „Ans Lückenende … dann brauchen wir eine Art Lasso“), LM1 (23.12.2026:
  Duplizieren und Löschen, Schritte 13–16)

</details>

### TF-ANNO-15 · Handy quer: alle Werkzeuge der Leiste sind erreichbar

**Das muss passieren:** Ist die Malfläche zu niedrig für die senkrechte Leiste (Handy quer, kleines iPad quer),
legt sich die Leiste in mehrere Spalten. Kein Knopf ragt über Kopf- oder Fußleiste hinaus, alle lassen sich
antippen. Farben, Strichstärke und Text-Einstellungen klappen links neben der ganzen Leiste auf. Hochkant und auf
dem großen iPad bleibt die gewohnte eine Spalte.

1. Am Handy ein Lied öffnen, das Handy **quer** halten, **Anmerken** einschalten.
2. Prüfen: Farbe, Stift, Marker, Radierer, Lasso, Text, Rückgängig, Wiederholen, Löschen und der Pfeil zum
   Einklappen sind alle sichtbar.
3. Auf den **farbigen Kreis** tippen, eine Farbe wählen. Den Stift zweimal antippen und eine Strichstärke wählen.
4. Das **Text-Werkzeug** zweimal antippen: Die Text-Einstellungen stehen als Reihe links neben der Leiste.
5. Das Handy **hochkant** drehen: Die Leiste ist wieder eine Spalte und lässt sich am Griff verschieben.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/DrawToolbar.tsx`, `client/src/components/DrawToolbar.module.scss`, `client/src/utils/leistenSpalten.ts`
- **Automatisiert:** teilweise – `leistenSpalten.test.ts` (Spaltenzahl je Höhe), `DrawToolbar.test.tsx` (Spalten
  aus der gemessenen Höhe). Das Aussehen und das Antippen am Gerät bleiben von Hand.
- **Historie:** #633 (gemessen 19.10.2026: Leiste 507 px hoch bei 375 px Bildschirmhöhe)

</details>

### TF-ANNO-16 · Anmerkungen aus einer anderen Version oder Datei übernehmen

**Das muss passieren:** Eigene Anmerkungen einer anderen Version, Darstellung oder einer hochgeladenen Datei desselben
Lieds lassen sich auf das gezeigte Blatt übernehmen – Seite für Seite, nach einer Rückfrage. Vorhandene Anmerkungen
werden nie stillschweigend überschrieben, die Quelle bleibt unverändert.

1. Ein Lied mit hochgeladenem Bild oder PDF öffnen, im Lied-Menü das **Dokument** anzeigen und darauf etwas malen
   und einen Text setzen.
2. Zurück auf die **Akkorde** schalten. Lied-Menü öffnen: Bei „Anzeige“ steht rechts **„Anmerkungen übernehmen ›“**.
   Bei einem Lied ohne andere Anmerkungen fehlt der Eintrag.
3. Antippen: Unter „Dateien · nur auf diesem Gerät“ steht die Datei. Antippen: Die Rückfrage zeigt „Seite 1 → 1“,
   den Hinweis auf das Lasso und – auf leerem Blatt – keine Wahl „Dazulegen | Ersetzen“.
4. **Übernehmen**: Striche und Text stehen auf dem Akkordblatt, kleiner eingepasst. In der Meldung **Rückgängig**:
   alles ist wieder weg. Noch einmal übernehmen und mit dem Lasso zurechtschieben.
5. Auf einer Version (z. B. „Original“) etwas malen, auf eine andere Version wechseln, die schon Anmerkungen hat,
   und übernehmen: Jetzt erscheint die Wahl **Dazulegen | Ersetzen**, vorausgewählt Dazulegen. Dazulegen: beides steht
   da. Die Quelle (Original) ist unverändert.
6. Am **Original** im Lied-Menü › Ablauf › „Ablauf ändern …“ speichern: Die Meldung sagt, dass die Anmerkungen am
   Original liegen, und bietet **„Übernehmen …“** und **„Schließen“** an. Sie verschwindet **nicht von selbst** (eine
   Minute warten). Antippen: Die Rückfrage öffnet direkt mit dem Original. Ein zweites Mal mit **Schließen**: Die
   Meldung ist weg, sonst ändert sich nichts.
7. Im **Scroll-Modus** (Einstellungen › Blättern und Tippen › Liedansicht: Scrollen) dasselbe einmal: Die Anmerkungen stehen danach auch auf
   der langen Seite.
8. Ein zweites Gerät öffnen: Übernommene Anmerkungen auf einem Akkordblatt sind dort ebenfalls da (Konto).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/AnmerkungenUebernehmenFenster.tsx`, `client/src/components/AnmerkungenAmOriginal.tsx`, `client/src/hooks/useAnmerkungenUebernehmen.ts`, `client/src/utils/anmerkungenUebernehmen.ts`, `client/src/services/annotations.ts`, `client/src/utils/chartPageKeys.ts`, `client/src/components/SongMenu.tsx`, `client/src/pages/ChordChart.tsx`
- **Automatisiert:** teilweise – `anmerkungenUebernehmen.test.ts` (Quellen, Seiten, Einpassen), `annotations.kopieren.test.ts`
  (Dazulegen/Ersetzen/Rückgängig), `chartPageKeys.test.ts` (Ziel = A4-Seiten auch hinter der Rolle),
  `AnmerkungenUebernehmenFenster.test.tsx`, `SongMenu.test.tsx`. Aussehen, Lasso und zweites Gerät bleiben von Hand.
- **Historie:** Alwins Notiz vom 20.12.2026 (Anmerkungen weg nach „Ablauf ändern“; Notizen vom Bild aufs ChordPro)

</details>

### TF-ANNO-17 · Notizen am Teil: eine Text-Notiz bleibt beim Blättern an ihrem Liedteil

**Das muss passieren:** Eine Text-Notiz gehört zu dem Liedteil, neben dem sie steht. Wird die Liedschrift größer oder
kleiner, gibt es mehr oder weniger Spalten oder springt der Teil auf eine andere Seite, wandert die Notiz mit. Beim
**Teilen als PDF** bleibt bis zum nächsten Schritt alles wie bisher (an der alten Stelle); das Scrollen prüft TF-ANNO-19.

1. Liedansicht **Blättern**. Ein Lied mit vier oder mehr Teilen öffnen, Anmerken → Text, neben Vers 2 „leise“
   schreiben, außerhalb tippen.
2. Aussehen → **A+** mehrmals: „leise“ steht weiter neben Vers 2, auch wenn Vers 2 nach unten oder auf Seite 2
   rutscht. **A−** zurück auf den alten Wert: „leise“ steht genau wie am Anfang.
3. Eine **alte** Notiz (von vor diesem Stand) auf einem Lied: einmal **A+** → sie wandert ab jetzt ebenfalls mit.
4. Nach A+ die gewanderte Notiz auf der neuen Seite **verschieben**, Farbe ändern, löschen und **Rückgängig**: alles
   wirkt, nichts verdoppelt sich, das Löschen ist nach Rückgängig wieder da.
5. Wieder auf den alten Wert (A−): Die Notiz steht an der neuen, verschobenen Stelle neben ihrem Teil.
6. Auf der Seite, von der die Notiz weggewandert ist, **Alles löschen** (Papierkorb): Nur was dort zu sehen ist,
   verschwindet – die weggewanderte Notiz bleibt.
7. **Nur Text** einschalten: Die Notiz steht auch dort neben Vers 2. Zurück zu **Akkorde & Text**: ebenso.
8. Querformat (zwei Seiten nebeneinander): Notiz von der linken auf die rechte Seite schieben – sie steht danach dort.
9. Ein zweites Gerät öffnen: Die Notiz steht dort an derselben Stelle (Konto).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/utils/teilNotizen.ts`, `client/src/utils/teilQuellen.ts`, `client/src/hooks/usePageDraw.ts`, `client/src/components/PageDeck.tsx`, `client/src/utils/chartPageKeys.ts`, `client/src/pages/ChordChart.tsx`, `ui/lied/rollenAbbildung.ts`, `ui/lied/chordPdf.ts`, `client/src/utils/rolleSpeichern.ts`
- **Automatisiert:** teilweise – `teilNotizen.test.ts` (Verteilen, Zurückschreiben, Stempel, Vorkommen, Verlauf; gegen
  echte Satzpläne), `usePageDraw.umleitung.test.tsx` (Schreiben an den Herkunftsschlüssel, Papierkorb, Rückgängig),
  `teilQuellen.test.ts`, `chartPageKeys.test.ts`. Wandern, Querformat und zweites Gerät bleiben von Hand.
- **Historie:** OSN N3a (Vorschlag `musik-planung/docs/vorschlag-notizen-am-teil.md`)

</details>

### TF-ANNO-18 · Notizen am Teil: „Bei jedem Chorus zeigen“ (Kettenglied)

**Das muss passieren:** Steht eine Text-Notiz in einem Teil, der im gesungenen Ablauf mehrmals vorkommt, lässt sie
sich an jedem Vorkommen zeigen. Beim ersten Mal erklärt ein Hinweis den Knopf, danach nie wieder (je Gerät).

1. Einstellungen › Liedblatt → „Eigener Ablauf“: **Wie gesungen**. Liedansicht **Blättern**. Ein Lied mit `{flow: …}` öffnen, in
   dem der Chorus mehrmals vorkommt (Demo: `?demo=chart&lied=ablauf`, „Treu“).
2. Anmerken → Text, neben den **ersten Chorus** „leise!“ schreiben, außerhalb tippen: Ein Hinweis „Übrigens“ zeigt auf
   den Kettenglied-Knopf unten in der Text-Spalte („… automatisch bei jedem Chorus stehen“), ohne „Schritt 1 von 1“ und
   ohne „Überspringen“. **Verstanden** schließt ihn.
3. Kettenglied antippen: „leise!“ steht jetzt an jedem Chorus, daneben klein ein Kettenglied; der Knopf ist blau.
4. Eine der Wiederholungen verschieben, Farbe ändern: alle ändern sich mit. **Rückgängig**: nur noch am ersten Chorus.
5. Eine Notiz neben dem **Vers**, der nur einmal vorkommt: kein Kettenglied-Knopf.
6. Noch eine Notiz in einen Chorus setzen: Der Hinweis kommt nicht wieder, auch nicht nach einem Neustart.
7. Die Notiz am **zweiten** Chorus antippen und dort das Kettenglied ausschalten: Sie steht nur noch am ersten Chorus,
   das kleine Zeichen ist weg; Farbe und Fett wirken danach weiter (die Notiz am ersten Chorus ist ausgewählt).
8. Ein zweites Gerät öffnen: Die Notiz steht dort an jedem Chorus (Konto); der Hinweis erscheint dort einmal.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/DrawToolbar.tsx`, `client/src/components/PageDrawToolbar.tsx`, `client/src/components/PageDeck.tsx`, `client/src/components/PageTextLayer.tsx`, `client/src/components/Coachmarks.tsx`, `client/src/hooks/usePageDraw.ts`, `client/src/utils/teilNotizen.ts`, `client/src/utils/onboarding.ts`, `client/src/pages/ChordChart.tsx`, `ui/icons/icons.tsx`
- **Automatisiert:** teilweise – `teilNotizen.test.ts` (Schalter an/aus, ohne Anker, `wiederholungFuer`, `beiJedem`),
  `usePageDraw.umleitung.test.tsx` (ohne Satzplan nichts geschrieben, Auswahl nach Ausschalten an einer Wiederholung),
  `DrawToolbar.test.tsx` (Knopf, Zustand, Hinweis einmal), `Coachmarks.test.tsx` (einzelner Hinweis). Hinweis-Lage und
  zweites Gerät bleiben von Hand.
- **Historie:** OSN N3b, Entwurf `musik-planung/entwurf/notizen-am-teil-n3-v3` (Alwin, 21.12.2026: Kettenglied, Hinweis)

</details>

### TF-ANNO-19 · Notizen am Teil beim Scrollen (Rolle zeigt sie am Teil)

**Das muss passieren:** Die Liedansicht „Scrollen“ zeigt Text-Notizen dort, wo ihr Teil steht – wie beim Blättern.

1. Einstellungen › Liedblatt → „Eigener Ablauf“: **Wie gesungen**. Liedansicht **Blättern**. Demo `?demo=chart&lied=ablauf`,
   „Treu“: neben den **ersten Chorus** „leise!“ schreiben und das Kettenglied einschalten (TF-ANNO-18).
2. Liedansicht **Scrollen**: „leise!“ steht an allen drei Chorussen, jeweils mit dem kleinen Kettenglied.
3. Aussehen → Schrift **A+** dreimal: „leise!“ bleibt neben der ersten Zeile jedes Chorus (die Notiz selbst wird
   nicht größer).
4. Liedansicht **Blättern**, „Nur Text“: eine Notiz an einen Teil setzen. Zurück auf „Akkorde & Text“, Liedansicht
   **Scrollen**: Sie steht beim selben Teil.
5. „Notizen von …“ einer anderen Person ansehen (ohne Zusammenführen): Die eigenen Notizen sind auf der Rolle weg.
6. Stift einschalten: Alle Notizen bleiben stehen, wo sie waren – auch die Wiederholungen und die aus „Nur Text“.
   Stift aus: nichts hat sich verschoben.
7. Beim Scrollen mit dem Stift neben den **zweiten** Chorus „hier“ schreiben, außerhalb tippen. Liedansicht
   **Blättern**: „hier“ steht neben dem zweiten Chorus. Zurück auf **Scrollen**, **A+**: „hier“ bleibt neben ihm.
8. Auf der Rolle eine Notiz antippen, die in einem Chorus steht: Das Kettenglied erscheint in der Text-Spalte, ein Tipp
   zeigt sie an jedem Chorus. Eine der Wiederholungen verschieben: alle wandern mit. **Rückgängig** zweimal: wie vorher.
9. Papierkorb auf der Rolle: Alle Notizen des Lieds sind weg. **Rückgängig**: alle wieder da.
10. Ein hochgeladenes PDF (Dokument statt Akkorde) auf der Rolle beschriften: Die Notiz bleibt wie bisher auf seiner Seite.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/ScrollDeck.tsx`, `client/src/components/RollenMalen.tsx`, `client/src/utils/chartPageKeys.ts`, `client/src/utils/teilNotizen.ts`, `client/src/utils/rollenNotizen.ts`, `client/src/utils/texteSchreiben.ts`, `client/src/utils/teilQuellen.ts`, `client/src/hooks/usePageDraw.ts`, `client/src/hooks/useSeitenSchluessel.ts`, `client/src/pages/ChordChart.tsx`
- **Automatisiert:** größtenteils – `ScrollDeck.test.tsx` (Teil, ohne Lage, jede Wiederholung, andere Darstellung, eigene
  Ebene aus, Ausmessen, Malen zeigt Wiederholungen, Stift an/aus schreibt nichts auch unter StrictMode, Festmachen beim
  Scrollen), `rollenNotizen.test.ts` (Malen auf der Rolle gegen einen echten Satz: unverändert nichts, Lücke bitgleich,
  Seitenwechsel, neu, `_lyr`, Rückgängig, doppelte id), `usePageDraw.umleitung.test.tsx` (`rechnen`), `teilNotizen.test.ts`
  (`verteilenAufRolle`), `chartPageKeys.test.ts` (`notizLageRolle`). Geräte, iPad-Stift und Bild bleiben von Hand.
- **Historie:** OSN N4a (Alwin, 22.12.2026: zwei PRs, erst Anzeigen), N4b (Malen auf der Rolle über den Anker)

</details>

### TF-ANNO-20 · Striche zwischen „Nur Text“ und „Akkorde & Text“ übernehmen, Striche im geteilten PDF

**Das brauchst du:** Ein iPad mit der Test-Instanz, ein Lied zum Wegwerfen mit Akkorden über kurzen Wörtern (dort
schieben die Akkorde die Wörter am weitesten auseinander) und mindestens zwei Teilen.

**Das muss passieren:** Striche aus der anderen Ansicht kommen an ihren Teil, ihre Zeile und ihr Wort – nicht Seite auf
Seite. Im geteilten PDF stehen die Striche dort, wo das Liedblatt sie zeigt, jeder genau einmal.

1. **Akkorde & Text**, **Anmerken**: einen Kringel um ein Wort weit rechts in einer Zeile voller Akkorde, einen
   Unterstrich unter ein Wort im zweiten Teil. **Anmerken beenden.**
2. Lied-Menü › Anzeige: **Nur Text**. Lied-Menü › **Anmerkungen übernehmen ›**, die Quelle „… · Akkorde & Text“ wählen:
   Das Fenster nennt keine Seitenliste, sondern sagt, dass die Striche an Teil, Zeile und Wort kommen. **Übernehmen.**
3. Beide Striche stehen um bzw. unter demselben Wort wie in „Akkorde & Text“ – nicht auf der alten Höhe und nicht neben
   dem Wort.
4. **Rückgängig** in der Meldung: „Nur Text“ ist wieder leer. Noch einmal übernehmen.
5. Zurück auf **Akkorde & Text**: Dort stehen die Striche unverändert (die Quelle bleibt).
6. **A+** zweimal (Striche wandern mit, TF-CHART-31), dann Lied-Menü › **Als PDF teilen** mit Anmerkungen: Im PDF stehen
   beide Striche bei ihrem Wort, gewachsen, und keiner zusätzlich an der alten Stelle.
7. Aus einer **anderen Version** übernehmen: wie bisher eingepasst, Seite auf Seite, mit dem Hinweis aufs Lasso. Ebenso
   bei Strichen, die vor diesem Stand gemalt wurden: Das Fenster zeigt dann die Seitenliste.
8. Ein Lied, dessen Zeilen mit Leerzeichen ausgerichtet sind (SongSelect) oder Silbentrenner haben: Der Kringel liegt
   auch dort um sein Wort.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/hooks/useAnmerkungenUebernehmen.ts`, `client/src/utils/anmerkungenUebernehmen.ts`, `client/src/services/annotations.ts`, `client/src/utils/stricheImSatz.ts`, `client/src/utils/anmerkungsEbene.ts`, `ui/lied/strichGruppen.ts`, `ui/lied/chordPdf.ts`
- **Automatisiert:** größtenteils – `e2e/chart-striche-am-teil.spec.ts` (Akkorde & Text → Nur Text: höher, mit Lage,
  Quelle unverändert), `strichGruppen.test.ts` (an jsPDFs gezeichnetem Wort, beide Richtungen, Textstellen der Zeile),
  `annotations.kopieren.test.ts` (Lage, verankerte Notizen nicht doppelt, Dazulegen im Satz, Umzug, Ersetzen fürs ganze
  Blatt, Rückgängig samt Lage), `useAnmerkungenUebernehmen.test.ts` (nur mit Lage, Breite, Lesefehler, Meldungen),
  `AnmerkungenUebernehmenFenster.test.tsx` (keine Seitenliste, Knopf frei), `anmerkungsEbene.test.ts` (PDF über den Leser: gewandert = alte Seite leer, einmal je Lied). Das PDF selbst und
  echte Finger bleiben von Hand.
- **Historie:** OSN N7d-1 (23.12.2026, Entscheidung 3 zu N7)

</details>

### TF-ANNO-21 · Notizen anderer im eigenen Layout ansehen und übernehmen

**Das brauchst du:** Die Test-Instanz, zwei Konten, die beide Team-Notizen nutzen dürfen (Konto A teilt, Konto B sieht
an), ein Lied zum Wegwerfen mit mindestens zwei Teilen, auf zwei Geräten oder in zwei Browsern.

**Das muss passieren:** Hat jeder Strich von A eine Lage und hängt jede Text-Notiz am Teil, sieht B die Notizen in
SEINER Ansicht, die Striche an Teil, Zeile und Wort. Hat A auch nur einen alten Strich, sieht B alles in A's Ansicht wie
bisher. Beim Ansehen wird bei B nichts gespeichert.

1. **Konto A**, Schrift normal: im Lied einen Kringel um ein Wort im zweiten Teil malen und eine Text-Notiz dazu setzen.
   Teilen ist an (Einstellungen).
2. **Konto B**: im selben Lied **A+** zweimal (deutlich andere Schrift als A), **Pfeil neben „Anmerken“** („Notizen von …“) › A › die
   Ebene wählen.
3. Das Blatt behält B's Schrift und Spalten. Kringel und Notiz stehen bei ihrem Wort – nicht auf A's Höhe.
4. **Zusammenführen** › Übernehmen: Kringel und Notiz stehen bei B an derselben Stelle wie eben, B's Schrift bleibt.
   Eigene Striche von B in diesem Lied bleiben, wo sie waren.
5. Dasselbe im **Scrollen** (Einstellungen › Blättern und Tippen): Beim Ansehen steht der Kringel auf der Rolle bei seinem Wort.
6. **Konto A**: ein Lied nehmen, dessen Striche vor dem 23.12.2026 gemalt und seitdem nicht angefasst wurden (oder einen
   alten Strich dazulassen). **Konto B** sieht es an: Das Blatt wechselt in A's Schrift und Spalten, die Striche stehen
   wie bei A – wie vor diesem Stand.
7. **Ersetzen** in diesem alten Fall: wie bisher, B übernimmt A's Ansicht.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/ct/personenAblage.ts`, `shared/ct/teilen.ts`, `client/src/services/teamNotes.ts`, `client/src/services/annotations.ts`, `client/src/utils/fremdesLayout.ts`, `client/src/utils/insBlatt.ts`, `client/src/hooks/useTeamNotesImport.ts`, `client/src/hooks/useStricheImSatz.ts`, `client/src/components/PageDeck.tsx`, `client/src/components/ScrollDeck.tsx`
- **Automatisiert:** größtenteils – `ctTeilen.test.ts` (Lage geht mit, fehlt ohne Lage/Bild), `teamNotes.spiegel.test.ts`
  (Spiegel mit Lage, Räumen), `fremdesLayout.test.ts` (Altbestand, fremde Lage, Text ohne Anker, Arrangement),
  `useStricheImSatz.test.tsx` (kein Umzug für die fremde Ebene, unlesbar), `useTeamNotesImport.test.ts` (eigene Ansicht,
  Rückfall, Übernehmen am Teil, Fehler, alter Weg), `e2e/chart-striche-am-teil.spec.ts` „Team-Notizen ansehen“ (Blättern:
  eigenes Layout mit Lage, ihr Layout ohne). Zwei echte Konten, die Rolle beim Ansehen und das Übernehmen am Gerät bleiben
  von Hand.
- **Historie:** OSN N7d-2 (23.12.2026, Entscheidung 4 zu N7)

</details>

### TF-ANNO-22 · Anmerkungen blinken beim Abgleich nicht

**Das brauchst du:** Die Test-Instanz, Liedansicht **Blättern**, am besten am Rechner oder iPad quer (zwei Seiten),
für Schritt 4 ein zweites Gerät mit demselben Konto.

**Das muss passieren:** Die Striche stehen ruhig. Sie verschwinden zu keiner Zeit kurz.

1. Auf beiden sichtbaren Seiten etwas malen, **Anmerken beenden**.
2. Eine gute Minute nur hinsehen: Die Striche bleiben durchgehend sichtbar.
3. Ein paar Mal in einen anderen Tab oder eine andere App wechseln (länger als 2 Sekunden) und zurück, auch direkt
   nach dem Malen: ebenso.
4. Auf dem **zweiten Gerät** einen Strich dazumalen, auf dem ersten warten: Er kommt dazu, ohne dass die alten kurz
   verschwinden. Dann auf dem zweiten Gerät alle Striche der Seite löschen: Sie verschwinden auch auf dem ersten.
5. Gleich nach dem Blättern und beim Wechsel des Lieds: Nie stehen Striche der vorigen Seite auf der neuen.
6. **Anmerken**, zwei Striche malen, **Rückgängig**: Nur der letzte Strich geht, ohne Aufblitzen der anderen.
7. Einen Strich malen, **Radierer** nehmen, an einer leeren Stelle wischen, **Rückgängig**: Der Strich bleibt stehen
   (früher war danach die ganze Seite leer).
8. Blättern und sofort auf der neuen Seite malen: Die schon vorhandenen Striche sind danach alle noch da.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/utils/strichLeinwand.ts`, `client/src/hooks/usePageCanvases.ts`, `client/src/hooks/usePageDraw.ts`, `client/src/hooks/usePointerStrokes.ts`
- **Automatisiert:** größtenteils – `usePageCanvases.blinken.test.tsx` (stehen lassen bis dekodiert, ohne Änderung nichts,
  Seitenwechsel, überholter Lauf, Strich während des Dekodierens, neue Leinwand, Radierer, Rückgängig). Ob es am Gerät ruhig aussieht,
  bleibt von Hand.
- **Historie:** Alwins Bildschirmaufnahme vom 24.12.2026 (Chrome am Mac, Striche rund 0,1 s weg)

</details>

### TF-ANNO-23 · Ältere Anmerkungen: erst festmachen, dann umstellen

**Das brauchst du:** Die Test-Instanz, ein Ablauf mit mindestens drei Liedern, Liedansicht **Blättern**. In jedem Lied
ein Strich unter einem Wort und eine Text-Notiz, die schon **vor** diesem Stand entstanden sind (oder mit einer älteren
App-Version angelegt). Mindestens eines der Lieder hat einen eigenen Ablauf, für eines ist ein Kapo eingestellt.

**Das muss passieren:** Nach jeder Umstellung stehen Strich und Notiz bei denselben Wörtern wie vorher.

1. Erstes Lied: Lied-Menü › **Kapo** › „Akkord ohne Kapo“ von „Nicht zeigen“ auf **Davor**. Dann ins dritte Lied
   blättern (es war nicht zu sehen): Auch dort stehen Strich und Notiz an ihrem Wort.
2. **Aussehen › Größen und Farben … › Alle Lieder**, Text **+** dreimal. Wieder alle drei Lieder ansehen.
3. Lied mit eigenem Ablauf: Lied-Menü › Ablauf (**Mehr ›**) › **Wie gesungen**, dann **Vorgabe**: Anmerkungen bleiben an
   ihrem Teil.
4. Eine eigene Version wählen (mit Anmerkungen), Lied-Menü › **Ablauf ändern …**, Reihenfolge ändern, speichern: Die
   Anmerkungen bleiben an ihrem Teil. (Wird im Text ein Teil eingefügt, entfernt oder umgestellt, bleiben sie an ihrer
   Stelle auf der Seite.)
5. Dasselbe wie 1 und 2 im **Scrollen**.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/pages/ChordChart.tsx`, `client/src/utils/festmachenVor.ts`, `client/src/components/SongMenu.tsx`, `client/src/components/KapoSeite.tsx`, `client/src/components/GroessenFarbenFenster.tsx`, `client/src/hooks/useChartEditor.ts`, `client/src/components/OriginalNotenblatt.tsx`
- **Automatisiert:** teilweise – `festmachenVor.test.ts`, `SongMenu.test.tsx`, `KapoSeite.test.tsx`,
  `GroessenFarbenFenster.test.tsx`, `useChartEditor.test.ts`, `OriginalNotenblatt.test.tsx` (wann festgemacht wird). Ob
  die Anmerkungen am Gerät an ihrer Stelle stehen, bleibt von Hand.
- **Historie:** Rest von OSN N5 (bekannte Lücke in v2.48.0)

</details>

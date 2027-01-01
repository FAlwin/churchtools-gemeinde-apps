# Termine und Ablauf ansehen

### TF-ABLAUF-01 · Termin öffnen und den Ablauf ansehen

**Das muss passieren:** Die Liste zeigt die kommenden Gottesdienste mit Datum und Uhrzeit. Im Ablauf
stehen alle Punkte in derselben Reihenfolge wie in ChurchTools, mit Uhrzeit links, Dauer und
Bemerkung.

1. Unten auf **Termine** tippen.
2. Den nächsten Gottesdienst antippen.
3. Die Liste von oben nach unten durchsehen.

<details><summary>Technisches</summary>

- **Priorität:** kritisch
- **Betrifft:** `client/src/pages/Agenda.tsx`, `client/src/pages/Setlist.tsx`, `client/src/components/AgendaFullView.tsx`, `ui/ablauf/AblaufListe.tsx`, `server/src/services/setlistBuilder.ts`, `server/src/controllers/setlistController.ts`
- **Automatisiert:** teilweise – `server/src/services/setlistBuilder.test.ts` (Daten), Anzeige nicht
- **Historie:** –

</details>

### TF-ABLAUF-02 · Lied antippen öffnet das RICHTIGE Lied

**Das brauchst du:** Einen Ablauf, in dem **zwischen** den Liedern andere Punkte stehen (Begrüßung,
Predigt). Ohne solche Zwischenpunkte fällt ein Zählfehler gar nicht auf.

**Das muss passieren:** Genau das Lied erscheint, das du angetippt hast. Wenn stattdessen ein
anderes kommt, zählt die App die Zwischenpunkte fälschlich mit.

1. Einen Termin öffnen.
2. Suche das **dritte Lied** von oben (Zwischenpunkte nicht mitzählen).
3. Dieses Lied antippen.
4. Oben den Titel lesen.

<details><summary>Technisches</summary>

- **Priorität:** kritisch
- **Betrifft:** `client/src/components/AgendaFullView.tsx`, `ui/ablauf/AblaufListe.tsx`, `client/src/pages/ChordChart.tsx`, `client/src/hooks/useChartNavigation.ts`
- **Automatisiert:** ja – `client/src/components/AgendaFullView.test.tsx`, `ui/ablauf/AblaufListe.test.tsx`
- **Historie:** –

</details>

### TF-ABLAUF-03 · Zuständige: Namen und offene Dienste

**Das brauchst du:** Einen Ablauf mit besetzten **und** unbesetzten Diensten. Dazu in ChurchTools bei
einem Punkt eine Person **von Hand ins Textfeld** eintragen (nicht über einen Dienst zuweisen).

**Das muss passieren:** Besetzte Plätze stehen als Name da. Unbesetzte sind erkennbar als
„Musik ?". Die von Hand eingetragene Person **fehlt nicht** – die steht in ChurchTools an einer
anderen Stelle und wurde früher übersehen.

1. Einen Termin öffnen.
2. Bei jedem Punkt die Zeile unter dem Titel ansehen (kleines Personen-Symbol).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/ablauf/AblaufTeile.tsx`, `shared/ct/ablaufZeile.ts`, `server/src/services/agendaFormat.ts`
- **Automatisiert:** ja – `ui/ablauf/AblaufTeile.test.tsx`, `shared/ct/ablaufZeile.test.ts`, `server/src/services/setlistBuilder.test.ts`
- **Historie:** #38

</details>

### TF-ABLAUF-04 · Zwei Termine am selben Tag stehen richtig herum

**Das brauchst du:** Zwei Gottesdienste am selben Tag zu verschiedenen Uhrzeiten.

**Das muss passieren:** Der frühere steht oben.

1. Unten auf **Termine** tippen.
2. Die beiden Termine des Tages ansehen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `server/src/services/setlistBuilder.ts`, `shared/ct/mapEvent.ts`, `client/src/pages/Agenda.tsx`
- **Automatisiert:** nein – braucht zwei echte Termine am selben Tag
- **Historie:** #36

</details>

### TF-ABLAUF-05 · Blauer Punkt zeigt, dass sich etwas geändert hat

**Das brauchst du:** Zugang zu ChurchTools im Browser, während die App offen ist.

**Das muss passieren:** In Schritt 4 hat der Termin einen **blauen Punkt** – wie eine ungelesene
Nachricht. In Schritt 5 erscheint unten kurz „Ablauf aktualisiert · 1 geändert" und der Punkt trägt
das Schildchen **geändert**. Beim allerersten Öffnen eines Termins darf **nichts** markiert sein, sonst
trüge die ganze Liste Schildchen.

1. Einen Termin öffnen und wieder zurück zur Liste (damit gilt er als gesehen).
2. Im Browser in ChurchTools ein Lied dieses Ablaufs austauschen.
3. In der App unten auf **Termine** tippen.
4. Auf den Termin in der Liste schauen.
5. Den Termin öffnen und die geänderte Zeile ansehen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/ct/agendaDiff.ts`, `server/src/services/kontoAblage.ts`, `shared/ct/personenAblage.ts`, `client/src/pages/Agenda.tsx`, `client/src/components/AgendaFullView.tsx`, `client/src/hooks/useSetlistLiveSync.ts`
- **Automatisiert:** teilweise – `server/src/services/setlistBuilder.test.ts` (Vergleichslogik)
- **Historie:** #143, #161

</details>

### TF-ABLAUF-06 · Hinweis „Ablauf aktualisiert" nennt Neues und Entferntes

**Das brauchst du:** Zugang zu ChurchTools, App mit geöffnetem Ablauf daneben – am besten **auch in der
ChurchTools-Erweiterung**, dort blieb die frühere Animation hängen.

**Das muss passieren:** Unten erscheint ein dunkler Hinweis „Ablauf aktualisiert · 1 neu", darunter
„Entfernt: ~~Titel~~" für den gelöschten Punkt. Nach etwa 6 Sekunden verschwindet er von selbst. Der
neue Punkt trägt das Schildchen **neu** – genauso lange, es verschwindet mit dem Hinweis. Nichts blinkt, nichts zerfällt,
die Seite bleibt bedienbar. Öffnest du den Termin später noch einmal, kommt **derselbe** Hinweis nicht
wieder – auch nicht in der Erweiterung, wenn du dazwischen die ChurchTools-Seite gewechselt hast.

1. Einen Termin in der App öffnen und offen lassen.
2. In ChurchTools einen Punkt **aus der Mitte** löschen und einen neuen Punkt anlegen.
3. In der App warten (bis zu einer Minute) und auf den Ablauf schauen; 6 Sekunden weiter warten.
4. In ChurchTools noch einen Punkt ändern → der Hinweis kommt wieder, jetzt nur mit „1 geändert";
   nur dieser Punkt trägt ein Schildchen, der neue von vorhin nicht mehr.
5. Zu einer anderen ChurchTools-Seite wechseln (Erweiterung) bzw. zurück zu den Terminen, dann den
   Termin wieder öffnen → kein Hinweis, keine Schildchen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `client/src/components/AgendaFullView.tsx`, `client/src/components/AblaufHinweis.tsx`, `client/src/hooks/useKurzerHinweis.ts`, `client/src/utils/ablaufAenderungen.ts`, `client/src/utils/vanishedRows.ts`, `client/src/hooks/useSetlistLiveSync.ts`, `shared/ct/agendaDiff.ts`
- **Automatisiert:** teilweise – `client/src/components/AgendaFullView.test.tsx` (Hinweis, Schildchen, Verschwinden), `client/src/hooks/useMarkSeenAfterShown.test.tsx` (Gesehen-Merken); das Zusammenspiel mit ChurchTools nicht
- **Historie:** #161, #178; 12.10.2026 erst eine Leiste über der Liste (sah aus wie ein Ablaufpunkt), dann Hinweis unten (Variante C) mit Schildchen für den ganzen Besuch, ab v2.34.1 verschwinden die Schildchen mit dem Hinweis. „Gesehen" seit v2.34.0 nach dem Anzeigen statt beim Verlassen.

</details>

### TF-ABLAUF-07 · Änderungen aus ChurchTools erscheinen von selbst

**Das muss passieren:** Die neue Tonart erscheint innerhalb etwa einer Minute **von allein**. Du
sollst nicht wischen, neu laden oder die App wechseln müssen.

1. Einen Termin in der App öffnen und das Gerät liegen lassen.
2. In ChurchTools die Tonart eines Liedes in diesem Ablauf ändern.
3. Das Gerät **nicht anfassen** und auf den Bildschirm schauen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `server/src/services/versionMemo.ts`, `server/src/controllers/setlistController.ts`, `client/src/hooks/useSetlistLiveSync.ts`
- **Automatisiert:** nein – braucht eine echte Änderung und Wartezeit
- **Historie:** #159

</details>

### TF-ABLAUF-08 · Nach dem Liederheft ist die Terminliste sofort aktuell

**Das muss passieren:** Auch nach einer längeren Pause im Liederheft zeigt die Terminliste beim
Zurückwechseln **sofort** den aktuellen Stand – kein alter Titel, keine alte Uhrzeit, kein Warten von
bis zu einer Minute. Kurzes Nachladen ist normal und gewollt.

1. Unten auf **Termine** tippen und sich merken, was beim nächsten Gottesdienst steht.
2. Einen Termin öffnen und ins **Liederheft** wechseln. Dort mindestens **fünf Minuten** bleiben
   (Gerät nicht sperren, App nicht wechseln – sonst greift eine andere Auffrischung).
3. In dieser Zeit in ChurchTools am nächsten Gottesdienst etwas ändern, das man in der Liste sieht –
   z. B. ein Lied hinzufügen.
4. Unten wieder auf **Termine** tippen und **sofort** hinsehen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `client/src/hooks/useServices.ts`, `client/src/App.tsx`
- **Automatisiert:** teilweise – `client/src/hooks/useServices.poll.test.tsx` prüft den Hook; die
  Verdrahtung Tab/Ansicht → Takt in `App.tsx` deckt kein Test ab, genau die ist hier gemeint
- **Historie:** #306 (v2.16.2 pausierte den Takt, ohne beim Zurückkommen nachzuladen – in v2.16.3 behoben)

</details>

### TF-ABLAUF-09 · Ablauf abschließen und wieder öffnen

**Das brauchst du:** Ein Konto mit dem Recht, Abläufe zu bearbeiten, und einen Termin, dessen Ablauf du
kurz sperren darfst.

**Das muss passieren:** Abschließen und Öffnen gehen in der App. Ist der Ablauf abgeschlossen, sagt die
App das – nicht mehr „Keine Berechtigung".

1. Den Ablauf öffnen – **ohne** auf Bearbeiten zu tippen.
2. Oben das **⋯-Menü** antippen → letzter Punkt **Ablauf abschließen …** → Rückfrage „Ablauf abschließen?" →
   **Abschließen** (seit 04.12.2026 schon in der Ansicht, im Bearbeiten steht er zusätzlich; vorher nur dort).
3. Oben steht jetzt an der Stelle von „Bearbeiten“ der Knopf **Öffnen** mit dem **offenen Schloss** („Ablauf öffnen"),
   „Bearbeiten“ fehlt; es gibt keinen Kasten über dem Ablauf, und im ⋯-Menü fehlt „Ablauf abschließen …". In ChurchTools
   ist der Ablauf ebenfalls abgeschlossen.
4. Gegenprobe ohne Recht (Konto ohne „Ablauf bearbeiten“): kein Punkt im ⋯, kein „Öffnen“.
5. **Öffnen** antippen (ohne Rückfrage) → der Knopf ist weg, „Bearbeiten“ ist wieder da, im ⋯-Menü steht wieder
   „Ablauf abschließen …“.
6. Dasselbe im **Dienstplaner** (Termin-Ansicht): ⋯ → „Ablauf abschließen …“, danach Schloss am Titel und „Öffnen“ statt
   „Bearbeiten“.
7. Gegenprobe von außen: In ChurchTools den Ablauf abschließen, in der App (noch im Bearbeiten) einen
   Punkt löschen → statt „Keine Berechtigung" erscheint die Meldung „abgeschlossen", und kurz danach
   oben der Knopf „Öffnen“ (neben „Fertig“). Jetzt einen Punkt antippen, einen ziehen und das **Plus** antippen →
   jedes Mal erscheint unten „Dieser Ablauf ist in ChurchTools abgeschlossen. Zum Ändern oben „Öffnen“ antippen." –
   es öffnet sich kein Fenster, der gezogene Punkt springt zurück.
8. Außerhalb des Bearbeitens zeigt die Ansicht bewusst keinen Hinweis (nur Schloss und „Öffnen“).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/schreibKern.ts`, `shared/ct/setlistKern.ts`, `client/src/pages/Setlist.tsx`, `server/src/controllers/setlistController.ts`
- **Automatisiert:** teilweise – `server/src/services/ablaufAbschluss.test.ts`, `client/src/pages/Setlist.abschluss.test.tsx`, `client/src/services/ctSchreiben.test.ts`; von Hand bleibt echtes ChurchTools
- **Historie:** Alwin 09.10.2026; seit 13.10.2026 ohne Kasten, Öffnen als Knopf oben rechts (Alwin)

</details>

### TF-ABLAUF-10 · Löschen und Verschieben lassen sich rückgängig machen

**Das brauchst du:** Recht „Ablauf bearbeiten", einen Ablauf, in dem ein Punkt **Zuständige**, eine
**Notiz** und eine **Dienstgruppen-Notiz** hat (in ChurchTools eintragen).

**Das muss passieren:** Nach dem Löschen steht unten „„Titel" gelöscht · Rückgängig". Ein Tipp holt den
Punkt **an dieselbe Stelle** zurück – mit Dauer, Notiz, Zuständigen und Dienstgruppen-Notiz. Nach dem
Verschieben gilt dasselbe für die alte Reihenfolge. Nach etwa 8 Sekunden oder mit „Fertig" verschwindet
das Angebot. Wird ein Punkt **vor dem Gottesdienstbeginn** gelöscht, rutscht der erste Punkt des
Gottesdienstes **nicht** in den Vorlauf (der Balken „Beginn" bleibt, wo er hingehört).

1. Ablauf öffnen, „Ablauf bearbeiten" tippen.
2. Den vorbereiteten Punkt antippen → „Eintrag löschen" → „Löschen".
3. Unten auf **Rückgängig** tippen; in ChurchTools nachsehen, ob alles wieder da ist.
4. Einen Punkt am Griff verschieben, dann **Rückgängig**.
5. Einen Punkt aus dem Vorlauf löschen und auf den Balken „Beginn" achten; danach Rückgängig.
6. Mit **zwei** Punkten im Vorlauf den **ersten** löschen und Rückgängig: Beide stehen wieder vor dem Balken „Beginn"
   (#700 – vorher fiel der zweite aus dem Vorlauf).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/ct/schreibKern.ts`, `shared/ct/agendaPayload.ts`, `client/src/pages/Setlist.tsx`, `ui/bedienung/useRueckgaengig.ts`, `client/src/components/Toast.tsx`, `server/src/controllers/setlistController.ts`
- **Automatisiert:** teilweise – `server/src/services/ablaufRueckgaengig.test.ts`, `client/src/pages/Setlist.rueckgaengig.test.tsx`, `ui/bedienung/useRueckgaengig.test.ts`, `e2e/ablauf-rueckgaengig.spec.ts`; gegen echtes ChurchTools nur von Hand
- **Historie:** 12.10.2026 (Alwin). Nicht zurück kommt eine in ChurchTools ausgeblendete Uhrzeit – die Schnittstelle kennt das Feld nicht. #700 (23.10.2026): der erste/mittlere Vorlauf-Punkt zurück schob die übrigen aus dem Vorlauf.

</details>

### TF-ABLAUF-11 · Ablauf direkt in der App anlegen

**Das brauchst du:** Recht „Ablauf bearbeiten" für einen Kalender, in ChurchTools mindestens eine
**Ablauf-Vorlage** und kommende Veranstaltungen **ohne Ablauf** in diesem Kalender. **Nur in der Test-Instanz**
(Erweiterung oder lokaler Server): Staging hängt am echten ChurchTools und würde dort echte Abläufe anlegen.

**Das muss passieren:** Mit „auch ohne Ablauf“ im Filter stehen die Veranstaltungen ohne Ablauf aus diesem Kalender
mit grauer Datumskachel in der Terminliste, rechts das leise gestrichelte Feld „+ Ablauf anlegen" (seit B8; ohne das Recht
steht dort statt dessen das Etikett „Kein Ablauf") – alle, ein Suchwort gibt es nicht mehr. Im Fenster ist die erste Vorlage vorausgewählt (die des eigenen Kalenders zuerst). Nach „Anlegen" öffnet
sich der neue Ablauf mit den Punkten der Vorlage; in der Liste steht der Termin danach als normaler Termin – nur
einmal.

1. **Termine → Filter**: beim Kalender das eingerückte Häkchen **auch ohne Ablauf** setzen.
2. Die Veranstaltungen ohne Ablauf aus dem Kalender stehen da (z. B. auch ein Gebetsabend im selben Kalender).
3. Zeile antippen → Vorlage gewählt lassen → **Anlegen**. Der Ablauf öffnet sich; in ChurchTools nachsehen.
4. Für einen weiteren Termin **Wie eine frühere** wählen: Der Ablauf des letzten Sonntags kommt samt
   Liedern und Balken „Beginn" mit.
5. Für einen dritten **Leer**: ein leerer Ablauf, Punkte über das Plus hinzufügen.
6. Ohne Recht „Ablauf bearbeiten" **für diesen Kalender** (anderes Konto): Der Filter bietet dort kein „auch ohne
   Ablauf“ an, die Termine ohne Ablauf erscheinen nicht. Ein Termin mit Ablauf, dessen **Admin** das Konto ist, lässt
   sich trotzdem bearbeiten (#635).
7. **Filter** → beim Kalender das Häkchen selbst wegnehmen: Alle Termine des Kalenders verschwinden, auch die mit
   Ablauf; am Knopf steht „1“. App neu laden: Die Wahl ist noch da (auf dem Gerät gemerkt).
8. **Einstellungen**: Die Zeile „Termine ohne Ablauf“ gibt es in der Verwaltung nicht mehr.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/ablaufAnlegen.ts`, `shared/ct/ablaufRecht.ts`, `client/src/pages/Agenda.tsx`, `client/src/components/AblaufAnlegenFenster.tsx`, `ui/ablauf/AblaufAnlegenFenster.tsx`, `client/src/utils/kalenderFilter.ts`, `client/src/hooks/useTerminFilter.ts`, `ui/bedienung/FilterKnopf.tsx`, `shared/ct/ablaufVorschlaege.ts`, `server/src/controllers/setlistController.ts`
- **Automatisiert:** teilweise – `shared/ct/ablaufAnlegen.test.ts`, `client/src/components/AblaufAnlegenFenster.test.tsx`, `client/src/pages/Agenda.ohneAblauf.test.tsx` (auch: Recht je Termin, #635; Filter), `client/src/utils/kalenderFilter.test.ts`, `server/src/controllers/setlistController.ohneAblauf.test.ts`, `shared/ct/ablaufVorschlaege.test.ts`, `e2e/ablauf-anlegen.spec.ts`; gegen echtes ChurchTools nur von Hand
- **Historie:** 13.10.2026 (Alwin). Gemessen: `PUT /events/{id}/agenda` mit `template_id` / `event_id` / ohne legt an; auf einen vorhandenen Ablauf antwortet es 200 und ändert nichts – die App liest trotzdem vorher nach. 05.11.2026: Kalender je Person im Filter der Terminliste statt Verwaltung, Suchwort weg (Alwin: Frauentreff).

</details>

### TF-ABLAUF-12 · Der Ablauf sieht aus wie in der ChurchTools-App

**Das brauchst du:** Einen Test-Termin mit Vorlauf (z. B. Soundcheck), einer Überschrift, einem Lied mit Arrangement
(Tonart, Tempo) und Zuständigen – mindestens drei Personen bei einem Punkt, eine davon mit Foto in ChurchTools.

**Das muss passieren:** Musik-App und Dienstplaner zeigen den Ablauf gleich: eine Liste mit feinen Linien (keine
Karten), links die Uhrzeit fett und die Dauer klein darunter, der Titel fett, die Zuständigen grau darunter (offene
Dienste rot mit „?“), rechts runde Kreise – im Dienstplaner Foto oder Kürzel, in der Musik-App nur Kürzel (seit
02.11.2026), ab drei Personen „+N“. Die Kreise antippen → direkt am Knopf klappt „Zuständig · …“ auf, mit allen Personen und ihrem Dienst,
offene Dienste rot „offen“. Überschriften und „Beginn“ stehen
als graue Balken, das Lied mit blauem Streifen und einer Lied-Karte (Liedname, Tonart · Tempo · Autor).

1. Termin in der Musik-App öffnen: Ansicht wie beschrieben; die **Lied-Karte** antippen öffnet das Blatt (ein Tipp auf den
   Punkt daneben öffnet die Einzelansicht, TF-ABLAUF-43), die Kreise daneben
   klappen die Zuständigen am Knopf auf (nicht das Blatt) – unten am Bildschirm nach oben; Scrollen, Escape oder ein
   Tipp daneben schließen. Beim Drüberfahren färben sich nur die Kreise blau. Kein leerer Kreis, auch bei Personen mit
   Foto.
2. Denselben Termin im Dienstplaner öffnen: dieselbe Liste; die Lied-Karte nennt auch den Autor.
3. **Bearbeiten**: Griff links, Uhrzeit und Dauer wie in der Ansicht, in Musik-App **und** Dienstplaner kein Stift mehr (die Zeile
   antippen öffnet das Fenster; im Dienstplaner seit 21.11.2026, B8); ein weggelassener Punkt bleibt blass.
4. Dunkelmodus in ChurchTools einschalten: alles lesbar, Kreise und Balken passen sich an.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/ablauf/AblaufListe.tsx`, `ui/ablauf/AblaufTeile.tsx`, `ui/ablauf/ZustaendigeListe.tsx`, `ui/ablauf/AgendaSortableRow.tsx`, `shared/ct/agendaFormat.ts`, `shared/ct/ablaufZeile.ts`, `dienstplaner/src/TerminAnsicht.tsx`, `dienstplaner/src/ladeBeiwerk.ts`, `client/src/components/AgendaFullView.tsx`
- **Automatisiert:** ja – `ui/ablauf/AblaufListe.test.tsx` (Dauer, Lied-Karte, Kreise, Foto nur mit `fotos`, Ersatz bei kaputtem Foto, Zuständige am Knopf an `body` samt Aufklappen nach oben und Schließen beim Scrollen, Lied und Kreise getrennt, Balken), `ui/ablauf/useAblaufBearbeiten.test.tsx` (blass im Bearbeiten), `shared/ct/agendaFormat.test.ts` (Kürzel, Foto, Dienst), `dienstplaner/src/TerminAnsicht.test.tsx` (Autor per Sammelabfrage, Fehlschlag, Foto in ChurchTools), `client/src/components/AgendaFullView.test.tsx` (nur Kürzel auf dem eigenen Server); von Hand bleibt der Blick auf echte Fotos
- **Historie:** #710 (23.10.2026, Entwurf `e6-optik-entwurf.html`, gemessen E6-O0)

</details>

### TF-ABLAUF-13 · „Ablauf zeigen“ im Vollbild

**Das brauchst du:** Einen Test-Termin mit Ablauf (Vorlauf, Überschrift, ein Punkt mit Info für Technik), einen Rechner
und ein Handy.

**Das muss passieren:** Der Ablauf steht ruhig und groß da – Uhr, Titel, alle Punkte mit Zeit, Dauer, Zuständigen und
den Infos der unter „Spalten wählen“ gewählten Gruppen. Nichts lässt sich verstellen, der Bildschirm bleibt an.

1. Dienstplaner → Termin öffnen → im Ablauf **⋯ → „Ablauf zeigen“** (seit B8; vorher ein eigener Knopf) → die Anzeige deckt alles ab: links die Uhr (läuft mit) und
   der heutige Tag, rechts Titel und „Beginn … · Ende … · Dauer …“ (Ende = wann der letzte Punkt vorbei ist, Dauer ab Beginn); ein anderer Tag als
   heute steht vorne dabei.
2. Ohne Haken unter „Spalten wählen“: keine Infos. Mit **Technik** angehakt: „Technik: …“ unter dem Punkt.
3. Weggelassene Punkte fehlen, „Beginn“ steht nach dem Vorlauf, Überschriften als Band.
4. Fenster verkleinern → die Schrift wird kleiner, bis alles passt; ganz klein wird gescrollt statt weiter verkleinert.
5. **Vollbild** (oder Taste F) → Vollbild; **Esc** beendet es. Noch einmal **Esc** oder **Schließen** → zurück im Termin.
6. Am iPhone: kein „Vollbild“-Knopf, nur „Schließen“; Handy drehen → die Anzeige bleibt offen und passt sich an. Der
   Bildschirm geht nicht aus.
7. Dunkelmodus in ChurchTools: die Anzeige ist dunkel. **Bearbeiten**: der Eintrag „Ablauf zeigen“ im ⋯-Menü ist weg.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/AblaufAnzeige.tsx`, `dienstplaner/src/TerminAblauf.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `ui/bedienung/useVollbild.ts`, `ui/bedienung/useWakeLock.ts`, `ui/erweiterung/ErweiterungsSeite.tsx`, `shared/ct/datum.ts`
- **Automatisiert:** ja – `dienstplaner/src/AblaufAnzeige.test.tsx` (Inhalt, Infos, Einpassen, Vollbild, Esc, Bildschirm wach), `dienstplaner/src/TerminAnsicht.test.tsx` (Knopf, nicht beim Bearbeiten), `ui/erweiterung/ErweiterungsRahmen.test.tsx` (bleibt beim Drehen offen); von Hand bleibt der Blick auf echten Geräten
- **Historie:** E6b-1 (30.10.2026, Entwurf `e6b-anzeige.html` abgenommen)

</details>

### TF-ABLAUF-14 · „Live“ folgt der Live-Agenda von ChurchTools

**Das brauchst du:** Einen Test-Termin **heute** mit abgeschlossenem Ablauf (ein Punkt mit Info für Technik, ein Punkt
weggelassen), daneben in ChurchTools die „Live-Agenda“ desselben Termins (Ablaufpläne → „Live-Agenda ansehen“) mit
einer Person, die dort steuern darf.

**Das muss passieren:** „Live“ im Dienstplaner zeigt immer denselben Stand wie die Live-Agenda von ChurchTools – Jetzt,
Dann, Restzeit, Abweichung – und folgt jedem Weiterschalten nach spätestens 2,5 Sekunden.

1. Dienstplaner → Termin öffnen → oben **„Live“** (Uhr-Symbol). Noch nicht gestartet: „Jetzt · nach Plan“ zeigt den
   Punkt, der laut Uhr dran ist (mit der Betriebsart „Immer nach der Uhr“ und dem Satz „Noch nicht gestartet – „Jetzt“ folgt der Uhr.“;
   die Standard-Betriebsart „bis Beginn“ siehe TF-ABLAUF-45)
2. In ChurchTools **›** → nach spätestens 2,5 s steht derselbe Punkt unter „Jetzt“, der Kreis zählt die Restzeit herunter,
   in der Liste ist er hervorgehoben, die Punkte davor haben einen Haken. Im Kopf leuchtet „Live“ rot.
3. Die Notiz des Punkts steht unter „Jetzt“ wie in ChurchTools. Infos: siehe TF-ABLAUF-44 (nur die der eigenen Dienstgruppen).
   Am Handy steht „Musik-App“ im Kopf des Ablaufs nur als Symbol.
4. In ChurchTools **+** → die Restzeit springt eine Minute höher; **−** eine niedriger.
5. Zeit ablaufen lassen → der Kreis wird rot, „−0:…“ (Minus, wie beim Zeitkonto) und „über der Zeit“.
6. Das **Zeitkonto** (rechts unter dem Kreis, ersetzt „Gesamt“) zeigt, wie viel Zeit gespart oder verloren ist – siehe TF-ABLAUF-46.
   Steht vor dem Punkt ein weggelassener, rechnet ChurchTools dessen Dauer mit – der Dienstplaner nimmt die Zeit aus dem Ablauf.
7. Der weggelassene Punkt steht durchgestrichen in der Liste.
8. **Schließen** → zurück im Termin: der Knopf „Live“ hat jetzt einen roten Punkt. Ein anderer Tag: Knopf ohne Punkt.
9. WLAN kurz aus → „Keine Verbindung – Stand von … Uhr. Wird wieder versucht.“, Jetzt bleibt stehen; WLAN an → weiter.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/useLive.ts`, `dienstplaner/src/TerminAblauf.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `shared/ct/liveAgenda.ts`
- **Automatisiert:** ja – `dienstplaner/src/LiveAnsicht.test.tsx` (Lage, Takt, Uhrabgleich, Fehler, Sichtbarkeit, mit Fake-Timern), `dienstplaner/src/TerminAnsicht.test.tsx` (Knopf, roter Punkt nur am Tag), `shared/ct/liveAgenda.test.ts` (Kern); von Hand bleibt der Vergleich mit der echten Live-Agenda
- **Historie:** E6b-2 L2 (02.11.2026, Entwurf `e6b-2-live.html` Variante A)

</details>

### TF-ABLAUF-15 · „Live“ steuern

**Das brauchst du:** Einen Test-Termin mit Ablauf, an dem du in einem Dienst mit „Live-Agenda steuern“ (Stammdaten →
Dienste) eingeteilt bist; daneben die „Live-Agenda“ von ChurchTools desselben Termins. Eine zweite Person ohne dieses
Recht.

**Das muss passieren:** Wer steuern darf, schaltet im Dienstplaner – ChurchTools und alle anderen folgen. Wer nicht
darf, sieht keine Knöpfe.

1. Dienstplaner → Termin → **„Live“**. Noch nicht gestartet: nur **„Starten“**. Antippen → der erste Punkt steht sofort
   unter „Jetzt“; die Live-Agenda von ChurchTools zeigt ihn nach spätestens 2,5 s.
2. **Weiter** → nächster Punkt; Lieder ohne Dauer und weggelassene Punkte werden übersprungen. **Zurück** → voriger.
3. **+ 1 Min** / **− 1 Min** (Mitte der Leiste unten) → die Restzeit ändert sich um eine Minute, der Punkt bleibt.
4. In ChurchTools **›** → der Dienstplaner folgt. Beide Seiten können abwechselnd schalten.
5. Nach dem letzten Punkt: „Ablauf vorbei“, **Weiter** gesperrt, **Zurück** geht.
6. Ablauf in ChurchTools wieder öffnen, einen Punkt **vor** dem aktuellen löschen, dann im Dienstplaner **+ 1 Min** →
   derselbe Punkt bleibt „Jetzt“ (die Stelle wird nachgezogen).
7. Mit der zweiten Person: „Live“ zeigt keine Knöpfe.
8. Die Knöpfe stehen als **Leiste unten** (siehe TF-ABLAUF-44), nicht mehr unter dem Kreis; am Handy dieselbe Leiste über dem Home-Strich.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/useLive.ts`, `dienstplaner/src/TerminAblauf.tsx`, `shared/dienstplan/plan.ts`, `shared/ct/liveAgenda.ts`
- **Automatisiert:** ja – `dienstplaner/src/LiveAnsicht.test.tsx` (Starten, Weiter/Zurück, ±1, Ende, Nachziehen, Fehler, Sperren, alte Abfrage verworfen), `dienstplaner/src/TerminAnsicht.test.tsx` (Recht kommt an), `shared/dienstplan/plan.test.ts` (Recht je Termin); von Hand bleibt das Schalten gegen die echte Live-Agenda
- **Historie:** E6b-2 L3 (02.11.2026)

</details>

### TF-ABLAUF-44 · „Live“: Liste, Leiste unten und eigene Infos

**Das brauchst du:** Einen Test-Termin mit Ablauf, der Soundcheck/Countdown **vor Beginn**, eine Überschrift, einen Punkt mit
langem Liedtitel und mehrere Zuständige mit langen Namen enthält; Infos für zwei Dienstgruppen (z. B. Technik und Musik) an
verschiedenen Punkten. Du bist am Termin nur in **einem** der beiden Dienste eingeteilt (und darfst dort steuern). Eine zweite
Person, die an dem Termin **nirgends** eingeteilt ist.

**Das muss passieren:** Die Liste überlappt nie (Titel hat Vorrang, Namen brechen um); Überschriften und „Beginn“ sind zu
sehen; Weiter/Zurück stehen unten; du siehst nur die Infos deiner Dienstgruppe.

1. **„Live“** öffnen, bei Breite 1280, 900 und am Handy: lange Titel und Namen stehen **neben- bzw. untereinander, nie
   übereinander**; nichts läuft aus dem Bild. Ab iPad-Breite ist die Liste eine Tabelle (Eintrag und Zuständig in eigenen
   Spalten, TF-ABLAUF-58), am Handy stehen die Namen unter dem Titel.
2. Die **Überschriften** des Ablaufs stehen als leise Bänder in der Liste; zwischen dem letzten Punkt vor Beginn und dem ersten
   danach steht eine **blaue Linie „Beginn 10:00“**. Die Stelle (nach „Starten“ und „Weiter“) stimmt weiter mit der
   Live-Agenda von ChurchTools überein.
3. Unten steht die Leiste: links **‹ ZURÜCK** mit dem Titel des vorigen Punkts, in der Mitte **− 1 Min / + 1 Min** (nur wenn
   Live läuft), rechts **WEITER ›** blau gefüllt mit dem Titel des nächsten Punkts (am letzten Punkt „Ende“). Vor dem Start nur
   **Starten**. Am Handy: dieselbe Leiste über dem Home-Strich, lange Titel enden mit „…“. Neben (quer) bzw. über (hochkant,
   Handy) der Liste stehen nur Kreis, Zeitkonto und Ende (TF-ABLAUF-46, TF-ABLAUF-58).
4. **Infos:** Unter „Jetzt“ stehen nur die Infos der Dienstgruppe, in der du eingeteilt bist, und bei jedem Punkt mit Info – am
   Handy klein darunter, am iPad in der Spalte der Dienstgruppe –, auch beim laufenden, nicht bei erledigten. Die Infos der
   anderen Gruppe stehen nirgends.
5. Mit der zweiten Person (nirgends eingeteilt): es gilt wie bisher die Auswahl unter „Spalten“.
6. Die Restzeit im Kreis zeigt bei überzogener Zeit „−0:45“ (Minus), nicht „+0:45“.
7. Ohne Steuer-Recht: keine Leiste unten, die Liste sonst wie oben.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/LiveAnsicht.module.scss`, `dienstplaner/src/TerminAblauf.tsx`, `shared/ct/liveAgenda.ts`, `shared/dienstplan/plan.ts`, `ui/ablauf/NachbarKnopf.tsx`
- **Automatisiert:** ja – `dienstplaner/src/LiveAnsicht.test.tsx` (Bänder, Beginn-Linie, Zählung, Leiste, Infos), `dienstplaner/src/TerminAnsicht.test.tsx` (Infos der eigenen Dienstgruppe), `shared/ct/liveAgenda.test.ts` (`eigeneDienstgruppen`, `liveInfoGruppen`, `restText`), `shared/dienstplan/plan.test.ts`, `ui/design/liveListeUeberlauf.test.ts` (Raster/Umbruch/Leiste als Quelltext); von Hand bleiben das Aussehen bei 1280/900/Handy und der Vergleich mit der echten Live-Agenda
- **Historie:** Live-Ansicht 2, L4-1 (23.11.2026, Entwurf `entwurf/live-2.html`, Bauplan Dienstplaner „Wunsch 22.11.2026“)

</details>

### TF-ABLAUF-45 · „Live“: Betriebsart in den Einstellungen

**Das brauchst du:** Einen Test-Termin, der in 3–5 Minuten beginnt, mit **Vorlauf** (Soundcheck, Countdown vor Beginn) und danach
mindestens zwei Punkten; du bist dort in einem Dienst mit „Live-Agenda steuern“ eingeteilt und **Planer**. Eine zweite Person
**ohne** Planer-Recht. In ChurchTools hat die Ablage „Einstellungen“ des Dienstplaners für Planer „Daten anlegen, ändern“ und für
alle „Daten sehen“ (`docs/betrieb/DIENSTPLANER.md`, „Einstellungen für alle“).

**Das muss passieren:** Die Betriebsart bestimmt, wie lange „Live“ ohne Klick der Uhr folgt; Planer stellen sie für alle ein.

1. Dienstplaner → ganz rechts der Reiter **„Einstellungen“** (am Handy unten rechts) → die Übersicht (Adresse `#/einstellungen`) → Zeile **„Live-Ansicht“** (Block „Für alle“, Adresse `#/einstellungen/live`) als Karte mit drei
   Möglichkeiten und je einer kurzen Unterzeile; die längeren Sätze („Gilt für alle.“, wer weiterklicken darf, was jede Art genau tut) stehen unter „Wie funktioniert das?“; vorgewählt (noch nie gespeichert) ist **„Bis Beginn nach der Uhr, ab Beginn klicken“**.
2. **Standard, vor Beginn:** „Live“ öffnen → „Jetzt · nach Plan“ läuft durch Soundcheck und Countdown; unter „Jetzt“ steht „Bis Beginn folgt
   „Jetzt“ der Uhr. Ab 10:00 geht es weiter, wenn jemand „Weiter“ drückt.“ Unten **‹ ZURÜCK / WEITER ›** (Titel von Vorgänger und Nachfolger).
3. **Standard, ab Beginn ohne Klick:** Die Ansicht bleibt am letzten Punkt vor Beginn stehen, das Etikett heißt **„Wartet auf „Weiter““**, die
   Restzeit läuft **rot ins Minus** („−0:45 über der Zeit“), das Zeitkonto ebenso. Auf einem zweiten Gerät steht dasselbe.
4. **WEITER** drücken → der Punkt **nach** dem gezeigten läuft (die Begrüßung), nicht der erste; ChurchTools-Live-Agenda folgt.
5. Einstellung auf **„Immer nach der Uhr“** → in der Leiste unten **Speichern** (die Seite bleibt offen, die Leiste verschwindet). Ein offenes „Live“ folgt nach höchstens 30 s: es läuft jetzt auch nach Beginn
   weiter durch den Ablauf, vor dem Start nur **Starten**, kein Zeitkonto.
6. **„Von Anfang an klicken“** → „Live“ zeigt „Wartet auf „Starten““ und „Noch nicht begonnen“, nichts läuft von selbst; **Starten** beginnt beim
   ersten Punkt (auch vor Beginn).
7. Mit der Person **ohne** Planer-Recht: Reiter „Einstellungen“ → „Live-Ansicht“ öffnet die Unterseite, die Auswahl ist **gesperrt**, „Ändern dürfen nur Planer.“ steht offen darunter, keine
   Leiste und kein „Speichern“.
8. Zwei Planer gleichzeitig: Der zweite beim Speichern bekommt „… hat das inzwischen geändert – nichts überschrieben“ und sieht den neuen Stand.
9. Netz weg (WLAN aus) beim Öffnen der Einstellungen: Hinweis „… konnte nicht gelesen werden“, Auswahl gesperrt, **Nochmal versuchen**; ein
   offenes „Live“ behält seine Betriebsart.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `dienstplaner/src/EinstellungenSeite.tsx`, `dienstplaner/src/useBetriebsart.ts`, `dienstplaner/src/ladeEinstellungen.ts`, `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/App.tsx`, `shared/dienstplan/liveEinstellungen.ts`, `shared/ct/liveAgenda.ts`
- **Automatisiert:** ja – `shared/ct/liveAgenda.test.ts` (alle drei Betriebsarten, Grenze, „wartet“, „Weiter“ vom gezeigten Punkt), `shared/dienstplan/liveEinstellungen.test.ts` (Validierung, Lesen/Speichern, Fehlerzweige vorübergehend/403/401, Konflikt, nicht angekommen), `dienstplaner/src/EinstellungenSeite.test.tsx`, `dienstplaner/src/LiveAnsicht.test.tsx` (Block „Betriebsart und Zeitkonto“, Lesefehler ändert nichts), `dienstplaner/src/App.test.tsx` (Reiter zuletzt, Planer/Nicht-Planer); von Hand bleiben Rechte an der Ablage in ChurchTools, zwei Geräte und das Aussehen
- **Historie:** Live-Ansicht 2, L4-2 (23.11.2026, Entwurf `entwurf/live-2.html` Abschnitte 1–2 und 8, Entscheidungen A3/A4, T2)

</details>

### TF-ABLAUF-46 · „Live“: Zeitkonto

**Das brauchst du:** Einen Test-Termin heute mit Ablauf (mehrere Punkte à 2–5 Minuten), du darfst steuern. In ChurchTools daneben die
Live-Agenda desselben Termins.

**Das muss passieren:** Rechts unter dem Kreis steht das **Zeitkonto**: sekundengenau und laufend – **„+0:20“ grün = gespart**,
**„−2:10“ rot = Rückstand**. Es gilt gegen den **ursprünglichen** Plan; „− 1 / + 1 Min“ ändert nur den Kreis.

1. Live starten (oder Betriebsart „bis Beginn“ und vor Beginn warten): Das Zeitkonto steht auf **±0:00 im Plan**.
2. Einen Punkt früher weiterklicken, als er dauern sollte (z. B. 20 Sekunden früher) → nach dem Klick **+0:20 gespart** (grün). Es bleibt, solange
   der neue Punkt in seiner Zeit läuft.
3. Einen Punkt **überziehen** lassen → in dem Moment, in dem die Restzeit ins Minus läuft, sinkt das Zeitkonto **sofort mit** (jede Sekunde
   ein Stück), nicht erst beim nächsten Klick; es wird rot („−0:12 Rückstand“).
4. **+ 1 Min** drücken → die Restzeit im Kreis springt um eine Minute, das **Zeitkonto bleibt gleich**.
5. Zu spät beginnen (erster Klick nach dem geplanten Beginn) → das Zeitkonto zeigt den Rückstand schon ab dem ersten Punkt.
6. Nach dem letzten Punkt: „Ablauf vorbei“, das Zeitkonto zeigt den **Endstand** (Plan-Ende minus Zeit des letzten Klicks).
7. Mit der Betriebsart „Immer nach der Uhr“ ist vor dem Start **kein** Zeitkonto zu sehen (nichts zu verbuchen).
8. Auf zwei Geräten steht überall **dieselbe Zahl** (alle rechnen in der Uhr von ChurchTools).
9. **Demo** (`npm run dev -w dienstplaner`, `…/?demo`): Termin „Gottesdienst (Live-Probe)“ → „Live“: Das Konto steht auf ±0:00 oder im
   Minus – nie „+5689 Minuten“ wie beim alten „Gesamt … früher“ für einen Termin in der Zukunft.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/ct/liveAgenda.ts`, `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/LiveAnsicht.module.scss`, `dienstplaner/src/demo.ts`
- **Automatisiert:** ja – `shared/ct/liveAgenda.test.ts` (Block „Zeitkonto“: pünktlich, früh, spät, überzogen sekündlich, `addseconds` ohne Wirkung, Endstand, ohne Plan-Zeit, „kontoText“ mit Minus U+2212), `dienstplaner/src/LiveAnsicht.test.tsx` (Anzeige, laufend mit Fake-Timern, grün/rot, ±1 Min ändert nur den Kreis); von Hand bleiben der Vergleich auf zwei Geräten und das Aussehen
- **Historie:** Live-Ansicht 2, L4-2 (23.11.2026, Entscheidungen A5/A13, T3/T8)

</details>

### TF-ABLAUF-47 · „Live“: Plus/Minus je Punkt, „Ende voraussichtlich“ und „Warum“

**Das brauchst du:** Einen Test-Termin heute mit Ablauf (mehrere Punkte à 2–5 Minuten); du darfst steuern. Eine zweite Person,
die den Ablauf sehen, aber **nicht** steuern darf. In ChurchTools hat die Ablage **„Live-Verlauf“** des Dienstplaners (legt die App
beim ersten Wechsel selbst an, wenn du Kategorien anlegen darfst) für alle mit Ablauf **Daten sehen** und für alle, die steuern
dürfen, **Daten anlegen, ändern** (`docs/betrieb/DIENSTPLANER.md`, Rechte-Tabelle).

**Das muss passieren:** Jeder erledigte Punkt zeigt rechts sein **±** (geplante minus gelaufene Dauer, **grün +** = schneller,
**rot −** = überzogen). Unter Kreis und Zeitkonto steht **„Ende voraussichtlich hh:mm“** (Plan-Ende minus Zeitkonto, „wenn der Rest
nach Plan läuft“) und darunter **„Warum“** mit den drei Punkten, die am meisten abweichen.

1. Live starten, einen Punkt **früher** weiterklicken (z. B. 40 Sekunden) → der erledigte Punkt zeigt **+0:40** (grün), das Zeitkonto
   **+0:40 gespart**, „Ende voraussichtlich“ steht **eine Minute früher** als der Plan (auf die Minute gerundet), „Warum“ nennt den Punkt.
2. Einen Punkt **überziehen** lassen und weiterklicken → **−…** in Rot am Punkt, „Ende voraussichtlich“ später und **rot**; „Warum“ ordnet
   nach Betrag (Plus und Minus gemischt), höchstens drei. Zieht der **laufende** Punkt gerade über, steht er schon im „Warum“ (aber noch ohne ± in der Liste).
3. **+1 Min** drücken → ± und Prognose bleiben unverändert (sie rechnen gegen den ursprünglichen Plan).
4. Dieselbe Ansicht auf dem Gerät der zweiten Person (nur Folgen): **dieselben ±, dieselbe Prognose** – und es wird nichts geschrieben.
5. Eine Person **ohne** Recht, den Live-Verlauf zu sehen: ± und „Warum“ fehlen **leise** (keine Fehlermeldung), Kreis, Zeitkonto und Liste laufen wie sonst.
6. **Nachtragen:** In der **ChurchTools-App** (oder im Web) einen Punkt weiterschalten, während der Dienstplaner offen ist → nach
   ca. 10 Sekunden steht das ± des erledigten Punkts auch hier. Der Wechsel steht **einmal** im Verlauf, auch wenn zwei Geräte offen sind.
7. **Handy (375 px):** „Ende voraussichtlich“ und „Warum“ stehen unter Kreis und Zeitkonto, nichts läuft aus dem Bild; das ± steht am
   rechten Rand der ersten Zeile des Punkts.
8. **Demo** (`npm run dev -w dienstplaner`, `…/?demo`): „Gottesdienst (Live-Probe)“ → „Live“ → ein paar Mal **Weiter**: ±, Prognose und „Warum“ erscheinen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/ct/liveVerlauf.ts`, `shared/dienstplan/liveVerlaufSpeicher.ts`, `dienstplaner/src/useVerlauf.ts`, `dienstplaner/src/ladeVerlauf.ts`, `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/LiveAnsicht.module.scss`, `dienstplaner/src/demo.ts`
- **Automatisiert:** ja – `shared/ct/liveVerlauf.test.ts` (Zusammenführen ohne Doppel, ±, „Warum“, Prognose, Nachtragen), `shared/dienstplan/liveVerlaufSpeicher.test.ts` (Lesen/Schreiben, zwei Geräte, Fehlerzweige vorübergehend/403/401/verschluckt, zu groß), `dienstplaner/src/LiveAnsicht.verlauf.test.tsx` (Anzeige, Nachtragen mit Fake-Timern, ohne Recht/ohne Verlauf, überschrieben von einem anderen Gerät); von Hand bleiben die Rechte an der Ablage in ChurchTools, zwei Geräte und das Aussehen
- **Historie:** Live-Ansicht 2, L4-3 (23.11.2026, Entwurf `entwurf/live-2.html` Abschnitt 3/3b, Entscheidungen A14, T4/T8)

</details>

### TF-ABLAUF-48 · „Live“: Fehlklick zählt nicht

**Das brauchst du:** Wie TF-ABLAUF-47; dazu in ChurchTools die **Live-Agenda desselben Termins** (CT-App oder CT-Web) auf einem zweiten Gerät.

**Das muss passieren:** Kommt man auf einen Punkt zurück und war **alles dazwischen kürzer als 30 Sekunden** dran, läuft der Punkt mit
seiner alten Zeit weiter, als wäre man nie weg gewesen. Die kurzen Stopps zählen nicht als gelaufen. Unten steht etwa 5 Sekunden
**„Zeit läuft weiter – Fehlklick nicht gezählt · Neu starten“**.

1. Punkt A läuft schon eine Minute. **Weiter** (auf B) und nach wenigen Sekunden **Zurück** → A zeigt weiter die **alte Restzeit** (nicht
   wieder die volle Dauer), das **Zeitkonto bleibt gleich**, unten steht der Hinweis und verschwindet nach ca. 5 Sekunden. B bekommt **kein ±**.
2. In der **ChurchTools-Live-Agenda** zeigt der Punkt A **dieselbe Restzeit** (CT bekommt sie über die Zusatzzeit ausgeglichen; dort steht
   dann eine krumme Zusatzzeit). **+1 Min** verlängert A danach um genau eine Minute.
3. **Zurück → Weiter:** auf B, **Zurück** auf A und gleich wieder **Weiter** → B läuft mit seiner alten Zeit weiter (Hinweis wie oben).
4. **Mehrere Schritte:** Weiter, Weiter, Zurück, Zurück innerhalb weniger Sekunden → wieder bei A, alte Zeit.
5. **Neu starten** im Hinweis → der Punkt beginnt **von vorn** (volle Dauer, wie ein normaler Wechsel), der Hinweis ist weg; in der
   ChurchTools-Live-Agenda steht wieder die volle Dauer ohne Zusatzzeit. Auch nach dem nächsten Neuladen bleibt es so.
6. War der Punkt dazwischen **30 Sekunden oder länger** dran → ein normaler Wechsel: kein Hinweis, der Punkt beginnt von vorn.
7. Auf einem zweiten Dienstplaner-Gerät (nur Folgen) zeigt die Restzeit nach ein paar Sekunden dieselbe Zahl; **ohne Steuer-Recht** gibt
   es weder Hinweis noch „Neu starten“.
8. **Demo:** „Gottesdienst (Live-Probe)“ → **Weiter**, gleich **Zurück** → Hinweis mit „Neu starten“.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/ct/liveVerlauf.ts`, `shared/ct/liveAgenda.ts`, `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/useVerlauf.ts`, `dienstplaner/src/demo.ts`
- **Automatisiert:** ja – `shared/ct/liveVerlauf.test.ts` (Fortsetzung bei < 30 s, Grenze 29/30 s, mehrere Schritte, „Neu starten“, `wirksamerStand`, Ausgleich = alte Zusatzzeit − gelaufene Sekunden), `dienstplaner/src/LiveAnsicht.verlauf.test.tsx` (Hinweis 5 s mit Fake-Timern, Restzeit, Ausgleichs-Schreiben, „Neu starten“, Ausgleich scheitert); von Hand bleiben der Vergleich mit der echten CT-Live-Agenda (krumme Zusatzzeit in CT-App/CT-Web) und zwei Geräte
- **Historie:** Live-Ansicht 2, L4-3 (23.11.2026, Entscheidung A19, T9; `addseconds` nimmt Sekunden – gemessen L4-0)

</details>

### TF-ABLAUF-49 · Rückblick nach „Live“

**Das brauchst du:** Einen Test-Termin, in dessen „Live“ du einmal den ganzen Ablauf bis „Ende“ durchgeklickt hast (Recht, die Live-Agenda zu steuern, und die Ablage „Live-Verlauf“); eine zweite Person, die den Ablauf nur sehen darf.

**Das muss passieren:** Unter dem Ablauf steht die Karte **„Rückblick · Live am TT.MM.“** – Beginn und Ende mit ± gegen den Plan, „Am meisten eingeholt“, „Am meisten überzogen“ und die Tabelle **Punkt / Plan / Gelaufen / ± / Ø bisher**, nach den Abschnitten des Ablaufs gegliedert.

1. Live bis **Ende** durchklicken, „Live“ schließen → die Karte erscheint sofort (ohne die Seite neu zu laden). **Vor „Ende“** (Live läuft noch) und ohne jeden Verlauf gibt es **keine** Karte.
2. **Weiter, dann gleich Zurück** (Fehlklick) während des Durchgangs → in „Gelaufen“ steht für den Punkt die volle Zeit, der kurz berührte Punkt steht entweder gar nicht da oder ohne die Sekunden des Fehlklicks.
3. Beginn: ± gegen den **geplanten Beginn des Termins** (Plus = früher, Minus = später); Ende ± gegen das geplante Ende. „Eingeholt“ nennt den Punkt mit dem größten **+**, „Überzogen“ den mit dem größten **−**; steht kein Plus (oder Minus) da, fehlt der Kasten.
4. **Zweite Person (nur ansehen):** sieht dieselbe Karte, aber **kein „⋯“**. **Ohne Leserecht** an der Ablage: keine Karte, keine Fehlermeldung, der Termin ist sonst ganz da.
5. **Handy (375 px):** nichts ist abgeschnitten; je Punkt steht oben Titel, ± und „⋯“, darunter „Plan … Gelaufen … Ø bisher …“; kein seitliches Wischen.
6. **Demo** (`npm run dev -w dienstplaner`, `…/?demo#/termin/108`): Rückblick mit eingeholt/überzogen und einer Zeile „nicht im Schnitt“ (Gebetsgemeinschaft).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/ct/liveRueckblick.ts`, `shared/ct/liveVerlauf.ts`, `shared/dienstplan/liveVerlaufSpeicher.ts`, `dienstplaner/src/Rueckblick.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `dienstplaner/src/demo.ts`
- **Automatisiert:** ja – `shared/ct/liveRueckblick.test.ts` (Ende, Beginn/Ende ±, eingeholt/überzogen, Fehlklick), `dienstplaner/src/Rueckblick.test.tsx` (Karte, Abschnitte, Handy, Spalten), `dienstplaner/src/TerminAnsicht.rueckblick.test.tsx` (unter dem Ablauf, ohne Ende/ohne Verlauf/Lesefehler keine Karte, neu lesen nach „Live“); von Hand bleiben die Rechte an der Ablage in ChurchTools, zwei Geräte und das Aussehen
- **Historie:** Live-Ansicht 2, L4-4 (23.11.2026, Entwurf `entwurf/live-2.html` Abschnitt 6, A6/A18)

</details>

### TF-ABLAUF-50 · Aus dem Schnitt nehmen

**Das brauchst du:** Wie TF-ABLAUF-49; eine Person, die einen Dienst am Termin planen darf (oder Admin), und eine, die es nicht darf; die Ablage „Live-Verlauf“ muss für die Planerin **änderbar** sein.

**Das muss passieren:** Planer nehmen einen Ausreißer (z. B. vergessenes Weiterklicken) aus dem Schnitt – eine Zeile oder den ganzen Termin – und wieder hinein. Die Markierung hält auf allen Geräten.

1. Im Rückblick bei einem Punkt **„⋯“ → „Aus dem Schnitt nehmen“** → die Zeile wird grau und bekommt das Etikett **„nicht im Schnitt“**, sie zählt nicht mehr bei „Am meisten überzogen/eingeholt“ und das „Ø bisher“ der anderen Zeilen/Termine ändert sich. **Neu laden** → die Markierung ist noch da.
2. **„⋯“ → „Wieder in den Schnitt nehmen“** → alles wie vorher (auch nach Neuladen).
3. Im **Kartenkopf „⋯“ → „Termin aus dem Schnitt nehmen“** → Etikett „nicht im Schnitt“ neben der Überschrift; dieser Termin fehlt in jedem „Ø“ (auch beim Ablauf bearbeiten). Dasselbe zurück.
4. **Zwei Geräte:** auf Gerät A einen Punkt herausnehmen, auf Gerät B (Karte schon offen) einen anderen, dann beide neu laden → **beide** sind herausgenommen. Auf A zurücknehmen, auf B (alter Stand offen) einen weiteren Punkt herausnehmen → die Rücknahme von A **bleibt** erhalten.
5. **Ohne Schreibrecht** an der Ablage (oder Netz weg): Hinweis „… ließ sich nicht speichern“ bzw. der Rechte-Satz, die Zeile bleibt, wie sie war. Wer **nicht planen darf**, sieht **kein „⋯“**.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/ct/liveVerlauf.ts`, `shared/dienstplan/liveVerlaufSpeicher.ts`, `dienstplaner/src/Rueckblick.tsx`, `dienstplaner/src/ladeVerlauf.ts`
- **Automatisiert:** ja – `shared/ct/liveVerlauf.test.ts` (Markierungen setzen/zusammenführen/Rücknahme), `shared/dienstplan/liveVerlaufSpeicher.test.ts` (Ablage, zwei Geräte, Rücknahme gegen veraltete Markierung, 403/504), `dienstplaner/src/Rueckblick.test.tsx` (Menü, Etikett, Fehler, Rechte); von Hand bleiben echte zwei Geräte und die Rechte in ChurchTools
- **Historie:** Live-Ansicht 2, L4-4 (23.11.2026, A9)

</details>

### TF-ABLAUF-51 · „Ø bisher“ und leises „Ø“ beim Planen

**Das brauchst du:** Mindestens zwei Termine mit Rückblick (Live bis „Ende“ durchgeklickt), am besten mit denselben Punkt-Titeln und einigen Liedern; einen Termin mit Ablauf zum Bearbeiten.

**Das muss passieren:** „Ø bisher“ zählt gleichnamige Punkte aller Termine mit Rückblick, **alle Lieder zusammen als „Lied“**. Beim **Ablauf bearbeiten** steht dasselbe Ø leise unter der Dauer.

1. Im Rückblick: „Ø bisher“ zeigt **m:ss · N×** (bei Liedern **„Lied Ø m:ss · N×“**); ein Punkt ohne Vorgänger zeigt **„–“** bzw. N = 1.
2. Zwei verschiedene Lieder in einem Termin zählen **beide** in „Lied“ (N wächst um 2).
3. Termine **ohne „Ende“** und **herausgenommene** Punkte/Termine (TF-ABLAUF-50) zählen nicht mit.
4. **Ablauf bearbeiten** („Bearbeiten“ im Ablauf): unter der Dauer jedes Punkts steht **„Ø 7:30“** in leiser Schrift – in der **Ansicht** (nicht beim Bearbeiten) und in der **Matrix** steht nichts.
5. Ein Punkt, den es sonst nirgends gab, hat kein Ø. Nach einem neuen Live-Durchgang (Live schließen) sind die Zahlen frisch.
6. **Demo** (`…/?demo#/termin/101`, „Bearbeiten“): unter Soundcheck, Liedern und Predigt steht ein Ø aus den drei Demo-Gottesdiensten.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/liveRueckblick.ts`, `dienstplaner/src/useVerlaufDaten.ts`, `dienstplaner/src/ladeVerlauf.ts`, `ui/ablauf/AblaufListe.tsx`, `ui/ablauf/useAblaufBearbeiten.tsx`
- **Automatisiert:** ja – `shared/ct/liveRueckblick.test.ts` (Schlüssel Titel/Lied, nur beendete, ohne Titel, Ausnahmen), `dienstplaner/src/ladeVerlauf.test.ts` (ein Lesen je Seitenaufruf, Fehler nicht gehalten), `dienstplaner/src/useVerlaufDaten.test.tsx`, `dienstplaner/src/TerminAnsicht.rueckblick.test.tsx` (Ø beim Bearbeiten), `ui/ablauf/AblaufListe.test.tsx` (Zeile); von Hand bleibt das Aussehen
- **Historie:** Live-Ansicht 2, L4-4 (23.11.2026, A8, T5)

</details>

### TF-ABLAUF-52 · „Meine Anzeige“ einstellen – gilt auf allen meinen Geräten

**Das brauchst du:** Zwei Geräte (z. B. Rechner und Handy), an beiden mit derselben ChurchTools-Person angemeldet; eine zweite Person ohne Planer-Recht; für die Spalten einen Termin mit Rückblick (TF-ABLAUF-50).

**Das muss passieren:** In den **„Einstellungen“** steht ganz oben im Block „Für mich“ die Zeile **„Meine Anzeige“**; ihre Unterseite (Adresse `#/einstellungen/anzeige`, „Nur für mich“) zeigt sechs Schalter in einer Karte, alle **an**; „Gilt für dich auf allen deinen Geräten.“ steht erst unter „Wie funktioniert das?“. **Jeder** darf sie ändern, auch wer nicht planen darf; die Betriebsarten darüber bleiben Planern vorbehalten. Die Wahl wirkt sofort, ohne „Speichern“.

1. Reiter „Einstellungen“ → „Meine Anzeige“ öffnen: sechs Schalter nach Ort sortiert – „−1 / +1 Min“ (Live-Ansicht), Infos meiner Dienstgruppen (Live-Ansicht), Durchschnitt beim Bearbeiten (Ablauf), Rückblick (Termin), darunter eingerückt Spalte „Ø bisher“ und Spalte „±“ –, alle an. Der Ort steht je Zeile als kleine Unterzeile.
2. „Rückblick“ ausschalten: die zwei eingerückten Spalten-Schalter werden grau und lassen sich nicht ändern (ihre Auswahl bleibt erhalten). Wieder einschalten: sie sind wieder frei.
3. Am Rechner „Durchschnitt beim Ablauf bearbeiten zeigen“ ausschalten, rund 3 Sekunden warten, das Handy **neu laden** und „Einstellungen“ öffnen: der Haken ist dort auch aus.
4. Dieselbe Änderung am Handy rückgängig machen, am Rechner neu laden: wieder an. (Haken, die nie angefasst wurden, bleiben „an“ – auch wenn die Standardwerte später einmal anders wären.)
5. Als Person **ohne** Planer-Recht: Die Haken lassen sich ändern, die Betriebsarten sind grau, es erscheint keine Leiste unten (kein „Speichern“).
6. **ChurchTools nicht erreichbar** (WLAN am Gerät aus, dann einen Haken ändern): der Haken bleibt wie gewählt, darunter steht leise „Noch nicht in ChurchTools gespeichert …“. WLAN wieder an, Seite neu laden: die Wahl ist da und auf dem anderen Gerät ebenfalls. **Es gehen keine Einstellungen verloren**, und beim bloßen Öffnen wird nichts geschrieben.
7. **Demo** (`…/?demo`): „Einstellungen“ → Haken umschalten wirkt sofort und bleibt nach Neuladen der Seite stehen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `dienstplaner/src/meineAnzeige.ts`, `dienstplaner/src/MeineAnzeigeAnschluss.tsx`, `dienstplaner/src/EinstellungenSeite.tsx`, `ui/ct/useAblageSpiegel.ts`, `shared/ct/personenAblage.ts`
- **Automatisiert:** ja – `dienstplaner/src/MeineAnzeigeAnschluss.test.tsx` (gegen die echte Personen-Ablage: Standard schreibt nichts, Laden, 504/502 überschreiben nichts, nur gewählte Felder, zwei Geräte, Fehler beim Speichern, je Person getrennt), `dienstplaner/src/meineAnzeige.test.ts`, `dienstplaner/src/EinstellungenSeite.meineAnzeige.test.tsx`, `dienstplaner/src/App.test.tsx`; von Hand bleiben echte zwei Geräte und ChurchTools mit Dateirechten (Personen-Datei `dienstplaner_anzeige.json`)
- **Historie:** Live-Ansicht 2, L4-5 (23.11.2026, A15, T7)

</details>

### TF-ABLAUF-53 · „Meine Anzeige“ wirkt: Live-Ansicht, Ablauf bearbeiten, Rückblick

**Das brauchst du:** Einen Termin, dessen Live-Agenda läuft (und eine Person mit Steuer-Recht), Infos je Dienstgruppe am Ablauf, einen Termin mit Rückblick und Ø (TF-ABLAUF-50/51).

**Das muss passieren:** Jeder Haken schaltet genau eines; die Rechnung dahinter bleibt.

1. **„−1 / +1 Min“ aus:** In der Live-Ansicht fehlen die zwei Knöpfe, „Zurück“ und „Weiter“ bleiben; die Restzeit läuft wie vorher. An: sie sind wieder da.
2. **„Infos meiner Dienstgruppen“ aus:** Weder unter „Jetzt“ noch klein in der Liste stehen Infos. An: nur die Infos der Dienstgruppen, in denen du **an diesem Termin eingeteilt** bist (bei laufendem und kommenden Punkten, nicht bei erledigten); bist du nirgends eingeteilt, gilt die Wahl unter „Spalten“.
3. **„Durchschnitt beim Ablauf bearbeiten“ aus:** Beim Bearbeiten steht kein leises „Ø“ unter der Dauer; der Rückblick bleibt.
4. **„Rückblick im Termin zeigen“ aus:** Keine Karte „Rückblick“; das Ø beim Bearbeiten bleibt (eigener Haken).
5. **Spalte „Ø bisher“ / „±“ aus:** Die Spalte fehlt im Rückblick (am Handy der Wert in der Zeile); ohne „Ø bisher“ fehlt auch die Erklärung darunter.
6. **Demo** (`…/?demo`, Termin „Gottesdienst (Live-Probe)“ für Live, `#/termin/108` für den Rückblick).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/Rueckblick.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `shared/ct/liveAgenda.ts`
- **Automatisiert:** ja – `dienstplaner/src/LiveAnsicht.meineAnzeige.test.tsx` (−1/+1, Infos), `dienstplaner/src/TerminAnsicht.rueckblick.test.tsx` (Rückblick, Ø, Spalten), `dienstplaner/src/Rueckblick.test.tsx`, `dienstplaner/src/TerminAnsicht.test.tsx` (A16: eigene Dienstgruppen, Rückfall auf „Spalten“); von Hand bleibt das Aussehen
- **Historie:** Live-Ansicht 2, L4-5 (23.11.2026, A13, A15, A16)

</details>

### TF-ABLAUF-54 · Startseite: Knopf „Live“

**Das brauchst du:** Einen Termin mit Ablauf, der bald stattfindet (Rechner und Handy), dazu am besten einen am Vortag und einen schon vorbei.

**Das muss passieren:** In der Karte „Als Nächstes“ steht neben „Musik-App“ und „Ablauf & Dienste“ der Knopf **„Live“** – nur **am Tag des Termins ab 0 Uhr** (Ortszeit der Gemeinde) **bis zum Ende des Termins**. Ein Klick öffnet direkt die Live-Ansicht dieses Termins.

1. Am Vortag steht der Knopf **nicht** da, am Tag des Termins schon, auch am frühen Morgen. Nach dem Ende des Termins ist die Karte beim nächsten Termin – ohne Knopf, wenn der nicht heute ist.
2. Ein Termin, der über Mitternacht geht (z. B. 23 bis 1 Uhr): Der Knopf bleibt bis zum Ende.
3. Ohne Ablauf am Termin gibt es **keinen** Knopf.
4. Knopf mit Rahmen, nicht gefüllt – „Musik-App“ bleibt der einzige gefüllte Knopf. Läuft die Live-Agenda gerade in ChurchTools, steht darin der rote Punkt wie bei „Live“ im Termin; sonst das Uhr-Symbol wie bei „Live“ im Termin.
5. Klick: Die Live-Ansicht öffnet sich über dem Termin (Adresse `…#/termin/<id>/live`). „Schließen“ führt in die Termin-Ansicht; Neuladen öffnet Live danach nicht noch einmal. Steuern darf nur, wer am Dienst „Live-Agenda steuern“ hat.
6. **Handy (375 px):** „Live“ steht mit Wort und Rahmen in derselben Zeile neben „Ablauf & Dienste“ (nichts abgeschnitten); „Musik-App“ darf darüber in einer eigenen Zeile stehen.
7. **Demo** (`…/?demo`): Der Termin „Gottesdienst (Live-Probe)“ ist heute – der Knopf ist zu sehen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/Startseite.tsx`, `dienstplaner/src/liveFenster.ts`, `dienstplaner/src/reiter.ts`, `dienstplaner/src/ladeLive.ts`
- **Automatisiert:** ja – `dienstplaner/src/liveFenster.test.ts` (Vortag 23:59, Tag 0:00, Ende, über Mitternacht, ohne Ende, Zeitzone), `dienstplaner/src/Startseite.live.test.tsx` (Knopf, Punkt, Klick, ohne Ablauf), `dienstplaner/src/ladeLive.test.ts`, `dienstplaner/src/reiter.test.ts`, `dienstplaner/src/TerminAnsicht.test.tsx` (Live gleich offen); von Hand bleibt das Aussehen am Handy
- **Historie:** Live-Ansicht 2, L4-5 (23.11.2026)

</details>

### TF-ABLAUF-56 · Gesamtdauer: Balken „Ende“ mit Dauer, Termin-Kopf, Vollbild

**Das brauchst du:** Einen Termin mit Ablauf mit **Vorlauf** (z. B. Soundcheck 30 Min), einem **weggelassenen** Punkt und
Dauern an allen Punkten – in Musik-App und Dienstplaner; einmal am Rechner, einmal am Handy (375 px).

**Das muss passieren:** Überall, wo der Ablauf steht, sieht man, wann er endet und wie lange er dauert – gerechnet wie die
Zeile „Ende“ im geteilten PDF: **Dauer** von „Beginn“ bis „Ende“ (= Summe der Punkte, weggelassene zählen nicht), dazu
**„mit Vorlauf …“**, wenn es Vorlauf gibt.

1. **Dienstplaner, Termin-Ansicht:** Unter dem letzten Punkt der graue Balken **„Ende 11:03“**, darunter z. B.
   **„Dauer 35 Min · mit Vorlauf 1 Std. 5 Min“**. Nachrechnen: Summe der Dauern ab „Beginn“ bzw. ab dem ersten Punkt.
   Im Kopf: „Sa, 28.11.2026 · 10:28 Uhr · Ende 11:03 Uhr · **Dauer 35 Min**“ (ohne Vorlauf).
2. **Bearbeiten** (Termin-Ansicht und Musik-App): Der Balken steht auch dort; eine Dauer ändern → nach dem Speichern stimmen
   Ende und Dauer.
3. **Matrix:** Jede Spalte mit Ablauf hat den Balken; in der schmalen Spalte bricht der Text **zwischen** „Dauer …“ und
   „mit Vorlauf …“ um, nie mitten in „1 Std.“.
4. **Musik-App, Ablauf:** derselbe Balken unter dem letzten Punkt (bisher gab es dort kein „Ende“).
5. **⋯ → Ablauf zeigen:** rechts oben „Beginn 10:28 · Ende 11:03 · Dauer 35 Min“.
6. Ohne Vorlauf nur „Dauer …“; ein Ablauf ohne Uhrzeiten (Vorlage) zeigt keinen Balken.
7. **Handy (375 px):** Im Termin-Kopf bricht die Zeile zwischen den Teilen um, nie mitten in „Dauer 35 Min“. Der Balken
   steht bündig mit „Beginn“.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/ablaufZeile.ts`, `shared/ct/terminBlatt.ts`, `ui/ablauf/AblaufTeile.tsx`, `ui/ablauf/AblaufListe.tsx`, `ui/ablauf/useAblaufBearbeiten.tsx`, `client/src/components/AgendaFullView.tsx`, `dienstplaner/src/TerminAblauf.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `dienstplaner/src/AblaufAnzeige.tsx`
- **Automatisiert:** ja – `shared/ct/ablaufZeile.test.ts` (Rechnung: Vorlauf, weggelassen, entfernt, ohne Uhrzeiten, „10:00 Uhr“, über Mitternacht, Wortlaut), `shared/ct/terminBlatt.test.ts` (PDF unverändert), `client/src/components/AgendaFullView.test.tsx`, `ui/ablauf/useAblaufBearbeiten.test.tsx`, `dienstplaner/src/TerminAnsicht.test.tsx`, `dienstplaner/src/AblaufAnzeige.test.tsx`; von Hand bleibt das Aussehen (Umbruch in der Matrix, Handy)
- **Historie:** Gesamtdauer (Alwin, 28.11.2026)

</details>

### TF-ABLAUF-16 · „Weitere Infos“ am Termin

**Das brauchst du:** Einen Test-Termin, an dem in ChurchTools unter „i“ (Weitere Infos) zwei Zeilen stehen; eine
Person, die den Termin ändern darf („Events bearbeiten“ für den Kalender oder Admin des Termins), und eine ohne.

**Das muss passieren:** Alle sehen die Infos wie in ChurchTools; wer darf, ändert sie im Dienstplaner – ChurchTools
zeigt danach denselben Text, und eine Absage bleibt bestehen.

1. Dienstplaner → Termin öffnen → unter Datum und Uhrzeit steht der Anfang der Infos in einer Zeile; oben ein ⓘ.
2. ⓘ (oder die Zeile) → Fenster „Weitere Infos“ mit dem ganzen Text samt Zeilen. Ohne Recht: kein „Bearbeiten“.
3. Mit Recht: **Bearbeiten** → Textfeld mit Zähler „… / 4000“; ändern → **Speichern** → das Fenster zeigt den neuen Text,
   die Zeile auch. In ChurchTools (Dienstplan → „i“) steht derselbe Text.
4. Einen **abgesagten** Termin: Infos ändern und speichern → in ChurchTools ist er weiterhin abgesagt.
5. In ChurchTools die Infos ändern, während das Fenster im Dienstplaner im Bearbeiten offen ist → **Speichern** →
   „Die Infos wurden eben woanders geändert“ mit dem Text aus ChurchTools; **Ihre übernehmen** bzw. **Meine
   speichern** tun, was sie sagen.
6. Mehr als 4000 Zeichen → Zähler rot, „Speichern“ gesperrt. Alles leeren und speichern → in ChurchTools leer.
7. Ein Termin ohne Infos, Person ohne Recht: kein ⓘ, keine Zeile. Mit Recht: ⓘ öffnet gleich das Textfeld, „Abbrechen“
   schließt das Fenster.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/InfosFenster.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `ui/ct/terminInfosPort.ts`, `shared/ct/terminInfos.ts`, `shared/ct/dienstRechte.ts`, `shared/dienstplan/plan.ts`
- **Automatisiert:** ja – `shared/ct/terminInfos.test.ts` (Speichern mit `isCanceled`, leer, 4000, Konflikt, nachlesen, Recht), `dienstplaner/src/TerminAnsicht.test.tsx` (Zeile, ⓘ, Bearbeiten, Konflikt, „nicht übernommen“), `shared/ct/dienstRechte.test.ts`; von Hand bleibt der Vergleich mit ChurchTools
- **Historie:** T1 (02.11.2026, Entwurf `termin-einstellungen.html` Variante B; gemessen `messung-termin-einstellungen.md`)

</details>

### TF-ABLAUF-17 · „Infos & Dateien“ in der Matrix

**Das brauchst du:** Zwei Test-Termine im gezeigten Zeitraum, einer mit Infos (das „i“ in ChurchTools), einer ohne; eine
Person, die die Termine ändern darf, und eine ohne.

**Das muss passieren:** In „Planen“ steht über dem Ablauf die Gruppe „Infos & Dateien“ – je Termin oben die Knöpfe ⓘ
und Büroklammer wie in ChurchTools, darunter die ersten zwei Zeilen der Infos zum Lesen. Wer darf, schreibt sie über das
ⓘ direkt dort.

1. Planen → Matrix → oben die Gruppe **„Infos & Dateien“**, darunter „Ablauf“. Beim Termin mit Infos: ⓘ hellblau
   hinterlegt, darunter die ersten zwei Zeilen grau hinterlegt (nur zum Lesen, kein Knopf). Beim anderen nur ⓘ und
   Büroklammer (nur mit Recht; ohne Recht „–“).
2. **ⓘ** → dasselbe Fenster wie in der Termin-Ansicht; ohne Infos gleich das Textfeld → schreiben → Speichern → die
   Zelle zeigt den Text sofort; in ChurchTools steht er auch; ein abgesagter Termin bleibt abgesagt.
3. Gruppe zuklappen, Seite neu laden → bleibt zugeklappt.
4. Am Handy: beim gewählten Termin die Gruppe „Infos & Dateien“ über dem Ablauf.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/MatrixInfos.tsx`, `dienstplaner/src/useMatrixInfos.ts`, `dienstplaner/src/Planen.tsx`, `dienstplaner/src/planenAnsicht.ts`, `dienstplaner/src/InfosFenster.tsx`
- **Automatisiert:** ja – `dienstplaner/src/MatrixInfos.test.tsx` (Zellen, Recht, Speichern, Plan geht vor, Zuklappen gemerkt, Handy), `dienstplaner/src/MatrixAblauf.test.tsx` (Reihenfolge); von Hand bleibt der Blick in ChurchTools
- **Historie:** T1b (02.11.2026, Entwurf `matrix-infos.html` Variante 2)

</details>

### TF-ABLAUF-18 · Dateien am Termin ansehen

**Das brauchst du:** Einen Test-Termin, an dem in ChurchTools über die Büroklammer eine PDF-Datei und ein Link hängen,
und einen Termin ohne Dateien.

**Das muss passieren:** Wer den Termin sieht, sieht seine Dateien wie in ChurchTools – mit Zahl an der Büroklammer, in
der Matrix unter den Infos – und öffnet sie mit einem Tipp.

1. Dienstplaner → Termin mit Dateien → oben neben dem ⓘ die **Büroklammer mit „2“**. Beim Termin ohne Dateien keine.
2. Büroklammer → Fenster **„Dateien“**: die PDF mit „PDF · Größe“, der Link mit „Link · Adresse“. Antippen öffnet sie in
   einem neuen Tab (die PDF aus ChurchTools, ohne neue Anmeldung).
3. Planen → Matrix → Gruppe „Infos & Dateien“: unter den Infos **„Anhänge:“** mit je einer Zeile je Datei (höchstens drei,
   dann „+ N weitere“). Ohne Recht öffnet ein Tipp die Datei direkt; „+ N weitere“ öffnet das Fenster mit allen.
4. In ChurchTools eine dritte Datei anhängen, im Dienstplaner das Fenster noch einmal öffnen → sie steht da, und nach dem
   Schließen zeigt die Büroklammer „3“ bzw. die Matrix drei Zeilen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/terminDateien.ts`, `dienstplaner/src/DateienFenster.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `dienstplaner/src/MatrixInfos.tsx`, `dienstplaner/src/useMatrixInfos.ts`, `ui/dateien/DateiZeile.tsx`, `ui/bedienung/KopfKnopf.tsx`
- **Automatisiert:** ja – `shared/ct/terminDateien.test.ts` (gemessene Antworten, sichere Adressen), `dienstplaner/src/TerminAnsicht.test.tsx` (Büroklammer, Fenster, frische Liste, Fehler, fremde Adressen), `dienstplaner/src/MatrixInfos.test.tsx` (Zeilen, „+ N weitere“, frische Liste bis der Plan Neues bringt); von Hand bleibt das Öffnen aus ChurchTools
- **Historie:** T2a (02.11.2026, Entwurf `termin-einstellungen.html` Variante B, Matrix `matrix-infos.html` Variante 2)

</details>

### TF-ABLAUF-19 · Dateien am Termin hochladen, verlinken, umbenennen, löschen

**Das brauchst du:** Einen Test-Termin, den du ändern darfst („Events bearbeiten“ für den Kalender oder Admin des
Termins), eine PDF, eine Datei über 128 MB (z. B. ein Video) und eine größere Datei (20–100 MB) für den Fortschritt;
eine Person ohne dieses Recht.

**Das muss passieren:** Wer den Termin ändern darf, hängt Dateien und Links an, benennt sie um und löscht sie – wie mit
der Büroklammer in ChurchTools. ChurchTools zeigt danach dasselbe. Zu große Dateien gehen gar nicht erst hoch.

1. Termin ohne Dateien → oben die **Büroklammer ohne Zahl** → gleich **„Anhang hinzufügen“**. Ohne Recht: keine Büroklammer.
2. **Dateien hochladen:** die PDF und die über 128 MB wählen (oder hineinziehen) → die große steht rot da („zu groß …
   wird nicht hochgeladen“), der Knopf sagt „1 Datei hochladen“. Hochladen → die PDF erscheint in der Liste, die große
   bleibt rot stehen; ✕ nimmt sie weg.
3. Die 20–100-MB-Datei hochladen → ein **Balken mit %** läuft bis 100, danach steht sie mit Größe in der Liste.
4. **Link anhängen:** Name und Adresse ohne `https://` → Hinweis, Knopf grau; mit `https://…` → der Link steht in der
   Liste und öffnet sich in einem neuen Tab.
5. Die PDF in der Liste antippen → ihr **kleines Fenster** (wie in ChurchTools): „PDF · Größe“, „Angehängt am … von …“,
   **Öffnen** (neuer Tab), **Umbenennen**, **Löschen**. Umbenennen → die Endung „.pdf“ steht fest daneben; neuer Name →
   Umbenennen → die Liste zeigt ihn. „‹“ im Umbenennen führt zurück zum kleinen Fenster.
6. Den Link antippen → **Löschen** → Rückfrage „… löschen? Das lässt sich nicht rückgängig machen – nur durch erneutes
   Anhängen“ → Löschen → weg.
7. In ChurchTools (Dienstplan → Büroklammer bzw. Termin → Dateien) stehen dieselben Dateien mit denselben Namen; es ging
   **keine Mail** raus.
8. Matrix → „Infos & Dateien“: die **Büroklammer** oben in der Zelle (nur mit Recht) öffnet gleich „Anhang hinzufügen“;
   „‹“ führt zu den Dateien. Eine Datei unter „Anhänge:“ antippen → ihr kleines Fenster; „‹“ führt zu allen Dateien.
9. Aus der Matrix einen Termin öffnen, dort eine Datei anhängen oder die Infos ändern, mit **„‹ Planen“** zurück → die
   Matrix zeigt sofort den neuen Stand (ohne die Seite neu zu laden).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/terminDateien.ts`, `shared/dateien/index.ts`, `ui/ct/verbindung.ts`, `dienstplaner/src/ladeTerminDateien.ts`, `dienstplaner/src/DateienFenster.tsx`, `dienstplaner/src/AnhangHinzufuegen.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `dienstplaner/src/MatrixInfos.tsx`, `dienstplaner/src/App.tsx`
- **Automatisiert:** ja – `shared/ct/terminDateien.test.ts` (Kern: 128 MiB, nachlesen, Zeitüberschreitung mit angekommener Datei, 404 beim Löschen), `ui/ct/verbindung.test.ts` (Hochladen mit Fortschritt, Stillstand-Zeitgrenze mit Fake-Timern, 403/413/429/Netz), `dienstplaner/src/DateienFenster.test.tsx` (ganze Kette bis ChurchTools), `TerminAnsicht.test.tsx`, `MatrixInfos.test.tsx`, `App.termin.test.tsx` (leise neu nach Änderungen); von Hand bleiben echte große Dateien, Ziehen & Ablegen und der Blick in ChurchTools
- **Historie:** T2b (02.11.2026, Alwin: Fortschritt in %; 03.11.2026 nach der Test-Instanz: Zelle und Datei-Fenster wie in
  ChurchTools, Entwurf `matrix-infos-bearbeiten.html` Variante D1 – statt Stift und Papierkorb)

</details>

### TF-ABLAUF-20 · Anfragen zusagen und absagen

**Das brauchst du:** Ein Konto **ohne** Admin-Recht mit zwei offenen Anfragen in der Test-Instanz (z. B. Spike,
angefragt über die Matrix); einen Dienst, bei dem in ChurchTools „Absagen erlaubt“ aus ist; die ChurchTools-App oder
die Dienstplan-Liste von ChurchTools zum Gegenprüfen.

**Das muss passieren:** Wer angefragt ist, sagt im Dienstplaner zu oder ab – ChurchTools zeigt danach dasselbe wie nach
einer Antwort in der App, und für zehn Minuten lässt sich die Antwort zurücknehmen.

1. Start → „Für dich offen“: an jeder Anfrage **Zusagen** und **Absagen**, oben **„Alle zusagen“** (ab zwei offenen).
2. **Zusagen** → die Zeile zeigt „zugesagt“ mit **Rückgängig**; die Plakette oben (Als Nächstes) sagt „zugesagt“. In
   ChurchTools ist der Dienst zugesagt. **Rückgängig** → wieder offen.
3. **Absagen** → Fenster „Anfrage absagen“ mit „Grund (optional)“ → Grund eintragen → Absagen → „abgesagt“ mit
   Rückgängig – **keine** Meldung „Den Termin oder Platz gibt es nicht mehr.“ In ChurchTools (als Planer) ist der
   Platz frei, der Grund steht daran. **Rückgängig** → wieder offen.
4. Beim Dienst ohne „Absagen erlaubt“: statt „Absagen“ der Hinweis „Absagen geht hier nicht – bitte sprich mit dem
   Planer.“
5. Dienste → Meine: am Termin „**Gesang zusagen**“ / „Absagen“; derselbe Stand wie auf der Startseite.
6. Nach zehn Minuten ist „Rückgängig“ weg; eine Zusage steht dann unter „Deine nächsten Dienste“ bzw. „Als Nächstes“.
7. Ein Planer zieht eine Anfrage zurück, bevor du antwortest → Antworten zeigt unten „Die Anfrage hat sich
   inzwischen geändert …“, nichts wird geschrieben, die Anfrage verschwindet aus der Liste.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/antworten.ts`, `shared/dienstplan/einteilen.ts`, `shared/dienstplan/start.ts`, `shared/dienstplan/termine.ts`, `shared/ct/dienste.ts`, `dienstplaner/src/useAntworten.ts`, `dienstplaner/src/AntwortKnoepfe.tsx`, `dienstplaner/src/Startseite.tsx`, `dienstplaner/src/Termine.tsx`, `dienstplaner/src/App.tsx`
- **Automatisiert:** ja – `shared/dienstplan/antworten.test.ts` (Kern gegen den Nachbau wie gemessen: neue IDs, Grund, undo mit der richtigen ID, zu spät, Konflikt, ohne Recht auf den Dienst – der freie Platz ist dann unsichtbar), `dienstplaner/src/Antworten.test.tsx` (ganze Kette bis ChurchTools, zehn Minuten mit Fake-Timern), `shared/dienstplan/start.test.ts`; von Hand bleiben die Mitteilungen und der Blick in ChurchTools
- **Historie:** E7-1 (03.11.2026, Entwurf `e7-anfragen.html` Variante A)

</details>

### TF-ABLAUF-21 · Dienste tauschen

**Das brauchst du:** Zwei Konten ohne Admin-Recht (z. B. Spike und eine zweite Person) mit **demselben Dienst** an zwei
verschiedenen kommenden Terminen, in der Test-Instanz; zum Gegenprüfen die Dienstplan-Liste von ChurchTools.

**Das muss passieren:** Wer einen Dienst nicht wahrnehmen kann, bietet ihn jemandem mit demselben Dienst an einem
anderen Termin zum Tausch an (auch einem früheren). Getauscht wird erst, wenn die andere Person annimmt – dann sind beide zugesagt.

1. Als A: Start → „Deine nächsten Dienste“ (oder Dienste → Meine): am Dienst **„Tauschen“**. Bei einer offenen Anfrage
   steht es neben „Zusagen“/„Absagen“.
2. **Tauschen** → Fenster „Dienst tauschen“ mit allen, die denselben Dienst an einem anderen Termin haben (Name, Termin, Tag) – auch
   an früheren Terminen.
   „Tausch anfragen“ geht erst nach einer Wahl. B wählen → **Tausch anfragen** → am Dienst steht „**Tausch angefragt**
   bei B (Tag)“ mit „Zurückziehen“. Die Einteilungen in ChurchTools sind unverändert.
3. Als B: Start → „Für dich offen“: „**Tausch-Anfrage · Dienst** – A möchte tauschen: Du bekämst … am … und gibst
   deinen am … ab.“ mit **Annehmen** und **Ablehnen**.
4. **Ablehnen** → die Zeile verschwindet. Als A: am Dienst „B hat den Tausch **abgelehnt**“ mit „Andere fragen“.
5. Als A erneut anfragen; als B **Annehmen** → „Getauscht – du hast jetzt … am …“. In ChurchTools stehen A und B
   vertauscht, beide zugesagt; die Listen laden neu.
6. Als A anfragen, dann **Zurückziehen** → wieder „Tauschen“; bei B ist nichts mehr offen.
7. Als A den Termin öffnen (Termin-Ansicht): In der Karte „Dienste“ steht unter dem eigenen Platz „Tauschen“ bzw. der
   Stand der Anfrage – an keinem anderen Dienst.
8. Ein Dienst, den sonst niemand an einem anderen Termin hat → das Fenster sagt „Gerade hat niemand sonst … – frag … oder sag ab.“

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/tausch.ts`, `dienstplaner/src/tauschPort.ts`, `dienstplaner/src/useTausch.ts`, `dienstplaner/src/TauschTeile.tsx`, `dienstplaner/src/Startseite.tsx`, `dienstplaner/src/Termine.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `dienstplaner/src/App.tsx`
- **Automatisiert:** ja – `shared/dienstplan/tausch.test.ts` (Kern gegen den Nachbau wie gemessen: frische ID, eine Anfrage je Dienst, Nachlesen nach jedem Schreiben, Annehmen erst mit Tausch belegt), `dienstplaner/src/Tausch.test.tsx` (Fenster, Anfragen, Zurückziehen, Annehmen, Ablehnen, Leer- und Fehlerfall), `Startseite.test.tsx`/`Termine.test.tsx`/`TerminAnsicht.test.tsx` (Einbindung); von Hand bleiben die Mitteilungen von ChurchTools und der Blick in die Dienstplan-Liste
- **Historie:** E7-3 (04.11.2026, Entwurf `e7-3-tausch.html`)

</details>

### TF-ABLAUF-22 · Termin als PDF teilen

**Das brauchst du:** Einen Termin mit Ablauf (mit Vorlauf, Abschnitten, einem Lied mit Tonart) und Diensten in
mindestens zwei Gruppen, einer davon frei und einer angefragt; Infos einer Gruppe an mindestens einem Eintrag.

**Das muss passieren:** Das Termin-Blatt zeigt Dienste und Ablauf übersichtlich im ChurchTools-Look; was aufs Blatt
kommt, lässt sich im Fenster wählen, das Gerät merkt es sich.

1. Termin öffnen → hinter dem Titel **„Teilen“** (am Handy rechts in der Titelzeile, nichts verdeckt). In der **Musik-App**
   liegt es seit 20.11.2026 im **⋯-Menü** oben („Als PDF teilen“).
2. **Teilen** → „Termin teilen“ mit drei Zeilen: **Dienste** (Gruppen · über dem Ablauf), **Ablauf** (Uhrzeit, Dauer,
   Zuständig · Lieder mit Tonart), **Infos** (Gruppen wie unter „Spalten“ – wie in der Ansicht); darunter
   „Fertig · N Seiten · Titel TT.MM.JJJJ.pdf“ und die Seiten als Vorschau.
3. Vorschau antippen → Seite groß. Das Blatt: oben Titel, Datum mit Beginn–Ende, Gemeinde und Stand; Dienste je
   Gruppe in Spalten (Dienst grau, Person fett, „frei“ rot, „angefragt“ grau); Ablauf mit dunklem **Beginn** und
   **Ende** (mit Dauer), Vorlauf grau, Abschnitte mit „ca. … Min“, Lied mit Tonart-Schild; nur Info-Spalten mit Text;
   ganze Teams nur als Dienst-Name.
4. **Dienste** antippen → Unterseite mit ‹; „Dienste aufs Blatt“ aus → zurück: „nicht auf dem Blatt“, die Vorschau
   ohne Dienste. Wieder an, eine Gruppe abwählen, **Unter dem Ablauf** → Vorschau entsprechend.
5. **Ablauf** → „Zuständig: Unter dem Eintrag“, Notiz und Tempo an → Vorschau entsprechend.
6. **Infos** → eine Gruppe dazu → Hauptseite ohne „wie in der Ansicht“; **Wieder wie in der Ansicht** stellt zurück.
7. **Querformat** → Vorschau quer. Fenster schließen, neu öffnen → die Wahl ist noch da.
8. **Herunterladen** → PDF mit Dateiname „Titel TT.MM.JJJJ.pdf“; **Teilen** → Teilen-Menü (am Rechner Download).
9. Termin ohne Ablauf → Zeile „Ablauf“: „Dieser Termin hat keinen Ablauf.“, nicht antippbar; das Blatt nur mit Diensten.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/terminBlatt.ts`, `ui/teilen/terminBlattPdf.ts`, `ui/teilen/TerminTeilenFenster.tsx`, `ui/teilen/terminBlattWahl.ts`, `ui/teilen/PdfSeitenVorschau.tsx`, `ui/teilen/pdfSeiten.ts`, `dienstplaner/src/TerminAnsicht.tsx`, `shared/dienstplan/terminBlattDienste.ts`, `dienstplaner/src/TerminAblauf.tsx`
- **Automatisiert:** ja – `shared/ct/terminBlatt.test.ts` (Beginn/Ende, Abschnittsdauer, Spalten ohne leere, Teams kurz, Einstellungen), `ui/teilen/terminBlattPdf.test.ts` (Kopf/Fuß je Seite, Zeit bricht nie um, Ende nie allein, quer), `ui/teilen/TerminTeilenFenster.test.tsx` (Hauptseite, Unterseiten, gemerkte Wahl), `dienstplaner/src/TerminAnsicht.test.tsx` (Knopf, Blatt aus echten Plan-Daten); von Hand bleiben Aussehen des PDF, Vorschau und Teilen-Menü am Gerät
- **Historie:** E8-1 (05.11.2026, Entwurf `e8-teilen.html` Version 5)

</details>

### TF-ABLAUF-23 · Plan teilen: ganzer Plan, eine Gruppe, Ansicht

**Das brauchst du:** „Planen“ mit mehreren Terminen und mindestens zwei Dienstgruppen, darunter freie und angefragte
Plätze; als Gegenprobe eine Gruppe im Filter ausgeblendet.

**Das muss passieren:** Aus „Planen“ lässt sich teilen, was dort gerade zu sehen ist – als ganzer Plan, oder eine Gruppe,
in der Ansicht „Termine“, „Personen“ oder „Je Person“. „Wir suchen noch …“ gibt es nicht mehr.

1. Planen → rechts in der Werkzeugzeile **⋯** → **Teilen** (seit B3 im Menü; am Handy öffnet ein Fenster mit den Einträgen) → „Plan teilen“ mit der Reihe **Was**: **Ganzer
   Plan** · **Eine Gruppe** (kein „Wir suchen noch …“); darunter Zeitraum und Zahl der Termine – dieselben wie
   im Zeitraum-Knopf.
2. **Ganzer Plan** → Vorschau: je Gruppe ein graues Band und eine Tabelle (Termin, dann die Dienste); Namen, angefragte
   mit „(angefragt)“, freie Plätze rot „frei“; keine Spalte für einen Dienst, der an keinem Termin vorgesehen ist.
3. **Eine Gruppe** → darunter eine Zeile mit den eingeblendeten Gruppen (zuerst die erste gewählt); eine andere
   antippen → Titel „Dienstplan <Gruppe>“, nur diese Tabelle. Fenster schließen und neu öffnen → die Wahl ist
   noch da. Die Gruppe im Filter ausblenden, neu öffnen → „Ganzer Plan“ ist gewählt.
4. Eine alte gemerkte Wahl „Wir suchen noch …“ (aus einer früheren Version) → es ist **Ganzer Plan** gewählt.
5. Viele Termine → mehrere Seiten, auf jeder Kopf, Tabellenkopf und „Seite x von y“; ab sechs Spalten quer.
6. **Herunterladen** → „Dienstplan <Gruppe> TT.MM.-TT.MM.JJJJ.pdf“; **Teilen** → Teilen-Menü.
7. Unter „Was“ (und der Gruppenzeile) die Reihe **Ansicht**: **Termine** (gewählt; = Termine × Dienste) · **Personen** · **Je Person** – drei kurze Knöpfe, auch bei 375 px Breite
   in einer Reihe und ohne Überlauf. **Personen** → siehe TF-ABLAUF-80. Was oder Gruppe wechseln → die Ansicht bleibt (und umgekehrt); Fenster
   neu öffnen → alles ist noch gewählt.
8. **Je Person** → darunter die Reihe **Seiten**: **Seite je Person** (gewählt) · **Untereinander**; bei „Termine“ und „Personen“ gibt es diese Reihe nicht.
   Das Blatt (hoch): je Eingeteiltem ein graues Band mit dem Namen und rechts „8 Dienste“ (bei einem „1 Dienst“), darunter Datum („So, 06.12.2026“),
   Uhrzeit, Termin, Dienst; je Termin eine Zeile, mehrere Dienste am selben Termin untereinander in einer Zeile; beim **ganzen Plan** hinter dem Dienst
   grau „· Gruppe“, bei **Eine Gruppe** nicht; angefragte mit grauem „(angefragt)“. Abgesagte Termine fehlen, ein verborgener Name („besetzt“) hat keinen
   Abschnitt. **Seite je Person** → jede Person beginnt eine neue Seite. **Untereinander** → die Abschnitte laufen hintereinander; passt einer nicht mehr
   auf die Seite, steht er ganz auf der nächsten (Band nie allein unten), nur ein Abschnitt, der allein länger als eine Seite ist, geht über den Seitenumbruch
   (der Tabellenkopf wiederholt sich). Dateiname „Dienstplan je Person …“, Untertitel „… · Je Person“. Niemand eingeteilt → „In diesem Zeitraum ist niemand
   eingeteilt.“ Die Seiten-Wahl bleibt beim Wechsel von Was, Gruppe und Ansicht (auch hin und zurück) und nach dem erneuten Öffnen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/planBlatt.ts`, `ui/teilen/planBlattPdf.ts`, `ui/teilen/pdfSatz.ts`, `ui/teilen/pdfFenster.tsx`, `ui/teilen/pdfFensterZustand.ts`, `dienstplaner/src/PlanTeilenFenster.tsx`, `dienstplaner/src/Planen.tsx`, `shared/dienstplan/werWieOft.ts`
- **Automatisiert:** ja – `shared/dienstplan/planBlatt.test.ts` (aus `planAus`: Abschnitte, Namen/angefragt/frei, eine Gruppe, gemerkte Wahl lesen (alte Formen, „Wir suchen noch“ → ganzer Plan), keine leeren Spalten, quer; Je Person: Abschnitte, Band-Zusatz, Zeilen, Gruppenname nur beim ganzen Plan, Seiten-Felder, Wahl lesen), `ui/teilen/planBlattPdf.test.ts` (Kopf/Fuß je Seite, Tabellenkopf nach Umbruch, Spaltenbreiten, schmale Summenspalte; Je Person: neue Seite, Zusammenhalten, langer Block getrennt), `dienstplaner/src/Planen.teilen.test.tsx` (Knopf, Was-Reihe und Gruppenzeile, gemerkt, alte gemerkte Wahl, ausgeblendete Gruppe, verborgene Namen, Reihe „Ansicht“ gemerkt und beim Wechsel behalten, Je Person mit Reihe „Seiten“); von Hand bleiben Aussehen und Teilen-Menü am Gerät
- **Historie:** E8-2 (05.11.2026, Entwurf `e8-teilen.html`); E8-4b und E8-4c (19.11.2026, Entwurf `e8-4-ansichten.html`)

</details>

### TF-ABLAUF-80 · Plan teilen: „Personen“ wie am Bildschirm

**Das brauchst du:** „Planen“ über zwei Kalendermonate, eine Dienstgruppe mit mehreren Mitgliedern; eines davon im ganzen
ersten Monat abwesend und nicht eingeteilt, eines nur an einem Termin abwesend; ein Gast; mindestens eine angefragte
Einteilung. Schreibt nichts in ChurchTools.

**Das muss passieren:** Das PDF sieht aus wie die Ansicht „Personen“, je Monat eine eigene Seite.

1. „Planen“ in der **Matrix** lassen → ⋯ → **Teilen** → Ansicht **Personen**. Kurz „Mitglieder und Abwesenheiten werden
   geladen …“, dann die Vorschau (quer). Darüber der Schalter **Abwesenheiten zeigen**, an.
2. **Herunterladen** und ansehen: oben der Monat („Januar 2027“), je Termin Wochentag und Datum fett, darunter Uhrzeit und
   Titel; die Dienste als farbige Marken wie am Bildschirm; Haken = zugesagt, „?“ = angefragt, hinten
   „Einsätze“; unten die Legende.
3. Der zweite Monat steht auf einer **neuen Seite**. Ein Monat mit mehr als 12 Terminen: zwei Seiten „Teil 1 von 2“ mit
   denselben Personen, die letzte Spalte heißt „Einsätze im Monat“.
4. Alle Mitglieder stehen da, auch ohne Einsatz. Wer im ganzen ersten Monat abwesend ist, **fehlt** dort und steht im
   zweiten wieder da. Wer an einem Termin abwesend ist, ist dort schraffiert – **nirgends steht ein Grund**. Der Gast hat
   eine Zeile mit „Gast“.
5. **Abwesenheiten zeigen** aus → keine Schraffur, kein „abwesend“ in der Legende, dieselben Personen wie vorher. Fenster
   schließen und neu öffnen → der Schalter ist noch aus.
6. Bei mehr als einem Dienst steht die Reihe **Liste**: **Alle zusammen** (gewählt) · **Nach Dienst**. Bei „Alle zusammen“
   steht jede Person **einmal**, ohne Blockköpfe; zwei Dienste am selben Termin stehen untereinander, „Einsätze“ zählt alle
   zusammen; lange Dienstnamen sind umbrochen, nicht abgeschnitten. **Nach Dienst** → je Dienst ein Block (Schritt 2). Die
   Wahl ist beim erneuten Öffnen noch da. **Eine Gruppe** mit nur einem Dienst → die Reihe fehlt. **Eine Gruppe** mit
   mehreren Diensten: Reihenfolge wie in der Personenliste; **Ganzer Plan**: alphabetisch.
7. Demo `?demo=personenfehler`, direkt nach dem Laden öffnen: Meldung mit **Erneut versuchen**, „Teilen“ und
   „Herunterladen“ sind gesperrt – es entsteht kein Blatt, dem Personen fehlen.
8. Am Handy: Schalter und Meldung passen in die Breite.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/planPersonen.ts`, `shared/dienstplan/planBlatt.ts`, `ui/teilen/planPersonenPdf.ts`, `dienstplaner/src/PlanTeilenFenster.tsx`, `dienstplaner/src/Planen.tsx`
- **Automatisiert:** ja – `shared/dienstplan/planPersonen.test.ts`, `ui/teilen/planPersonenPdf.test.ts`, `dienstplaner/src/PlanTeilen.personen.test.tsx`, `dienstplaner/src/Planen.teilen.test.tsx`; von Hand bleiben Aussehen und Teilen-Menü am Gerät
- **Historie:** E8-5 (23.12.2026, Entwurf `pdf-personen.html`, Variante B)

</details>

### TF-ABLAUF-24 · Meine Dienste teilen

**Das brauchst du:** Ein Konto mit mehreren kommenden Diensten – einer zugesagt, einer angefragt, einer davon weiter
weg als die geladenen Wochen.

**Das muss passieren:** Die eigenen kommenden Dienste kommen als PDF, z. B. für den Familienkalender.

1. Dienste → **Meine**: **⋯** (rechts neben „Filter“) → **Teilen** (bei „Alle“ fehlt der Eintrag, „Hilfe“ bleibt; seit B4, vorher ein Knopf
   neben „Meine | Alle“). Am Handy ist „⋯“ ein Knopf mit Rahmen, das Menü ein Fenster mit Titel „Mehr“ und ✕ (kein Blatt von unten).
2. **⋯ → Teilen** → „Meine Dienste teilen“, kurz „Deine Dienste werden geladen …“, dann „Fertig · 1 Seite · Meine Dienste
   <Name>.pdf“ und die Vorschau.
3. Das Blatt: Kopf „Meine Dienste“, darunter Name und Zeitraum; Tabelle Datum (mit Uhrzeit), Termin, Dienst, Stand –
   „zugesagt“ bzw. grau „angefragt“; nach Datum sortiert, auch Dienste nach den geladenen Wochen; abgesagte fehlen.
4. Ohne kommende Dienste → „Du hast keine kommenden Dienste.“
5. **Herunterladen** / **Teilen** wie bei den anderen Blättern.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/meineBlatt.ts`, `dienstplaner/src/MeineTeilenFenster.tsx`, `dienstplaner/src/Termine.tsx`, `dienstplaner/src/App.tsx`, `ui/ct/ich.ts`, `ui/teilen/planBlattPdf.ts`, `ui/bedienung/FilterKnopf.tsx`
- **Automatisiert:** ja – `shared/dienstplan/meineBlatt.test.ts` (aus `einteilungenAus`: Sortierung, Ortszeit, zugesagt/angefragt, leer), `dienstplaner/src/MeineTeilen.test.tsx` (Menüeintrag nur bei „Meine“, frisch gelesen, Fehler mit „Erneut versuchen“), `ui/ct/ich.test.ts` und `dienstplaner/src/start.test.ts` (Nachname), `ui/bedienung/FilterKnopf.test.tsx` + `ui/bedienung/leistenKnoepfe.test.ts` (Filter am Handy nur Symbol); von Hand bleiben Aussehen und Teilen-Menü
- **Historie:** E8-3 (05.11.2026, Entwurf `e8-teilen.html`)

</details>

### TF-ABLAUF-25 · Planen: Monat anklicken, ＋ im Zeitraum, „Auswertung“ mit eigenem Zeitraum, Scroll-Leiste

**Das brauchst du:** Planen am Rechner mit Terminen in mehreren Monaten, vergangene mit Einteilungen; eine Maus ohne
seitliches Rad (oder das Trackpad nicht benutzen).

**Das muss passieren:** Der Zeitraum lässt sich direkt per Monat wählen, um einzelne Termine erweitern, und die
„Auswertung“ hat einen eigenen Zeitraum. Dass die Matrix seitlich weitergeht, sieht man an der Leiste.

1. Zeitraum-Knopf → Menü: **Ab heute**, darunter **Monat** mit Jahr ‹ › und zwölf Monatsfeldern (Punkt = laufender
   Monat), darunter **Eigener Zeitraum**. **Dez** → das Menü schließt, die Matrix zeigt alle Dezember-Termine. Mit ‹ beim
   Jahr gehen auch vergangene Monate.
2. Zeitraum-Knopf antippen → im Fenster unter „Ab heute“ **＋ Späteren Termin dazunehmen** (seit B3 dort statt neben dem Knopf; das Fenster bleibt offen) → ein einzelner Termin nach dem Dezember kommt dazu (nicht der ganze Januar); der Knopf
   zeigt die Spanne und darunter „Dezember 2026 + 1 Termin · n Termine“. Die Matrix bleibt dabei stehen (kein „wird
   geladen“). **＋ Früheren Termin dazunehmen** nimmt einen Termin davor dazu. Ausgeblendete Veranstaltungen (Filter) zählen nicht.
3. Im Menü ist der Dezember weiter blau. **›** (rechts im Rahmen des Zeitraums) springt zum Januar – das ＋ fällt weg.
4. **Auswertung** → der Knopf zeigt „Nächste 3 Monate · n Termine“ mit der Spanne ab heute; gezählt wird dort. Im
   Menü oben **Nächste 3 Monate** und **Letzte 3/6/12 Monate** statt „Ab heute“, darunter Monatsfelder und eigener Zeitraum.
5. Zurück auf **Matrix** → die Matrix hat ihren eigenen Zeitraum behalten. Seite neu laden → beide Zeiträume sind noch da.
6. Viele Termine (z. B. ein Monat mit Gebetsabenden): unten an der Matrix steht **immer** eine graue Scroll-Leiste, auch
   ohne zu scrollen; mit der Maus ziehen schiebt die Termine seitlich.
7. Abwesenheiten (Musik-App): dort sind die Monatsfelder vor dem laufenden Monat gesperrt.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/zeitraum.ts`, `shared/dienstplan/plan.ts`, `ui/bedienung/ZeitraumKnopf.tsx`, `ui/abwesenheiten/AbwesenheitenSeite.tsx`, `dienstplaner/src/Planen.tsx`, `dienstplaner/src/planenAnsicht.ts`, `dienstplaner/src/Planen.module.scss`
- **Automatisiert:** ja – `shared/ct/zeitraum.test.ts` (Letzte N Monate, ＋ zählt nach Filter, Vorlauf, gemerkt), `shared/dienstplan/plan.test.ts` (`planAusschnitt` aus `planAus`), `ui/bedienung/ZeitraumKnopf.test.tsx` (Monatsfelder, Jahr, Vergangenheit, Grenzen), `dienstplaner/src/Planen.test.tsx` (Monat, ＋ ohne Vorgeladenes, leises Nachladen, eigener Zeitraum „Auswertung“ getrennt gemerkt), `ui/design/matrixScrollLeiste.test.ts` (Regel für die Scroll-Leiste), `client/src/pages/Availability.test.tsx`; von Hand bleibt, ob die Leiste im Browser wirklich dauerhaft steht
- **Historie:** E9-3 (05.11.2026, Entwurf `e9-zeitraum-scrollen.html`, Wünsche aus dem ersten Planen in Live)

</details>

### TF-ABLAUF-26 · Filter nach Kalender (Dienste und Planen)

**Das brauchst du:** Dienstplaner mit Terminen aus mindestens zwei Kalendern (z. B. Gottesdienste und
Gemeindeveranstaltungen), darunter ein umbenannter Gottesdienst (z. B. „Ostergottesdienst“).

**Das muss passieren:** Im Filter steht oben „Kalender“; ein abgehakter Kalender blendet seine Termine aus, egal wie sie
heißen.

1. **Dienste** → „Alle“ → **Filter**: oben **Kalender** mit den Kalendern der Termine (nach Namen), darunter
   **Veranstaltungen**.
2. „Gemeindeveranstaltungen“ abhaken → Gebetsabend & Co. verschwinden, der umbenannte Gottesdienst bleibt. Unter
   „Veranstaltungen“ steht kein „Gebetsabend“ mehr. Am Knopf steht die Zahl der ausgeblendeten Häkchen.
3. Seite neu laden → die Wahl ist noch da.
4. **Planen** → **Filter**: Kalender, Veranstaltungen, Gruppen. Kalender abhaken → die Spalten fallen weg.
5. Zeitraum = ein Monat, **＋** rechts → der nächste Termin aus einem **angehakten** Kalender kommt dazu; ein Termin im
   abgehakten Kalender dazwischen wird übersprungen.
6. Liegen alle geladenen Termine in einem Kalender, fehlt der Abschnitt „Kalender“.
7. **„Alle“ und „Keine“** unter jedem Abschnitt (Dienste, Planen, dort auch „Gruppen“, und Verfügbarkeit): „Keine“ → die
   Liste ist leer und sagt „Nichts eingeblendet …“; ein Häkchen setzen → nur das steht da; „Alle“ → alles ist wieder da,
   in „Planen“ auch einzeln abgehakte Dienste.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/kalenderFilter.ts`, `shared/dienstplan/termine.ts`, `shared/dienstplan/plan.ts`, `dienstplaner/src/terminAbschnitte.ts`, `dienstplaner/src/Termine.tsx`, `dienstplaner/src/Planen.tsx`, `dienstplaner/src/usePlanZeitraum.ts`, `dienstplaner/src/auswahl.ts`, `dienstplaner/src/planenAnsicht.ts`, `client/src/utils/kalenderFilter.ts`, `ui/bedienung/filterAbschnitt.ts`, `ui/bedienung/FilterKnopf.tsx`, `shared/dienstplan/planFilter.ts`, `dienstplaner/src/gruppenAbschnitt.ts`, `ui/abwesenheiten/AbwesenheitenSeite.tsx`
- **Automatisiert:** ja – `shared/ct/kalenderFilter.test.ts` (Name aus dem Termin, ohne Kalender sichtbar, ausgeblendete wählbar, gemerkte IDs), `shared/dienstplan/termine.test.ts` (Kalender am Termin, Veranstaltungen nur aus angehakten Kalendern, mit „Meine“), `dienstplaner/src/Termine.test.tsx` + `dienstplaner/src/Planen.test.tsx` (Abschnitt oben, blendet aus, gemerkt, ＋ überspringt, ohne zweiten Kalender kein Abschnitt), `dienstplaner/src/geraet.test.ts`, `client/src/utils/kalenderFilter.test.ts`; „Alle | Keine“: `ui/bedienung/FilterKnopf.test.tsx`, `shared/dienstplan/planFilter.test.ts`, `dienstplaner/src/Termine.test.tsx`, `dienstplaner/src/Planen.dienstFilter.test.tsx`, `dienstplaner/src/Abwesenheiten.werkzeug.test.tsx`; 22 Gegenproben einzeln rot; von Hand bleibt der Blick auf echte Kalender
- **Historie:** Wunsch 6 (09.11.2026, Entwurf `w6-kalender-filter.html`; Live gemessen: außer dem Kalender keine Kategorie am Termin); „Alle | Keine“ 16.12.2026

</details>

### TF-ABLAUF-27 · Einteilen und senden direkt in der Termin-Ansicht

**Das brauchst du:** Dienstplaner als Planer einer Dienstgruppe; ein kommender Termin mit einem freien Platz in dieser
Gruppe; dazu an einem **anderen** Termin schon ein Entwurf (in „Planen“ angelegt). Test-Instanz verschickt echte
Mitteilungen – nur senden, wenn das gewollt ist.

**Das muss passieren:** In der Termin-Ansicht wird eingeteilt wie in der Matrix; gesendet wird nur, was an diesem Termin
steht.

1. Termin öffnen → unter „Dienste“ ist ein freier Platz der eigenen Gruppe rot **„frei“** und antippbar; im Kopf neben dem
   Teilen-Knopf steht die Hilfe **„?“** (öffnet „Hilfe · Termin“: „Freien Platz antippen zeigt „Wer kann?“ …“). Plätze fremder
   Gruppen sind nicht antippbar.
2. „frei“ antippen → **„Wer kann?“** (Titel „Dienst · Tag“), dasselbe Fenster wie in „Planen“. Jemanden wählen → das
   Fenster schließt, am Platz steht der Entwurf blau gestrichelt, Meldung „… eingetragen – noch nicht gesendet“.
3. Unten die Leiste **„1 Entwurf noch nicht gesendet · an diesem Termin“** mit **Alle verwerfen** und **Ansehen und senden**.
4. Einen belegten Platz antippen → zurückziehen oder ersetzen wie in der Matrix; den Entwurf antippen → Entwurfs-Fach.
5. In der Gruppenüberschrift rechts der **Zauberstab** → automatische Planung nur für diesen Termin.
6. **Ansehen und senden** → nur die Entwürfe dieses Termins; darunter „An einem anderen Termin liegen noch Entwürfe – die
   sendest du unter „Planen“.“ Senden → danach zeigt die Ansicht ohne Neuladen, was jetzt in ChurchTools steht; die
   Leiste ist weg. In „Planen“ steht der Entwurf des anderen Termins weiter da.
7. Ohne Planen-Recht (andere Person): Plätze nur ansehen, kein Hilfe-Knopf, kein Zauberstab, keine Leiste.
8. Am Handy: Leiste „1 Entwurf · Verwerfen · Ansehen & senden“; „Ansehen & senden“ öffnet ein Fenster in der Mitte, das über der Leiste und der Reiterleiste liegt.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `dienstplaner/src/useEinteilen.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `dienstplaner/src/PlanPlaetze.tsx`, `dienstplaner/src/Planen.tsx`, `dienstplaner/src/PlanAnsicht.tsx`, `dienstplaner/src/SendenFach.tsx`, `dienstplaner/src/useEntwuerfe.ts`, `dienstplaner/src/planEntwuerfe.ts`, `dienstplaner/src/App.tsx`
- **Automatisiert:** ja – `dienstplaner/src/TerminAnsicht.test.tsx` (Planer/kein Planer, Entwurf am Platz, Leiste „an diesem Termin“, nur dieser Termin gesendet, danach leise neu, Zauberstab, Handy, keine Nachfrage fremder Termine), `dienstplaner/src/planEntwuerfe.andere.test.ts`, `dienstplaner/src/Planen.test.tsx` (unverändert grün nach dem Umzug in `useEinteilen`); 15 Gegenproben einzeln rot; von Hand bleibt das echte Senden
- **Historie:** Fund F1 aus dem Test von v0.2.0 (08.11.2026), Entwurf `f1-termin-planen.html` (09.11.2026)

</details>

### TF-ABLAUF-28 · Von der Startseite direkt hin: Gruppe in Planen, Termin per Titel

**Das brauchst du:** Dienstplaner als Planer von mindestens zwei Dienstgruppen; auf der Startseite „Als Nächstes“ und
„Deine nächsten Dienste“ mit Einträgen.

**Das muss passieren:** Ein Tipp auf der Startseite führt ohne Umweg an die richtige Stelle.

1. Startseite → Karte **Planen** → eine Gruppe (z. B. „Technik · 27 Plätze frei“) antippen → Planen öffnet sich mit
   **nur dieser Gruppe** und dem Zeitraum **heute bis in 6 Wochen**; oben steht – **blau hinterlegt**, nicht rot –
   „Nur Technik · nächste 6 Wochen – von der Startseite, nur für jetzt.“ Die freien Plätze in der Matrix ergeben dieselbe
   Zahl wie auf der Startseite. Auch der Termin-Kopf (am Handy die Datumszettel) zählt **nur Technik**: „alles besetzt“,
   wenn Technik dort voll ist, auch wenn andere Gruppen noch Lücken haben; „—“, wo Technik an dem Termin keinen Dienst hat.
2. Einen Termin im Kopf antippen → Termin-Ansicht → „‹ Planen“ → wieder nur Technik, derselbe Zeitraum.
3. **Gewohnte Ansicht** → Planen mit dem eigenen gemerkten Filter und Zeitraum. Auch über den Reiter „Planen“ kommt der
   gewohnte Stand – der Besuch hat nichts verstellt. Spaltenbreite, die man währenddessen ändert, bleibt gemerkt.
4. Im Besuch im Filter eine zweite Gruppe anhaken → oben „Eigene Auswahl“, beide Gruppen sichtbar.
5. Startseite: Datum oder Titel unter **Als Nächstes** antippen → Termin-Ansicht dieses Termins. Ebenso in **Deine
   nächsten Dienste** und **Für dich offen** der Titel („Video Regie · Gottesdienst“) oder die Datumskachel; „Tauschen“,
   „Zusagen“ usw. bleiben eigene Knöpfe.
6. Planen am Handy: Datum oder Titel des Termins oben öffnen die Termin-Ansicht (wie „Ablauf & Dienste“); in der Tabelle
   öffnet auch die Datumskachel im Spaltenkopf den Termin.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/Startseite.tsx`, `dienstplaner/src/TerminLink.tsx`, `dienstplaner/src/reiter.ts`, `dienstplaner/src/App.tsx`, `dienstplaner/src/Planen.tsx`, `dienstplaner/src/PlanAnsicht.tsx`, `shared/dienstplan/start.ts`
- **Automatisiert:** ja – `shared/dienstplan/start.test.ts` (`planenZeitraum` gegen die Zählung der Karte), `dienstplaner/src/reiter.test.ts` (Adresse `#/planen/gruppe/<id>`), `dienstplaner/src/Planen.test.tsx` (Besuch: Zeitraum, nur eine Gruppe, Gemerktes bleibt, „Eigene Auswahl“, „Gewohnte Ansicht“; Titel/Kachel am Handy und im Tabellenkopf), `dienstplaner/src/App.test.tsx` (zurück aus dem Termin in den Besuch), `dienstplaner/src/Startseite.test.tsx` (Gruppe → Adresse, Titel und Kachel → Termin); 17 Gegenproben einzeln rot
- **Historie:** Wünsche 7 und 8 (Alwin 09.11.2026, Bild der Startseite v0.3.0; entschieden 11.11.2026)

</details>

### TF-ABLAUF-29 · Planen: Ansicht „Personen“ (Raster, nur ansehen)

**Das brauchst du:** Dienstplaner als Planer; Dienste, deren ChurchTools-Gruppen Mitglieder haben (am besten Musik mit
zwei Diensten, in denen dieselbe Person steht, und ein Dienst aus Technik); mindestens eine eingetragene Abwesenheit, die
einen Termin im Zeitraum trifft; ein Konto **mit** und eines **ohne** das Recht „Abwesenheiten sehen“ (bzw. „Abwesenheiten
verwalten“).

**Das muss passieren:** Dieselben Termine wie die Matrix als Raster – wer wann eingeteilt, abwesend oder noch frei ist.

1. **Planen** → oben **Matrix | Personen | Auswertung** → **Personen**: Spalten = die Termine der Matrix (gleicher
   Zeitraum, gleiche Filter), davor **Name** und **Einsätze**; ein Block je Dienst, darin die Personen alphabetisch.
2. Eine Person, die in zwei Diensten Mitglied ist, steht in **beiden** Blöcken, jeweils mit „auch …“ neben dem Namen. Ist sie
   an einem Tag in beiden Diensten eingeteilt, steht in jeder Zelle der andere als grauer Text „+ Gesang“.
3. Die Zelle zeigt den Dienst als farbigen Tag: **Haken** = zugesagt, **Kreis mit ?** = angefragt, **blau** = Entwurf
   (gestrichelt mit „?“ = Anfrage, durchgezogen mit Haken = direkt; einen Entwurf in der Matrix anlegen, wieder zu „Personen“
   wechseln). „Einsätze“ zählt zugesagt + angefragt und gültige Entwürfe (seit P2a-2, TF-ABLAUF-33).
4. **Filter** → die Gruppe Technik ausblenden: Wer an einem Tag im Ton eingeteilt ist, zeigt in der Musik-Zeile blass und
   schräg „+ Ton (Technik)“.
5. Abwesenheit: grauer Tag mit dem **Grund**; eine mehrtägige, die vor dem Zeitraum begann, deckt den ersten Termin mit ab.
   Ist die Person dort zugleich eingeteilt, stehen beide da, der graue Tag mit **rotem Rand**.
6. Unten je Block eine Zeile **Gäste** (Plätze mit Namen ohne Person), ganz unten **Noch offen**: je Termin die freien Plätze
   als rote Tags („Gesang ×2“) – dieselbe Zahl wie „N frei“ im Kopf der Matrix. Ein Dienst mit „Namen verbergen“ zeigt nie
   einen Namen.
7. Maus über einem Namen (am Handy antippen) hebt **alle** Zeilen dieser Person hell hervor; noch einmal antippen nimmt es
   zurück. Wo man nicht eintragen darf (Dienst nur ansehen, Entwürfe nicht bereit), tut ein Klick in eine Zelle nichts
   (Eintragen per Klick: TF-ABLAUF-32; bestehende Einteilung anklicken: TF-ABLAUF-37).
8. Konto **ohne** das Recht: im Block steht ruhig „Abwesenheiten nicht sichtbar“ statt leerer Zellen.
9. Am Handy dieselbe Tabelle, **waagerecht scrollbar**, die Namensspalte bleibt stehen.
10. Verbindung kurz kappen oder ChurchTools bremsen lassen, Ansicht öffnen: Scheitert nur eine Gruppe, steht in **ihrem** Block
    ein Hinweis mit **„Nochmal versuchen“**, die anderen Blöcke bleiben; danach holt der Knopf nur diese Gruppe.
11. Hatte ein Gerät „Wer wie oft?“ gemerkt (vor 16.11.2026), zeigt es die „Auswertung“, nicht das Raster.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/personenRaster.ts`, `shared/dienstplan/personenDaten.ts`, `shared/dienstplan/plan.ts`, `shared/dienstplan/termine.ts`, `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/ladePersonen.ts`, `dienstplaner/src/usePersonenDaten.ts`, `dienstplaner/src/personenFarben.ts`, `dienstplaner/src/Planen.tsx`, `dienstplaner/src/planenAnsicht.ts`, `dienstplaner/src/usePlanZeitraum.ts`
- **Automatisiert:** ja – `shared/dienstplan/personenRaster.test.ts` (Blöcke und Zeilen, Mitglied ohne Einsatz, Eingeteilte ohne Mitgliedschaft, Café mit mehreren Gruppen, Einsätze, „+ …“ auch für ausgeblendete Gruppen, Abwesenheit mehrtägig/mit Uhrzeit/mit Warnung, Gäste, Verborgene, „Noch offen“ = `terminStand`, Entwürfe, Ladezustand), `shared/dienstplan/personenDaten.test.ts`, `dienstplaner/src/ladePersonen.test.ts` (Recht ja/nein, Seitenteilung, Fehlerzweige einzeln, höchstens vier gleichzeitig), `dienstplaner/src/usePersonenDaten.test.tsx`, `dienstplaner/src/Planen.personen.test.tsx` (Umschalter, Laden, Fehler im Block, Hervorheben, Klick ohne Wirkung), `dienstplaner/src/geraet.test.ts` (gemerktes „personen“ → „Auswertung“); 22 Gegenproben einzeln rot; von Hand bleiben echte Rechte, echte Abwesenheiten und der Blick am Handy
- **Historie:** Wunsch 5 (Alwin 05./06.11.2026, Entwurf `e9-personen-v3.html`; P0 gemessen 13.11.2026), Scheibe P1
</details>

### TF-ABLAUF-30 · Planen: einzelne Dienste ausblenden, Block in „Personen“ zuklappen

**Das brauchst du:** Dienstplaner als Planer; eine Dienstgruppe mit mindestens drei Diensten (am besten Technik mit Ton,
Bild, Licht), in der an einem Tag dieselbe Person in zwei Diensten steht (z. B. Ton und Bild); danach zwei Termine mit
freien Plätzen in Bild.

**Das muss passieren:** Man blendet nur den Dienst aus, der stört – nicht gleich die ganze Gruppe – und sieht danach nur
noch, was zählt.

1. **Planen → Filter**: Unter **Gruppen** steht unter jeder Gruppe mit mehreren Diensten die Liste ihrer Dienste, eingerückt,
   jeder mit eigenem Haken. Eine Gruppe mit nur einem Dienst hat keine Liste.
2. **Bild** abhaken: Die Gruppe Technik zeigt einen **Strich** statt Haken, am Filter-Knopf steht **1**. In der **Matrix**
   fehlt die Zeile Bild; **Termin-Kopf**, Füllbalken und die Zeile der Gruppe („N frei“) zählen **ohne** Bild (am Handy auch der
   Zettel und die Datumsleiste); unten „Ansehen und senden“ ist davon unberührt.
3. **Personen**: Es gibt keinen Block Bild; in der Zeile der Person im Ton steht am selben Tag blass **„+ Bild“** (ohne
   „(Technik)“). **Noch offen** nennt Bild nicht. **Auswertung** zählt Bild ebenfalls nicht mit.
4. Die ganze Gruppe Technik ausblenden: In „Personen“ steht bei Personen aus anderen Gruppen wie bisher „+ Ton (Technik)“.
5. Den **Gruppenhaken mit Strich** antippen: Alle Dienste der Gruppe sind wieder an. Den Haken noch einmal antippen: Gruppe
   aus, alle ihre Dienste abgehakt. Alle Dienste einer Gruppe **einzeln** abhaken: Der Gruppenhaken ist dann ebenfalls aus.
6. Das Gerät merkt sich die Wahl: App neu laden → derselbe Filter. Über **Teilen** → Plan: Der ausgeblendete Dienst steht
   nicht im PDF.
7. **Personen**: Den Kopf eines Dienstes („Ton · 5 Personen“) antippen → nur der Kopf bleibt, die Zeilen und Gäste sind weg,
   **Noch offen** zählt den Dienst weiter. Noch einmal antippen klappt auf. Zuklappen ist **kein** Ausblenden: Der Filter
   ändert sich nicht.
8. Von der Startseite aus **Planen** → eine Gruppe (z. B. „Technik“) antippen: Es stehen **alle** Dienste der Gruppe da, auch
   wenn Bild im Filter ausgeblendet ist. **Gewohnte Ansicht** → wieder ohne Bild. Im Besuch einen Dienst abhaken: oben „Eigene
   Auswahl“, danach ist der gemerkte Filter unverändert.
9. Der **Regler** in der Gruppenzeile (Plätze) zeigt weiter **alle** Dienste der Gruppe, auch den ausgeblendeten.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/planFilter.ts`, `shared/dienstplan/personenRaster.ts`, `shared/dienstplan/werWieOft.ts`, `shared/dienstplan/plan.ts`, `dienstplaner/src/Planen.tsx`, `dienstplaner/src/gruppenAbschnitt.ts`, `dienstplaner/src/planenAnsicht.ts`, `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/PlanAnsicht.tsx`, `dienstplaner/src/Auswertung.tsx`, `ui/bedienung/FilterKnopf.tsx`
- **Automatisiert:** ja – `shared/dienstplan/planFilter.test.ts` (gezeigte Gruppen, freie Plätze neu gezählt, Termin-Stand, alle Dienste einzeln aus = Gruppe aus, Umschalten), `shared/dienstplan/personenRaster.test.ts` („+ Gesang“ blass ohne Gruppenzusatz, mit Gruppenzusatz bei ausgeblendeter Gruppe, „Noch offen“), `dienstplaner/src/Planen.dienstFilter.test.tsx` (Menü mit Strich, Matrix, Kopf/Füllbalken/Zettel, Personen, Block zuklappen, Auswertung, Besuch von der Startseite, Lese-Toleranz), `dienstplaner/src/Planen.teilen.test.tsx`, `dienstplaner/src/Planen.plaetze.test.tsx`, `ui/bedienung/FilterKnopf.test.tsx`, `dienstplaner/src/geraet.test.ts`; 17 Gegenproben einzeln rot; von Hand bleibt der Blick am Handy und im echten ChurchTools
- **Historie:** Wunsch 10 (Alwin 16.11.2026: „Ich will z. B. nur Bild rausfiltern“)

</details>

### TF-ABLAUF-31 · Planen: Fokus-Modus – eine Person im ganzen Plan anleuchten

**Das brauchst du:** Dienstplaner als Planer; mehrere Termine im Zeitraum, in denen dieselbe Person in verschiedenen Diensten
steht (am besten einmal zugesagt, einmal angefragt, einmal als Entwurf), ein freier Platz und mindestens ein Gast.

**Das muss passieren:** Man sieht auf einen Blick, wo jemand eingeteilt ist – in allen Ansichten und an allen Terminen.

1. **Rechner, Matrix:** Mit der Maus über den Namen eines belegten Platzes fahren → rechts erscheint ein kleines
   **Fadenkreuz-Symbol**. Anklicken: Alle Plätze dieser Person sind **gelb umrandet** (zugesagt grün, angefragt „?“, Entwurf
   blau gestrichelt bleiben im Platz sichtbar), andere nicht. Das Fenster „zurückziehen oder ersetzen“ geht **nicht** auf. Oben
   steht „Fokus: <Name> · N Einsätze in M Terminen · 1 angefragt · 1 Entwurf“ und „Fokus aus“.
2. Einen **Gast** und einen Namen mit „Namen verbergen“ anfahren: kein Symbol. Den Namen **antippen** öffnet wie gewohnt das
   Fenster; dort oben **„Im Plan hervorheben“** (bei Gästen nicht) → Fenster zu, Fokus auf diese Person.
3. **Handy:** Einen belegten Platz **lang drücken** (eine halbe Sekunde, nicht wischen) → Fokus; kein Fenster. Kurz tippen
   öffnet das Fenster wie immer. Die Leiste bleibt beim Blättern zwischen den Terminen; auf dem Zettel ist der Platz umrandet.
4. **Personen** und **Auswertung** wählen: Der Fokus **bleibt**. In „Personen“ sind **alle Zeilen** der Person (in jedem
   Dienst) gelb hinterlegt und umrandet, der Name fett. Einen anderen Namen antippen: Der Fokus wechselt (immer nur eine
   Person); denselben noch einmal antippen: Fokus aus.
5. **Lupe „Person hervorheben“** (Rechner: rechts neben den Reitern; Handy: in der Werkzeugzeile; ein Tipp klappt das Feld auf, Esc oder ✕ klappt zu): „da“ tippen → Vorschläge mit Kreis, Name und Diensten
   (nur Eingeteilte, nur Treffer am Namensanfang); wählen → Fokus. Pfeiltasten und Enter gehen auch.
6. Im **Filter** einen Dienst ausblenden, in dem die fokussierte Person steht: Sie wird dort nicht umrandet (die Zeile fehlt),
   die Leiste zählt den Einsatz aber mit und sagt „· 1 ausgeblendet“. Ein **abgesagter** Termin zählt nicht mit.
7. **„Wer kann?“** an einem freien Platz öffnen: Unter jedem Namen steht „Im Plan, ±7 Tage: …“ mit seinen Einsätzen in der
   Nähe, oder „noch nichts“. **„im Plan zeigen“** bei einem Kandidaten → Fenster zu, die Person ist im Fokus, unter „Fokus aus“
   steht **„‹ Zurück zu ‚Wer kann?‘ für Ton · So, 20.12.“** (und **„Hier eintragen“**, wo du dort Entwürfe anlegen darfst).
8. **Zurück** → dasselbe Fenster für denselben Platz, der Fokus bleibt. Noch einmal „im Plan zeigen“ und **„Hier eintragen“** →
   Hinweis „… eingetragen – noch nicht gesendet“, der Entwurf steht im Platz, die Zeile „Zurück“ ist weg, der Fokus bleibt und
   zählt den Entwurf. (Nichts geht an ChurchTools, bevor du „Ansehen und senden“ wählst.)
9. **Fokus aus** → Umrandungen und Leiste sind weg. Fokus setzen, den Reiter wechseln (z. B. Start) und zurück zu Planen: Der
   Fokus ist **beendet**. App neu laden: auch nicht gemerkt.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/fokus.ts`, `dienstplaner/src/Planen.tsx`, `dienstplaner/src/Fokus.tsx`, `dienstplaner/src/PlanPlaetze.tsx`, `dienstplaner/src/useLangDruck.ts`, `dienstplaner/src/useEinteilen.tsx`, `dienstplaner/src/WerKann.tsx`, `dienstplaner/src/BelegtFach.tsx`, `dienstplaner/src/PersonenRaster.tsx`, `ui/design/_farben.scss`
- **Automatisiert:** ja – `shared/dienstplan/fokus.test.ts` (wer steht am Platz, Zählen mit abgesagten/ausgeblendeten/Entwurf, Vorschläge, Einsätze ±7 Tage, Texte), `dienstplaner/src/Planen.fokus.test.tsx` (Umrandung in Matrix/Zettel/Personen, Leiste, Fokus aus, Ansichtswechsel, Verlassen, Fenster-Knopf, Symbol ohne Fenster, langes Drücken mit Fake-Timern, Suchfeld, „Wer kann?“ Mini-Zeile/zeigen/Zurück/Hier eintragen gegen dieselbe Funktion wie die Wahl), `dienstplaner/src/Planen.personen.test.tsx`; 23 Gegenproben einzeln rot (die Sperre „Symbol öffnet kein Fenster“ ist doppelt gesichert – eigener Knopf neben dem Platz und `stopPropagation` – und nur beides zusammen entfernt macht Tests rot); von Hand bleiben das echte Hover-Symbol mit der Maus, das lange Drücken am Handy und das Aussehen in Hell und Dunkel
- **Historie:** Wunsch 11 (Alwin 16.11.2026, Entwurf `e11-fokus.html`, Farbe A Gelb)

</details>

### TF-ABLAUF-32 · Planen: Personen – Eintragen per Klick in die Zelle

**Das brauchst du:** Dienstplaner als Planer, der Entwürfe anlegen darf (Schublade der Dienstgruppe bereit); ein Dienst
(z. B. Ton) mit mindestens vier Terminen: einer mit freiem Platz, an dem niemand etwas Besonderes hat, einer, an dem eine
Person im Ton am selben Tag schon in einem anderen Dienst (z. B. Gesang) steht, einer, an dem ein Mitglied der Gruppe
abwesend ist, und einer, an dem der Dienst **voll** ist (alle Plätze besetzt). Dazu eine eingeteilte Person (zugesagt).

**Das muss passieren:** Ein Klick in eine leere Zelle trägt als Entwurf ein; nur bei einem Grund zum Nachdenken kommt vorher
ein Fenster.

1. **Planen → Personen.** Mit der **Maus** über eine leere Zelle im Block Ton fahren: blauer Rahmen, blasse blaue Fläche, ein
   **„+“** rechts. Über eine Zelle mit Einteilung (✓ oder ?): nur eine blasse Tönung, kein „+“ (Klick: TF-ABLAUF-37); in einem
   Dienst, den man nur ansehen darf: nichts.
2. **Klick** in die leere Zelle (Person ohne Besonderheit): sofort ein **Entwurf** (blau, gestrichelt, „?“ = Anfrage), Hinweis
   „… eingetragen – noch nicht gesendet“, unten die Leiste **Ansehen und senden** zählt mit. Kein Fenster. In der Matrix steht der
   Entwurf auf dem **ersten freien Platz** dieses Dienstes an diesem Termin.
3. **Klick auf den eigenen Entwurf** in der Zelle: er wird **direkt** (Klick-Zyklus, TF-ABLAUF-35); ein weiterer Klick nimmt ihn weg
   („Entwurf entfernt.“), die Zelle lädt wieder zum Eintragen ein.
4. Person mit **„+ Gesang“** am selben Tag: Klick → Fenster „Bitte prüfen“: „<Name> ist am Fr, 20.11. schon bei Gesang
   eingeteilt. Trotzdem für Ton eintragen?“ **Abbrechen** → nichts. Noch einmal klicken, **Trotzdem eintragen** → Entwurf.
5. Person, die **abwesend** ist (Zelle schraffiert, Grund als Text): Fenster mit Grund und Zeitraum („… abwesend: Urlaub (28.11.–30.11.)“), dazu die
   gleiche Frage. Ist sie zugleich in einem anderen Dienst eingeteilt: **ein** Fenster mit beiden Sätzen.
6. Termin, an dem der Dienst **voll** ist: Klick in eine leere Zelle → Fenster „Ton ist voll“: „Ton am 27.11. ist voll (2 von
   2).“ mit **Platz dazunehmen (3)** (TF-ABLAUF-38). **Abbrechen** → nichts wird eingetragen.
7. Klick auf eine **bestehende Einteilung** (zugesagt, angefragt): öffnet das Fenster „zurückziehen oder ersetzen“ (TF-ABLAUF-37).
   Klick auf den **Namen**: setzt weiter den Fokus; ein Klick in eine Zelle tut das nicht.
8. **Tastatur:** mit Tab zu einer leeren Zelle (Rahmen), Enter → dasselbe wie der Klick; der Vorleser nennt „Daniel F. für Ton am
   Fr, 20.11. eintragen“.
9. **Handy:** leere, eintragbare Zellen zeigen ein blasses „+“ (kein Hover); Antippen wie der Klick; die Fenster passen auf den
   Bildschirm.
10. Ein Konto, das den Dienst nur ansehen darf, oder ein Dienst ohne Entwurfs-Schublade: keine „+“, kein Rahmen, kein Klick.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/personenEintragen.ts`, `shared/dienstplan/personenRaster.ts`, `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/PersonenRaster.module.scss`, `dienstplaner/src/useEinteilen.tsx`, `dienstplaner/src/planSicht.ts`, `dienstplaner/src/planEntwuerfe.ts`, `dienstplaner/src/Planen.tsx`
- **Automatisiert:** ja – `shared/dienstplan/personenEintragen.test.ts` (freier Platz ohne Entwurf, Aktion je Zelle: eintragen/voll/wegnehmen/nichts, Texte, Warnung einzeln und beides), `dienstplaner/src/Planen.p2a.test.tsx` (Klick → Entwurf mit denselben Angaben wie „Wer kann?“, Leiste, Entwurf wegnehmen mit Version, fremder Entwurf, Warnfenster anderer Dienst/abwesend/beides mit Abbrechen und „Trotzdem“, voll, kein Recht/keine Schublade/nicht geladen/nur lesen, Doppelklick, Fehlerhinweise, Klick neben dem Knopf, Fokus bleibt), `dienstplaner/src/Planen.personen.test.tsx`, `dienstplaner/src/Planen.fokus.test.tsx`; Gegenproben einzeln rot; von Hand bleiben Hover (Rahmen, „+“), Touch-„+“ und das Aussehen in Hell und Dunkel
- **Historie:** Wunsch 5 (Alwin 16.11.2026, Entwurf `e9-p2-eintragen.html`, Variante B), Scheibe P2a
</details>

### TF-ABLAUF-33 · Planen: Entwürfe zählen mit, abgesagte Termine nehmen keine Einträge an

**Das brauchst du:** Dienstplaner als Planer, der Entwürfe anlegen darf; ein Dienst (z. B. Ton) mit einem Termin, an dem **ein
Platz frei** ist, einer eingeteilten Person (zugesagt) im selben Dienst und **einem abgesagten Termin** mit freien Plätzen.

**Das muss passieren:** Zahlen und Knöpfe stimmen mit den Entwürfen überein – in der Matrix und in „Personen“ gleich.

1. **Matrix:** Am Termin mit einem freien Platz steht im Kopf „1 frei“, der Füllbalken ist nicht voll. Freien Platz antippen,
   jemanden als **Entwurf** eintragen: sofort „alles besetzt“, Balken voll, in der Gruppenzeile der Haken – **ohne** zu senden.
2. Den Entwurf wieder entfernen: „1 frei“ ist zurück.
3. Eine eingeteilte Person antippen → **zurückziehen** (Entwurf): am Termin steht „1 frei“ mehr. Stattdessen **ersetzen**:
   die Zahl der freien Plätze bleibt.
4. **Personen:** In einem Block (Ton) unter „Einsätze“ und in der Fußzeile **„Noch offen“** die Zahlen merken. Eine leere
   Zelle anklicken (Entwurf): „Einsätze“ der Person **+1**, „Noch offen“ dieses Termins **−1**. Den eigenen Entwurf anklicken
   (weg): beides wieder wie vorher.
5. Ein Entwurf, der **veraltet** ist (in ChurchTools hat inzwischen jemand anderes den Platz belegt): zählt nicht.
6. **Teilen / PDF:** „Plan teilen“ mit einem offenen Entwurf: die roten „N frei“ im PDF zeigen weiter den
   Stand von ChurchTools (der Entwurf ist noch nicht verbindlich).
7. **Abgesagter Termin, Matrix:** der freie Platz ist **kein Knopf** (nichts öffnet „Wer kann?“); Namen und bestehende
   Einteilungen stehen da wie bisher. Der Zauberstab füllt ihn nicht.
8. **Abgesagter Termin, Personen:** in der abgesagten Spalte kein Rahmen, kein „+“, kein Eintragen; ein **eigener Entwurf**
   dort lässt sich per Klick wegnehmen. An den anderen Terminen unverändert. Ein **vergangener**, nicht abgesagter Termin: weiter eintragbar (Nachtragen).
9. **Handy:** Datumsleiste, Zeile unter dem Titel und Gruppenzeile zeigen dieselben Zahlen wie am Rechner.
10. **Platz übernehmen:** Dienst, der voll ist, bei einer Person „Zurückziehen“ (Matrix, Entwurf). In „Personen“ in die Zelle
    einer anderen Person klicken: kein Fenster „voll“, sondern Hinweis „Y statt X eingetragen – noch nicht gesendet“; in der
    Matrix steht dort „Y statt X“. Warnungen (abwesend, anderer Dienst) kommen wie sonst. Y wieder wegnehmen: der Platz ist
    wieder X (kein „Zurückziehen“ mehr). Gibt es zugleich einen freien Platz ohne Entwurf, bekommt der den Eintrag.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/platzNachEntwurf.ts`, `shared/dienstplan/plan.ts`, `shared/dienstplan/personenRaster.ts`, `dienstplaner/src/PlanAnsicht.tsx`, `dienstplaner/src/PlanPlaetze.tsx`, `dienstplaner/src/useEinteilen.tsx`, `dienstplaner/src/planEntwuerfe.ts`
- **Automatisiert:** ja – `shared/dienstplan/platzNachEntwurf.test.ts` (Regel je Fall, passt zu `platzPerson`, `terminStand`/`gruppenFrei`, `PlanGruppe.frei` bleibt ChurchTools), `shared/dienstplan/personenRaster.test.ts` („Entwürfe zählen mit“), `dienstplaner/src/Planen.p2a2.test.tsx` (Kopf, Balken, Gruppenzeile, Handy, abgesagte Spalte in Matrix und „Personen“, Eintragen/Wegnehmen ändert die Zahlen), `dienstplaner/src/planEntwuerfe.zauber.test.ts`; Gegenproben je Stelle einzeln rot; von Hand bleiben Teilen/PDF und das Aussehen
- **Historie:** Wunsch 5 (Alwin 16.11.2026), Scheibe P2a-2
</details>

### TF-ABLAUF-34 · Planen: Personen – Zauberstab je Dienst

**Das brauchst du:** Dienstplaner als Planer; „Planen“ → **Personen**; mindestens zwei Dienste derselben Dienstgruppe (z. B. Ton
und Licht) mit freien Plätzen an **mehreren** kommenden Terminen, ein **abgesagter** Termin mit freien Plätzen im Zeitraum.

**Das muss passieren:** Der Zauberstab im Dienst-Block schlägt nur für diesen Dienst vor – im selben Fenster wie in der Matrix.

1. Im Kopf des Blocks **Ton** steht rechts neben „N Personen“ ein **Zauberstab**. Nur an Blöcken, in denen es etwas zu füllen
   gibt und in denen du planen darfst (Gruppen, die du nur ansehen darfst: kein Knopf).
2. Zauberstab antippen: das Fenster **„Automatische Planung · Ton“** zeigt nur Plätze von **Ton**, an allen gezeigten
   Terminen – **nicht** den abgesagten, nicht vergangene Termine, nicht Licht.
3. **Als Entwurf übernehmen:** die Vorschläge stehen in „Personen“ als **Entwurf** (blau, gestrichelt, „?“); „Einsätze“ und
   „Noch offen“ zählen mit; „Ansehen und senden“ zeigt sie. Gesendet ist noch nichts.
4. Sind in Ton alle freien Plätze besetzt oder haben einen Entwurf, ist **kein Zauberstab** mehr im Ton-Block; Licht behält seinen.
5. **Matrix:** der Zauberstab in der Gruppenzeile (und je Termin) arbeitet wie bisher – für alle Dienste der Gruppe.
6. **Handy:** der Block-Kopf klebt links beim waagerechten Scrollen; der Zauberstab ist erreichbar und öffnet dasselbe Fenster.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/useEinteilen.tsx`, `dienstplaner/src/planEntwuerfe.ts`, `dienstplaner/src/planSicht.ts`
- **Automatisiert:** ja – `dienstplaner/src/Planen.p2z.test.tsx` (Knopf je Block da/nicht da, Fenster nur dieser Dienst und nur gezeigte, nicht abgesagte/vergangene Termine, Übernehmen legt Entwürfe an und die Zahlen ziehen mit, Handy, Matrix unverändert), `dienstplaner/src/planEntwuerfe.zauber.test.ts` (ein Dienst statt der Gruppe); Gegenproben je Teil einzeln rot; von Hand bleibt das Aussehen im Block-Kopf
- **Historie:** Wunsch 5 (Alwin 16./17.11.2026), Scheibe P2z
</details>

### TF-ABLAUF-35 · Planen: Anfrage oder direkt – Vorgabe je Dienst, Klick-Zyklus, Abwesenheit schraffiert

**Das brauchst du:** Dienstplaner als Planer, der Entwürfe anlegen darf; ein Dienst (z. B. Ton) mit mehreren freien Plätzen an
kommenden Terminen, ein zweiter Dienst derselben Gruppe (z. B. Licht); ein Mitglied, das an einem Termin **abwesend** ist, und
eine Person, die zugleich abwesend **und** eingeteilt ist. Am besten dieselbe Person in „Personen“ und in der Matrix ansehen; die
Prüfung in Hell **und** Dunkel, am Rechner und am Handy.

**Das muss passieren:** Ob neue Einteilungen als Anfrage oder direkt beginnen, entscheidet eine Einstellung je Dienst auf diesem
Gerät – nie ein Klick aus Versehen.

1. **Matrix:** Am Namen jedes planbaren Dienstes steht ein kleines **rundes Symbol**, blau: **„?“** (Umriss) = neue Einteilungen
   beginnen als Anfrage. Mit der Maus darüber: Tooltip „Neue Einteilungen für Ton: Anfrage – ändern“ und ein blasser Ring. In
   Diensten, die du nicht planen darfst, gibt es kein Symbol.
   Dasselbe Symbol steht in „Personen“ im **Kopf jedes Dienst-Blocks**, neben dem Zauberstab, und öffnet dasselbe Fenster.
2. Das Symbol **antippen**: es öffnet nur ein kleines Fenster **„Vorgabe · Ton“** mit **Anfrage | direkt**, dem Satz „direkt = ohne
   Rückfrage als zugesagt eintragen, z. B. für Prediger“, dem Link „Für alle Dienste übernehmen“ und dem Hinweis „Gilt auf diesem
   Gerät“. Es wird **nichts** umgeschaltet, bevor du im Fenster wählst. Auch am Handy gut zu treffen (die Tippfläche ist größer als das Symbol).
3. **direkt** wählen: das Symbol wird zum **gefüllten Haken**. Seite neu laden: es bleibt so (gemerkt auf diesem Gerät). Auf einem
   anderen Gerät oder Browser gilt es nicht. Licht bleibt „?“.
4. **„Für alle Dienste übernehmen (direkt)“**: jeder Dienst zeigt den Haken; mit „Anfrage“ und dem Link darunter geht alles zurück.
5. **Neue Entwürfe folgen der Vorgabe:** Ton auf direkt – in „Wer kann?“ eine Person wählen, den Zauberstab (Matrix oder Block
   „Personen“) übernehmen: die Entwürfe sind **direkt** (Matrix: Schild „direkt“; „Personen“: Haken). Bei Licht (Anfrage) entstehen
   Anfragen. **Bestehende Entwürfe bleiben**, wie sie waren.
6. **Personen, Klick-Zyklus** (Ton auf Anfrage): leere Zelle → 1. Klick: Entwurf **Anfrage** (gestrichelter Rahmen, „?“ im
   gefüllten Kreis – auch im Dunkelmodus gut lesbar); 2. Klick auf den Entwurf: **direkt** (durchgezogener Rahmen, Haken); 3. Klick: **weg**. Steht Ton auf direkt, entsteht beim 1. Klick
   gleich „direkt“, der 2. nimmt weg. Das **Warnfenster** (am Tag schon in einem anderen Dienst, abwesend) kommt nur beim 1. Klick.
7. **Ansehen und senden:** jede Zeile sagt **„Anfrage an …“** oder **„Direkt zuteilen: …“**, oben stehen beide Zahlen – zur Kontrolle.
   Das Wort heißt überall „direkt“, nirgends „fest“.
8. **Abwesenheit in „Personen“:** Die Zelle eines abwesenden Mitglieds ist **schraffiert**, der Grund steht als Text mit dem
   Abwesend-Symbol, **kein Kasten**. **Dunkelmodus:** dieselbe Schraffur in der helleren Farbe, der Text hell und gut lesbar.
9. **Warnfall** (abwesend UND eingeteilt oder Entwurf): die Zelle ist **rot schraffiert** mit einem **2 px roten Rahmen** rundherum; davor
   steht nur das **durchgestrichene Abwesend-Symbol** (kein Grund als Text – der steht im Tooltip und im Warnfenster); mit der Maus und per Tastatur ist die Zelle weiter klickbar wie vorher.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/modusVorgabe.ts`, `shared/dienstplan/personenEintragen.ts`, `shared/dienstplan/personenRaster.ts`, `dienstplaner/src/VorgabeFach.tsx`, `dienstplaner/src/PlanAnsicht.tsx`, `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/PersonenRaster.module.scss`, `dienstplaner/src/useEinteilen.tsx`, `dienstplaner/src/planenAnsicht.ts`, `dienstplaner/src/Planen.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `ui/design/_farben.scss`, `ui/design/_variables.scss`
- **Automatisiert:** ja – `shared/dienstplan/modusVorgabe.test.ts`, `shared/dienstplan/personenEintragen.test.ts` (Zyklus-Entscheidung), `shared/dienstplan/personenRaster.test.ts` (Modus je Zelle), `dienstplaner/src/geraet.test.ts` (gemerkte Vorgabe lesen), `dienstplaner/src/Planen.p2m.test.tsx` (Symbol im Block-Kopf von „Personen“, Warnfall nur mit Symbol vor dem Tag, Zyklus mit Versions-Schutz, Warnfenster nur beim ersten Klick, Vorgabe → erster Klick, Symbol öffnet nur das Fenster, gemerkt nach Neuaufbau, „Für alle“, „Wer kann?“ und Zauberstab folgen der Vorgabe, Bestehendes bleibt, Abwesenheit und Warnfall als Klassen, Modus in der Zelle), `dienstplaner/src/TerminAnsicht.test.tsx` (Vorgabe gilt auch dort); Gegenproben je Teil einzeln rot; von Hand bleiben das Aussehen (Schraffur, roter Rahmen, Symbol, Hover-Ring) in Hell und Dunkel, am Rechner und am Handy
- **Historie:** Wunsch 2 und Wunsch 1 (Alwin 17.11.2026, Entwurf `e9-p2-modus.html`: Abwesend D, Matrix G4), Scheibe P2m
</details>

### TF-ABLAUF-36 · Hilfe „?“ statt langer Erklär-Absätze

**Das brauchst du:** Dienstplaner als Planer (für „Planen“ und die Termin-Ansicht), am Rechner und am Handy, Hell und Dunkel.

**Das muss passieren:** Unter den Seiten „Planen“, „Dienste“ und in der Termin-Ansicht steht kein langer Erklär-Absatz mehr.
Die Erklärung steht in einem Fenster hinter dem Knopf **„?“**, in kurzen Abschnitten mit zwei, drei Stichpunkten.

1. **Planen:** Unter der Tabelle steht kein Absatz. Rechts in der Werkzeugzeile liegt **Hilfe** seit B3 im **⋯**-Menü (ganz unten,
   mit Symbol) – auch am Handy erreichbar.
2. **⋯ → Hilfe** → Fenster **„Hilfe · Planen“** mit den Abschnitten „Was du siehst“, „Werkzeugzeile“, „Eintragen“, „Anfrage oder direkt“,
   „Plätze und Zauberstab“, „Senden“, „Filter und Fokus“. Es scrollt, wenn es länger ist als der Bildschirm.
3. Schließen mit dem **X** oben rechts und mit **Esc**; ein Tipp daneben schließt ebenfalls.
4. **Dienste:** Rechts in der Werkzeugzeile liegt **Hilfe** seit B4 im **⋯**-Menü (nach „Teilen“, falls „Meine“ gewählt ist) →
   „Hilfe · Dienste“. Die Fußnote unter der Liste ist weg, ein eigenes „?“ gibt es dort nicht mehr.
5. **Termin-Ansicht (nur als Planer):** neben dem Teilen-Symbol steht **„?“** → „Hilfe · Termin“. Ohne Planen-Recht gibt es
   den Knopf nicht.
6. **Bleibt, wo es ist:** kurze Hinweise in Fenstern und an Bedienelementen, Lade-, Fehler- und Leer-Texte und Warnungen
   („Hier liegt ein Entwurf …“, „Abwesenheiten nicht sichtbar“, „Noch keine …“).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/bedienung/HilfeKnopf.tsx`, `ui/bedienung/HilfeKnopf.module.scss`, `dienstplaner/src/hilfeTexte.ts`, `dienstplaner/src/Planen.tsx`, `dienstplaner/src/Termine.tsx`, `dienstplaner/src/TerminAnsicht.tsx`
- **Automatisiert:** ja – `ui/bedienung/HilfeKnopf.test.tsx` (Knopf, Fenster, X, Esc), `dienstplaner/src/Planen.test.tsx`, `dienstplaner/src/Termine.test.tsx`, `dienstplaner/src/TerminAnsicht.test.tsx` (Knopf da, Absatz weg, Kernsatz in der Hilfe); Gegenprobe (Knopf raus) rot; von Hand bleibt das Aussehen am Handy und im Dunkeln
- **Historie:** Wunsch Alwin 17.11.2026: „Muss der lange Text da stehen? Das wird niemals jemand lesen.“
</details>

### TF-ABLAUF-37 · Planen: Personen – bestehende Einteilung per Klick bearbeiten

**Das brauchst du:** Dienstplaner als Planer, der Entwürfe anlegen darf (Schublade der Dienstgruppe bereit); ein Termin, an dem
im Ton eine Person **zugesagt**, eine **angefragt** und ein **Gast** eingetragen ist. Dazu ein Konto, das den Dienst nur ansehen
darf (für Schritt 8).

**Das muss passieren:** Ein Klick auf eine bestehende Einteilung öffnet **dasselbe Fenster wie in der Matrix** beim Antippen
des belegten Platzes – keine zweite Logik, kein eigenes Fenster.

1. **Planen → Personen.** Klick auf die Zelle einer **zugesagten** Person (auch auf den Tag in der Zelle): Fenster
   „Ton · Fr, 20.11.“ mit „<Name> – hat zugesagt.“, **Andere Person wählen** und **Zurückziehen**. Genauso bei **angefragt**
   („angefragt, noch keine Antwort.“) und bei einem **Gast** in der Zeile „Gäste“.
2. **Zurückziehen** → Hinweis „<Name> wird beim Senden zurückgezogen – noch nicht gesendet.“ Die Zelle steht jetzt wie in der
   Matrix **rot gestrichelt**, mit rotem „−“ und **durchgestrichenem** Namen (Tooltip „Entwurf, wird zurückgezogen“); unten zählt die Leiste
   „Ansehen und senden“. In der Matrix steht derselbe Platz rot durchgestrichen.
3. **Klick auf die durchgestrichene Zelle** → das Entwurfs-Fenster der Matrix. **Entfernen** nimmt das Zurückziehen zurück: die
   Zelle ist wieder ein normales ✓ und anklickbar wie vorher.
4. Noch einmal die Einteilung anklicken → **Andere Person wählen** → „Wer kann?“ für genau diesen Platz („… statt <Name>“) →
   eine Person wählen. In „Personen“ steht die **neue Person als blauer Entwurf in ihrer Zeile**, die bisherige Person
   **durchgestrichen**. Klick auf die durchgestrichene Zelle öffnet den Ersetzen-Entwurf.
5. Ein **Gast**, den ein Entwurf wegnimmt, steht ebenfalls rot durchgestrichen in der Zeile „Gäste“; Klick → Entwurfs-Fenster.
6. Klick auf den **Namen** der Person setzt weiter den Fokus (kein Fenster); ein Klick auf den **eigenen** Entwurf einer Person
   (blau) bleibt der Zyklus Anfrage → direkt → weg (TF-ABLAUF-35).
7. **Abgesagter Termin:** Wie in der Matrix lässt sich ein belegter Platz dort weiter antippen (zurückziehen/ersetzen); neu
   eintragen geht dort nicht (TF-ABLAUF-33).
8. Konto, das den Dienst **nur ansehen** darf: die Zellen sind keine Knöpfe, ein Klick tut nichts. Dienst **ohne Schublade**
   (Entwürfe nicht bereit): das Fenster am belegten Platz geht auf, nennt Name und Stand und sagt, was fehlt – wie in der
   Matrix; die durchgestrichene Zelle ist dort kein Knopf.
9. **Tastatur:** Tab auf die Zelle, Enter → dasselbe wie der Klick; der Vorleser nennt „Anna Test für Ton am Fr, 20.11.:
   Einteilung öffnen“ bzw. „… Entwurf öffnen“. **Handy:** Antippen genauso, das Fenster passt auf den Bildschirm.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/personenEintragen.ts`, `shared/dienstplan/personenRaster.ts`, `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/PersonenRaster.module.scss`, `dienstplaner/src/_zurueck.scss`, `dienstplaner/src/Planen.module.scss`, `dienstplaner/src/useEinteilen.tsx`, `dienstplaner/src/planSicht.ts`, `dienstplaner/src/hilfeTexte.ts`
- **Automatisiert:** ja – `shared/dienstplan/personenEintragen.test.ts` (Aktion `belegt`/`entwurfFach`, Platz ohne Entwurf, veraltet, `gastAktion`), `shared/dienstplan/personenRaster.test.ts` (Zustand `zurueck` bei Zurückziehen und Ersetzen, kein Warnfall, veraltet, Gast), `dienstplaner/src/Planen.p2b.test.tsx` (Klick → `BelegtFach`, Zurückziehen → durchgestrichen, Klick → `EntwurfFach`, Entfernen, angefragt, Gast, Andere Person wählen → Ersetzen-Entwurf, Fokus-Klick, ohne Recht, ohne Schublade); Gegenproben einzeln rot; von Hand bleibt das Aussehen (Rot gestrichelt, Hell/Dunkel, Handy)
- **Historie:** Wunsch 5 (Alwin 16./17.11.2026, Entwurf `e9-p2-eintragen.html` Fall 7), Scheibe P2b
</details>

### TF-ABLAUF-38 · Planen: Personen – Plätze einstellen und „Platz dazunehmen“

**Das brauchst du:** Dienstplaner als Planer, der Entwürfe anlegen darf; ein Dienst (Ton) mit einem Termin „2 von 3“ (ein Platz offen),
einem **vollen** Termin (2 von 2) und einem vollen Termin, an dem schon ein Entwurf liegt. Dazu ein Konto, das den Dienst nur ansehen darf.

**Das muss passieren:** Plätze lassen sich in „Personen“ sofort einstellen – auch mit Entwürfen am Dienst (sie gehen mit);
„Platz dazunehmen“ erhöht den Platz in ChurchTools und trägt die Person danach als Entwurf ein.

1. **Planen → Personen.** Am Ende des Blocks Ton steht die Zeile **„Plätze“**: je Termin „2 von 3“. Freie Plätze **rot**, voll grau,
   ohne Plätze **„aus“**. Ein Entwurf auf einem freien Platz zählt mit („3 von 3“) – genauso wie bei „Noch offen“.
2. **Klick** auf die Zahl (oder auf den roten Tag in „Noch offen“): Fenster „Plätze – Ton · Fr, 27.11.“ mit − / + und „belegt 2 · Plätze 3 · frei 1“.
   **−** → „Ton: jetzt 2 Plätze.“, **+** mehrmals geht ohne Obergrenze. Es gilt sofort, ChurchTools schickt nichts.
3. **−** ist **aus** (Hinweis „Erst jemanden herausnehmen“), wenn alle Plätze belegt sind. Liegt an Ton an diesem Termin ein **Entwurf**
   auf einem **freien** Platz: **+** geht (der Entwurf zieht auf seine neue Platznummer um, er bleibt am selben Menschen), **−** hört bei den
   Plätzen mit Inhalt auf – „Auf den freien Plätzen liegen Entwürfe – zum Verkleinern erst einen entfernen.“ Ein Entwurf auf einem
   **belegten** Platz (Zurückziehen, Ersetzen) hält die Zahl nicht fest. Nur mit einem Konto, das die Entwürfe der Gruppe nicht ändern
   darf: − und + sind aus, „Hier liegt ein Entwurf – erst senden oder entfernen.“
   **Nach + oder −:** der Entwurf steht in der Matrix weiter am selben Dienst (nicht als Schild „Entwurf ohne Platz“), in der Sende-Liste
   unverändert; nach dem Senden landet die Person auf dem richtigen Platz.
4. Voller Termin, Klick in die leere Zelle einer Person → Fenster „Ton ist voll“ mit „Ton bekommt sofort einen dritten Platz (in
   ChurchTools gespeichert). <Name> wird als Entwurf eingetragen.“ → **Platz dazunehmen (3)**. Ergebnis: Ton hat 3 Plätze (Zeile
   „Plätze“), die Person steht als **Entwurf** in der Zelle, unten zählt die Leiste. In ChurchTools hat Ton jetzt 3 Plätze, die Person
   ist **nicht** eingeteilt.
5. Entwurf wieder wegnehmen: der dritte Platz **bleibt** (so gewollt).
6. Voller Termin **mit Entwurf**: **Platz dazunehmen** geht trotzdem (der Entwurf geht mit); danach steht die neue Person auf dem neuen
   Platz, der alte Entwurf unverändert an seinem Platz. Kein Fenster „Erst senden oder Entwürfe entfernen“ mehr.
7. **Abgesagter Termin:** die Zahl steht da, ist aber kein Knopf. Konto **ohne Recht**: ebenfalls keine Knöpfe.
8. **Handy (375 px):** Zeile und Fenster sind benutzbar, nichts läuft aus dem Bild.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/platzNachEntwurf.ts`, `shared/dienstplan/personenRaster.ts`, `shared/dienstplan/personenEintragen.ts`, `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/PlatzFenster.tsx`, `dienstplaner/src/PlatzRegler.tsx`, `dienstplaner/src/PlaetzeFach.tsx`, `dienstplaner/src/useAnzahlSetzen.ts`, `dienstplaner/src/usePlatzDazu.ts`, `dienstplaner/src/Planen.tsx`
- **Automatisiert:** ja – `shared/dienstplan/platzNachEntwurf.test.ts` (`plaetzeStand`), `shared/dienstplan/personenRaster.test.ts` (Zeile „Plätze“, `plaetzeZelleText`), `shared/dienstplan/personenEintragen.test.ts` (`voll`, `platzDazuText`), `shared/dienstplan/umnummerieren.test.ts` + `entwuerfe.test.ts` (Entwürfe beim Ändern der Platzzahl mitnehmen: Regel, `entwurfUmziehen`), `dienstplaner/src/plaetzeGrenze.test.ts` (Untergrenze fürs „−“), `dienstplaner/src/Planen.alleDienste.test.tsx` (planbarer Dienst ohne Platz steht in Matrix und Filter, lässt sich einschalten; nur sehen = keine Leerzeile; Termin-Ansicht unverändert), `dienstplaner/src/Planen.p2c.test.tsx` (Zeile, Fenster, Untergrenze, Sperre nur ohne Schreibrecht, Neuladen der Entwürfe, Dazunehmen mit Entwurf, Fehlerzweige, Wartezeit, abgesagt, ohne Recht); Gegenproben einzeln rot; von Hand bleibt das Aussehen und der echte ChurchTools-Ablauf
- **Historie:** Wunsch 5 (Alwin 16./17.11.2026, Entwurf `e9-p2-eintragen.html` Fall 6 und 9), Scheibe P2c
</details>

### TF-ABLAUF-39 · Planen: Personen – Gäste von Hand eintragen

**Das brauchst du:** Dienstplaner als Planer, der Entwürfe anlegen darf; ein Dienst (Ton) mit einem Termin mit freien Plätzen, einem
Termin, an dem schon ein Gast steht, einem **vollen** Termin (2 von 2) und einem vollen Termin, an dem schon ein Entwurf liegt. Dazu ein
Konto, das den Dienst nur ansehen darf.

**Das muss passieren:** Ein Gast lässt sich in der Zeile „Gäste“ eintragen – als Entwurf auf einem freien Platz, ohne Anfrage.

1. **Planen → Personen.** Im Block Ton steht die Zeile **„Gäste“** – auch dort, wo noch kein Gast steht. Mit der Maus über eine leere
   Gäste-Zelle: blauer Rahmen und ein **„+“**; abgesagte Termine und Dienste, die du nur ansehen darfst: keine Knöpfe.
2. **Klick** in die leere Zelle: Fenster **„Gast eintragen – Ton · Fr, 20.11.“** mit dem Satz „Zum Beispiel ein Gastprediger …“ und dem
   Feld „z. B. Andreas Reimer“. Mit weniger als 2 Zeichen ist **Als Entwurf eintragen** aus; ab 2 Zeichen an; **Enter** trägt ein.
3. **Als Entwurf eintragen**: Hinweis „<Name> eingetragen – noch nicht gesendet.“, in der Zelle steht der Gast als **blaues Tag mit
   Stift** (durchgezogener Rahmen), die Zeile „Plätze“ und „Noch offen“ zählen ihn mit, unten die Leiste zählt mit. In der Matrix steht
   er auf dem **ersten freien Platz**. In ChurchTools ist noch nichts passiert.
4. Zelle mit Gast: ein kleines **„+“** neben dem Tag trägt einen **weiteren** Gast ein (nächster freier Platz). Klick auf einen
   **bestehenden** Gast: Fenster „Zurückziehen / Andere Person wählen“ (TF-ABLAUF-37); Klick auf einen **Gast-Entwurf**: Entwurfs-Fenster
   mit „Entfernen“.
5. **Voller Termin:** Klick in die leere Gäste-Zelle → dasselbe Fenster mit Feld **und** „Ton am 02.12. ist voll (2 von 2). Platz
   dazunehmen und eintragen?“; der Hauptknopf heißt **Platz dazunehmen (3)** (aus, bis ein Name da ist). Ergebnis: Ton hat 3 Plätze,
   der Gast steht als Entwurf auf dem neuen Platz (TF-ABLAUF-38). **Abbrechen** → nichts.
6. Voller Termin **mit Entwurf**: dasselbe Fenster mit Feld und **Platz dazunehmen (3)** – der vorhandene Entwurf geht mit, der Gast
   kommt auf den neuen Platz.
7. **Handy (375 px):** leere Gäste-Zellen zeigen ein blasses „+“; Antippen öffnet das Fenster, es passt auf den Bildschirm.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/personenEintragen.ts`, `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/GastFenster.tsx`, `dienstplaner/src/GastFeld.tsx`, `dienstplaner/src/gastName.ts`, `dienstplaner/src/WerKann.tsx`, `dienstplaner/src/usePlatzDazu.ts`, `dienstplaner/src/useEinteilen.tsx`, `dienstplaner/src/planSicht.ts`
- **Automatisiert:** ja – `shared/dienstplan/personenEintragen.test.ts` (`gastNeuAktion`), `dienstplaner/src/Planen.p2d.test.tsx` (Zeile immer da, Fenster, 2 Zeichen, Platz, „+“, Gast-Tags wie P2b, voll, Dazunehmen, Sperre, Rechte, abgesagt); Gegenproben einzeln rot; von Hand bleibt das Aussehen und der echte ChurchTools-Ablauf
- **Historie:** Wunsch 5 (Alwin 16./17.11.2026, Entwurf `e9-p2-eintragen.html` Fall 8), Scheibe P2d
</details>

### TF-ABLAUF-40 · Planen: alle Entwürfe auf einmal verwerfen

**Das brauchst du:** Dienstplaner als Planer einer Dienstgruppe; in „Planen“ mindestens drei Entwürfe (z. B. zwei eigene über
„Wer kann?“ und ein Gast), am besten dazu einer von einer **anderen** Person, die dieselbe Gruppe plant. Nichts senden.

**Das muss passieren:** Wer neu anfangen will, wirft mit einem Knopf alle Entwürfe weg – ohne jede Person einzeln
herauszunehmen. In ChurchTools ändert sich dabei nichts.

1. Die Entwürfe **in dieser Sitzung** anlegen und die Seite **nicht** neu laden (genau dieser Fall ging in der ersten Fassung
   schief). Unten die Leiste **„N Entwürfe noch nicht gesendet“** mit rotem **Alle verwerfen** links neben **Ansehen und senden**.
2. **Alle verwerfen** → Rückfrage **„Alle N Entwürfe verwerfen?“**: „Die Entwürfe werden gelöscht, ohne gesendet zu werden – in
   ChurchTools ändert sich nichts.“; liegt ein fremder darunter, steht dort „1 davon stammt von anderen Planern.“; zum Schluss
   „Das lässt sich nicht rückgängig machen.“ **Abbrechen** (oder Escape) → nichts passiert, alle Entwürfe bleiben.
3. Noch einmal, dann **Verwerfen** → der Knopf heißt kurz „Wird verworfen …“, danach Hinweis **„N Entwürfe verworfen.“**; die
   Matrix zeigt wieder „frei“, die Leiste ist weg, auch die Entwürfe des anderen Planers sind fort. Bei ihm verschwinden sie nach
   dem Neuladen.
4. In ChurchTools (Termin ansehen) steht niemand neu und niemand ist weg; Mitteilungen gehen keine raus.
5. **Termin-Ansicht** mit Entwürfen an diesem und an einem anderen Termin: **Alle verwerfen** nimmt nur die dieses Termins, der
   andere steht in „Planen“ weiter da.
6. **Handy (375 px):** Leiste „N Entwürfe · Verwerfen · Ansehen & senden“ passt in eine Zeile.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/useEinteilen.tsx`, `dienstplaner/src/useEntwuerfe.ts`, `dienstplaner/src/Planen.module.scss`, `dienstplaner/src/planEntwuerfe.ts`, `dienstplaner/src/ladeEntwuerfe.ts`
- **Automatisiert:** ja – `dienstplaner/src/Planen.test.tsx` (Rückfrage, alle gezählten entfernt samt fremden, mit Version, neu geladen, Bescheid; Abbrechen; Konflikt lässt die anderen weiterlaufen; frisch angelegter Entwurf; Gruppe aus der Zeile), `dienstplaner/src/useEntwuerfe.test.tsx` (`gruppeJe` wird mitgeführt), Leisten-Texte in `Planen.test.tsx` und `TerminAnsicht.test.tsx`; Gegenproben einzeln rot; von Hand bleibt das Aussehen und der echte ChurchTools-Ablauf
- **Historie:** Wunsch Alwin 18.11.2026 („komplett zurücksetzen, nicht alle Personen einzeln“), Knopf in der Leiste, auch fremde Entwürfe; Fund bei der Abnahme auf der Test-Instanz (18.11.2026): frisch angelegte Entwürfe fehlten in `gruppeJe` und wurden übersprungen
</details>

### TF-ABLAUF-41 · Planen: ruhige Werkzeugzeile – Ansicht, Zeitraum, Filter, „⋯“

**Das brauchst du:** Dienstplaner als Planer in der Test-Instanz (Termine, mindestens zwei Dienstgruppen, einige freie Plätze),
einmal am Rechner (1280 px) und einmal am Handy (390 px).

**Das muss passieren:** Über der Tabelle steht **eine** Zeile mit drei Bereichen und nur einem gefüllten Knopf (unten
„Ansehen und senden“). Alles Seltene liegt einen Klick tiefer; keine Funktion ist weg.

1. **Rechner:** links der Umschalter **Matrix · Personen · Auswertung**, **in der Fenstermitte** der Zeitraum als **ein gerahmtes
   Element** mit ‹ und › (auch dann in der Mitte, wenn rechts nur „Filter“ und „⋯“ stehen), rechts **Filter** und **⋯** – ohne Rahmen,
   erst beim Darüberfahren hinterlegt. Die **Lupe** steht rechts neben den Reitern (Start · Dienste · Planen …).
2. **⋯** antippen: **Ablauf bearbeiten** (nur Matrix, nur wo man Abläufe bearbeiten darf) · **Vorlagen** | **Erinnern** (nur mit
   Recht) · **Teilen** | **Hilfe** – jeder Eintrag mit Symbol. Jeden einmal antippen: das Menü geht zu, und die Sache öffnet sich
   (Ablauf bearbeiten: oben erscheint ein blauer **Fertig**-Knopf, im Menü fehlt dann der Eintrag; Vorlagen: die Seite
   „Ablaufvorlagen“; Erinnern, Teilen, Hilfe: ihr Fenster).
3. **Filter**: die Zahl am Knopf zählt ausgeblendete Einträge. Ganz unten der Abschnitt **Anzeige** mit **Breite Spalten** (früher
   zwei Symbole in der Zeile; gemerkt) – dieser Haken ändert die Zahl **nicht**.
4. **Zeitraum** antippen: unter „Ab heute“ **＋ Früheren / Späteren Termin dazunehmen**; das Fenster bleibt dabei offen.
5. **Lupe** antippen → Feld klappt auf; „da“ tippen → Vorschläge; wählen → Fokus. Esc oder ✕ klappt zu.
6. **Freie Plätze** sind ein graues, gestricheltes Feld mit „＋ frei“; rot ist nur die Zahl „N frei“ am Termin (und in der Gruppenzeile).
7. **Gruppenzeile** (z. B. „Technik“): Zauberstab und Regler erscheinen am Rechner erst, wenn die Maus auf der Zeile steht.
8. **Personen** und **Auswertung** wählen: dieselbe Zeile und dasselbe ⋯-Menü; „Breite Spalten“ fehlt im Filter (in der Auswertung stehen unter „Anzeige“ andere Haken).
9. **Handy:** oben ein **blauer Knopf mit dem Wort der Ansicht und Pfeil** (tippen → die drei Ansichten in einem Fenster), rechts daneben
   **Lupe, Filter, ⋯ – jeder mit Rahmen**; darunter der Zeitraum **gerahmt über die ganze Breite**. **⋯** öffnet ein Fenster „Mehr“
   mit denselben Einträgen (ohne „Ablauf bearbeiten“ – dort der Stift am Termin). Die Lupe legt sich beim Aufklappen über die obere
   Reihe. Zauberstab und Regler in den Gruppenköpfen sind immer sichtbar.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/bedienung/Werkzeugzeile.tsx`, `ui/bedienung/AnsichtWahl.tsx`, `ui/bedienung/MehrMenue.tsx`, `ui/bedienung/FilterKnopf.tsx`, `ui/bedienung/ZeitraumKnopf.tsx`, `ui/bedienung/SuchLupe.tsx`, `dienstplaner/src/Planen.tsx`, `dienstplaner/src/Terminleiste.tsx`, `dienstplaner/src/Fokus.tsx`, `dienstplaner/src/App.tsx`, `dienstplaner/src/ablaufBearbeiten.ts`, `dienstplaner/src/Planen.module.scss`
- **Automatisiert:** ja – `ui/bedienung/Werkzeugzeile.test.tsx`, `ui/bedienung/AnsichtWahl.test.tsx`, `ui/bedienung/MehrMenue.test.tsx` (jeder Eintrag einzeln, Rechner und Handy), `ui/bedienung/FilterKnopf.test.tsx` (Anzeige zählt nicht), `ui/bedienung/ZeitraumKnopf.test.tsx` (＋ im Fenster), `dienstplaner/src/Planen.werkzeug.test.tsx` (Reihenfolge, Menüeinträge, Handy), `dienstplaner/src/Planen.test.tsx`, `dienstplaner/src/MatrixAblauf.test.tsx`; von Hand bleibt der Eindruck (Mitte, Rahmen, Hover) im Browser und am Handy
- **Historie:** „Ruhige Bedienung“ B3 (20.11.2026, Entwurf `planen-ruhiger-v5.html`, Entscheidungen E2/E3/E5/E6/E9)
</details>

### TF-ABLAUF-42 · Dienste: ruhige Werkzeugzeile – „Meine | Alle“, Filter, „⋯“, leere Liste

**Das brauchst du:** Den Dienstplaner in der **Test-Instanz** (oder `?demo`), ein Konto mit eigenen Diensten und – für den leeren
Fall – eines ohne kommende Dienste.

**Das muss passieren:** Über der Karte steht **eine** Zeile ohne gefüllten Knopf; was selten ist, liegt im „⋯“-Menü; nichts ist weggefallen.

1. **Rechner:** links **Meine | Alle**, rechts **Filter** und **⋯** – ohne Rahmen, erst beim Darüberfahren hinterlegt. Die Zeile steht
   **über** der Karte, im Kopf der Karte steht keine Überschrift „Dienste“ mehr (das sagt der Reiter).
2. **⋯** antippen: **Teilen** (nur bei „Meine“) | **Hilfe**. Jeden einmal antippen: das Menü geht zu, „Teilen“ öffnet „Meine Dienste
   teilen“, „Hilfe“ das Fenster „Hilfe · Dienste“.
3. **Filter**: Kalender und Veranstaltungen wie bisher; die Zahl zählt ausgeblendete Einträge.
4. **Weitere Wochen laden** steht unter der Karte als stilles blaues Wort (vorher grauer Knopf „Weitere Termine laden“); beim Laden
   „wird geladen …“, gesperrt.
5. **Leere Liste** (Meine, keine Dienste): fetter Satz „In den nächsten 8 Wochen hast du keine Dienste.“ und darunter der Link
   **Alle Termine zeigen** – er schaltet auf „Alle“.
6. **Handy:** oben ein blauer Knopf **Meine ⌄** (tippen → Fenster mit Meine/Alle), rechts **Filter** und **⋯** mit Rahmen; **⋯** öffnet ein
   Fenster mit denselben Einträgen. Zusagen, Absagen und Tauschen unter den Zeilen bleiben, wie sie waren.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/Termine.tsx`, `dienstplaner/src/Termine.module.scss`, `dienstplaner/src/hilfeTexte.ts`, `ui/bedienung/TextKnopf.tsx`, `ui/bedienung/Werkzeugzeile.module.scss`
- **Automatisiert:** ja – `dienstplaner/src/Termine.test.tsx` (Zeile, Reihenfolge, Menü, Handy, leere Liste, „Weitere Wochen laden“), `dienstplaner/src/MeineTeilen.test.tsx`, `dienstplaner/src/App.test.tsx`, `ui/bedienung/TextKnopf.test.tsx`, `ui/bedienung/werkzeugzeileSpalten.test.ts`; von Hand bleibt der Eindruck im Browser und am Handy
- **Historie:** „Ruhige Bedienung“ B4 (20.11.2026, Entwurf `restliche-ruhiger-v2.html` Abschnitt 3, E24)

</details>

### TF-ABLAUF-43 · Einen Ablaufpunkt ansehen: „Position n/m“, Davor und Danach

**Das brauchst du:** Einen Termin mit Ablauf in Musik-App **und** Dienstplaner, mit einer Überschrift, einem Lied, einem Punkt mit
Bemerkung, Zuständigen (auch einem offenen Dienst) und einer Info je Dienstgruppe; einmal am Rechner/iPad, einmal am Handy (390 px).

**Das muss passieren:** Ein Tipp auf den **Punkt** (nicht auf die Lied-Karte, nicht auf die Kreise) zeigt **alle** Infos dieses Punkts und
lässt sich weiterblättern – wie in der ChurchTools-App. Überall (Rechner, iPad, Handy) ist es eine eigene Seite; am Rechner und iPad
steht der Inhalt in Lesebreite in der Mitte. Bearbeiten ändert sich nicht.

1. **Rechner/iPad (1280 und 1024 px):** einen Punkt ohne Lied antippen → **Seite** (kein kleines Fenster): oben **‹ Ablauf** und „Position 3/10“,
   darunter der Titel groß, dann Uhrzeit, Dauer, Zuständig (Kreis, Name, Dienst; offener Dienst rot mit „offen“), Bemerkung, Lied (nur bei
   Liedern) und „Infos je Gruppe“ (nur Gruppen mit Text). Der Inhalt steht **mittig, etwa 720 px breit**, Beschriftung links daneben; die Leiste
   **DAVOR / DANACH** unten geht über die **ganze Breite**. Zurück mit **‹ Ablauf** oder **Escape**.
2. **DANACH/DAVOR** blättern von Punkt zu Punkt, am Rechner auch **→** und **←** (nicht, solange der Cursor in einem Textfeld steht);
   **Überschriften werden übersprungen und nicht mitgezählt**. Am ersten Punkt ist DAVOR gesperrt, am letzten DANACH (die Pfeiltaste tut dort
   nichts). Es steht immer nur eine Seite da.
3. Ein **Lied** antippen (Punkt, nicht die Karte) → die Ansicht zeigt dazu die Lied-Karte mit Tonart · Tempo. Die Karte dort antippen →
   in der Musik-App das Liedblatt, im Dienstplaner die Lied-Ansicht; die Einzelansicht ist dann zu.
4. **Lied-Karte in der Liste** antippen → direkt das Liedblatt bzw. die Lied-Ansicht, **nicht** die Einzelansicht. Die **Kreise** öffnen weiter die
   Zuständigen am Knopf.
5. **Handy (375 px):** dieselbe Seite, nur schmal: die **Beschriftung steht über dem Wert** (nicht mehr daneben), **DAVOR** und **DANACH** zeigen
   Uhrzeit · Dauer, Titel und (seit 27.11.2026, wie die ChurchTools-App) die Zuständigen des Nachbarn in einer kleinen grauen Zeile. Antippen blättert; am Rand ist der Knopf grau und leer. **‹ Ablauf** (oder Escape) führt zur Liste zurück.
6. **Bearbeiten** (Musik-App): Zeile antippen öffnet wie bisher das Fenster „Punkt bearbeiten“ (Position, Titel, Dauer, Lied, Zuständig,
   Bemerkung, Infos je Gruppe) – unverändert. Der **blaue Streifen** an der Lied-Zeile und der rote Hinweis **„Moderation ?“** bei einem
   unbesetzten Dienst stehen in der Liste wie bisher.
7. **Dienstplaner, Matrix** (schmale Spalten): dort gibt es die Einzelansicht nicht – die Spalten bleiben wie vorher.
8. **Dienstplaner, Termin-Ansicht** (seit 21.11.2026, wie die Musik-App): Im Ablauf-Kopf stehen **Live** · **Musik-App** · **⋯** · **Bearbeiten**
   (am Handy alle mit Rahmen). **⋯** nennt **Spalten wählen** (kleines Fenster mit Häkchen, gemerkt auf dem Gerät) und **Ablauf zeigen**;
   jeden Eintrag einzeln antippen – die Anzeige geht auf. **Bearbeiten** → grünes **Eintrag hinzufügen** (am Handy der
   grüne Kreis), **⋯** (**Neu aufsetzen …**, mit Recht **Als Vorlage …**), blaues **Fertig**; an den Zeilen **kein Stift**, Zeile antippen
   öffnet „Punkt bearbeiten“. Die Lied-Karte öffnet die Lied-Ansicht, der Punkt daneben die Einzelansicht.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `ui/ablauf/PunktAnsicht.tsx`, `ui/ablauf/usePunktAnsicht.tsx`, `ui/ablauf/AblaufListe.tsx`, `ui/ablauf/liedMeta.ts`, `client/src/components/AgendaFullView.tsx`, `dienstplaner/src/TerminAblauf.tsx`, `dienstplaner/src/TerminAnsicht.tsx`
- **Automatisiert:** ja – `ui/ablauf/PunktAnsicht.test.tsx` (alle Infos, Überschriften übersprungen, Ränder, ← → mit Schutz im Eingabefeld, Escape/„‹ Ablauf“, Seite in allen Breiten mit Lesebreiten-Rahmen und Davor/Danach, Tipp-Ziele Karte gegen Punkt), `ui/design/punktSeite.test.ts` (Lesebreite 720 px, Beschriftung nur am Handy darüber), `client/src/components/AgendaFullView.test.tsx`, `dienstplaner/src/TerminAnsicht.test.tsx` (Abschnitt „wie in der Musik-App (B8)“: Einzelansicht als Seite mit Davor/Danach, Kopf in Stufen, kein Stift, Menüpunkt „Ablauf zeigen“, leises „Ablauf anlegen“); Gegenproben (Überschriften mitgezählt, Fenster statt Seite, Lesebreite, Pfeiltasten, Eingabefeld-Schutz, Handy-Beschriftung) einzeln rot; von Hand bleibt der Blick am Gerät
- **Historie:** „Ruhige Bedienung“ B8 (21.11.2026, Entwurf `musik-app-ruhiger-v5.html`, Entscheidungen E16–E21)

</details>

### TF-ABLAUF-55 · Dienstplaner: Predigtserie setzen, Schloss bei abgeschlossenem Ablauf

**Das brauchst du:** Die Test-Instanz, einen Termin mit Ablauf und das Recht „Ablauf bearbeiten“ in seinem Kalender; dazu einen zweiten
Termin, dessen Ablauf in ChurchTools abgeschlossen ist („Ablaufplan festlegen“). Einmal am Rechner/iPad, einmal am Handy (390 px).

**Das muss passieren:** Die Predigtserie, die man seit dem 26.11.2026 in der ChurchTools-App am Ablauf setzen kann, steht im Dienstplaner
über dem Ablauf und lässt sich dort setzen, ändern und entfernen – ohne dass sich am Ablauf sonst etwas ändert.

1. Termin **ohne** Serie öffnen: über dem Ablauf steht **keine** Zeile „Predigtserie“.
2. **Bearbeiten** → über dem Ablauf die Zeile **Predigtserie · keine ›**. Antippen → Fenster „Predigtserie“ mit einem Feld, Hinweis „Leer
   lassen = keine Predigtserie. Höchstens 100 Zeichen.“ Etwas eintippen (mit Leerzeichen am Rand) → **Speichern** → das Fenster schließt, die
   Zeile zeigt die Serie (ohne die Rand-Leerzeichen). Die Punkte und ihre Reihenfolge, der „Beginn“ und weggelassene Punkte sind unverändert.
3. **Fertig** → die Serie steht als leise Zeile über dem Ablauf. In der **ChurchTools-App** (oder im Web unter Ablaufpläne) steht dieselbe Serie.
4. **⋯ → Ablauf zeigen**: oben unter dem Titel „… · Predigtserie: …“. **Teilen** (Termin-PDF): im Untertitel „… Uhr · Predigtserie: …“.
5. Wieder **Bearbeiten** → Zeile antippen → Feld leeren → **Speichern** → die Zeile zeigt „keine“, nach **Fertig** ist sie weg; in ChurchTools ist
   die Serie entfernt.
6. Den **abgeschlossenen** Termin öffnen: neben „Ablauf“ steht ein kleines **Schloss** (Maus darüber: „In ChurchTools abgeschlossen“). Hat er eine
   Serie, steht sie da – im Bearbeiten lässt sie sich aber nicht antippen. Ein offener Termin hat kein Schloss.
7. Ein Termin, der sich den Ablauf mit einem anderen teilt (verknüpfte Termine): im Fenster steht zusätzlich „Gilt für alle Termine mit diesem
   Ablauf.“
8. **Matrix** (Planen, Rechner/iPad): Im **Spaltenkopf** steht die Serie kursiv mit kleinem Buch unter dem Termin-Namen, über dem
   Füllbalken – gut vom Status („3 frei“) zu unterscheiden. Ein langer Titel endet mit „…“, beim Darüberfahren steht er ganz da.
   Termine ohne Serie zeigen nichts. **⋯ → Ablauf bearbeiten**: die Serie wird blau und antippbar (öffnet „Predigtserie“), wo sie
   fehlt, steht leise „Predigtserie …“ – nur an Terminen mit Ablauf, mit Recht und nicht abgeschlossen. Der Kopf wird dabei nicht
   höher. Am Handy steht die Serie im Ablauf des gewählten Termins wie in der Termin-Ansicht.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/schreibKern.ts`, `ui/ablauf/PredigtserieFenster.tsx`, `dienstplaner/src/MatrixSerie.tsx`, `ui/ablauf/browserAblaufZugriff.ts`, `dienstplaner/src/TerminAblauf.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `dienstplaner/src/AblaufAnzeige.tsx`, `shared/ct/terminBlatt.ts`
- **Automatisiert:** ja – `shared/ct/predigtserie.test.ts` (Rumpf NUR `{ series }`, Kürzen, leer = `null`, 100/101 Zeichen, abgeschlossen → 423),
  `dienstplaner/src/TerminAnsicht.test.tsx` (Zeile nur wenn gesetzt, setzen/entfernen mit echtem Schreibweg, Hinweis bei geteiltem Ablauf, Schloss),
  `dienstplaner/src/AblaufAnzeige.test.tsx`, `shared/ct/terminBlatt.test.ts`, `dienstplaner/src/MatrixAblauf.test.tsx` (Spaltenkopf:
  Anzeige, Ändern im Bearbeiten, nur ansehen, abgeschlossen); Gegenproben (`items` im Rumpf, Schloss weg) einzeln rot; von Hand
  bleibt der Abgleich mit der ChurchTools-App
- **Historie:** 27.11.2026, gemessen an Test-Termin 160 (`server/scripts/probe-agenda-series.ts --serie-rumpf`)

</details>

### TF-ABLAUF-57 · „Live“: Starten erst am Termintag, Zurücksetzen, alter Start

**Das brauchst du:** Die Test-Instanz, einen Termin **in der Zukunft** (nicht heute) und einen **heutigen** Termin mit Ablauf, an dem du in einem Dienst mit „Live-Agenda steuern“ eingeteilt bist; dazu die ChurchTools-App oder -Web zum Starten. Eine zweite Person ohne Steuer-Recht. **Nichts davon auf der Live-Instanz.**

**Das muss passieren:** Aus der Erweiterung startet man Live nur am Termintag; wer es vorher in ChurchTools gestartet hat, kann es zurücksetzen – danach zählt nichts davon für ±, Rückblick und Ø.

1. Den **zukünftigen** Termin → **„Live“** öffnen: unten steht **kein „Starten“**, sondern leise „Starten ab Mo, 14.12.“ (Wochentag und Tag des Termins). Den **heutigen** Termin: „Starten“ ist da.
2. Beim zukünftigen Termin in der **CT-App oder CT-Web** die Live-Agenda starten → in der Live-Ansicht (nach spätestens 2,5 s) folgt „Jetzt“, die Leiste mit Zurück/Weiter ist da, der Satz „Starten ab …“ ist weg. Oben steht **„Live läuft seit … – zurücksetzen?“** mit Datum und Uhrzeit des Starts. Das **Zeitkonto** zeigt eine hohe Zahl und darunter klein **„Zählt seit dem Start am … – Live wurde vor dem Termintag gestartet.“** (beim heutigen Termin steht dieser Satz nicht). Die große Zahl im **Ring** (z. B. „−5169:45 über der Zeit“) steht ganz **innerhalb** des Rings – auch auf dem Handy.
3. **zurücksetzen?** antippen → Fenster „Live zurücksetzen?“ mit dem Text zu „nicht gestartet“, ±, Rückblick und Ø. **Abbrechen** → nichts passiert. Noch einmal, **Zurücksetzen** → die Ansicht steht auf „nicht gestartet“, der Hinweis ist weg, **„Starten ab …“** steht wieder da; die Live-Agenda in ChurchTools zeigt ebenfalls „nicht gestartet“.
4. Beim heutigen Termin Live starten, ein, zwei Mal weiter. Oben rechts **⋯ → Zurücksetzen** → Fenster, **Zurücksetzen** → „nicht gestartet“ und „Starten“ ist wieder da. Im **Rückblick** (nach einem neuen Durchgang bis „Ende“) taucht nichts von den Wechseln davor auf.
5. Mit der zweiten Person (ohne Recht) bei einem Termin, der in ChurchTools schon länger läuft: derselbe Satz „Live läuft seit …“, aber **ohne** Knopf; kein ⋯-Menü.
6. **Handy** (390 px): der Satz „Starten ab …“ steht mittig in der Leiste unten, das ⋯ öffnet ein Fenster mit „Zurücksetzen“, das Nachfrage-Fenster liegt **über** der Live-Ansicht (in der Erweiterung, nicht nur in der Entwicklerseite).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/LiveAnsicht.module.scss`, `dienstplaner/src/Rueckblick.tsx`, `shared/ct/liveVerlauf.ts`, `shared/ct/liveRueckblick.ts`, `shared/dienstplan/liveVerlaufSpeicher.ts`, `ui/fenster/ConfirmDialog.tsx`, `ui/fenster/FensterEbene.tsx`, `ui/bedienung/MehrMenue.tsx`
- **Automatisiert:** ja – `dienstplaner/src/LiveAnsicht.termintag.test.tsx` (Starten-Sperre mit fester Uhr: davor/genau um 0:00/Uhr läuft weiter/läuft schon/ohne Recht, Hinweis mit und ohne Steuer-Recht, Grund unter dem Zeitkonto bei altem Start und nicht bei Start am Termintag, kleinere Schrift für lange Zahlen im Ring (`ringLaenge` in `shared/ct/liveAgenda.test.ts`), ⋯-Menü nur mit Recht und laufendem Live, Nachfrage, Abbrechen, CT-Fehler, Verlauf mit `reset`, Termintag und Plan-Dauer in der Anzeige), `shared/ct/liveVerlauf.test.ts` (Reset, `vorTermin`, `ueberlang`, `durchgeklickt`, `gemessen`), `shared/ct/liveRueckblick.test.ts` (der 29.11. nachgestellt: Soundcheck, durchgeklickte Punkte, Beginn, Ø), `shared/dienstplan/liveVerlaufSpeicher.test.ts` (Schlüssel `r`), `dienstplaner/src/Rueckblick.test.tsx`; Gegenproben (Reset, vorTermin, überlang samt 4-Fachem, durchgeklickt samt Fortsetzung, Starten-Sperre, Hinweis, ⋯-Menü, Nachfrage, `FensterImBody`) einzeln rot; von Hand bleibt der Blick am Gerät und gegen die echte Live-Agenda
- **Historie:** 07.12.2026 Ring: lange Zahl ragte über den Ring (Testbau 07.12b, Termin 397); 07.12.2026 Grund unter dem Zeitkonto (Alwin, nach der Prüfung am 04.12.: „+2834:21 gespart“); 03.12.2026, nach dem 29.11. (Termin 839: am 26.11. gestartet, nie beendet, am Sonntag durchgeklickt); Bauplan Dienstplaner, Live-Ansicht 2 (L4)

</details>

### TF-ABLAUF-58 · „Live“ kompakt am Handy, Tabelle am iPad, Dauer je Punkt

**Das brauchst du:** Die Test-Instanz oder die Demo (`?demo`, Termin „Gottesdienst (Live-Probe)“), einen **heutigen** Termin mit
Ablauf, an dem du in einem Dienst mit „Live-Agenda steuern“ eingeteilt bist. Im Ablauf: ein Lied **ohne Dauer** direkt nach einem
Punkt mit Dauer und eine Info deiner Dienstgruppe an einem kommenden Punkt. Ein Handy (oder Breite 390) und ein iPad (quer und
hochkant). **Nichts davon auf der Live-Instanz.**

**Das muss passieren:** Am Handy bleibt Platz für den Ablauf, am iPad nutzt die Liste die ganze Breite als Tabelle, und jeder Punkt
nennt seine Dauer – auch die tatsächliche.

1. **Handy:** „Live“ öffnen und starten. Kreis, Zeitkonto und Ende stehen als **schmale Reihe** oben; nichts ragt rechts heraus.
   Darunter „Jetzt“, „Dann“ und der Ablauf – alles scrollt **zusammen**.
2. Nach unten scrollen, bis der große Titel weg ist: oben erscheint eine **schmale Zeile** „Titel · 3:58 noch · +6:47 ⌃“
   (Restzeit rot, wenn über der Zeit; Zeitkonto grün/rot). Ein Tipp darauf scrollt **nach oben**; dort verschwindet die Zeile.
3. Gescrollt lassen und **Weiter** drücken: die Ansicht **springt nicht** nach oben; der neue Punkt steht unter der schmalen Zeile
   im Bild, die Zeile zeigt seinen Titel. Ganz oben (Titel zu sehen) drückt man Weiter → die Ansicht bleibt oben.
4. **Dauer:** kommende Punkte grau „5 Min“, der laufende „0:10 / 20 Min“ (zählt mit), erledigte die **gelaufene Zeit** (z. B. „4:10“)
   mit ± daneben – grün „+0:50“ gespart, rot „−1:40“ überzogen. Ein durchgeklickter Punkt (unter 30 Sekunden) zeigt „–“. Der laufende
   Punkt hat noch kein ±, auch wenn er überzieht.
5. **Lied ohne Dauer:** läuft es mit dem aktuellen Punkt mit, steht es unter „Jetzt“ als eigene Zeile **„♪ Lied – … · ohne eigene
   Zeit“**, nicht mehr als „mit …“. In der Liste steht es weiter mit seiner Uhrzeit, ohne Dauer.
6. **iPad quer** (1180): die Liste ist eine **Tabelle** über die ganze Breite – Kopf „Zeit · Eintrag · Zuständig · <deine
   Dienstgruppe> · Dauer · ±“, der Kopf bleibt beim Scrollen stehen. Infos stehen in der Spalte der Dienstgruppe (nicht bei
   erledigten); eine Dienstgruppe ohne Infos in diesem Ablauf bekommt keine Spalte. Kreis, Zeitkonto und Ende stehen rechts.
7. **iPad hochkant** (820): Kreis, Zeitkonto und Ende stehen als **Reihe über „Jetzt“**, die Zahl passt in den kleineren Kreis;
   die Tabelle nutzt die volle Breite. Weiter drücken: der laufende Punkt bleibt in der Tabelle zu sehen (nicht unter dem Kopf).
8. Unter „Meine Anzeige“ die Infos ausschalten → keine Info-Spalte mehr, die Tabelle bleibt.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/LiveAnsicht.module.scss`, `shared/ct/liveVerlauf.ts`, `shared/ct/liveAgenda.ts`, `ui/bedienung/KlickZeile.tsx`
- **Automatisiert:** ja – `shared/ct/liveVerlauf.test.ts` (`dauerJePunkt`: Plan, laufend, erledigt mit ±, Überziehen ohne ±, ohne Lauf ab dem Stand, durchgeklickt, Ende/weggelassen/Lied ohne Dauer), `shared/ct/liveAgenda.test.ts` (`planDauerText`), `dienstplaner/src/LiveAnsicht.test.tsx` (Tabellenkopf nur mit Spalten, die Infos haben; Handy ohne Tabelle; feste Zeile mit nachgestelltem IntersectionObserver und Tipp nach oben; kein Sprung nach Weiter, wenn der Titel zu sehen ist; neuer Punkt ins Bild, wenn nicht; ♪-Zeilen), `dienstplaner/src/LiveAnsicht.verlauf.test.tsx` (gelaufene Zeit neben dem ±), `ui/design/liveListeUeberlauf.test.ts` (Raster als Quelltext); Gegenproben (Wächter „Titel zu sehen“, Scrollen, Spaltenfilter, Infos erledigter in der Tabelle, feste Zeile, gelaufene Zeit) einzeln rot; von Hand bleibt der Blick am echten Handy und iPad
- **Historie:** 07.12.2026, Alwin nach dem Gottesdienst 06.12. („der obere Teil nimmt zu viel Platz ein“, „mir fehlt die Dauer der einzelnen Punkte“); Entwurf `dienstplaner-planung/entwurf/live-kompakt.html`; Bauplan Dienstplaner, Live-Ansicht 2 (L4-6)

</details>

### TF-ABLAUF-59 · Dienstplaner: Abschnitt „ProPresenter“ in den Einstellungen, Schalter „schaltet mit“

**Das brauchst du:** Die Test-Instanz mit eingerichteter Ablage „ProPresenter“ und einer laufenden Brücke (Anleitung
`docs/betrieb/PROPRESENTER.md`, Rechte Nr. 14) – oder die Demo (`?demo`, mit `&pp=pausiert`, `verbunden`, `weg`, `keine`). Ein
Konto, das plant, und eines, das nicht plant. **Nichts davon auf der Live-Instanz.**

**Das muss passieren:** Ist eine Brücke eingerichtet, sieht jeder je ProPresenter-Rechner, ob sie sich meldet und was sie mit der
Playlist macht. Den Schalter „ProPresenter schaltet die Live-Ansicht mit“ sehen alle, ändern dürfen ihn nur Planer.

1. **Nicht eingerichtet** (Demo `&pp=keine` mit `?demo=mitglied`, oder eine Instanz ohne Ablage, Konto ohne „Kategorien
   erstellen“): In der Übersicht „Einstellungen“ gibt es **keine** Zeile „ProPresenter“ (mit dem Recht: TF-ABLAUF-75).
2. **Verbunden:** In der Übersicht steht bei „ProPresenter“ das grüne Etikett **„Verbunden“**; die Unterseite (`#/einstellungen/propresenter`) zeigt es ebenso; je Rechner eine Karte „Name · ProPresenter 22“,
   darunter „meldet sich · vor 20 s · Brücke 1.0.0“ und die Zeile zur Playlist („abgeglichen … · gleicht bis zum Beginn von selbst ab“).
3. **Pausiert** (Live läuft): Etikett am Rechner **„pausiert“** (blau), die Zeile sagt „Abgleich pausiert – die Live-Ansicht läuft.
   N Änderungen warten (Knopf in der Live-Ansicht).“
4. **Meldet sich nicht** (Brücke beenden oder Demo `&pp=weg`; nach 5 Min): Abschnitt-Etikett rot **„Meldet sich nicht“**, am Rechner
   „letzte Meldung … (vor 12 Min)“ und „ProPresenter-Rechner an? Brücke läuft?“.
5. **Schalter als Planer:** „ProPresenter schaltet die Live-Ansicht mit“ steht unter den Rechnern, **an**. Ausschalten → unten
   „1 Änderung nicht gespeichert“, **Speichern** → die Leiste verschwindet. Neu laden: Schalter bleibt aus.
6. **Die Brücke übernimmt es:** Spätestens 10 Minuten danach (oder nach einem Neustart der Brücke) steht im Protokoll der Brücke
   „Planer-Schalter „Mitschalten“ ist jetzt aus (Dienstplaner)“. Ein Klick in ProPresenter schaltet die Live-Ansicht dann **nicht**
   mehr weiter. Wieder einschalten → nach spätestens 10 Minuten schaltet sie wieder mit.
7. **Ohne Planer-Recht:** Der Schalter ist zu sehen, aber gesperrt; darunter „Ändern dürfen nur Planer.“
8. **Erklärung:** Ganz unten steht **„Wie funktioniert das?“**; erst aufgeklappt erscheinen die Sätze zur Brücke und zum Mitschalten (nicht mehr als Einleitung oben).
9. **Handy** (390 px): Karten und Schalter brechen um, nichts ragt rechts heraus.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/ProPresenterAbschnitt.tsx`, `dienstplaner/src/usePpSchalter.ts`, `dienstplaner/src/EinstellungenSeite.tsx`, `dienstplaner/src/propresenterTexte.ts`, `shared/propresenter/anzeige.ts`, `shared/propresenter/einstellung.ts`, `bruecke/src/planerSchalter.ts`
- **Automatisiert:** ja – `shared/propresenter/anzeige.test.ts` (Zustände je Rechner), `shared/propresenter/einstellung.test.ts` (Standard „an“, Lesefehler, unberührte Betriebsart, Konflikt), `dienstplaner/src/ProPresenterAbschnitt.test.tsx` (nicht eingerichtet = kein Abschnitt, Lesefehler steht da), `dienstplaner/src/EinstellungenSeite.propresenter.test.tsx` (Schalter in der Leiste, nur Planer, Konflikt, Verwerfen), `bruecke/src/planerSchalter.test.ts` (Lesefehler behält den Wert), `bruecke/src/mitschalten.test.ts` (je Meldung neu gefragt); von Hand bleibt das Zusammenspiel mit der echten Brücke
- **Historie:** 11.12.2026 in der Test-Instanz bestanden (Testbau `test-11.12pp`, Brücke „Mac Alwin (Test)“, Konto 421): Schalter aus → Protokoll 15:34 „ist jetzt aus“, an → 15:44 „ist jetzt an“; Fund: Titel zeigte „ProPresenter ProPresenter 22“ (behoben). 11.12.2026, Bauplan Dienstplaner A17-3, Entwurf `dienstplaner-planung/entwurf/a17-propresenter.html` (Teil 2); Entscheidungen Alwin: nicht eingerichtet = kein Abschnitt, Schalter ohne Wert „an“

</details>

### TF-ABLAUF-60 · Dienstplaner: Band „In ProPresenter aktualisieren“ in Live- und Termin-Ansicht

**Das brauchst du:** Die Test-Instanz mit laufender Brücke und ProPresenter, einen **heutigen** Termin mit Ablauf (Test: 397), an dem
du im Dienst „Ton“ (Live-Agenda steuern) eingeteilt bist – oder die Demo (`?demo&pp=pausiert`, `fehl`, `weg`, `fremd`; Termin
„Gottesdienst (Live-Probe)“). Ein Konto ohne Steuer-Recht, das nicht plant. **Nichts davon auf der Live-Instanz; in ProPresenter nur
Playlists „\_Test …“.**

**Das muss passieren:** Läuft „Live“, pausiert die Brücke den Abgleich. Wer steuern darf oder plant, sieht dann, was noch nicht in
ProPresenter ist, und kann es mit einem Knopf trotzdem hinüberschicken – nach einer Rückfrage.

1. „Live“ öffnen und starten. Den Ablauf in ChurchTools ändern (z. B. eine Dauer). Nach spätestens einer Minute steht unter der
   Kopfzeile ein blaues Band **„Ablauf geändert – 1 Änderung noch nicht in ProPresenter“**, darunter „Rechner · Abgleich pausiert,
   weil die Live-Ansicht läuft“, rechts **„In ProPresenter aktualisieren …“** (umrandet; „Weiter“ bleibt der einzige blaue Knopf).
2. Knopf → Fenster **„In ProPresenter aktualisieren?“** mit „Die Playlist „…“ auf <Rechner> wird an den Ablauf angeglichen:“,
   den Änderungen als Liste (Wortlaut wie von der Brücke) und dem Hinweis „Das Bild flackert kurz …“. **Abbrechen** → nichts passiert.
3. **Aktualisieren** → das Band sagt **„Wird an ProPresenter geschickt …“** mit „Auftrag zurücknehmen“. Innerhalb von etwa 10 s wird es
   grün: **„In ProPresenter aktualisiert um HH:MM“**. In ProPresenter steht die Playlist wie der Ablauf; lief gerade eine Folie,
   ist sie danach wieder live und die Pfeiltasten gehen weiter.
4. **Fehlgeschlagen** (ProPresenter beenden, dann Schritt 3; oder Demo `&pp=fehl`): rotes Band „Nicht ausgeführt – <Rechner> um …“
   mit dem Grund der Brücke; der Knopf ist wieder da.
5. **Meldet sich nicht** (Brücke beenden, dann Schritt 3; oder Demo `&pp=weg`): nach 5 Min rot „Nicht ausgeführt – <Rechner> meldet
   sich seit N Min nicht“ und „Auftrag zurücknehmen“ → das Band verschwindet; ein Neustart der Brücke führt den Auftrag dann nicht aus.
6. **Termin-Ansicht** (Live geschlossen, Brücke noch pausiert – sie pausiert, solange CT Live führt): dasselbe Band steht über der Karte
   „Ablauf“. In „Planen“ (Matrix) steht es **nicht**.
7. **Ohne Recht** (kein Steuer-Recht, nicht Planer): weder in Live noch in der Termin-Ansicht ein Band.
8. **Handy** (390 px): Text und Knopf brechen um; die Rückfrage liegt über der Live-Ansicht.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/ProPresenterBand.tsx`, `dienstplaner/src/ppBand.ts`, `dienstplaner/src/ladePropresenter.ts`, `dienstplaner/src/usePpAblage.ts`, `dienstplaner/src/TerminAblauf.tsx`, `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `shared/propresenter/anzeige.ts`
- **Automatisiert:** ja – `shared/propresenter/anzeige.test.ts` (`bandStand`: Vorrang der Stände, Quittung 10 Min, Auftrag 6 Std), `dienstplaner/src/ladePropresenter.test.ts` (Auftrag geben/zurücknehmen mit Nachlesen, Kategorie nie anlegen), `dienstplaner/src/usePpAblage.test.ts` (Takt, nur sichtbar, Fehler behält den Stand), `dienstplaner/src/ProPresenterBand.test.tsx` (alle Stände, Rückfrage, kein Wiederholen, 5-s-Takt unterwegs, nichts lesen ohne Recht, nie in der Matrix); Gegenproben (ohne Recht, schneller Takt, Matrix) einzeln rot; von Hand bleibt das Zusammenspiel mit Brücke und ProPresenter
- **Historie:** 11.12.2026 in der Test-Instanz bestanden (Testbau `test-11.12pp`, Termin 397 auf 16 Uhr verlegt): Live gestartet, Dauer „Lied“ 4 → 5 Min, Band „1 Änderung“ über dem Ablauf, Rückfrage, unterwegs, nach ~10 s „aktualisiert um 15:39“ (Protokoll der Brücke: Auftrag erledigt); Handy Termin- und Live-Ansicht. Nicht in der Test-Instanz: fehlgeschlagen, meldet sich nicht, kein Rechner auf dem Termin (nur Demo). 11.12.2026, Bauplan Dienstplaner A17-3, Entwurf `dienstplaner-planung/entwurf/a17-propresenter.html` (Teil 4)

</details>

### TF-ABLAUF-61 · Dienstplaner: Bühne in ProPresenter (`#/buehne`)

**Das brauchst du:** Die Test-Instanz mit dem Konto **„Bühne“** (nur Leserechte, `docs/betrieb/PROPRESENTER.md`, Rechte Nr. 16) und
dessen Anmelde-Schlüssel, ProPresenter mit einem Bühnen-Layout, einen **heutigen** Termin mit Ablauf – sonst zeigt die Bühne nur
„Als Nächstes“. Zum Weiterschalten ein Konto mit „Live-Agenda steuern“ (Test: Dienst „Ton“). Ohne ProPresenter: die Demo
(`?demo#/buehne`, alle Zustände nebeneinander mit `?demo#/buehne?zustaende`). **Nichts davon auf der Live-Instanz; den Schlüssel
nirgends abtippen lassen oder weitergeben – er steht nur im ProPresenter-Layout.**

**Das muss passieren:** Die Bühne zeigt in ProPresenter, was gerade dran ist und wie lange noch – durchsichtig über dem Layout, ohne
etwas von ChurchTools, so groß wie die Form es erlaubt. Sie meldet sich selbst neu an und sagt, wenn die Verbindung fehlt.

1. In ProPresenter im Bühnen-Layout eine Form **1920×1080** anlegen, **Füllen › Web**, Adresse
   `https://test-ecg-donrath.church.tools/ccm/dienstplaner/?login_token=<S>#/buehne?login_token=<S>` (`<S>` = Schlüssel des
   Kontos „Bühne“). Zu sehen: **keine** ChurchTools-Leiste, die Streifen des Layouts scheinen durch, Schrift weiß.
2. **Vor Beginn:** „Gottesdienst beginnt in 12:30“ (zählt herunter), darunter „Beginn 10:00 · zuerst: …“.
3. „Live“ im Dienstplaner (anderes Konto) starten: Spätestens nach 3 s zeigt die Bühne **Jetzt** mit Titel, Zuständigen, Restzeit
   (weiß), **Danach** mit Zuständigen, unten Zeitkonto, „Ende voraussichtlich“ und die Uhr. Weiterschalten → die Bühne folgt.
4. **Letzte Minute:** Restzeit gelb. **Überzogen:** rot mit Minus, Zeitkonto rot „Rückstand“.
5. Am Ende „Ende“ mit dem Zeitkonto groß (grün gespart / rot Rückstand) und „vorbei um …“.
6. **Klein:** eine zweite Form **582×378** mit derselben Adresse: nur Titel und Restzeit, groß; **Band 400×140**: nur die Restzeit.
   Mit `&ansicht=voll|klein|zeit` hinter dem zweiten Schlüssel lässt sich die Fassung festlegen.
7. **Verbindung weg:** WLAN am ProPresenter-Rechner kurz aus → nach wenigen Sekunden unten ein rotes Band „Keine Verbindung · Stand
   HH:MM“, die Anzeige bleibt stehen und läuft weiter herunter. WLAN an → das Band verschwindet.
8. **Ohne Schlüssel hinter dem `#`** (Adresse nur mit `?login_token=`): Läuft die Sitzung ab (oder wird in ChurchTools abgemeldet),
   steht „Anmeldung abgelaufen – Adresse neu einrichten“. Mit Schlüssel hinter dem `#` meldet sie sich selbst wieder an.
   **Steht das rote Band dauerhaft, obwohl das Netz da ist:** zuerst die Rechte des Kontos „Bühne“ aus Nr. 16 prüfen – ein fehlendes
   Recht (z. B. für die Live-Agenda) sieht auf der Bühne genauso aus wie ein Netzausfall.
9. **Kein Recht kaputt:** Das Konto „Bühne“ schreibt nichts – im Live-Verlauf und in den Einstellungen ändert sich durch die Bühne
   nichts.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/BuehnenSeite.tsx`, `dienstplaner/src/useBuehnenQuelle.ts`, `dienstplaner/src/buehnenAnmeldung.ts`, `dienstplaner/src/App.tsx`, `dienstplaner/src/reiter.ts`, `dienstplaner/src/main.scss`, `ui/buehne/BuehnenFlaeche.tsx`, `ui/buehne/buehnenStand.ts`, `ui/buehne/schriftPassen.ts`, `shared/propresenter/buehne.ts`, `shared/ct/liveSicht.ts`, `shared/propresenter/termin.ts`
- **Automatisiert:** ja – `shared/ct/liveSicht.test.ts` (dieselbe Rechnung wie die Live-Ansicht), `shared/propresenter/buehne.test.ts` (Fassung, Texte, Farben), `ui/buehne/buehnenStand.test.ts` (die acht Zustände), `ui/buehne/BuehnenFlaeche.test.tsx` (je Fassung, Schild, keine Bedienelemente), `ui/buehne/schriftPassen.test.ts`, `dienstplaner/src/BuehnenSeite.test.tsx` (Rahmen aus/ein, Neuanmeldung, 200 ohne Sitzung, Schild, 403 übergehen, Schlüssel nicht im Dokument, Live-Stand gibt nie auf), `dienstplaner/src/buehnenAnmeldung.test.ts` (1/min, Neuladen vor 24 h mit Fake-Timern), `scripts/buehneCss.test.mjs` (Regeln nur mit `data-buehne`); von Hand bleiben ProPresenter selbst und der **echte 25-Stunden-Lauf** (Neuladen und Neuanmeldung über Nacht – offen)
- **Historie:** 14.12.2026 in der Test-Instanz bestanden (Testbau `test-14.12buehne`, Konto „ProPresenter Bühne“ = Person 457 nur mit den Rechten aus Schritt 16, Termin 397, ProPresenter 22 am MacBook, Layouts „\_Test Claude“ 1920×1080 und „\_Test Claude 1“ mit 582×378 und 400×140): alle drei Fassungen, gleiche Zahlen wie die Live-Ansicht, Weiterschalten, Farben, Verbindung weg; die Live-Agenda ist mit den Leserechten lesbar. Offen bleibt der Lauf über 24 h. A17-4, Bauplan Dienstplaner, Entwurf `dienstplaner-planung/entwurf/a17-propresenter.html` (Teil 1), Messung §5–§7

</details>

### TF-ABLAUF-62 · Dienstplaner: Bühne „Ablauf“ und Abschnitt „Bildschirme“

**Das brauchst du:** Die Test-Instanz mit dem Konto **„Bühne“** (nur Leserechte, `docs/betrieb/PROPRESENTER.md`, Rechte Nr. 16, dazu
**„Dienstgruppen sehen“** für die Dienstgruppen mit Infos) und dessen Anmelde-Schlüssel, einen **heutigen** Termin mit Ablauf, in dem
bei zwei Punkten **Infos** von Dienstgruppen stehen, ein Planer-Konto und ein Konto ohne Planer-Recht. Einen Bildschirm im Browser
(Rechner oder Monitor am Bühnenrand, 16:9, im Vollbild). Zum Weiterschalten ein Konto mit „Live-Agenda steuern“ (Test: Dienst „Ton“).
**Nichts davon auf der Live-Instanz; den Schlüssel nirgends abtippen lassen – in den Einstellungen steht er nie.**

**Das muss passieren:** Planer stellen im Dienstplaner die Adresse eines Bildschirms zusammen; der Bildschirm zeigt den ganzen Ablauf
wie in der Live-Ansicht und richtet sich nach seiner Adresse – nie nach seiner Größe.

1. Als **Planer** **Einstellungen** öffnen: Die Zeile **„Bildschirme“** (Block „Für alle“, nach „ProPresenter“) öffnet die Unterseite mit dem Satz „Eine Adresse für
   ProPresenter, einen Infoscreen oder einen Monitor am Bühnenrand …“ und dem Knopf „Adresse zusammenstellen …“. Als Konto **ohne**
   Planer-Recht fehlt die Zeile.
2. Knopf tippen: ein Fenster. Links eine Liste **Für · Ansicht · Aufbau · Erledigte · Infos**, je mit einem Auswahlfeld, rechts die
   **Vorschau**; darunter, durch eine Linie getrennt, **Login-Token** und **Adresse**. Aufbau, Erledigte und Infos sind gesperrt
   (grau), bis die Ansicht **Ablauf** gewählt ist. Die Vorschau zeigt die Bühne mit einem Beispiel-Gottesdienst und ändert sich bei
   jeder Wahl (Aufbau, Erledigte, Dienstgruppen abwählen → deren Infos verschwinden). **Handy:** alles untereinander, die Vorschau
   oben, nichts ragt rechts heraus.
3. Die Adresse darunter ändert sich mit: ohne Besonderheiten `…#/buehne?login_token=HIER&ansicht=ablauf`, mit „Nur Liste“
   `&aufbau=liste`, mit „Ausgeblendet“ `&erledigt=weg`, mit abgewählten Gruppen `&infos=…` bzw. `&infos=keine`. Ohne Token steht
   der Schlüssel **nur als `HIER`** (zweimal) darin. Den Login-Token des Kontos „Bühne“ ins Feld einfügen: Im Adressfeld steht er
   **verdeckt** (`••••••`, zweimal). „Adresse kopieren“ → der Knopf sagt „Kopiert“, in der Zwischenablage steht die Adresse **mit**
   Token. Fenster schließen und wieder öffnen: Das Feld ist leer.
4. **Für: „Bildschirm mit Browser“** wählen → die Adresse bekommt `&hintergrund=schwarz`; bei „ProPresenter“ fehlt es wieder. Die
   kopierte Adresse im Browser öffnen: **schwarzer Grund**, keine
   ChurchTools-Leiste; oben **„Jetzt“** groß mit Titel, Zuständigen und Restzeit, darunter die Liste (Zeit, Titel · Zuständige, Dauer),
   unten Zeitkonto · Ende voraussichtlich · Uhr. **Vor Beginn** steht oben die gewohnte Anzeige („Gottesdienst beginnt in …“) und die
   Liste darunter.
5. „Live“ starten (anderes Konto) und weiterschalten: In der Mitte steht fest ein **blaues Lesefenster**, darin der laufende Punkt
   groß; die Punkte davor und danach werden mit jedem Schritt kleiner, schmaler (zum Rand hin wie ein Trapez) und blasser, beim
   Weiterschalten rollt die Liste weich durch das Fenster. „Beginn“ und Überschriften bleiben gut lesbar (nicht gequetscht).
   Erledigte sind abgeblendet mit Häkchen, der nächste trägt „als Nächstes“ und ist nur eine Stufe kleiner, auch wenn eine
   Überschrift dazwischen steht. Beim Öffnen der Seite rollt nichts herein. Die Zahlen stimmen mit der Live-Ansicht
   überein (Restzeit, Dauer je Punkt, Zeitkonto).
6. Die Infos stehen klein unter ihrem Punkt („TECHNIK …“); bei erledigten und weggelassenen Punkten stehen keine.
7. Adresse mit `&aufbau=liste`: kein „Jetzt“-Kopf, unten weiter Zeitkonto · Ende · Uhr; die Restzeit steht als „noch m:ss“ in der Zeile des laufenden Punkts.
   Mit `&erledigt=weg`: erledigte Punkte verschwinden (auch eine Überschrift ohne Punkt darunter und die Linie „Beginn“, wenn davor
   nichts mehr steht). Mit `&infos=keine` stehen keine Infos, mit `&infos=<Nummer>` nur die dieser Dienstgruppe.
8. Fenster größer/kleiner ziehen (z. B. 1000×560): Die Ansicht **bleibt** „Ablauf“ – sie wechselt nie nach der Größe.
9. Recht „Dienstgruppen sehen“ dem Konto „Bühne“ wegnehmen: Die Bühne läuft weiter, nur **ohne Infos** – kein rotes Band, kein
   „Anmeldung abgelaufen“.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/BildschirmeAbschnitt.tsx`, `dienstplaner/src/BildschirmEinrichten.tsx`, `dienstplaner/src/BuehnenVorschau.tsx`, `dienstplaner/src/EinstellungenSeite.tsx`, `dienstplaner/src/reiter.ts`, `dienstplaner/src/useBuehnenQuelle.ts`, `dienstplaner/src/BuehnenSeite.tsx`, `ui/buehne/BuehnenAblauf.tsx`, `ui/buehne/rolle.ts`, `ui/buehne/BuehnenFlaeche.tsx`, `ui/buehne/buehnenStand.ts`, `ui/buehne/buehnenDemo.ts`, `shared/ct/liveZeilen.ts`, `shared/propresenter/buehne.ts`
- **Automatisiert:** ja – `shared/ct/liveZeilen.test.ts` (die Zeilen der Live-Liste), `dienstplaner/src/buehnenAdresse.test.ts` (Adresse lesen und bauen, Rundlauf über alle Wahlen, Token oder `HIER` zweimal), `shared/propresenter/buehne.test.ts` („ablauf“ nie nach der Größe), `ui/buehne/buehnenStand.test.ts` (Liste, Infos alle/keine/Nummern, Erledigte weg, Linie „Beginn“), `ui/buehne/rolle.test.ts` (Papierrolle: Mitte, Stufen, Zusammenrücken, nur Punkte zählen, „Beginn“/Überschriften nicht gequetscht), `ui/buehne/BuehnenFlaeche.test.tsx` (Rolle an der echten Liste, Lesefenster, Überschrift zwischen laufendem und nächstem Punkt, beide Aufbauten, keine Bedienelemente), `dienstplaner/src/BuehnenSeite.test.tsx` (Dienstgruppen laden, 403, nur bei „ablauf“), `dienstplaner/src/BildschirmEinrichten.test.tsx` (Schalter ↔ Adresse, Kopieren, Token verdeckt angezeigt und voll kopiert, nichts gespeichert), `dienstplaner/src/EinstellungenSeite.test.tsx` (nur Planer); von Hand bleiben die Vorschau auf einem echten Monitor, das Aussehen aus 2–3 m und die Infos mit echten Dienstgruppen
- **Historie:** A17-4b, Entwurf `a17-4b-buehne-ablauf.html`, Entscheidungen Alwin 14.12.2026; noch nicht in der Test-Instanz durchgeklickt

</details>

### TF-ABLAUF-63 · Dienstplaner: Einstellungen › Zauberstab (Wie oft je Person)

**Das brauchst du:** Die Test-Instanz, ein Planer-Konto (Test: Alwin) mit Recht „Dienstplaner: Einstellungen“ bearbeiten, eine Dienstgruppe mit
mindestens drei Mitgliedern (Test: Technik), ein Konto ohne Planer-Recht. **Nichts davon auf der Live-Instanz.**

**Das muss passieren:** Planer stellen je Dienstgruppe „Wie oft je Person“ ein; es wird gespeichert und nichts wird überschrieben.

1. Als **Planer** **Einstellungen** öffnen: Die Zeile **„Zauberstab“** steht im Block der Dienstgruppe nach „Erinnerungen per Mail“; ein Tipp öffnet die Unterseite. Als Konto **ohne** Planer-Recht fehlt er.
2. Dienstgruppe wählen (Technik): Jede Regel ist eine Karte mit ihrem Schalter. **„Wie oft je Person“** ist aus, darunter steht nichts weiter. Ganz unten klappt **„Wie funktioniert das?“** die Erklärungen auf und **„Erklärung verbergen“** wieder zu.
3. „Wie oft je Person“ einschalten: **„Gezählt je“** mit − / + („3 Monate“, darunter „jetzt Okt–Dez, dann Jan–Mär …“), **„ab“** (Startmonat), **„Mindestens“**, **„Höchstens“** („keine Grenze“) und **„Zwei Dienste am selben Tag“** erscheinen. Länge auf 5 Monate: Es kommt ein **Startjahr** dazu; wieder auf 4: es verschwindet. **Höchstens** auf 0 und weiter −: „keine Grenze“; + von dort setzt den Mindestwert (mindestens 1). Eine Liste aller Mitglieder gibt es nicht, nur **„Ausnahmen“** mit eigenen Werten. **„+ Ausnahme für eine Person“** öffnet ein Fenster mit den übrigen Mitgliedern; nach der Wahl öffnet das Fenster der Person („Andere Werte als für alle (mind. … · max. …)“). Am Handy sieht alles gleich aus, nichts ragt über den Rand.
4. Mindestens 1, Höchstens 3 setzen, bei einer Person im Fenster („Ändern“) Mindestens 2; „Fertig“, die Zeile zeigt „mind. 2-mal · max. 3-mal“: Die Leiste unten zählt „1 Änderung“ je Bereich, **„Speichern“** schreibt genau einmal; danach ist die Leiste weg.
5. Mindestens über Höchstens setzen (auch bei einer Person gegen den Wert für alle; der Hinweis steht in ihrer Zeile und im Fenster): Hinweis „Der Mindestwert ist größer als der Höchstwert.“ am Feld, **„Speichern“ ist gesperrt**.
6. Seite neu laden: Die Werte stehen wie gespeichert. In ChurchTools (Dienstplaner › Einstellungen) steht ein Wert `dienstplaner-zauberstab-<ID>`; die Dienstgruppe Musik bleibt unberührt.
7. Zweites Konto speichert vorher eine andere Fassung: Beim Speichern kommt „… hat das inzwischen geändert – nichts überschrieben“ und der neue Stand steht da.
8. Dienstgruppe wechseln mit ungespeicherter Änderung: Rückfrage „Verwerfen und wechseln“ / „Abbrechen“.
9. Eine Person mit eigenen Werten aus der Gruppe nehmen (oder in der Demo: Anna Klassen): Sie steht unten in der Liste mit „nicht in der Gruppe“, ihren Namen holt die App aus ChurchTools. **✕** nimmt sie heraus; nach dem Speichern gelten für sie die Werte für alle.
10. Eine über „+ Ausnahme für eine Person“ gewählte Person, deren Fenster ohne Änderung mit „Fertig“ geschlossen wird, hat keine Zeile und zählt nicht als Änderung. **✕** an einer Zeile setzt die Person zurück auf „wie alle“.
11. Mindestens über Höchstens setzen und „Wie oft je Person“ ausschalten: „Speichern“ ist gesperrt, und in der Karte steht, dass noch ein Wert ungültig ist.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/ZauberstabAbschnitt.tsx`, `dienstplaner/src/Erklaerung.tsx`, `dienstplaner/src/useZauberRegeln.ts`, `dienstplaner/src/ladeZauberRegeln.ts`, `dienstplaner/src/EinstellungenSeite.tsx`, `shared/dienstplan/zauberRegelnFormular.ts`, `shared/dienstplan/zauberRegelnSpeicher.ts`
- **Automatisiert:** ja – `dienstplaner/src/EinstellungenSeite.zauberstab.test.tsx` (Lesen, Speichern genau einmal im Speicherformat, Prüfung min ≤ max, jeder Fehlerzweig einzeln, Gruppenwechsel, andere Werte je Person, Personen „nicht in der Gruppe“, Erklärung), `shared/dienstplan/zauberRegelnFormular.test.ts`, `shared/dienstplan/zauberRegelnSpeicher.test.ts`; von Hand bleibt das echte Speichern in ChurchTools
- **Historie:** Z1-1, Entscheidungen Alwin Dezember 2026; in der Test-Instanz durchgeklickt und von Alwin abgenommen 16.12.2026; EO-2 (17.12.2026): kompakte Karten, nur Personen mit eigenen Werten; EO-2b (17.12.2026): Plus/Minus, freier Zeitraum je N Monate ab Startmonat, Ausnahmen im Fenster – in der Test-Instanz noch nicht geprüft

</details>

### TF-ABLAUF-64 · Dienstplaner: „Wie oft je Person“ in Personen, „Wer kann?“ und Zauberstab

**Das brauchst du:** Die Test-Instanz mit eingeschaltetem „Wie oft je Person“ für eine Dienstgruppe (TF-ABLAUF-63: z. B. Technik, 3 Monate, je Tag, 1 bis 2), mehrere
Einteilungen im aktuellen Quartal, eine Dienstgruppe **ohne** Regel zum Vergleichen. Alternativ die Demo (`…/ccm/dienstplaner/?demo`, Technik, Ansicht „Personen“). **Nichts davon auf der Live-Instanz.**

**Das muss passieren:** Alle drei Stellen zeigen dieselbe Zahl; ohne Regel ändert sich nichts.

1. **Planen › Personen**, Dienstgruppe mit Regel: Die Spalte **„Einsätze“** zeigt `1/2` statt der einfachen Zahl. Wer unter dem Mindestwert liegt, hat einen **gestrichelten** Rahmen, wer über dem Höchstwert liegt, ist **orange**, sonst schlicht. Im Blockkopf steht **„Wie oft: Okt–Dez“** (der Zeitraum des Quartals). Ein Tipp/Zeigen auf die Zahl nennt es im Klartext („Oktober bis Dezember 2026: 1 Diensttag, Vorgabe mindestens 2“).
2. Eine Dienstgruppe **ohne** Regel: Die Spalte zeigt wie vorher die einfache Zahl, kein „Wie oft: …“ im Kopf.
3. Zeitraum so wählen, dass er ins nächste Quartal reicht: Im Kopf steht „ab TT.MM. neu“ – ab da beginnt für die Zahl ein neuer Block.
4. **„Wer kann?“** an einem freien Platz der Dienstgruppe: Hinter jeder Person steht „· 1/2 Okt–Dez“ in derselben Farbe; niemand wird dadurch gesperrt. Dasselbe in der **Termin-Ansicht** (Termin öffnen, „frei“ antippen).
5. **Zauberstab** (Matrix oder Termin-Ansicht) öffnen: Das Band nennt die Regel („Eigene Regeln: …“). Wer den Höchstwert erreicht hat, steht unter **„Passt eher nicht“** mit „schon 2 Diensttage Okt–Dez (höchstens 2)“, bei Höchstwert 0 mit „laut „Wie oft je Person“ nie vorschlagen“. Wer **unter dem Mindestwert** liegt, wird vor Personen mit besserem Punktestand **vorgeschlagen** („bis zum Mindestwert (1/2 Okt–Dez)“). Ohne Regel schlägt er wie bisher nach Punkten vor.
6. Wählt man im Fenster von Hand dieselbe Person für einen zweiten Platz, zählt das mit (die Person rutscht beim Höchstwert in „Passt eher nicht“).
7. Gelingt das Laden der Einsätze eines Blocks nicht (Netz aus): „Personen“ zeigt `?` und „Einsätze Okt–Dez nicht vollständig geladen“ mit **„Nochmal“**; das Zauberstab-Fenster sagt, dass „Wie oft je Person“ gerade nicht greift. Nichts bricht ab.
8. Regeln nicht lesbar (Lesefehler beim Speicher): Das Fenster nennt es und rechnet **ohne** eigene Regeln wie in ChurchTools.
9. Mit **„alten Entwürfen“** (Band oben in Planen, Termin vorbei, nie gesendet): Sie zählen **nicht** – die Zahl in „Personen“ und im Zauberstab ist dieselbe wie nach „Alle verwerfen“.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/useZielLage.ts`, `dienstplaner/src/zielTexte.ts`, `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/WerKann.tsx`, `dienstplaner/src/ZauberstabFach.tsx`, `dienstplaner/src/useEinteilen.tsx`, `shared/dienstplan/zauberRegeln.ts`, `shared/dienstplan/zauberstab.ts`
- **Automatisiert:** ja – `dienstplaner/src/useZielLage.test.tsx` (eine Quelle, ein Block nur einmal, Fehler = unvollständig, neuer Plan), `dienstplaner/src/Planen.personen.ziel.test.tsx` (Zelle, Klassen, Blockkopf, „Nochmal“, ohne Regel unverändert), `dienstplaner/src/WerKann.ziel.test.tsx`, `dienstplaner/src/TerminAnsicht.test.tsx` (Abschnitt „Ziel je Person in der Termin-Ansicht“), `dienstplaner/src/ZauberstabFach.ziel.test.tsx` (Ausschluss, Vorrücken, Band, Lesefehler, unvollständig, Platz zählt einmal), `shared/dienstplan/zauberRegeln.test.ts`, `shared/dienstplan/zauberstab.test.ts`; von Hand bleiben das Aussehen (gestrichelt/orange) und echte Einsatzzahlen
- **Historie:** Z1-1, Entscheidungen Alwin Dezember 2026; in der Test-Instanz durchgeklickt und von Alwin abgenommen 16.12.2026

</details>

### TF-ABLAUF-66 · Dienstplaner: „Nicht zu oft hintereinander“

**Das brauchst du:** Die Test-Instanz oder die Demo (`…/ccm/dienstplaner/?demo`, Technik), ein Planer-Konto, eine Dienstgruppe mit mehreren Terminen nacheinander und derselben Person an mindestens drei davon. Eine Dienstgruppe **ohne** die Regel zum Vergleichen. **Nichts davon auf der Live-Instanz.**

**Das muss passieren:** Wer zu oft hintereinander dran wäre, wird markiert und nicht vorgeschlagen; ohne die Regel ändert sich nichts.

1. **Einstellungen › Zauberstab**, Dienstgruppe wählen (Überschrift der Übersicht): Unter „Wie oft je Person“ steht der Schalter **„Nicht zu oft hintereinander“** (aus). Einschalten: **„Höchstens in Folge [2] Termine“** erscheint. 0, 13 oder Text: Fehlertext am Feld, „Speichern“ gesperrt. Speichern.
2. **Planen › Personen:** Wer zum 3. Mal in Folge dran ist, trägt **„»3“** am Namen im Termin (nur über der Grenze); die Legende nennt es. Die Gruppe ohne Regel zeigt nichts.
3. **Matrix** (und am Handy der Plan, und die Termin-Ansicht): dasselbe „»3“ am Namen des Platzes.
4. **„Wer kann?“** an einem freien Platz: Wer schon 2 Termine in Folge hat, steht mit **„· schon 2 in Folge“** orange gerahmt da; ist ein Nachbar danach beteiligt, steht „· wären 3 in Folge“. Die Person bleibt wählbar.
5. **Zauberstab:** Das Band nennt „höchstens 2 in Folge“ (zusammen mit „Wie oft je Person“, falls an). Die Person steht unter „Passt eher nicht“ mit „schon 2 Termine in Folge (höchstens 2)“ bzw. „wären 3 Termine in Folge (höchstens 2)“ und wird nicht vorgeschlagen.
6. Schlägt das Nachladen der Termine davor/danach fehl (Netz aus): „Personen“ zeigt kein „»“, aber den Hinweis „nicht vollständig geladen“ mit **„Nochmal“**; das Zauberstab-Fenster sagt, dass die Regel gerade nicht greift.
7. Schalter wieder aus und speichern: alles wie vorher, kein „»“, kein Hinweis.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/folge.ts`, `shared/dienstplan/zauberRegeln.ts`, `shared/dienstplan/zauberstab.ts`, `dienstplaner/src/useZielLage.ts`, `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/PlanPlaetze.tsx`, `dienstplaner/src/WerKann.tsx`, `dienstplaner/src/ZauberstabFach.tsx`, `dienstplaner/src/ZauberstabAbschnitt.tsx`
- **Automatisiert:** ja – `shared/dienstplan/folge.test.ts`, `zauberRegeln.folge.test.ts`, `zauberstab.folge.test.ts`, `zauberstab.ohneRegeln.test.ts`, `dienstplaner/src/useZielLage.folge.test.tsx`, `Planen.personen.folge.test.tsx`, `Planen.matrix.folge.test.tsx`, `TerminAnsicht.test.tsx`, `WerKann.folge.test.tsx`, `ZauberstabFach.folge.test.tsx`, `EinstellungenSeite.folge.test.tsx`; von Hand bleiben das Aussehen und echte Termine
- **Historie:** Z1-2, Entscheidungen Alwin Dezember 2026; in der Test-Instanz durchgeklickt 16.12.2026

</details>

### TF-ABLAUF-65 · Dienstplaner: ProPresenter-Brücke über die Einrichtungsseite anmelden und abmelden

**Das brauchst du:** Den Rechner mit ProPresenter (oder einen Mac mit ProPresenter), das Repo, die Test-Instanz mit dem Konto
„ProPresenter“ (Benutzername und Passwort tippt die Person, der das Konto gehört, selbst) und der Ablage aus Schritt 1 der Anleitung (`docs/betrieb/PROPRESENTER.md`). Einen
leeren Ordner für die Brücke. **Nichts davon auf der Live-Instanz.**

**Das muss passieren:** Die Brücke startet ohne Einrichtung und zeigt nur die Seite. Nach Benutzername und Passwort läuft sie,
ohne dass jemand eine Datei anlegt. Das Passwort steht danach in keiner Datei und keiner Zeile des Protokolls. Abmelden löscht nur
den Schlüssel auf diesem Rechner.

1. Im Terminal `npm start -w bruecke -- --ordner <leerer Ordner>` – es steht „Einrichtungsseite: http://127.0.0.1:47817“.
2. Die Adresse im Browser öffnen: Etikett **„nicht eingerichtet“**, Formular mit drei Karten. Läuft ProPresenter, steht unter 2
   grün „gefunden“ mit Rechnername und Port; sonst der gelbe Hinweis und Felder für Rechner und Port.
   Das Adressfeld ist leer und zeigt blass `https://eure-gemeinde.church.tools`.
3. Als Adresse `https://gemeinde.example.org` eintragen, irgendein **ausgedachtes** Passwort, **Anmelden und starten** → rote Meldung
   „Diese Adresse nimmt die Brücke nicht an …“, keine Rückfrage, die Felder bleiben ausgefüllt.
4. Als Adresse die Test-Instanz `https://test-ecg-donrath.church.tools` eintragen, **falsches Passwort**, **Anmelden und starten** →
   Fenster **„Ist das eure Gemeinde?“** mit dem Namen der Gemeinde und der Adresse. **Zurück** (oder Escape): Alle Felder stehen noch
   da, im Protokoll keine Anmeldung. Noch einmal, dann **Ja, anmelden** → „Benutzername oder Passwort stimmt nicht … Noch 4 Versuche“.
5. Richtiges Passwort, in der Rückfrage **Ja, anmelden** → kurz „Wird eingerichtet …“, dann Etikett „läuft“ und die Zeilen ChurchTools (angemeldet, Person …),
   ProPresenter, Termin bzw. Abgleich. Im Protokoll „Angemeldet als Person …“ und „Eingerichtet – Einstellungen und Schlüssel
   abgelegt“. Im Ordner liegen `einstellungen.json` und `token`.
6. Im Terminal (zsh) nach dem Passwort suchen, ohne dass es im Befehlsverlauf landet – Passwort tippen (unsichtbar), Enter,
   Ergebnis **0**:
   `read -rs "P?Passwort: "; echo; { cat <Ordner>/*; curl -s http://127.0.0.1:47817/zustand; } | grep -cFf <(print -r -- "$P"); unset P`.
   „Protokoll kopieren“ und in einen Editor einfügen – der Benutzername steht nicht darin.
7. **Port dieser Seite ändern …** → 47818 → **Ändern**: Der Browser landet auf `http://127.0.0.1:47818`, `einstellungen.json` hat
   `"port": 47818`. Brücke beenden und neu starten → die Seite kommt wieder unter 47818.
8. **Abmelden …** → **Abmelden**: Etikett „nicht eingerichtet“, das Formular ist wieder da (vorbelegt), `token` ist weg,
   `einstellungen.json` (mit Kennung) bleibt. Im Dienstplaner steht nach 5 Minuten „meldet sich nicht“.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `bruecke/src/einrichten.ts`, `bruecke/src/start.ts`, `bruecke/src/seite/*`, `bruecke/src/einstellungen.ts`, `bruecke/src/ppSuchen.ts`, `shared/ct/anmeldung.ts`
- **Automatisiert:** ja – `bruecke/src/einrichten.test.ts` (Reihenfolge, fremde Adresse ohne Aufruf, Rückfrage: Bestätigung nur für die geprüfte Adresse, einmal und 5 Minuten, Zwei-Faktor mit halber Sitzung 5 Min, Bremse, Schlüssel/Person/Ablegen scheitert ohne halbe Einrichtung, Passwort/Benutzername/Schlüssel in keiner Zeile und Datei), `bruecke/src/einstellungen.test.ts`, `bruecke/src/seite/server.test.ts` (Host, Origin, nur 127.0.0.1), `bruecke/src/seite/inhalt.test.ts` (die Seite schickt das Passwort erst nach dem Ja), `bruecke/src/ppSuchen.test.ts`; von Hand bleiben das echte ChurchTools (`/api/login`, Anmelde-Schlüssel), Zwei-Faktor (kein Testkonto damit) und der Browser
- **Historie:** 15.12.2026, Bauplan Dienstplaner A17-5, Entwurf `dienstplaner-planung/entwurf/a17-5-einrichtung.html`; Entscheidungen Alwin: Code-Feld für Zwei-Faktor, nur Test-Instanz bis A17-6; 16.12.2026 in der Test-Instanz durchgespielt (Mac), dabei falsche Protokollzeile „Verbindung weg“ beim Abmelden behoben; 29.12.2026 A17-6f: jede `….church.tools`-Adresse, Schritte 2–4 geändert; 30.12.2026 Rückfrage „Ist das eure Gemeinde?“ (Schritte 3–5), noch nicht durchgespielt

</details>

### TF-ABLAUF-67 · Dienstplaner: „Wichtige Termine zuerst planen“

**Das brauchst du:** Die Test-Instanz oder die Demo (`…/ccm/dienstplaner/?demo`, Technik: Stichwort „Gebetsabend“, ein Gottesdienst ausdrücklich „später“), ein Planer-Konto, eine Dienstgruppe mit mehreren Terminen und freien Plätzen. Eine Dienstgruppe **ohne** die Regel zum Vergleichen. **Nichts davon auf der Live-Instanz.**

**Das muss passieren:** Der Zauberstab füllt die wichtigen Termine vor den anderen; sonst ändert sich nichts.

1. **Einstellungen › Zauberstab**, Dienstgruppe wählen: Unter „Nicht zu oft hintereinander“ steht der Schalter **„Wichtige Termine zuerst planen“** (aus). Einschalten: Ein Feld (Platzhalter „Wort im Namen, z. B. Ostern“) mit **„Hinzufügen“** erscheint.
2. Ein Stichwort eintippen und mit **Enter** oder „Hinzufügen“ aufnehmen: Es steht als Wort mit ✕ da. Ein zu kurzes (1 Zeichen), zu langes (über 40), doppeltes (auch in anderer Schreibweise) oder das 21. Stichwort: Fehlertext am Feld, nichts wird aufgenommen. ✕ entfernt ein Wort. Speichern.
3. **Planen › Matrix** (und „Personen“ und am Handy der Plan): Im Kopf der Termine, deren Name das Stichwort enthält, steht ein blaues **„zuerst“**. Eine Dienstgruppe ohne Regel zeigt nichts; vergangene Termine auch nicht. Zeigt der Plan mehrere planbare Dienstgruppen, steht „zuerst: Technik“ bzw. „zuerst: Technik, Musik“. In „Personen“ erklärt die Legende „zuerst“ und „später“.
4. **Zauberstab** für die Gruppe öffnen: Das Band nennt „… · <Stichwort> zuerst“. Jeder Termin trägt am Kopf eine kleine Auswahl **zuerst · normal · später** (der Stichwort-Termin steht auf „zuerst“). Die Liste bleibt nach Datum geordnet. Wer sonst schon seine Grenze erreicht hätte, wird dem wichtigen Termin zugewiesen.
5. Die Auswahl eines Termins ändern (z. B. einen anderen auf **„später“**): Die Vorschläge werden sofort neu gerechnet, von Hand gewählte Namen bleiben. Fenster schließen und wieder öffnen: Die Wahl ist gemerkt, im Kopf der Termine steht „später“ (grau).
6. Das Merken scheitert (Netz aus beim Wählen): Die Wahl gilt im Fenster weiter, darunter steht **„Nicht gemerkt – gilt nur für dieses Mal.“** mit dem Grund. Nach dem Schließen ist sie weg.
7. Eine Wahl im Fenster treffen, dann in den Einstellungen etwas anderes ändern (z. B. die Folge) und speichern: Die Wahl am Termin bleibt. Umgekehrt löscht das Fenster weder „Wie oft je Person“, noch Folge, noch die Stichwörter.
8. Schalter wieder aus und speichern: Kein „zuerst“/„später“ mehr, keine Auswahl im Fenster, der Zauberstab rechnet wie vorher. Wieder einschalten: Die Wahlen stehen noch da.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/vorrang.ts`, `shared/dienstplan/vorrangSpeichern.ts`, `shared/dienstplan/zauberRegeln.ts`, `shared/dienstplan/zauberRegelnFormular.ts`, `shared/dienstplan/zauberstab.ts`, `dienstplaner/src/useZielLage.ts`, `dienstplaner/src/vorrangMarken.ts`, `dienstplaner/src/ZauberstabFach.tsx`, `dienstplaner/src/ZauberstabAbschnitt.tsx`, `dienstplaner/src/PlanAnsicht.tsx`, `dienstplaner/src/PersonenRaster.tsx`
- **Automatisiert:** ja – `shared/dienstplan/vorrang.test.ts`, `vorrangSpeichern.test.ts`, `zauberstab.vorrang.test.ts`, `zauberstab.ohneRegeln.test.ts`, `zauberRegelnSpeicher.test.ts` (Größe), `dienstplaner/src/useZielLage.vorrang.test.tsx`, `ZauberstabFach.vorrang.test.tsx`, `Planen.vorrang.test.tsx`, `EinstellungenSeite.vorrang.test.tsx`; von Hand bleiben das Aussehen und das echte Speichern in ChurchTools
- **Historie:** Z1-3, Entscheidungen Alwin Dezember 2026; in der Test-Instanz durchgeklickt 16.12.2026 (`test-16.12z3`, Schritt 6 mit simuliertem Netzfehler)

</details>

### TF-ABLAUF-68 · Dienstplaner: „Auswertung“ – wer ist wie oft dran, wer könnte

**Das brauchst du:** Die Test-Instanz oder die Demo (`…/ccm/dienstplaner/?demo`), ein Planer-Konto, zwei Dienstgruppen: eine, die Ja/Vielleicht abfragt, und eine, die nur Abwesenheiten abfragt. Mindestens ein Entwurf und eine pausierte Person. **Nichts davon auf der Live-Instanz.**

**Das muss passieren:** Einsätze und Verfügbarkeit stehen je Person nebeneinander. Was du nicht sehen darfst oder was noch lädt, steht als Satz da.

1. **Planen › Auswertung:** Der Zeitraum ist „Nächste 3 Monate“. Darunter die unterstrichenen Unterreiter **„Dienste · Dauer der Ablaufpunkte“** (auf „Dienste“, seit 21.12.2026, TF-ABLAUF-72), über der Karte eine Dienstgruppe als Überschrift. Es gibt **keinen** zweiten Kästchen-Umschalter.
2. Die Gruppe mit Ja/Vielleicht: oben Einsätze, Schnitt und „x von y haben alles beantwortet“. Auch Mitglieder ohne Einsatz stehen da (0). Der Balken und die Zahlen darunter passen zu den Farben in „Personen“.
3. **Überschrift antippen** → die andere Gruppe: Die Spalte heißt „Abwesenheit“. Wer auch woanders dran ist, trägt „+ n Gruppe“.
4. **Alle Gruppen zusammen:** Jede Person steht genau einmal da, mit der Zahl je Gruppe. Seite neu laden → die Wahl ist noch da.
5. Eine Person antippen: ihre Dienste und Antworten Termin für Termin, Entwürfe mit „· Entwurf“, bei einer Abwesenheit der Grund.
6. **Filter › Anzeige:** „Entwürfe mitzählen“ aus → es zählt nur, was in ChurchTools steht (die Zahlen einzelner Personen ändern sich). „Pausierte zeigen“ an → die pausierte Person erscheint, der Schnitt bleibt. „Je Tag nur einmal zählen“ an → die Spalte heißt „Diensttage“. Die Zahl am Filter-Knopf ändert sich dabei nicht.
7. Spaltenköpfe antippen: sortiert, beim zweiten Mal umgekehrt.
8. Zeitraum **Letzte 3 Monate** → nur Einsätze, keine Verfügbarkeit (auch wenn heute ein Termin ist). Ein alter, nie gesendeter Entwurf zählt nicht. Ein Monat mit vergangenen **und** kommenden Terminen → „Verfügbarkeit: nur die n kommenden Termine.“ Im Rückblick steht auch keiner der Sätze zur Verfügbarkeit aus Schritt 9 (nur „Nicht alle Mitglieder sind für dich sichtbar …“ bliebe, falls es zutrifft).
9. Eine Gruppe ohne eingerichtete Antworten (in der Test-Instanz „Programm“) oder ein Konto, das sie nicht sehen darf: „Antworten sind für diese Gruppe nicht eingerichtet, oder du darfst sie nicht sehen.“ statt „keine Antwort“. Ebenso „Abwesenheiten darfst du hier nicht sehen.“ (Konto ohne Recht auf Abwesenheiten) und bei „Alle Gruppen zusammen“ „Abwesenheiten siehst du nicht von allen.“ – alle drei nur mit kommenden Terminen, im Rückblick nicht.
10. Am Handy: eine Liste statt der Tabelle, nichts läuft seitlich aus dem Bild.
11. **⋯ › Teilen:** Im PDF zählen Entwürfe weiterhin nicht mit.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/auswertung.ts`, `shared/dienstplan/platzNachEntwurf.ts`, `shared/dienstplan/werWieOft.ts`, `shared/dienstplan/personenDaten.ts`, `shared/ct/zeitraum.ts`, `ui/bedienung/ZeitraumKnopf.tsx`, `dienstplaner/src/Auswertung.tsx`, `dienstplaner/src/AuswertungFenster.tsx`, `dienstplaner/src/planenAnsicht.ts`, `dienstplaner/src/usePlanZeitraum.ts`
- **Automatisiert:** ja – `shared/dienstplan/auswertung.test.ts` (Zählung, Entwürfe, Verfügbarkeit, Pause, „selten dran“), `shared/dienstplan/platzNachEntwurf.test.ts` (Entwürfe zählen erst ab heute), `dienstplaner/src/Planen.auswertung.test.tsx` (Gruppenwahl, Laden, Fehler, Sichtbarkeit, die drei Verfügbarkeits-Sätze nur bei kommenden Terminen, Haken, Sortieren, Fenster), `dienstplaner/src/geraet.test.ts` (gemerkt), `shared/ct/zeitraum.test.ts`; von Hand bleiben das Aussehen und das Konto ohne Recht auf die Antworten
- **Historie:** Z6-1, Wunsch und Entscheidungen Alwin 16.12.2026 (Variante A „eine Seite“, Start „Nächste 3 Monate“), Entwurf `dienstplaner-planung/entwurf/z6-auswertung-v2.html`

</details>

### TF-ABLAUF-69 · Dienstplaner: Plätze sperren – der Zauberstab lässt sie frei

**Das brauchst du:** Die Test-Instanz oder die Demo (`…/ccm/dienstplaner/?demo#/planen`), ein Planer-Konto, eine Dienstgruppe mit mindestens zwei freien Plätzen an kommenden Terminen. Für Schritt 8 eine Person, die eine Anfrage bekommen darf – in der Demo geht nichts hinaus. **Nichts davon auf der Live-Instanz.**

**Das muss passieren:** Gesperrte Plätze bleiben beim Zauberstab frei, von Hand eintragen geht weiter. Die Sperre gilt erst als gesetzt, wenn sie gespeichert ist.

1. **Planen › Matrix:** Einen freien Platz antippen, in „Wer kann?“ oben auf **„Sperren“**. Das Fenster bleibt offen, die Zeile wechselt auf „Gesperrt: …“. Nach dem Schließen zeigt der Platz ein Schloss und zählt weiter als „frei“.
2. Den **Zauberstab** der Gruppe antippen: Der Platz fehlt in den Vorschlägen, oben steht „1 gesperrter Platz bleibt frei“. Abbrechen.
3. **Schloss in der Gruppenzeile** eines Termins antippen: Es schließt sich, unten steht, wie viele Plätze gesperrt sind (besetzte sind genannt). Sind alle freien Plätze gesperrt, verschwindet der Zauberstab.
4. **„Rückgängig“** im Hinweis: Es ist wieder wie vorher, der einzeln gesperrte Platz aus Schritt 1 bleibt gesperrt. Der Hinweis liegt nicht auf „Ansehen und senden“.
5. Am Rechner das Schloss **am Gruppennamen:** sperrt alle gezeigten Termine, ein zweiter Klick öffnet alle.
6. **Personen:** In der Zeile „Plätze“ steht ein Schloss. Antippen → „Für den Zauberstab“ → Öffnen und Sperren gehen dort auch.
7. **Termin-Ansicht und Handy:** dasselbe Schloss, derselbe Stand. In der Termin-Ansicht stehen Zauberstab und Schloss rechts nebeneinander. Seite neu laden → die Sperren sind noch da. Ein zweites Planer-Konto sieht sie auch.
8. **Einstellungen › Zauberstab:** „Gesperrte Plätze bleiben gesperrt“ ausschalten und speichern. Auf den gesperrten Platz jemanden eintragen und senden (im Sende-Fenster **nur den eigenen Eintrag** angehakt lassen, dort sind alle offenen Entwürfe vorgemerkt), danach zurückziehen und senden: Der Platz ist offen. Mit Haken **an**: Der Platz ist wieder gesperrt.
9. Mit einem Konto, das die Entwürfe nur sehen darf: Die Schlösser an den Plätzen sind zu sehen, es gibt aber keine Knöpfe dafür.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/sperren.ts`, `shared/dienstplan/sperrenSpeichern.ts`, `shared/dienstplan/zauberRegeln.ts`, `shared/dienstplan/personenEintragen.ts`, `dienstplaner/src/useSperren.tsx`, `dienstplaner/src/planEntwuerfe.ts`, `dienstplaner/src/PlanAnsicht.tsx`, `dienstplaner/src/PlanPlaetze.tsx`, `dienstplaner/src/TerminAnsicht.tsx`, `dienstplaner/src/TerminAnsicht.module.scss`, `dienstplaner/src/WerKann.tsx`, `dienstplaner/src/PlatzFenster.tsx`, `dienstplaner/src/ZauberstabAbschnitt.tsx`, `ui/fenster/Toast.tsx`
- **Automatisiert:** ja – `shared/dienstplan/sperren.test.ts` und `shared/dienstplan/sperrenSpeichern.test.ts` (Regel, frisch lesen, nachlesen, nicht lesbar), `shared/dienstplan/zauberRegeln.sperren.test.ts`, `dienstplaner/src/planEntwuerfe.sperren.test.ts`, `dienstplaner/src/Planen.sperren.test.tsx` (Schloss, Rückgängig, „Wer kann?“, Personen, Senden), `dienstplaner/src/useSperren.test.tsx`, `dienstplaner/src/EinstellungenSeite.sperren.test.tsx`; von Hand bleiben das Aussehen, das zweite Konto und das echte Speichern in ChurchTools
- **Historie:** Z2, Entscheidungen Alwin 16.12.2026 (Schloss in der Gruppenzeile, Sperre je Platz, „bleibt nach Absage“ einstellbar), Entwurf `dienstplaner-planung/entwurf/z2-plaetze-sperren.html`

</details>

### TF-ABLAUF-70 · Dienstplaner: Statistik unter der Auswertung – Plätze und Verteilung

**Das brauchst du:** Die Test-Instanz oder die Demo (`…/ccm/dienstplaner/?demo#/planen`), ein Planer-Konto, eine Dienstgruppe mit besetzten **und** freien Plätzen, mindestens ein Entwurf. Einmal ein Zeitraum mit vergangenen und kommenden Terminen (z. B. der laufende Monat). **Nichts davon auf der Live-Instanz.**

**Das muss passieren:** Unter der Personenliste stehen bei kommenden Terminen fünf Karten (im Rückblick drei), die dieselben Plätze zählen wie die Matrix.

1. **Planen › Auswertung**, „Nächste 3 Monate“: Unter der Personenliste steht „Statistik“ mit „Offene Plätze je Dienst“, „Enge Termine“, „Plätze je Monat“, „Wie ist es verteilt?“ und „Rückmeldungen“ (bei einer Gruppe ohne Ja/Vielleicht „Abwesenheiten“) – in dieser Reihenfolge. In der Summenzeile oben führt „Zur Statistik“ dorthin.
2. Die Zahl der freien Plätze je Dienst stimmt mit den roten, gestrichelten Plätzen in der **Matrix** überein (gleicher Zeitraum, gleiche Gruppe).
3. **Plätze je Monat:** alle Säulen sind gleich hoch, das Blau ist der besetzte Anteil, der Rest eine zarte rote Fläche; darüber steht „N frei“ bzw. „N leer“ (rot, wenn mehr leer als besetzt), bei vollen Monaten „voll“. Die Überschriften sind fett. Eine Säule antippen (und mit Tab + Eingabe) → der Satz darunter nennt den Monat genau. Ein angebrochener Monat am Rand steht als „… ab 16.“ bzw. „… bis 16.“ unter „Angebrochene Monate“.
4. **Entwurf:** In der Matrix einen freien Platz per Entwurf füllen → in der Statistik sinken die offenen Plätze um 1; den Monat antippen → im Satz darunter steht „(1 als Entwurf)“. Den Entwurf verwerfen → alles wie vorher.
5. **Wie ist es verteilt?** Eine Säule antippen → die Namen dazu. Sind weniger Personen eingeteilt als ein Drittel der Gruppe, steht die wirkliche Zahl („100 % der Einsätze gehen an 1 von 8 Personen“), nie „an 3 von 8“. Pausierte ohne Einsatz fehlen. „Je Tag nur einmal zählen“ (Filter › Anzeige) an → die Verteilung ändert sich, die Plätze nicht.
6. Der **laufende Monat** („Dezember“ o. ä.): Überschrift mit dem Zusatz „Lücken und Rückmeldungen: nur die n kommenden Termine“, die Monatssäule zählt den ganzen Monat.
7. **Rückblick** („Letzte 12 Monate“): Reihenfolge Monat, Verteilung, „Leer gebliebene Plätze je Dienst“ – ohne „Enge Termine“ und „Rückmeldungen“.
8. **Alle Gruppen zusammen:** die Dienste-Karte heißt „… je Gruppe“, jede Gruppe steht einmal da.
9. Ein Zeitraum von 13 Monaten **am Handy**: nichts läuft seitlich aus dem Bild, die Monatsnamen brechen nicht mitten im Wort. Hell und dunkel sehen gleich lesbar aus.
10. Eine Gruppe ohne einen Platz im Zeitraum (z. B. „Programm“ in den nächsten 3 Monaten): „Plätze je Monat“ sagt „In diesem Zeitraum gibt es hier keine Plätze.“ statt „0 %, 0 von 0“ über leeren Säulen.
11. **Enge Termine:** höchstens fünf, zuerst die mit „Zu wenig Leute: …“, dann die mit den meisten freien Plätzen. Jede Zeile nennt Tag, Dienste („2× Gesang“), „N frei“ und „N könnten“. Eine Person, die an dem Tag in ChurchTools abwesend ist oder in „Pausierte“ steht, zählt nicht als „könnte“; wer an dem Termin schon eingeteilt ist, auch nicht. Wo die Gruppe Ja/Vielleicht fragt: Jemand mit „Ja – nur für Gitarre“ zählt beim Gesang nicht.
12. **Rückmeldungen:** „N von M haben alles beantwortet“, der Anteil Ja oder Vielleicht und darunter „Noch nichts“ und „Teilweise“ mit Namen; die Zahlen passen zur Spalte „Verfügbarkeit“ in der Liste. „Technik“ (nur Abwesenheiten) zeigt „Abwesenheiten“ statt „Rückmeldungen“, „Alle Gruppen zusammen“ ebenso.
13. **Gruppe „Programm“ (Antworten nicht eingerichtet) im laufenden Monat:** über der Liste steht **ein** Satz („Antworten sind für diese Gruppe nicht eingerichtet … Bei den Abwesenheiten zählen nur die n kommenden Termine.“), nicht zwei untereinander.
14. Ein Konto ohne Recht auf Abwesenheiten (oder Mitglieder laden noch): „Enge Termine“ stehen ohne „könnten“ und ohne „Zu wenig Leute“, „Abwesenheiten“ fehlt – nie „niemand könnte“ aus Unwissen.
15. Mitglieder laden noch (oder das Laden scheitert): Die Verteilung zeigt einen Hinweis statt Säulen, nie „0×“. Ein Konto, das nicht alle Mitglieder sieht: Die Säulen stehen, darunter der Hinweis „wer nie dran ist, kann fehlen“.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/statistik.ts`, `shared/dienstplan/statistikTermine.ts`, `shared/dienstplan/platzNachEntwurf.ts`, `shared/dienstplan/auswertung.ts`, `dienstplaner/src/Statistik.tsx`, `dienstplaner/src/Auswertung.tsx`, `dienstplaner/src/Planen.tsx`, `ui/bedienung/SaeulenReihe.tsx`, `ui/design/_mixins.scss`
- **Automatisiert:** ja – `dienstplaner/src/Planen.auswertung.test.tsx` (Verteilung nie mit „0×“, solange Mitglieder laden oder scheitern), `dienstplaner/src/Statistik.test.tsx` („keine Plätze“ statt „0 %, 0 von 0“), `shared/dienstplan/statistik.test.ts` (Plätze je Monat gegen `terminStand`/`gruppenFrei`, Entwürfe, Ränder, Dienste kommend/Rückblick/Alle zusammen, Verteilung, Stufen, Drittel, Enge Termine mit „könnte“ je Dienst, Pause, Abwesenheit, Rückmeldungen); `Planen.auswertung.test.tsx` und `Statistik.test.tsx` (Karten nur bei kommenden Terminen, ohne „könnte“ bei fehlenden Abwesenheiten, ein Satz statt zwei); von Hand bleiben das Aussehen, Antippen/Tastatur der Säulen und der Handy-Umbruch bei vielen Monaten
- **Historie:** Z6-2b/c, Entscheidungen Alwin 16.12.2026, Entwurf `dienstplaner-planung/entwurf/z6-2-statistik.html`

</details>

### TF-ABLAUF-71 · Dienstplaner: Einstellungen – Übersicht und Unterseiten

**Das brauchst du:** Die Test-Instanz oder die Demo (`…/ccm/dienstplaner/?demo#/einstellungen`), ein Planer-Konto mit mindestens zwei Dienstgruppen, ein Konto ohne Planer-Recht; Rechner und Handy (375 px breit). **Nichts davon auf der Live-Instanz.**

**Das muss passieren:** „Einstellungen“ ist eine Übersicht mit drei Blöcken; jede Zeile zeigt ihren Stand und öffnet eine Unterseite. Entwürfe gehen beim Wechsel zwischen Übersicht und Unterseiten nie verloren und lösen nie eine Rückfrage aus.

1. Reiter **„Einstellungen“** öffnen (Adresse `#/einstellungen`): Block **„Für mich“** (Meine Anzeige), darunter als Überschrift die **Dienstgruppe** (antippen = andere wählen) mit Verfügbarkeit fragen, Erinnerungen per Mail, Zauberstab, dann **„Für alle“** mit Live-Ansicht, ProPresenter (nur wenn es Rechner gibt) und Bildschirme. Jede Zeile hat Symbol, Titel, einen Satz zum Stand („Alles wird gezeigt“, „Ja · Vielleicht · Nein“, „Aus“ oder „An · 4 Zeitpunkte“, „Ohne eigene Regeln“ …) und „›“. Am Handy steht ein Etikett (z. B. „nicht eingerichtet“) **unter** dem Stand-Satz, nichts ragt heraus.
2. Als Konto **ohne** Planer-Recht: nur „Meine Anzeige“, „Live-Ansicht“ und ggf. „ProPresenter“; kein Block der Dienstgruppe, keine „Bildschirme“.
3. Eine Zeile antippen (z. B. Erinnerungen per Mail): Unterseite `#/einstellungen/erinnerungen` mit „‹ Einstellungen“, der Überschrift des Bereichs und der Dienstgruppen-Wahl; bei Live-Ansicht, ProPresenter und Bildschirme steht leise „Für alle“, bei Meine Anzeige „Nur für mich“. Der Inhalt ist der bisherige. Beim Wechsel steht die Seite oben, nicht in der Mitte der vorigen Ansicht.
4. In „Erinnerungen per Mail“ etwas ändern, **„‹ Einstellungen“** tippen: **keine** Rückfrage; in der Übersicht trägt die Zeile einen blauen Punkt („nicht gespeichert“) und zeigt den **geänderten** Stand; die Leiste unten steht auch dort. Zurück in die Unterseite: die Änderung ist noch da. Dasselbe mit dem Browser-„Zurück“ von der Unterseite zur Übersicht.
5. Im Zauberstab ein Stichwort tippen, **ohne** „Hinzufügen“ zu tippen, zurück zur Übersicht und wieder hinein: das Stichwort steht in der Liste. Ein ungültiges Stichwort (1 Zeichen) bleibt im Feld stehen und zeigt seinen Fehler.
6. Zauberstab so ändern, dass ein Feld ungültig ist (Höchstwert kleiner als Mindestwert), zurück zur Übersicht: **Speichern** ist gesperrt, die Leiste sagt „Zauberstab: bitte die markierten Felder prüfen“.
7. Bei einer Änderung in „Verfügbarkeit fragen“ oder „Zauberstab“ die **Dienstgruppe wechseln** (auf Übersicht oder Unterseite): **eine** Rückfrage „Änderungen verwerfen?“ mit dem Gruppennamen; „Abbrechen“ behält alles, „Verwerfen“ wechselt und verwirft **beide** Entwürfe. Eine ungespeicherte Live-Ansicht bleibt davon unberührt und fragt nie.
8. Eine Änderung stehen lassen, oben auf einen **anderen Reiter** tippen oder Browser-„Zurück“ aus den Einstellungen heraus: Rückfrage „Änderungen verwerfen?“, genau eine. Ein erneuter Tipp auf den Reiter „Einstellungen“, während eine Unterseite offen ist, bringt zurück zur Übersicht (ohne Rückfrage).
9. Adresse `#/einstellungen/bildschirme` als Konto ohne Planer-Recht aufrufen: die Übersicht erscheint. `#/einstellungen/propresenter` ohne eingerichtete Brücke, außerhalb der Test-Instanz: kurz „Wird geladen …“, dann „ProPresenter ist hier nicht eingerichtet.“ Lesefehler (Netz weg beim Öffnen): die Zeilen zeigen „Konnte nicht gelesen werden“ statt eines Standardwerts.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `dienstplaner/src/EinstellungenSeite.tsx`, `dienstplaner/src/EinstellungenUebersicht.tsx`, `dienstplaner/src/einstellungenStand.ts`, `dienstplaner/src/useGruppenWahl.ts`, `dienstplaner/src/reiter.ts`, `dienstplaner/src/App.tsx`, `ui/erweiterung/ErweiterungsSeite.tsx`
- **Automatisiert:** ja – `dienstplaner/src/reiter.test.ts` (Adressen), `dienstplaner/src/einstellungenStand.test.tsx` (Stand-Sätze gegen die echten Hooks und Erzeuger, Lade- und Lesefehlerfälle), `dienstplaner/src/EinstellungenSeite.uebersicht.test.tsx` (Übersicht für Planer und Mitglieder, Änderung bleibt beim Wechsel, eine Gruppenwahl, Leistenhinweis, ProPresenter einmal gelesen), `dienstplaner/src/App.test.tsx`, `ui/bedienung/TitelWahl.test.tsx`; von Hand bleiben das Aussehen am Handy, der Scroll nach oben und der Browser-„Zurück“
- **Historie:** EO-1, Alwin 16.12.2026 („Einstellungen sind zu aufgebläht“), Entwurf B „Unterseiten“

</details>

### TF-ABLAUF-72 · Dienstplaner: „Dauer der Ablaufpunkte“ in der Auswertung

**Das brauchst du:** Die Test-Instanz oder die Demo (`…/ccm/dienstplaner/?demo#/planen`, Ansicht „Auswertung“), mindestens drei Termine, die live bis „Ende“ durchgeklickt wurden (TF-ABLAUF-50), mit Liedern; Rechner und Handy (375 px breit). **Nichts davon auf der Live-Instanz.**

**Das muss passieren:** Über der Auswertung stehen unterstrichene Unterreiter **„Dienste · Dauer der Ablaufpunkte“** (sie sehen aus wie die Reiter ganz oben, nicht wie der Umschalter „Matrix · Personen · Auswertung“). Der zweite zeigt für die Termine des Zeitraums, wie lange jeder Punkt gelaufen ist – nach denselben Regeln wie „Ø bisher“ (TF-ABLAUF-51); das Ø beim Planen ändert sich dadurch **nicht**.

1. Auswertung öffnen, Unterreiter **„Dauer der Ablaufpunkte“** antippen → die Karte steht direkt darunter, ohne eigene Überschrift (die Gruppenwahl kennt sie nicht mehr). Die Wahl bleibt beim Neuladen. Oben: wie viele Termine mit Live-Verlauf, Punkte und Lieder. Darunter je Punkt-Titel **Ø**, **kürzester – längster** (mit Balken), **Anzahl** („5×“) und **Auffällig**; längster Ø zuerst, die Spaltenköpfe sortieren um.
2. Darunter **„Lieder zusammen und einzeln“**: zuerst **„Alle Lieder“** (dieselbe Zahl wie „Lied Ø“ im Rückblick), dann jedes Lied einzeln mit seinem Namen – auch bei Terminen, die vor diesem Stand live liefen (der Dienstplaner liest deren Ablauf einmal nach; dabei steht kurz „Die Lieder älterer Termine werden nachgelesen …“).
3. **Auffällig:** Ein Lauf, der mehr als ein Viertel **und** mindestens eine Minute vom üblichen Lauf abweicht, steht als rotes „1× deutlich länger“ bzw. blaues „1× deutlich kürzer“ – erst ab drei Läufen.
4. Eine Zeile antippen: Fenster mit jedem Lauf (jüngster zuerst), Datum und Termin, Dauer und „+m:ss zum Ø“; bei „Alle Lieder“ steht der Liedname dabei. Ausgenommene Läufe (TF-ABLAUF-50) stehen grau mit „nicht im Schnitt“. Das Datum antippen öffnet den Termin.
5. **Zeitraum** ändern (Pfeile, „Letzte 3 Monate“): die Zahlen folgen. Ein Zeitraum ohne live abgeschlossenen Termin zeigt einen Satz und den Knopf **„Letzte 3 Monate zeigen“**.
6. Ein Termin, der live lief, aber nie mit „Ende“ abgeschlossen wurde, zählt nicht und wird als Hinweis genannt.
7. **Handy (375 px):** statt der Tabelle eine Liste – Titel, „Ø m:ss“, darunter „5× gelaufen · kürzester – längster“, Etikett darunter; nichts abgeschnitten, das Fenster passt.
8. **Demo:** Predigt mit einem deutlich längeren Lauf, „Alle Lieder“ und vier Lieder einzeln (Termin 112 wird nachgelesen).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/liveRueckblick.ts`, `shared/ct/liveVerlauf.ts`, `shared/ct/liveAgenda.ts`, `shared/dienstplan/liveVerlaufSpeicher.ts`, `dienstplaner/src/AblaufDauer.tsx`, `dienstplaner/src/useAblaufDauer.ts`, `dienstplaner/src/useVerlaufDaten.ts`, `dienstplaner/src/Auswertung.tsx`, `dienstplaner/src/planenAnsicht.ts`, `dienstplaner/src/Planen.tsx`
- **Automatisiert:** ja – `shared/ct/liveRueckblick.test.ts` (`dauerUebersicht`: gleiche Zahlen wie `schnittAus`, Lieder einzeln/zusammen, auffällig nach Median ab drei Läufen, Ausnahmen, ohne „Ende“, Nachlesen), `shared/ct/liveVerlauf.test.ts` (Lied am Wechsel), `shared/dienstplan/liveVerlaufSpeicher.test.ts` (Überlänge ohne Liedname), `dienstplaner/src/useAblaufDauer.test.tsx` (nur alte Verläufe im Zeitraum, einmal gelesen, Fehler nicht gemerkt), `dienstplaner/src/Planen.auswertung.test.tsx` (Unterreiter, gemerkt, alter Stand `dauer`); von Hand bleiben das Aussehen und echte ChurchTools-Abläufe
- **Historie:** Alwin 20./21.12.2026, Entwurf `dienstplaner-planung/entwurf/dauer-ablaufpunkte.html`

</details>

### TF-ABLAUF-73 · Dienstplaner: Dauer nachtragen (Live-Ansicht und Rückblick)

**Das brauchst du:** Test-Instanz, Termin am heutigen Tag mit Ablauf (z. B. Termin 397), eine Person mit „Live-Agenda steuern“ (Dienst „Ton“) und Planer-Recht; die Ablage „Live-Verlauf“ muss **änderbar** sein. Live mit drei, vier Punkten durchspielen und dabei einen Punkt **sofort weiterklicken** (unter 30 s – „durchgeklickt“).

**Das muss passieren:** Wer steuern darf, trägt in der Live-Ansicht die wirkliche Dauer eines erledigten Punkts nach; Planer können es im Rückblick. Der Punkt behält sein Ende, die Punkte davor rücken mit; ChurchTools' Live-Agenda bleibt, wie geklickt.

1. In der Live-Ansicht **„⋯“ → „Dauer nachtragen …“** → oben ein blaues Band „Dauer nachtragen · Tippe auf einen erledigten Punkt …“ mit **„Fertig“**; erledigte Punkte haben einen **Stift**, der laufende nicht. **Weiter, Zurück und ±1 Min sind ausgegraut.**
2. Den durchgeklickten Punkt antippen → Fenster „Dauer nachtragen“: „Gemessen: 0:0x (zählt bisher nicht)“. **„Wie geplant“** tippen → die Vorschau nennt das Ende (bleibt), den neuen Beginn und „Live begann um …“. **Speichern** → die Zeile trägt **„nachgetragen“**, hat jetzt ein ± (bei „Wie geplant“ ±0:00), „Warum“ passt dazu. **Zeitkonto und Restzeit bleiben gleich.** Der Modus bleibt an; einen zweiten Punkt nachtragen.
3. **„Fertig“** → Band weg, Weiter/Zurück wieder bedienbar. Ohne Modus tut ein Tipp auf eine Zeile nichts. **Escape** im Modus beendet den Modus, nicht „Live“; bei offenem Fenster schließt Escape nur das Fenster.
4. **Zweites Gerät** (Live offen, nur zusehen): nach spätestens 15 s steht dort ebenfalls „nachgetragen“ mit demselben ±. In der **Live-Agenda von ChurchTools** stehen die Zeiten unverändert, wie geklickt.
5. Live beenden („Ende“) → im Termin der **Rückblick**: die Zeile mit „nachgetragen“ und der eingetragenen Dauer, der **Beginn** ist mit nach vorn gerückt. **„⋯“ → „Dauer nachtragen …“** an einer anderen Zeile → speichern → Zeile und „Ø bisher“ ändern sich. Im Fenster eines nachgetragenen Punkts **„Gemessene Dauer wiederherstellen“** → wieder wie geklickt (kein Etikett).
6. Wer **nicht steuern** darf, sieht in der Live-Ansicht kein „⋯“; wer **nicht planen** darf, im Rückblick kein „⋯“. Ohne Schreibrecht an der Ablage: im Fenster der Rechte-Satz, nichts ändert sich.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/ct/liveVerlauf.ts`, `shared/dienstplan/liveVerlaufSpeicher.ts`, `dienstplaner/src/DauerNachtragen.tsx`, `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/Rueckblick.tsx`, `dienstplaner/src/useVerlauf.ts`
- **Automatisiert:** ja – `shared/ct/liveVerlauf.test.ts` (Regel „die Punkte davor rücken“, mehrere Läufe, Neu starten, laufender Punkt, Vorschau), `shared/ct/liveRueckblick.test.ts` (Beginn, Etikett, Ø), `shared/dienstplan/liveVerlaufSpeicher.test.ts` (Ablage `k`, zwei Geräte, Rücknahme, 504), `dienstplaner/src/LiveAnsicht.nachtragen.test.tsx` (Modus, Steuern gesperrt, Escape, Lesen auf einem zusehenden Gerät), `dienstplaner/src/Rueckblick.test.tsx` (Menü, Fenster, Rücknahme, Rechte); von Hand bleiben echte zwei Geräte, ChurchTools' Live-Agenda und das Aussehen am Handy/iPad
- **Historie:** 21.12.2026 (Alwin, nach dem Gottesdienst am 20.12.: zwei Punkte nicht weitergeklickt; Entwurf `entwurf/live-dauer-nachtragen.html`)

</details>

### TF-ABLAUF-74 · Dienstplaner: Weiterklicken als Leitung oder Verantwortliche (ohne Einteilung)

**Das brauchst du:** Test-Instanz, Termin am heutigen Tag mit Ablauf (z. B. Termin 397), an dem ein Dienst mit „Live-Agenda steuern“ (Test: „Ton“) einen Platz hat. Ein Konto, das dort **nicht** eingeteilt ist, aber Verantwortlicher (Admin) des Termins ist oder die Dienstgruppe des Dienstes planen darf (bzw. die Gruppe des Dienstes leitet); es braucht „Ändern“ an der Ablage „Dienstplaner: Live-Verlauf“. Dazu ein Planer-Konto für die Einstellungen.

**Das muss passieren:** Mit dem Schalter „Auch Leitungen und Verantwortliche klicken weiter“ (Standard an) steuert dieses Konto die Live-Ansicht wie ein Eingeteilter; ausgeschaltet folgt es nur.

1. Einstellungen › **Live-Ansicht**: unter den Betriebsarten der Schalter **„Auch Leitungen und Verantwortliche klicken weiter“** – an (auch, wenn dort noch nie gespeichert wurde).
2. Mit dem nicht eingeteilten Konto „Live“ öffnen → unten **Zurück / Weiter / ±1 Min** (bzw. „Starten“). Einmal **Weiter** → in der Live-Agenda von ChurchTools steht der neue Punkt; auf einem zweiten Gerät erscheint der Wechsel, nach Ende im Rückblick mit Dauer (der Verlauf wurde geschrieben).
3. Als Planer den Schalter **aus**, speichern → die Betriebsart bleibt, wie sie war. Beim nicht eingeteilten Konto verschwinden die Knöpfe nach spätestens 30 s (oder nach Neuladen); ein Eingeteilter steuert weiter.
4. Gegenprobe: Ein Konto, das nur eine Dienstgruppe **ohne** steuernden Dienst plant (z. B. Musik), bekommt auch mit Schalter an keine Knöpfe – ebenso an einem Termin, an dem der steuernde Dienst gar keinen Platz hat.
5. Schalter wieder **an** speichern.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/liveAgenda.ts`, `shared/dienstplan/plan.ts`, `shared/dienstplan/liveEinstellungen.ts`, `dienstplaner/src/LiveAbschnitt.tsx`, `dienstplaner/src/EinstellungenSeite.tsx`, `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/useBetriebsart.ts`
- **Automatisiert:** ja – `shared/ct/liveAgenda.test.ts` (`darfLiveLeiten`, `darfLiveSteuernMit`), `shared/dienstplan/plan.test.ts` (Spalte `liveLeitung`), `shared/dienstplan/liveEinstellungen.test.ts` (alter Wert = an, aus bleibt aus), `dienstplaner/src/EinstellungenSeite.test.tsx` (Schalter, beide Felder gespeichert), `dienstplaner/src/LiveAnsicht.test.tsx` (Leitung mit Schalter an/aus); von Hand bleiben echte Rechte in ChurchTools und das Schreiben des Live-Verlaufs durch ein nicht eingeteiltes Konto
- **Historie:** 21.12.2026 (Alwin: „nervt beim Testen“ – Leitungen und Organisatoren sollen ohne Einteilung weiterklicken)

</details>

### TF-ABLAUF-75 · Dienstplaner: ProPresenter-Brücke einrichten (Ablage anlegen, Zeile, „Neue Version“)

**Das brauchst du:** Die Demo (`?demo&pp=keine`, `leer`, `alt`, `abgelehnt`, `unklar`, `unlesbar`, `nichtpruefbar`; ohne Recht
`?demo=mitglied&pp=keine`) – oder die Test-Instanz **ohne** Ablage „Dienstplaner: ProPresenter“, ein Admin-Konto und ein Konto
ohne „Kategorien erstellen“. **Die Test-Instanz nur mit Alwins Ja (legt dort eine Kategorie an), nie die Live-Instanz.** Die
Einrichtung erscheint in jeder Instanz unter `….church.tools` und in der Demo.

**Mit eigener Domain** (nur ansehen, falls jemand eine hat, auch als Admin): Ohne Brücke gibt es in der Übersicht keine Zeile
„ProPresenter“; `#/einstellungen/propresenter` zeigt nur „ProPresenter ist hier nicht eingerichtet.“.

**Das muss passieren:** Wer beim Dienstplaner Kategorien erstellen darf, richtet die Brücke unter Einstellungen › ProPresenter in
drei Schritten ein; der Dienstplaner legt nur die Ablage an, setzt keine Rechte und legt nichts doppelt an.

1. **Mit Recht, keine Ablage** (`&pp=keine`): Übersicht zeigt „ProPresenter · Brücke einrichten · **Nicht eingerichtet**“. Unterseite:
   drei Schritte – „Ablage in ChurchTools“ mit **„Ablage anlegen“**, die Zeile zum Kopieren (Mac vorgewählt, unter Windows Windows),
   „Auf der Seite der Brücke anmelden“ mit **„Anleitung: ProPresenter-Brücke ↗“**.
2. **Ablage anlegen** → kurz „Wird angelegt …“, dann ✓ und „angelegt“, darüber „Die Ablage ist da. Noch meldet sich keine
   Brücke.“ In ChurchTools gibt es genau **eine** Kategorie `dienstplaner-propresenter`, Rechte daran unverändert.
3. **Kopieren** → „Kopiert“; die Zeile ist wörtlich die aus `PROPRESENTER.md`. **Windows** umschalten → PowerShell-Zeile.
4. **Abgelehnt** (`&pp=abgelehnt`): rot „Nicht angelegt – …“, Knopf „Nochmal versuchen“.
5. **Unklar** (`&pp=unklar`): rot „Ob die Ablage angelegt wurde, ist unklar …“; **Nochmal versuchen** → „angelegt“, es entsteht
   keine zweite Ablage.
6. **Nicht lesbar** (`&pp=unlesbar`): nur die Fehlermeldung, **kein** Knopf zum Anlegen.
   **Nicht prüfbar** (`&pp=nichtpruefbar`: „Kategorien erstellen“ ja, „Berechtigungen verwalten“ nein): Etikett „Nicht
   prüfbar“, in Schritt 1 der Satz „Ob die Ablage fehlt oder du sie nur nicht sehen darfst …“, **kein** Knopf; Zeile und
   Anleitung bleiben.
7. **Ohne Recht** (`?demo=mitglied&pp=keine`): Satz „… Einrichten kann, wer in ChurchTools beim Dienstplaner „Kategorien
   erstellen“ darf …“ und der Link zur Anleitung, kein Knopf, keine Zeile.
8. **Neue Version** (`&pp=alt`, Brücke 0.9.0): am Rechner blau „Neue Version“ und „Brücke 1.0.0 ist da …“; unten „Brücke
   aktualisieren“ **aufgeklappt** mit der Zeile. Bei aktueller Brücke (`&pp=verbunden`) heißt die Zeile „Brücke einrichten oder
   aktualisieren“ und ist zu.
9. **Handy** (390 px): der Knopf „Kopieren“ steht unter der Zeile, nichts ragt rechts heraus.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/propresenter/einrichten.ts`, `dienstplaner/src/PpEinrichten.tsx`, `dienstplaner/src/ProPresenterAbschnitt.tsx`, `dienstplaner/src/EinstellungenSeite.tsx`, `dienstplaner/src/ladePropresenter.ts`, `dienstplaner/src/usePpAblage.ts`, `dienstplaner/src/ppLage.ts`, `dienstplaner/src/start.ts`
- **Automatisiert:** ja – `shared/propresenter/einrichten.test.ts` (anlegen, schon da, kein Doppel, Lesefehler ohne Schreiben, Nachlesen, Versionsvergleich, Wächter Version/Zeilen), `dienstplaner/src/PpEinrichten.test.tsx` (mit/ohne Recht, abgelehnt/unklar, Lesefehler, Neue Version), `dienstplaner/src/usePpAblage.test.ts` (Takt startet nach dem Anlegen neu), `dienstplaner/src/EinstellungenSeite.propresenter.test.tsx` (Zeile in der Übersicht nur mit Recht); von Hand bleiben echte Rechte in ChurchTools und das Anlegen in der Test-Instanz
- **Historie:** 21.12.2026, Bauplan Dienstplaner A17-6d, Entwurf `dienstplaner-planung/entwurf/a17-6d-einrichten.html` (Variante A; Alwin: Zeile bei „Neue Version“ nur, wer Kategorien anlegen darf); Demo am PC und Handy durchgesehen

</details>

### TF-ABLAUF-76 · Planen › Personen: Terminkopf wie in der Matrix, am Handy schmal beim Scrollen

**Das brauchst du:** Dienstplaner als Planer; ein Zeitraum mit mehreren Terminen, mindestens einer mit Predigtserie im
Ablauf; ein Dienst, in dem zwei Personen denselben Vornamen haben (sonst nur der Blick auf die Vornamen); Rechner/iPad und
Handy (oder schmales Fenster unter 760 px).

**Das muss passieren:** „Personen“ hat denselben Spaltenkopf wie die Matrix und öffnet daraus den Termin; am Handy wird es
beim Scrollen schmal, ohne dass etwas verloren geht.

1. **Planen → Personen**: Jeder Spaltenkopf zeigt Datumskachel, Wochentag · Uhrzeit, den Namen in Blau, ggf. die
   **Predigtserie**, „zuerst“/„später“, Füllbalken und „N frei“ (bzw. „alles besetzt“/„abgesagt“) – wie in der **Matrix**;
   darunter die Zahl „N ja · N vielleicht“. Die Predigtserie steht auch, wenn die Matrix seit dem Laden nie offen war.
2. Den **Namen** im Kopf antippen → der Termin öffnet sich (Ablauf und Dienste). Zurück, dann die **Datumskachel** antippen →
   ebenso.
3. Matrix ansehen: Ihr Kopf sieht aus wie vorher.
4. **Am Handy**, „Personen“: Die Tabelle **zur Seite wischen** → die Namensspalte wird schmal, nur noch der Vorname, ohne
   Bild und „auch …“; bei gleichem Vornamen im Dienst „David Pen.“ / „David Pet.“. Ganz nach links zurück → wieder voller
   Name mit Bild.
5. In der Tabelle **nach unten scrollen** → jeder Terminkopf zeigt nur noch die Datumskachel; die Kachel antippen öffnet den
   Termin. Ganz nach oben → wieder der ganze Kopf. Kein Flackern am oberen Rand.
6. Mit VoiceOver: Auch in der schmalen Ansicht liest der Name den vollen Namen vor.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/TerminKopf.tsx`, `dienstplaner/src/TerminKopf.module.scss`, `dienstplaner/src/PersonenRaster.tsx`, `dienstplaner/src/PersonenRaster.module.scss`, `dienstplaner/src/PlanAnsicht.tsx`, `dienstplaner/src/MatrixSerie.tsx`, `dienstplaner/src/schrumpfen.ts`, `shared/dienstplan/kurzname.ts`, `shared/dienstplan/personenRaster.ts`
- **Automatisiert:** ja – `dienstplaner/src/Planen.personen.kopf.test.tsx` (Name und Kachel öffnen den Termin, Kopf mit „N frei“, Predigtserie ohne Matrix und jeder Ablauf einmal gelesen, schmal beim Wischen, klein beim Scrollen), `dienstplaner/src/schrumpfen.test.ts` (Hysterese, Rest-Bedingung, gleicher Wert), `shared/dienstplan/kurzname.test.ts`, `shared/dienstplan/personenRaster.test.ts` (Kurzname je Block); 8 Gegenproben einzeln rot; von Hand bleiben der Blick am echten Handy (Wischen, Scrollen, Flackern) und VoiceOver
- **Historie:** 21.12.2026 (Alwin: „Eigentlich kann die Kopfzeile so sein wie in der Matrix“; Entwürfe A und N2 + K1)

</details>

### TF-ABLAUF-77 · ProPresenter-Brücke: nach der Anleitung von der Zeile bis „läuft“

**Das brauchst du:** Einen Rechner mit ProPresenter (Mac, dazu später Windows), den Dienstplaner als Admin mit „Kategorien
erstellen“ und „Berechtigungen verwalten“, die Test-Instanz mit dem Konto „ProPresenter“ samt Rechten (`docs/betrieb/PROPRESENTER.md`,
Nr. 14 und 15) und die Anleitung **in der Hand** – es wird nur nach ihr gearbeitet. Ein Release der Brücke (bis `bruecke-v1.0.0`
nur eine Vorabversion: dann die Zeile mit Mac `… | bash -s -- --version 1.0.0-rcN`, Windows `… ))) -Version 1.0.0-rcN`). **Nur die Test-Instanz, nie die Live-Instanz.** Die Ablage und
die Anmeldung selbst: TF-ABLAUF-75 und TF-ABLAUF-65.

**Das muss passieren:** Eine Person ohne Vorwissen kommt nach der Anleitung ohne Rückfrage von der Zeile bis zum Etikett „läuft“ –
in **unter 10 Minuten** (Konto und Rechte getrennt gestoppt).

1. **Die Anleitung lesen:** Schritte 1–5 (Ablage, Konto samt Rechten, Netzwerk, Zeile, Anmelden) sind in dieser Reihenfolge nachvollziehbar; der Link „Anleitung: ProPresenter-Brücke ↗“ im
   Dienstplaner (Einstellungen › ProPresenter) öffnet `PROPRESENTER.md` – nicht den Dienstplaner-Abschnitt.
2. **In ProPresenter** Einstellungen › Netzwerk › „Netzwerk aktivieren“, den Port ansehen.
3. **Mac:** Die Zeile aus der Anleitung im Terminal einfügen (nicht über den Browser laden). Am Ende „Fertig: Die
   ProPresenter-Brücke … läuft und startet bei jeder Anmeldung von selbst.“ und die Seite öffnet sich unter
   `http://127.0.0.1:47817`.
   **Windows:** die PowerShell-Zeile; kein Administrator, **kein schwarzes Fenster**, das offen bleibt.
4. Auf der Seite anmelden (Benutzername und Passwort des Kontos, Rückfrage „Ist das eure Gemeinde?“ mit Ja; Zwei-Faktor, wenn eingeschaltet): Etikett **„läuft“**, ChurchTools
   „angemeldet“, ProPresenter „verbunden“, Termin und Abgleich.
5. **Neustart des Rechners** (oder Abmelden und Anmelden): Die Brücke ist von selbst wieder da, ohne dass jemand etwas tut; Einstellungen
   und Anmeldung bleiben.
6. **Die Meldungen** aus der Tabelle „Wenn etwas nicht geht“ stimmen wörtlich mit dem überein, was die Seite zeigt – mindestens
   „nicht erreichbar – ProPresenter geöffnet? …“ (ProPresenter beenden) und die abgelehnte Adresse (TF-ABLAUF-65 Schritt 3).
7. Die Playlist erscheint in ProPresenter **unten in der Bibliothek**; Platzhalter schalten die Live-Ansicht nicht weiter, ein
   Lied, das live geht, schon (TF-ABLAUF-59, TF-ABLAUF-60).

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `docs/betrieb/PROPRESENTER.md`, `bruecke/einrichten.sh`, `bruecke/einrichten.ps1`, `shared/propresenter/einrichten.ts`, `dienstplaner/src/PpEinrichten.tsx`
- **Automatisiert:** teilweise – `shared/propresenter/einrichten.test.ts` (Zeilen stehen wörtlich und nur in `PROPRESENTER.md`, der Link zeigt dorthin), `bruecke/probe-einrichten.mjs` im Workflow `bruecke-release.yml` (Skripte auf den drei Prüfrechnern); die Anleitung selbst, Autostart nach echtem Neustart, Windows-Fenster und ProPresenter nur von Hand
- **Historie:** 22.12.2026, Bauplan Dienstplaner A17-6e; noch nicht durchgespielt (erst mit der Vorabversion `bruecke-v1.0.0-rc1`)

</details>

### TF-ABLAUF-78 · ProPresenter-Brücke: nach der Anleitung aktualisieren

**Das brauchst du:** Eine eingerichtete, laufende Brücke (TF-ABLAUF-77) und eine **neuere** Version im Release; die Dateien
`einstellungen.json` und `token` im Ordner der Brücke. **Nur Test-Instanz.**

**Das muss passieren:** Dieselbe Zeile noch einmal führt zur neuen Version; nichts geht verloren; scheitert etwas vorher, läuft die
alte weiter.

1. Im Dienstplaner (Einstellungen › ProPresenter) steht am Rechner **„Neue Version“** (Brücke älter als `BRUECKE_AKTUELL`), die
   Zeile ist aufgeklappt (nur mit „Kategorien erstellen“; ohne das Recht steht dort, wer helfen kann).
2. Die Zeile aus der Anleitung bei **laufender** Brücke ausführen: Ausgabe „Prüfsumme stimmt.“, „Bisherige Brücke beenden und
   tauschen …“, „Fertig“; die Seite meldet die neue Version (Fuß: „Brücke X.Y.Z“), Etikett „läuft“, **ohne neu anzumelden**.
3. `einstellungen.json` (die Kennung darin) und `token` sind **unverändert**, `merkliste.json` und `protokoll.txt` sind **noch da**
   (die laufende Brücke schreibt sie weiter); die **Playlist in ProPresenter hat sich nicht verdoppelt**.
4. Die Zeile mit einer Version, die es nicht gibt (Mac `… | bash -s -- --version 9.9.9`, Windows `… ))) -Version 9.9.9`) ausführen:
   Meldung „… ließ sich nicht laden …“ – die bisherige Brücke läuft unverändert weiter. (Ganz **ohne Netz** erscheint stattdessen schon
   vorher ein Fehler von `curl` bzw. PowerShell – auch dann ändert sich nichts.)
5. Im Dienstplaner verschwindet „Neue Version“ nach dem nächsten Lebenszeichen (bis zu 2 Minuten).

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `docs/betrieb/PROPRESENTER.md`, `bruecke/einrichten.sh`, `bruecke/einrichten.ps1`, `shared/propresenter/einrichten.ts`
- **Automatisiert:** teilweise – `bruecke/probe-einrichten.mjs` (Aktualisieren, Abbruch vor dem Tausch, Rückfall) auf den drei Prüfrechnern, `shared/propresenter/einrichten.test.ts` (Versionsvergleich); Playlist in echtem ProPresenter nur von Hand
- **Historie:** 22.12.2026, Bauplan Dienstplaner A17-6e; noch nicht durchgespielt

</details>

### TF-ABLAUF-79 · ProPresenter-Brücke: nach der Anleitung entfernen

**Das brauchst du:** Eine eingerichtete Brücke (TF-ABLAUF-77); in ChurchTools das Konto „ProPresenter“. **Nur Test-Instanz.**

**Das muss passieren:** Die Brücke verschwindet vom Rechner, in ChurchTools bleibt alles, wie es ist.

1. Die Zeile aus der Anleitung mit **`entfernen`** am Ende ausführen (Mac: `| bash -s -- entfernen`, Windows: `… ))) entfernen`):
   „Programm und Autostart sind entfernt.“ Die Seite unter `http://127.0.0.1:47817` antwortet nicht mehr.
2. Die Rückfrage „Einstellungen und Anmelde-Schlüssel auf diesem Rechner auch löschen? … [j/N]“ mit **N** beantworten: Beide
   bleiben im Ordner („… bleiben in … (für ein späteres Einrichten)“).
3. Die Zeile aus Schritt 4 der Anleitung noch einmal **ohne** `entfernen`: Die Brücke ist wieder da, **ohne neu anzumelden**
   (Einstellungen und Schlüssel waren geblieben).
4. Noch einmal mit `entfernen`, jetzt mit **j**: Einstellungen und Schlüssel sind gelöscht. Nach einem **Neustart** startet keine
   Brücke mehr.
5. In ChurchTools: Das Konto, seine Rechte und der Anmelde-Schlüssel sind unverändert; die Ablage „Dienstplaner: ProPresenter“
   steht noch da. Im Dienstplaner meldet sich der Rechner nach 5 Minuten nicht mehr.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `docs/betrieb/PROPRESENTER.md`, `bruecke/einrichten.sh`, `bruecke/einrichten.ps1`
- **Automatisiert:** teilweise – `bruecke/probe-einrichten.mjs` (Entfernen mit `--ja` und `--behalten`) auf den drei Prüfrechnern; die Rückfrage über das Terminal und der Neustart nur von Hand
- **Historie:** 22.12.2026, Bauplan Dienstplaner A17-6e; noch nicht durchgespielt

</details>

### TF-ABLAUF-81 · Dienstplaner: Live zeigt, wann ein Punkt wirklich bzw. voraussichtlich beginnt

**Ausgangslage:** Dienstplaner in der Test-Instanz (oder Demo `…/?demo`, Termin „Gottesdienst (Live-Probe)“), ein Ablauf mit
Vorlauf, „Live“ darf man steuern.

**Das muss passieren:** Unter der geplanten Uhrzeit steht klein eine zweite, aber nur ab **1 Minute** Abweichung: begonnene
Punkte fett mit der Uhrzeit, kommende in normaler Stärke mit **„≈“**. **Rot** = später als geplant, **grün** = früher.

1. Vor dem Start: **keine** zweite Zeit, auch wenn der Beginn schon vorbei ist.
2. Den ersten Punkt nach dem Vorlauf mindestens 2 Minuten zu spät starten → dort die wirkliche Zeit, bei allen folgenden „≈“
   um so viel später. Der letzte „≈“-Beginn plus seine Dauer ergibt „Ende voraussichtlich“.
3. Den laufenden Punkt überziehen → die „≈“-Zeiten wandern Minute für Minute mit; keine Zeile ändert dabei ihre Höhe.
4. Zurücksetzen, im Vorlauf den ersten Punkt mindestens 2 Minuten zu früh starten → Punkte ab „Beginn“ haben **keine** frühere
   Zeit, „Ende voraussichtlich“ ist nicht früher als geplant.
5. Nach dem Beginn früher weiterklicken → jetzt dürfen die „≈“-Zeiten früher sein.
6. Am Handy, hochkant und hell wie dunkel: beide Zeiten vollständig lesbar, nichts abgeschnitten.
7. Am Monitor der Bühne (Ansicht „Ablauf“) steht **keine** zweite Zeit.
8. **Zu früh weitergeklickt:** Vom laufenden Punkt auf den nächsten klicken, **35 Sekunden** warten, „Zurück“, mindestens
   2 Minuten laufen lassen, dann „Weiter“ → beim nächsten Punkt steht die Zeit des **zweiten** Klicks, nicht die des ersten.
9. **Versehentlich zurück:** Einen Punkt mindestens 2 Minuten laufen lassen, „Zurück“, **35 Sekunden** warten, „Weiter“ → sein
   Beginn bleibt der **erste** Klick.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/ct/liveVerlauf.ts`, `shared/ct/liveSicht.ts`, `dienstplaner/src/LiveAnsicht.tsx`, `dienstplaner/src/LiveAnsicht.module.scss`
- **Automatisiert:** ja – `shared/ct/liveSicht.test.ts` (Block „tatsächlicher und voraussichtlicher Beginn“), `shared/ct/liveVerlauf.test.ts` (Block „welcher Lauf der Beginn war“), `shared/ct/liveRueckblick.test.ts` (Beginn im Rückblick), `dienstplaner/src/LiveAnsicht.verlauf.test.tsx` (Anzeige, Text für Vorlesegeräte); von Hand bleiben Aussehen und Vorlesen
- **Historie:** 25.12.2026, Wunsch Alwin; in der Test-Instanz noch nicht durchgespielt; 27.12.2026 Schritte 8 und 9 (im Gottesdienst stand ein zu früher Klick als Beginn)

</details>

### TF-ABLAUF-82 · ProPresenter-Brücke: ruhiges Protokoll und klare Hinweise

**Das brauchst du:** Eine eingerichtete Brücke in der Test-Instanz (TF-ABLAUF-77) und ProPresenter. **Nur Test-Instanz, nie die
Live-Instanz.**

**Das muss passieren:** Eine Störung steht nur einmal im Protokoll, und ohne Termin sagt die Seite, was zu tun ist.

1. **Erste Einrichtung** (vorher mit `entfernen` abräumen): Die Ausgabe sagt „Brücke einsetzen und starten …“, **nicht**
   „Bisherige Brücke beenden …“. Dieselbe Zeile noch einmal: jetzt „Bisherige Brücke beenden und tauschen …“.
2. **ProPresenter beenden** und 5 Minuten warten: Im Protokoll steht „Abgleich: ProPresenter nicht erreichbar …“ **einmal**;
   die Uhrzeit in der Termin-Zeile der Seite läuft weiter.
3. ProPresenter wieder starten: nach spätestens einer Minute **einmal** „Abgleich geht wieder“.
4. **Nächsten Termin ohne Ablauf** (in der Test-Instanz, z. B. alle Abläufe der nächsten Termine entfernen): Die Seite nennt
   den Termin mit Datum – „… hat noch keinen Ablauf“.
5. Dem Konto „Abläufe sehen“ für den Kalender nehmen (Termin **mit** Ablauf): „Den Ablauf von … darf dieses Konto nicht sehen …“
   – **nicht** „hat noch keinen Ablauf“. Recht wieder geben: der Hinweis verschwindet.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `bruecke/einrichten.sh`, `bruecke/einrichten.ps1`, `bruecke/src/stoerungen.ts`, `bruecke/src/runde.ts`, `bruecke/src/seite/stand.ts`, `dienstplaner/src/propresenterTexte.ts`
- **Automatisiert:** teilweise – `bruecke/src/stoerungen.test.ts`, `bruecke/src/runde.test.ts`, `bruecke/src/seite/stand.test.ts`, `bruecke/probe-einrichten.mjs` (Text der Einrichtung auf den Prüfrechnern); echtes ProPresenter und Rechte nur von Hand
- **Historie:** 26.12.2026, drei Stolperstellen aus der Probe `bruecke-v1.0.0-rc1`; noch nicht durchgespielt

</details>

### TF-ABLAUF-83 · Dienstplaner: klare Sätze, wenn nichts zu sehen ist

**Vorbereitung:** Ein Konto ohne Leitung und ohne Planer-Recht, das eine Dienstkategorie nicht sehen darf, und ein Admin-Konto. Für Schritt 4
eine Gemeinde ohne Dienste (sonst in der Demo: `?demo=leer`).

**Das muss passieren:** Die App sagt, was fehlt, statt still die Startseite oder „keine Termine“ zu zeigen.

1. Mit dem Konto ohne Planer-Recht die Startseite öffnen: Dort steht **nichts** vom Planen, der Reiter „Planen“ fehlt.
2. An die Adresse `#/planen` anhängen: Karte **„Du kannst hier noch nichts planen“** mit den zwei Wegen (Leitung oder Recht). „Start“ führt zurück.
3. Im gezeigten Zeitraum gibt es nur Termine der nicht sichtbaren Dienstkategorie: Start und Dienste („Alle“) sagen „… gibt es Termine, aber keinen mit
   Diensten, die du sehen darfst“. Gibt es gar keine Termine, steht weiter „… stehen keine Termine an“.
4. Als Admin ohne angelegte Dienste: Karte **„Noch keine Dienste in ChurchTools“**, der Link öffnet **Events › Stammdaten** in einem neuen Tab.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `dienstplaner/src/NichtsZuPlanen.tsx`, `dienstplaner/src/keineTermine.ts`, `dienstplaner/src/App.tsx`, `dienstplaner/src/Startseite.tsx`, `dienstplaner/src/ladeTermine.ts`, `shared/dienstplan/leereTermine.ts`
- **Automatisiert:** teilweise – `dienstplaner/src/App.test.tsx` („Klare Sätze statt Stille“), `dienstplaner/src/ladeTermine.test.ts`; von Hand bleibt der Link nach ChurchTools
- **Historie:** 27.12.2026 (ER-3)

</details>

### TF-ABLAUF-84 · Dienstplaner: geführt einrichten

**Vorbereitung:** Nur in der **Test-Instanz**. Ein Admin-Konto mit „Berechtigungen verwalten“ und „Kategorien erstellen“, dazu eine
Dienstgruppe ohne Ablagen mit einer eigenen Test-Gruppe. Ohne Test-Instanz in der Demo: `?demo=einrichten`, `?demo=einrichtenfehler`.

**Das muss passieren:** Drei Fragen, eine Vorschau, danach stehen Ablagen und Rechte in ChurchTools. Ohne Klick in der Vorschau ändert sich nichts.

1. **Einstellungen › Einrichtung** öffnen: Bestehende Dienstgruppen haben einen Haken, auch wenn ihre Rechte am Gruppentyp stehen.
2. **„Wer macht mit, wer plant? Ändern …“**, die Test-Dienstgruppe dazunehmen, zweimal „Weiter“: Alle Rollen machen mit, nur Leitungen planen.
   „Sich selbst in freie Dienste eintragen“ ist **nicht** angehakt.
3. Eine Rolle ohne Leitung zum Planen dazunehmen, „Weiter“: Unter **„Einzeln ansehen und wählen“** steht für sie zusätzlich **„Planungsrecht“**.
4. Fenster schließen, in ChurchTools nachsehen: nichts angelegt. Dann noch einmal bis zur Vorschau und **„1 Dienstgruppe einrichten“**.
5. In ChurchTools: zwei neue Ablagen; Rechte nur an den gewählten Rollen dieser Gruppe, nicht am Gruppentyp, nie „Alle“.
6. Noch einmal durchlaufen: „Was die App einrichten kann, ist schon eingerichtet.“
7. Fehlt jemandem „Events sehen“, steht es unter „Für alle Dienstgruppen“ mit Rolle und Zahl der Personen.
8. In „Wer kann?“ einer Dienstgruppe ohne Ablage: **„Zur Einrichtung“** führt hierher.
9. Mit einem Konto ohne „Berechtigungen verwalten“: keine Karte auf der Startseite. Der Bereich „Einrichtung“ fehlt; darf das Konto Kategorien
   erstellen, steht dort „Dir fehlt noch ein Recht“.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `dienstplaner/src/Einrichtung.tsx`, `dienstplaner/src/EinrichtungsAssistent.tsx`, `dienstplaner/src/einrichtungDaten.ts`, `shared/dienstplan/einrichtungSoll.ts`, `shared/ct/einrichtung.ts`, `ui/einrichtung/EinrichtungsFenster.tsx`
- **Automatisiert:** teilweise – `dienstplaner/src/einrichtungDaten.test.ts`, `shared/dienstplan/einrichtungSoll.test.ts`, `shared/ct/einrichtung.test.ts`; von Hand bleibt der Lauf gegen das echte ChurchTools
- **Historie:** 27.12.2026 (ER-3)

</details>

### TF-ABLAUF-85 · Einrichtung wartet, wenn ChurchTools bremst

**Vorbereitung:** Demo mit `?demo=einrichtenbremse` (ChurchTools bremst dort beim Prüfen und beim Speichern je einmal für 20 Sekunden). Gilt
genauso für die Anmeldungen und den Gemeinde-Stream, dasselbe Fenster.

**Das muss passieren:** Die Einrichtung wartet und macht allein weiter. Nichts wird rot.

1. „Einrichten“, dreimal „Weiter“: In der Vorschau steht „Wird geprüft … 5 von 12“ (Zahlen je nach Auswahl), dann
   **„ChurchTools macht kurz Pause. Weiter in 0:20 …“**. Danach erscheint die Vorschau von selbst.
2. **„… Dienstgruppen einrichten“:** Oben zählt „3 von 26 Schritten erledigt“ mit. Bei der Pause steht derselbe Hinweis und nichts dreht sich,
   danach geht es am selben Punkt weiter. In der Demo endet es mit „3 Schritte bleiben für dich“.
3. Noch einmal von vorn, in der Pause **„Anhalten“**: „Angehalten“ ohne rote Meldung. **„Weiter einrichten“** macht weiter.
4. Noch einmal, in der Pause das Fenster mit dem X schließen: Im Hintergrund wird nichts mehr eingerichtet. Ist die Pause um,
   steht auf der Startseite „Die Einrichtung ist noch nicht fertig“ mit „Weiter einrichten“.
5. Am Handy: Hinweis und Knopf sind ohne waagerechtes Scrollen zu sehen.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/lauf.ts`, `shared/ct/einrichtung.ts`, `ui/einrichtung/useLauf.ts`, `ui/einrichtung/LaufStand.tsx`, `ui/einrichtung/EinrichtungsFenster.tsx`, `ui/einrichtung/useLadenMitWarten.tsx`, `ui/einrichtung/meldung.ts`
- **Automatisiert:** teilweise – `shared/ct/lauf.test.ts`, `ui/einrichtung/EinrichtungsFenster.test.tsx`, `ui/einrichtung/meldung.test.ts`, `shared/dienstplan/einrichtungAufrufe.test.ts`; von Hand bleibt eine echte Bremse
- **Historie:** 28.12.2026

</details>

### TF-ABLAUF-86 · Einrichtung ergänzt den „Live-Verlauf“

**Vorbereitung:** Nur in der **Test-Instanz**, mit dem Admin-Konto aus TF-ABLAUF-84. Oder in der Demo `?demo=einrichten`.

**Das muss passieren:** Der „Live-Verlauf“ ist ein Teil der Einrichtung. Es entsteht keine eigene Zeile je Rolle.

1. **Einstellungen › Einrichtung:** Unter „Für alle Dienstgruppen“ (aufklappen, wenn alles in Ordnung ist) steht „Dienstplaner: Live-Verlauf“.
2. Fehlt sie, zeigt **„Beheben …“** unter **„Einzeln ansehen und wählen“** die Ablage und bei „Mitmachen“ unter **„Mehr“** vier Rechte
   daran: Ablage sehen, Daten sehen, erstellen und bearbeiten. **Löschen ist nicht dabei.**
3. Nach dem Einrichten in ChurchTools: Die Rechte stehen an den Rollen der Gruppe. Noch einmal prüfen: nichts offen.
4. Stehen die vier Rechte schon am Gruppentyp, ist von Anfang an nichts offen.
5. Eine Rolle, die früher bei „Mitmachen“ abgewählt wurde, bleibt „weggelassen“.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/einrichtungSoll.ts`, `shared/dienstplan/liveVerlaufSpeicher.ts`
- **Automatisiert:** teilweise – `shared/dienstplan/einrichtungAufrufe.test.ts`, `shared/dienstplan/einrichtungSoll.test.ts`; von Hand bleibt der Lauf gegen das echte ChurchTools
- **Historie:** 28.12.2026

</details>

### TF-ABLAUF-87 · Einrichtung nach Dienstgruppen

**Vorbereitung:** Demo mit neun Dienstgruppen: `?demo=einrichtenluecke`, `?demo=einrichteneinzeln`, `?demo=einrichtenbereit`, `?demo=einrichtengross`;
jeweils **Einstellungen › Einrichtung**. Die Gruppe „Fürbitte“ gehört dort zu „Gebet“ und zu „Moderation“.

**Das muss passieren:** Man sieht sofort, was fehlt und bei wem. „Alle … sind bereit“ steht nur da, wenn es stimmt.

1. `einrichtenluecke`: **„In allen 9 Dienstgruppen fehlt dasselbe“**, darunter ein Satz zur Live-Ansicht „bei allen, die mitmachen“, neun Kacheln.
2. **„Beheben …“**, bei „Gebet“ den Haken wegnehmen: „Moderation“ zeigt „8 von 12 gewählt“, der Knopf „8 Dienstgruppen einrichten“. Unter
   **„Einzeln ansehen und wählen“** steht bei den Rollen aus „Fürbitte“ „gilt auch für …“.
3. Einrichten: Eine Kachel nach der anderen wird fertig. Am Ende **„Eingerichtet, wie du es gewählt hast“** mit der Liste des Weggelassenen,
   nicht „Alle … sind bereit“.
4. `einrichteneinzeln`: „2 von 9 Dienstgruppen brauchen etwas“. Technik und Musik stehen mit Grund, Rolle und Gruppe oben, Küche mit **„?“** und
   „nicht prüfbar“, die übrigen in einer Zeile. Nach „Beheben“ steht „Noch nicht fertig“.
5. `einrichtenbereit`: „Alle 9 Dienstgruppen sind bereit“, kein „Beheben“; „Für alle Dienstgruppen“ ist eine Zeile.
6. Alles auch am Handy und dunkel: zwei Kacheln nebeneinander, kein waagerechtes Scrollen.
7. Anmeldungen und Gemeinde-Stream: Ihre Einrichtung sieht aus wie bisher, ohne Kacheln.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/ct/einrichtungKacheln.ts`, `shared/dienstplan/einrichtungKacheln.ts`, `ui/einrichtung/KachelUrteil.tsx`, `ui/einrichtung/KachelVorschau.tsx`, `ui/einrichtung/KachelLauf.tsx`, `ui/einrichtung/EinrichtungsFenster.tsx`, `ui/einrichtung/Pruefliste.tsx`
- **Automatisiert:** teilweise – `shared/dienstplan/einrichtungKacheln.test.ts`, `ui/einrichtung/Kacheln.test.tsx`; von Hand bleibt das Aussehen
- **Historie:** 28.12.2026

</details>

---

### TF-ABLAUF-88 · Dienstplaner: Verfügbarkeit als CSV herunterladen

**Vorbereitung:** Demo `?demo` (oder Test-Instanz) als Planer von Musik und Technik; Excel oder Numbers.

**Das muss passieren:** Die Datei öffnet in Excel mit richtigen Spalten und Umlauten, und sie sagt dasselbe wie die Ansicht
„Personen“.

1. **Planen** → **⋯** → **Als CSV exportieren …**: Bei zwei Dienstgruppen ist keine vorgewählt, „Herunterladen“ ist grau.
2. **Musik** wählen, „Eine Spalte je Termin“ lassen, **Herunterladen**. In Excel öffnen: eine Zeile je Person, je Termin eine
   Spalte mit Datum, Uhrzeit und Name; Werte „Ja“, „Vielleicht“, „Kann nicht“ oder leer; Umlaute stimmen; keine Notizen.
3. Stichprobe gegen **Personen**: grün = Ja, gelb = Vielleicht, rot schraffiert = Kann nicht, weiß = leer.
4. Noch einmal mit „Eine Zeile je Person und Termin“: Spalten Name, Datum, Uhrzeit, Termin, Antwort.
5. **Technik** (fragt „Nur abwesend“): Das Fenster sagt es, in der Datei steht nur „Kann nicht“ oder nichts.
6. Wer keine Dienstgruppe planen darf, sieht den Eintrag nicht. Ohne Netz: Meldung mit „Erneut versuchen“, keine Datei.
7. Am iPhone und iPad: Die Datei landet in „Dateien“ → Downloads.

<details><summary>Technisches</summary>

- **Priorität:** normal
- **Betrifft:** `shared/dienstplan/csv.ts`, `shared/dienstplan/verfuegbarkeitCsv.ts`, `dienstplaner/src/CsvExportFenster.tsx`, `dienstplaner/src/useCsv.tsx`
- **Automatisiert:** teilweise – `csv.test.ts`, `verfuegbarkeitCsv.test.ts`, `Planen.csv.test.tsx`; Excel und Gerät nur von Hand
- **Historie:** Scheibe Z3 (29.12.2026)

</details>

---

### TF-ABLAUF-89 · Dienstplaner: Antworten aus einer CSV-Datei einlesen

**Vorbereitung:** Demo `?demo&csv=fehler` als Planer (Beispieldateien unten rechts herunterladen). Danach in der Test-Instanz
mit erfundenen Antworten und einem Konto mit dem Recht „Abwesenheiten verwalten“.

**Das muss passieren:** Vor dem Übernehmen steht da, was geschrieben wird, danach ehrlich, was ankam.

1. **Planen** → **⋯** → **Aus CSV einlesen …**, **Musik** wählen, `antworten-beispiel.csv` wählen: Der erste Satz nennt, wie
   viele Antworten übernommen werden und wie viele nicht, darunter die Abwesenheiten.
2. Beide „Kim Test“ aussuchen (unterscheidbar am Dienst), „Anna K.“ auf „Nicht übernehmen“, den Termin aussuchen: Die Zahlen
   ändern sich sofort. Bei „Toni Muster“ steht, dass man die beiden nicht unterscheiden kann.
3. Alle vier Gruppen aufklappen: Namen, Termine und Gründe stimmen.
4. Übernehmen: Fortschritt, das Fenster lässt sich nicht schließen. Danach stehen zwei Abwesenheiten unter „Nicht übernommen“,
   jede mit ihrem Grund.
5. **Fertig**, dann „Personen“: Die neuen Antworten sind zu sehen, ohne neu zu laden.
6. Dieselbe Datei noch einmal: Das Übernommene steht unter „Schon so“.
7. `spalten-unklar.csv`: „Spalten ändern“ ist gleich offen. „Eine Zeile je Person und Termin“ und die Spalten wählen.
8. `?demo&csv=recht`: „Kann nicht“ wird nicht übernommen, der Hinweis nennt das fehlende Recht, der Rest geht.
9. In Excel mit Umlauten als „CSV“ ohne UTF-8 speichern: Hinweis „CSV UTF-8“, nichts eingelesen.
10. **Test-Instanz:** Ein „Kann nicht“ steht danach im ChurchTools-Kalender der Person, zur Zeit des Termins. Eine vorhandene
    Notiz bleibt, wenn sich nur Ja/Vielleicht ändert.
11. **Test-Instanz, zwei Konten:** Die Person öffnet nach dem Import „Verfügbarkeit“: Die eingelesenen Antworten stehen dort.
    Sie nimmt alle zurück: Auch in „Personen“ ist danach nichts mehr zu sehen.
12. **Test-Instanz:** Die Person hat Antworten in einer zweiten Dienstgruppe, die der Planer nicht sehen darf. Nach dem Import
    sind sie noch da.
13. Exportieren, in der Datei eine eingetragene Antwort leeren und wieder einlesen: Der Hinweis sagt, dass leere Felder nichts
    löschen; „Leer in der Datei“ nennt Person und Termin. Geschrieben wird nichts.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/csvImport.ts`, `shared/dienstplan/csvImportPruefen.ts`, `shared/dienstplan/csvImportSchreiben.ts`, `shared/dienstplan/nachtrag.ts`, `dienstplaner/src/CsvImportFenster.tsx`, `dienstplaner/src/csvImportAnschluss.ts`
- **Automatisiert:** teilweise – `csvImport.test.ts`, `csvImportPruefen.test.ts`, `csvImportSchreiben.test.ts`, `nachtrag.test.ts`, `Planen.csvImport.test.tsx`; Excel, Gerät und echtes ChurchTools nur von Hand
- **Historie:** Scheibe Z4 (29.12.2026)

</details>

---

### TF-ABLAUF-90 · Einrichtung: „Wer darf noch mehr?“

**Vorbereitung:** Nur in der **Test-Instanz**, mit dem Admin-Konto aus TF-ABLAUF-84 und fertiger Einrichtung. Ohne Test-Instanz in der Demo:
`?demo=einrichtenmehr`.

**Das muss passieren:** Zusätzliche Rechte gibt es nur auf ausdrücklichen Wunsch. Wer nie danach gefragt hat, sieht nirgends „fehlt“.

1. **Einstellungen › Einrichtung** einer bestehenden Gemeinde: Unten steht der Kasten **„Wer darf noch mehr?“** mit „Festlegen …“. In der
   Prüfliste ist dadurch nichts Neues offen.
2. **„Festlegen …“:** Drei Häkchen, alle aus, jedes mit einem Satz, was es bewirkt. „Weiter“ ohne Häkchen und „Fertig“: Danach steht dort
   „Hier ist nichts ausgewählt. Schon vergebene Rechte gelten in ChurchTools weiter.“ In ChurchTools hat sich kein Recht geändert.
3. **„Ändern …“**, „Abläufe schreiben“ anhaken: Rollen und Kalender klappen auf, nichts ist gewählt, „Weiter“ ist grau. Zur Wahl stehen nur
   Rollen aus „Wer plant?“. Eine Rolle und einen Kalender wählen, dazu „Auch Ablaufvorlagen ändern“.
4. **Vorschau:** Unter „Einzeln ansehen und wählen“ stehen „Abläufe: …“ und „Ablaufvorlagen: …“, unter „Mehr“ der gewählte Kalender. Einrichten.
   Danach steht im Kasten, welche Rolle was in welchem Kalender bekommt.
5. In ChurchTools: Die zwei Rechte stehen an der Rolle dieser Gruppe, nur für den gewählten Kalender. Eine Person mit dieser Rolle kann im
   Dienstplaner den Ablauf eines Termins in diesem Kalender ändern, in einem anderen nicht.
6. Dasselbe mit „Infos und Dateien an Terminen ändern“ und „Abwesenheiten aller sehen und pflegen“.
7. Alle Häkchen wieder wegnehmen, „Fertig“: Die Rechte in ChurchTools bleiben. Das sagt auch der Satz in der Frage.
8. Demo `?demo=einrichtenmehr`: „Technik“ braucht etwas: „Das Recht, Ablaufvorlagen zu ändern, fehlt“. „Beheben …“ ergänzt genau das.
9. Darunter führen „Erinnerungen per Mail einrichten“ und „Bildschirm für die Bühne …“ in den richtigen Bereich der Einstellungen.

<details><summary>Technisches</summary>

- **Priorität:** hoch
- **Betrifft:** `shared/dienstplan/einrichtungMehr.ts`, `shared/dienstplan/einrichtungKacheln.ts`, `dienstplaner/src/MehrFrage.tsx`, `dienstplaner/src/mehrWahl.ts`, `dienstplaner/src/EinrichtungsAssistent.tsx`, `dienstplaner/src/Einrichtung.tsx`, `dienstplaner/src/einrichtungDaten.ts`
- **Automatisiert:** teilweise – `shared/dienstplan/einrichtungMehr.test.ts`, `dienstplaner/src/einrichtungDaten.test.ts`, `dienstplaner/src/EinrichtungsAssistent.test.tsx`, `dienstplaner/src/Einrichtung.test.tsx`; von Hand bleibt der Lauf gegen das echte ChurchTools
- **Historie:** 30.12.2026 (ER-4a)

</details>

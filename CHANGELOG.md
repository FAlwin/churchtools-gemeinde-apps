# Changelog

Alle nennenswerten Änderungen an diesem Projekt werden hier festgehalten.
Format angelehnt an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/),
Versionierung nach [SemVer](https://semver.org/lang/de/):
`MAJOR.MINOR.PATCH` – z. B. `v2.1.0` = Feature, `v2.1.1` = Bugfix, `v3.0.0` = größere Umstellung.

## [Unreleased]

## [2.48.0] – 2026-12-24

### Neu (Musik-App + Dienstplaner)

- **Eigene Einträge im Ablauf eines Lieds, zum Beispiel „Zwischenspiel“.** Beim Ändern des Ablaufs gibt es jetzt
  **„Eigener Eintrag …“** für alles, was gespielt wird, aber nicht als Teil im Liedtext steht. Der Eintrag ist in der
  Ablauf-Karte schräg und mit „nicht im Text“ gekennzeichnet; bisher stand dort rot „fehlt im Text“.

### Neu (Musik-App)

- **Eigene Einträge im Lied-Menü und im Kopf des Blatts:** Was im Ablauf steht, aber nicht im Liedtext, zum Beispiel
  „Zwischenspiel“, erscheint schräg an seiner Stelle – in der Kürzel-Leiste des Lied-Menüs und, wenn du den Ablauf auf dem
  Blatt anzeigen lässt, auch dort im Kopf. Der Liedtext und deine Anmerkungen verrutschen dadurch nicht. Auch Namen, die
  schon länger im Ablauf stehen und zu keinem Teil passen, sind jetzt dort zu sehen.
- **Schalter „Eigene Einträge auch im Blatt“** (in den Einstellungen und im Lied-Menü unter „Ablauf“, am Anfang aus): Dann
  steht im Blatt eine schmale Zeile mit dem Namen – beim Blättern, beim Scrollen und in „Als PDF teilen“. Das geht nur mit
  „Wie gesungen“ und gilt für dein Konto auf allen Geräten. Ältere Anmerkungen können nach dem Umschalten neben ihrer
  Stelle liegen, wenn das Lied eigene Einträge hat. Im Lied-Menü umgeschaltet, bleiben die des geöffneten Lieds an ihrem
  Teil.
- **Neues Klick-Fenster:** Hinter dem Metronom-Knopf liegt jetzt eine schmale Spalte mit einem Drehrad für das Tempo und
  einem einzigen Startknopf. Das Tempo stellst du mit dem Rad, mit − und +, durch Eintippen oder im Takt mit „Tippen“ ein.
  Beim Starten schließt sich das Fenster, damit das Blatt frei ist.
- **Einzählen, wie du es brauchst:** ein Takt, zwei Takte oder aus. Danach ist entweder alles still, oder der Takt läuft
  weiter, bis du stoppst. Am Anfang gilt: ein Takt, dann Stille.
- **Hören oder sehen:** Als Signal wählst du Ton, Puls am Tempo-Knopf, einen Rand ums Blatt und beim Einzählen eine große
  Zahl über dem Blatt – einzeln oder zusammen. Am Anfang sind Puls und Zahl an, der Ton ist aus. Sind die Leisten
  ausgeblendet, ist der Puls nicht zu sehen.
- **„Beim Weiterblättern starten“:** Auf Wunsch zählt das nächste Lied von selbst in seinem Tempo ein, sobald du
  vorwärts dorthin gehst. Beim Öffnen, beim Zurückblättern und beim Anmerken startet nichts. Am Anfang ist das aus. Im
  Querformat mit zwei Seiten zählt das letzte Lied beim Weiterblättern nicht von selbst ein.
- **„Nur für dieses Lied“:** Einzählen, Signal und Weiterblättern gelten für alle Lieder; mit diesem Schalter stellst du
  sie für ein Lied anders ein. Gemerkt wird das auf diesem Gerät – das iPad auf der Bühne kann also einzählen, das Handy
  nicht.
- **„Takt & Klang“:** Jeden Schlag kannst du antippen – betont, normal oder stumm. Dazu gibt es eine leise Unterteilung
  (Achtel, Triolen, Sechzehntel) und die Lautstärke. Betonung und Unterteilung merkt sich dein Konto je Lied, die
  Lautstärke das Gerät.

### Geändert (Musik-App)

- **Am Tempo-Knopf steht jetzt die Zahl** statt des Worts „Tempo“, wenn ein Tempo eingestellt ist.
- **Der dauernde Puls** hat keinen eigenen Schalter mehr. So bekommst du ihn: unter „Einzählen“ „Takt läuft weiter“ wählen
  und als Signal nur „Puls“ anlassen.
- **„Zurücksetzen“ und „… in ChurchTools speichern“** erscheinen nur noch, wenn das eingestellte Tempo vom Lied abweicht.
  Vorher standen sie immer da und waren dann grau.
- **„Zwischenspiel“ heißt als Kürzel jetzt „Zw“** (bisher „It“). „Interlude“ bleibt „It“, und Abläufe, in denen schon
  „It“ für ein Zwischenspiel steht, gelten weiter.

### Behoben (Musik-App)

- **„Rückgängig“ nach dem Radieren leert die Seite nicht mehr.** Bisher konnten danach alle Striche der Seite
  verschwinden – auch gespeichert.
- **Anmerkungen blinken nicht mehr.** Beim Blättern verschwanden die Striche alle 30 Sekunden und bei der Rückkehr in die
  App kurz. Jetzt bleiben sie stehen. Auch „Rückgängig“ und „Wiederherstellen“ blinken nicht mehr.
- **Das Einzählen beginnt sofort.** Vorher blieb es erst einen ganzen Takt lang still.

### Intern (Musik-App)

- Die Links eines Arrangements (Spotify, Apple Music, YouTube, sonstige) werden aus ChurchTools gelesen und stehen im
  Ablauf und im Liedblatt bereit. Noch ohne Oberfläche (Vorarbeit für „Anhören“).

## [2.47.0] – 2026-12-23

### Neu (Musik-App)

- **Anmerkungen bleiben an ihrem Liedteil:** Text-Notizen und gezeichnete Striche gehören jetzt zu der Stelle im Lied, an
  der sie stehen. Wird die Schrift größer oder kleiner, ändern sich die Spalten oder der Ablauf, wandern sie mit – Striche
  mit ihrer Zeile und ihrem Wort, und sie wachsen mit der Schrift, auch wenn die Zeile umbricht oder der Teil auf die
  nächste Seite rutscht. Das gilt beim Blättern und beim Scrollen, beim Ansehen und beim Beschriften. Text-Notizen aus
  „Nur Text“ stehen auch in „Akkorde & Text“ und umgekehrt. Was in der neuen Darstellung keinen Platz hat (ein Chorus, der
  nur einmal gezeigt wird), bleibt an seiner Stelle.
- **Ältere Anmerkungen** macht die App still an ihrem Teil fest, sobald man am geöffneten Lied Schrift, Größen, Spalten,
  Tonart, Kapo oder „Nur Text“ ändert – die der gerade gezeigten Darstellung. Ältere Anmerkungen desselben Lieds in der
  anderen Darstellung („Nur Text“ oder „Akkorde & Text“) und, bei Größen für „Alle Lieder“, in anderen Liedern können danach
  neben ihrer Stelle liegen.
- **Notiz bei jeder Wiederholung:** Steht eine Text-Notiz in einem Teil, der im Ablauf mehrmals vorkommt, zeigt die
  Text-Spalte der Werkzeugleiste ein Kettenglied, zum Beispiel „Bei jedem Chorus zeigen“. Dann steht sie an jedem Chorus,
  mit einem kleinen Kettenglied daneben; ändert man eine, ändern sich alle. Beim ersten Mal erklärt ein kurzer Hinweis den
  Knopf. Für gezeichnete Striche gibt es das nicht.
- **Größen und Farben:** Im Menü „Aussehen“ öffnet „Größen und Farben …“ ein eigenes Fenster mit Vorschau. Titel, Angaben
  (Autor, Tonart, Takt, Tempo), Teil-Überschrift, Akkorde und Liedtext bekommen je eine eigene Größe und Farbe. Angaben,
  Teil-Überschrift und Akkorde lassen sich mit dem Auge ausblenden (Akkorde aus = „Nur Text“). Die Werte gelten für „Dieses
  Lied“ oder „Alle Lieder“; eigene Werte eines Lieds lassen sich entfernen oder für alle Lieder übernehmen. A−/A+ macht
  weiter alles zusammen größer oder kleiner. Größen und Farben gelten auf jedem Gerät des Kontos und in „Als PDF teilen“.
- **Eingekreiste Anmerkungen duplizieren und löschen:** Eine Auswahl mit dem Lasso hat jetzt oben rechts drei Punkte („⋯“).
  „Duplizieren“ legt eine Kopie daneben, die gleich ausgewählt ist und sich an ihre Stelle ziehen lässt. „Löschen“ nimmt nur
  das Eingekreiste weg. Beides lässt sich mit „Rückgängig“ zurücknehmen.
- **Notizen anderer im eigenen Layout:** „Notizen von …“ zeigt die Anmerkungen einer anderen Person in der eigenen Schrift,
  mit den eigenen Spalten und Größen – jede an ihrem Teil. „Zusammenführen“ und „Ersetzen“ setzen sie dort ins eigene Blatt;
  die eigene Ansicht bleibt, nur Version und Darstellung kommen mit. Hängen bei der anderen Person noch nicht alle
  Anmerkungen an ihrem Teil oder nutzt sie ein anderes Arrangement, erscheint wie bisher ihre Ansicht.

### Geändert (Musik-App)

- **„Als PDF teilen“** mit „Meine Anmerkungen“ zeigt Notizen und Striche dort, wo das Liedblatt sie zeigt – auch nach einer
  Änderung der Schrift und mit „bei jedem Chorus“ an jedem Chorus.
- **„Anmerkungen übernehmen“** setzt Striche zwischen „Nur Text“ und „Akkorde & Text“ derselben Version an ihren Teil, ihre
  Zeile und ihr Wort. Aus anderen Versionen und Dateien werden sie weiter eingepasst, ebenso ältere Striche, die noch nicht
  an ihrem Teil hängen.
- **Dunkles Liedblatt mit sichtbarem Rand:** Das Blatt ist jetzt fast schwarz, die Fläche darum etwas heller – man sieht, wo
  das Blatt endet, auch bei hochgeladenen PDFs. Teilen und Drucken bleiben hell.
- **Lasso beim Scrollen:** Es zählt nur noch, ob die eingekreisten Striche aufs Lied passen, nicht mehr der ganze gezogene
  Rahmen. Texte lassen sich überall ablegen. Der Hinweis „Hier wird nichts gespeichert“ verdeckt die Zielstelle nicht mehr.

### Behoben (Musik-App)

- **Lange Liedtitel** laufen nicht mehr über den Blattrand: Der Titel wird kleiner, bis er passt, sehr lange werden mit „…“
  gekürzt. Auch in der Lied-Leiste über dem Blatt wird ein langer Titel gekürzt.
- **Scrollen: kein Rücksprung nach „Anmerken beenden“:** Ein gerade gemalter oder verschobener Strich sprang kurz an seine
  alte Stelle zurück, bevor er an der neuen erschien.

### Behoben (Musik-App + Dienstplaner)

- **Transponieren mit E# und B#:** Akkorde mit diesen Tönen werden jetzt richtig verschoben. Vorher blieb der Grundton
  stehen, und als Basston wurde er falsch (aus `C#/E#` wurde einen Halbton höher `D/C` statt `D/F#`).

### Behoben (alle Apps)

- Fehlt in ChurchTools beim Speichern ein Recht, sagt die App das jetzt auch. Bisher stand dort „ChurchTools antwortet
  gerade nicht“. Das betrifft die Apps, die in ChurchTools laufen, nicht die Musik-App mit eigenem Server.

### Intern (Musik-App)

- **Notizen und Striche am Teil (OSN N1–N7):** Text-Notizen tragen einen `anker` (`TeilAnker`), Striche je Seite eine
  `strichLage` (Lage-Stempel, A4-Satzplan, Abdruck des Bildes). Gerechnet wird nur in `ui/lied/rollenAbbildung.ts` und
  `ui/lied/strichGruppen.ts`; der Server speichert beide Felder mit (Zod-Schema samt Compile-Wächter).
- **Lasso-Menü:** `LassoMenue` auf dem neuen Baustein `SchwebeMenue` (`ui/bedienung`); „Menü zu beim Scrollen“ steht nur
  noch einmal, in `useZuBeimScrollen`.
- **e2e:** Der Testserver bekommt mit `API_LIMIT_TEST` und `LOGIN_LIMIT_TEST` höhere Grenzen, in Produktion werden beide
  ignoriert. Der wackelige Test „Strich unter dem letzten Teil“ (#626) überspringt freigegebene Leinwände.

## [2.46.0] – 2026-12-21

### Geändert (Musik-App)

- „Scrollen“: Die gestrichelte blaue Linie, die nach einem Pedal-Tritt kurz die alte Unterkante des Bildschirms zeigte,
  ist weg – wo es weitergeht, zeigen jetzt Trennbalken und Markierung des Teils.
- Der blaue Strich links am letzten Teil eines Lieds reicht jetzt bis zum Ende des Liedblatts, über den CCLI-Hinweis und
  Notizen darunter hinweg bis zum nächsten Lied.
- Notenblatt-Editor: Steht die Liedansicht auf „Scrollen“, zeigt die Vorschau die Trennbalken wie beim Spielen – über
  jedem Teil und an jedem Pedal-Halt. So sieht man vor dem Speichern, wo ein Vers geteilt wird. Bei „Blättern“ bleibt die
  Vorschau, wie sie war.

### Neu (Musik-App)

- **Versionen direkt in der Liste umbenennen und löschen:** Im Lied-Menü unter Arrangement/Version hat jede eigene
  Version rechts ein „⋯“ mit „Umbenennen …“ und „Löschen …“ – auch, wenn gerade eine andere Version oder das Original
  gezeigt wird. Das Original hat keins. Die Zeile „„…“ löschen“ unter der Liste entfällt. Wird die gezeigte Version
  umbenannt, bleibt das Blatt auf ihr; wird sie gelöscht, zeigt es das Original.

### Intern (Musik-App)

- Eine Version ändern samt Mitnehmen von Aussehen und Anmerkungen steht jetzt an EINER Stelle
  (`versionAendernUndMitnehmen` in `services/versionUmbenannt.ts`) – für Editor, „Dateien verwalten“ und das neue „⋯“.
  Das Fenster „Version umbenennen“ ist dasselbe wie in „Dateien verwalten“ (`DateiUmbenennenFenster` mit `version`).

### Behoben (Musik-App)

- **Text-Anmerkungen mit der Maus:** Am PC ließ sich im Scroll-Modus kein Text auf das Liedblatt setzen – das Feld
  entstand und verschwand sofort wieder. Ein Klick mit dem Text-Werkzeug öffnet jetzt das Feld wie mit dem Finger.

### Neu (Musik-App)

- **Doppeltipp schließt das Lied:** Zweimal schnell in die Mitte des Liedblatts tippen führt zurück zum Ablauf bzw. zur
  Liederliste – in „Blättern“ und „Scrollen“. Einschalten unter Einstellungen › Während des Spielens (je Gerät, Vorgabe
  aus). Ist es an, blendet ein einfacher Tipp in die Mitte die Leisten einen Moment später (0,3 s) aus und ein; an den
  Rändern blättert ein Tipp weiter sofort. Beim Anmerken, mit zwei Fingern und mit dem Pedal ändert sich nichts. Wer
  das Lied dreimal innerhalb von 10 Minuten über „← Ablauf“ verlässt, bekommt einmal den Vorschlag, es einzuschalten.

### Neu (Musik-App)

- **Anmerkungen übernehmen:** Im Lied-Menü steht bei „Anzeige“ der Eintrag **„Anmerkungen übernehmen ›“**, sobald es
  zu einem Lied eigene Anmerkungen auf einer anderen Version, Darstellung (Akkorde & Text / Nur Text) oder einer
  hochgeladenen Datei (PDF, Bild) gibt. Man wählt die Quelle, sieht, welche Seite wohin geht, und übernimmt die
  Anmerkungen Seite für Seite auf das gezeigte Blatt; die Quelle bleibt unverändert. Hat das Blatt schon Anmerkungen,
  fragt die App „Dazulegen“ oder „Ersetzen“ – vorausgewählt ist Dazulegen. Mit „Rückgängig“ in der Meldung lässt sich
  das Übernehmen zurücknehmen; zurechtschieben geht mit dem Lasso. Anmerkungen von einer Datei werden aufs
  Akkordblatt eingepasst.
- **Nach „Ablauf ändern“ am Original** entsteht eine neue Version, die Anmerkungen bleiben am Original. Die Meldung
  danach bietet jetzt „Übernehmen …“ an und bleibt stehen, bis man „Übernehmen …“ oder „Schließen“ antippt.

### Intern (Musik-App)

- Der Team-Notizen-Import kopiert über denselben Baustein (`anmerkungenKopieren` in `services/annotations.ts`).

### Neu (Musik-App)

- Kapo-Seite (Bühne/OnSong, OS5): Im Lied-Menü öffnet die Kachel „Kapo“ eine eigene Seite. Der Bund wird mit − und +
  eingestellt (bis Bund 11, vorher 7), gilt für dieses Lied und wirkt sofort. Darunter für alle Lieder: **Akkord ohne
  Kapo** – Nicht zeigen · Dahinter · Davor, Schreibweise „F G“ oder „F (G)“, gleich groß oder kleiner und eine Farbe – mit
  Vorschau. So sieht, wer mit Kapo spielt, auch den klingenden Akkord der Band. Die Einstellung gilt auf allen Geräten.
- Mit Kapo nennt der Kopf des Liedblatts beides, etwa „Tonart G · Kapo 2 (F)“. „Als PDF teilen“ und Drucken zeigen
  dasselbe wie der Bildschirm.
- Eigene Farben: Neben den sieben festen Farben lassen sich bis zu sieben eigene über den Farbwähler anlegen („+“), ändern
  und entfernen. Sie gelten auf allen Geräten. Auf dem Blatt, auf dem sie gewählt wurden, erscheinen sie genau so; auf
  dem anderen (hell/dunkel) und im geteilten PDF werden sie nur so weit angepasst, dass man sie lesen kann.

### Geändert (Musik-App)

- Neues Lied-Menü (Bühne/OnSong, OS5): Ein Tipp auf das gewählte Lied zeigt oben drei Kacheln – Tonart, Kapo und
  Arrangement (mit Version) –, darunter den Ablauf als Kürzel, die Anzeige als eine Reihe (Akkorde & Text · Nur Text ·
  jede hochgeladene Datei) und unten „Als PDF teilen“ und „Bearbeiten ›“. Im Scroll-Modus springt ein Tipp auf ein
  Kürzel direkt zu diesem Teil. „Mehr ›“ öffnet die Seite Ablauf: „Auf meinem Blatt“ und – nur dort – „Ablauf
  ändern …“; ohne eigenen Ablauf stehen die Teile des Lieds und „Ablauf anlegen …“.
- „Tonart wählen“ ist unverändert; darunter steht neu „Einzelne Abschnitte“ › „Abschnitte transponieren“ (bisher ein
  eigener Punkt im Lied-Menü). Ein Teil wird weiterhin überall verschoben, wo er gesungen wird; für eine einzelne
  Stelle („letzter Chorus höher“) nennt das Fenster den Weg über einen eigenen Teil im Notenblatt.
- Die Einführung des Liedblatts erscheint einmal neu und erklärt das neue Lied-Menü.

### Behoben (Musik-App)

- **Vollbild in ChurchTools: Die Liste der Zuständigen geht wieder auf.** Ein Tipp auf die Kreise („TH · EN · +3“) rechts im Ablauf tat im Vollbild scheinbar nichts – die Liste öffnete sich, lag aber hinter der Vollbild-Fläche. Ebenso das Menü des Plus an einer Ablauf-Zeile und das Zieh-Bild beim Umsortieren.

### Geändert (Musik-App + Dienstplaner)

- **Tonart wählen statt eintippen:** Beim Bearbeiten und Anlegen eines Arrangements, bei „Neues Lied“ und in der
  Liedinfo des Notenblatt-Editors öffnet das Tonart-Feld jetzt dasselbe Fenster „Tonart wählen“ wie beim
  Transponieren – Dur und Moll als Knöpfe, die aktuelle Tonart markiert (auch in b-Schreibweise, „Bb“ wie „A#“).
  „Ohne Tonart“ leert das Feld. In der Liedinfo fragt der Editor nach der Wahl wie bisher, ob die Akkorde mitwandern.

### Geändert (Musik-App)

- **Eigener Ablauf je Lied:** Im Lied-Menü unter „Ablauf“ gilt die Wahl (Wie im Text / Mit Ablaufhinweis / Wie
  gesungen) jetzt nur für dieses Lied – ein Lied lässt sich wie gesungen zeigen, ein anderes wie im Text. Was in
  Einstellungen unter „Eigener Ablauf“ steht, ist die Vorgabe für alle Lieder ohne eigene Wahl; „Vorgabe“ im Lied-Menü
  stellt ein Lied wieder darauf zurück. Persönlich, auf allen eigenen Geräten. Bisher änderte die Wahl am Lied die
  Einstellung für alle Lieder.

### Neu (Musik-App)

- Dunkles Liedblatt (Bühne/OnSong, OS3): „Liedblatt: Hell · Dunkel · Wie die App“ unter Einstellungen → Darstellung und
  im Liedblatt unter „Aussehen“, je Gerät, Vorgabe „Hell“. „Dunkel“ zeigt das Blatt weiß auf Schwarz, auch die Fläche
  darum; das Logo steht ohne weißen Kasten da. Hochgeladene PDFs und Bilder werden umgekehrt, die Farben bleiben
  erkennbar. Anmerkungen werden hell gezeigt, gespeichert bleibt ihre Farbe. „Wie die App“ folgt dem Erscheinungsbild der
  App bzw. von ChurchTools. „Als PDF teilen“ und Drucken bleiben schwarz auf weiß.

### Neu (Musik-App)

- „Scrollen“ geht jetzt Teil für Teil (Bühne/OnSong, OS2): Über jedem Teil steht ein Trennbalken, der Teil oben hat links
  einen blauen Strich. Jeder Klick oder Tritt holt den nächsten Teil (oder das Stück nach `----`) nach oben, danach
  leuchtet er kurz auf. Passt ein Teil nicht aufs Bild, geht es an einer ganzen Zeile weiter – nichts wird übersprungen,
  keine Zeile angeschnitten.
- Sprungleiste am rechten Rand mit den Kürzeln der Teile des Lieds; ein Tipp springt hin, der Pfeil nach oben zum
  Liedanfang.
- Drei neue Einstellungen je Gerät unter „Während des Spielens“ und im Liedblatt unter „Aussehen“: „Nach dem Sprung
  aufleuchten“, „Sprungleiste am Rand“ und „Weiterschalten: Gleiten · Sofort“ („Sofort“ wirkt über Apple TV oft
  ruhiger).

### Geändert (Musik-App)

- Wer auf einem Gerät „Scrollen“ nutzt, sieht nach dem Update mehr Luft zwischen den Teilen und einmal eine kurze
  Einführung. Blättern und „Als PDF teilen“ bleiben, wie sie waren; Anmerkungen bleiben an ihrer Stelle.

### Behoben (Musik-App)

- **Liedansicht „Scrollen“: zweimal schnell treten = zwei Teile weiter.** Kam der zweite Tritt (Pedal, Klicker,
  Pfeiltaste oder der Pfeil in der Fußleiste), während das Blatt noch glitt, ging er bisher verloren. Jetzt rechnet
  jeder Tritt vom Ziel der laufenden Bewegung aus – vorwärts wie rückwärts. Außerdem setzte ein Neuaufbau der Seiten
  während eines Schritts die Stelle hart, und die Bewegung blieb mitten im Teil stehen (in der Demo beim Übergang ins
  nächste Lied gefunden); bei unveränderten Seiten läuft sie jetzt weiter.
- **Der letzte Teil des Ablaufs kommt oben an.** Unter dem Ende ist jetzt genau so viel Platz, dass auch ein kurzer
  letzter Teil an den oberen Rand rückt.
- **Hochgeladene PDFs halten am Anfang jeder Seite**, statt nur in ⅔-Schritten weiterzugehen.
- **`Flow:` ohne Klammern** (Schreibweise von OnSong) steht nicht mehr als Liedtext auf dem Blatt. Der Ablauf darin
  wird verstanden, auch in der Kurzform mit Leerzeichen (`Flow: V1 C V2 C`): erst der volle Name, dann das Kürzel
  („V1“ = „Vers 1“), dann das Kürzel ohne Nummer („C“ = der erste Chorus). Eine Nummer samt Buchstaben
  („C1a“) gilt als ein Kürzel, Groß-/Kleinschreibung zählt nicht – das OnSong-Handbuch regelt beides nicht, so ist es
  entschieden. Wird der Ablauf im Editor umgestellt, wird die Zeile zu `{flow: …}`; es entsteht keine zweite.

### Neu (Dienstplaner + Musik-App)

- **Filter mit „Alle“ und „Keine“:** Im Filter stehen unter den Häkchen jetzt überall die Kurzwege **„Alle“** und **„Keine“** – im Dienstplaner in **„Dienste“**, **„Planen“** (Kalender, Veranstaltungen, Gruppen) und **„Verfügbarkeit“**, in der Musik-App bei den Abwesenheiten. Wer nur einen Dienst sehen will, tippt „Keine“ und hakt ihn an. Ist alles ausgeblendet, sagt die Liste das, statt „keine Dienste“ oder „kein Termin“ zu melden.

### Behoben (alle Apps)

- **Langes Filter-Menü:** Es scrollt jetzt in sich und ragt nicht mehr unten aus dem Bild.

### Neu (Dienstplaner)

- **Predigtserie:** Die Predigtserie, die man seit Kurzem in der ChurchTools-App am Ablauf setzen kann, steht jetzt auch im Dienstplaner über dem Ablauf – in „Ablauf zeigen“ und im Termin-PDF ebenso. Wer den Ablauf bearbeiten darf, setzt, ändert oder entfernt sie im Bearbeiten über die Zeile „Predigtserie“. Am Ablauf ändert sich dabei sonst nichts. In „Planen“ steht die Serie kursiv mit Buch im Spaltenkopf jedes Termins und lässt sich im „Ablauf bearbeiten“ dort ändern.
- **Schloss im Ablauf-Kopf:** Ist ein Ablauf in ChurchTools abgeschlossen („Ablaufplan festlegen“), steht neben „Ablauf“ ein kleines Schloss – man sieht es schon vor dem Bearbeiten.

### Geändert (Musik-App + Dienstplaner)

- **Davor / Danach nennt die Zuständigen:** Auf der Seite eines Ablaufpunkts zeigen die Knöpfe „Davor“ und „Danach“ unter dem Titel jetzt auch, wer für den Nachbarpunkt zuständig ist – wie die Karte in der ChurchTools-App.

## [2.45.1] – 2026-12-14

### Behoben (Musik-App)

- Anmerken am Handy im Querformat: Die Werkzeugleiste ragte über Kopf- und Fußleiste hinaus, Farbe, Stift und die Aktionen ließen sich nicht mehr antippen. Ist die Fläche zu niedrig, legt sich die Leiste jetzt in mehrere Spalten (Handy quer: drei); Farben, Strichstärke und Text-Einstellungen klappen links neben der Leiste auf. Hochkant und am großen iPad bleibt alles wie gewohnt (#633).
- Im Fenster „Dateien“ wird „Akkordblatt (PDF) aus SongSelect holen …“ nur noch angeboten, wenn SongSelect für das Lied ein Akkordblatt hat – bei Liedern nur mit Liedtext fehlt der Eintrag, statt in eine Fehlermeldung zu führen (#1285).

## [2.45.0] – 2026-12-07

### Neu (Musik-App + Dienstplaner)

- **Ablauf abschließen und öffnen – ohne vorher „Bearbeiten“ zu tippen, in beiden Apps gleich.** Im Menü „⋯“ des Ablaufs steht als letzter Punkt „Ablauf abschließen …“ (mit derselben Rückfrage wie bisher). Ist der Ablauf abgeschlossen, steht an der Stelle von „Bearbeiten“ der Knopf „Öffnen“ – ein Tipp, ohne Rückfrage. Das Schloss am Titel bleibt. Nur wer den Ablauf bearbeiten darf, sieht Punkt und Knopf; alle anderen sehen nur das Schloss. In der Musik-App bleibt „Ablauf abschließen …“ zusätzlich im Menü des Bearbeitens. Klappt es nicht, erscheint eine Meldung in einem kleinen Fenster.

### Geändert (Dienstplaner)

- Der Hinweis bei einem abgeschlossenen Ablauf nennt jetzt „Öffnen“ in der Termin-Ansicht – nicht mehr den Umweg über ChurchTools oder die Musik-App.

### Geändert (Musik-App)

- Ein Blatt ganz ohne Akkorde, etwa der Liedtext aus SongSelect, steht jetzt so eng wie die Anzeige „Nur Text“: keine leeren Akkordzeilen mehr, die Teile heben sich klar ab. Blätter mit Akkorden bleiben unverändert (#1270).

### Intern

- `dompurify` (optional über `jspdf`) von 3.4.17 auf 3.5.1 angehoben – `npm audit` meldete am 04.12.2026 eine hohe Lücke (GHSA-qm7q-q8h9-jg8q, GHSA-hrxw-jjj6-2g2j) und hielt damit jeden PR auf.

### Behoben (Musik-App)

- **CCLI-Lizenzhinweis wird jetzt angezeigt** (#1267): Steht in einem Notenblatt `{footer: …}` – bei SongSelect-Blättern
  „For use solely with the SongSelect® Terms of Use …“ –, erscheint der Text klein unter der CCLI-Liednummer: auf dem
  Blatt (Blättern und Scrollen), in der Editor-Vorschau und im geteilten PDF. Bisher wurde die Zeile still übergangen;
  die SongSelect-Bedingungen (5.7) verlangen, Hinweise von CCLI nicht zu entfernen. Blätter ohne `{footer}` bleiben
  unverändert, und der Liedinhalt rückt nicht – Anmerkungen bleiben an ihrem Platz.

### Neu (Musik-App)

- **Notenblatt aus dem Liedtext von SongSelect** (#1262): Hat CCLI für ein Lied keine Akkorde, aber den Liedtext, entsteht trotzdem ein Notenblatt – nur mit Text, mit den Abschnitten (Vers, Chorus …) und dem Lizenzhinweis von CCLI; Akkorde lassen sich danach im Editor ergänzen. Bei **„Neues Lied“** aus SongSelect geschieht das automatisch wie bisher beim Notenblatt mit Akkorden; bei einem **bestehenden Arrangement ohne Notenblatt** heißt der Eintrag in „Dateien verwalten“ dann **„Liedtext aus SongSelect holen …“**. Welcher Eintrag erscheint, entscheiden allein die Angaben von SongSelect (Akkorde / Text vorhanden) – nie ein Fehler beim Abruf. Die dabei angelegten Dateien `.txt` und `.sng` werden gleich wieder entfernt, es bleibt nur das Notenblatt.

### Geändert (Musik-App)

- Hat SongSelect weder Akkorde noch Text, sondern nur ein PDF, verweist der Hinweis beim Anlegen jetzt auf das Akkordblatt unter „Dateien verwalten“ (statt „in ChurchTools hochladen“). In der Trefferliste steht bei Lieder mit Text und PDF, aber ohne Akkorde, „nur Text und Notenblatt (PDF)“.

### Behoben (Musik-App)

- Die Lied-Leiste über dem Blatt scrollt im Querformat auch das Lied der rechten Seite ganz ins Bild – auf der letzten Doppelseite steht das letzte Lied nicht mehr halb abgeschnitten da (#1260).

## [2.44.0] – 2026-12-03

### Neu (Musik-App)

- Akkordblatt (PDF) aus SongSelect holen: unter „Dateien verwalten“ den Knopf „Akkordblatt (PDF) aus SongSelect holen …“ – Tonart wählbar (vorbelegt mit der des Arrangements) und ein- oder zweispaltig; das PDF kommt zusätzlich, vorhandene Dateien bleiben, und eine schon vorhandene Datei gleichen Namens wird nicht doppelt geholt (#1223).

### Intern (Musik-App + Dienstplaner)

- Das Notenblatt aus SongSelect (auch beim Neuanlegen eines Liedes) wird über den neuen ChurchTools-Aufruf `POST …/files/ccli` statt über den veralteten Ajax-Aufruf `getCCLIChordPro` geholt; vorab wird geprüft, dass die CCLI-Nummer am Lied stimmt und die Tonart SongSelect bekannt ist, und bei einem Fehler wird nur die dabei angelegte Zwischendatei aufgeräumt. Fehler von ChurchTools (nicht lizenziert, CCLI neu verbinden, keine CCLI-Nummer, SongSelect antwortet nicht) kommen mit klarer Meldung an (#1239).

### Geändert (Musik-App + Dienstplaner)

- Die SongSelect-Suche nutzt die neue ChurchTools-Schnittstelle, zeigt bis zu 300 Treffer, „gemeinfrei" entfällt, weil CCLI es nicht mehr liefert (#1239).

### Intern (Musik-App + Dienstplaner + Protokolle)

- Ein einzelner Ablaufpunkt wird per `PATCH …/items/{id}` statt über das veraltete `PUT` gespeichert (Termin und Vorlage); nur die geänderten Felder gehen mit, Gruppen-Infos und Lied-Verknüpfung bleiben unberührt (#1239).

## [2.43.0] – 2026-12-02

### Behoben (Musik-App)

- **Leiste und Liedblatt zeigen nach einer Tonart-Änderung dieselbe Tonart** (#1240). Das Blatt wurde nur neu
  gezeichnet, wenn sich die Länge eines Textes änderte – eine neue Tonart des Arrangements oder ein Umschreiben von
  D nach C blieben unsichtbar, bis man „Transponieren“ antippte. Nach dem Umschreiben des Originals im Editor gilt
  außerdem wieder die Tonart des Arrangements statt einer früheren persönlichen Wahl.

### Geändert (Musik-App)

- **Tonart im Editor umstellen nimmt die Akkorde mit** (#1235): Wer in der Liedinfo die Tonart ändert, wird gefragt
  „Akkorde nach F transponieren?“. Mit „Transponieren“ stehen alle Akkorde und die Tonart-Zeile sofort in der neuen
  Tonart (rückgängig machbar), mit „Nur Tonart“ bleibt der Text, wie er ist. Nach dem Speichern zeigt das Liedblatt
  die Akkorde gleich in der neuen Tonart – beim Original wie bei eigenen Versionen.

### Intern

- Testfall TF-LIB-03: Handtest vom 02.12.2026 (`staging-main-4430e9d`) vermerkt – Escape im Notenblatt-Editor nach „Neues Lied“ verwirft nichts, aus dem Liederheft und aus „Lied verknüpfen“. Repo-`CLAUDE.md`: Regel „Der `ChordEditor` steht nie in oder über einem offenen `Sheet`“.

### Behoben (Musik-App + Dienstplaner)

- „Neues Lied“ › „Notenblatt schreiben/bearbeiten“: Escape im Editor schließt nicht mehr das ganze Fenster samt ungespeichertem Notenblatt-Text (aus „Lied verknüpfen“ wurde dabei bisher auch schon verknüpft). Solange der Editor offen ist, tritt das Fenster „Lied angelegt“ zurück – wie beim Notenblatt im Stammdaten-Fenster.

### Behoben (Musik-App)

- **„Notenblatt bearbeiten“ in den Stammdaten öffnet den Editor wieder sichtbar** (#1231). Er lag unter dem
  Stammdaten-Fenster, man hing darin fest. Solange der Editor offen ist, tritt das Fenster jetzt zurück; nach
  „Abbrechen“ ist es mit allen Eingaben wieder da. Scheitert das Laden des Notenblatts, sagt das Fenster es und bietet
  „Erneut versuchen“ (vorher geschah still nichts).
- **Eine neue Tonart steht sofort im offenen Ablauf** (#1231). Nach dem Ändern eines Arrangements oder des
  Notenblatts lädt die App den Ablauf neu – vorher erschien die neue Tonart erst nach Minuten.
- **Liedleiste oben:** Nummer, Titel, Tonart und Fassung stehen auf einer Grundlinie (#1231).

### Geändert (Musik-App)

- **Lied-Menü › Bearbeiten klarer** (#1231, Entwurf A): neuer Eintrag **„Notenblatt bearbeiten“** (Text des
  Liedes, das Original); „Im Editor öffnen“ heißt am Original **„Eigene Version anlegen“**, an einer Version
  **„Version bearbeiten“**; „Stammdaten …“ heißt **„Lied und Arrangements …“** (Name, Tonart, Autor, CCLI).

### Intern

- SongSelect-Doku: nachgesehen, dass ChurchTools nur Liedtext, Akkordblatt (PDF) und ChordPro aus SongSelect holt – keine Lead-/Vocal-Sheets; neuer Aufruf `files/ccli` beschrieben (#1223).

### Geändert (Musik-App)

- Der Kopf des Liedblatts hebt sich deutlicher ab: Titel, eine ruhige Zeile „Autor · Tonart · Takt · Tempo“ und der Ablauf stehen auf einem hellen Band im ChurchTools-Stil. Der Liedtext beginnt genau dort wie bisher – gezeichnete Anmerkungen bleiben an ihrer Stelle (#1221).

### Neu (Musik-App)

- **Einstellungen › Ablauf darstellen:** den Ablauf im Kopf „Dezent“ (ausgeschrieben), als „Kürzel“ (V · C · V · C², C² = zweimal Chorus) oder „Groß“ (dieselben Kürzel größer) – persönlich, auf allen eigenen Geräten. Keine Stufe verschiebt den Liedtext (#1221).

### Geändert (Musik-App)

- Hat ein Lied einen eigenen Ablauf, zeigt das Liedblatt die Teile jetzt standardmäßig wie im Text – ohne die Zeile „Ablauf: …“ und ohne ausgeschriebene Wiederholungen. In **Einstellungen › Eigener Ablauf** wählt jede Person für sich: **Wie im Text**, **Mit Ablaufhinweis** (oben „Ablauf: …“, die Teile bleiben je einmal wie im Text) oder **Wie gesungen** (Teile in Ablauf-Reihenfolge, Wiederholungen ausgeschrieben). Das gilt auf allen eigenen Geräten und für Bildschirm, „Als PDF teilen“ und das PDF des Termins. Anmerkungen, die auf einem umsortierten Blatt gezeichnet wurden, sitzen nur bei „Wie gesungen“ an der richtigen Stelle (#1216).

### Neu (Musik-App)

- Den Ablauf eines Lieds direkt am Liedblatt ändern: **Lied-Menü › Bearbeiten › Ablauf ändern** öffnet dieselben Kärtchen wie im Editor (ziehen, entfernen, Teil hinzufügen, „Wie im Text“) samt Hinweis, dass der Ablauf für alle gilt. Am Original entsteht dabei eine neue Version mit Namen, das Original bleibt unverändert. Nur für alle, die auch den Editor öffnen dürfen. Wie das eigene Blatt den Ablauf zeigt, wählt man im **Lied-Menü unter Anzeige › Ablauf** – wirkt sofort, auch ohne Bearbeiten-Recht (#1216).

### Neu (Musik-App + Dienstplaner)

- Der Ablauf zeigt, wie lange er insgesamt dauert: Unter dem letzten Punkt steht der graue Balken „Ende 11:03“ und darunter z. B. „Dauer 35 Min · mit Vorlauf 1 Std. 5 Min“ – in der Matrix, in der Termin-Ansicht und neu auch in der Musik-App, jeweils auch beim Bearbeiten. Gerechnet wird wie in der Zeile „Ende“ des geteilten PDFs: von „Beginn“ bis „Ende“, weggelassene Punkte zählen nicht.
- Im Dienstplaner steht die Dauer zusätzlich im Kopf des Termins („· Ende 11:03 Uhr · Dauer 35 Min“) und in der Vollbild-Anzeige („Ablauf zeigen“).

### Intern

- Manuelle Testfälle TF-KOPF-07 (Fenster unter dem Unschärfe-Band, Liedsuche ohne Tastatur, #1203) und TF-CHART-21 (Lieder und Werkzeuge in der Liedleiste getrennt, #1205).

### Behoben (Musik-App)

- **Tempo bei 6/8, 9/8 und 12/8:** Die Tempo-Zahl des Lieds gilt dort als gefühlter Schlag (punktiertes Viertel), so wie CCLI/SongSelect sie angeben. „Gewagte Liebe“ (6/8, 56) klickt in „Auto“ jetzt mit 56 ×/min statt „19 ×/min“, und Klick, Einzählen und Puls sind nicht mehr gesperrt. Wer die Achtel zählt, bekommt 168 ×/min. Alle anderen Taktarten bleiben unverändert; beim Mittippen wird der gespeicherte Wert entsprechend zurückgerechnet.
- Ist das Tempo zu langsam oder zu schnell zum Klicken, steht im Tempo-Menü jetzt der Hinweis „Zu langsam zum Klicken – andere Zählweise wählen“ statt nur grauer Knöpfe.

### Geändert (Musik-App)

- **Liedblatt am iPad und Rechner: Lieder und Werkzeuge lassen sich auseinanderhalten.** Zwischen der Liedleiste und den Werkzeugen steht jetzt eine senkrechte Trennlinie, und „Aussehen“, „Tempo“ und „Anmerken“ sitzen gemeinsam auf einer leicht abgesetzten Fläche. Die Knöpfe selbst bleiben still. Am Handy ändert sich nichts.
- **iPad hochkant: mehr Lieder in der Leiste.** In schmalen Fenstern (unter 1100 px) zeigt „Aussehen“ nur „Aa“ und „Notizen von …“ nur „Notizen“; der volle Name steht weiter im Tooltip und für Screenreader. Rechner und iPad quer behalten die vollen Namen.

### Behoben (alle Apps)

- Fenster beginnen am iPad und iPhone in der installierten App immer unterhalb des Unschärfe-Bands unter der Uhr – mit und ohne Tastatur. Bisher rückte ein Fenster bei geöffneter Tastatur (z. B. „Lied verknüpfen“) ganz nach oben, und sein Kopf war verschwommen.

### Geändert (Musik-App)

- Die Liedsuche („Lied verknüpfen“, „Neues Lied“) öffnet am iPad und Handy ohne Tastatur, sodass die ganze Liederliste zu sehen ist; die Tastatur erscheint erst beim Tippen ins Suchfeld. Am Rechner steht der Cursor wie bisher sofort im Feld.

### Intern

- Manuelle Testfälle TF-KOPF-05 (Kopf am iPad unter dem Unschärfe-Band, #1174) und TF-KOPF-06 (leere Datumsfelder unter iOS, #1182).

## [2.42.1] – 2026-11-27

### Doku (Protokolle)

- Stand in `docs/betrieb/PROTOKOLLE.md` und `CLAUDE.md` auf v1.8.1 (leere Datumsfelder unter iOS, #1182).

### Intern

- Gemessen: Seit dem App-Update vom 26.11.2026 kann man in der ChurchTools-App eine „Predigtserie“ setzen. Der
  Dienstplaner und die Musik-App löschen sie beim Speichern nicht – weder am Termin (Umsortieren, „Eventstart“
  verschieben) noch an Vorlagen (zusätzlich Umbenennen und Ersetzen). Sonde `server/scripts/probe-agenda-series.ts`
  (nur Test-Instanz), Feld `series` in `CtAgenda` beschrieben.

### Behoben (alle Apps)

- **Leere Datumsfelder am iPad und iPhone wieder normal hoch.** Ohne Datum klappten manche Felder zu einem flachen Strich zusammen – in der Musik-App „Von“ und „Bis“ im Liederheft, im Dienstplaner die Datumsfelder in den Fenstern „Abfrage“ und bei einer Person. Jetzt hat jedes leere Datumsfeld die Höhe einer Zeile; am Rechner ändert sich nichts.

### Geändert (Dienstplaner)

- **Mailtext passt zur Art der Abfrage:** In den Einstellungen zeigt „Erinnerungen → Text ändern“ bei einer Gruppe mit „Nur abwesend“ jetzt den passenden Standardtext („… an welchen Terminen du nicht kannst, und tippe auf „Fertig“.“) – auch gleich nach dem Umstellen der Art, noch vor dem Speichern. Wer den Text nie angefasst hat, behält so immer den Standard der gerade gewählten Art; nur die Art zählt als Änderung.

### Neu (Dienstplaner)

- **Einstellungen als eigene Seite:** Der Reiter „Einstellungen“ öffnet jetzt eine Seite statt eines Fensters. Oben stehen „Meine Anzeige“ (wirkt sofort) und „Live-Ansicht – für alle“, darunter für Planer „Verfügbarkeit & Erinnerungen“. Wer etwas ändert, sieht unten eine Leiste „1 Änderung nicht gespeichert“ mit „Verwerfen“ und „Speichern“; nach dem Speichern bleibt die Seite offen. Wer die Seite mit ungespeicherten Änderungen verlassen will – über einen anderen Reiter oder mit „Zurück“ im Browser –, wird vorher gefragt; auch beim Neuladen warnt der Browser.

### Neu (Dienstplaner)

- **Planen bei „Nur abwesend“ ohne Ja/Vielleicht:** Fragt eine Dienstgruppe nur nach Abwesenheiten, zeigt **Planen → Personen** in ihren Blöcken nur noch, wer abwesend ist – keine Ja/Vielleicht mehr und kein „Antworten nicht sichtbar“. Im Spaltenkopf zählt sie nicht mit; „Wer kann?“ und der Zauberstab zeigen die eine Liste wie früher. Früher gespeicherte Ja/Vielleicht sind nur ausgeblendet: Stellt man die Gruppe zurück auf „Ja · Vielleicht · Nein“, sind sie wieder da.

## [2.42.0] – 2026-11-26

### Behoben (Musik-App)

- iPad (installierte App): Der Kopf von Ablauf, Liedblatt und Editor steht jetzt unter dem milchigen Unschärfe-Band von iPadOS 26 und ist wieder scharf. Bisher galt dafür noch eine alte iPad-Ausnahme, die ihn direkt unter die Uhr setzte.

### Neu (Dienstplaner)

- **Abfrage bei „Nur abwesend“ mit „Fertig“:** Fragt deine Dienstgruppe nur nach Abwesenheiten, ist ein freier Termin keine Antwort. Die Karte auf dem Start sagt „Trag ein, wann du nicht kannst, und tippe auf „Fertig““, und die Mail ebenso. Die Karte und der Link in der Mail führen zu **Verfügbarkeit → Abwesenheiten**; dort steht über der Liste ein Band mit dem Knopf **„Fertig“**. Danach wird das Band grün („Danke! An allen anderen Terminen im Zeitraum kannst du. Ändern geht jederzeit.“); wer später noch Häkchen setzt, bleibt fertig. Bei vorgemerkten Häkchen steht „erst speichern“.
- **Wer fertig ist, bekommt keine Erinnerung mehr:** Nach „Fertig“ trägt sich die Person aus der Hilfsgruppe aus. Fertig ist auch, wer an allen Terminen der Abfrage abwesend ist. Der Stand im Fenster „Abfrage“, das Eintragen beim Start, der Abgleich und „Erinnern“ rechnen für „Nur abwesend“ genauso (Ja/Vielleicht zählen dort nicht).

- **„Einrichten …“ legt auch die Ablage „Antworten <Gruppe>“ an:** Das Fenster sagt vorher, ob sie angelegt wird oder schon da ist, und meldet sie nachher nachgelesen. Eine Abfrage bei „Nur abwesend“ startet nur, wenn die Ablage bereit ist – sonst steht da: „Für <Gruppe> fehlt die Ablage „Antworten <Gruppe>“ – erst „Einrichten …“ in den Einstellungen.“

### Intern (Dienstplaner)

- „Hat geantwortet“ liegt im eigenen Wert der Antworten-Ablage der Dienstgruppe (Feld `fertig`: Abfrage-ID → Zeitpunkt, kein „Ja“); alte Werte ohne das Feld bleiben lesbar, Speichern der Antworten und „Vertretung suchen“ erhalten es. „Offen“ je Art steht an einer Stelle (`beantwortetNach`).

### Geändert (Dienstplaner)

- **„Verfügbarkeit“ ist aufgeräumt:** Unter den Reitern steht eine Werkzeugzeile. Links wählst du **„Abwesenheiten | Zusagen“** – den Umschalter gibt es nur, wenn mindestens eine deiner Dienstgruppen nach Zusagen fragt, sonst siehst du direkt die Abwesenheiten. Beim Öffnen steht **„Abwesenheiten“**; über eine Abfrage einer Gruppe mit Zusagen (Karte, Mail) öffnet **„Zusagen“**.
- **Abwesenheiten:** alle Termine mit dem Haken „Abwesend“. Oben steht die Karte **„Deine Zeiträume“** (Urlaub, ganze Tage – ein Tipp ändert den Eintrag). „Termine | Einträge“ gibt es hier nicht mehr; die volle Liste liegt im **⋯ unter „Alle Einträge …“**.
- **Zusagen:** Ja · Vielleicht · Nein – nur an Terminen, an denen deine Dienstgruppe mit Zusagen Dienste hat, die Gruppe als kleines Schild. „Nein“ ist dieselbe Abwesenheit wie im anderen Teil. Gruppen mit „Nur abwesend“ fragen die Abfrage dazu erst in einem späteren Schritt anders.

### Doku (Protokolle)

- Stand in `docs/betrieb/PROTOKOLLE.md` und `CLAUDE.md` auf v1.8.0 („Im Auftrag von“ und „Bild“ im Termin-Fenster, Vorlagen-Events, gelöschte Termine im Reiter „Termine“; #1165, #1167, #1168, #1170).

### Neu (Protokolle)

- „In Kalender eintragen“ hat jetzt auch **„Im Auftrag von“**: Du tippst einen Namen, darunter erscheinen Vorschläge, ein Klick wählt die Person – wie im ChurchTools-Dialog „Termin erstellen“. Wichtig: Wer „im Auftrag“ einlädt, ist der Einlader der Besprechungsanfrage – dann bekommst auch du selbst eine Mail, und das Fenster sagt es vor dem Speichern. Kommt die Person aus einer Termin-Vorlage, steht ihr Name im Feld.
- Neu im selben Fenster: **„Bild“**. „+ Hinzufügen“ öffnet die Dateiwahl, eine kleine Vorschau zeigt das Bild, ✕ entfernt es. Es wird nach dem Anlegen hochgeladen und gilt für die ganze Serie. Kommt es nicht am Termin an, bleibt der Termin bestehen, und das Fenster sagt, dass du das Bild in ChurchTools nachtragen musst.

### Intern (alle Apps)

- Der Baustein „Personensuche“ hat eine zweite Bedienart „beim Tippen“ (`beimTippen`): ohne Suchknopf, entprellt, mit Tastatur. Eine späte Antwort auf einen kürzeren Suchtext überschreibt die Treffer des längeren nie mehr – auch nicht in der Bedienart mit Knopf.

### Neu (Dienstplaner)

- In den Einstellungen legen Planer je Dienstgruppe fest, wie die Verfügbarkeit gefragt wird: **Ja · Vielleicht · Nein** (wie bisher, für alle Gruppen voreingestellt) oder **Nur abwesend** (jede Person hakt nur an, wann sie nicht kann; alle anderen Termine gelten als „kann“). Die Wahl steht oben im Abschnitt, der jetzt „Verfügbarkeit & Erinnerungen“ heißt, wird mit dem einen „Speichern“ gespeichert und gilt sofort. Die Verfügbarkeit selbst, die Abfrage und das Planen richten sich erst in den nächsten Schritten danach.

### Behoben (Protokolle)

- Reiter „Termine“: Ein Termin, der in ChurchTools inzwischen gelöscht wurde, steht nicht mehr unter „Im Kalender“ mit einem Link ins Leere, sondern wieder oben unter „Noch nicht im Kalender“ mit dem Hinweis „in ChurchTools gelöscht“ und kann neu eingetragen werden.

### Behoben (Protokolle)

- **Termin-Vorlagen mit Events:** Eine in ChurchTools gespeicherte Vorlage mit Eventvorlage setzt diese jetzt beim Anwenden in alle Zeilen des Reiters „Events“. Vorher blieb die Auswahl leer, weil ChurchTools das Feld anders nennt als vermutet (gemessen: `events: [{eventTemplate: "0"}]`). „Als Vorlage speichern“ schreibt die Eventvorlage jetzt im selben Format mit.
- **Vorlage mit „Im Auftrag von“:** Hat eine ChurchTools-Vorlage „Im Auftrag von“ gesetzt, ist diese Person der Einlader der Besprechungsanfrage, und auch du bekommst eine Mail. Der Fuß des Fensters sagt das jetzt („Die Einladung geht sofort per Mail an 1 Person.“), statt „Es werden keine Einladungen verschickt“.

### Intern (Anmeldungen + Organigramm)

- Die Personensuche (Feld, „Suchen“, Treffer zum Antippen) ist ein gemeinsamer Baustein `ui/bedienung/PersonenSuche` mit `usePersonenSuche`. „Anmeldung von Hand“, die Vertrauenspersonen bei den Nachweisen und „Person aufnehmen“ im Organigramm nutzen ihn, jede Stelle mit ihrem bisherigen Aussehen. Er ist die Grundlage für „Im Auftrag von“ in den Protokollen. Bei weniger als zwei Zeichen löst Enter keine Suche mehr aus.

### Geändert (Dienstplaner)

- Der Reiter „Wann kann ich?“ heißt jetzt „Verfügbarkeit“. Die Adresse bleibt gleich, und auch die Texte und Hilfen nennen den neuen Namen.

### Behoben (Dienstplaner)

- **Zähler direkt nach dem Start:** Nach „Abfrage starten“ stand oben „7 Personen bekommen Erinnerungen“ und unten „1 Person bekommt noch Erinnerungen“. Der Abgleich beim Öffnen las die Hilfsgruppe, während der Start noch Personen eintrug. Nach einem Start in diesem Fenster läuft kein Abgleich daneben; unten steht dieselbe Zahl wie oben. Beim erneuten Öffnen gleicht der Stand wie bisher ab.
- **Das Fenster „Abfrage“ wählt die richtige Dienstgruppe vor:** Hat eine der Dienstgruppen eine laufende Abfrage, ist die erste davon gewählt – nicht mehr immer die erste der Liste.

### Geändert (Dienstplaner)

- Das Band in „Wann kann ich?“ sagt bei nichts Offenem „· alles eingetragen“ statt „noch 0 von 4 offen“.
- Die Erinnerungs-Mails kommen von ChurchTools' Standard-Absender (`noreply@churchtools.de`), nicht von der Person, die die Abfrage startet: ChurchTools übernimmt den Absender im Schritt „E-Mail senden“ nicht (gemessen). Dokumentation und Testfälle sagen das jetzt ehrlich.

### Intern (Dienstplaner)

- Die Pfade zur Hilfsgruppe (`mitgliederPfad`, `routinenPfad`) stehen nur noch in `einrichtenAbfragen.ts`; `abfrageAutomatikLauf.ts` nimmt sie von dort.

### Intern (Anmeldungen)

- Beim Anlegen eines Termins geht der Ort jetzt als `address.name` an ChurchTools statt als veralteter Alias `meetingAt`. Beim Lesen wird `meetingAt` weiter angenommen, `name` hat Vorrang (#1161).

### Neu (Dienstplaner)

- **Abfragen erinnern automatisch:** Ist eine Dienstgruppe in ChurchTools eingerichtet, setzt der Start einer Abfrage die Routine in Gang – ChurchTools verschickt die Erinnerungen selbst (gegen 0:15 Uhr, auch wenn niemand den Dienstplaner öffnet), an alle, die dann noch offen sind. Beim Start trägt der Dienstplaner die Offenen in die Hilfsgruppe ein und sagt, wer eingetragen ist und wer fehlt („Fehlende nachtragen“ am Starttag); steht noch jemand von einer früheren Abfrage in der Gruppe, startet nichts („Gruppe leeren“). Ohne Einrichtung oder ohne Recht an der Hilfsgruppe startet die Abfrage wie bisher, mit ehrlichem Hinweis.
- **Austragen beim Antworten:** Wer alles beantwortet hat, trägt sich nach dem Speichern oder beim Laden der Startseite selbst aus der Hilfsgruppe aus – dann kommt keine Erinnerung mehr. Beim Öffnen des Stands trägt der Dienstplaner außerdem alle aus, die inzwischen geantwortet haben, eingeteilt oder pausiert sind (nie ein). „Abfrage beenden“ trägt erst alle aus.
- **Planer werden wie alle erinnert:** Das Einrichten macht Planer nicht mehr zu Leitern der Hilfsgruppe, sondern gibt ihnen zwei Rechte nur für diese Gruppe („Gruppe inkl. ihrer Gruppenmitglieder sehen“ und „Gruppenmitgliedschaften einer Gruppe bearbeiten“). Das Fenster nennt vorher die Planer und die zwei Rechte; „Leiter nachtragen“ heißt jetzt „Rechte nachtragen“.

### Geändert (Dienstplaner)

- „Nächste Erinnerung“ auf der Startseite zählt bei laufender Abfrage erst ab morgen (die von heute ist schon raus). Eine Planänderung während einer laufenden Abfrage gilt erst für die nächste – ein leiser Satz in den Einstellungen sagt es.

### Doku (Protokolle)

- Stand in `docs/betrieb/PROTOKOLLE.md` und `CLAUDE.md` auf v1.7.1 (Reiter „Termine“ ohne doppelte Abrufe, #1158).

### Behoben (Protokolle)

- **Reiter „Termine“ (und Start, To-Dos, Suche) fragt ChurchTools weniger:** Gruppen, die denselben Kalender nutzen, lasen beim Laden
  dieselben Termine, Besprechungsanfragen, Kategorien und Protokolle je Gruppe noch einmal – live am 25.11.2026 im Reiter „Termine“
  95 Abrufe, 52 davon doppelt (bis zu 5× dieselbe Adresse). Jetzt fragt ein Ladevorgang jede Adresse nur einmal. Wer die Erweiterung
  direkt auf „Termine“ öffnet, bekommt die To-Dos für den Hinweis auf fällige To-Dos aus derselben Übersicht statt aus einem eigenen Abruf.

### Intern (Protokolle)

- `einmalLesen()` in `protokolle/src/lesen.ts`: ein Leser je Ladevorgang auf Basis von `merkeVersprechen` (kein neuer Speicher);
  `ladeUebersicht` reicht ihn über alle Gruppen an `ladeSitzungen`, `andereImKalender`, `termineMitAnfrage`, `treffenLesen`,
  `anfragenLesen` und `terminLaden` (`Leser`, Vorgabe weiter `ctDaten`). Bewusst nicht seitenweit: Nach „Eintragen“ oder „Erneut
  versuchen“ wird frisch gelesen. Der Nachbau zählt jetzt auch volle Adressen mit Abfrage (`adressen`); `lesenEinmal.test.ts` prüft
  „keine Adresse doppelt“ (im Nachbau mit drei Gruppen im selben Kalender vorher 30 Abrufe auf 15 Adressen, jetzt 15).
- Bleibt bewusst: Die Gruppentreffen einer Gruppe werden für die eigene Liste ab heute und für den Abgleich „anderer Gruppen im
  selben Kalender“ ab gestern gelesen – zwei verschiedene Adressen.

### Neu (Dienstplaner)

- **Erinnerungen in ChurchTools einrichten:** Im Fenster „Einstellungen“ zeigt der Kasten „In ChurchTools“, ob die Erinnerungen einer Dienstgruppe dort eingerichtet sind. Admins („Berechtigungen verwalten“) richten sie mit „Einrichten …“ ein: Das Fenster sagt vorher, was angelegt wird – eine Hilfsgruppe „Dienstplaner: Antwort fehlt – <Dienstgruppe>“ im Gruppentyp „Dienstplaner“ mit einer Routine, und alle Planer der Dienstgruppe werden Leiter der Gruppe – und zeigt danach, was in ChurchTools nachgelesen dasteht. Wiederholbar: es wird nur ergänzt, was fehlt; nichts wird gelöscht. Der Start einer Abfrage verschickt noch nichts selbst (folgt).

### Neu (Dienstplaner)

- **Erinnerungsplan je Dienstgruppe in den Einstellungen:** Im Fenster „Einstellungen“ gibt es für Planer den Abschnitt „Abfragen – Erinnerungen“. Je Dienstgruppe, die man planen darf, stellt man frei ein, wann erinnert wird (beim Öffnen, so viele Tage vor der Frist, am Tag der Frist, nach der Frist alle n Tage höchstens m-mal), dazu Betreff und Text der Mail mit den Platzhaltern `{zeitraum}`, `{frist}`, `{gruppe}` und `{vorname}`. Eine kleine Vorschau zeigt, an welchen Tagen die Erinnerungen kämen. Das eine „Speichern“ schreibt nur, was sich geändert hat. Verschickt wird automatisch erst, wenn die Erinnerungen in ChurchTools eingerichtet sind (folgt).

### Doku (Protokolle)

- Stand in `docs/betrieb/PROTOKOLLE.md` und `CLAUDE.md` auf v1.7.0 (W15-3 Events, W15-4 Besprechungsanfragen, W15-5 Anmeldung, W16-Folgekorrekturen #1145/#1146/#1148); Handtest TF-PROT-32 mit test-25.11 in der Test-Instanz bestanden (ein TEST-Termin mit Events, Saal, eigener Besprechungsanfrage und Anmeldung – alles in ChurchTools angekommen, beim Löschen mit abgeräumt, keine Mail).

### Neu (Dienstplaner)

- **Laufende Abfrage auf der Startseite und in „Wann kann ich?“.** Wer in einer Dienstgruppe mit laufender Abfrage ist, sieht auf Start direkt unter „Als Nächstes“ die Karte „Wann kannst du im Februar und März?“ – blau mit der Frist, nach der Frist rot („Frist vorbei“) –, dazu wie viele Termine noch offen sind. „Jetzt eintragen“ öffnet „Wann kann ich?“ mit genau dem Zeitraum der Abfrage; darüber steht ein schmales Band („noch 7 von 9 offen“, „Alle Termine zeigen“), das sich nach dem Speichern aktualisiert. Offen ist ein Termin, solange weder eine Antwort noch eine Abwesenheit noch eine Einteilung in dieser Dienstgruppe da ist. Ist nichts mehr offen, verschwindet die Karte. Planer sehen in der Karte „Planen“ je laufender Abfrage eine Zeile mit der nächsten Erinnerung; ein Tipp öffnet den Stand.

### Neu (Protokolle)

- **Anmeldung beim Eintragen in den Kalender (W15-5).** Im Fenster „In Kalender eintragen“ gibt es – wie im ChurchTools-Dialog „Termin erstellen“ – den Reiter **„Anmeldung“** zwischen
  „Besprechungsanfragen“ und „Events“ (am Handy in der Auswahl „Bereich“). Er erscheint, wenn du in mindestens einem Gruppentyp Gruppen anlegen darfst. Ein Schalter **„Gruppen für Anmeldung erstellen“**
  (bei einem Einzeltermin „Gruppe für Anmeldung erstellen“, aus ist die Vorgabe) öffnet **Gruppentyp** (nur deine erlaubten Typen, „Kleingruppe“ vorgewählt), **Tage im Voraus** (14), **Gruppe als
  Kopiervorlage** (nur Gruppen des gewählten Typs – ein Typwechsel leert sie) und **Tage nach dem Termin bis zum Beenden**. Darunter zeigt die Vorschau, welche Gruppen ChurchTools direkt erstellt und mit dem
  Kalender verknüpft – ein Eintrag je Einzeltermin zwischen heute und „heute + Tage im Voraus“.
- **ChurchTools legt die Gruppen sofort an – das Fenster sagt es vorher:** Im Fuß steht „Beim Speichern legt ChurchTools sofort N Gruppen an.“ Die Anmeldung geht nur mit, wenn der Reiter da ist, der Schalter an ist, ein
  erlaubter Gruppentyp gewählt ist und nicht „Nur verknüpfen“ gilt. Wird der Termin gelöscht, gehen seine Gruppen mit (in ChurchTools gemessen).
- **Ehrlich nachgelesen:** Nach dem Speichern prüft die Erweiterung, dass die Anmeldung am Termin steht und dass zu jedem angekündigten Einzeltermin eine Gruppe „<Titel> – TT.MM.JJJJ, HH:MM“ da ist. Fehlt etwas, bleibt der
  Termin stehen, der Vermerk im Protokoll entsteht trotzdem, und das Fenster nennt es (zusammen mit Buchungen, Events und Anfragen in **einer** Meldung; „Fertig“ schließt es). Ließ sich das Nachlesen nicht erledigen, steht das
  ausdrücklich da – nicht als „fehlt“. Es wird nie etwas gelöscht.
- **Termin-Vorlagen mit Anmeldung:** Eine Vorlage mit Gruppentyp schaltet den Schalter an und füllt Typ, Tage, Kopiervorlage und Beenden (nur mit erlaubtem Typ); „Als Vorlage speichern“ schreibt dieselben Felder, wenn der Schalter an ist.

### Intern (Protokolle)

- Regeln `shared/protokolle/terminAnmeldung.ts` (Vorgaben, `anmeldungTermine` = **eine** Rechnung für Vorschau, Fuß und Nachlesen, Rumpf `signup`, Hinweise), Recht `shared/ct/gruppenTypRechte.ts`
  (`churchdb` „create groups of grouptype“), Lesen/Nachlesen `protokolle/src/anmeldungLesen.ts` (Gruppentypen, Gruppen eines Typs über `ctAlleSeiten`), Oberfläche `TerminAnmeldung.tsx`; `Eintrag.anmeldung`,
  `TerminVorlage.anmeldung…`, `terminLegen` liefert `anmeldung`. Testnachbau und `?demo` legen die Gruppen wie ChurchTools an (drei Gruppentypen, einer nicht erlaubt).
- Der Schalter mit Beschriftung ist jetzt ein Baustein (`TerminSchalter.tsx`, vorher in `TerminAnfragen.tsx`), der Satz vor dem Speichern „ChurchTools tut es sofort“ ebenso (`SofortHinweis` in `EinladungHinweis.tsx`).

### Neu (Dienstplaner)

- **Abfrage mit Frist starten und ihren Stand sehen.** In Planen gibt es im ⋯-Menü neben „Erinnern“ den Punkt „Abfrage …“. Planer wählen Dienstgruppe, Zeitraum, Frist und wann die Abfrage öffnet; darunter steht „Was passiert wann“ mit den Zahlen von heute (wer fehlt noch, wer pausiert, wer ist fertig). Läuft für die Dienstgruppe schon eine Abfrage, zeigt das Fenster ihren Stand: noch offen, fertig, pausiert, dazu die Zeitleiste. „Abfrage beenden“ fragt vorher nach. Automatische Erinnerungen gibt es noch nicht – bis dahin bleibt „Erinnern“.

### Intern (Dienstplaner)

- **Abfragen mit Frist – der Kern, noch ohne Oberfläche** (R-1). Je Dienstgruppe gibt es ein eigenes Dokument in der Kategorie „Einstellungen“ (Betriebsart und andere Dienstgruppen bleiben unberührt) mit Abfragen und Erinnerungsplan. `erinnerungsTage` ist die eine Stelle für „Was passiert wann“ (nur Tage ab heute, vor dem Öffnen und ab Beginn des Zeitraums entfallen). „Offen“ ist jetzt eine Regel (`offeneTermine`), die „Erinnern“ benutzt und die Startseite später mitbenutzt – ohne Änderung am Verhalten von „Erinnern“.

### Neu (Protokolle)

- **Besprechungsanfragen beim Eintragen in den Kalender (W15-4).** Im Fenster „In Kalender eintragen“ gibt es – wie im ChurchTools-Dialog „Termin erstellen“ – den Reiter **„Besprechungsanfragen“** zwischen
  „Kalender“ und „Events“, **aber nur, wenn der gewählte Kalender ein Gruppenkalender ist** (beim Gemeindekalender fehlt er, wie in ChurchTools). Ein Schalter **„Besprechungsanfrage erstellen“** (aus ist die
  Vorgabe) schaltet das Suchfeld **„Nach Name oder Gruppe suchen …“** und die Tabelle **Name (mit Gruppe) | Status** frei; **du** bist vorgewählt und nicht abwählbar, jede Person steht nur einmal da, „alle“
  wählt die angezeigten. Wiederholungstermine werden als Serie angefragt.
- **Die Mail kommt sofort – das Fenster sagt es vorher:** Statt „Es werden keine Einladungen verschickt.“ steht im Fuß „Die Einladung geht **sofort** per Mail an N Personen.“ (du selbst bekommst keine). Anfragen
  gehen nur mit, wenn der Reiter da ist, der Schalter an ist und nicht „Nur verknüpfen“ gilt. **Wechselst du den Kalender, ist die Auswahl geleert** – nichts wird versehentlich aus einem anderen Kalender mitgeschickt.
  Termin-Vorlagen kennen keine Besprechungsanfragen und übernehmen oder speichern nichts davon.
- **Ehrlich nachgelesen:** Nach dem Speichern liest die Erweiterung die Anfragen des neuen Termins nach. Fehlt eine Person, bleibt der Termin stehen, der Vermerk im Protokoll entsteht trotzdem, und das Fenster nennt
  die Person (zusammen mit fehlenden Buchungen oder Events in **einer** Meldung; „Fertig“ schließt es). Ließ sich das Nachlesen nicht erledigen, steht das ausdrücklich da – nicht als „fehlt“.
- **Kein zweiter Termin nach unklarer Antwort:** Antwortet ChurchTools beim Anlegen nicht eindeutig und der Termin ist nicht auffindbar, bleibt „Speichern“ gesperrt, bis die Prüfung „steht schon da?“ neu gelaufen
  ist. Findet sie den Termin, heißt der Knopf „Verknüpfen“ – es entsteht weder ein zweiter Termin noch eine zweite Mail. (Das gilt jetzt auch für Termine ohne Einladung.)

### Intern (Protokolle)

- **Die Regel „ich bekomme keine Mail“ steht jetzt an einer Stelle:** `shared/protokolle/einladungsmail.ts` (`mailsAnAndere`) – benutzt von „Nächste Sitzung festlegen“, „Sitzung bearbeiten“ (auch Serie und Absagen),
  „Protokoll löschen“ und dem neuen Reiter. Der Satz „Die Einladung geht sofort per Mail an N Personen.“ ist der Baustein `EinladungHinweis.tsx`.
- Regeln `shared/protokolle/besprechungsanfrage.ts` (`kandidatenAus` entdoppelt nach Personen-ID, `kandidatenFiltern`, `angefragte`, `anfrageHinweis`), Lesen/Nachlesen `protokolle/src/besprechungsanfragen.ts`
  (`ladeKandidaten`, `anfragenNachlesen`), Oberfläche `TerminAnfragen.tsx`; `KalenderEintrag.gruppe`, `terminLegen({ eingeladen })` liefert `anfragen`. Testnachbau (mit Mail-Protokoll beim Anlegen) und `?demo`
  kennen Gruppenkalender, Kandidaten und Anfragen.
- **Am Handy eine Auswahl „Bereich“ statt der Reiter.** Vier Reiter (bald fünf) passten nicht in die Breite, der Rest war nur durch seitliches Wischen zu finden. Am Handy steht oben
  jetzt eine Auswahl **„Bereich“** (Kalender, Besprechungsanfragen, Events, Ressourcen) – wie dort schon die Termin-Vorlagen; am PC bleiben die Reiter wie in ChurchTools.

### Neu (Protokolle)

- **Events anlegen beim Eintragen in den Kalender (W15-3).** Im Fenster „In Kalender eintragen“ gibt es jetzt – wie im ChurchTools-Dialog „Termin erstellen“ – den Reiter **„Events“** zwischen „Kalender“
  und „Ressourcen“ (nur, wenn du in ChurchTools im **gewählten Kalender** Events anlegen darfst – wechselst du den Kalender, kommt der Reiter oder geht). Die Tabelle **Event-Datum | Eventvorlage** hat
  **eine Zeile je Einzeltermin der Reihe** (Datum und Uhrzeit untereinander, ganztägig nur das Datum; ohne Wiederholung genau eine Zeile, höchstens 200 – dann steht der Hinweis „Es werden nur die ersten
  200 Termine gezeigt“) und je Zeile eine Auswahl der **Eventvorlagen** (leer = für diesen Termin kein Event; auch die Vorlage „Standard“ funktioniert). Wählst du bei mehreren Zeilen eine Vorlage, fragt das
  Fenster wie ChurchTools: **„Soll die Vorlage für alle Termine übernommen werden?“** – Bestätigen setzt sie in allen Zeilen, Abbrechen nur in dieser. Am Handy wird jede Zeile zur Karte.
- **Ausnahmen, weitere Termine, Bis und Wiederholungsart** wirken auf die Zeilen: Die Erweiterung rechnet die Einzeltermine selbst aus (täglich, wöchentlich, monatlich nach Datum und nach Wochentag,
  jährlich, manuell – wie ChurchTools: gibt es den 31. oder 29.02. nicht, rutscht der Termin in den Folgemonat, und es geht von dort weiter) und schickt für jedes Event den **genauen Beginn** des Einzeltermins mit, auch über die Zeitumstellung hinweg.
- **Ehrlich nachgelesen:** Nach dem Speichern liest die Erweiterung die Events nach. Fehlt eines, bleibt der Termin stehen, der Vermerk im Protokoll entsteht trotzdem, und das Fenster nennt die Termine,
  für die du das Event in ChurchTools anlegen musst („Fertig“ schließt es). Fehlen Buchung und Event, steht beides in **einer** Meldung. Ließ sich das Nachlesen nicht erledigen, steht das
  ausdrücklich da – nicht als „fehlt“.
- Bei **„Nur verknüpfen“** werden keine Events angelegt – der Reiter sagt es und ist gesperrt. Termin-Vorlagen, die erkennbar eine Eventvorlage nennen, setzen sie in alle Zeilen; ihr Format ist noch
  nicht gemessen, ohne erkennbare Angabe bleibt alles leer. „Als Vorlage speichern“ schreibt keine Events.

### Intern (Protokolle)

- Regeln ohne Oberfläche: `shared/protokolle/terminReihe.ts` (`einzeltermine`: die Einzeltermine einer Reihe, Obergrenze 200; `einzelterminBeginn`: exakter UTC-Beginn je Tag), `terminEvents.ts`
  (`eventVorlagenAus`, `eventsFuer`, `vorlageFuerAlle`/`vorlageFuerZeile`, `eventHinweis`, `hinweiseZusammen` – die eine Stelle für „fehlt/unklar“-Hinweise von Buchungen und Events), Recht
  `shared/ct/eventRechte.ts` (`churchservice` „edit events“, über `start.ts` bis ins Fenster). `Eintrag.events` (Tag → Eventvorlage, **0 ist gültig**); `TerminVorlage.eventVorlage`;
  `terminRumpf` schreibt `events: [{startDate, eventTemplateId}]`. Lesen/Nachlesen `protokolle/src/eventsLesen.ts` (`ladeEventVorlagen`, `eventsNachlesen`), `terminLegen` liefert `events`.
  Oberfläche `TerminEvents.tsx`. Testnachbau und `?demo` kennen Eventvorlagen und Events.

### Behoben (Gebetsabend + Organigramm + Website + Protokolle)

- **Fehlendes Recht nennt nicht mehr eine falsche Regel:** Wenn ChurchTools etwas verweigerte, wofür die Erweiterung
  keinen eigenen Hinweis hat (z. B. einen Termin lesen), stand dort immer derselbe Satz – etwa „Den Gebetsabend
  einrichten und starten darf die Technik“ oder „Protokolle sehen die Rollen, die ein Admin … freigegeben hat“. Jetzt
  steht dort allgemein, wen man fragt. Einrichten, Starten, Gruppen ändern und Bearbeiten behalten ihre eigenen
  Hinweise.
- **Protokolle:** Wer ein Protokoll löscht, dessen Gruppentreffen man in ChurchTools nicht löschen darf, liest als Grund
  jetzt „Dir fehlt in ChurchTools das Recht, Gruppentreffen zu pflegen“ statt „Protokolle sehen die Rollen …“.

### Behoben (Protokolle)

- **Ein Termin-Baustein, der aus dem Protokoll entfernt wird, hinterlässt keinen unvermerkten Stand mehr.** Bisher blieb
  sein Stand im Reiter „Termine“ (`termin-stand` in „Mitarbeit“) einfach liegen. Jetzt gleicht das Speichern (und das
  Freigeben) die Stände wie die To-Dos ab: Steht ein Baustein nicht mehr im Protokoll, wird sein Stand **als gelöscht
  vermerkt** – nie hart gelöscht (in „Mitarbeit“ darf niemand Werte löschen, S0) –, und nachgelesen. Kommt der Baustein
  zurück (Rückgängig), fällt der Vermerk wieder weg; „im Kalender“ und „nicht eintragen“ bleiben dabei, wie sie waren. Ist
  nichts zu ändern, wird nur einmal gelesen. Eine Regel für Speichern und Löschen: `terminStandNach` in
  `shared/protokolle/terminStand.ts`, geschrieben von `termineAbgleichen` in `protokolle/src/terminStandSchreiben.ts`
  (`termineAlsGeloescht` beim Löschen ist derselbe Abgleich mit „kein Protokoll mehr“).

### Behoben (Protokolle)

- **„Schreibt mit“ bekam die Knöpfe der Leitung, wenn die Rolle die Gruppe nicht sehen darf:** Manche Gruppentypen
  verbergen die Gruppe vor ihren Teilnehmern. Dann kannte die Erweiterung die eigene Rolle nicht und zeigte „Schreibt mit“
  wie der Leitung „Neue Sitzung“, „Freigeben“ und „Löschen“. Jetzt entscheidet in diesem Fall, ob ChurchTools für die
  Gruppe „Gruppentreffen pflegen“ meldet – das hat nach dem Einrichten nur die Leitung (Admins sind immer Leitung).
  Gefunden im Handtest am 25.11.2026; betroffen war nur, wo eine Rolle schon auf „Schreibt mit“ stand.

### Behoben (Protokolle)

- **Protokoll löschen vermerkt auch die Stände im Reiter „Termine“ als gelöscht (W6).** Bisher blieben die Stände der Termin-Bausteine
  (`termin-stand` in „Mitarbeit“: „im Kalender“, „nicht eintragen“) eines gelöschten Protokolls unsichtbar liegen. Jetzt
  werden sie – immer, ohne eigenes Häkchen – **als gelöscht vermerkt**, nie hart gelöscht (in „Mitarbeit“ darf niemand Werte
  löschen, S0), und nachgelesen. Der Schritt läuft nach der zweiten Sperrprüfung direkt vor dem Protokoll; scheitert er, steht
  das Protokoll noch, und „Nochmal versuchen“ vermerkt nichts doppelt. Auch doppelte Werte aus einem abgebrochenen Anlegen
  werden erfasst. `termineAlsGeloescht` in `protokolle/src/terminStandSchreiben.ts`, Regel `terminStandGeloescht` in
  `shared/protokolle/terminStand.ts`.

### Neu (Website)

- **Bereich ändern verschiebt sofort (W3b-4b-2):** Stellt die Leitung der Website in **Seite einstellen → Bereich** eine Seite um,
  die schon online steht, wandert die veröffentlichte Fassung gleich nach dem Speichern in den neuen Bereich – nur ihr Bereich ändert
  sich, ungeprüfte Änderungen im Entwurf gehen dabei nicht online. So steht eine Seite nie doppelt online, wenn danach die Leitung der
  Untergruppe freigibt. Klappt das Verschieben gerade nicht, ist der Bereich trotzdem
  gespeichert, und die Meldung sagt, dass die Seite online vorerst noch im alten Bereich steht („Veröffentlichen“ verschiebt sie).

### Intern (Website)

- `bereichWechseln` in `shared/website/freigabe.ts`; `gibFrei` und der Bereichswechsel teilen sich den Ablauf „schreiben → nachlesen →
  alt löschen“ (`inBereichSchreiben`). `bereichSetzen` in `zugang.ts` ist die eine Regel für das Feld `bereich` (Entwurf, neue Seite,
  Online-Fassung) – die Prüfsumme hängt an der Reihenfolge der Felder.
- Regel für den Bau-Dienst (W5) in `docs/betrieb/WEBSITE.md`: Steht eine Seite in mehreren Veröffentlicht-Kategorien, gilt nur die
  jüngste Kopie.

### Doku (Dienstplaner)

- Stand-Zeile in `docs/betrieb/DIENSTPLANER.md` auf v1.1.1 (Termin ohne Recht).

### Neu (Website)

- **Bereich je Seite (W3b-4b):** Jede Seite gehört der Website oder einer eingerichteten Untergruppe. Die Leitung der Website wählt
  das in **Seite einstellen → Bereich**; eine neue Seite erbt den Bereich dessen, der sie anlegt (wer in mehreren Untergruppen ist,
  wählt im Fenster „Neue Seite“).
- **Untergruppen sehen nur ihre Seiten:** Seitenliste, „Im Menü“, „Freigaben“ und der Zähler am Reiter zeigen Mitgliedern einer
  Untergruppe nur die Seiten ihres Bereichs. Die Vorschau zeigt trotzdem Menü und Aussehen der ganzen Website. Wer an der Website
  mitarbeiten darf, aber in keiner ihrer Gruppen ist, bekommt einen Hinweis statt einer leeren Liste.
- **Die Leitung einer Untergruppe gibt ihre Seiten frei** – in die Kategorie ihres Bereichs, auch mit „Alles freigeben“. Aussehen,
  Einstellungen, Menü, eigenes HTML, Startseite und Bereich bleiben bei der Leitung der Website.
- **Seite verschieben beim Freigeben:** Steht eine Seite online noch in einer anderen Kategorie als der ihres Bereichs, schreibt Freigeben
  sie in die richtige, liest nach und entfernt sie erst dann aus der alten. Klappt das Entfernen nicht, steht sie online im neuen Bereich und die
  Meldung sagt, dass sie zusätzlich noch im alten steht; unter „Freigaben“ bleibt sie als „Geändert“.

### Geändert (Website)

- **Online-Stand je Bereich:** Eine Seite wird mit der Veröffentlicht-Kategorie ihres Bereichs verglichen; liegt sie (auch) in einer
  anderen, gilt sie als „Geändert“. Löschen und offline nehmen entfernt eine Seite aus jeder Veröffentlicht-Kategorie, in der sie steht.
- **Adressen sind über alle Bereiche eindeutig** – auch gegenüber Seiten, die man selbst nicht sieht.
- **„Startseite anlegen“** hat nur noch die Leitung der Website; Redakteure lesen, wer es tut.
- **Wer darf was:** Die Auswahlfelder nennen die Gruppe („Stufe von Leiter in „Website – Jugend““), und der Knopf „Wer darf was“ im
  Hinweis beim Start springt direkt zu diesem Abschnitt.

### Intern (Website)

- `Zugang` ist jetzt `{ sieht, leitet }` (je „alle“ oder Untergruppen) statt `'admin' | 'leitung' | 'redakteur'`; alle Regeln in
  `shared/website/zugang.ts`. Neu `onlineSicht`/`OnlineKategorie` in `shared/website/freigabe.ts`, `bereicheAus` in `einrichten.ts`.
- Demo: `?demo=jugend-redakteur`, `?demo=jugend-leitung`, `?demo=bereiche` (dort gelten die Rechte auch an den Werten).
- Mails je Bereich folgen mit W3b-4c; bis dahin findet ein Redakteur, der nur in einer Untergruppe ist, keine Leitung (keine Mail).

### Behoben (Dienstplaner)

- **Termin ohne Recht zeigt keine Planer-Meldung mehr:** Wer einen Termin öffnet, den ChurchTools ihm nicht zeigt (z. B.
  über einen geteilten Link), las bisher „Dienste planen darf, wer die Dienstgruppe bearbeiten darf …“. Jetzt steht dort
  „Diesen Termin zeigt dir ChurchTools nicht. Wenn du ihn sehen musst, frag die Leitung deiner Dienstgruppe.“ – auch
  wenn der Ablauf zuerst scheitert. Andere fehlende Rechte ohne eigenen Text sagen allgemein, wen man fragt; das
  Einteilen behält seinen eigenen Hinweis.

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v1.1.0 gebracht (Live-Ansicht 2; Rechte an den Ablagen „Live-Verlauf“ und „Einstellungen“), README-Abschnitt und Demo-GIF mit der Live-Ansicht.

### Doku (Protokolle)

- Stand in `docs/betrieb/PROTOKOLLE.md` und `CLAUDE.md` auf v1.6.0 (W16, W15-1/-2, Rückgängig nach KI); im Eintrag zu W15-1 steht jetzt, dass „Ressourcen“ mit W15-2 schon dabei ist.

### Neu (Dienstplaner)

- **„Meine Anzeige“** (Live-Ansicht 2, L4-5): Im Reiter „Einstellungen“ stellt jede Person für sich ein, was sie sehen will – **„−1 / +1 Min“ in der Live-Ansicht**, **Durchschnitt beim Ablauf bearbeiten**, **Rückblick im Termin** (mit den Spalten „Ø bisher“ und „±“) und **Infos meiner Dienstgruppen in der Live-Ansicht**. Alles ist zunächst an. Es gilt für dich auf allen deinen Geräten (gespeichert in einer Datei an deinem ChurchTools-Konto); die Betriebsart oben ändern weiterhin nur Planer. Antwortet ChurchTools nicht, bleibt deine Auswahl auf dem Gerät und wird nachgeholt – es geht nichts verloren.
- **Knopf „Live“ auf der Startseite:** In „Als Nächstes“ führt er am Tag des Termins (ab 0 Uhr bis zum Ende) direkt in die Live-Ansicht. Läuft die Live-Agenda gerade, trägt er den roten Punkt; am Handy steht das Wort „Live“ neben „Ablauf & Dienste“.

### Intern (Dienstplaner + Protokolle)

- Der Abgleich der Einstellungen je Person (Gerät ↔ Personen-Datei in ChurchTools, nie mit Standardwerten überschreiben) liegt jetzt in `ui/ct/useAblageSpiegel.ts`; die To-Do-Einstellungen der Protokolle nutzen denselben Baustein statt einer eigenen Kopie.

### Neu (Dienstplaner)

- **Rückblick im Termin** (Live-Ansicht 2, L4-4): Ist „Live“ zu Ende, steht unter dem Ablauf die Karte „Rückblick · Live am TT.MM.“ – Beginn und Ende gegen den Plan, „Am meisten eingeholt“ und „Am meisten überzogen“, dazu je Punkt Plan, Gelaufen, ± und „Ø bisher“, nach den Abschnitten des Ablaufs. Für alle, die den Ablauf sehen; am Handy rutschen die Zahlen unter den Titel.
- **Ø bisher:** der Durchschnitt gleichnamiger Punkte aus allen Terminen mit Rückblick (alle Lieder zählen zusammen als „Lied“) – beim Anzeigen gerechnet, kein zweiter Speicher. Dasselbe leise „Ø m:ss“ steht beim Ablauf bearbeiten unter der Dauer.
- **Aus dem Schnitt nehmen:** Planer nehmen über „⋯“ einen Punkt oder den ganzen Termin aus dem Schnitt (und wieder hinein), wenn jemand das Weiterklicken vergessen hat. Die Markierung wird zusammengeführt gespeichert – zwei Geräte schreiben sie sich nicht weg.
- Demo (`?demo`): drei vergangene Gottesdienste mit Live-Verlauf (`#/termin/108` zeigt den Rückblick).

### Intern (Dienstplaner)

- `shared/ct/liveRueckblick.ts` (Rückblick und Schnitt), `gelaufenJePunkt` als eine Rechnung für ± und Rückblick, Lied-Merkmal am Wechsel; die Ablage „Live-Verlauf“ trägt zusätzlich die Markierungen (`x`); alle Verläufe werden einmal je Seitenaufruf gelesen. Die Schalter für „Meine Anzeige“ (L4-5) sind vorbereitet (`meineAnzeige.ts`, Standard alles an).

### Neu (Protokolle)

- **Mitlesen von selbst (W16):** Wer einen Entwurf offen hat und nicht selbst schreibt – in der Lese-Ansicht oder im Editor, während jemand anderes
  schreibt –, sieht neuen Text nach wenigen Sekunden, ohne etwas anzuklicken (alle 10 Sekunden statt bisher 30, und jetzt auch in der Lese-Ansicht).
  Pause, solange das Fenster verdeckt ist; freigegebene Protokolle werden nicht nachgeladen; die Seite springt dabei nicht.
- **Anwesenheit für alle lesbar (W16):** Das Protokoll merkt sich die Anwesenheit (wer, Name, anwesend/abwesend/offen) – beim Schreiben nach jedem Tipp
  und beim Freigeben. Wer die Anwesenheit in ChurchTools nicht sehen darf, sieht beim Lesen und im PDF diesen Stand statt „ChurchTools erlaubt dir das
  nicht“; wer sie sehen darf, sieht sie weiter live. Auch bei einem kurzen Aussetzer von ChurchTools gilt der gemerkte Stand, ohne Fehlermeldung.
- **Neue Stufe „Schreibt mit“ (W16):** In „Gruppe einrichten“ gibt es zwischen „Lesen + eigene To-Dos“ und „Leitung“ die Stufe **„Schreibt mit“** – für
  „schreib du bitte mit“. Sie schreibt Entwürfe (Editor, Anwesenheit, Mit KI füllen, Bausteine), beginnt Protokolle (auch nachtragen und „Neues
  Protokoll“) und übernimmt Vorschläge oder schiebt sie aufs nächste Mal. Freigeben, Löschen, Sitzungen festlegen oder bearbeiten, Vorschläge ablehnen
  und die Leitungsrechte bei To-Dos bleiben bei der Leitung. Beim Einrichten bekommt die Stufe das Schreibrecht auf die Protokolle und „Gruppentreffen
  durchführen“ (für die Anwesenheit). Der Vorschlag beim Einrichten bleibt wie bisher; jede Gemeinde stellt die Stufe je Gruppe selbst ein.

### Behoben (Protokolle)

- „Mit KI füllen“ fehlte im Editor, wenn es im Kopf sonst keinen Knopf gab (kein „Bearbeiten“, kein „Teilen“) – fiel mit „Schreibt mit“ auf.
- Mitlesen im Editor übernahm einen neuen Stand auch dann, wenn dessen Text gerade nicht vollständig lesbar war; jetzt wartet es auf den nächsten Abruf.

### Intern (Protokolle)

- „Darf schreiben“ und „ist Leitung“ sind getrennt: `shared/protokolle/zugang.ts` (`darfSchreibenIn`, `istLeitungIn`) ist die eine Stelle für Sitzungen,
  Editor, To-Dos, Startseite und Suche; die Einstellung einer Gruppe speichert je Rolle die Rolle an der Mitgliedschaft (`typ`). Mitlesen:
  `protokolle/src/useMitlesen.ts`; Anwesenheit: `schnappschussWert`/`zumLesen`/`nurSchnappschussAnders` in `shared/protokolle/anwesenheit.ts`.
  Demo: `?demo=mitschreiben`, `?demo=mitglied` liest die Anwesenheit aus dem Schnappschuss.

### Neu (Protokolle)

- **Ressourcen buchen beim Eintragen in den Kalender (W15-2).** Im Fenster „In Kalender eintragen“ gibt es jetzt – wie im ChurchTools-Dialog „Termin erstellen“ – den Reiter
  **„Ressourcen“** neben „Kalender“ (nur, wenn du in ChurchTools mindestens eine Ressource buchen darfst). Oben **Vorlauf** und **Nachlauf** (Minuten, frei tippbar oder aus den Vorschlägen
  0 bis 240; Vorgabe 15/15, bei ganztägigen Terminen 0/0 wie in ChurchTools) mit der errechneten Uhrzeit daneben („23.11.2026 13:45“). Darunter **Ressource** wählen („Saal · Raum“, nach Typ gruppiert, nur die, die du buchen darfst) – sie
  landet mit dem aktuellen Vorlauf/Nachlauf in der Tabelle **„Vorhandene Buchungen“**: je Zeile eigener Vorlauf und Nachlauf, **Status** („Wartet auf Bestätigung“, „Bestätigt“, „Abgelehnt“ –
  wählbar nur bei Ressourcen, die du in ChurchTools verwalten darfst, sonst steht fest „Wartet auf Bestätigung“), ✕ zum Entfernen und bei Ressourcen mit mehreren Stück (Stühle) die **Anzahl**.
  Am Handy wird jede Zeile zur Karte.
- **Termin-Vorlagen mit Buchungen** füllen die Tabelle (nur Ressourcen, die du buchen darfst; Status ohne Verwalten-Recht „Wartet“); **„Als Vorlage speichern“** schreibt die Buchungen mit.
- **Ehrlich nachgelesen:** ChurchTools meldet das Anlegen auch dann als erfolgreich, wenn eine Buchung nicht entsteht. Nach dem Speichern liest die Erweiterung die Buchungen nach. Fehlt eine, bleibt
  der Termin stehen, der Vermerk im Protokoll entsteht trotzdem, und das Fenster sagt, welche Ressource du in ChurchTools nachbuchen musst („Fertig“ schließt es). Ließ sich das Nachlesen nicht
  erledigen, steht das ausdrücklich da – nicht als „nicht gebucht“.
- Bei **„Nur verknüpfen“** wird nichts gebucht – der Reiter sagt es und ist gesperrt; „Trotzdem neu anlegen“ schaltet ihn wieder frei.

### Intern (Protokolle)

- Regeln ohne Oberfläche: `shared/protokolle/terminRessourcen.ts` (Status, Grenzen, `ressourcenAus`, `buchungHinzu`, `buchungenAufRechte`, `buchungRumpf`, `buchungsHinweis`),
  `terminRessourcenZeit.ts` (errechnete Uhrzeit), Rechte `shared/ct/ressourcenRechte.ts` (`churchresource` „create bookings“ / „administer bookings“, über `start.ts` bis ins Fenster).
  `Eintrag` trägt `vorlauf`, `nachlauf`, `buchungen`; `terminRumpf` schreibt `bookings`; Vorlagen lesen/schreiben das Altformat `{resource_id, minpre, minpost, status_id}`. Lesen und
  Nachlesen: `protokolle/src/buchungenLesen.ts` (`ladeRessourcen`, `buchungenNachlesen` – je Ressource einzeln, ein Lesefehler ist „unklar“), `terminLegen` liefert `buchungen`. Oberfläche
  `TerminRessourcen.tsx`. Der Testnachbau und `?demo` kennen Ressourcen, Typen und Buchungen.

### Neu (Anmeldungen)

- **Eigene Ansichten (U3):** Ein Filter lässt sich mit „Als Ansicht speichern“ (Name, Filter, Spalten, Sortierung)
  als eigener Reiter mit blauem Punkt fürs ganze Team ablegen; „＋ Ansicht“ legt eine leere an. In einer eigenen
  Ansicht erscheinen nach einer Änderung „Änderungen speichern“ und „Verwerfen“. Über „⋯ → Diese Ansicht“ lässt sie
  sich umbenennen, ihre Spalten wählen, nach links/rechts schieben und löschen – mit „Rückgängig“ direkt unter den
  Reitern. Höchstens 12 je Veranstaltung; bei „wie eine frühere Veranstaltung“ kommen sie mit. Anlegen, ändern und
  löschen darf, wer die Anmeldungen bearbeitet; alle anderen nutzen sie.

### Neu (Dienstplaner)

- **Live-Ansicht: Plus/Minus je Punkt, „Ende voraussichtlich“ und „Warum“** (Live-Ansicht 2, L4-3): Jeder erledigte Punkt zeigt in der
  Live-Liste sein **±** (geplante minus gelaufene Dauer, grün/rot). Unter Kreis und Zeitkonto steht **„Ende voraussichtlich hh:mm“**
  (Plan-Ende minus Zeitkonto, „wenn der Rest nach Plan läuft“) und **„Warum“** mit den drei Punkten, die am meisten abweichen.
  Grundlage ist der neue **Live-Verlauf**: Die Erweiterung hält die Wechsel der Live-Agenda je Termin in der Ablage **„Live-Verlauf“**
  fest (das klickende Gerät schreibt; ein offenes Gerät mit Steuer-Recht trägt Wechsel nach, die jemand in der ChurchTools-App oder
  im Web gemacht hat – gleicher Zeitpunkt = kein Doppel). Ohne Recht an der Ablage fehlen ± und „Warum“ leise, alles andere läuft weiter.
  **Einmalig in ChurchTools:** Ablage „Live-Verlauf“ – sehen: alle, die den Ablauf sehen, ändern: alle, die die Live-Agenda steuern dürfen, und die Planer (für „aus dem Schnitt nehmen“).
- **Fehlklick zählt nicht:** Kommt man auf einen Punkt zurück und war alles dazwischen kürzer als 30 Sekunden dran, läuft der Punkt mit
  seiner alten Zeit weiter; die kurzen Stopps zählen nicht als gelaufen. Unten steht etwa 5 Sekunden „Zeit läuft weiter – Fehlklick nicht
  gezählt · Neu starten“ (Neu starten = normaler Wechsel, der Punkt beginnt von vorn). Die Restzeit in der ChurchTools-Live-Agenda wird
  über die Zusatzzeit ausgeglichen.

### Neu (Anmeldungen)

- **Filter in der Tabelle (R2):** Neben jeder Spaltenüberschrift steht ein Trichter. Er öffnet das Filterfenster direkt
  an der Spalte: bei Auswahlfragen die Antworten mit ihrer Anzahl (mehrere angehakt = eine davon reicht), bei Zahlen
  „ab / bis“, bei Text „ist ausgefüllt / ist leer / enthält …“. Gesetzte Filter stehen als Chips über der Tabelle
  (antippen = ändern, × = entfernen, dazu „Alle Filter entfernen“). Mehrere Filter gelten zusammen; über der Tabelle
  steht „2 von 10 Anmeldungen“, und die Summen zählen nur, was gefiltert zu sehen ist. Filter wirken auch in
  „Je Person“: Fragen je Person filtern dort einzelne Personen; „Je Anmeldung“ zeigt eine Anmeldung, wenn eine ihrer
  Personen passt. Ein Filter gilt nur für jetzt und nur im gewählten Reiter.
- **Rundmail und Druckliste nehmen das Gefilterte:** Mit Filtern heißt der Eintrag im ⋯-Menü „Rundmail an diese 4“
  bzw. „Druckliste (nur diese 4)“, und das Fenster nennt die Filter. Die Druckliste zeigt bei Filtern auf Fragen je
  Person nur die passenden Personen (z. B. nur die Kinder mit Allergie).

### Neu (Protokolle)

- **„In Kalender eintragen“ kann jetzt, was der ChurchTools-Kalender beim Anlegen kann (W15-1).** Das Fenster baut den Reiter „Kalender“ des ChurchTools-Dialogs „Termin erstellen“
  nach – Aufbau, Wortlaut und Verhalten wie dort: links **„Termin-Vorlagen <Kalender>“** (am Handy eine Auswahl oben), rechts Kalender, Titel, Untertitel, „Nur für eingeloggte Personen
  sichtbar“, **Ganztägig**, **Beginn** und **Ende** mit Datum, Stunde und Minute (auch mehrtägig), **Wiederholungen** (Täglich, Wöchentlich, Monatlich nach Datum, Monatlich nach
  Wochentag mit „Erster … Letzter <Wochentag> im Monat“, Jährlich, Manuell) mit **Bis**, **Alle x Tage/Woche(n)/Monat(e)/Jahr(e)**, **Weitere Termine** und **Ausnahmen**, Beschreibung,
  Link, Ort (Name, Straße, PLZ, Ort, Zusatz) und Tags. Unten **„Ersteller über Änderungen informieren“** (vorgehakt wie in ChurchTools), „Abbrechen“ und **„Speichern“** – nur dieser
  Knopf ist gefüllt.
- **Termin-Vorlagen:** Eine Vorlage des gewählten Kalenders füllt das Formular (Titel, Uhrzeit, Dauer, Wiederholung samt „Bis“, Ort, Tags …; das Datum bleibt). „Ohne Vorlage“ stellt den
  Vorschlag aus dem Protokoll wieder her. **„Als Vorlage speichern“** (leiser Knopf links unten, nur mit dem ChurchTools-Recht „Termin-Vorlagen bearbeiten“ im Kalender) speichert nur die
  Vorlage, legt keinen Termin an und gilt erst als gespeichert, wenn sie in der neu gelesenen Liste steht.
- **Neue Tags** lassen sich nur anlegen, wenn du in ChurchTools Termin-Tags verwalten darfst; sonst wählst du vorhandene.
- Bleibt wie bisher: Vorbelegung aus dem Termin-Baustein, „Nur verknüpfen“ bei einem ähnlichen Termin am selben Tag, Nachlesen nach unklarer Antwort, Vermerk im Reiter und
  „Nochmal vermerken“. Es werden weiterhin keine Einladungen verschickt; ist „Ersteller informieren“ an, steht dazu ein Satz. Noch nicht dabei: „Im Auftrag von“ und „Bild“ sowie die
  weiteren Reiter von ChurchTools (Besprechungsanfragen, Anmeldung, Events) – sie folgen in eigenen Schritten; „Ressourcen“ ist mit W15-2 schon dabei.

### Geändert (Protokolle)

- Der Knopf im Fenster „In Kalender eintragen“ heißt jetzt **„Speichern“** (wie in ChurchTools; bei „Nur verknüpfen“ weiter „Verknüpfen“).
- Der Ort geht als `address.name` an ChurchTools (statt dem veralteten `meetingAt`).

### Intern (Protokolle)

- Regeln des Reiters „Kalender“ ohne Oberfläche und getestet: `shared/protokolle/terminWiederholung.ts` (Arten, „Bis“-Vorgabe = Beginn + `repeatId` Tage, Ordinal „nach Wochentag“),
  `terminFelder.ts` (Fenster → Zusatzfelder der Anfrage, Adresse), `terminVorlagen.ts` (Vorlagen lesen, anwenden, als Vorlage speichern); `Eintrag` in `termine.ts` trägt alle Felder,
  `beginnTagWechseln`. Lesen/Speichern mit Nachlesen: `protokolle/src/terminVorlagenLesen.ts`; Rumpf: `terminRumpf` in `terminAnlegen.ts`. Rechte: `vorlagenKalender` und
  `darfTagsVerwalten` in `shared/ct/kalenderRechte.ts` (Start liefert `vorlagenSchreiben`, `tagsVerwalten`). Der Testnachbau kennt Vorlagen, Tags und den gesendeten Rumpf.

### Neu (Website)

- **Untergruppen einrichten (W3b-4a):** Jede **direkte** Untergruppe der Gruppe „Website“ erscheint unter Einstellungen → **Wer darf was** mit
  eigenem Abschnitt (Enkel nicht). Ist sie noch nicht eingerichtet, steht das dort mit der Vorbelegung (Leiter = Leitung, sonst Redakteur);
  **Rechte setzen** legt ihre Kategorie „Website: Veröffentlicht · …“ an (eine schon vorhandene wird wiederverwendet), vergibt die Rechte ihrer
  Rollen und zieht **danach** die Rollen der Website nach – mit den Stufen, die sie schon haben. Eingerichtete Untergruppen zeigen ihre Stufen
  aus ChurchTools und „Weicht ab“ wie die Website.
- **Rechte der Untergruppen:** Rollen einer Untergruppe schreiben in „Entwürfe“ (eine gemeinsame Kategorie), **lesen „Veröffentlicht“ der
  Website** und ihre eigene Kategorie; ihre Leitung schreibt **nur** in die eigene Kategorie. Die Leitung der Website schreibt in alle,
  Redakteure der Website lesen alle. „Rechte setzen“ bei der Website entzieht die Rechte an den Untergruppen nicht.
- **Hinweis beim Start** (nur Admins mit „Personen administrieren“): auch, wenn eine Untergruppe noch nicht eingerichtet ist oder ihre Rechte
  abweichen.
- **Bis W3b-4b** arbeiten Mitglieder einer Untergruppe in der Oberfläche noch als Redakteur der ganzen Website (Bereich je Seite, gefilterte
  Listen und Freigeben je Bereich folgen).

### Geändert (Website)

- **Welche Website man sieht, bestimmt nur noch die Kategorie `entwuerfe-g<ID>`:** Eine Veröffentlicht-Kategorie einer Untergruppe wird nie als
  Website erkannt – auch nicht, wenn ihre ID kleiner ist. Wer nur eine Veröffentlicht-Kategorie sieht, sieht keine Website.

### Intern (Website)

- `website-leitung` wird je Gruppe geführt: Der Wert der Website bleibt **ohne** `gruppe` (abwärtskompatibel), Untergruppen tragen `gruppe`.
- Die direkten Untergruppen kommen aus der Hierarchie-Auswertung des Organigramms (`kinderVon` neben `elternAus` in
  `shared/organigramm/gruppen.ts`), nicht aus einem Nachbau.

### Behoben (Protokolle)

- **Rückgängig nach „Mit KI füllen“ geht wieder.** Kam ein To-Do mit Wer oder Bis aus der KI-Antwort, ließ sich danach gar nichts mehr
  rückgängig machen – auch nicht, was vorher getippt war. Der Editor nahm die übernommene Wahl aus dem Block und legte das als eigenen
  Schritt in den Rückgängig-Verlauf; Strg+Z holte sie zurück, der Editor nahm sie sofort wieder heraus. Jetzt geht das am Verlauf vorbei
  (wie schon beim Vergeben der To-Do-Kennungen): Ein Strg+Z nimmt die ganze Übernahme zurück, ein weiteres das Getippte davor.
- **„In ChurchTools öffnen“ im Reiter „Termine“ führt zur Kalender-Seite** statt auf eine 404-Seite.

### Neu (Website)

- **Mails im Freigabe-Weg (W3b-3):** Wer **eine Seite zur Prüfung einreicht** oder **das Löschen anfragt**, benachrichtigt damit die **Leitung** der
  Website-Gruppe per Mail; wer **zurückgibt** (mit Anmerkung) oder **freigibt**, benachrichtigt die Person, die **eingereicht** hatte. Bei „Alles
  freigeben“ bekommt jede Person **eine** Mail mit allen ihren Seiten. **Nie an sich selbst**; ist niemand übrig, gibt es weder Mail noch Fehler.
  Der Text ist kurz mit Link (wer, welche Seite, beim Zurückgeben die Anmerkung).
- **Die Mail kommt erst, wenn die Handlung nachgelesen ist, und ändert nie ihr Ergebnis:** Scheitert die Handlung, geht keine Mail; scheitert die
  Mail, gilt die Handlung trotzdem. Ein kurzer Hinweis sagt, was geschah – **gesendet**, **nicht verschickt** (mit Grund) oder **unklar** (dann
  nicht noch einmal einreichen; nichts wird automatisch wiederholt).
- **Schalter „Mails im Freigabe-Weg“** im Fenster „Einstellungen“ (Leitung und Admin): wirkt **sofort**, als eigener Wert – nicht in den
  Einstellungen, die erst über „Freigeben“ online gehen. Ohne Wert sind die Mails an.
- **Wer die Leitung ist,** hält der Admin fest, wenn er die Stufen setzt („Wer darf was“ und beim Einrichten): Ein Redakteur kann die Rechte
  nicht lesen, muss aber wissen, wen er benachrichtigt. Bestehende Einrichtungen nutzen die Vorbelegung (Rollen mit Leiter-Kennzeichen), bis
  „Rechte setzen“ einmal gedrückt wurde.

### Intern (Anmeldungen + Website)

- **Ein gemeinsamer Sende-Baustein für Mails über ChurchTools** (`ui/ct/mailSenden.ts`): Das Senden (`sendEMailToPersonIds`), das Nachlesen im
  Protokoll und „unklar, ob verschickt“ stand im Anmelde-Tool (`rundmail.ts`) und wird nun auch von der Website genutzt. Das Anmelde-Tool
  verhält sich unverändert (gleiche Meldungen, gleiche Zweige). Die Adresse des Empfängers ist freiwillig; ohne jede Adresse lässt sich nichts
  im Protokoll nachprüfen.

### Neu (Dienstplaner)

- **Neuer Reiter „Einstellungen“** (ganz rechts, am Handy unten rechts). Darin **„Live-Ansicht – für alle“** mit drei Betriebsarten: **bis Beginn nach der Uhr, ab Beginn klicken** (Standard), **immer nach der Uhr** (wie bisher) und **von Anfang an klicken**. Alle sehen die Wahl, **ändern dürfen nur Planer**; sie gilt für alle Geräte (offene „Live“-Ansichten folgen nach höchstens 30 Sekunden). Ohne gespeicherten Wert oder bei einem Lesefehler gilt der Standard; ein vorübergehender Fehler ändert nichts. In ChurchTools braucht die Ablage „Einstellungen“ des Dienstplaners dafür Rechte (siehe `docs/betrieb/DIENSTPLANER.md`).
- **„Live“ wartet ab Beginn auf „Weiter“** (Standard-Betriebsart): Bis zum Beginn des Termins läuft „Jetzt“ nach der Uhr durch den Vorlauf. Ab Beginn bleibt die Ansicht am letzten Punkt stehen, das Etikett heißt **„Wartet auf „Weiter““**, die Restzeit läuft rot ins Minus. „Weiter“ startet dann den Punkt **nach** dem gezeigten; unten stehen schon vor dem Start ‹ Zurück / Weiter ›. Bei „von Anfang an klicken“ läuft nichts von selbst („Wartet auf „Starten““).
- **Zeitkonto statt „Gesamt“:** Rechts unter dem Kreis steht jetzt das Zeitkonto – **sekundengenau und laufend**, „+0:20“ grün = gespart, „−2:10“ rot = Rückstand. Ein überzogener Punkt verbraucht das Konto sofort, nicht erst beim Klick. Es gilt gegen den **ursprünglichen** Plan; „− 1 / + 1 Min“ ändert nur den Kreis. Nach dem Ende zeigt es den Endstand. Bei „immer nach der Uhr“ ist vor dem Start kein Konto zu sehen.

### Geändert (Dienstplaner)

- **Die alte Anzeige „Gesamt … Min. früher/später“ entfällt** (sie rechnete in ganzen Minuten und zeigte bei einem Termin in der Zukunft Unsinn wie „5689 Min. früher“). Auch „Fertig um …“ nennt die Abweichung nicht mehr in Worten, sondern das Zeitkonto zeigt den Endstand.
- **Standard-Verhalten von „Live“ vor dem Start:** Ohne gespeicherte Einstellung gilt jetzt „bis Beginn nach der Uhr, ab Beginn klicken“ (vorher lief „Jetzt“ immer nach der Uhr durch den ganzen Ablauf – das ist die Betriebsart „Immer nach der Uhr“).
- Die Demo (`?demo`) hat den Termin „Gottesdienst (Live-Probe)“, der immer 2–3 Minuten nach dem Laden beginnt (mit Vorlauf), damit Betriebsarten und Zeitkonto zu sehen sind.

### Intern (Dienstplaner)

- Eine Rechnung für Betriebsart und Zeitkonto in `shared/ct/liveAgenda.ts` (`liveLage` mit `betriebsart`, `konto`, `kontoSek`, `kontoText`); die Einstellung liegt als Dokument mit Version in der Kategorie `dienstplaner-einstellungen` (`shared/dienstplan/liveEinstellungen.ts`, dieselbe Mechanik wie „Was das Organigramm zeigt“).

### Behoben (Dienstplaner)

- **„Live“: Texte überlagern sich nicht mehr.** Im schmalen Fenster und am Handy drückten lange Namen den Titel eines Punkts auf fast nichts zusammen (Gottesdienst 22.11.). Jetzt hat der Titel Vorrang, die Namen brechen rechtsbündig um und stehen am Handy unter dem Titel; nichts läuft mehr aus dem Bild.

### Neu (Dienstplaner)

- **„Live“ zeigt die Überschriften des Ablaufs und den Beginn.** Die Überschriften stehen als leise Bänder in der Liste, an der Grenze zwischen Vorlauf und Beginn eine blaue Linie „Beginn 10:00“. Die Stelle zählt weiter genau wie in der Live-Agenda von ChurchTools.
- **„Live“: Zurück und Weiter stehen unten.** Eine Leiste über die ganze Breite wie „Davor / Danach“ in der Punkt-Ansicht: links „Zurück“ mit dem Titel des vorigen Punkts, in der Mitte „− 1 Min / + 1 Min“, rechts „Weiter“ (blau) mit dem Titel des nächsten Punkts. Wer nicht steuern darf, sieht keine Leiste. Rechts neben der Liste bleiben Kreis und Zeitkonto.
- **„Live“: Infos der eigenen Dienstgruppen.** Wer an dem Termin eingeteilt ist, sieht die Infos seiner Dienstgruppen groß unter „Jetzt“ und klein unter jedem Punkt in der Liste (auch beim laufenden, nicht bei erledigten) – so kann z. B. die Technik den nächsten Punkt vorbereiten. Ist man nirgends eingeteilt, gilt wie bisher die Auswahl unter „Spalten“.

### Geändert (Dienstplaner)

- **„Live“: Die Restzeit zeigt „−0:45“ statt „+0:45“**, wenn die Zeit um ist – dasselbe Vorzeichen wie später beim Zeitkonto (Minus = Rückstand).

### Intern (Dienstplaner + Musik-App)

- „Davor / Danach“ der Punkt-Ansicht ist jetzt ein gemeinsamer Baustein (`ui/ablauf/NachbarKnopf.tsx`), den auch die Steuerleiste der Live-Ansicht nutzt.

### Geändert (Musik-App + Dienstplaner)

- **Ein Ablaufpunkt öffnet überall eine Seite – auch am iPad und Mac.** Vorher ging am iPad und Rechner ein kleines Fenster in der Mitte auf; jetzt ist es wie am Handy und in der ChurchTools-App: oben **‹ Ablauf** und **Position 3/10**, darunter der Titel groß und die Infos des Punkts, unten **Davor / Danach**. Auf breiten Bildschirmen steht der Inhalt in **Lesebreite** in der Mitte, die Leiste unten geht über die ganze Breite. Am Rechner blättern **← →** durch die Punkte (nicht, solange man in ein Textfeld tippt), **Esc** geht zurück. Die ‹ › oben im Fenster entfallen.

### Intern (Musik-App + Dienstplaner)

- `PunktAnsichtFenster` ist entfernt; `usePunktAnsicht` zeigt immer `PunktSeite` (kein Wechsel mehr nach Breite). Neuer Wächter `ui/design/punktSeite.test.ts` hält Lesebreite und Handy-Beschriftung in der Stildatei fest.

### Doku (Protokolle)

- Stand in `docs/betrieb/PROTOKOLLE.md` und `CLAUDE.md` auf v1.5.1 (Aufklapp-Felder am Protokollende).

### Behoben (Protokolle)

- **Aufklapp-Felder am Protokollende abgeschnitten:** Stand ein To-Do ganz unten im Protokoll, schnitt der Kasten das Feld
  „Wer kümmert sich?“ ab (ebenso „Bis“ und das Datum eines Termins) – die meisten Namen waren nicht erreichbar. Der
  Protokoll-Kasten schneidet jetzt nichts mehr ab.

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v1.0.0 gebracht (Vertretung suchen, Rechte einrichten – was, warum, wie).

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf den Stand v1.5.0 gebracht: Tabellen (Zellfarbe, Aufzählung in Zellen,
  Unterzeilen, „Nur zur Info“), Aufzählungszeichen, „Mit KI füllen“ ohne Doppeltes, ruhige Bausteine, Reiter „Termine“.

### Intern

- README-Bilder der Protokolle neu aufgenommen (Reiter „Termine“).

### Neu (Protokolle)

- **Unterzeile und „nur zur Info“ in Tabellen (W13).** Im Zeilenmenü der Tabelle (Griff links an der Zeile) stehen jetzt **„Nur zur Info“** und **„Als Unterzeile“**, jeweils
  mit Haken, wenn gesetzt – beide lassen sich verbinden. **Tab** am Anfang der ersten Zelle einer Zeile macht sie zur Unterzeile, **Umschalt+Tab** dort nimmt es wieder weg; überall
  sonst springt Tab wie bisher in die nächste Zelle (auch in einer leeren ersten Zelle, damit man durch eine neue Zeile kommt). Eine **Unterzeile** ist eingerückt, trägt „↳“ und eine
  gestrichelte Linie darüber – sie gehört zur Zeile darüber. Eine **Info-Zeile** trägt ein kleines ⓘ-Zeichen; unter der Tabelle steht dazu die Legende „nur zur Info – nicht Thema dieses
  Treffens“. Die Kennzeichen sind Text am Anfang der ersten Zelle („↳ “, „ⓘ “), darum bleiben sie beim Verschieben und Einfügen von Zeilen erhalten und brauchen kein neues
  Speicherformat. Die Regel steht in `shared/protokolle/tabellenZeile.ts`.
- **„Nur Themen dieses Treffens“ in der Lese-Ansicht (W13).** Enthält das Protokoll irgendwo eine Info-Zeile, steht über dem Protokoll ein Schalter, der alle Info-Zeilen samt ihren Unterzeilen ausblendet
  („2 Info-Zeilen ausgeblendet“ am Ende der Tabelle, die Legende fällt dann weg). Er gilt nur für die Anzeige – es wird nichts gespeichert, und das **PDF** zeigt immer alle Zeilen:
  Unterzeile eingerückt mit „↳“, Info mit ⓘ-Kreis, Legende darunter (beide Zeichen hat die PDF-Schrift nicht, sie werden gezeichnet). „Mit KI füllen“ ist nicht betroffen (Tabellen
  gehen nicht in den Auftrag).

### Neu (Protokolle)

- **Neuer Reiter „Termine“ (W14): Termine aus den Protokollen in den ChurchTools-Kalender eintragen.** Zwischen „To-Dos“ und „Einstellungen“ (am Handy in der Leiste unten)
  sammelt er die **Termin-Bausteine aller Sitzungen** deiner Gruppen – Entwürfe und freigegebene –, nach Datum. Oben **„Noch nicht im Kalender“**; darunter einklappbar
  **„Im Kalender“** (mit Kalender, Zeit und Link nach ChurchTools) und **„Nicht eintragen“**. An jedem Termin: **Eintragen**, im ⋯-Menü **„Im Protokoll zeigen“** (springt
  in die Sitzung zum Punkt) und **„Nicht eintragen“** (blendet ihn aus; „Wieder anzeigen“ holt ihn zurück). Mehrere Gruppen: Filter „Gruppe“. Im Protokoll selbst ändert sich nichts.
- **„Eintragen“ öffnet ein Fenster:** Kalender (nur Kalender, in denen du Termine anlegen darfst; vorausgewählt der Kalender der Gruppe), Titel **ohne** Uhrzeit, Datum,
  **Ganztägig** oder Von–Bis (die Uhrzeit liest es aus dem Text: „16 Uhr“, „19:30 Uhr“, „um 10.30 Uhr“; Ende = eine Stunde später) und Ort. Es werden **keine Einladungen verschickt**.
  Ganztägig geht als Tag an ChurchTools. Steht am selben Tag im gewählten Kalender schon ein Termin mit ähnlichem Namen, ist **„Nur verknüpfen – nichts Neues anlegen“**
  vorgewählt (Alternative „Trotzdem neu anlegen“).
- **Wer in keinem Kalender Termine anlegen darf** (meist Mitglieder), sieht die Liste ohne „Eintragen“ und ohne „Nicht eintragen“, dazu einen Satz, wer eintragen kann.
- **Sicher bei Aussetzern:** Ein Termin gilt erst als „im Kalender“, wenn er in ChurchTools nachgelesen wurde. Antwortet ChurchTools unklar, wird im Kalender nachgesehen –
  gefunden: verknüpft; nicht gefunden: „bitte nachsehen“, nichts wird vermerkt. Scheitert nur der Vermerk, bleibt das Fenster mit **„Nochmal vermerken“** offen (legt nichts doppelt an).
  Das Lesen des Kalenders scheitert → „Eintragen“ bleibt gesperrt, statt doppelt anzulegen. Was aus einem Termin wurde, steht in „Mitarbeit“ der Gruppe (nie im Protokoll,
  nie hart gelöscht); ein Eintrag im Kalender wird von „Nicht eintragen“ nicht überschrieben.

### Intern (Protokolle)

- „Termin anlegen“ (inklusive Nachsehen nach unklarer Antwort) liegt jetzt **einmal** in `protokolle/src/terminAnlegen.ts` – für „Nächste Sitzung festlegen“ (mit Besprechungsanfrage) und
  für den Reiter „Termine“ (ohne); die Regel „in welchen Kalendern darf man anlegen“ steht in `shared/ct/kalenderRechte.ts` und gilt auch in den Anmeldungen.
  Regeln des Reiters: `shared/protokolle/termine.ts` (Sammeln, Uhrzeit, Doppelt, Zeitraum), `shared/protokolle/terminStand.ts` (Stand je Baustein).

### Neu (Dienstplaner)

- **Vertretung suchen** (E5c-6). Wer seinen zugesagten Dienst nicht machen kann, fragt mit einem Klick das Team – ohne Planer. Am zugesagten Dienst steht neben
  „Tauschen“ der leise Knopf **„Vertretung suchen“** (Start, Dienste, Termin-Ansicht; nicht an einer offenen Anfrage).
  - **Das Fenster:** Wer im Team den Dienst an genau diesem Termin machen kann – **Hat Ja gesagt**, **Vielleicht** (mit Kommentar) und **Ohne Antwort** –, mit einem
    Haken je Person („Ja“ vorab) und einer freiwilligen Nachricht. Wer am Tag schon eingeteilt ist, Nein gesagt hat oder abwesend ist, steht nicht da. Ein gefüllter
    Knopf: **„Absagen und fragen“** (ohne Haken nur **„Absagen“**).
  - **Der Ablauf:** erst die Markierung „Vertretung gesucht“ speichern, dann den Dienst absagen, dann je gefragter Person eine eigene Mail (mit Knopf zum Dienstplaner,
    die Leitung bekommt eine Kopie). Scheitert eine der ersten beiden Stufen, ist nichts abgesagt und nichts verschickt. Scheitern nur Mails, ist abgesagt – das Fenster
    sagt, an wen nicht, und „Erneut senden“ schickt nur an diese, nur auf Klick.
  - **„Für dich offen“:** Jeder aus dem Team sieht auf Start „Anna sucht eine Vertretung“ mit **„Übernehmen“** – solange **der abgesagte Platz** frei ist (die Markierung merkt sich dessen `index`; ein anderer, schon vorher freier Platz zählt nicht, und „Übernehmen“ nimmt nie einen anderen). Wer in dem Dienst schon eingeteilt ist, sieht die Zeile nicht.
    Wer zuerst drückt, hat den Dienst; zu spät heißt „Schon übernommen – danke!“; ohne das ChurchTools-Recht „freie Plätze selbst eintragen“ steht „frag die Leitung“.
  - **Planen:** Der freie Platz trägt das Schild **„Vertretung gesucht“** („Anna hat abgesagt · gefragt: Ben, Finn“), bis jemand übernimmt – nur an dem Platz, den sie abgesagt hat.
  - **Voraussetzung in ChurchTools:** Für „Übernehmen“ braucht das Team das Gruppenrecht `+entry free` (siehe `docs/betrieb/DIENSTPLANER.md`).

### Geändert (Dienstplaner)

- Der Hinweis am Notizfeld in „Wann kann ich?“ stimmte nicht („Kann deine Dienstgruppe sehen“): Die App zeigt die Antworten nur den **Planern** der Dienstgruppe – und
  jedem, der am Termin eine Vertretung sucht. Der Text sagt es jetzt.

### Intern (Dienstplaner)

- Neuer optionaler Teil im eigenen Wert der Ablage „Antworten <Dienstgruppe>“ (`vertretungen`, `fassung` bleibt 1; alte Werte gelten weiter). **„Wann kann ich?“ erhält
  ihn beim Speichern** (`eigeneAntwortenSchreiben` ohne Angabe = was frisch gelesen dasteht); vergangene Termine fallen heraus. Neu in `shared/dienstplan/`:
  `vertretung.ts` (Vorschläge, „gilt nur bei freiem Platz“, Mail-Texte, `uebernehmen`), `absagenNachZusage` (`antworten.ts`), `vertretungMarkieren` (`verfuegbarkeit.ts`),
  `TerminZeile.freiePlaetze` (Dienst + `index` je freiem Platz). `ladePersonen` kann auf Wunsch die Leitung je Gruppe liefern (`rollen`). Neues Flaggen-Symbol (`flag`).

### Neu (Protokolle)

- **„Mit KI füllen“ macht nichts mehr doppelt (W12).** Hat jemand in der Sitzung schon Text geschrieben, bekommt die KI diese Zeilen im Auftrag mit einer Kennung (`Z1`, `Z2` …;
  Namen darin werden wie im Transkript durch Platzhalter ersetzt). Sie wiederholt sie nicht mehr als Stichpunkt und nennt bei einem Beschluss, To-Do oder Termin, **welche Zeile er
  ersetzt** (`ersetzt`) oder unter welche er gehört (`nach`). In der Vorschau steht dazu „ersetzt „…““ mit **eigenem Haken** (Haken weg: Die Zeile bleibt, der Baustein kommt
  darunter), „kommt unter „…““, und ein Stichpunkt, der schon dasteht, ist **durchgestrichen, mit „steht schon da“ und von Anfang an abgewählt**. „Ausgewählte übernehmen“
  setzt den Baustein **an die Stelle der Zeile**, ersetzte Zeilen fallen weg – eine Zeile mit eingerückten Unterzeilen, eine inzwischen geänderte oder gelöschte Zeile bleibt
  unangetastet. Alles geschieht in **einem** Schritt: ein „Rückgängig“ macht die ganze Übernahme zurück. Ohne vorhandenen Text ist der Auftrag wie bisher. Regeln:
  `shared/protokolle/ki.ts` (`vorhandeneZeilen`, `namenSuchtext`, `antwortLesen`, `uebernahmePlanen`) und `shared/protokolle/doppelt.ts` (Wortvergleich).

### Geändert (Protokolle)

- **Beschluss, To-Do und Termin sind ruhiger (W12, „Stil A“).** Keine getönten Kästen mehr, sondern ein schmaler Farbrand links (Beschluss grün, Termin blau, To-Do grau) mit
  kleinem Etikett „BESCHLUSS“, blauem fettem Datum beim Termin und einem Kreis beim To-Do; Wer und Frist stehen leise ohne Rahmen. Im **Editor, in der Lese-Ansicht
  (hell und dunkel) und im PDF** sieht es gleich aus; Bausteine hintereinander rücken enger zusammen.

### Neu (Musik-App + Dienstplaner)

- **Infos der Dienstgruppen direkt in der Zelle bearbeiten.** Im Bearbeiten-Modus bleiben die gewählten Info-Spalten (z. B. Technik) am Rechner und iPad **stehen wie in der Ansicht** – statt einer Zeile unter dem Eintrag. Eine Zelle anklicken öffnet ein Textfeld in der Zelle; **gespeichert wird beim Verlassen** (nur bei Änderung), **Esc verwirft**. Schlägt das Speichern fehl, geht die Zelle mit dem eingegebenen Text wieder auf und nennt den Fehler; hat inzwischen jemand anderes dieselbe Info geändert, speichert das nächste Verlassen trotzdem (wie „Trotzdem speichern“ im Punkt-Fenster). Ist der Ablauf abgeschlossen, zeigt ein Klick den Sperr-Hinweis. Am Handy und in der Matrix bleibt es, wie es war (Zeile unter dem Punkt bzw. keine Infos; geändert wird im Punkt-Fenster). Gilt auch für Ablaufvorlagen. Die Einführung des Bearbeitens (Musik-App) hat dafür einen Schritt „Infos je Gruppe“ und startet einmal neu (`setlist-edit-v9`).

### Intern (Musik-App + Dienstplaner)

- Die Info-Tabelle (Raster, Kopfzeile, Spaltenbreiten, waagerechtes Scrollen) ist ein gemeinsamer Baustein (`ui/ablauf/InfoTabelle.tsx` + `infoTabellenRegeln.ts`) für Ansicht und Bearbeiten-Liste; vorher stand die Rechnung nur in `AblaufListe`. Das Bearbeiten spiegelt geänderte Infos jetzt sofort in der Liste (`infosErsetzt`) – das nützt auch dem Punkt-Fenster.

### Neu (Protokolle)

- **Tabellenzellen farbig füllen (W11).** Im Menü an Zelle, Zeile und Spalte der Tabelle steht jetzt **„Farben“** (nur der Hintergrund, die neun Farben des Editors).
  Lese-Ansicht und PDF zeigen die Farbe, die Ansicht auch im Dunkelmodus. Die Schriftfarbe je Zelle gibt es bewusst nicht (das PDF kennt sie nicht; markierter
  Text hat seine eigene Farbe).
- **Aufzählungen in Tabellenzellen (W11).** Eine Zelle nimmt nur Text, keine Listenblöcke – darum ist die Aufzählung dort Text: „- “ oder „\* “ am Zeilenanfang
  (Zellanfang oder nach einem Zeilenumbruch) wird „• “, „1. “ bleibt „1. “. **Enter** auf so einer Zeile setzt die Aufzählung in **derselben Zelle** fort („• “ bzw. die
  nächste Nummer), **Enter auf einer leeren Aufzählungszeile** nimmt das Zeichen weg und beendet sie. Wo keine Aufzählung steht, springt Enter weiter wie bisher in die
  Zelle darunter; Umschalt+Enter macht wie bisher nur einen Zeilenumbruch. Die Regel steht in `shared/protokolle/zellenListe.ts`.

### Geändert (Protokolle)

- **Aufzählungszeichen überall gleich (W11): • ◦ –.** Ebene 1 „•“, Ebene 2 „◦“, Ebene 3 und tiefer „–“ – im Editor, in der Lese-Ansicht und im PDF. Vorher
  zeigte der Editor • ◦ ▪, die Lese-Ansicht Scheibe/Kreis/Quadrat und das PDF auf jeder Ebene „•“. Eine Quelle (`aufzaehlungsZeichen`), das PDF kennt jetzt die Ebene einer
  Aufzählung; ein Wächter-Test vergleicht die Zeichen in den beiden Stilen. Die Schrift der PDFs hat „◦“ nicht – es wird als kleiner Kreis gezeichnet.
- **Zeilenumbrüche in der Lese-Ansicht:** Ein Zeilenumbruch im Text (Umschalt+Enter, Zeilen einer Aufzählung in der Zelle) erschien dort bisher als Leerzeichen und
  steht jetzt als Umbruch. Im PDF war er schon immer einer; eine am Ende leere Zeile in einer Zelle (nach beendeter Aufzählung) erzeugt dort keine Leerzeile mehr.

### Neu (Website)

- **Maße ziehen in der Vorschau:** Die **Spaltenbreite** lässt sich am Griff in der Lücke zwischen zwei Spalten ziehen – er rastet auf die
  Aufteilungen ein, die es für die Spaltenzahl gibt (bei zwei Spalten 1 : 1, 2 : 1, 1 : 2), gestrichelte Rastlinien und ein Chip „Aufteilung 2 : 1“
  zeigen es, die Seite folgt live. Bei drei und vier Spalten gibt es nur eine Aufteilung: Der Griff ist gedämpft und sagt, wo man die Spaltenzahl ändert.
- Der **Abstand** lässt sich an der Pille unten mittig ziehen („Abstand oben & unten: Normal“): senkrecht ziehen rastet auf Kein, Klein, Normal, Groß ein;
  gestreifte Bänder oben und unten zeigen die Höhe (auch auf dunklen Flächen sichtbar), der Chip nennt die Stufe. Es ist **ein** Wert für oben und unten.
  Ein Klick ohne Ziehen öffnet wie bisher „Gestalten“.
- **Esc** bricht beide Züge ab; mit Pfeil links/rechts am Spalten-Griff und Pfeil hoch/runter an der Pille geht es auch mit der Tastatur. Beide Änderungen
  sind Schritte für **Rückgängig/Wiederholen**. Redakteure dürfen beides, am Handy bleibt alles beim Fenster „Gestalten“.

### Intern (Website)

- Neue Nachrichten `aufteilung` (Abschnitt + Name aus `AUFTEILUNGEN`, nur mit der Spaltenzahl des Abschnitts) und `abstand` (Abschnitt + Stufe aus dem
  Schema), beide streng geprüft. Regeln an **einer** Stelle in `shared/website/bearbeiten.ts`: `aufteilungGleicheSpalten`, `aufteilungZiehen`,
  `gestaltungAendern` (nutzt auch das Fenster „Gestalten“). Die Rastung rechnet im Kern der Ebene (`ebene.kern.txt`) aus den Namen der Aufteilungen
  und den **am echten Stylesheet gemessenen** Pixelhöhen der Stufen (Probe-Abschnitte) – keine feste Liste im Skript.

### Neu (Website)

- **Ziehen in der Vorschau:** Abschnitte und Bausteine lassen sich am Griff ziehen – auch in eine andere Spalte, in einen anderen Abschnitt und in eine leere
  Spalte. Eine Linie zeigt die Stelle, die Zielspalte ist gestrichelt, am Rand scrollt die Seite von selbst, **Esc** bricht ab. Die Pfeiltasten am Griff
  verschieben weiter. Die Knöpfe „nach oben/unten“ fallen am Computer weg (am Handy bleiben sie).
- **Rückgängig und Wiederholen** für Änderungen an der Seite (Verschieben, Einfügen, Kopieren, Löschen, getippter Text, „Fertig“ im Fenster): zwei stille Knöpfe in
  der Kopfzeile und Strg/Cmd+Z, Umschalt+Strg/Cmd+Z, solange kein Textfeld offen ist. Der Verlauf gilt für die offene Seite in dieser Sitzung; hat jemand anderes
  inzwischen gespeichert, wird nicht darüber geschrieben.

### Intern (Website)

- Das Verschieben rechnet an **einer** Stelle (`abschnittVerschiebenNach`, `bausteinVerschieben` in `shared/website/bearbeiten.ts`); `abschnittVerschieben` (hoch/runter)
  rechnet darüber. Neue Nachricht `verschieben` (nur Zahlen), `hoch`/`runter` entfallen; `rueckgaengig`/`wiederholen` für Tasten im `iframe`.

### Neu (Website)

- **Neue Bedien-Schicht in der Vorschau (W3c-1, am Computer).** Fährt man über einen Abschnitt, steht seine **Leiste auf der Oberkante**
  (Griff · nach oben · nach unten · Gestalten · kopieren · löschen), über einem Baustein **eine** helle Leiste mit dem Stift (öffnet das bisherige
  Fenster), unten mittig die **Abstand-Pille** (öffnet „Gestalten“), an der Grenze zweier Abschnitte **Abschnitt einfügen**, in einer Lücke zwischen
  Bausteinen ein **+**. Alles hell mit Rand und Schatten – auf weißem, sanftem und dunklem Hintergrund gleich gut zu lesen. **Nie über Text und nie
  übereinander:** Eine Kollisionsregel (Rangordnung, Ausweichen, Ausblenden; `ebene.kern.txt`, mit Tests) sucht jedem Element einen freien Platz. Der Griff
  verschiebt vorerst mit den Pfeiltasten; das Ziehen kommt mit W3c-2. Am Handy bleibt alles wie bisher: Fenster.
- **Text direkt tippen.** Überschrift, Akzentzeile, Text (auch in Bild+Text) und die Beschriftung eines Knopfes lassen sich in der Vorschau anklicken und
  an Ort und Stelle schreiben. Beim Markieren erscheint eine kleine Leiste: **fett, kursiv, Link, Liste, Zwischenüberschrift**. Esc bricht ab; Klick daneben
  (bei Überschrift, Akzentzeile und Knopf auch die Eingabetaste) übernimmt – erst dann wird gespeichert, **während des Tippens wird nicht neu gezeichnet**.
  Eingefügtes ist immer reiner Text. Rückgängig/Wiederholen (Strg/Cmd+Z, Umschalt+Strg/Cmd+Z) gelten im Text. Geschrieben wird ohne den veralteten
  `execCommand`: Der Text wird als Blöcke gelesen und gezeichnet, Fett/Kursiv/Link/Liste rechnet der Kern.
- **Links prüft der Rahmen:** Die Adresse im Link-Feld geht an die Erweiterung und wird mit der echten Regel (dieselbe wie beim Rendern) geprüft;
  nicht erlaubt (zum Beispiel `javascript:`) → ruhiger Hinweis, kein Link.
- **Escape im Markdown:** Ein Backslash macht das folgende Zeichen zum Zeichen – `\*`, `\_`, `\[`, `\]`, `\(`, `\)`, `\\`, `\#`, am Zeilenanfang auch
  `\-` und `1\.`. **Getippter Text erscheint so exakt, wie er getippt wurde** (ein `*` oder ein `- ` am Zeilenanfang wird nicht mehr zur Formatierung);
  der Rückweg setzt die Backslashes selbst. Vorhandene Texte ohne Backslash rendern unverändert. Zusätzlich: `***text***` ist fett **und** kursiv.
- **Sicher:** Der getippte Text kommt nur an, wenn dasselbe Feld vorher als „wird getippt“ gemeldet wurde; „Eigenes HTML“ ist nie tippbar; Links mit
  ungültiger Adresse machen die ganze Nachricht ungültig; eine Formatierung, die sich nicht genau speichern lässt (zum Beispiel kursiv direkt neben
  fett ohne Leerzeichen), wird **nicht** übernommen – mit Hinweis, der Text bleibt. Ist die Seite von jemand anderem gesperrt, gibt es nur das Ansehen.

### Geändert (Website)

- Das Fenster „Baustein bearbeiten“ nennt unter dem Text den Backslash („Ein \ davor macht ein Sonderzeichen zum normalen Zeichen“).
- `?demo=seiten` (nur Entwickeln): „Unsere Gruppen“ hat jetzt Beispiel-Inhalt zum Ausprobieren (Text mit Fett, Link und Liste, dunkler Abschnitt, Eigenes HTML).

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf den Stand v1.4.0 gebracht: „Jeder für sich“ aus Sicht eines Mitarbeiters, Verlauf
  nur für die Leitung, klappbare Abschnitte im To-Do-Fenster.

### Geändert (Protokolle)

- **„Jeder für sich“ – ein Mitarbeiter sieht nur seinen Teil (W10).** Für ihn ist es einfach **seine** Aufgabe: kein Zähler („0/14“), keine anderen
  Zuständigen (weder Namen noch Gesichter), kein „Wer ist fertig?“. Im Fenster steht ein großer Haken **„Ich habe es erledigt“** (erledigt: „Erledigt · am …“,
  nochmal tippen nimmt zurück). **Sein Teil ist sein Stand:** Ist er fertig, steht das To-Do bei ihm unter „Erledigt“ – im Board, in Liste und Tabelle, in den
  Zahlen der Startseite, im Filter „länger erledigt“ und in der Suche; die Karte ist durchgestrichen mit „Von dir erledigt am …“. Sonst steht es unter „Offen“,
  auch wenn der Gesamtstand „in Arbeit“ ist. Im Board setzt das Ziehen nach „Erledigt“ oder „Offen“ nur den eigenen Teil. Eine Regel (`standFuer`, `sichtFuer`,
  `toDoRechte.teile`) statt vieler Kopien.
- **Verlauf nur für die Leitung.** Ein Mitarbeiter sieht den Verlauf eines To-Dos nie (in keinem Fall); die **Notizen** sieht er alle, als Liste über dem Notizfeld
  (Text, wer, wann).
- **Fenster der Leitung aufgeräumt:** **Zuständig**, **Wer ist fertig?** und **Verlauf** sind zugeklappt und sagen in einer Kurzzeile, was darunter steht
  („Alle (14) · Jeder für sich“, „2 von 14 fertig“ mit Balken, „5 Einträge · zuletzt Do, 19.11.“). Aufgeklappt stehen die Personen in zwei Spalten (am Handy
  in einer); „Außerhalb der Gruppe“ und der Umschalter Gemeinsam / Jeder für sich gehören zu „Zuständig“. Bei einem neuen To-Do steht „Zuständig“ offen.
- **Startseite, Gruppe „Deine Gruppen“:** Die Zahl der offenen To-Dos zählt jedes To-Do so, wie es für mich steht.

### Behoben (alle Apps)

- **Datumsfelder in Safari:** Das Datum klebte im Feld oben statt mittig (zuerst im To-Do-Fenster bei „Bis“ aufgefallen). Der gemeinsame Baustein
  `datumsfeld` zentriert es jetzt bei jeder Feldhöhe; die Höhen bleiben gleich. Das gilt für alle Datumsfelder in allen Apps.

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v0.13.0 gebracht.

### Neu (Website)

- **Freigabe (W3b-2):** Ein **Redakteur** sieht an jeder Seite, wo sie steht (**Entwurf · Eingereicht · Zurück · Online · Geändert**) und
  **reicht sie zur Prüfung ein**; ändern darf er danach weiter, die Leitung sieht immer den neuesten Entwurf. Statt „Seite löschen“ gibt es für
  Redakteure **„Löschen anfragen“** – die Seite bleibt, bis die Leitung entscheidet. Der Status liegt als eigener Wert je Seite in „Entwürfe“
  (er streitet nicht mit dem Speichern der Seite).
- **Reiter „Freigaben“:** Die Leitung sieht alles, was vom Online-Stand abweicht – eingereichte Seiten zuerst, dann „Löschen angefragt“,
  Zurückgegebenes, Änderungen, Menü, Einstellungen und Aussehen, zuletzt Seiten, die nur noch online stehen –, mit Vorschau (echter Renderer),
  **Freigeben**, **Mit Anmerkung zurück**, **Löschen und offline nehmen** / **Ablehnen**, **Offline nehmen** und **Alles freigeben**
  (die eingereichten Seiten, das Menü und die Einstellungen – nacheinander, es bricht beim ersten Fehler ab; nicht eingereichte Entwürfe gehören
  nicht dazu). Redakteure sehen dort nur ihre eigenen Seiten, zum Ansehen. Ein **Zähler am Reiter** zeigt, was wartet.
- **Freigeben schreibt zum ersten Mal in „Veröffentlicht“:** der Entwurf unverändert, danach wird nachgelesen, dass dort derselbe Stand steht –
  erst dann verschwindet der Status. Scheitert etwas (Netz, kein Recht), gilt nichts als online, der Status bleibt, und die Meldung sagt, was
  nicht geschah. Die Leitung kann auch direkt aus dem Reiter „Seiten“ veröffentlichen („⋯“ → „Veröffentlichen“).
- **Online-Stand:** Alle Rollen lesen „Veröffentlicht“ und vergleichen die Prüfsumme je Seite, Menü und Einstellungen mit dem Entwurf („nie
  veröffentlicht“, „online, unverändert“, „geändert seit der Freigabe“, „online, aber Entwurf gelöscht“). Dasselbe noch einmal zu speichern macht
  eine Seite nicht „geändert“.

### Geändert (Website)

- „Seite löschen“ nimmt eine Seite, die schon online steht, nicht von der Website – sie wird danach unter „Freigaben“ offline genommen (der
  Hinweis im Fenster sagt es).

### Neu (Dienstplaner)

- **Pause wirkt** (Scheibe PL-3). Wer in der Personenliste einer Dienstgruppe pausiert („bis“ einschließlich, ohne Datum unbefristet), wird für
  **diese Dienstgruppe** nicht mehr erinnert und vom Zauberstab nicht mehr vorgeschlagen; in „Wer kann?“ stand sie schon unter „Kann nicht“.
  - **Erinnern:** Ein Termin gilt für eine pausierte Person nicht als offen. Ist dadurch nichts mehr offen, bekommt sie keine Mail; die Mail
    nennt nur die nicht pausierten Termine. Im Fenster steht ruhig „N Personen werden wegen Pause nicht erinnert.“ (nur wenn N größer als 0).
  - **Zauberstab:** Wer an dem Termin pausiert, wird nie vorgeschlagen – wie ein Abwesender. In der Auswahl steht die Person unter „Passt eher nicht“
    mit „Pause bis …“; von Hand wählen lässt sie sich weiterhin.
  - **Bleibt, wie es ist:** Selbst antworten und eingeteilt werden geht weiter. Eine Pause einer anderen Dienstgruppe wirkt nicht; eine Pause, die vor
    dem Termin endet, auch nicht.

### Intern (Dienstplaner)

- Die Regel steht nur in `pauseAm` (`personenliste.ts`): `fehlendeInGruppe` (neu: `personenlisten`, Ergebnis `pausiert`, dazu `pausiertAusgelassen`)
  und `bewerte` im Zauberstab (neu: `ZauberPlatz.personenliste`, `Bewertet.pause`, über `pauseDerPerson` – dieselbe Funktion wie „Wer kann?“).
  Die Liste kommt aus `EntwuerfeDaten.personenlisten` in `ErinnernFenster` und `ZauberstabFach`. Die Demo hat Pausen, an denen man beides sieht.

## [2.41.0] – 2026-11-20

### Geändert (alle Apps)

- **Fenster statt Blatt von unten.** Am Handy öffnen „⋯“, die Ansichtswahl („Matrix ⌄“, „Termine ⌄“, „Kommende ⌄“ …) und das schwebende Plus mit mehreren Möglichkeiten („Neu“ in den Protokollen, Eintrag hinzufügen im Ablauf) ihre Auswahl jetzt als **Fenster in der Mitte** – mit Titel, ✕ und den Einträgen als Liste, wie jedes andere Fenster. Das Blatt mit dem Griff unten ist weg; ✕, Escape und ein Tipp daneben schließen. Am iPad und Rechner bleiben es die kleinen Menüs am Knopf.
- **Gewohnheit: Das Fenster liegt immer ganz oben.** Vorher lag in „Wann kann ich?“ das grüne Plus über dem offenen Fenster „Zeitraum eintragen“. Jetzt liegt jedes Fenster und jede Rückfrage über dem Plus, der Reiterleiste und Leisten wie „3 Entwürfe … Ansehen & senden“ – in allen Apps.

### Intern

- Ursache des Plus über dem Fenster: `Sheet` und `ConfirmDialog` hingen im Inhalt der Seite. Ein Kasten darüber mit eigenem Stapel (in „Wann kann ich?“ die klebende Leiste mit `position: sticky; z-index: 2`) sperrte das Fenster mit seinen 100 dort ein; das Plus (Ebene 3) lag darüber. Jetzt zeichnen sich beide über den neuen Baustein `FensterEbene` (`ui/fenster`) als Kind direkt unter `#root`; die Ebenen stehen als `--ebene-fenster` (2600), `--ebene-bestaetigung` (2700) und `--ebene-hinweis` (2800, `Toast`) in `_variables.scss`. Wächter: `ebeneFenster.test.ts` (Ebenen geordnet, kein zweites Fenster-Gerüst), `FensterEbene.test.tsx`.
- `AuswahlBlatt` heißt `AuswahlFenster` und ist ein `Sheet` (`knoepfe={null}`); `MehrMenue`, `AnsichtWahl`, `HinzufuegenMenue` und `useAblaufBearbeiten` rufen es auf. Fenster liegen im DOM nicht mehr im Inhalt der Seite: Tests suchen den Schleier über `getByRole('dialog').parentElement`, nicht über `container`.

### Neu (Website)

- **Rechte beim Einrichten (W3b-1):** Beim Einrichten wählt ein Admin **je Rolle der Gruppe „Website“** die Stufe – **Kein Zugriff,
  Redakteur oder Leitung** (vorbelegt: Rollen mit Leiter-Kennzeichen = Leitung, alle anderen = Redakteur). Die Erweiterung setzt die
  Rechte in ChurchTools selbst und liest nach, ob sie übernommen wurden. **Redakteure** bearbeiten die Entwürfe und dürfen
  „Veröffentlicht“ nur lesen; die **Leitung** darf zusätzlich in „Veröffentlicht“ schreiben. Entzogen wird nur, was auf die beiden
  Kategorien der Website zeigt – von Hand gesetzte Rechte anderswo bleiben.
- **„Wer darf was“ im Fenster „Einstellungen“:** Dieselbe Liste später noch einmal, mit „Rechte setzen“. Die Stufe wird **nicht
  zusätzlich gespeichert**, sondern aus den Rechten in ChurchTools abgeleitet; Rechte, die von Hand verändert wurden, zeigt die Liste
  als „Weicht ab“. Sehen und setzen darf das nur, wer in ChurchTools „Personen administrieren“ hat.
- **Hinweis beim Start (nur für diese Admins):** Haben die Rollen keine oder abweichende Rechte, steht oben ein ruhiger Hinweis mit
  dem Weg zu „Wer darf was“.
- **Redakteure in der Oberfläche:** Reiter „Seiten“ und „Freigaben“; **kein** Aussehen, **keine** Einstellungen, kein Menü in „Seite
  einstellen“ (Menütitel ziehen dem Seitentitel weiter nach) und kein Baustein „Eigenes HTML“. Einreichen und Freigeben folgen mit
  W3b-2.

### Geändert (Website)

- **Zugang aus den eigenen Rechten:** Wer die Website bearbeiten darf, ergibt sich jetzt aus den **Rechten der Person an den
  Kategorien** (Schreiben in „Entwürfe“ und „Veröffentlicht“ = Leitung, nur „Entwürfe“ = Redakteur) – nicht mehr daraus, ob sie die
  Gruppe leitet. Vorher bekam eine Leitung ohne Rechte den Editor gezeigt, und Speichern scheiterte. Leitet jemand die Gruppe, hat
  aber noch keine Rechte, sagt der Hinweis, dass ein Admin sie unter Einstellungen → „Wer darf was“ einrichtet. **Für bestehende
  Einrichtungen:** Die von Hand gesetzten Rechte genügen weiter; wer Redakteure oder weitere Rollen will, setzt sie in „Wer darf was“.

### Intern (alle Apps)

- **Rechte an Gruppenrollen als gemeinsamer Baustein:** Lesen, Rechte-Nummern aus den Definitionen, Soll gegen Ist, Entziehen,
  Nachschieben und Nachlesen stehen in `shared/ct/rollenRechte.ts` (aus den Protokollen gehoben) – Protokolle und Website nutzen
  denselben Ablauf. Das Verhalten der Protokolle bleibt gleich, ihre Tests sind unverändert grün.

### Neu (Dienstplaner)

- **Die Personenliste lässt sich bearbeiten** (Scheibe PL-2, Entwurf `personenliste.html`, Variante B). Im „⋯“-Menü von Planen gibt es
  den neuen Eintrag **„Liste bearbeiten“** – er steht da, wo man die Liste mindestens einer gezeigten Dienstgruppe ändern darf
  (dieselben Rechte wie bei den Entwürfen) und wechselt bei Bedarf nach „Personen“. Im Modus steht unter der Werkzeugzeile ein blaues Band
  mit **„Tags verwalten …“** und **„Fertig“**. Alles gilt **für alle Planer der Dienstgruppe**.
  - **Reihenfolge:** Jede obere Zeile hat vor dem Bild einen **Griff**; am Griff ziehen (Maus, Finger, Tastatur) ordnet die Zeile im
    Block um und speichert die Reihenfolge der Dienstgruppe – sie gilt in allen Blöcken dieser Gruppe, in „Wer kann?“ und im PDF. Wer
    pausiert oder ganz abwesend ist (blass unten), hat keinen Griff.
  - **Personen-Fenster:** Im Modus öffnet der Klick auf einen Namen ein Fenster (immer in der Mitte, auch am Handy) mit den **Tags bei
    diesem Dienst** (Häkchen aus der festen Liste der Dienstgruppe) und der **Pause in der Dienstgruppe** (Keine · Bis Datum, einschließlich ·
    Ohne Ende). Ohne Tags führt ein Hinweis zu „Tags verwalten“.
  - **„Tags verwalten“:** Name und Kürzel (1–2 Zeichen, großgeschrieben) je Tag, „+ Tag“ legt einen an, das Kreuz löscht – ein gelöschter Tag
    verschwindet bei allen Personen. Die Dienstgruppe wählt man oben (nur Gruppen, die man ändern darf).
  - **Ohne Recht** in einer Gruppe gibt es dort keine Griffe, und der Name setzt weiter den Fokus. Ein Wechsel der Ansicht beendet den Modus.
  - **Wenn ein anderer Planer schneller war:** Nichts wird überschrieben; ein ruhiger Hinweis sagt es, der neue Stand ist geladen, das
    Fenster bleibt mit der Eingabe offen. Ein vorübergehender ChurchTools-Fehler verliert nichts und wiederholt nichts von selbst.
  - Angezeigt wird nur, was nach dem Speichern **nachgelesen** wirklich in ChurchTools steht.

### Intern (Dienstplaner)

- **Schreiben der Liste:** `personenlisteSpeichern` (`shared/dienstplan/personenlisteSpeichern.ts`, eigene Datei, weil `entwuerfe.ts` die Liste
  liest) – frisch lesen, Version vergleichen, anlegen (POST) oder ändern (PUT), doppelte Werte (zwei gleichzeitige POST) beim Schreiben mitlöschen,
  nachlesen, nie automatisch wiederholen; Gründe wie bei den Entwürfen (`abgemeldet`, `kein-recht`, `konflikt`, `voruebergehend`,
  `nicht-angekommen`, `zu-gross`). Gemeinsame Teile stehen nur einmal: Gewinner-Regel (`gewinnt`), `grundAus` und `schubladeLesen` in `entwuerfe.ts`,
  neu **`nachleseUrteil` in `shared/ct/modulDaten.ts`** (das Urteil nach dem Nachlesen: angekommen · Konflikt · sonst) – `entwurfSpeichern`,
  die Personenliste und der Baustein `versionierterWert` (Organigramm, Gebetsabend) rufen alle diese eine Regel auf. `Schubladeninhalt` nennt für die
  Liste den Wert (`listeWert`) und die Doppelten (`listeDoppelt`).
- **Reine Änderungen** in `shared/dienstplan/personenliste.ts`: `reiheSetzen`, `reiheNachZiehen`, `tagsSetzen`, `pauseSetzen`, `tagListeSetzen`
  (+ `tagKuerzel`, `neueTagId`). Sie setzen **absolute** Werte, damit ein Versuch, der doch angekommen ist, als „schon gespeichert“ erkannt wird,
  und liefern nur, was `personenlisteAus` wieder liest (Kürzel nie leer, Datum geprüft).
- Oberfläche: `useListeBearbeiten` (Modus, Rechte, Übernahme ins Raster), `PersonFenster`, `TagsVerwaltenFenster`, `ZiehZeile`; der Anschluss
  (`EntwurfAnschluss.personenliste`) und `useEntwuerfe.setzeListe` übernehmen die bestätigte Liste in die geladenen Daten.
- Die Demo (`?demo`) kann in die Schubladen von Musik und Technik schreiben – Reihenfolge, Tags und Pause lassen sich durchklicken.

### Geändert (Organigramm)

- **„Neue Gliederung“ ist kein Reiter mehr**, sondern liegt im **⋯** des Reiters Organigramm (nur für Gruppen-Admins, wie
  bisher). Sie öffnet als eigene Seite mit **‹ Organigramm** zum Zurückgehen; die Adresse `#gliederung` funktioniert
  weiter. Gewohnheit: Neue Gliederung findest du jetzt im ⋯ des Reiters Organigramm.
- Am Handy heißt der Reiter **„Kinder & Jugend“** kurz **„Kinder“** – die Leiste unten bricht nicht mehr um. Am Rechner und
  iPad bleibt der volle Name.

### Intern (Organigramm)

- Die Reiterleiste kennt eine optionale **Kurzbeschriftung fürs Handy** (`Reiter.kurz`, `ui/bedienung/ReiterLeiste`).

### Geändert (Dienstplaner)

- **„Planen“ am Handy:** Im Abschnitt „Ablauf“ eines Termins ist „Bearbeiten“ jetzt derselbe Knopf wie im Ablauf der
  Musik-App und der Termin-Ansicht – mit Rahmen statt eines frei stehenden Stifts, im Bearbeiten das blaue **„Fertig“**.
  Am iPad und Rechner steht das Wort dabei, am Handy wie überall nur das Symbol.

### Geändert (Dienstplaner)

- **Der Ablauf in der Termin-Ansicht ist jetzt wie in der Musik-App.** Ein Tipp auf einen Punkt zeigt alles dazu (Position, Davor/Danach –
  das gab es seit der Einzelansicht schon); neu ist der **Kopf in Stufen**: beim Ansehen **Live**, **Musik-App**, **⋯** und **Bearbeiten**;
  im Bearbeiten das grüne **Eintrag hinzufügen** (am Handy der grüne Kreis), **⋯** und das blaue **Fertig**.
- **Gewohnheit: Der Stift an jeder Zeile entfällt.** Im Bearbeiten die **Zeile antippen** – das Fenster „Punkt bearbeiten“ geht auf wie bisher.
  Auch die Matrix in „Planen“ (Ablauf bearbeiten) und der Ablauf am Handy zeigen keinen Zeilen-Stift mehr; Plus und Papierkorb beim
  Darüberfahren bleiben.
- **Gewohnheit: Spalten, Ablauf zeigen, Als Vorlage und Neu aufsetzen liegen im „⋯“-Menü.** Beim Ansehen: **Spalten wählen** (ein kleines
  Fenster mit Häkchen, statt des Knopfs „Spalten“) und **Ablauf zeigen** (statt eines eigenen Knopfs). Beim Bearbeiten: **Als Vorlage …**
  (nur mit dem Recht) und **Neu aufsetzen …** (statt der Links in der Hinweiszeile). **Live** und **Musik-App** bleiben sichtbar im Kopf.
- **„+ Ablauf anlegen“ ist das leise gestrichelte Feld** (wie in der Musik-App) – bei einem Termin ohne Ablauf in der Termin-Ansicht, in
  „Planen“ am Handy und in leeren Spalten der Matrix; vorher ein Rahmen-Knopf bzw. ein blau gestrichelter Knopf.

### Intern

- `TerminAblauf` reicht statt `spaltenKnopf`/`zeigenKnopf` ein `mehrKnopf` (`MehrMenue`) an den Aufrufer und nutzt `linksImMenue`/`ohneStift`
  aus `useAblaufBearbeiten`, `InfoSpaltenFenster` und `LeisesPlus` – dieselben Bausteine wie die Musik-App. Die Obergrenzen im Wächter
  `bedienKnoepfe` für den Dienstplaner sinken auf 78 Knöpfe und 21 feste Höhen. Eine Dienstplaner-Einführung mit Zielen am Stift gibt es
  nicht – Tour-Versionen unverändert.

### Geändert (Protokolle + Anmeldungen + Organigramm)

- **„Neu anlegen“ ist am Handy überall der schwebende grüne Kreis mit „+“** (unten rechts über der Reiterleiste) statt eines grünen Quadrats in der Kopf- oder Werkzeugzeile – wie schon in Dienstplaner, Website und Musik-App. Am Rechner und iPad bleibt es der grüne Knopf. Betroffen: **Protokolle** (Neues To-Do, Neu ⌄ in den Sitzungen – das Plus öffnet dasselbe Menü als Blatt von unten –, Neues Protokoll auf der Startseite), **Anmeldungen** (Neue Veranstaltung, Neue Nachweis-Art, Neue Regel, Von Hand) und **Organigramm** (Neuer Bereich im Plan). Rechte und Bedingungen sind unverändert: Wer den Knopf sah, sieht das Plus.
- Am Rechner behalten „Neues To-Do“ und „Neues Protokoll“ ihren Hinweistext („auch ohne Protokoll“, „ohne Termin“); das Plus am Handy trägt nur den Namen.

### Intern

- Neuer Wächter `ui/design/neuNurSchwebend.test.ts`: `KopfKnopf neu` darf nur noch in `ui/bedienung` stehen (`useNeuAnlegen`, `HinzufuegenMenue`); jede Seite nimmt einen der beiden Bausteine und bekommt den Handy-Zweig mit.

### Geändert (Musik-App)

- **Termine am Handy:** Bei Terminen ohne Ablauf steht „+ Ablauf anlegen“ jetzt unter dem Titel statt rechts daneben –
  die Titel werden nicht mehr abgeschnitten. Am Rechner und iPad bleibt das Feld rechts.

### Neu (Protokolle)

- **To-Dos vorschlagen (W9b):** Mitglieder (wer in der Gruppe keine Protokolle schreibt) können der Gruppe ein To-Do
  **vorschlagen**; die Leitung übernimmt oder lehnt ab.
  - **„Neues To-Do“ als Mitglied:** oben die Wahl **„Für mich | Vorschlag an die Gruppe“**. Ein Vorschlag hat Text, „Bis“,
    „Warum? (optional)“ und die Gruppe – wer es macht, legt die Leitung beim Übernehmen fest. Die Leitung sieht die Wahl
    nicht; sie legt wie bisher an.
  - **Bereich „Vorgeschlagen“** im Reiter To-Dos, über der Liste und über dem Board, einklappbar (das Gerät merkt es). Die
    Leitung sieht alle offenen Vorschläge ihrer Gruppen („N warten auf dich“), ein Mitglied nur die eigenen („wartet auf die
    Leitung“). Abgelehnte stehen sieben Tage mit der Begründung da und lassen sich mit „×“ ausblenden – dieselben Regeln und
    dieselbe Zeile wie bei den Vorschlägen für Tagesordnungspunkte. Gibt es nichts zu zeigen, fehlt der Bereich.
  - **Wer vorschlug:** „Ändern“ und „Zurückziehen“, solange der Vorschlag offen ist (zurückgezogen wird nur vermerkt, nie
    gelöscht). **Die Leitung:** „Übernehmen …“ öffnet das Fenster **„Vorschlag übernehmen“** – vorausgefüllt, dort wählt sie
    die Zuständigen; aus demselben Eintrag wird ein gewöhnliches To-Do (Notiz und Verlauf bleiben). „Ablehnen …“ fragt nach
    einer Begründung, die der Vorschlagende sieben Tage lang sieht.
  - **Ein Vorschlag ist kein To-Do:** Er steht in keiner Liste, keinem Board, keiner Zahl (Startseite, Hinweis am Reiter,
    „Das mache ich“), keiner Suche, keinem PDF und keinem Protokoll – erst das Übernehmen macht ihn dazu. Das wird beim
    **Lesen an einer Stelle** getrennt (`aufgabenAusRoh`, `istToDoVorschlag`), nicht in jeder Ansicht einzeln. Die normalen
    To-Do-Wege (Haken, Status, Notiz, Löschen, „Das mache ich“) lehnen einen Vorschlag mit einem verständlichen Satz ab; die
    Rechte stehen in `toDoRechte` (Fall „Vorschlag“) und `vorschlagVerboten` und gelten auch beim Speichern.
  - Alte Einträge bleiben unverändert gültig (das Kennzeichen `vorschlag` ist neu und optional).

### Geändert (Website)

- **„Neue Seite“ ist jetzt grün** wie jedes „Neu anlegen“ in den Erweiterungen (Regel R3 der ruhigen Bedienung): am Rechner
  der grüne Knopf unter der Seitenliste, am Handy das runde grüne Plus unten rechts.

### Neu (Dienstplaner)

- **Die Personenliste einer Dienstgruppe wird angezeigt** (Scheibe PL-1 – nur Ansehen; Anlegen und Ändern kommen mit PL-2).
  Sie liegt als **ein Wert je Dienstgruppe** in der Schublade der Entwürfe und enthält die **Reihenfolge** der Personen, **Tags**
  (z. B. „Begleitung“ mit Kürzel „B“) je Person und Dienst und die **Pause** je Person (bis zu einem Datum oder ohne Ende).
  Ohne gespeicherte Liste sieht alles genau so aus wie bisher.
  - **„Personen“:** Die Zeilen eines Dienstes stehen in der gespeicherten Reihenfolge, wer fehlt, danach alphabetisch. Wer an allen
    gezeigten Terminen **pausiert** oder **ganz abwesend** ist (und dort nicht eingeteilt), steht **unten im Block, blass**, unter der
    Zeile „In Pause oder ganz abwesend · N“ – bleibt aber einteilbar. Bei einer Pause steht „Pause bis 31.01.27“ statt „auch …“.
    Die **Tags** erscheinen als kleines **Kürzel unten rechts am Personenbild**, der volle Name steht beim Darüberfahren; unter der
    Legende „Antwort der Person“ nennt eine Zeile **„Tags:“** alle Kürzel der gezeigten Dienste.
  - **„Wer kann?“:** Hat die Dienstgruppe eine Reihenfolge, steht jeder Abschnitt (bzw. die eine Liste) in dieser Reihenfolge –
    die Überschrift sagt „In der Reihenfolge der Personenliste“; „N× im Monat“ bleibt sichtbar. Wer **pausiert**, steht unter
    „Kann nicht / abwesend“ (in der einen Liste blass am Ende) mit „Pause bis …“. Die Kürzel stehen grau hinter dem Namen.
  - **PDF „Personen“:** Bei „Eine Gruppe“ in der gespeicherten Reihenfolge, beim ganzen Plan weiter alphabetisch. Die Tags stehen grau
    mit vollem Namen hinter dem Namen („Clara Dyck · Begleitung, Leitung“); gilt ein Tag nur für einen Teil der gezeigten Dienste einer
    Person, steht der Dienst dahinter („Einweisung (Ton)“). „Je Person“ bleibt unverändert.

### Intern (Dienstplaner)

- Neue Regeln **an einer Stelle** (`shared/dienstplan/personenliste.ts`): Lesen und Prüfen des Werts (`personenlisteAus`),
  Sortierung (`sortiereNachListe`), Tags (`tagsFuer`) und Pause (`pauseAm`, `pausiertAnAllen`, `pauseText`). Raster, „Wer kann?“ und PDF
  rufen sie nur auf. Die Liste kommt aus denselben Werten der Schublade wie die Entwürfe (keine zusätzliche Anfrage,
  `EntwuerfeDaten.personenlisten`); die Leser der Entwürfe ignorieren sie weiterhin, und bei zwei gleichzeitigen Werten gewinnt dieselbe
  Regel wie bei Entwürfen (höhere Version, spätere Zeit, höhere ID – `gewinnt` in `entwuerfe.ts`, jetzt für beide).
- Die Demo (`?demo`) hat für Musik und Technik je eine Personenliste mit Tags, Reihenfolge und Pause.

### Neu (Protokolle)

- **Rechte im To-Do (W9a):** Mitglieder (wer in der Gruppe keine Protokolle schreibt) bearbeiten nur noch, was zu ihrem
  To-Do passt – die Leitung darf wie bisher alles.
  - **Eigenes To-Do** (nur ich bin zuständig): abhaken, „in Arbeit“, Notiz, Frist, **an ein anderes Mitglied abgeben**
    („Abgeben an“ im Fenster), Text ändern und löschen. Steht es noch in einem Protokoll-Entwurf, bleiben Text und Löschen
    bei der Leitung – das Fenster sagt es.
  - **Geteiltes To-Do** (mehrere Zuständige oder „Alle“): nur abhaken (bei „Jeder für sich“ den eigenen Teil) und Notizen.
  - **To-Do ohne Zuständigen:** statt des Hakens der Knopf **„Das mache ich“** (an Karte, Tabellenzeile und im Fenster) –
    er trägt nur mich ein, danach ist es mein eigenes To-Do.
  - **Fenster:** Was man nicht ändern darf, steht als normaler Text (Beschriftung und Wert), nicht als ausgegrautes Feld;
    ein Satz mit Schloss sagt, wer den Rest ändert. Kein „Löschen“, wo es nicht erlaubt ist.
  - **„Neues To-Do“ als Mitglied:** vorerst nur für sich selbst (Zuständig steht fest).
  - **Im Board** lässt sich nur noch ziehen, was man auch im Fenster ändern dürfte; sonst steht ein Hinweis da.
  - Die Regel steht an **einer** Stelle (`toDoRechte` in `shared/protokolle/aufgaben.ts`) und gilt **auch beim Speichern**
    (`toDoAendern`, `toDoAnlegen`, `toDoLoeschen`, `toDoVerschieben` prüfen am frisch gelesenen Stand) – nicht nur in der
    Oberfläche. ChurchTools selbst kennt dafür kein Recht.

### Behoben (Website)

- **Seiten-Vorschau zeigt nach „Einstellungen“ sofort den neuen Stand (W3a-3c):** Wer im Fenster „Einstellungen“ Name oder Fußzeile
  speicherte, während der Reiter „Seiten“ offen war, sah in der Vorschau noch den alten Namen und die alte Fußzeile – bis zum
  Reiterwechsel oder Neuladen. Der Reiter „Seiten“ liest nach jedem gelungenen Speichern der Einstellungen nur diese neu; eine
  offene Seiten-Bearbeitung bleibt unberührt. Lässt sich nicht nachlesen, bleibt die bisherige Vorschau stehen und ein leiser Hinweis
  sagt es.

### Geändert (Website)

- **Aussehen:** Im Feld „Hauptfarbe dunkel“ zeigt der Platzhalter nur noch die Farbe (im schmalen Feld wurde „(abgeleitet)“
  abgeschnitten); „wird aus der Hauptfarbe abgeleitet“ steht in der Unterzeile, solange kein eigener Wert gesetzt ist.

### Geändert (Musik-App + Protokolle)

- **Überall derselbe Name: „Einstellungen“** („Ruhige Bedienung“, neue Regel R13). In jeder Erweiterung gibt es höchstens
  einen Reiter „Einstellungen“, er steht immer ganz hinten und enthält nur Einstellungen – wie es die ChurchTools Dev
  Platform je Erweiterung vorsieht.
- **Musik-App:** Der Reiter „Mehr“ heißt jetzt **„Einstellungen“** (mit dem Zahnrad wie in den anderen Erweiterungen). Die
  **Ablaufvorlagen** findest du jetzt bei den **Terminen im „⋯“-Menü** rechts oben (früher: Mehr → Abläufe); „‹ Termine“
  führt zurück. Darstellung, Links, Team-Notizen, Verwaltung, Hilfe und Abmelden bleiben unter „Einstellungen“.
- **Protokolle:** Der Reiter „Verwaltung“ heißt jetzt **„Einstellungen“** (weiterhin nur für Admins); die Hinweise in den
  Sitzungen sprechen ebenfalls von den „Einstellungen“.
- **Einführung zum Ablauf startet einmal neu** (Ablauf ansehen und Ablauf bearbeiten), weil der Ablauf zuletzt umgebaut
  wurde. Die Termine-Einführung erwähnt die Ablaufvorlagen im „⋯“ und bleibt sonst, wie sie ist.

### Behoben (Musik-App)

- Am Handy lag das Blatt von unten (das „⋯“-Menü und die Auswahl „Kommende ⌄“ in den Terminen) hinter der Reiterleiste
  und war halb verdeckt. Es liegt jetzt wieder darüber.

### Intern

- Neuer Quelltext-Wächter `ui/design/einstellungenReiter.test.ts` (R13): kein Reiter heißt „Mehr“ oder „Verwaltung“,
  „Einstellungen“ ist in jeder Reiter-Liste der letzte. Design-System: R13 neu, bei R3 die Ausnahme für `gefahr`-Knöpfe
  (roter Rand erlaubt, wie in ChurchTools).

### Neu (Website)

- **Reiter „Einstellungen“ (W3a-3b):** Der letzte Reiter öffnet ein Fenster für den Namen der Gemeinde, die Links in der Fußzeile
  (Seite oder Adresse, hinzufügen, entfernen, Reihenfolge ändern, höchstens 10), den Datenschutz-Link (mit Hinweis, wenn ein
  Livestream da ist, der Link aber fehlt) und den Text des YouTube-Banners (leer = Standardtext). Gespeichert wird mit „Speichern“;
  Ungültiges wird nicht gespeichert und die Meldung nennt den Link.

### Geändert (Website)

- **Aussehen und Einstellungen teilen sich einen Zustand und eine Sperre:** Beide schreiben dieselbe Einheit; was im einen geändert
  wurde, geht beim Speichern im anderen nicht verloren.
- **Aussehen:** Die Hex-Felder zeigen die geltenden Farben als Platzhalter, solange nichts gespeichert ist; die Seitenwahl der
  Vorschau schreibt „Startseite“ nicht mehr doppelt.

### Neu (Anmeldungen)

- **Nachweise: „Fällige anschreiben“** (N2c). Im Kopf jeder Nachweis-Art steht für die Vertrauenspersonen (und Admins) ein stiller Knopf – am Handy als Brief-Symbol –, solange jemand bald abläuft oder schon abgelaufen ist. Das Fenster zeigt alle, deren Nachweis in den nächsten 8 Wochen abläuft oder abgelaufen ist, mit Häkchen (vorausgewählt, abwählbar; wer keine Mailadresse hat, steht grau da). Betreff und Text sind vorgegeben und änderbar (nur `[Vorname]`), „N Mails senden“ verschickt je Person eine Mail über ChurchTools, Absender ist die angemeldete Vertrauensperson. Auf Wunsch (Häkchen) steht danach an der offenen Aufgabe „Erneut einsehen“ der Vermerk „Angeschrieben am … von …“, damit die anderen Vertrauenspersonen sehen, wer schon eine Mail hat – der Vermerk wird in ChurchTools nachgelesen. Ist unklar, ob die Mails rausgingen, gibt es keinen Vermerk und kein automatisches zweites Senden; fehlt ein Vermerk, bleibt die Mail verschickt und die Meldung nennt, bei wem er fehlt. Ausgelöst wird nur von Hand.

### Intern (Anmeldungen)

- `rundmailSenden` nimmt optional die Meldung bei verweigertem Senden entgegen; die Nachweise sagen verständlich, dass nichts verschickt wurde.
- Die Demo (`?demo=vertrauen`) simuliert Rundmail, Protokoll und Notizen – es wird nichts gesendet; dazu eine Person ohne Mailadresse (Tom Leise).

### Intern (Anmeldungen)

- **Nachweise: Vertrauenspersonen kommen jetzt in die Erweiterung.** Die Leiter-Rolle der Gruppenart „Nachweis“ bekommt zu den
  fünf Gruppenrechten das Modulrecht „‚Anmeldungen‘ sehen“ (sechs Rechte statt fünf; Teilnehmer bekommen es nicht). Ohne es ließ
  ChurchTools eine Vertrauensperson ohne Admin gar nicht hinein (Lauf auf der Test-Instanz, 20.11.2026). Die Nummer des Rechts
  ist je Instanz anders und wird darum per Schlüssel aus den Rechte-Definitionen gelesen; kennt ChurchTools es nicht, sagt die
  Erweiterung das klar. „Nachweis-Art speichern“ setzt es mit, und die Seite meldet „fertig“ erst, wenn es an der Rolle steht.

### Intern (Anmeldungen)

- **Nachweise: „Einsicht festhalten“** (Etappe F, Scheibe N2b; veröffentlicht wird erst nach Etappe F). Entwurf `n2-stand-v1`,
  Ansicht 3. Auf der Seite „Nachweise“ öffnet ein Klick auf eine Person (Rechner: Zeile, auch mit Tab und Eingabe; Handy:
  Listenzeile) das Fenster – für Vertrauenspersonen der Art und Admins; eine Art ohne fertige Einstellungen bleibt nur zum Ansehen.
  - **Fenster:** Eingesehen am, Ausgestellt am (Pflicht nur bei Arten „ab Ausstellung“), Ergebnis. Vorbelegt: keine Einsicht
    oder „läuft ab“/„abgelaufen“ → neue Einsicht (heute), sonst die gespeicherten Werte. Fünf Prüftexte, „Festhalten“ bleibt
    gesperrt, solange etwas fehlt. Ein blauer Kasten sagt vorher, was in ChurchTools geschieht („Neue Einsicht“ / „Nur die
    Angaben werden berichtigt“, welche Aufgabe erledigt wird, Rücksprache). Fehler stehen im Fenster, es bleibt offen.
  - **Neue Einsicht oder berichtigen** entscheidet EINE Regel (`aufgabeErledigtDurch`): „Einsicht nehmen“ erledigt jede festgehaltene
    Einsicht (auch eine vor der Anforderung); „Erneut einsehen“ – angelegt am Tag, an dem die vorige Einsicht festgehalten
    wurde – nur eine Einsicht nach diesem Tag, sodass eine Berichtigung (z. B. Rücksprache → keine Eintragung) sie offen
    lässt. Die Regel gilt auch nach Abbruch und Neuladen, weil sie nicht an „anders als vorher“ hängt.
  - **Geschrieben** wird in fester Reihenfolge und jeder Schritt nachgelesen: Gruppenfelder (nach Namen, das Ergebnis als
    Options-Nummer) → Aufgabe erledigen (`doneDate` gesetzt, sonst „nicht übernommen“) → „Erneut einsehen“ auf „Gültig bis“
    verschieben (nach „Einsicht nehmen“ legt der Ablauf sie binnen Sekunden an: bis zu fünfmal kurz nachsehen; nach „Erneut
    einsehen“ erst am nächsten Tag). ChurchTools verschiebt nur auf ein Datum nach heute – ein Gültig bis bis heute wird
    ausgelassen, kein Fehler. Scheitert ein Schritt nach den Feldern, steht im Fenster, was schon gespeichert ist; noch
    einmal „Festhalten“ ist gefahrlos (nichts doppelt, eine schon erledigte Aufgabe wird nicht noch einmal erledigt).
  - **Nachziehen beim Öffnen:** Beim Laden der Seite wird für jede Person mit Einsicht eine offene „Erneut einsehen“, die die
    Einsicht nicht erledigt hat und deren Fälligkeit von „Gültig bis“ abweicht, verschoben – nur verschieben, nie erledigen.
    Fehler dabei stören die Seite nicht (nächstes Öffnen, nächster Versuch).
  - **Demo:** `?demo=vertrauen` speichert die Felder, erledigt und verschiebt Aufgaben (der Ablauf legt „Erneut einsehen“ an).
- Die Adresse einer Person in ChurchTools steht an einer Stelle (`ui/ct/links.ts`, `personLink`) – vorher fünfmal
  ausgeschrieben (Anmeldungen und Organigramm).

### Intern (Anmeldungen)

- **Nachweise: der Stand je Person wird gelesen und angezeigt** (Etappe F, Scheibe N2a „Stand lesen“; veröffentlicht wird
  erst nach Etappe F). Entwurf `n2-stand-v1`, nur lesen – „Einsicht festhalten“ und „Fällige anschreiben“ kommen mit
  N2b und N2c.
  - **Seite „Nachweise“:** je Nachweis-Art eine Karte. Im Kopf stehen Gültigkeit, „mit/ohne Antrag“ und die
    Vertrauenspersonen (die frühere Liste „Nachweis-Arten“ geht darin auf), „Nachweis-Art bearbeiten“ liegt im „⋯“-Menü
    (nur mit „Berechtigungen verwalten“). Darunter die Personen: am Rechner eine Tabelle (Name, Stand, Eingesehen am,
    Ausgestellt am, Gültig bis), am Handy eine Liste. Wer dich braucht, steht oben (rot vor blau, dann angefordert, dann
    gültig). Oben links die Ansicht „Alle | Braucht Aufmerksamkeit“ (Adresse `#/nachweise/aufmerksam`).
  - **Der Stand** (eine Regel-Datei, `shared/anmeldung/nachweisStand.ts`, „heute“ als Parameter): angefordert (bis 28 Tage),
    fehlt seit N Wochen (älter), gültig, läuft ab (Ablauf in 0–56 Tagen, blau), abgelaufen, Rücksprache (Ergebnis
    „Eintragung“ schlägt jedes Datum), noch keine Aufgabe, Angaben unvollständig. „Gültig bis“ = Ausstellung bzw. Einsicht
    plus Jahre der Art (29.02. → 28.02.).
  - **„Antrag unvollständig“** (rot unter dem Namen) – nur bei Arten mit Antrag und solange die Person ihn braucht: fehlt das
    Geburtsdatum und/oder die Adresse im ChurchTools-Profil. Lässt sich das Profil nicht lesen, gibt es keinen Hinweis statt
    eines falschen Alarms.
  - **Startseite:** „Braucht deine Aufmerksamkeit“ bekommt je Art mit Fällen eine Zeile (fehlt / läuft bald ab /
    abgelaufen / Rücksprache, dazu „N Personen brauchen dich als Vertrauensperson.“); die Karte „Nachweise“ zeigt je Art die
    Zählung („7 Personen: 2 gültig · 1 angefordert · 4 brauchen dich“). Scheitert das Lesen der Personen, bleibt die Karte
    wie bisher, ohne Zahlen.
  - **Gelesen** wird aus den Gruppenfeldern „Eingesehen am“, „Ausgestellt am“, „Ergebnis“ (nach Namen; die Auswahl kommt als
    Nummer der Option), den Folgeaufgaben der Gruppe („Einsicht nehmen“, „Erneut einsehen“; offen = nicht erledigt;
    „angefordert am“ aus dem Anlagedatum in der Uhr der Gemeinde) und – nur bei Arten mit Antrag – Geburtstag und Adresse.
    Die Folgeaufgaben werden seitenweise gelesen (mit jeder Erneuerung kommen erledigte dazu; `limit`/`page` greifen,
    gemessen 20.11.2026). Ein 403 heißt „für dich nicht sichtbar“, jeder andere Fehler wird gemeldet, nicht als „niemand“
    gezeigt. Admins sehen alle Arten, Vertrauenspersonen nur die, die sie leiten – fremde Arten fehlen auf der Seite ganz.
  - Die Titel der beiden Folgeaufgaben stehen jetzt an einer Stelle (`NACHWEIS_AUFGABE_ERSTE/ERNEUT`), Ablauf und Stand lesen
    dieselben.
  - **Demo:** Die Art „Führungszeugnis“ hat sechs Teilnehmer, je einer pro Stand (fehlt, Rücksprache, abgelaufen, läuft
    ab, angefordert, gültig), dazu Folgeaufgaben; `?demo=vertrauen` leitet sie.

### Neu (Website)

- **Reiter „Aussehen“ (W3a-3a).** Links das Formular, rechts die Vorschau der Startseite (eine andere Seite ist wählbar; am Handy untereinander). **Farben:** sechs Felder (Hauptfarbe, Hauptfarbe dunkel, Akzent, Hintergrund, Sanft, Text) mit Farbwähler und Hex-Eingabe – ein ungültiger Wert wird nicht übernommen. Ist Text auf dem Hintergrund oder auf „Sanft“ schwer lesbar (unter 4,5 : 1), steht ein ruhiger Hinweis unter „Text“ (je Problem einer); gespeichert werden kann trotzdem. **Schriften:** Text, Überschriften und die Handschrift-Zeile aus einer nach Art gruppierten Auswahl (14 freie Schriften); „Eigene Schrift“ erklärt, dass das mit dem Hochladen der Bilder kommt. **Logo:** das vorhandene wird genannt, ändern geht später mit den Bildern. **Eigenes CSS:** Textfeld mit Zeichenzähler, die Vorschau folgt kurz verzögert.
- **Die Vorschau zeigt jetzt die gewählten Schriften** – auch im Reiter „Seiten“. Es werden nur die Schriften geladen, die gerade gewählt sind (nicht alle 14); bis eine Schrift da ist, zeigt die Vorschau die Ersatzschrift. Lässt sich eine Schrift einmal nicht laden, steht ein leiser Hinweis mit „Erneut laden“; die Einstellungen bleiben unverändert.
- **Gespeichert wird von selbst**, kurz nach der letzten Änderung, mit demselben Ablauf wie bei den Seiten: eine Person bearbeitet, die anderen sehen zu („Das Aussehen bearbeitet gerade …“, „Bearbeitung übernehmen“, „Hier weiterbearbeiten“), „Speichert … / Gespeichert / Nicht gespeichert“ und „Erneut versuchen“. Hat jemand das Aussehen inzwischen geändert, wird nicht darüber geschrieben. Lassen sich die gespeicherten Einstellungen nicht lesen, bleiben sie unberührt und der Reiter bietet nichts zum Ändern an.
- Die Schriftdateien (14 Stück, nur Latin, mit ihren Lizenztexten) liegen in `shared/website/schriften/`. Roboto Slab steht unter Apache 2.0, alle anderen unter der SIL Open Font License.
- Der Demo-Modus (`?demo=seiten`) hat gespeicherte Einstellungen (Farben, Quicksand und Caveat Brush) und den neuen Fall `?demo=aussehen-gesperrt`.

### Behoben (Website)

- Eine eingebettete Schrift (`data:font/woff2;base64,…`) wäre im fertigen Stylesheet unbrauchbar geworden: Beim Absichern der Adresse wurde das Semikolon zu `%3B` und die Adresse damit keine Base64-Adresse mehr. Genau diese eine Form bleibt jetzt unverändert (strikt geprüft: nur Base64-Zeichen); alles andere wird wie bisher entschärft.

### Intern (Website)

- Sperre, Speicher-Schlange und „Übernehmen/Neu laden“ stehen jetzt einmal im Ablauf `useSperrarbeit` (`website/src/useSperrarbeit.ts`, Bänder in `SperrBaender.tsx`, Worte in `sperrTexte.ts`); Seiten und Aussehen nutzen ihn. Verhalten der Seiten unverändert. Beim Verlassen des Reiters mit noch laufendem Speichern wird die Sperre erst nach dem Speichern freigegeben.
- Die Sperre nimmt ein Ziel (Seite oder Einstellungen); `websiteAusWerten` liefert `einstellungenSperre`; `einstellungenSpeichern` prüft wie `seiteSpeichern` vorher mit dem Schema. `kontrast(a, b)` (WCAG) in `shared/website/theme.ts`, die Regeln des Reiters in `shared/website/aussehen.ts`.
- Schriften als nachgeladene Bündel-Teile (`import.meta.glob` mit `?inline`, `website/src/schriftLader.ts`); Wächter `shared/website/schriftdateien.test.ts` (Liste, Dateien, WOFF2-Kennung, Größe, `QUELLEN.md`, Lizenzen) und Tabellen-Wächter in `schriftLader.test.ts`.
- Testfall TF-WEBSITE-10.

### Geändert (Musik-App + Dienstplaner)

- **Einen Ablaufpunkt ansehen – wie in der ChurchTools-App.** Ein Tipp auf einen **Punkt** im Ablauf zeigt jetzt **alles** dazu:
  Uhrzeit, Dauer, Zuständige (offene Dienste rot), Bemerkung, Lied und die Infos je Dienstgruppe – mit **„Position 3/10“** und
  **Davor / Danach** zum Weiterblättern (Überschriften zählen nicht mit). Am **Handy** ist es eine eigene Seite („‹ Ablauf“ oben,
  Davor und Danach unten), am **iPad und Rechner** ein Fenster im Aussehen von „Punkt bearbeiten“, nur zum Ansehen. Ablauf-Ansicht
  der Musik-App und Termin-Ansicht des Dienstplaners zeigen dasselbe; die schmalen Matrix-Spalten des Dienstplaners bleiben, wie sie waren.
- **Gewohnheit: ein Lied hat zwei Tipp-Ziele.** Die **Lied-Karte** öffnet das Liedblatt (im Dienstplaner die Lied-Ansicht) wie bisher,
  ein Tipp auf den **Punkt** daneben – Uhrzeit, Titel, Namen – öffnet die Einzelansicht. Vorher war die ganze Zeile der Knopf zum Liedblatt.
  Hat ein Lied keine Angaben (Titel = Liedname, kein Ton, kein Tempo), steht der Liedname selbst als Karte da, damit der Weg zum
  Liedblatt bleibt. „Bearbeiten“ öffnet weiter „Punkt bearbeiten“ (unverändert); der blaue Streifen am Lied und der rote Hinweis
  „Moderation ?“ bleiben.
- **Gewohnheit (Musik-App): Teilen, Spalten, Vorlage und Co. liegen im „⋯“-Menü.** Im Ablauf bleibt oben **Bearbeiten** (grau), im
  Bearbeiten **Fertig** als einziger blauer Knopf und – am Rechner – das grüne **Eintrag hinzufügen** (am Handy der grüne Kreis). Neu im
  **⋯-Menü**: **Spalten wählen** (öffnet ein kleines Fenster mit Häkchen) und **Als PDF teilen** beim Ansehen; **Als Vorlage …**,
  **Neu aufsetzen …** und **Ablauf abschließen** beim Bearbeiten. Ist der Ablauf abgeschlossen, steht oben weiter der Knopf **Öffnen**.
  Der blaue **Stift** rechts an jeder Zeile entfällt im Bearbeiten: die Zeile selbst antippen öffnet das Fenster
  (im Dienstplaner seit dem Nachzug, siehe `feat-bedienung-ablauf-dienstplaner`).

### Intern

- Neue Bausteine in `ui/ablauf`: `PunktAnsicht` (Inhalt `PunktInhalt` + Hüllen `PunktAnsichtFenster`/`PunktSeite`), `usePunktAnsicht`,
  `liedMeta`; `InfoSpaltenFenster`; `AblaufListe` bekommt `onPunkt` (der Punkt ist ein Knopf **hinter** dem Inhalt, die Lied-Karte ein
  eigener Knopf davor). `useAblaufBearbeiten` kennt `linksImMenue`/`mehrOptionen` und `ohneStift`; `MehrMenue` bekommt `dataTour`.
  Das Schildchen „neu/geändert“ am Punkt ist ein `Etikett`. Einführung der Musik-App: Schritte „Lieder öffnen“, „Teilen und Spalten“
  und „Mehr: Abschließen, Vorlage, Neu aufsetzen“ angepasst, der Schritt „Als Vorlage“ ist darin aufgegangen.

### Geändert (Musik-App)

- **Kopf wie in den anderen Erweiterungen.** Am iPad und Rechner steht über den Reitern klein der App-Name „Musik-App“ – so beginnt
  jede App gleich. Am Handy bleibt alles beim Alten (Reiter unten, die Seite beginnt gleich mit ihrem Kopf). „Mehr“ bleibt der letzte
  Reiter: Dort liegen die Einstellungen **und** die Ablaufvorlagen, Links, Team-Notizen und das Abmelden – es fällt nichts weg.
- **Ein Status-Etikett.** „Kein Ablauf“ (Termin, den man nicht anlegen darf), „Standard“ (Arrangement) und „nur ansehen“
  (Ablaufvorlagen eines fremden Kalenders) haben jetzt dieselbe Form wie in den anderen Apps: eine Kapsel, grau oder blau.

### Intern

- `ReiterLeiste` kennt `appName` (nur oben). Der Wächter `etiketten.test.ts` zählt jetzt auch die Musik-App (`client`: 9 Kapseln,
  alle Knöpfe oder Schalter: Zeichen-Leiste, Spendenknopf, Seitenwähler im Liedblatt).

### Doku

- Ruhige Bedienung, Scheibe B9: Im Design-System steht jetzt der Abschnitt „Ruhige Bedienung: Regeln R1–R12“. Er nennt die
  zwölf Regeln aus dem Bauplan in einfacher Sprache, je Regel den Baustein in `ui/bedienung` und den Wächter-Test in
  `ui/design`. Die Anleitungen in `docs/betrieb` sind auf veraltete Bedienhinweise geprüft. Am Verhalten ändert sich nichts.

### Geändert (Dienstplaner + Organigramm + Protokolle + Website + Anmeldungen + Gebetsabend)

- **Ein Seitenkopf in jeder Erweiterung.** Oben steht klein der App-Name – ohne Gemeindenamen, der steht schon in der
  ChurchTools-Leiste –, darunter die unterstrichenen Reiter. **„Hallo …“ steht nur noch auf der Startseite** (im Organigramm stand
  es bisher auf jedem Reiter). Alle Apps nutzen die ganze Fensterbreite.
- **Gewohnheit: „Einstellungen“ ist jetzt der letzte Reiter.** Im **Organigramm** (Gruppen-Admins), in den **Anmeldungen**
  (Gruppen-Admins) und im **Gebetsabend** (wer die Einstellungen ändern darf) steht „Einstellungen“ ganz rechts in der Reiterleiste,
  am Handy ganz rechts unten, statt als Knopf neben „Hallo …“. Der Reiter öffnet dasselbe Fenster wie vorher der Knopf; wer die
  Einstellungen nicht öffnen darf, sieht den Reiter nicht. In den Anmeldungen und im Gebetsabend gibt es dafür nun die Reiter
  „Start“ und „Einstellungen“. „Neue Veranstaltung“ bleibt in den Anmeldungen neben „Hallo …“. Die Website hat ebenfalls
  „Einstellungen“ als letzten Reiter; in den Protokollen heißt der letzte Reiter jetzt auch „Einstellungen“ (vorher „Verwaltung“,
  er zeigt eine Seite). Der Dienstplaner hat keine Einstellungen.
- **Ein Status-Etikett.** „Leitung“/„Mitglied“, „eingerichtet“, „Entwurf“, „Warteliste 2“, „offen“, „nur ansehen“, „wechselt“,
  „neu“ und alle ähnlichen Hinweise haben jetzt dieselbe Form in vier Farben: grau (leise Auskunft), blau (deine Rolle, wartet auf
  dich), grün (in Ordnung), rot (braucht Aufmerksamkeit). Zwei Hinweise, die bisher gelb waren („Ausnahme vom letzten Jahr“,
  „unvollständig“ bei den Wechseltagen), sind blau bzw. rot.

### Intern

- Neuer Baustein `Etikett` in `ui/bedienung` (vorher `anmeldungen/src/Etikett.tsx`; die `Marke` der Protokolle, die Chips der
  Kinder-&-Jugend-Seiten im Organigramm und die Pillen der Anmeldungen sind darauf umgestellt). `ErweiterungsSeite` kennt
  `einstellungen`, `startName` und zeigt „Hallo …“ nur bei aktivem erstem Reiter. Neuer Wächter `etiketten.test.ts`
  (Kapseln je App: Anmeldungen 10, Protokolle 1, Dienstplaner 2, Organigramm 1, übrige 0 – alle Knöpfe oder Wähler).

### Geändert (Musik-App)

- **Ruhigere Termine.** Statt Umschalter, Filter und Vollbild in einer vollen Zeile steht über der Liste **eine Werkzeugzeile**:
  links **Kommende | Vergangene** (am Handy der blaue Knopf „Kommende ⌄“), rechts der **Filter** – still, ohne Rand. Der Umschalter
  ist nur noch so breit wie seine Wörter.
- **Gewohnheit: Vollbild steht neben den Reitern.** In der ChurchTools-Erweiterung sitzt der Vollbild-Knopf am iPad und Rechner
  ganz rechts in der Reiterzeile (Termine · Lieder · Mehr) statt in jedem Seitenkopf. Am Handy bleibt er im Seitenkopf.
- **Gewohnheit: „+ Anlegen“ bei einem Termin ohne Ablauf heißt jetzt „+ Ablauf anlegen“** und ist ein leises gestricheltes
  Feld; das Etikett „Kein Ablauf“ entfällt, weil es dasselbe sagte. Wer keinen Ablauf anlegen darf, sieht das Etikett weiter.
  „Mehr laden“ unter den vergangenen Terminen ist ein stilles blaues Wort statt eines breiten Knopfs.
- **Lieder: die Sortierung** (A–Z · Häufigkeit · Zuletzt) steht in derselben Werkzeugzeile wie überall – am Rechner verbunden,
  am Handy als Auswahlknopf in Wortbreite. Das Suchfeld bleibt, wo es ist: Die Suche ist das Wichtigste dieser Seite und
  braucht kein Aufklappen.
- **Liedblatt: die Werkzeuge** (Aussehen, Tempo, Anmerken …) und Vollbild sind am iPad und Rechner still, ohne Rahmen; am
  Handy behalten sie ihren Rahmen. Zeichenwerkzeuge, Tempo-Menü und Fußleiste bleiben unverändert.

### Geändert (alle Apps)

- **Zwei Arten von „+“.** Grün gefüllt heißt immer **etwas Neues anlegen**: Am Handy ist der schwebende Kreis mit „+“ jetzt
  **grün** statt blau (Neues Lied, Neue Vorlage, Zeitraum eintragen, Eintrag im Ablauf), wie der grüne Knopf „Neu“ am
  Rechner. Grau und gestrichelt heißt „hier fehlt etwas“ (`+ Ablauf anlegen`).

### Behoben (Dienstplaner)

- **„Wann kann ich?“ am Handy: das „+“ stand unter dem Bildschirmrand.** Der Kreis lag am Ende der Liste (bei 844 px Höhe auf
  y≈1000) statt fest unten rechts über der Reiterleiste. Ebenso klebte die Speichern-Leiste nach dem Abhaken am Ende der Karte
  statt am unteren Rand. Ursache: Die Karte schneidet ab (`overflow: hidden`), und das machte sie zum Rollbereich der klebenden
  Hülle. Das schwebende „+“ zeichnet sich jetzt auf die Fläche über der Reiterleiste, egal wo die Seite es aufruft – auch im
  Bearbeiten eines Ablaufs und bei den Vorlagen.

### Intern

- Neu: `LeisesPlus` (gestricheltes „+“, R10), `SchwebeFlaeche` (Fläche des schwebenden Plus, vom `ErweiterungsRahmen` gesetzt),
  `ReiterLeiste rechts`, `AnsichtWahl gedimmt`, `SongStatsBar werkzeug`, `VollbildImReiter`. Obergrenze rohe Knöpfe Musik-App
  111 → 110.

### Geändert (Anmeldungen)

- **Startseite: jede Zeile ist selbst der Knopf.** Veranstaltungen, die Hinweise unter „Braucht deine Aufmerksamkeit“ und die
  Karte „Nachweise“ enden mit „›“; was zu tun ist, steht als Etikett („wartet auf Freigabe“, „3 Zahlungen offen“). Die Knöpfe
  „Anzeigen“, „Ansehen“, „Öffnen“ und „In ChurchTools“ neben den Zeilen entfallen. Führt eine Zeile nach ChurchTools, steht klein
  „in ChurchTools“ dabei. **Anstehend · Entwürfe · Vorbei** zeigt die Zahlen grau hinter den Wörtern (am Handy als „Anstehend ⌄“).
- **Veranstaltung: ein wandernder blauer Knopf.** Im Band „Nächster Schritt“ ist immer genau der nächste fällige Schritt blau
  (Termin wählen → Anmeldung einstellen → Bezahlung eintragen → Freigeben). Nach der Freigabe gibt es oben keinen blauen Knopf mehr.
  „Bearbeiten“ an den Karten ist blauer Text ohne Rahmen.
- **Gewohnheit: „Freigeben“ und „Verwalten“ liegen im ⋯-Menü.** „Verwalten“ steht jetzt oben rechts im **⋯**-Menü der
  Veranstaltung; „Freigeben“ steht erst im Band, wenn alles andere erledigt ist – vorher ebenfalls im **⋯**-Menü. „In ChurchTools“
  bleibt oben sichtbar; in der Liste der Startseite fehlt es – es ist einen Klick weiter, in der geöffneten Veranstaltung.
- **Gewohnheit: Anmeldungen.** **Spalten**, **Druckliste** und **Rundmail** liegen im **⋯**-Menü der Liste; **Von Hand** ist grün
  („Hinzufügen“). Die Gruppen der Startseite wählt man im **Filter** statt mit Knöpfen über der Liste.

### Intern

- Neuer Baustein `KlickZeile` (ganze Zeile als Knopf oder Link mit „›“), `AnsichtWahl` kennt eine Anzahl hinter dem Wort, `KopfLink`
  gibt es still. In `anmeldungen`: `Etikett` ist die eine Stelle für Status-Etiketten (B8b stellt dort um), `schritte.ts` kennt
  `blauerSchritt` und `freigebenPlatz`. Wächter `bedienKnoepfe`: Anmeldungen 104 → 102 rohe Knöpfe.

### Geändert (Protokolle)

- **Ruhigere To-Dos.** Statt vier Umschalter-Zeilen steht über der Liste **eine Werkzeugzeile**: links **Liste | Board** (am Handy
  der blaue Knopf „Liste ⌄“), rechts der **Filter** und der grüne Knopf **Neues To-Do**. Die Überschrift „To-Dos“ entfällt, sie
  steht schon im Reiter.
- **Gewohnheit: „Gruppieren“, „Sortieren“ und „Alle | Meine“ sind jetzt im Filter.** Im **Filter** stehen **Gruppieren nach**
  (im Board „Spalten nach“: Status, Fälligkeit, Person), **Reihenfolge** (Dringlichkeit, Bis-Datum, Alphabetisch, Manuell) und
  unter „Zuständig“ die Kurzwege **Alle** und **Nur meine**. Die Zahl am Filter zählt weiter nur, was ausgeblendet ist.
- **Ein grüner Knopf „Neu ⌄“ in den Sitzungen.** Statt vier Knöpfen in der Kopfzeile von „Kommend“, zwei davon grün, steht neben
  dem Gruppennamen **ein** grüner Knopf: **Neues Protokoll**, **Neue Sitzung**, **Punkt vorschlagen** und – hinter einer Linie –
  **Protokoll nachtragen**. Wer nur vorschlagen darf, sieht nur diesen Eintrag. Am Handy kommt das Menü als Blatt von unten.
  Nichts ist weggefallen, nur einen Klick tiefer.

### Intern

- `HinzufuegenMenue` kennt `pfeil` („Neu ⌄“) und `handy` (Blatt von unten, `AuswahlBlatt`), `KopfKnopf` einen Pfeil nach unten
  (`pfeil`); `WahlKnopf` ist entfallen (der Filter trägt die Wahlen). Obergrenze rohe Knöpfe Protokolle 82 → 81.

### Geändert (Organigramm)

- **Ruhigere Werkzeugzeile im Reiter Organigramm.** Statt vier Zeilen über dem Bild steht jetzt eine: links die **Ansicht** als
  Auswahlknopf („Von oben ⌄“ zeigt Karten, Liste, Von oben, Von links, Mindmap), in der Mitte **Bereich: Ganze Gemeinde**,
  rechts **Filter**, **Präsentieren** und **⋯**. Am Handy ist sie zweizeilig, jedes Element mit Rahmen.
- **Gewohnheit: „Anfangen bei“ heißt jetzt „Bereich“.** **PDF / Drucken**, **Alle aufklappen** und **Alle zuklappen** liegen im
  **⋯**-Menü; **Personen** (Aus · Nur Rollen · Alle) und **Welche Rollen** liegen im **Filter** – die Zahl am Filter zeigt, wie viele
  Rollen abgewählt sind. **Präsentieren** bleibt sichtbar, **Einstellungen** steht weiter rechts neben „Hallo …“. Nichts ist
  weggefallen, nur einen Klick tiefer.
- **Personen: Suche als Lupe** rechts neben den Reitern (am Handy neben dem App-Namen) statt eines festen Suchfelds über der
  Tabelle.

### Intern

- `AnsichtWahl` kann auch am Rechner als Auswahlknopf mit Menü erscheinen (`alsKnopf`, ab etwa vier Ansichten); `FilterKnopf`
  kennt jetzt eine Wahl mit Punkten (`eineWahl`) und Abkürzungen unter den Häkchen (`kurz`); `SpitzenAuswahl` hat einen Vorsatz
  („Bereich“); „Nur Leitung“ der Rollen steht nur noch in `nurLeitungAus`.

### Geändert (Dienstplaner)

- **Dienste: ruhigere Werkzeugzeile.** Über der Karte steht eine Zeile statt eines Kartenkopfs: links „Meine | Alle“, rechts
  **Filter** und **⋯**. Am Handy ist „Meine ⌄“ ein blauer Knopf, Filter und ⋯ haben einen Rahmen.
- **Gewohnheit: „Teilen“ und die Hilfe liegen jetzt im ⋯-Menü** (Teilen nur bei „Meine“, wie bisher). Das „?“ in der Zeile gibt
  es nicht mehr. Nichts ist weggefallen, nur einen Klick tiefer.
- **Dienste: „Weitere Wochen laden“** (vorher „Weitere Termine laden“) steht als stilles blaues Wort unter der Liste. Ist die Liste
  leer, steht dort ein Satz mit dem Link „Alle Termine zeigen“, der gleich zu „Alle“ springt.
- **Wann kann ich?: alles in einer Zeile.** Links „Termine | Einträge“ – die Zahl der anstehenden Einträge ist jetzt ein blauer
  Kreis direkt hinter dem Wort –, in der Mitte der Zeitraum mit ‹ › zum Blättern (nichts Vergangenes), rechts **Filter** und der
  grüne Knopf **+ Zeitraum eintragen** (am Handy wie bisher das runde Plus). Unter „Einträge“ stehen Zeitraum und Filter nicht
  mehr, sie wirken nur auf die Termine.
- **Wann kann ich?: leisere Notiz.** Ohne Notiz steht ein graues „+ Notiz“, mit Notiz nur ihr Text (ohne „Notiz:“ davor).

### Geändert (Musik-App)

- **Abwesenheiten: dieselbe ruhige Zeile wie im Dienstplaner** („Wann kann ich?“, siehe oben): „Termine | Einträge“ mit blauem
  Kreis, Zeitraum mit ‹ ›, „Filter“ und der grüne Knopf „+ Zeitraum eintragen“ in einer Zeile; „+ Notiz“ gibt es hier nicht
  (die Musik-App kennt keine Notiz an Terminen). Der Haken „Abwesend“ je Termin bleibt.

### Intern

- Neue Bausteine in `ui/bedienung`: `ZeitraumLeiste` (‹ Zeitraum › als ein Rahmen, vorher in „Planen“ von Hand;
  `Terminleiste` nutzt ihn jetzt) und `TextKnopf` (stilles blaues Wort). `AnsichtWahl` kann einen Merker tragen (`zahl`),
  `ReiterZaehler` gibt es in Blau (`ton="blau"`), `FilterKnopf` bekommt `dataTour`; die Werkzeugzeile hält „rechts“ auch ohne Mitte
  rechts. `AbwesenheitenSeite` gibt dem Rahmen nur noch `werkzeug` statt `kopf` + `aktionen`.
- Wächter `bedienKnoepfe`: Obergrenze Dienstplaner 81 → 79. Der eigene rote Zähler der Abwesenheiten ist durch `ReiterZaehler`
  ersetzt.

### Geändert (Dienstplaner)

- **Planen: ruhigere Werkzeugzeile.** Über der Tabelle steht jetzt eine Zeile statt dreien: links die Ansicht (Matrix ·
  Personen · Wer wie oft?), in der Fenstermitte der Zeitraum mit ‹ ›, rechts **Filter** und **⋯**. Am Handy ist sie
  zweizeilig: oben die Ansicht als blauer Knopf mit Pfeil, daneben Lupe, Filter und ⋯ (alle mit Rahmen), darunter der Zeitraum.
- **Gewohnheit: Erinnern und Teilen liegen jetzt im ⋯-Menü** – ebenso **Ablauf bearbeiten**, **Vorlagen** und **Hilfe**, jeweils
  mit Symbol und Wort. Wer „Ablauf bearbeiten“ einschaltet, sieht oben den blauen Knopf „Fertig“, bis er fertig ist. Nichts
  ist weggefallen, nur einen Klick tiefer.
- **Breite Spalten** steht im Filter unter „Anzeige“ (vorher zwei Symbole in der Zeile). Die Zahl am Filter zählt nur
  ausgeblendete Einträge, nicht die Anzeige. **＋ früheren / späteren Termin dazunehmen** liegt im Fenster des Zeitraums.
- **Person hervorheben** ist jetzt eine Lupe rechts neben den Reitern (am Handy in der Werkzeugzeile); ein Tipp klappt das
  Feld auf, Esc oder ✕ klappt es zu. Das Hervorheben selbst ist unverändert.
- **Freie Plätze leiser:** ein graues, gestricheltes Feld mit „＋ frei“. Rot ist nur noch die Zahl „N frei“ am Termin.
- **Zauberstab und Regler** in der Gruppenzeile erscheinen am Rechner erst, wenn die Maus auf der Zeile steht; am Handy sind
  sie immer sichtbar.

### Intern

- Neue Bausteine in `ui/bedienung`: `Werkzeugzeile` (links · Mitte · rechts, Handy zweizeilig mit Rahmen), `AnsichtWahl`,
  `MehrMenue` („⋯“-Menü; `Option` bekommt `symbol`, `gesperrt`, `gewaehlt`) und `HilfeFenster`; `FilterKnopf` bekommt `still`
  und Abschnitte vom Typ `anzeige`, `ZeitraumKnopf` den Bereich `dazu`, `SuchLupe` Namen, Tastenfang und Platz für Vorschläge.
  Neue Icons `mehr` und `hilfe`. Wächter `bedienKnoepfe`: Obergrenze Dienstplaner 83 → 81.
- Testhilfe `dienstplaner/src/mehrMenue.testutil.ts` (Menü öffnen, Eintrag antippen, Zeitraum-Fenster, Filter).
- `tsc -p ui`: zwei Altlasten in `KopfKnopf.test.tsx` und `SuchLupe.test.tsx` behoben.

### Geändert (Dienstplaner + Organigramm + Protokolle + Website)

- **Ruhigere Reiter am Computer.** Die Bereiche oben (z. B. Start · Dienste · Planen) stehen jetzt als Text mit blauer
  Unterstreichung unter dem App-Namen, wie in ChurchTools und in der Musik-App – nicht mehr als Kasten-Umschalter.
  Am Handy bleibt die Leiste unten. Nichts ist weggefallen, nur das Aussehen ist leiser. In den Protokollen steht die
  Lupe am Computer rechts neben den Reitern, der rote Zähler am Reiter „To-Dos“ ist unverändert.

### Intern

- Die Reiter zeichnet `ErweiterungsSeite` selbst (`bereiche`, `handy`, `lupe`) – eine Stelle für alle Apps statt vier
  Kopien. Neuer Wächter `ui/design/reiterUnterstrichen.test.ts`: kein `Segment` mit dem Namen „Bereiche“.

### Intern

- Ruhige Bedienung, Scheibe B1 (noch ohne sichtbare Änderung): `KopfKnopf` bekommt die stille Stufe `still` (ohne Rand
  und Fläche, am Handy mit Rahmen), die aufklappende Suche der Protokolle wandert als `SuchLupe` nach
  `ui/bedienung`, und der Wächter `ui/design/bedienKnoepfe.test.ts` hält die Zahl roher Knöpfe und fester
  Knopfhöhen je App als Obergrenze fest.

### Behoben (Website)

- **Nach dem Neuladen sperrt man sich nicht mehr selbst aus.** Wer eine Seite bearbeitet hatte und die Browserseite neu lud, sah „Diese Seite ist gerade in einem anderen Fenster von dir geöffnet“ – die eigene Sperre vom alten Fenster, die beim Verlassen nicht mehr freigegeben werden konnte, hielt bis zu zehn Minuten. Jetzt steht neben dem Hinweis **„Hier weiterbearbeiten“** (mit Rückfrage).
- Ist die Seite von jemand anderem gesperrt, gibt es **„Bearbeitung übernehmen“**: Die Rückfrage nennt die Person und wie lange ihr letztes Lebenszeichen her ist und sagt deutlich, dass ihre ungespeicherten Änderungen verloren gehen. Das verdrängte Fenster zeigt „Ein anderes Fenster hat die Bearbeitung übernommen“ und speichert nichts mehr; seine letzten Änderungen bleiben dort sichtbar. Wie „Schreiben übernehmen“ in den Protokollen.

### Behoben (Website)

- **Die Vorschau der Website ist in ChurchTools jetzt gestaltet und lässt sich dort bearbeiten.** ChurchTools sperrt Stylesheets als `data:`-Adresse und Skripte ohne Erlaubnis – darum sah die Vorschau nach „Startseite anlegen“ ungestaltet aus, und die Leisten zum Bearbeiten fehlten. Das Stylesheet steht jetzt direkt im Vorschau-Dokument, und die Bearbeiten-Leiste trägt die Erlaubnis (Nonce) der ChurchTools-Seite.
- Läuft das Bearbeiten-Skript in der Vorschau trotzdem nicht, steht oben ein Hinweis („Bearbeiten in der Vorschau ist gerade nicht möglich …“) statt dass die Leisten still fehlen.
- Im Baustein-Fenster „Eigenes HTML“ steht dazu: Skripte darin laufen in der Vorschau in ChurchTools nicht, auf der Website schon.

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v0.11.1 gebracht.

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf den Stand v1.2.0 gebracht: To-Dos „Gemeinsam“ oder „Jeder für sich“, Haken
  statt Weiterschalten, neue Karte und Tabelle, Vorschläge in Kurzform.

### Intern

- README-Bilder-Skript: Der Reiter „To-Dos“ der Protokolle heißt seit v1.1.0 für Bildschirmleser „To-Dos, 4 fällig“ –
  Aufnahme und Standbild suchen ihn jetzt mit und ohne Zähler (vorher brach der Lauf ab). Protokolle-GIF neu (W8).

### Neu (Website)

- **Seiten direkt in der Vorschau bearbeiten (W3a-2).** Wie bei Squarespace: Fährt man über einen Abschnitt, erscheint eine Leiste (Gestalten, nach oben, nach unten, kopieren, löschen); zwischen den Abschnitten steht „Abschnitt einfügen“, in jeder Spalte „+ Baustein“, und ein Klick auf einen Baustein öffnet ihn. Am Handy genügt ein Tipp auf den Abschnitt. In der Vorschau führt kein Link irgendwohin und kein Formular schickt etwas ab.
- **Abschnitt einfügen:** die Vorlagen als Kacheln mit kleinem Schema-Bild („Eigenes HTML“ nur für die Leitung). **Abschnitt gestalten:** Hintergrund (Hell, Sanft, Hauptfarbe, Akzent, eigene Farbe, Foto mit Abdunkeln – das Foto ist vorerst ein Platzhalter, eigene Bilder kommen später), Spalten, Abstand, Breite, Höhe, Ausrichtung, Textfarbe und Sprungmarke. Änderungen sieht man sofort; „Abbrechen“ stellt den Stand vor dem Öffnen wieder her. Weniger Spalten: Die Inhalte rutschen in die letzte, nichts geht verloren.
- **Baustein bearbeiten** für alle 15 Arten (Überschrift, Text mit Knöpfen für Fett/Kursiv/Link/Liste/Zwischenüberschrift, Knöpfe, Bilder, Galerie, Termine mit Kalenderwahl aus ChurchTools, Beiträge, Slider, Livestream, Kontaktformular, Gruppen, Trenner, Eigenes HTML), dazu **Baustein hinzufügen** und **Entfernen** (fragt nach). **Seite einstellen:** Titel, Adresse, Beschreibung, „Im Menü zeigen“ und die Reihenfolge im Menü; „Seite löschen“ steht jetzt hier.
- **Gespeichert wird von selbst** – nach „Fertig“ und nach jeder Leistenaktion – in die „Entwürfe“. Oben steht immer „Speichert … / Gespeichert / Nicht gespeichert“. Scheitert das Speichern vorübergehend (ChurchTools antwortet nicht), bleibt die Änderung stehen: „Erneut versuchen“, nichts wird neu geladen. Ungültiges (z. B. eine Adresse mit „javascript:“, eine doppelte Sprungmarke) wird nie gespeichert; die Meldung steht im Fenster.
- **Eine Person bearbeitet, die anderen sehen zu:** Wer eine Seite anfasst, sperrt sie für andere („Gerade bearbeitet von …“ – dann nur ansehen). Die Sperre hält, solange die Seite offen ist, und verfällt nach zehn Minuten ohne Lebenszeichen. Hat jemand die Seite inzwischen geändert, wird nicht darüber geschrieben, sondern gefragt, ob neu geladen werden soll.
- Der Demo-Modus (`?demo`) spielt das Bearbeiten ganz ohne ChurchTools durch – mit den Fällen „gesperrt“ und „Speichern scheitert einmal“.

### Intern (Website)

- Die Schreibsperre („eine Person schreibt, alle lesen“) steht jetzt einmal in `shared/ct/sperre.ts`; die Protokolle nutzen sie von dort (`shared/protokolle/speicher.ts` führt sie unter dem alten Namen weiter), Verhalten unverändert. Die Website legt sie als eigenen Wert je Seite ab (`shared/website/sperre.ts`), damit ein Lebenszeichen nicht mit dem Speichern der Seite um denselben Wert streitet.
- Rechenregeln des Editors rein und getestet (`shared/website/bearbeiten.ts`), Speichern eins nach dem anderen (`shared/website/schlange.ts`), neue Bausteine aus denselben Erzeugern wie die Vorlagen (`neuerBaustein`). Nachrichten der Vorschau nimmt die Erweiterung nur aus dem eigenen `iframe`, in fester Form und mit Stellen, die es gibt; Löschen fragt immer nach.
- Testfälle TF-WEBSITE-05 bis 09.

### Behoben (Dienstplaner)

- **„Planen“ zeigt jetzt jeden Dienst, den du planen darfst – auch wenn ihn gerade kein Termin braucht.** Bisher fehlte
  z. B. „Abendmahl“ (Moderation & Predigt) im Filter und als Zeile, solange er an keinem Termin im gezeigten Zeitraum
  vorgesehen war; man musste ihn erst in ChurchTools einschalten. Jetzt steht er in der Matrix und in „Personen“ da und
  lässt sich über die Plätze einschalten – am Handy über den Plätze-Knopf im Kopf der Gruppe, der dafür jetzt auch an
  Terminen steht, an denen die Gruppe nichts vorgesehen hat. Wer einen Dienst nur sehen darf, bekommt keine leeren Zeilen.

### Neu (Website)

- **Neue ChurchTools-Erweiterung „Website“ (Grundgerüst, W3a-1).** Ein Admin wählt die Gruppe „Website“ und richtet mit einem Knopf ein (zwei Bereiche für die Daten: „Entwürfe“ und „Veröffentlicht“). Bearbeiten dürfen die Website Admins und die Leitung dieser Gruppe; alle anderen sehen einen freundlichen Hinweis. Die Rechte an den Bereichen vergibt die Verwaltung vorerst von Hand (Anleitung `docs/betrieb/WEBSITE.md`).
- **Seiten:** links die Seitenliste („Im Menü“, „Weitere Seiten“, die Startseite markiert), rechts die **Vorschau** mit dem Umschalter Computer | Handy. **Neue Seite** (Titel eingeben, die Adresse entsteht daraus) und **Seite löschen** (mit Rückfrage, ein Menüpunkt dazu geht mit). Hat die Website keine Startseite, bietet ein Hinweis „Startseite anlegen“ an – nie von selbst. „Aussehen“ und „Freigaben“ folgen in späteren Schritten.
- **Vorschau mit dem echten Renderer** in einem abgeschotteten Fenster (`sandbox="allow-scripts"` ohne `allow-same-origin`), damit der Baustein „Eigenes HTML“ nie an ChurchTools herankommt. Das gemeinsame Stylesheet der Website (`shared/website/website.css`) ist jetzt Teil des Repos; ein Test stellt sicher, dass jede Klasse, die der Renderer ausgibt, eine Regel hat (dabei ergänzt: Bild + Text nebeneinander, Gruppen- und Videobilder).
- **Speichern in Kopf + Teilen:** Seiten, Menü und Einstellungen liegen im Speicher der Erweiterung, bei Bedarf auf mehrere Werte verteilt (ein Wert fasst höchstens 10.000 Zeichen). Zuerst die neuen Teile, dann der Kopf, zuletzt die alten Teile weg – bricht es unterwegs ab, bleibt der bisherige Stand lesbar. Beschädigte oder fremde Werte werden angezeigt und nie gelöscht; ein vorübergehender Fehler beim Lesen verändert nichts.

### Intern (Website)

- Die Aufteilung großer Werte in Teile (`teileBauen`, `textAusTeilen`, `pruefsumme`) steht jetzt einmal in `shared/ct/teile.ts`; die Protokolle nutzen sie von dort (`shared/protokolle/speicher.ts` ist nur noch die Hülle), Verhalten unverändert.
- Neu eingehängt wie die anderen Erweiterungen: Workspace `website`, Build, Lint, CI-Paketschritt, Release-Workflow `website-v*` (kein Tag gesetzt), Release-Notizen, E2E-Rauchtest mit Demo (`?demo`), Quelltext-Wächter, `docs/betrieb/WEBSITE.md`, Testfälle TF-WEBSITE-01 bis 04, Datenschutz-Eintrag.

### Neu (Protokolle)

- **To-Do-Karte in zwei Teilen.** Oben der Haken (ein Kreis, 44 px zum Antippen), klein und blau die Gruppe (nur wenn mehrere Gruppen zu sehen sind)
  und der Titel; darunter eine **Fußzeile**: links das Frist-Kästchen, das Schild „in Arbeit“ und die Symbole, rechts die **Gesichter** der Zuständigen
  (höchstens 3, bei mehr 2 und „+N“, der Tooltip nennt alle Namen). Im Board ist die Fußzeile durch eine feine Linie abgesetzt. Die bisherige
  Status-Marke mit Wort entfällt – ein leerer Kreis heißt „offen“.
- **Frist in Worten.** „seit 20.10.“ (rot umrandet), „heute“ und „morgen“ (orange), innerhalb der nächsten 7 Tage der Wochentag („Samstag“), sonst
  „29.11.“; der Tooltip nennt das volle Datum, bei Erledigten steht nur das Datum. Dasselbe Kästchen steht auch auf der Startseite bei „Meine offenen To-Dos“.
- **Symbole.** Bei „Jeder für sich“ ☑ 2/5: ein Tipp klappt auf, wer fertig ist (in Liste, Tabelle und Board). Dazu die Sprechblase mit der Zahl der
  Notizen und das Dokument-Symbol „aus einer Sitzung“ (ein Tipp führt ins Protokoll). „Auf Karte anzeigen“ bei den Notizen zeigt die letzte Notiz als leise Zeile
  unter dem Titel.
- **Erledigte Karten** sagen „Erledigt von Peter am 12.11.“ (mit Gesicht), bei „Jeder für sich“ „Alle fertig am …“; im Fenster steht der Satz unter dem Status.
- **Tabelle am Computer.** Die Liste wird eine Tabelle mit festen Spalten: Haken · Aufgabe · Gruppe · Fällig · Zuständig · Stand · Überblick. Die Form richtet sich
  nach der Breite des Kastens (die Erweiterung läuft in ChurchTools mit unbekannter Fensterbreite): zuerst fällt die Spalte „Gruppe“ weg, darunter
  werden es wieder Karten. Das Board bleibt Karten.
- **Kopfzeile.** Die Pillen **„Alle | Meine“** stehen direkt sichtbar – sie sind ein Kurzweg auf den Filter „Zuständig“ (derselbe Zustand, keine zweite
  Filterlogik). **Gruppieren** ist jetzt ein Auswahlknopf: Nach Status, **Nach Fälligkeit** (Überfällig · Diese Woche · Später · Ohne Frist · Erledigt),
  Nach Person.

### Geändert (Protokolle)

- **Fenster „To-Do“:** Die Reihenfolge ist Was · Gruppe/Bis · **Zuständig** · So wird es erledigt · Status bzw. „Wer ist fertig?“ · Notizen. Bei „Aus welcher
  Sitzung“ gibt es keinen Schalter „Auf Karte anzeigen“ mehr – das Dokument-Symbol steht immer da.

### Neu (Protokolle)

- **„Jeder für sich“.** Bei zwei oder mehr Zuständigen wählt das Fenster „To-Do“ unter **„So wird es erledigt“**: **Gemeinsam** (einer
  erledigt es für alle – wie bisher, bestehende To-Dos ändern sich nicht) oder **Jeder für sich** (jeder hakt seinen Teil selbst ab).
  Statt des Status-Umschalters steht dann die Liste **„Wer ist fertig?“** (Name, „✓ am …“ bzw. „offen“). Den eigenen Teil hakt man selbst ab,
  **für andere nur die Leitung**. Der Gesamtstand läuft von selbst: niemand fertig = offen, einige = in Arbeit, alle = erledigt – so steht die
  Karte im Board in der richtigen Spalte. Auf der Startseite und im To-Do-Hinweis (Band, Zähler) steht ein solches To-Do nur, **solange mein Teil fehlt**.
  Im Protokoll-Editor schaltet das Schildchen „Wer?“ den Modus. Zwei, die kurz nacheinander abhaken, löschen sich nicht gegenseitig.
- **Rückgängig an der Karte.** Nach dem Abhaken in der To-Do-Übersicht bleibt die Karte 5 Sekunden an ihrem Platz (durchgestrichen) mit
  „Rückgängig“ direkt an der Karte, dann rutscht sie zu „Erledigt“.

### Geändert (Protokolle)

- **Haken statt Weiterschalten.** Die Status-Marke in der To-Do-Übersicht, der Kreis an der Aufgabe im Protokoll und der Kreis in „Offene
  To-Dos“ sind jetzt ein Haken: ein Tipp hakt ab (offen oder in Arbeit → erledigt), noch ein Tipp nimmt zurück (erledigt → offen) – er springt
  nicht mehr auf „in Arbeit“. „In Arbeit“ stellt man im Fenster „To-Do“ ein oder zieht die Karte im Board in die Spalte.

### Geändert (Protokolle)

- **Vorschläge in Kurzform.** In der Karte „Vorschläge“ (Reiter „Sitzungen“) und im Kasten beim Protokollschreiben steht jeder
  Vorschlag als eine Zeile: Titel, darunter höchstens eine Zeile Text und „von …“. **Antippen klappt ihn auf** – erst dann stehen
  der ganze Text und die Knöpfe (Ändern, Zurückziehen, Übernehmen, Nächstes Mal, Ablehnen) da; aufgeklappt ist immer nur einer.
- **Karte einklappbar.** Der Kopf „Vorschläge · n offen“ klappt die Karte zu und auf: Standard offen, wenn es offene gibt, sonst
  zu. Das Gerät merkt sich die Wahl (je Person und Gruppe).
- **Übernommene verschwinden aus der Liste.** Stattdessen trägt die Sitzung in „Kommend“ die Marke „n Vorschläge übernommen“;
  die Marke für die offenen heißt jetzt „n Vorschläge offen“. Zurückgezogene stehen ebenfalls nicht mehr in der Liste.
- **Abgelehnte bleiben 7 Tage.** In einer kleinen Gruppe „Abgelehnt · verschwindet nach 7 Tagen“, nur für den, der vorschlug, und
  die Leitung – mit „Grund: …“ und „noch n Tage sichtbar“. Ein „×“ blendet einen früher aus (nur auf diesem Gerät). Gespeichert
  bleibt alles; nichts wird gelöscht. Die Gruppe „Erledigt“ mit 60 Tagen entfällt.

### Intern (Protokolle)

- Die Regeln (nur Offene in der Karte, übernommen je Sitzung, 7-Tage-Sichtbarkeit in Ortszeit der Gemeinde, Einklapp-Standard)
  stehen als Funktionen in `shared/protokolle/vorschlaege.ts` und sind dort getestet; die Sitzungszeile nutzt `offeneFuer`
  statt einer eigenen Nachrechnung.

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` und README auf den Stand v0.11.0 gebracht: „Erinnern“, „Plan teilen“ in drei Ansichten,
  Platzzahl mit Entwürfen; Bild des Dienstplaners im README neu (mit dem Knopf „Erinnern“).

### Intern (Website)

- Website-Kern umgebaut auf **Abschnitte mit Spalten und Gestaltung**: Eine Seite besteht aus Abschnitten (Hintergrund als Farbe der Gemeinde, eigene Farbe oder Foto, Textfarbe, Abstand, Breite, Höhe, Anker), jeder Abschnitt aus 1 bis 4 Spalten (Aufteilung 1, 1-1, 2-1, 1-2, 1-1-1, 1-1-1-1; die Spaltenzahl muss passen), jede Spalte darf einen eigenen Hintergrund haben. Der Renderer gibt die Klassen des abgenommenen Entwurfs aus; eigene Werte gehen nur als geprüfte CSS-Variablen ins `style`.
- Neue und geänderte Bausteine: Überschrift mit Größe und Punkt, Akzentzeile, Knopf-Reihe (1 bis 4 Knöpfe, auch Sprunglinks auf Anker), Bild füllt die Spalte, „Eigenes HTML“ (bewusst ungeschützt, nur für die Leitung; Rechte folgen mit dem Builder). Einstellungen um Farben, Schriften, eigenes CSS, Bannertext und Datenschutz-Link erweitert; ohne Angaben gelten neutrale Vorgaben. Das Theme (Variablen, `@font-face`, eigenes CSS) steht im `<style>` jeder Seite, eigenes CSS kann nicht daraus ausbrechen. Feste Schriftauswahl mit 14 freien Schriften (nur die Liste, die Dateien folgen) und 15 Abschnitt-Vorlagen mit Platzhalter-Inhalten.
- YouTube nur mit Einwilligung: Videos mit gültiger Kennung zeigt der Renderer als Sperre (Vorschaubild, Abspiel-Knopf, Datenschutz-Link, „Auf YouTube ansehen“), nie als iframe – den Player setzt erst das Seiten-Skript nach der Zustimmung ein. Banner und „Einwilligung ändern“ erscheinen nur auf Seiten mit Video; das Skript (Handy-Menü) ist auf jeder Seite eingebunden. `pruefeWebsite` prüft zusätzlich doppelte Anker und IDs über Abschnitte, Spalten und Bausteine, Sprunglinks und den Datenschutz-Link.

### Neu (Dienstplaner)

- **„Plan teilen“: dritte Ansicht „Je Person“.** Für jede Eingeteilte ein eigener Abschnitt mit Datum, Uhrzeit, Termin und Dienst – beim ganzen Plan mit der
  Gruppe dahinter. Darunter die Reihe **Seiten**: _Seite je Person_ (jede beginnt eine neue Seite, zum Verteilen oder Aushängen) oder _Untereinander_
  (ein Abschnitt, der nicht mehr auf die Seite passt, steht ganz auf der nächsten). Abgesagte Termine fehlen wie bei „Personen“; die Wahl merkt sich das Gerät.

### Intern (Website)

- Kern der neuen Gemeinde-Website (`shared/website/`): Inhaltsmodell mit 13 Bausteinen, Seiten, Menü und Einstellungen als geprüfte Schemas, Speicherformat `website:v1:` je Einheit (Grenze 10.000 Zeichen je Wert) und Gesamtprüfung (eine Startseite, keine doppelten Pfade, keine toten Links).
- Ein Renderer für Vorschau und Bau: Seite und Bausteine werden zu semantischem HTML ohne Skripte und fremde Ressourcen; Texte und Links sind gegen Einschleusen geschützt, Daten und Uhrzeiten deutsch in der Zeitzone der Gemeinde (kommt aus den Einstellungen, keine feste Zone im Code).

### Neu (Dienstplaner)

- **„Plan teilen“: zweite Ansicht „Personen“.** Unter „Was“ gibt es jetzt die Reihe **Ansicht** (_Termine_ · _Personen_). Bei _Personen_ steht auf dem Blatt
  eine Tabelle: je Eingeteiltem eine Zeile (alphabetisch), je Termin eine Spalte, in der Zelle die Dienste, ganz hinten die Zahl der Dienste.
  Abgesagte Termine fehlen, ab neun Terminen wird in Blöcke zu acht geteilt. Was, Gruppe und Ansicht merkt sich das Gerät.

### Geändert (Dienstplaner)

- **„Plan teilen“ ist übersichtlicher.** Oben steht jetzt die Reihe **Was**: _Ganzer Plan_ oder _Eine Gruppe_ – bei „Eine Gruppe“ darunter eine
  Zeile mit den eingeblendeten Gruppen. Die Wahl merkt sich das Gerät wie bisher.
- **„Wir suchen noch …“ gibt es nicht mehr.** Wer es zuletzt gewählt hatte, sieht beim nächsten Mal den ganzen Plan; eine gemerkte Gruppe bleibt.

### Intern (Anmeldungen)

- **Nachweise: der Antrag als eigene PDF** (Etappe F, Scheibe N1d; veröffentlicht wird erst nach Etappe F). Im Abschnitt „Antrag
  (Bescheinigung in ChurchTools)“ des Fensters „Nachweis-Art“ gibt es neben dem Baukasten die Gestaltung **„Eigene PDF“**: Die
  Gemeinde lädt ihr vorhandenes Antragsformular als PDF hoch (bis 15 MB), die Erweiterung macht aus der **ersten Seite** ein
  Hintergrundbild (JPEG, ~150 dpi; wird es über 2 MB, erneut mit gröberer Auflösung) und übernimmt das **Seitenformat** der PDF. Die
  Platzhalter `[Nachname], [Vorname]`, `[Vorname]`, `[Nachname]`, `[Geburtsdatum]`, `[Adresse]`, `[Heute]`, `[E-Mail]` und die
  **Unterschrift** (Bild) zieht man mit Maus oder Finger an ihre Stelle; beim ersten Hochladen stehen Name, Geburtsdatum, Adresse,
  „Ort, [Heute]“ und Unterschrift schon untereinander. Schriftgröße je Platzhalter (9, 11, 13 pt), Breite der Unterschrift (30 bis
  70 mm), Pfeiltasten verschieben, Entf entfernt. Eine mehrseitige PDF nimmt nur Seite 1 (mit Hinweis); eine kaputte oder
  verschlüsselte PDF meldet es verständlich und ändert nichts. Wechseln zwischen Baukasten und PDF verliert im offenen Fenster nichts.
- **Wie es gespeichert wird:** derselbe Weg wie beim Baukasten (globale Vorlage „Antrag: Nachweis: …“, HTML-Datei, Gruppenrolle
  Teilnehmer, alles nachgelesen). Das HTML hat das Seitenformat der PDF (`@page`), das Hintergrundbild ganzseitig und die Felder
  absolut positioniert – **Positionen in Prozent der Seite, Anker ist die linke obere Ecke**; Editor und HTML rechnen mit
  derselben Funktion. Seitenformat und Platzhalter stehen im Datenblock der Art (Fassung 3, Fassung 1 und 2 bleiben lesbar), das
  Seitenbild nur im HTML. Ist der bisherige Antrag nicht lesbar, wird nichts geschrieben, was das Seitenbild verlieren könnte.
- **pdf.js wird erst beim Wählen einer PDF geladen** (eigener Baustein, Worker als eigene Datei); die Erweiterung wächst dadurch von
  etwa 0,5 auf 1,0 MB (ChurchTools nimmt Pakete bis etwa 2,2 MB). `pdfjs-dist` steht jetzt auch in den Abhängigkeiten der
  Anmeldungen. Neu in `ui/teilen/pdfSeiten.ts`: `pdfSeiteOeffnen` (Seitenzahl, Maße in pt, Zeichnen in beliebigem Maßstab).

### Geändert (Dienstplaner)

- **Plätze ändern geht jetzt auch, wenn Entwürfe dort liegen.** Bisher waren „+“ und „−“ gesperrt („Hier liegt ein Entwurf – erst
  senden oder entfernen.“), weil ChurchTools die Plätze beim Ändern neu nummeriert. Jetzt trägt der Dienstplaner die Entwürfe dieses
  Dienstes an diesem Termin danach selbst auf ihre neuen Plätze um – im Plätze-Fach der Matrix, im Fenster in „Personen“ und bei
  „Platz dazunehmen“ im Fenster „Dienst voll“ (auch für Gäste), ebenso bei „Vorlage übernehmen“.
- **„+“ geht immer, „−“ hört bei den Plätzen mit Inhalt auf:** nicht unter die belegten Plätze und die Entwürfe auf freien Plätzen
  („Auf den freien Plätzen liegen Entwürfe – zum Verkleinern erst einen entfernen.“). Ein Entwurf auf einem belegten Platz (Ersetzen,
  Zurückziehen) hält die Zahl nicht fest. Fällt ein Platz mit Entwurf weg, zieht der Entwurf auf einen freien Platz ohne Entwurf.
- **Gesperrt bleibt es nur,** wo du die Entwürfe der Dienstgruppe nicht ändern darfst. Geht beim Umtragen etwas schief, steht die neue
  Platzzahl trotzdem – eine Meldung nennt, wie viele Entwürfe nicht mitgehen konnten, und die Seite lädt Plan und Entwürfe neu.
- **Nach dem Ändern der Platzzahl lädt der Plan sofort neu,** nicht erst beim Schließen des Fensters – bis Plätze und Entwürfe
  zusammenpassen, sind „+“ und „−“ kurz aus (Schließen geht). So zeigt die Matrix nach einer Änderung gleich den neuen Stand.

### Intern (Anmeldungen)

- **Nachweise: der Antrag als ChurchTools-Bescheinigung** (Etappe F, Scheibe N1c; veröffentlicht wird erst nach Etappe F). Im Fenster
  „Nachweis-Art“ gibt es den Abschnitt „Antrag (Bescheinigung in ChurchTools)“ mit dem Schalter „Mit Antrag“ (bei neuen Arten an):
  Logo (der Gemeinde, eigenes Bild oder ohne), Briefkopf, Überschrift, Text mit den Einfüge-Pillen `[Vorname] [Nachname]
[Geburtsdatum] [Adresse] [Heute]`, Unterschrift als Bild und eine A4-Vorschau mit Beispielperson. Jede Person der Gruppe
  „Nachweis: …“ lädt den Antrag in ChurchTools mit ihren Daten als PDF herunter. Die Aufforderungs-Mail neuer Arten nennt den Weg
  dorthin. In der Liste steht je Art „Mit Antrag“ oder „Ohne Antrag“.
- **Wie es gespeichert wird:** eine globale HTML-Vorlage vom Typ „Bescheinigung“ (Name „Antrag: Nachweis: …“), an die
  **Gruppenrolle** Teilnehmer gehängt; fremde Bescheinigungen an der Rolle bleiben. Die Texte stehen im Datenblock der Art
  (Fassung 2, Fassung 1 bleibt lesbar), die Bilder nur im HTML der Vorlage – nie als Gruppenbild. Bilder werden im Browser
  verkleinert (längste Seite 800 Pixel). Jeder Schritt wird nachgelesen; „Nochmal“ legt keine zweite Vorlage an. Ist der bisherige
  Antrag nicht lesbar, wird nichts geschrieben, was ein Bild verlieren könnte. „Mit Antrag“ aus hängt die Vorlage ab, löscht sie nicht.
  Fehlt das Recht „Gemeinde-HTML-Vorlagen verwalten“, sagt es das Fenster vor dem ersten Schreiben.
- **Die Teilnehmer-Rolle der Gruppenart „Nachweis“ bekommt „Gruppeninfos sehen“** (Messung M6): Nur so finden Teilnehmer ihren Antrag
  unter „Meine Gruppen“. Sie sehen dann die Gruppe und die Namen der anderen Mitglieder, keine Angaben oder Ergebnisse. Der
  Hinweis im Fenster sagt es.

### Intern (Anmeldungen)

- **Nachweise: die Seite „Nachweise“ und das Fenster „Nachweis-Art“** (Etappe F, Scheibe N1b; veröffentlicht wird erst nach Etappe F). Auf der Startseite gibt es unter
  „Deine Gruppen“ die Karte „Nachweise“ – sichtbar für alle mit „Berechtigungen verwalten“ und für die Leitung einer
  Nachweis-Gruppe. Die Seite (`#/nachweise`) listet die Nachweis-Arten (z. B. Führungszeugnis) mit Gültigkeit und
  Vertrauenspersonen. Wer „Berechtigungen verwalten“ hat, legt neue Arten an und bearbeitet vorhandene; allen anderen sagt
  ein Hinweis, wer das darf.
- **Was „Speichern“ in ChurchTools anlegt:** die Gruppe „Nachweis: …“ (eingeschränkt sichtbar), die drei Angaben je Person
  (Eingesehen am, Ausgestellt am, Ergebnis – auf Sicherheitsstufe 4, nicht im Anmeldeformular), die Einstellungen der Art
  unsichtbar in der Beschreibung, die Vertrauenspersonen als Leiter und der Ablauf (Aufforderung, Einladung zu ChurchTools,
  Folgeaufgabe „Einsicht nehmen“, Kreislauf „Erneut einsehen“ nach der eingestellten Gültigkeit). Jeder Schritt wird
  nachgelesen; danach zeigt das Fenster, was in ChurchTools steht. Scheitert ein Schritt, sagt es, was steht und was fehlt –
  „Nochmal“ legt nichts doppelt an. Eine Art, die es schon gibt, wird nicht noch einmal angelegt.
- **Beim Bearbeiten** behält der Ablauf seine Schritte samt Nummern, laufende Personen gehen nicht verloren. Eine
  Vertrauensperson wird nur auf ausdrücklichen Klick entfernt – und nicht, wenn sie selbst Angaben in der Gruppe hat.
  Hat jemand den Ablauf in ChurchTools umgebaut, lässt die Erweiterung ihn stehen und sagt es.
- **Die Leiter-Rolle der Gruppenart „Nachweis“ bekommt fünf Rechte** statt einem: Gruppeninfos sehen, Gruppenmitglieder sehen,
  Gruppenmitgliedsfelder sehen und bearbeiten (Stufe 4) und Follow-ups durchführen. Die Teilnehmer-Rolle bekommt keins.

- „Rollen fehlen“ bei der Grundlage für Nachweise heißt jetzt mit eigener, klarer Meldung (statt „ChurchTools antwortet gerade
  nicht“): Es ist keine Störung, sondern etwas, das in ChurchTools nachzusehen ist.

- Demo (`?demo`): zwei Nachweis-Arten (Führungszeugnis, JuLeiCa) und das Anlegen einer neuen; `?demo=vertrauen` zeigt die
  Seite für eine Vertrauensperson ohne „Berechtigungen verwalten“.

### Neu (Dienstplaner)

- **„Erinnern“ in Planen.** Neben „Teilen“ steht der Knopf **Erinnern** (nur für Planer). Er schickt jedem, der für Termine im gezeigten
  Zeitraum noch nicht geantwortet hat, **eine eigene Mail mit seinen offenen Terminen** und einem Knopf „Im Dienstplaner eintragen“ direkt in
  „Wann kann ich?“. Das Fenster zeigt die Dienstgruppen als Knöpfe mit der Zahl der Fehlenden, darunter die Empfänger – mit Haken zum Abwählen
  und **Vorschau** der Mail –, „Text anpassen“ (Betreff und Text) und „Eine Kopie an mich“. Erinnert wird, wer weder Ja/Vielleicht noch Nein
  (Abwesenheit) eingetragen hat und dort nicht schon eingeteilt ist. **Es wird wirklich verschickt** – über ChurchTools, Absender bist du.
- **Sicher beim Verschicken.** Antworten oder Abwesenheiten einer Gruppe nicht sichtbar, Ladefehler: Die Gruppe ist **gesperrt** (mit Grund) –
  nie bekommt jemand eine Erinnerung, nur weil man seine Antwort nicht sehen kann. Hakt ChurchTools mitten im Versand, **hält das Fenster an**
  („3 von 8 verschickt“), schickt nichts doppelt und sagt, bei wem unklar ist, ob die Mail rausging; „An die übrigen senden“ schickt nur, was
  noch fehlt.

### Intern (Dienstplaner)

- Die volle Adresse einer Seite der Erweiterung (Instanz + `/ccm/<Kürzel>/` + Adresse) baut **eine** Funktion (`erweiterungsLink` in
  `ui/erweiterung/kuerzel.ts`) – für die Mail „Erinnern“, den Beitrag der Protokolle und den Link zur Musik-App.

### Doku (alle Apps)

- Die Anleitungen nennen jetzt die Voraussetzung: **Erweiterungen muss der ChurchTools-Support freischalten.** Fehlt unter
  _Administration_ der Punkt „Erweiterungen“, ist das der Grund – neuer Abschnitt „Erweiterungen freischalten“ in
  `docs/betrieb/ERWEITERUNG.md`, Hinweis in allen Installations-Anleitungen und im README.

### Intern (Anmeldungen + Organigramm)

- **Anmeldungen: Grundlage für Nachweise** (Etappe F, Scheibe N1a; noch ohne Oberfläche, die kommt in N1b).
  `anmeldungen/src/nachweise.ts` liest (`nachweisGrundlageLesen`) und sichert (`nachweisGrundlageSichern`), was
  ChurchTools für Nachweis-Arten braucht: die Gruppenart „Nachweis“ und an ihrer Leiter-Rolle das gruppeninterne Recht
  „Follow-ups durchführen“. Angelegt wird nur, was fehlt; das Recht wird nur ergänzt, nie entzogen; alles wird nachgelesen.
  Die Rechte der Rolle liest die Erweiterung nur mit „Berechtigungen verwalten“; „nicht lesbar“ wird nie zu „fehlt“.
- **Ein gemeinsamer Baustein statt zwei Abschriften:** Suchen, Anlegen, Rollen und Rechte der Gruppenart stehen jetzt in
  `shared/ct/gruppenart.ts`, der echte ChurchTools-Anschluss in `ui/ct/ctPort.ts`. Das Organigramm („Gruppenwechsel
  einrichten“) nutzt ihn – Verhalten und Texte unverändert; `fehlendeLeiterRechte` ist ein Einzeiler darauf.

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` und README auf den Stand v0.10.0 gebracht: Reiter „Wann kann ich?“ statt
  „Abwesenheiten“, Antworten in „Personen“, „Wer kann?“ und beim Zauberstab.

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf den Stand v1.1.0 gebracht: Hinweis auf fällige To-Dos (Band auf der
  Startseite, Zähler am Reiter „To-Dos“, Einstellung in der Verwaltung).

### Neu (Dienstplaner)

- **„Wer kann?“ zeigt die Antworten aus „Wann kann ich?“.** Die Liste ist in Abschnitte geteilt: **Hat Ja gesagt**, **Vielleicht**,
  **Keine Antwort** – jeweils mit der Zahl – und darunter eingeklappt **Kann nicht / abwesend** (aufklappbar, die Personen dort bleiben
  wählbar). Innerhalb eines Abschnitts bleibt die Reihenfolge „frei und selten dran“. Die **Notiz** der Antwort steht kursiv als zweite
  Zeile („Vielleicht: „nur bis 12 Uhr““). Wer in ChurchTools abwesend ist (auch mit Ja) oder **nur für andere Dienste** geantwortet
  hat („Ja – nur für Gesang“), steht unter „Kann nicht / abwesend“. Unten der Hinweis: Die Antwort ersetzt nicht die Prüfung von
  ChurchTools – Warnungen bleiben rot, ein Klick trägt trotzdem ein. Die Suche filtert über alle Abschnitte.
- **Der Zauberstab bevorzugt Ja.** Er nimmt zuerst, wer Ja gesagt hat, dann Vielleicht, dann Personen ohne Antwort – innerhalb davon wie
  bisher nach ChurchTools-Punkten, Einsätzen im Lauf und Namen. Die Grenze von −100 Punkten bleibt (auch ein Ja darunter wird nicht
  genommen); wer nur für andere Dienste geantwortet hat, wird für diesen Dienst nicht genommen. Im Fenster steht die Antwort hinter
  dem Namen („Ben (0×) – Ja“).
- **Sicher, wenn die Antworten fehlen.** Sind sie nicht sichtbar (Speicher nicht eingerichtet, kein Recht, Dienstgruppe nicht planbar),
  sehen „Wer kann?“ und der Zauberstab aus wie bisher. Gelingt das Laden nur vorübergehend nicht, steht die bisherige Liste da mit dem
  Hinweis „Antworten aus „Wann kann ich?“ gerade nicht geladen“ – niemand wird dann als „Keine Antwort“ einsortiert.

### Intern (Dienstplaner)

- Raster, „Wer kann?“ und Zauberstab ordnen eine Antwort mit **derselben Regel** ein (`antwortFuer`/`antwortStufe` in
  `shared/dienstplan/personenAntworten.ts`).

### Neu (Protokolle)

- **Hinweis auf fällige To-Dos.** ChurchTools kann keine zeitgesteuerten Erinnerungen schicken – darum weist die Erweiterung
  jetzt **beim Öffnen** hin: Auf der **Startseite** steht unter der Begrüßung ein Band („**2 To-Dos überfällig**, 1 bis Sa, 21.11.
  fällig“, rot; nur bald Fälliges ruhig blau) mit dem Weg „Zu meinen To-Dos“, und der Reiter **„To-Dos“** trägt auf jeder Seite eine
  **rote Zahl** (überfällig + bald fällig; unten am Handy, oben am Computer). Gezählt werden nur **deine** offenen To-Dos aus allen
  Gruppen. Die Zahlen kosten keinen zusätzlichen Abruf – Start und Reiter „To-Dos“ geben ihre gelesenen To-Dos weiter.
- **Einstellbar in der Verwaltung** (Karte „Hinweis auf fällige To-Dos“, nur Admins, gilt für alle): **Aus**, **Nur Überfällige** oder
  **1 / 3 / 7 / 14 Tage vorher**; Standard **3 Tage**. Wer die Einstellung nicht lesen kann, arbeitet mit dem Standard – nie mit „Aus“.

### Intern

- **Anmeldungen: Team-Mail** (Etappe F, Scheibe F7c; veröffentlicht wird erst nach Etappe F). Entwurf `f7-mails-v1`,
  Klick-Runden 11 und 12, Messung M2 – ohne Server-Teil.
  - Nach dem Absenden schickt das Formular über „Leiter kontaktieren“ (`POST /publicgroups/{id}/mailToLeaders`, ohne
    Login, mit frischem Schlüssel) eine Mail an alle Leiter der Gruppe mit Mail-Adresse. Absender ist, wer anmeldet –
    Antworten gehen an diese Person. Eine Mail je Anmeldung; „Noch einmal“ schickt eine eigene für den Rest.
  - Inhalt in einem Absatz (ChurchTools übernimmt keine Umbrüche): eigener Text mit gefüllten `[Frage]`, Anmelde-Nr.,
    Antworten zur Anmeldung, je Person Name, Stand („Platz“, „Warteliste“, „muss die Anmeldung noch per Mail
    bestätigen“) und ihre Antworten; bei noch zu bestätigenden ein Vermerk. Ausgeblendete Fragen zählen nicht.
  - Scheitert die Mail (Netz, keine Leitung mit Mail-Adresse → 500), steht die Anmeldung trotzdem; die Ergebnis-Seite
    bleibt, wie sie ist. Bei „Von Hand“ gibt es keine Team-Mail.
  - Fenster „Mails“, neuer Reiter **„Team-Mail“**: Schalter (Standard an), an wen sie geht, eigener Text mit „Antwort
    einfügen“, Häkchen „Diese Antworten kommen mit“ (alle an, Hinweis auf Gesundheitsangaben), Vorschau des Absatzes.
    Gespeichert in den Einstellungen der Veranstaltung (`teamMail`) – nur, wenn sie vom Standard abweicht.
  - Name und Mail-Adresse der Kontaktperson an EINER Stelle (`kontaktVon`): Anmeldung, Ergebnis-Seite und Team-Mail
    lasen sie vorher teils über den festen Schlüssel `mail`.

### Neu (Dienstplaner)

- **„Personen“ zeigt die Antworten aus „Wann kann ich?“.** In der Planer-Ansicht **Personen** ist jede Zelle nach der Antwort
  der Person gefärbt: **grün = Ja**, **gelblich = Vielleicht**, **rot schraffiert = Nein oder abwesend**, **weiß = keine
  Antwort**. Zugesagt-, angefragt- und Entwurf-Tags stehen unverändert davor, der rote Rahmen bei „abwesend, aber eingeteilt“
  bleibt. Die **Abwesenheit** aus ChurchTools schlägt eine Ja-/Vielleicht-Antwort am selben Termin.
- **Spaltenkopf mit Zahlen.** Unter Termin und Uhrzeit steht fett „5 ja · 1 vielleicht“ – gezählt werden **verschiedene
  Personen** im Raster (wer in zwei Diensten steht, zählt einmal; wer abwesend ist, nicht).
- **Legende** über dem Raster („Antwort der Person: Ja · Vielleicht · keine Antwort · Nein oder abwesend · Entwurf“); am Handy
  bricht sie um.
- **Notiz und „nur bestimmte Dienste“.** Die Notiz einer Antwort steht im Tooltip der Zelle („Ja – nur bis 12 Uhr“). Gilt eine
  Antwort nur für bestimmte Dienste, bleibt die Zelle in den anderen Diensten weiß, der Tooltip sagt es („Ja – nur für Gesang“);
  im Spaltenkopf zählt die Person trotzdem.
- **Wer sieht die Antworten?** Wer die Dienstgruppe planen darf und in ChurchTools das Recht „sehen“ auf den Speicher „Antworten …“
  hat. Sonst steht im Block „Antworten nicht sichtbar“ (keine Farbe). Scheitert das Laden nur vorübergehend, steht über dem Raster ein
  Hinweis mit „Erneut versuchen“ – die bisherigen Antworten bleiben stehen, nie wird daraus „keine Antwort“.

### Geändert (Dienstplaner)

- **„Abwesend“ ist in „Personen“ jetzt rot schraffiert** (vorher grau) – passend zu den neuen Farben für Ja und Vielleicht,
  hell wie dunkel.

## [2.40.1] – 2026-11-19

**Überblick.** Musik-App: nur Fehlerbehebungen aus dem gemeinsamen Teil – Fenster ruckeln und schrumpfen am iPhone nicht
mehr, wenn die Tastatur aufgeht, und die Seite springt nach dem Antippen eines Feldes sofort zurück (in ChurchTools kroch sie
vorher langsam nach); Filter- und Sortier-Menüs bleiben am Handy im Bild; Fenster schließen mit Esc; eine Abwesenheit für
einen Termin sperrt den direkt anschließenden nicht mehr mit. Aus dem anderen Teil des Repos (eigene Erweiterungen, mit
eigenen Releases): Protokolle v1.0.3–v1.0.9 (Punkte ordnen, Gruppenwahl über die Überschrift, To-Dos am Handy),
Organigramm v0.3.3 (Stufenwahl über die Überschrift), Gebetsabend v0.1.1, Dienstplaner „Wann kann ich?“ (im Bau, noch
nicht veröffentlicht), Anmeldungen F7 (Mails, noch nicht veröffentlicht).

### Doku (Organigramm + Gebetsabend)

- Anleitungen `docs/betrieb/ORGANIGRAMM.md` (Stand v0.3.3) und `docs/betrieb/GEBETSABEND.md` (Stand v0.1.1) auf den
  aktuellen Stand gebracht.

### Neu (Dienstplaner)

- **„Wann kann ich?“ – Notiz zu jeder Antwort.** Unter jedem Termin, bei dem du Ja, Vielleicht oder Nein gewählt hast, steht
  der Link **Notiz**. Er öffnet ein Fenster mit einem **Kommentar** (höchstens 140 Zeichen, z. B. „nur bis 12 Uhr“). Bei Ja und
  Vielleicht kann ihn deine Dienstgruppe sehen; bei Nein steht er als **Kommentar der Abwesenheit** in ChurchTools. Wie
  alles andere wird die Notiz erst mit „Speichern“ übernommen, „Verwerfen“ nimmt sie zurück.
- **Nur bestimmte Dienste.** Bei Ja und Vielleicht kannst du im Notiz-Fenster einzelne deiner Dienste ausschalten (z. B. nur
  Gesang, nicht Ton), wenn deine Antwort nicht für alle gilt. Mindestens ein Dienst bleibt an. Wechselst du zu Nein, wandert
  der Kommentar in die Abwesenheit und die Auswahl der Dienste fällt weg.

### Neu (Dienstplaner)

- **„Wann kann ich?“ – Ja, Vielleicht oder Nein zu jedem Termin.** Der Reiter „Abwesenheiten“ heißt jetzt „Wann kann
  ich?“ und hat statt des Hakens drei Knöpfe je Termin: **Ja**, **Vielleicht** und **Nein**. „Nein“ ist wie bisher
  eine Abwesenheit in ChurchTools (nur für die Zeit des Termins); Ja und Vielleicht merkt sich der Dienstplaner bei
  deiner Dienstgruppe (angezeigt wird es den Planern in einem nächsten Schritt). Wie bisher wird erst mit „Speichern“ übernommen, und „Verwerfen“
  nimmt alles zurück. Wer eine Abwesenheit in ChurchTools hat, steht immer auf „Nein“.
- Ist für deine Dienstgruppe noch kein Platz für die Antworten eingerichtet, sind Ja und Vielleicht gesperrt und oben
  steht, woran es liegt – „Nein“ geht trotzdem. Wer in ChurchTools Kategorien anlegen darf, kann den Platz mit
  „Einrichten“ gleich selbst anlegen. Klappt das Speichern nur zum Teil, steht da, was gespeichert ist und was noch
  einmal versucht werden muss.
- Die Adresse des Reiters bleibt gleich, gemerkte Links führen weiter dorthin. In der Musik-App ändert sich nichts.

### Intern

- Neue Seite `docs/betrieb/DATENSCHUTZ.md`: je App, welche Daten sie in ChurchTools liest und schreibt, was im
  Erweiterungs-Speicher und im Browser liegt, welche Fremddienste (GitHub, VDO.Ninja) und Server beteiligt sind, wie
  gelöscht wird – Vorlage für die Angaben im angekündigten Extension Store.

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf den Stand v1.0.9 gebracht: Nach dem Antippen eines Feldes springt die
  Seite am iPhone sofort zurück, statt langsam und ruckelnd nachzurutschen.

### Intern (Dienstplaner)

- „Wann kann ich?“, Baustein 1b: Speicher-Kern für Ja/Vielleicht-Antworten (`shared/dienstplan/verfuegbarkeit.ts`) – eine Kategorie je Dienstgruppe, ein Wert je Person, geschrieben und nachgelesen, Vergangenes fällt raus. Noch ohne Oberfläche.

### Behoben (alle Apps)

- **Nach dem Antippen eines Feldes kriecht die Seite nicht mehr langsam und ruckelnd zurück.** Am iPhone schiebt sich
  beim Tippen die ganze Seite samt ChurchTools-Leiste hoch. Das Zurückholen dauerte in ChurchTools rund vier Sekunden
  und ruckelte, und erst danach passte sich das Fenster (zum Beispiel „Punkt vorschlagen“) an die Tastatur an. Jetzt
  springt die Seite sofort zurück.

### Behoben (Musik-App + Dienstplaner)

- **Eine Abwesenheit für einen Termin sperrt den direkt anschließenden nicht mehr mit.** Wer bei den Abwesenheiten
  einen Termin abhakt (zum Beispiel 9:00–10:30 Uhr), bekam bisher genau diese Zeit in ChurchTools eingetragen.
  ChurchTools zählt aber schon das Berühren als Überschneidung: Ein Termin, der um 10:30 Uhr beginnt, galt dort beim
  Einteilen ebenfalls als „abwesend“. Jetzt endet der Eintrag eine Minute früher (10:29 Uhr) – der eigene Termin bleibt
  abgedeckt, der folgende frei.
- **Die Anzeige rechnet die Grenze jetzt wie ChurchTools.** Ein älterer Eintrag, der genau zum Beginn des nächsten
  Termins endet, gilt auch in der App für diesen Termin – vorher zeigte sie ihn als frei, während ChurchTools beim
  Einteilen sperrte.

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf den Stand v1.0.8 gebracht: Die Gruppe wird über die Überschrift gewählt
  („Bildtechnik ▾“) statt über eine Reiterleiste, und Fenster ruckeln bei offener iPhone-Tastatur nicht mehr.

### Intern

- **Anmeldungen: Zweite Mail** (Etappe F, Scheibe F7b; veröffentlicht wird erst nach Etappe F). Entwurf
  `f7-mails-v1`, Klick-Runde 11 und Entscheidungen vom 18.11.2026, Messung M3 (Warten mit Dauer).
  - Fenster „Mails“, neuer Reiter **„Zweite Mail“**: Schalter, Zeitpunkt (gleich nach der Bestätigung, X Tage nach der
    Anmeldung oder an einem Tag), Betreff und Text mit „Antwort einfügen“ (wie in der Bestätigung). Darunter der Gruß.
    Geht an jede Person mit Platz; wer nachrückt, bekommt sie dann. Schon Angemeldete bekommen sie nicht (Hinweis:
    dafür die Rundmail). Die Karte „Mails“ nennt sie („Zweite Mail: ✓ 3 Tage nach der Anmeldung“).
  - Gespeichert: Betreff und Text in der Beschreibung des Ablaufs „Warteliste“ (mit deren Text höchstens 1.000
    Zeichen, Zähler), das „Wann“ in der von „Platz“ – dort stehen ihre Schritte, beides im selben Aufruf geschrieben.
    Geschrieben wird erst „Warteliste“, dann „Platz“: Scheitert das Zweite, gibt es höchstens Text ohne Mail.
  - Schritte: „sofort“ und „X Tage“ (Warten mit `duration`) direkt nach der Bestätigung, ein Tag nach Datum zwischen
    den Erinnerungen. Ein Tag am Löschdatum oder danach wird abgelehnt. Nummern bleiben nur, wenn sie an derselben
    Stelle bleibt; sonst kommen die alten Schritte über „bis heute“ (Mail aus) weg – wer dort wartet, läuft ohne die
    zweite Mail weiter (gemessen M3). Das gilt jetzt allgemein für wegfallende Warte-Schritte
    (`wegfallendeWarten`/`durchlassSchritte`, vorher nur für Erinnerungen).
  - Nachstarten: „sofort“ ist dabei aus wie die Bestätigung; mit Warten bleibt sie an (neue Anmeldungen, die dort
    warten, sollen sie bekommen – Neugestartete, die dort hängen bleiben, dann auch; Alwin: so lassen). Wer an einer
    Erinnerung wartet, wird ihretwegen nicht neu gestartet.
  - Abgleich und Nachlesen vergleichen sie mit; eine Kopie übernimmt sie von der Vorlage – mit Datum nicht.
  - „Antwort einfügen“ ist jetzt ein eigener Baustein (`AntwortKnoepfe`) für Bestätigung und zweite Mail.
  - Die vier Reiter des Fensters brechen am Handy zwei mal zwei um (vorher wäre „Zweite Mail“ abgeschnitten).

### Behoben (alle Apps)

- **Fenster ruckeln und schrumpfen nicht mehr, wenn am iPhone die Tastatur aufgeht.** Tippte man in ein Feld
  (zum Beispiel „Thema“ bei „Punkt vorschlagen“), schrumpfte das Fenster über etwa zwei Sekunden in vielen kleinen
  Sprüngen und rutschte dabei hoch und runter – bis das Feld hinter den Knöpfen verschwand. Jetzt wartet das Fenster,
  bis sich die Tastatur gesetzt hat, und passt sich dann einmal an. Solange die Tastatur offen ist, bleibt der Kopf des
  Fensters oben stehen, und das angetippte Feld wird ins Bild geholt. Beim Schließen der Tastatur ist das Fenster
  sofort wieder groß.

### Geändert (Protokolle + Organigramm)

- **Die Gruppe wählt man jetzt über die Überschrift.** Im Reiter „Sitzungen“ der Protokolle (und bei Leitungen mehrerer Stufen
  im Organigramm unter „Kinder & Jugend“ → „Meine Gruppe“) steht der Gruppenname als Knopf, zum Beispiel „Bildtechnik ▾“. Ein
  Tipp klappt eine Liste mit allen Gruppen auf, die aktuelle hat ein Häkchen. Die breite Leiste mit einem Knopf je Gruppe ist
  weg: Sie lief am Handy über und schob die ganze Seite zur Seite. Wer nur eine Gruppe sieht, sieht wie bisher eine einfache
  Überschrift.

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf den Stand v1.0.7 gebracht: Die Kopfzeile der To-Dos ist am Handy
  aufgeräumt, Sortieren und Filter zeigen nur ihr Symbol und ihre Menüs bleiben im Bild.

### Behoben (Protokolle)

- **To-Dos am Handy: Kopfzeile aufgeräumt.** „Sortieren“ war abgeschnitten („Sortierer“) – der Knopf zeigt jetzt wie
  „Filter“ nur sein Symbol (blau getönt, wenn nicht nach Dringlichkeit sortiert wird). „Liste | Board“, Sortieren, Filter
  und „+“ stehen in einer Zeile, „Nach Status | Nach Person“ darunter; vorher stand „+“ allein in einer eigenen Zeile.

### Behoben (alle Apps)

- **Filter- und Sortier-Menü bleiben am Handy im Bild.** Stand der Knopf weit links, ragte sein Menü links über den
  Bildschirmrand hinaus; jetzt rückt es so weit nach rechts, dass es ganz zu sehen ist.

### Intern

- **Anmeldungen: Antworten in der Bestätigungsmail** (Etappe F, Scheibe F7a; veröffentlicht wird erst nach
  Etappe F). Entwurf `f7-mails-v1`, Klick-Runde 11 und Messung M2 vom 18.11.2026.
  - Fenster „Mails“, Reiter „Bestätigung“: Knöpfe **„Antwort einfügen“** setzen `[Frage]` (Kurzname) an die
    Schreibmarke im eigenen Absatz, dazu `[Vorname]` und `[Anmelde-Nr.]`. ChurchTools ersetzt sie je Person durch die
    Antwort – bei einer freien Antwort mit Text steht ihr Text da (bei Mehrfachauswahl in Klammern dahinter), die
    Adresse kommt aus der Person. Eckige Klammern ohne Frage bleiben Text; das Fenster nennt sie.
  - Schalter **„Alle Angaben mitschicken“**: eine Liste aller Antworten der Person unter dem eigenen Absatz, leere
    fallen weg. Gespeichert als `alle` in der Beschreibung der Routine (ältere ohne das Feld = aus). Die Karte „Mails“
    nennt es („✓ Bestätigung mit … allen Angaben und Link“).
  - Warteliste und Erinnerung bleiben, wie sie sind. Häkchen-Fragen fehlen (nicht gemessen). Fragen zur Anmeldung
    stehen nur in der Mail der ersten Person.
  - Der Platzhalter geht über den **Namen der Spalte** in ChurchTools (er kann vom Text der Frage abweichen, „(2)“).
    Speichern, Abgleich und Vorschau laden Platzhalter und Spalten an einer Stelle (`mailPlatzhalterLaden`); fehlt
    eine Spalte, wird nichts geschrieben und die Meldung nennt die Frage – dieselbe Meldung zeigt jetzt auch die
    Vorschau (`fehltInChurchTools`), statt die Antwort darin still wegzulassen.
  - Neuer Baustein `shared/anmeldung/mailAntworten.ts`; `mailText` ist jetzt dort die eine Stelle für Text in
    Routine-Mails, `PERSON_PLATZHALTER` (Vorname, Nachname) kommt aus `rundmail.ts`.

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf den Stand v1.0.6 gebracht: Im Protokoll-Text gibt es links weder „+“ noch
  Griff mehr, nur Tabellen behalten ihren Griff.

### Geändert (Protokolle)

- **Links im Protokoll-Text gibt es weder „+“ noch Griff mehr.** Tagesordnungspunkte und Unterpunkte stellt man nur noch über
  **„Punkte ordnen“** um; Stichpunkte, To-Dos und Beschlüsse lassen sich im Text nicht mehr ziehen. Eingefügt wird über
  **„Einfügen“** und „/“, gelöscht mit Entf oder Rücktaste. Nur **Tabellen** behalten ihren Griff – sein Menü schaltet
  Kopfzeile und Kopfspalte und löscht die Tabelle.

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v0.9.0 gebracht: „Alle verwerfen“ in der Leiste, Fenster
  schließen mit Escape.

### Behoben (Dienstplaner)

- **Der Zauberstab kennt gerade angelegte Entwürfe sofort.** Wer in dieser Sitzung schon als Entwurf eingetragen war,
  zählte für den Zauberstab erst nach dem Neuladen als eingeplant – er konnte dieselbe Person am selben Tag noch einmal
  vorschlagen.

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf den Stand v1.0.5 gebracht: Tagesordnungspunkte stellt man im Fenster
  „Punkte ordnen“ um, im Text haben Überschriften keinen Griff mehr.

### Neu (Protokolle)

- **Punkte ordnen.** Tagesordnungspunkte und Unterpunkte stellt man jetzt in einem eigenen Fenster um: der Knopf **„Punkte
  ordnen“** steht rechts in der Werkzeugleiste (am Handy als Erstes) und ist ausgegraut, solange es nichts zu ordnen gibt.
  Das Fenster zeigt alle Punkte mit Nummer, Titel und einer Zeile, was mitwandert („3 Stichpunkte · 1 To-Do · 1 Beschluss“).
  **Ein Punkt nimmt seine Unterpunkte und seinen ganzen Inhalt mit, die Ebene bleibt:** Unterpunkte nur innerhalb ihres Punkts,
  Tagesordnungspunkte nur zwischen Tagesordnungspunkten; feste Punkte wie die Anwesenheit wandern normal mit, Text vor dem
  ersten Punkt bleibt oben. Umstellen geht mit **Ziehen am Griff** (Maus sofort, Finger nach kurzem Halten, eine blaue Linie
  zeigt nur erlaubte Stellen), mit **↑ ↓** an jeder Zeile und mit den Pfeiltasten auf dem Griff; **„Rückgängig“** im Fenster
  nimmt den letzten Schritt zurück. Erst **„Übernehmen“** ändert das Protokoll, als ein Schritt (ein Strg+Z im Editor holt
  alles zurück; To-Dos bleiben mit ihren Punkten verbunden). Am Handy füllt das Fenster den Bildschirm.

### Geändert (Protokolle)

- **Im Text lassen sich Tagesordnungspunkte und Unterpunkte nicht mehr ziehen.** Überschriften haben keinen Griff mehr (das
  Ziehen des ganzen Abschnitts und „Nach oben/Nach unten“ im Griff-Menü entfallen – dafür gibt es „Punkte ordnen“). Listen,
  Zitate, eigene Blöcke und Tabellen zieht man weiter einzeln am Griff; wer dabei mehrere Zeilen mit einer Überschrift
  markiert hat, zieht nur die Zeile am Griff.

### Intern (Protokolle)

- Neue Regel `shared/protokolle/gliederung.ts` (Gliederung aus dem Dokument, Umstellen mit Ebenen-Prüfung am Ergebnis) auf
  `abschnittEnde`/`abschnittVerschoben`; `ablegeStelle` und `nachbarStelle` sind entfallen, ebenso `abschnittZiehen.ts`
  samt Linie über `dropCursor`. `Sheet` hat `handyVoll` (bildschirmfüllend am Handy).

### Neu (Dienstplaner)

- **Alle Entwürfe auf einmal verwerfen.** In der Leiste „N Entwürfe noch nicht gesendet“ steht neben „Ansehen und senden“
  jetzt **Alle verwerfen**. Nach einer Rückfrage sind alle diese Entwürfe weg – auch die anderer Planer, und in der
  Termin-Ansicht nur die dieses Termins. Gesendet wird dabei nichts, in ChurchTools ändert sich nichts. Bisher musste man
  jeden Entwurf einzeln entfernen.

### Behoben (alle Apps)

- **Fenster schließen mit der Escape-Taste.** Bisher reagierte nur das Rückfrage-Fenster auf Escape – alle anderen
  Fenster (etwa „Plätze“ und „Gast eintragen“ im Dienstplaner) blieben offen. Escape wirkt jetzt wie der Klick neben das
  Fenster: Ein Fenster mit ungespeicherten Änderungen bleibt offen, und solange etwas gespeichert oder gesendet wird,
  tut die Taste nichts. Liegen zwei Fenster übereinander (Rückfrage über einem Fenster, Menü in einem Fenster), schließt
  sie nur das oberste.

### Intern (alle Apps)

- **README-Kopf neu:** Statt des Rundgangs aller Apps als GIF stehen oben Download-Knöpfe für jede App (mit der
  Version des neuesten Releases) und direkt darunter die Übersicht „Die Apps“; jede App stellt sich weiter unten
  in ihrem eigenen Abschnitt mit Video vor. `apps-uebersicht.gif` samt Namensschildern und Kurzvideos ist aus
  `scripts/readme-bilder.mjs` entfernt.

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf den Stand v1.0.4 gebracht: Protokolle lassen sich löschen, To-Dos haben bei
  den Zuständigen „Alle“, und ein Termin aus einem geteilten Kalender gehört der Gruppe mit dem Gruppentreffen.

### Neu (Protokolle)

- **Protokoll löschen.** Die Leitung kann ein Protokoll – Entwurf oder freigegeben – mit „Löschen“ im Kopf der Sitzung
  (neben „Bearbeiten“ und „Teilen / PDF“, in der Ansicht und im Editor) endgültig löschen. Eine Rückfrage nennt Titel,
  Datum und Status und sagt, dass sich das nicht rückgängig machen lässt. Darin wählt man: die **To-Dos aus diesem
  Protokoll** mitlöschen (vorgewählt; sie werden als gelöscht vermerkt und stehen so im Verlauf) oder behalten, und
  **in ChurchTools außerdem** den **Termin** (die Rückfrage nennt, wie viele Eingeladene die Mail „Termin gelöscht“
  bekommen; bei einer Terminserie fällt nur diese Sitzung heraus, ohne Mail) und das **Gruppentreffen** (bei einem
  abgeschlossenen geht die Anwesenheit verloren) – beide Häkchen sind anfangs aus. Danach steht die Liste der Sitzungen
  mit dem Hinweis „Protokoll gelöscht“ da; bleiben Termin und Treffen bestehen, erscheint die Sitzung wieder „ohne
  Protokoll“. Schreibt gerade jemand anderes am Protokoll, wird nichts gelöscht. Scheitert unterwegs ein Schritt,
  bleibt das Fenster offen und sagt, was schon erledigt ist; ein zweiter Versuch macht nichts doppelt. Ein späteres
  Protokoll, das das gelöschte als „Protokoll der letzten Sitzung“ festgehalten hat, zeigt dort „Das damalige Protokoll
  gibt es nicht mehr“.

### Intern (Protokolle)

- „Sitzung absagen“ und „Protokoll löschen“ benutzen jetzt dieselben Bausteine für „Termin absagen“ (`terminAbsagen`,
  auch Serie „nur diese“) und „Gruppentreffen löschen“ (`treffenLoeschen`) – das Verhalten von „Sitzung absagen“ ist
  unverändert. Der Editor kann sein automatisches Speichern anhalten und fortsetzen (`anhalten`/`fortsetzen` an der
  Schreibsteuerung), solange gelöscht wird. `KopfKnopf` hat einen roten Gefahr-Stil.

### Neu (Protokolle)

- **To-Dos: Schalter „Alle“ bei den Zuständigen.** Im Fenster „To-Do“ und im Editor (Schildchen „Wer?“) steht oben in der
  Liste „Alle (N)“. Der Schalter wirkt genau so, als hätte man alle Mitglieder der Liste von Hand angehakt: an wählt alle,
  aus wählt alle ab; nimmt man danach einen Haken weg, ist er wieder aus. Ein externer Name und Zuständige, die man nicht
  kennt, bleiben unberührt; gespeichert wird weiter die Liste der Personen. Bei Einladungen gibt es den Schalter nicht.
- **To-Dos mit vielen Zuständigen bleiben lesbar.** Karten, feste Punkte und das Schildchen „Wer?“ zeigen höchstens drei
  Namen (die Karte auch höchstens drei Bilder), danach „+14“; die volle Liste steht im Tooltip. In Protokoll-Ansicht
  (Lesen) und PDF bleibt die Liste vollständig.

### Geändert (Protokolle)

- **Mehrere Gruppen, ein Kalender: der Termin steht nur dort, wo das Gruppentreffen ist.** Nutzen mehrere Gruppen denselben
  Kalender (live: Technik, Bildtechnik, Kamera, Stream, Tontechnik), stand jeder Termin mit Besprechungsanfrage in allen
  diesen Gruppen unter „Kommend“, „Noch ohne Protokoll“ und „Protokoll nachtragen“ – und es entstand versehentlich ein
  zweites Protokoll in der falschen Gruppe. Jetzt gilt „das Gruppentreffen entscheidet“: Ein Termin, zu dem eine Gruppe
  weder ein eigenes Gruppentreffen noch ein eigenes Protokoll hat, wird dort ausgeblendet, wenn eine **andere Gruppe
  desselben Kalenders** ein Gruppentreffen zur selben Startzeit oder ein Protokoll zu diesem Termin hat. Wer selbst eins
  hat, sieht den Termin weiter (auch wenn die andere Gruppe ebenfalls eins hat); Gruppentreffen und Protokolle ohne Termin
  sind nie betroffen. Trifft sich nur ein Teilteam, legt es in seiner Gruppe ein Gruppentreffen zur Startzeit an. Hat keine
  Gruppe eins, bleibt der Termin überall sichtbar.
- **Nicht lesbare Gruppen zählen nicht.** Darf die Person die andere Gruppe oder ihre Gruppentreffen nicht lesen, oder
  antwortet ChurchTools gerade nicht, bleibt der Termin sichtbar und die Liste lädt trotzdem; im Browser-Log steht eine
  Warnung mit dem Grund (ohne Namen). Die anderen Gruppen werden nur gefragt, wenn es überhaupt Termine ohne eigenes
  Treffen oder Protokoll gibt.

### Intern

- `shared/protokolle/sitzungen.ts`: `fremdeTermineAus` (die eine Regel), `nurTermin`, `GruppeImSelbenKalender`. Angewandt an
  der einen Stelle `ohneFremdeTermine` in `protokolle/src/lesen.ts` – für `ladeSitzungen` (damit auch die Startseite,
  „Nächste Sitzungen“, die Suche und „Protokoll beginnen“) und `sitzungenOhneProtokoll`. `sitzungenOhneProtokoll` und
  `sitzungenNochOhneProtokoll` brauchen dafür `modul`. Demo (`?demo`): Technik-Team teilt den Kalender mit dem Leitungsteam.

### Behoben (Organigramm)

- **Kindergruppen-Leitungen sehen ihre Wechsel-Gruppe.** „Einrichten“ legte die Wechsel-Gruppen „versteckt“ an. Eine
  versteckte Gruppe sieht ein Mitglied nur mit dem Recht „versteckte Gruppe sehen“, das die App nicht setzt – eine Leitung
  bekam deshalb „Forbidden to see group“, und der Reiter meldete „Ob jemand als Ausnahme noch bleibt, ist gerade nicht
  lesbar“. Die Wechsel-Gruppen entstehen jetzt „eingeschränkt“; eine schon angelegte, noch versteckte Gruppe stellt der Lauf
  beim Übernehmen um. **Ältere Installationen:** Die Seite „Einrichtung“ zeigt eine versteckte Wechsel-Gruppe als ⚠, und
  „Stufen ändern → Änderungen schreiben“ stellt sie auf „eingeschränkt“ (mit Nachlesen). Lässt sich die Sichtbarkeit nicht
  lesen, steht dort „nicht prüfbar“ – nie ein ⚠.
- **„Es steht unter „Daten pflegen““:** In der Vorschau von „Einrichten“ hieß es bei einem einzigen Kind ohne Geburtstag
  „Sie stehen …“; jetzt „Es steht …“ (bei mehreren weiter „Sie stehen …“).

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf den Stand v1.0.3 gebracht: Neue Punkte aus „Mit KI füllen“ tragen auch
  Beschlüsse, To-Dos und Termine; ein leeres Protokoll lässt sich so in einem Schritt füllen.

## [2.40.0] – 2026-11-17

**Überblick.** Musik-App: **Ablaufvorlagen** – unter **Mehr → Abläufe** die Vorlagen nach Kalender ansehen und, mit dem
ChurchTools-Recht „Ablaufvorlagen bearbeiten“, anlegen, bearbeiten, umbenennen und löschen; im Bearbeiten-Modus eines Ablaufs
speichert **„Als Vorlage …“** den Ablauf als neue Vorlage oder ersetzt eine vorhandene (beides in der ChurchTools-Erweiterung
und in der Server-Variante). Bestätigungsfenster schließen jetzt auch mit Esc. Aus dem anderen Teil des Repos (eigene
Erweiterungen, mit eigenen Releases): Dienstplaner v0.3.2–v0.8.0 (Personen-Ansicht, Hilfe „?“, Ablaufvorlagen), Protokolle
v1.0.0–v1.0.2 (Teilen/PDF, „Mit KI füllen“, frühere Treffen), Organigramm (Kinder & Jugend, Gruppenwechsel einrichten),
Anmeldungen F1d–F5 (Formular-Ausbau, noch nicht veröffentlicht); alle Erweiterungen nutzen die volle Fensterbreite.

### Neu (Musik-App + Dienstplaner)

- **„Als Vorlage …“ im Ablauf eines Termins** (E10): Im Bearbeiten-Modus steht rechts in der Hinweiszeile – links neben „Neu aufsetzen …“ –
  der Link **„Als Vorlage …“** (nur, wer im Kalender des Termins Ablaufvorlagen bearbeiten darf). Ein Fenster, zwei Wege: den Ablauf als
  **neue Vorlage** speichern (Name vom Termin vorbelegt, Kalender wählbar) oder eine **vorhandene Vorlage ersetzen** (bewusst wählen – nichts ist vorausgewählt; roter Hinweis mit den
  Zahlen, roter Knopf). Übernommen werden alle Einträge mit Dauer, Notiz, Infos je Dienstgruppe, Liedern und Platzhaltern wie „[Moderation]“ –
  keine Namen von Personen. Hat inzwischen jemand die Vorlage geändert, wird nichts überschrieben. In der Musik-App sieht „Ablauf anlegen“
  die neue Vorlage sofort; die Einführung zum Bearbeiten nennt den Link (`setlist-edit-v7`).

### Intern (Musik-App)

- **Server:** neue Routen `POST /api/services/:eventId/agenda/als-vorlage` und `PUT /api/ablauf-vorlagen/:vorlageId/aus-termin/:eventId`
  (Kern: `ablaufAlsVorlage`, `vorlageErsetzen`); Erweiterung und Server nehmen denselben Weg über die Weiche. Baustein `AlsVorlageFenster` /
  `useAlsVorlage` in `ui/ablauf/`, `VorlagenEintrag.modifiedDate` trägt den Stempel für den Vergleich.

### Neu (Musik-App)

- **Ablaufvorlagen ansehen und bearbeiten** (E10): Unter **Mehr** gibt es den Abschnitt **Abläufe** mit der Zeile
  **„Ablaufvorlagen“** – für alle, die Abläufe sehen dürfen. Sie öffnet dieselbe Seite wie im Dienstplaner: Vorlagen nach Kalender,
  „nur ansehen“ ohne das ChurchTools-Recht „Ablaufvorlagen bearbeiten“, mit dem Recht **anlegen**, füllen, **umbenennen** und – nach
  Nachfrage – **löschen**. **‹ Mehr** führt zurück, der Reiter „Mehr“ bleibt markiert. Es geht in der ChurchTools-Erweiterung
  **und** in der Server-Variante. Eine kurze Einführung erklärt die Seite beim ersten Öffnen (`vorlagen-v1`, `vorlage-v1`). Wer im
  Fenster „Ablauf anlegen“ eine Vorlage wählt, sieht gleich den neuen Stand (die Liste wird nach dem Schreiben neu geholt).

### Intern (Musik-App)

- **Server:** neue Routen `/api/ablauf-vorlagen/stand`, `/:vorlageId` (lesen, `PUT` umbenennen, `DELETE`), `POST /api/ablauf-vorlagen`
  und die Punkt-Routen unter `/api/ablauf-vorlagen/:vorlageId/agenda/…`. Die sechs Punkt-Handler und `ctWrite`-Funktionen
  nehmen ein `AblaufZiel` (Termin **oder** Vorlage) – **ein** Handler für beide Pfade statt einer Kopie (`zielAus`). Rechte
  entscheidet ChurchTools (403/412/423 gehen durch).
- **Browser-Zugriff geteilt:** `punktAktionen` und der Vorlagen-Zugriff des Dienstplaners liegen jetzt in
  `ui/ablauf/browserAblaufZugriff.ts`; die Musik-App-Erweiterung nutzt sie über die Weiche (`churchtoolsApi.ts`). Die Prüfung
  „ChurchTools hat Listen geliefert“ (`vorlagenStandAusRohdaten`) teilen sich Browser und Server.

### Behoben (alle Apps)

- **Bestätigungsfenster schließen mit der Esc-Taste.** Die kleinen Fenster mit „Abbrechen“ (z. B. „Bitte prüfen“ im
  Dienstplaner, Löschen-Rückfragen in Musik-App, Gebetsabend und Protokollen) ließen sich bisher nur per Klick
  schließen. Esc wirkt jetzt wie „Abbrechen“ – nicht, solange gerade gespeichert wird, und nicht bei reinen Meldungen
  ohne Abbrechen.

### Intern (alle Apps)

- Ein gemeinsamer Baustein `ui/bedienung/useEscape.ts` statt vier Kopien (`OptionWaehlen`, `useAufklapp`,
  `AkkordLeiste`, Protokoll-Editor). Akkordleiste und Protokoll-Editor haben dafür erstmals einen Test.

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v0.8.0 gebracht: in „Personen“ Plätze einstellen, „Platz
  dazunehmen“ und Gäste von Hand eintragen.

### Neu (Protokolle)

- **Mit KI füllen: neue Punkte mit Beschlüssen, To-Dos und Terminen.** Ein leeres Protokoll (oder eines ohne passende
  Punkte) ließ sich nicht füllen: Beschlüsse, To-Dos und Termine brauchten die Nummer eines vorhandenen Punkts („Punkt 1
  gibt es nicht“). Jetzt kann ein neuer Punkt der KI-Antwort (`neue_punkte`) neben Stichpunkten auch Beschlüsse, To-Dos
  (mit Zuständigen und Datum) und Termine tragen. Die Vorschau zeigt sie unter dem Punkt, **ein** Häkchen gilt für den
  ganzen Punkt; beim Übernehmen entstehen Tagesordnungspunkt, Stichpunkte, Beschlüsse, To-Dos und Termine wie bei einem
  vorhandenen Punkt. Steht im Protokoll keine Tagesordnung, bittet der Auftrag die KI, den Inhalt selbst in Punkte zu
  gliedern. Antworten im alten Aufbau gehen weiter.

### Intern

- `shared/protokolle/ki.ts`: Lesen (`beschlussTeil`/`todoTeil`/`terminTeil`) und Block-Erzeugung (`beschlussBlock`/
  `todoBlock`/`terminBlock`) für einzelne Einträge und für die Inhalte eines neuen Punkts sind jeweils EINE Stelle;
  `Eintrag.neuerPunkt` trägt `beschluesse`, `todos`, `termine`.

### Neu (Dienstplaner)

- **Personen: Gäste von Hand eintragen.** In jedem Dienst-Block, den man planen darf, steht die Zeile „Gäste“ auch ohne Gast. Ein Klick
  in eine leere Zelle öffnet „Gast eintragen“ (Name, mindestens 2 Zeichen, Enter sendet): Der Gast steht als Entwurf auf dem ersten
  freien Platz, bekommt keine Anfrage und zählt bei „Plätze“ und „Noch offen“ mit. Hat die Zelle schon Gäste, steht dort ein kleines
  „+“ für einen weiteren. Ist der Dienst voll, bietet dasselbe Fenster „Platz dazunehmen“ (bei einem Entwurf an Dienst und Termin
  wie bei den Personen: „Erst senden oder Entwürfe entfernen“). Name und Hinweistext sind dieselben wie bei „Jemand ohne
  ChurchTools-Konto“ in „Wer kann?“.

### Intern

- **Anmeldungen: Die Regel „welcher Baustein Adresse gilt“ steht an einer Stelle** (`adresseFeld` in
  `shared/anmeldung/adresse.ts`). Sie stand doppelt – beim Lesen der Antworten (`adresseAntwort`) und beim Vorbelegen
  „Von Hand“ (`handStart`); gefunden beim Festhalten von F4. Kein sichtbarer Unterschied.

### Neu (Dienstplaner)

- **Personen: Plätze einstellen.** Am Ende jedes Dienst-Blocks steht die Zeile „Plätze“ („2 von 3“, gezählt wie „Noch offen“ –
  Entwürfe zählen mit; freie Plätze rot, ohne Plätze „aus“). Ein Klick darauf oder auf einen roten Tag in „Noch offen“ öffnet ein
  Fenster mit − und + für diesen Dienst an diesem Termin – sofort gespeichert, nicht unter die Belegten, ohne Obergrenze, bei einem
  Entwurf an Dienst und Termin gesperrt (wie der Regler in der Matrix).
- **Personen: „Platz dazunehmen“.** Ist ein Dienst voll, bietet das Fenster „Platz dazunehmen (3)“: Der Platz wird sofort in
  ChurchTools gespeichert, danach steht die Person als Entwurf auf dem neuen Platz. Liegt an Dienst und Termin schon ein Entwurf,
  kommt stattdessen der Hinweis „Erst senden oder Entwürfe entfernen“ mit „Ansehen und senden“.

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf den Stand v1.0.2 gebracht: Personen lassen sich aus der Anwesenheit eines
  Protokolls nehmen, „Mit KI füllen“ nimmt eine fertige Antwort auch ohne Transkript an.

### Neu (Protokolle)

- **Anwesenheit: eine Person aus diesem Protokoll nehmen.** Ein Gemeinschaftskonto oder jemand, der nie dabei ist, steht
  als Gruppenmitglied in jedem Gruppentreffen – und damit in jeder Anwesenheit. Jetzt hat jede Zeile einen kleinen Knopf
  **„… aus dem Protokoll nehmen“** (Auge-durchgestrichen). Gespeichert wird das **nur im Protokoll** (`props.ohne` am festen
  Punkt); im ChurchTools-Gruppentreffen bleibt die Person unverändert stehen. Unter der Liste steht dann
  **„n ausgeblendet · Zeigen“**, dort holt **„Zurückholen“** sie wieder herein. Ausgeblendete erscheinen weder in den
  Zahlen und der Kurzform noch beim Lesen und im PDF; sie zählen im Fenster „Protokoll freigeben?“ nicht als „noch
  offen“, und die automatische Vorbelegung schreibt ihnen nichts ins Gruppentreffen. Auch bei abgeschlossenem
  Gruppentreffen möglich, weil es nur das Protokoll betrifft.
- **Mit KI füllen: direkt zur Antwort.** Wer die Antwort der KI schon hat, kommt in Schritt 1 über **„Antwort schon da?
  Direkt einfügen“** ohne Transkript zu Schritt 2 (dort ohne „Auftrag anzeigen“; „Zurück“ geht weiter).
- **Mit KI füllen: Platzhalter zuordnen.** Kommen in der eingefügten Antwort Platzhalter wie `[Person 1]` vor, die das
  Fenster nicht kennt (Antwort aus einem früheren Lauf), erscheint in Schritt 2 die Liste **„Platzhalter zuordnen“**: je
  Platzhalter ein Feld für einen Namen, mit den Gruppenmitgliedern als Vorschlag. Leer lassen = der Platzhalter bleibt
  stehen. Ein gewähltes Mitglied wird bei To-Dos zur zuständigen Person. In der Vorschau sagt ein Hinweis oben, welche
  Platzhalter noch keinem Namen zugeordnet sind („nach dem Übernehmen selbst ersetzen“).

### Geändert (Protokolle)

- **Mit KI füllen: ein unzugeordneter Platzhalter ist kein Zuständiger mehr.** Stand in der Antwort bei einem To-Do
  `[Person 3]` als Zuständiger und kannte das Fenster ihn nicht, wurde er als **externer Name „[Person 3]“** übernommen.
  Jetzt bekommt das To-Do niemanden („niemand zuständig“), und der Hinweis in der Vorschau nennt den Platzhalter.

### Intern

- `shared/protokolle/anwesenheit.ts`: `ohneAus` / `ohneWert` (Lesen und Schreiben von `props.ohne`) und
  `ohneAusgeblendete` – die EINE Stelle, die Ausgeblendete aus dem `TreffenStand` nimmt (Anwesenheit, `protokollBlatt`,
  `freigabeHinweise`, `vorbelegung`/`vorbelegen`). `vorbelegung` und `vorbelegen` bekommen `ohne` als Pflichtparameter,
  damit keine Stelle es vergisst.
- `shared/protokolle/platzhalter.ts`: `PLATZHALTER_MUSTER`, `platzhalterIn`, `unzugeordnet`, `zuordnungErgaenzen`;
  `shared/protokolle/ki.ts`: `offenePlatzhalter`, `Eintrag.offen` am To-Do.

### Behoben (Organigramm)

- **Organigramm: Der Gruppenwechsel trägt nur noch Kinder aus, keine Leitungen** (Bauplan O9-6-1). Die Austrag-Regel der
  alten Gruppe fragte nur, wer in der neuen Gruppe aktiver Teilnehmer ist – eine **Leitung der alten Gruppe**, die in der
  neuen Gruppe Teilnehmer, Coach o. Ä. ist (z. B. Teeny-Leitung bei „Jugend ab 16“), wäre beim nächsten Tageslauf still
  ausgetragen worden. Jetzt muss die Person in der alten Gruppe **Teilnehmer** sein. Live war noch nichts eingerichtet,
  und an keinem Übergang gab es so eine Überschneidung.
  - Technisch: ChurchQuery-Operator `person--group` (nicht dokumentiert, in der Test-Instanz gemessen): Er prüft eine
    andere Mitgliedschaft derselben Person mit eigener Rolle und eigenem Status.
  - Die Seite „Einrichtung“ meldet eine ältere Austrag-Regel als ⚠ „veraltet“; „Stufen ändern → Änderungen schreiben“
    erneuert sie.

### Intern

- **Anmeldungen: Links in Hinweistexten** (Etappe F, Scheibe F5b; veröffentlicht wird erst nach Etappe F). Nach
  Klick-Runde 6 und dem Entwurf `f5b-links-v1`, Variante A (Alwin, 17.11.2026):
  - Im Baukasten hat der Baustein „Hinweistext“ ein mehrzeiliges Feld mit dem Knopf **„Link“**: Wort markieren,
    „Link“, Adresse eintragen. Im Feld steht der Link als `[Text](https://…)`, darunter die Liste der Links mit
    „ändern“ und „entfernen“.
  - Nur `https` mit Rechnernamen wird ein Link; alles andere bleibt Text (`javascript:`, `http:`). Im Formular öffnet
    der Link in einem neuen Tab. Das Format kennt nur `shared/anmeldung/hinweisLinks.ts`.
  - Hilfetexte unter Fragen bleiben ohne Links.

### Intern

- **Anmeldungen: Die Adresse bei der Anmeldung „Von Hand“** (Etappe F, Scheibe F4c; veröffentlicht wird erst nach
  Etappe F). Entwurf `f4c-von-hand-v1`, entschieden 17.11.2026: „fragen, wenn anders“.
  - Bei einer bekannten Person ist das Feld mit der Adresse aus ihrem Profil **vorbelegt**. Hat sie keine, kommt das
    Eingetragene ins Profil; steht dort dieselbe, passiert nichts; steht eine **andere** da, zeigt das Fenster sie, und
    nur mit dem Schalter „Adresse in ChurchTools ersetzen“ wird sie ersetzt.
  - Eine neue Person bekommt die Adresse beim Anmelden. „Person dazu“ bei einer Adresse „einmal je Anmeldung“:
    vorbelegt mit der Adresse der ersten Person, ergänzt nur ein leeres Profil (ersetzt wird dort nie – die Adresse
    steht dann nicht im Fenster).
  - Geschrieben wird **nach** dem Eintragen (`PATCH /persons/{id}`, nachgelesen). Fehlt das Recht an der Person oder
    kommt sie nicht an, steht die Anmeldung trotzdem, und der Hinweis sagt, dass die Adresse von Hand nachzutragen
    ist. „Rückgängig“ stellt die alte Adresse wieder her.
  - Fehler behoben, der mit F4a kam: „Von Hand“ brach bei jeder eingetragenen Adresse ab („passt nicht zum
    Formular“), weil das nachgebaute ChurchTools-Formular Straße, PLZ und Ort nicht kannte (`formularAus`).
  - Die Suche (`ui/ct/personen`) liefert die Adresse mit – `adresseVonPerson` bleibt die eine Stelle dafür.

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v0.7.0 gebracht: bestehende Einteilungen in „Personen“ per Klick
  bearbeiten, Hilfe „?“ statt langer Texte, Ablaufvorlagen ansehen und bearbeiten.

### Neu (Dienstplaner)

- **Personen: bestehende Einteilungen per Klick bearbeiten.** Ein Klick auf eine zugesagte oder angefragte Einteilung – auch
  auf einen Gast in der Zeile „Gäste“ – öffnet dasselbe Fenster wie das Antippen eines belegten Platzes in der Matrix
  („Zurückziehen“, „Andere Person wählen“). Eine Einteilung, die ein Entwurf wegnimmt (zurückziehen oder ersetzen), steht
  wie in der Matrix rot gestrichelt und durchgestrichen da; ein Klick darauf öffnet den Entwurf, „Entfernen“ nimmt ihn zurück.
  „Andere Person wählen“ zeigt die neue Person als Entwurf in ihrer Zeile. Rechte wie in der Matrix; der Klick auf den Namen
  setzt weiter den Fokus.

### Intern (Dienstplaner)

- **Eine Regel „Platz wird weggenommen“ für das Aussehen** (`dienstplaner/src/_zurueck.scss`: Rahmen, Fläche, Symbol,
  Durchstreichen) – Matrix und „Personen“ nutzen sie gemeinsam. Neue Aktionen `belegt`/`entwurfFach` in `zellenAktion` und
  `gastAktion` (`personenEintragen.ts`); die Rechte der Klicks stehen an einer Stelle (`personenErlaubt` in `useEinteilen`).

### Neu (Dienstplaner)

- **Ablaufvorlagen ansehen und bearbeiten** (E10): In „Planen“ steht neben „Ablauf bearbeiten“ der Knopf **„Vorlagen“**. Die Seite
  zeigt die Vorlagen von ChurchTools nach Kalender (mit Punkten, Vorlauf und letzter Änderung); wo das Recht „Ablaufvorlagen
  bearbeiten“ fehlt, steht „nur ansehen“. Mit dem Recht lassen sich Vorlagen **anlegen** (Name und Kalender), im Bearbeiten-Modus
  füllen, **umbenennen** und – nach Nachfrage – **löschen**. Eine Vorlage hat keine Uhrzeiten, Personen und kein „An diesem Termin
  weglassen“, Infos je Dienstgruppe gibt es wie am Termin (nicht an Überschriften); Dienste stehen als „[Moderation]“ da. Eigene Adressen (`#/vorlagen`, `#/vorlage/<ID>`), Zurück im Browser geht.

### Intern (Dienstplaner)

- **Vorlagen-Modus im Ablauf-Baustein** (`ui/ablauf`): `useAblaufBearbeiten`, `PunktFenster`, `AblaufListe` bekommen `vorlage` – kein
  Auge, Platzhalter neutral (Infos je Dienstgruppe wie am Termin); die Aktionen der Vorlage haben kein
  `setWeggelassen` (eigener Typ `VorlagenAktionen`). Neu: gemeinsame Bausteine `VorlagenBereich`, `VorlagenListe`, `VorlageAnsicht`,
  `VorlagenFenster` über einen `VorlagenZugriff` (für die Musik-App in V3b ohne Änderung nutzbar), `HinweisLink` für weitere Links
  in der Hinweiszeile. Die Liste rechnet `shared/ct/ablaufVorlagenListe.ts` auf `vorlagenAus`/`kalenderAus` auf; die Zählung der
  Vorlauf-Punkte (`vorlaufAnzahl`) teilen sich Liste und „als Vorlage speichern“.

### Intern

- **Anmeldungen: Die Adresse in Tabelle, Druckliste und „Anmeldung ansehen“** (Etappe F, Scheibe F4b; veröffentlicht
  wird erst nach Etappe F):
  - Gelesen wird **aus dem Profil der Person** (`GET /persons`: Straße, PLZ, Ort) – also der aktuelle Stand, nicht der
    vom Tag der Anmeldung. Darf man die Adresse nicht sehen, bleibt die Zelle leer.
  - Die Adresse ist eine Frage im gemeinsamen Spaltenkatalog (`fragen`/`frageAntwort` in `druckliste.ts`) – dieselbe
    Regel für Tabelle (je Anmeldung und je Person), Summenzeile („n ausgefüllt“) und Druckliste. Einmal je Anmeldung
    gefragt: in der Zeile der Anmeldung die Adresse der ersten Person, je Person die eigene.
  - Im Fenster einer Anmeldung steht sie je Person – nur, wenn das Formular nach der Adresse fragt.
  - **Nicht** im Rückweg der Antworten (`antwortenAus`): Eine Adresse im Profil gibt es auch ohne diese Anmeldung – die
    Nachprüfung meldete sonst „beantwortet, obwohl ausgeblendet“.
  - Demo: Maria, Jonas und Tom haben eine Adresse.

### Neu (Protokolle)

- **Frühere Treffen: ein Protokoll zu einem Treffen nachtragen, das schon vorbei ist.** Bisher zeigte „Kommend“ Termine
  und Gruppentreffen ohne Protokoll nur ab heute – zu einem vergangenen Treffen (z. B. dem Techniker Treffen vom
  15.11.) ließ sich kein Protokoll beginnen. Jetzt, nur für die Leitung der Gruppe:
  - **„Noch ohne Protokoll“** steht im Reiter „Sitzungen“ über „Kommend“: zurückliegende Sitzungen ohne Protokoll seit dem
    letzten freigegebenen Protokoll der Gruppe (gibt es keins: die letzten 28 Tage), bis gestern – heute steht schon in
    „Kommend“. Je Zeile **„Protokoll beginnen“**. Ist nichts offen, fehlt der Block; scheitert das Laden, steht im Block
    ein Hinweis mit „Erneut versuchen“ und der Rest der Seite bleibt.
  - **„Protokoll nachtragen“** (neben „Neues Protokoll“ und „Neue Sitzung“): Fenster, das **Monat für Monat** (‹ ›) alle
    Treffen und Termine ohne Protokoll zeigt, beliebig weit zurück, vorwärts nicht über den laufenden Monat hinaus. Gelesen
    wird nur der gezeigte Monat. Eine Zeile antippen führt im selben Fenster zu „Protokoll beginnen“ (Vorlage /
    „Wie letztes Mal“ / leer; „‹“ zurück zur Auswahl). Das Protokoll ist danach mit genau diesem Termin und Gruppentreffen
    verknüpft, die Anwesenheit wird aus den Zusagen und Absagen vorbelegt. Ist das Gruppentreffen schon abgeschlossen, sagt
    die Zeile, dass die Anwesenheit in ChurchTools feststeht.
  - Mitglieder sehen weder den Block noch den Knopf.

### Behoben (Protokolle)

- **Anwesenheit bei einem Protokoll zu einem vergangenen Termin.** Die Antworten auf die Einladung wurden nur für Termine ab
  heute gelesen (und für solche hinter den 180 Tagen). Ein begonnenes Protokoll zu einem Termin davor kam deshalb ohne
  Zusagen und Absagen an – die Anwesenheit hätte sich nicht aus den Antworten vorbelegt. Jetzt werden Termine mit
  Protokoll-Entwurf auch vor dem Lesefenster gezielt nachgelesen.

### Intern

- `shared/protokolle/fruehere.ts`: die Regeln von „Frühere Treffen“ an einer Stelle (Zeitraum des Blocks, Zeitraum eines
  Monats, „ohne Protokoll“). Die Zusammenführung von Terminen, Treffen und Köpfen ist als `sitzungenZusammenfuehren`
  herausgelöst (`sitzungenOrdnen` nutzt sie, nichts nachgebaut); `treffenLesen` nimmt `isCompleted` mit
  (`abgeschlossen`). Lesen: `sitzungenOhneProtokoll` in `protokolle/src/lesen.ts`.

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf den Stand v1.0.1 gebracht: Protokolle lassen sich jetzt auch zu vergangenen
  Treffen beginnen („Noch ohne Protokoll“, „Protokoll nachtragen“).

### Geändert (Dienstplaner)

- **Hilfe-Knopf „?“ statt langer Erklär-Absätze.** Der lange Text unter „Planen“, die Fußnote unter „Dienste“ und der Hinweis
  unter den Diensten in der Termin-Ansicht (nur für Planer) sind weg. Stattdessen steht oben rechts ein Knopf **„?“** – er
  öffnet ein Fenster „Hilfe · Planen“ (bzw. „Dienste“, „Termin“) mit kurzen Abschnitten, je zwei, drei Stichpunkte statt
  Fließtext. Das Fenster schließt mit X, Esc oder einem Tipp daneben. Inhaltlich geht nichts verloren. Kurze Hinweise in
  Fenstern und an Bedienelementen, Lade-, Fehler- und Leer-Texte und Warnungen bleiben, wo sie sind.

### Intern

- **Anmeldungen: Baustein „Adresse“ – Straße, PLZ und Ort in den Personenfeldern** (Etappe F, Scheibe F4a;
  veröffentlicht wird erst nach Etappe F). Entwurf `f4-adresse-v1`, gemessen auf der Test-Instanz am 17.11.2026
  (`messung-m1-2026-11-17.md`):
  - Neu unter „Empfohlen“: **Adresse** mit drei Feldern (Straße und Hausnummer, PLZ, Ort – kein Land) und dem festen
    Hinweis „Wird im Profil in ChurchTools gespeichert.“ Sie ersetzt dort die frühere „Anschrift“ (ein Textfeld);
    Formulare, die sie schon haben, behalten sie.
  - An der Feldkarte wählt die Leitung **„einmal je Anmeldung“** (gilt für alle angemeldeten Personen) oder
    **„je Person“**. Pflicht heißt: alle drei Teile.
  - Gespeichert wird **an der Person** (`street`, `zip`, `city`), nicht als Spalte. Das Tool nimmt die drei
    Personenfelder ins Anmeldeformular von ChurchTools (nie als Pflicht dort) und liest nach; beim Freigeben zieht es
    sie nach, falls sie fehlen (z. B. bei einer Kopie).
  - Bei einer **bekannten Person** überschreibt ChurchTools die Adresse mit dem Klick in der Bestätigungsmail
    (gemessen M1, so gewollt). Leere Teile werden deshalb nie geschickt – sie würden eine vorhandene Adresse löschen.
  - Noch nicht: Tabelle, Druckliste, „Anmeldung ansehen“ und Nachprüfung (F4b), „Von Hand“ (F4c).
  - ⚠️ Neuer Feldtyp: Formular-Paket und Erweiterung zusammen hochladen (wie bei jedem neuen Baustein).

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v0.6.1 gebracht: Anfrage und direkt sind am Rahmen des Entwurfs
  erkennbar (gestrichelt bzw. durchgezogen), abgesagte Spaltenköpfe bleiben deckend.

### Behoben (Dienstplaner)

- **Anfrage oder direkt ist am Entwurf deutlich zu sehen.** In „Personen“ stand das „?“ einer Anfrage in einem winzigen,
  gestrichelten blauen Kreis auf blauer Fläche – im Dunkelmodus kaum zu erkennen. Jetzt sagt der **Rahmen** die Art:
  **gestrichelt = Anfrage**, **durchgezogen = direkt** (auch Gäste), in „Personen“ und in der Matrix gleich; „?“ und Haken
  stehen in einem gefüllten Kreis. Darüberfahren in der Matrix dunkelt die Fläche ab, statt den Rahmen durchzuziehen.
- **Abgesagte Termine: Der Spaltenkopf bleibt deckend.** Die blasse abgesagte Spalte war über `opacity` durchsichtig – in der
  Matrix schien beim Scrollen „kein Ablauf“ durch den klebenden Kopf, in „Personen“ ebenso. Jetzt werden nur die Inhalte
  blass (gemeinsames Mixin `abgesagt-blass` in `ui/design/_mixins.scss`).

### Intern

- **Ablaufvorlagen: der Kern zum Bearbeiten (E10-V1) – die Grundlage für die Oberfläche aus V3a, V3b und V5.** Der Schreib-Kern (`shared/ct/schreibKern.ts`)
  schreibt jetzt auch in eine Ablaufvorlage (Ziel `{ vorlageId }` statt Termin-ID, Pfad `/agendatemplates/{id}`) –
  dieselben Regeln wie beim Ablauf eines Termins, keine zweite Fassung. Neu in `shared/ct/ablaufVorlagen.ts`: Vorlage
  anlegen, umbenennen, löschen, den Ablauf eines Termins als neue Vorlage speichern und eine Vorlage damit ersetzen
  (je ein Aufruf an ChurchTools, danach nachgelesen und nachgezählt). Dazu die Regel `darfVorlageBearbeiten` für das neue
  Recht „Ablaufvorlagen bearbeiten“ (`edit agenda templates`, je Kalender) und der Eintrag in der Rechte-Übersicht.
- **Lied ohne Arrangement:** Jeder Schreibweg für Ablaufpunkte (`agendaItemWritePayload`, Anlegen, Zurückholen nach
  dem Löschen) schickt bei einem Lied ohne Arrangement jetzt `arrangementId: null` mit. Fehlt das Feld, lehnt
  ChurchTools den Punkt mit 400 ab – gemessen an Vorlagen (Umsortieren und Ändern scheiterten an so einem Lied); laut
  Schnittstellenbeschreibung gilt dieselbe Pflicht für Termin-Abläufe.

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v0.6.0 gebracht: Eintragen per Klick in „Personen“ (Anfrage,
  direkt, weg), Zauberstab je Dienst, Entwürfe zählen mit, Vorgabe „Anfrage oder direkt“ je Dienst, Abwesenheit
  schraffiert – jetzt auch in der Übersicht der Reiter.

### Neu (Dienstplaner)

- **Anfrage oder direkt – eine Vorgabe je Dienst.** In der Matrix steht am Dienstnamen ein kleines blaues Symbol: „?“ = neue
  Einteilungen beginnen als Anfrage, Haken = direkt (ohne Rückfrage als zugesagt, z. B. für Prediger). Antippen öffnet ein kleines
  Fenster „Vorgabe · Ton“ mit „Anfrage | direkt“ und „Für alle Dienste übernehmen“ – umgeschaltet wird nie per Klick am Symbol.
  Die Vorgabe gilt je Gerät (im Browser gemerkt) und für neue Entwürfe aus „Wer kann?“, „Personen“ und dem Zauberstab; bestehende
  Entwürfe bleiben, wie sie sind. Dasselbe Symbol steht in „Personen“ im Kopf jedes Dienst-Blocks, neben dem Zauberstab.
- **Personen: Klick-Zyklus.** Leere Zelle → Entwurf als Anfrage („?“), ein zweiter Klick stellt ihn auf direkt (Haken), der dritte
  nimmt ihn weg. Steht der Dienst auf „direkt“, beginnt schon der erste Klick direkt. Das Warnfenster kommt nur beim ersten Klick.
  In den Zellen sieht man den Unterschied: „?“ blass, Haken kräftig.

### Geändert (Dienstplaner)

- **Personen: Abwesenheit als Schraffur.** Die Zelle einer abwesenden Person ist schraffiert, der Grund steht nur als Text mit
  Symbol (kein Kasten mehr); im Dunkelmodus dieselbe Schraffur in der helleren Farbe. Abwesend **und** eingeteilt: rote Schraffur
  und ein roter Rahmen um die ganze Zelle, davor nur das durchgestrichene Symbol (der Grund steht im Tooltip und im Warnfenster).
- Das Wort heißt überall „direkt“; „Ansehen und senden“ zeigt je Entwurf „Anfrage“ bzw. „Direkt zuteilen“ zur Kontrolle.
- Der Hilfetext unter „Planen“ erklärt das Symbol, den Klick-Zyklus und die Schraffur.

### Intern (Dienstplaner)

- Neue Rechnung `shared/dienstplan/modusVorgabe.ts` (Vorgabe je Dienst); der Modus eines Entwurfs wird über **eine** Funktion
  geändert (`modusAendern`) – fürs Entwurfs-Fach und für den Klick in „Personen“. Neue Farb-Tokens `--abw-*` und `--symbol-tinte`.

### Neu (Dienstplaner)

- **Personen: Zauberstab je Dienst.** Im Kopf jedes Dienst-Blocks steht neben „N Personen“ ein Zauberstab. Er schlägt für die
  **freien Plätze dieses Dienstes an allen gezeigten Terminen** Personen vor – im selben Fenster wie der Zauberstab der Matrix
  („Automatische Planung · Ton“), übernommen als Entwürfe. Abgesagte und vergangene Termine füllt er nicht, Plätze mit Entwurf
  bleiben, wie sie sind. Wo in dem Dienst nichts zu füllen ist oder man ihn nicht planen darf, gibt es keinen Knopf.
  Die Entwürfe stehen danach in „Personen“, zählen bei „Einsätze“ und „Noch offen“ mit und kommen in „Ansehen und senden“.

### Intern (Dienstplaner)

- Matrix und „Personen“ nutzen **dieselbe** Zauberstab-Rechnung: `onZauberstab(spalten, gruppe, dienstId?)` bzw.
  `zauberZeilen(…, dienstId?)` – ohne Dienst die ganze Gruppe, mit Dienst nur dessen Plätze.

### Geändert (Dienstplaner)

- **Entwürfe zählen mit – in der Matrix und in „Personen“ gleich.** Ein gültiger (nicht veralteter) Entwurf zählt schon
  wie das, was er bewirken wird: Wer jemanden auf einen freien Platz einträgt, sieht sofort „1 frei“ weniger – im
  Termin-Kopf, im Füllbalken, in der Gruppenzeile und am Handy in der Datumsleiste und im Zettel; in „Personen“ ändern sich
  „Einsätze“ der Person und „Noch offen“. Zurückziehen macht den Platz als frei sichtbar, Ersetzen lässt die Zahl der freien
  Plätze gleich und verschiebt die Einsätze. Veraltete Entwürfe zählen nicht. Beim **Teilen und im PDF** („Wir suchen noch …“,
  Plan als PDF) und bei allem, was an ChurchTools geht, zählt weiter nur, was in ChurchTools steht.
- **In abgesagten Terminen lässt sich nichts mehr eintragen.** In der Matrix ist der freie Platz dort kein Knopf mehr, in
  „Personen“ gibt es in der abgesagten Spalte keinen Eintragen-Knopf (kein Rahmen, kein „+“); der Zauberstab ließ sie schon
  aus. Den eigenen Entwurf nimmt ein Klick dort weiter weg, wie in der Matrix. Vergangene Termine bleiben eintragbar
  (Nachtragen). Bestehende Einteilungen bleiben sichtbar.
- **Personen: „Platz übernehmen“ statt „Dienst voll“.** Ist ein Dienst nur noch durch einen „Zurückziehen“-Entwurf frei,
  ersetzt ein Klick in die Zelle diesen Entwurf: aus „X zurückziehen“ wird „X durch Y ersetzen“ – derselbe Weg wie
  „Andere Person wählen“ in der Matrix, mit Schutz gegen gleichzeitige Änderungen. Ein freier Platz ohne Entwurf hat Vorrang.
  Nimmt man Y wieder weg, steht dort wieder X wie in ChurchTools.

### Intern (Dienstplaner)

- **Eine Regel „gilt der Platz als frei?“** (`platzGiltFrei`, `zaehleFrei` in `shared/dienstplan/platzNachEntwurf.ts`): aus ihr
  rechnen `terminStand`, `gruppenFrei` und „Noch offen“ in „Personen“; „Einsätze“ rechnen aus `platzPerson` (Fokus).
  `platzFuerEintrag` (`personenEintragen.ts`) ist die eine Regel, welcher Platz für einen neuen Entwurf zu haben ist.
  **Eine Funktion „Termin nimmt Einträge an“** (`nimmtEintraegeAn`, `plan.ts`) für Matrix, „Personen“, Zauberstab und den
  Regler „Plätze ändern“.

### Neu (Organigramm)

- **Organigramm: Gruppenwechsel einrichten – jetzt wird geschrieben** (Bauplan O9-5d, nur mit „Berechtigungen verwalten“).
  Der Hauptknopf im Fenster „Gruppenwechsel einrichten“ bzw. „Stufen ändern“ legt an und schreibt, was die Vorschau gezeigt hat –
  in der gemessenen Reihenfolge: Gruppentyp → Rechte der Leitung → Wechsel-Gruppen → Routinen → Regeln → Status → Regeln der
  Kindergruppen → Status → neu berechnen → Einrichtung speichern. **Jeder Schritt wird sofort nachgelesen**; ein „angenommen“ von
  ChurchTools allein zählt nicht. Beim ersten Fehler wird aufgehört, im Schritt „Fertig“ steht je Baustein ✓, ✗ mit Grund oder
  „noch nicht geschrieben“.
  - **„Nochmal versuchen“** liest alles neu und schreibt nur, was fehlt. Zeitüberschreitung, Serverfehler, Drosselung und
    Netz gelten als vorübergehend: Nichts wird zurückgerollt oder gelöscht. Fehlt ein Recht, steht das da.
  - **Nie eine zweite Wechsel-Gruppe:** Die Einrichtung wird sofort nach jeder neu angelegten Wechsel-Gruppe gespeichert.
    Bricht es genau dazwischen ab, zeigt die Seite „Einrichtung“ die Gruppe als ⚠ („nicht in der Einrichtung eingetragen“), und
    „Nochmal versuchen“ übernimmt sie, statt eine neue anzulegen.
  - **Status „aktiv“:** Alle Wechsel-Gruppen und Kindergruppen werden auf „aktiv“ gestellt – nur aktive Gruppen rechnet ChurchTools
    von selbst neu. Die Seite „Einrichtung“ meldet „manual“ und „inactive“ jetzt als ⚠ „rechnet nicht von selbst neu“.
  - **Stufen ändern:** Fällt eine Stufe weg, gehen nur **unsere** Regeln aus ihr (fremde bleiben); nicht mehr gebrauchte
    Wechsel-Gruppen werden **nicht gelöscht**, „Fertig“ nennt sie. Die Bereichsgruppe ist beim Ändern gesperrt (nur Anzeige;
    wechseln in ChurchTools).
  - **Läuft heute schon ein Wechsel**, steht in der Vorschau gelb „Der Wechsel <Jahr> läuft gerade – nach dem Schreiben kommen N
    Kinder sofort in die Wechsel-Gruppe bzw. werden verschoben.“ (kein Stopp).
  - **„Damit die Leitungen den Reiter sehen“:** Im Schritt „Fertig“ steht, welche Leserechte (Organigramm, Kategorien „Gruppenwechsel“
    und „Was das Organigramm zeigt“, Ferienkalender) an welchen Rollen fehlen können – gesetzt wird das nicht.
- **Organigramm: „Wechseltage nachtragen …“** (Seite „Wechseltage“ beim gelben Hinweis und Seite „Einrichtung“ bei ⚠ „Wechseltage in
  den Regeln“). Ein kurzes Fenster Vorschau › Fertig, das nur die Regeln aller Gruppen um die neuen Jahre aus dem Ferienkalender
  ergänzt; Ausnahmen bleiben, fremde Regeln halten auf.
- **Organigramm: „Rechte setzen …“** (Seite „Einrichtung“ bei ⚠ „Rechte der Leitung“, wenn eines der drei Rechte fehlt). Zeigt die
  Rechte, setzt nach dem Haken „geprüft“ nur die fehlenden und liest nach; nichts wird entzogen.

### Geändert (Organigramm)

- **Organigramm: Der Stand „Regeln der Gruppen“ verlangt Status „aktiv“.** Bisher galt alles außer „none“ als gut – bei „manual“
  oder „inactive“ hätte ChurchTools am Wechseltag aber niemanden von selbst verschoben.

### Intern (Organigramm)

- **Organigramm:** `schreibeEinrichtung` (`organigramm/src/einrichtenSchreiben.ts`) führt `einrichtungsPlan` aus; der Plan hat
  dafür die Schritte „unsere Regeln entfernen“ und „Einrichtung speichern“ und nennt nicht mehr gebrauchte Wechsel-Gruppen.
  Gemeinsame Bausteine: `kuenftigeWechseljahre`, `offenesFenster`, `waiseKandidaten` (Stand und Wiederholen nutzen dieselbe
  Regel), `werTeil`, `FremdHinweise`, `WerTabelle`. Tests laufen gegen ein gefälschtes ChurchTools, nie gegen eine Instanz.

### Intern

- **Anmeldungen: „Mehrere Antworten“ als echtes Auswahlfeld in ChurchTools** (Etappe F, Scheibe F5c; veröffentlicht
  wird erst nach Etappe F). Gemessen auf der Test-Instanz am 17.11.2026 (`messung-f5c-2026-11-17.md`):
  - Neue Fragen „Mehrere Antworten“ werden in ChurchTools ein `multiselect` mit den Antworten als Optionen (vorher eine
    Text-Spalte „A, B“). Umbenannte Antworten behalten ihre Nummer, die Wahl bleibt; eine schon gewählte entfernte
    Antwort bleibt verborgen stehen – wie bei den anderen Auswahlfragen. **Vorhandene Text-Spalten bleiben Text.**
  - Geschrieben wird die Liste der Options-Nummern (Formular und von Hand); zurück kommt sie als Liste und wird zu
    „A, B“ – Tabelle, Summe, Druckliste, Nachprüfung und „Person dazu“ lesen beides gleich.
  - Die EINE Stelle für Rohwerte aus ChurchTools (`shared/anmeldung/feldwert.ts`): Liste, Antworten zählen,
    Übergabe und „Rückgängig“ bei einer Absage, Nachprüfen nach dem Schreiben. Vorher hätten diese Stellen eine
    Mehrfachauswahl als leer gelesen – die Übergabe hätte sie gelöscht.
  - Zurückholen einer Abgesagten: Die Mehrfachauswahl aus dem Verlauf („Küche, Programm“) kommt wieder als Liste der
    Nummern zurück; nicht mehr bekannte Antworten werden genannt.

### Intern

- **Anmeldungen: Antworten bis 255 Zeichen** (Etappe F, Scheibe F5a; veröffentlicht wird erst nach Etappe F). Die
  Grenze `ANTWORT_MAX` steigt von 80 auf 255 – für Antworten, ausgeblendete Antworten, die freie Antwort und
  Bedingungen zugleich. ChurchTools speichert so lange Optionen vollständig, auch die anonyme Wahl klappt (gemessen
  F0, 08.11.2026); die AC-Anmeldung braucht 84 und 88 Zeichen.

### Doku (Protokolle)

- Anleitung `docs/betrieb/PROTOKOLLE.md` auf die erste Version v1.0.0 gebracht: Stand-Zeile ohne Verweis auf noch
  offene Etappen, Hinweis „Danach richtet ein Admin jede Gruppe ein“ bei der Installation, überholte Aussage zur
  Anwesenheit („später“) korrigiert, Hinweis auf den Planungsordner außerhalb des Repos.
- README: Protokolle stehen jetzt in der Tabelle „Die Apps“ und haben einen eigenen Abschnitt mit kurzem Rundgang
  (`docs/bilder/protokolle-demo.gif`, nur Beispieldaten). „In Arbeit“ nennt nur noch die Anmeldungen.

### Intern (alle Apps)

- `npm run readme-bilder -- <app>` nimmt jetzt nur die Bilder dieser App auf **und baut nur ihre GIFs** (vorher wurden
  danach alle GIFs aus den Rohvideos neu gebaut, also alle Binärdateien im Verlauf geändert); gestartet werden nur die
  passenden Dev-Server. Neu aufgenommen: der Protokolle-Rundgang samt Namensschild und Kurzfassung für die Übersicht
  (`apps-uebersicht.gif` entsteht nur beim Lauf ohne Filter) und die Standbilder der Protokolle für die
  README-Erinnerung; die Erinnerung (`readme-bilder.yml`) beobachtet jetzt auch `protokolle/**`.

### Neu (Dienstplaner)

- **Personen: Eintragen per Klick in die Zelle.** Ein Klick in eine leere Zelle (Person × Termin im Block eines Dienstes)
  legt sofort einen **Entwurf** an – derselbe Weg wie die Wahl in „Wer kann?“, auf den ersten freien Platz dieses Dienstes
  an diesem Termin. Gesendet wird erst mit „Ansehen und senden“. Ein Klick auf den **eigenen Entwurf** nimmt ihn wieder weg.
  - **Ein Fenster kommt nur, wenn es etwas zu bedenken gibt:** die Person ist am selben Tag schon in einem anderen Dienst
    eingeteilt („Daniel F. ist am Fr, 20.11. schon bei Gesang eingeteilt. Trotzdem für Ton eintragen?“) oder an dem Tag
    abwesend (mit Grund und Zeitraum) – beides zugleich steht in einem Fenster, mit „Abbrechen“ und „Trotzdem eintragen“.
    Ist der **Dienst voll**, sagt ein Hinweis, dass „Platz dazunehmen“ im Moment über den Regler in der Matrix geht.
  - **Mit der Maus** zeigt eine leere, eintragbare Zelle beim Darüberfahren einen blauen Rahmen und ein „+“; am **Handy** steht
    in solchen Zellen ein blasses „+“. Jede dieser Zellen ist per Tastatur bedienbar. Eintragen lässt sich nur dort, wo es auch
    in der Matrix geht; bestehende Einteilungen anklicken tut noch nichts. Der Klick auf den Namen setzt weiter den Fokus.

### Intern (Dienstplaner)

- **Eine Regel für „freier Platz ohne Entwurf“** (`freiOhneEntwurf`): der Zauberstab und „Personen“ fragen dieselbe Funktion.
  Der Toast bei einem gescheiterten Eintragen/Entfernen („Hier hat eben jemand den Platz geändert …“) steht an einer Stelle
  (`fehlerHinweis`), ebenso das Entfernen eines Entwurfs (`entferneEntwurf`, fürs Entwurfs-Fach und „Personen“).

### Behoben (Dienstplaner)

- **„Personen“: Die Ecke „Name“ oben links bleibt sauber.** Scrollte am Handy eine abgesagte Spalte darunter durch,
  schien ihr Text durch „Name“ hindurch. Die Ecke lag nicht über den anderen Kopfzellen, weil eine allgemeinere Regel
  spezifischer war – jetzt `.raster thead .name` (wie die Ecke der Matrix, `.plan .svcKopf`).

### Sicherheit (Protokolle)

- **Einrichten prüft die Merkliste der selbst vergebenen Rechte** (Security-Review vor `protokolle-v1.0.0`): Die Liste
  steht in der Kategorie „Protokolle · Gruppe“, die die Leitung beschreiben darf. Ein untergeschobener Eintrag konnte
  bisher dazu führen, dass ein Admin beim nächsten „Einrichten“ ungewollt Rechte entzieht – auch an Rollen anderer
  Gruppen. Jetzt zählen nur Zusatzrechte an Rollen dieser Gruppe (frisch aus ChurchTools), Kalenderrechte nur am alten
  oder neuen Kalender der Gruppe (`vergebenPruefen` in `shared/protokolle/einrichten.ts`). Die Gruppenrollen liest das
  Einrichten dafür selbst (eine Stelle `rollenLesen`, auch für das Fenster).

### Neu (Organigramm)

- **Organigramm: Fenster „Gruppenwechsel einrichten“ und „Stufen ändern“** (Bauplan O9-5c-2, nur mit „Berechtigungen
  verwalten“). „Einrichten …“ auf der Seite „noch nicht eingerichtet“ und „Stufen ändern …“ unter der Karte „Stufen“ öffnen
  dasselbe Fenster mit zwei Schritten (Stufen › Vorschau › Fertig). Der Hauptknopf schreibt erst seit O9-5d (siehe
  dort); die Vorschau selbst liest nur.
  - **Stufen:** Bereichsgruppe und Stufen (jüngste zuerst) mit der Gruppensuche, „ab N Jahren“, nach oben/unten/entfernen,
    „Stufe hinzufügen“; zugeklappt die weiteren Einstellungen (Stichtag, Ankündigung in Wochen, Aufnahme, Aufräumen,
    Ferienkalender mit „Sommerferien gefunden bis …“). Es geht nur weiter, wenn nichts fehlt; die Hinweise stehen am Feld.
  - **Vorschau:** „Wer wechselt wann wohin“ (Jahr × Übergang mit Zahlen, Namen zum Aufklappen, Hinweis auf Kinder ohne
    Geburtstag) und „Das legt die Erweiterung in ChurchTools an“ (je Baustein neu, vorhanden oder ändern). **Fremde Regeln
    in einer gewählten Gruppe oder Regeln, die sich nicht lesen ließen, sind ein Stopp** (roter Hinweis); beim Einrichten
    braucht es außerdem den Haken „Rechte der Leitung geprüft“.

### Geändert (Organigramm)

- **Organigramm: Die Bereichsgruppe darf keine Stufe sein, und jede Stufe braucht eine Gruppe.** Beides prüft das neue
  Fenster – und dieselbe Prüfung gilt beim Lesen der gespeicherten Einrichtung (eine solche Einrichtung gilt dann als nicht
  lesbar, wie bei jedem anderen Formatfehler).

### Intern (Organigramm)

- **Organigramm:** `einrichtungsPlan` (`shared/organigramm/einrichtungPlan.ts`) ist der Plan, den O9-5d ausführen wird: je
  Baustein `neu | vorhanden | ändern` und die geordnete Schrittliste in der Reihenfolge der Messung vom 16.11.2026. Was sich
  nicht lesen ließ, steht in `unsicher` und wird nie zu „fehlt“. Dazu `fremdeRegeln` (Stopp) und `darfSchreiben`.
  `fehlendeLeiterRechte` und `routineBefund` sind aus dem Stand-Abgleich herausgezogen (eine Stelle für Zeile und Plan),
  `regelnLesen` aus dem Lader; `einstellungFehlerJeFeld` ordnet jeden Fehler einem Feld zu.
- **Organigramm:** `SpitzenAuswahl` nimmt optional einen eigenen Namen für „nichts gewählt“ (`leerName`) – so wählt das neue
  Fenster EINE Gruppe mit derselben Suche wie „Anfangen bei“.
- **Organigramm (Demo):** `?demo=neu` zeigt „noch nicht eingerichtet“, `?demo=fremd` eine Stufe mit fremder Regel; die Stufen
  der Demo haben jetzt Kinder mit Geburtstagen.

### Intern

- **Anmeldungen: freie Antwort im Baukasten** (Etappe F, Scheibe F3c; veröffentlicht wird erst nach Etappe F). Damit
  ist F3 komplett – nach dem abgenommenen Entwurf `f3-freie-antwort-v1`:
  - Bei eigenen Auswahlfragen (Eine Antwort, Auswahlliste, Mehrere Antworten, Ja / Nein) steht neben „+ Antwort
    hinzufügen“ der Link **„+ Freie Antwort“**: Beschriftung vorbelegt „Sonstiges“ und zum Überschreiben markiert,
    dazu die Auswahl „Textfeld klappt auf / steht immer da / kein Textfeld“ und ein Satz, ob der Text Pflicht ist.
  - In ChurchTools: Die freie Antwort ist die letzte Option; umbenannt behält sie ihre ID (die Wahl bleibt), die
    Spalte „Frage (Beschriftung)“ heißt mit, Bedingungen ziehen mit – beim Speichern und im Zwischenstand des
    Baukastens (`umbenannteAntworten`, die EINE Stelle). Die Textspalte ist in ChurchTools nie Pflicht.
  - Entfernt, aber schon gewählt: Die Option bleibt verborgen stehen, die Textspalte kommt aus dem Anmeldeformular,
    die Texte bleiben. Ja / Nein plant seine Optionen jetzt wie eine Auswahl (die IDs von Ja und Nein bleiben).
  - Fragetyp zu einem Text, Datum …: Die freie Antwort fällt weg.
  - Behoben beim Durchklicken: Unter einer Frage mit gewählter freier Antwort stand fälschlich „… hat schon jemand
    gewählt – wird nur ausgeblendet“.

### Intern

- **Anmeldungen: freie Antwort im Formular und bei der Anmeldung von Hand** (Etappe F, Scheibe F3b; veröffentlicht
  wird erst nach Etappe F). Nach dem abgenommenen Entwurf `f3-freie-antwort-v1`:
  - „Textfeld klappt auf“: Das Feld erscheint erst, wenn die freie Antwort gewählt ist, und bekommt gleich den Fokus;
    wird etwas anderes gewählt, klappt es wieder zu.
  - „Textfeld steht immer da“: bei Eine Antwort und Mehrere Antworten in der Zeile der freien Antwort („Sonstiges:
    …“), bei Ja / Nein und Auswahlliste darunter. Wer hineintippt, wählt die freie Antwort mit.
  - Ist die Frage Pflicht, steht bei fehlendem Text „Bitte „Andere Gemeinde“ eintragen.“ – auch beim Blättern und von
    Hand. Auswahlliste und Mehrere Antworten zeigen die freie Antwort jetzt ebenfalls (`wahlAntworten`).
  - Der Schlüssel `<Feld-ID>.frei` steht nur in `freieAntwort.ts` (`freiEingabe` für Formular, Vorschau und von Hand).
  - Demo: „Bereich“ der Lobpreisfreizeit hat „Anderer Bereich“, Jonas hat dort „Fotos“ eingetragen.

### Intern

- **Anmeldungen: freie Antwort – Regel-Teil** (Etappe F, Scheibe F3a; noch ohne Oberfläche, veröffentlicht wird erst
  nach Etappe F). Nach Klick-Runde 9 und dem abgenommenen Entwurf `f3-freie-antwort-v1`:
  - Auswahlfragen (Eine Antwort, Auswahlliste, Mehrere Antworten, Ja / Nein) können eine **freie Antwort** haben – die
    letzte, mit eigener Beschriftung und Textfeld „klappt auf“, „steht immer da“ oder ohne (`Feld.frei`,
    `shared/anmeldung/freieAntwort.ts`).
  - In ChurchTools ist sie eine normale Antwort der Auswahl (`wahlAntworten` – die EINE Liste für Optionen und
    Bedingungen); der Text steht in einer zweiten Spalte „Frage (Beschriftung)“ (`ctZusatzSpalten`).
  - Pflicht: Ist die Frage Pflicht und gibt es ein Textfeld, muss der Text da sein, sobald die freie Antwort gewählt
    ist. Abgewählt oder ausgeblendet geht der Text nicht mit (`leeren`).
  - In der Erweiterung steht nur der Text, wie eine eigene Antwort („FeG Siegburg“) – Tabelle, Summenzeile,
    Druckliste, „Anmeldung ansehen“ (`antwortText`); ohne Text die Beschriftung. Für die Regeln liest `antwortRoh`
    die Beschriftung (Rückweg, Nachprüfung, „Person dazu“).

### Neu (Organigramm)

- **Organigramm: Unterreiter „Einrichtung“ im Reiter „Kinder & Jugend“** (Bauplan O9-5c-1, nur mit „Berechtigungen
  verwalten“). Die Seite zeigt die Stufen, wie sie eingerichtet sind (Kette mit „ab N Jahren“, Bereichsgruppe,
  Ferienkalender, Stichtag, Ankündigung), und **was in ChurchTools davon wirklich steht**: Gruppentyp, Rechte der Leitung
  am Typ, Wechsel-Gruppen, Wechseltage in den Regeln, Regeln der Gruppen (auch fremde) und Aufräum-Routinen. Jede Zeile
  ist „in Ordnung“, „stimmt nicht“ (mit Grund) oder „nicht prüfbar“; ein gelber Hinweis oben zählt, was nicht stimmt.
  Dazu kommen die Knöpfe „Stufen ändern …“, „Rechte setzen …“ und „Wechseltage nachtragen …“ (siehe O9-5c-2 und O9-5d).
  - **Der Reiter „Kinder & Jugend“ erscheint für „Berechtigungen verwalten“ auch ohne Einrichtung** und sagt, welcher Fall
    es ist: „Gruppenwechsel noch nicht eingerichtet“, „Die gespeicherte Einrichtung ließ sich nicht lesen. Es wird nichts
    überschrieben.“ oder „Die Einrichtung ließ sich gerade nicht lesen“ mit „Erneut versuchen“. Diese Fälle werden nie
    verwechselt – vorübergehend ist nicht „nicht eingerichtet“. Alle anderen sehen den Reiter wie bisher erst nach dem
    Einrichten. Wer „Berechtigungen verwalten“ hat, sieht den eingerichteten Reiter jetzt auch ohne Kindergruppe.

### Intern (Organigramm)

- **Organigramm:** `shared/organigramm/einrichtungStand.ts` – der Soll/Ist-Abgleich als reine Funktion; das Soll kommt aus
  den Erzeugern (`alleRegeln`, `aufraeumRoutine`, `LEITER_RECHTE`), die Wechseltage aus `jahrStaende` (keine zweite
  Rechnung). `ladeEinrichtungStand` liest gedrosselt (vier Gruppen zugleich) und wirft nie: 401/403/Netz/5xx und unbekannte
  Antworten sind „nicht gelesen“, nur 404 beim Regel-Abruf heißt „keine Regeln“. `remove-member` mit `actionData: null`
  (so liefert es ChurchTools) gilt wie `{}` (Messung 16.11.2026).
- **Organigramm:** `dokumentGenau` in `speicher.ts` unterscheidet „kein Wert“ von „Wert nicht lesbar“ (auch andere Fassung
  oder kein JSON in der Kategorie); `dokumentAusKategorie` (Plan, Sichtbarkeit) verhält sich unverändert. `ladeEinrichtung`
  liefert `da | keine | unlesbar | fehler`.
- **Organigramm (Demo):** `?demo` zeigt den Gruppenwechsel „eingerichtet“ (Kinder & Jugend, drei Stufen) mit lauter
  „in Ordnung“.

### Neu (Protokolle, S8-2)

- **Mit KI füllen** (Entwurf `s8-ki-v1`, Alwin 16.11.2026): Im Editor eines Entwurfs gibt es für die Leitung neben
  „Freigeben“ den Knopf **„Mit KI füllen“**. Das Fenster führt in drei Schritten: **Auftrag** (Transkript einfügen oder
  eine `.txt`-/`.docx`-Datei wählen; die Erweiterung findet Namen – auch in den Titeln der Tagesordnung – und ersetzt sie
  durch Platzhalter, je Name abwählbar, eigene Begriffe unter „Weiteres verbergen“; „Auftrag kopieren“), **Antwort**
  (die Antwort der KI einfügen; klappt das Kopieren nicht, zeigt „Auftrag anzeigen“ den Text zum Markieren) und
  **Vorschau** (Stichpunkte, Beschlüsse, To-Dos, Termine und neue Punkte mit Häkchen und Ziel; die echten Namen sind
  wieder eingesetzt). „Ausgewählte übernehmen“ fügt alles hinter den Text des jeweiligen Punkts ein (bei einem Punkt mit Unterpunkten vor den ersten Unterpunkt, damit es zu diesem Punkt zählt), neue Punkte ans Ende der Tagesordnung; das Protokoll speichert
  danach wie bei jeder Eingabe von selbst, die To-Dos entstehen beim Speichern. Das Fenster nennt keine bestimmte KI.
  Transkript, gefundene Namen und Zuordnung bleiben im Fenster – nichts davon wird gespeichert oder an ChurchTools
  geschickt. Kopiert werden kann erst, wenn die Personenliste und die Gruppenmitglieder geladen sind (sonst gingen
  Namen unersetzt hinaus); lässt sich die Personenliste nicht laden, sagt das Fenster es und lässt Namen von Hand
  eintragen.

### Intern (S8-2)

- Fenster `protokolle/src/KiFuellenFenster.tsx`, nachgeladen über `KiFuellen.tsx` (`fflate`, `docxText` und `ki.ts`
  liegen nicht im Haupt-Bundle); Personen aus `GET /persons` seitenweise (`kiPersonen.ts`, `ctAlleSeiten`, 200 je
  Seite). Neue Symbole `funke` und `kopieren` in `ui/icons`. „Auftrag kopieren“ nutzt den gemeinsamen Baustein `useKopieren` (`ui/bedienung`); `kopieren()` meldet jetzt zusätzlich, ob es geklappt hat (bisherige Aufrufer unverändert). Einfügen „ans Ende“ (auch bei übernommenen Vorschlägen) geht jetzt vor die leere Schlusszeile des Editors statt dahinter (`vorSchlusszeilen` in `dokument.ts`, `bloeckeEinfuegen.ts`) – vorher stand eine Leerzeile vor dem Neuen. Demo: `/api/persons` mit `meta.pagination`.

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v0.5.0 gebracht: einzelne Dienste ausblenden, Fokus-Modus (jetzt
  auch in der Übersicht der Reiter), Vorlage nur für die eigene Gruppe, volle Fensterbreite.

### Geändert (alle Erweiterungen)

- **Volle Fensterbreite, überall gleich.** Bisher begrenzte der gemeinsame Rahmen den Inhalt auf 1120 px, den
  Gebetsabend auf 672 px, und die Protokoll-Seiten Sitzungen, To-Dos, Verwaltung und Suche hatten je ein eigenes
  Maß von 720 bis 820 px. Auf einem breiten Bildschirm blieb so die Hälfte frei, gerade in der Matrix und in
  „Personen“ des Dienstplaners. Jetzt nutzen Dienstplaner, Anmeldungen, Organigramm, Protokolle und Gebetsabend die
  ganze Breite, jede Seite gleich. Am Handy ändert sich nichts.
  - Lange Hinweistexte (unter Planen im Dienstplaner, Fußzeilen der Anmeldungen) bleiben auf eine Lesebreite von
    960 px begrenzt (`--lese-breite` in `ui/design/_variables.scss`). Das Bild beim Gebetsabend wird höchstens 70 %
    der Fensterhöhe hoch.
  - Die Option `schmal` des Seitenrahmens entfällt. Ein Test (`ui/design/seitenBreite.test.ts`) meldet jede neue
    feste Höchstbreite ab 600 px. Ausgenommen sind nur die Vollbild-Ansichten (Ablauf-Anzeige, Live-Ansicht) mit dem
    Vermerk „bewusst fest“.

### Neu (Organigramm)

- **Organigramm: Unterreiter „Wechseltage“ im Reiter „Kinder & Jugend“** (Bauplan O9-4, Bereichsleitung und Admins).
  Die Seite zeigt je Jahr, das der Ferienkalender kennt, Sommerferien, Ankündigung, Wechseltag und Stichtag.
  - **Wer „Berechtigungen verwalten“ hat, sieht zusätzlich, welche Wechseltage in den Regeln von ChurchTools stehen**
    („eingetragen“, „unvollständig – fehlt bei …“, „fehlt noch“, „nicht prüfbar“). Die Erweiterung liest die Regeln der
    Wechsel-Gruppen selbst – es gibt kein eigenes Merkfeld daneben. Die Bereichsleitung ohne dieses Recht sieht Ferien und
    Wechseltage, aber keine Spalte und keine Erinnerung.
  - **Erinnerung, wenn die Regeln auslaufen** (Seite und Übersicht, nur mit dem Recht): „Wechseltage fehlen bald. Die
    Regeln reichen nur noch bis …“ bzw. „Ab … fehlen Wechseltage in den Regeln.“ Lassen sich die Regeln nicht lesen,
    steht „nicht prüfbar“ – keine Erinnerung, nichts wird verändert.
    „nichts zu tun – ChurchTools verschiebt von selbst“ steht nur da, wenn die Regeln nachweislich reichen.
  - **Leitungen Bescheid geben:** Ab der Ankündigung steht ein fertiger Text bereit (Wechseltag, je Übergang die Zahl der
    Kinder, die wechseln – ohne Ausnahmen, dieselbe Zahl wie in der Übersicht) mit dem Knopf „Text kopieren“. Geht das
    Kopieren nicht, ist der Text markiert.

### Intern (Organigramm)

- **Organigramm:** `OrgRechte.rechteVerwalten` (churchcore: administer persons, gelesen über `rechteAus` wie in
  Musik-App und Dienstplaner – nicht `gruppenVerwalten`). Neu in `shared/organigramm/wechseltage.ts`: `jahrStaende`
  (gegen `kinderFenster`, den Baustein, aus dem `wechselGruppenRegeln` die Fenster baut), `regelnReichenBis`, die Regel
  „läuft aus“ (`wechseltageStand`) und der Text für die Leitungen; `wechslerZahl` zählt die Wechsler für die Übersicht
  und den Text. `ladeRegelStand` liest `GET /dynamicgroups/{id}/ruleset`: 404 heißt „keine Regeln“, 401/403/Netz/5xx
  „nicht prüfbar“ (401 ist dort fehlendes Recht, kein Abmelden). Das Kopieren steht jetzt in
  `ui/bedienung/useKopieren.ts` (vorher `useLinkKopieren` in den Anmeldungen) und fängt auch eine fehlende
  Zwischenablage ab.

### Intern

- **Anmeldungen: Anmeldung von Hand in Schritten** (Etappe F, Scheibe F2d; noch nicht freigegeben, veröffentlicht
  wird erst nach Etappe F). Klick-Runde 8: „auch in Schritten“.
  - Hat das Formular Schritte, blättert das Fenster „Anmeldung von Hand“ wie das Formular – Fortschritt oben, unten
    „Abbrechen · Weiter“, „Weiter“ prüft nur die Pflichtfragen der Seite; „‹“ oben geht eine Seite zurück (auf der
    ersten zur Suche). Unterschrift auf Papier, Auswahl, Platz und Betrag stehen im letzten Schritt. Dasselbe
    Blättern wie im Formular (`useSchritte`, `SchrittFortschritt`).
  - **„Person dazu“:** nur die Seiten mit Fragen je Person (`nurPerson`). Geprüft wird jetzt mit dem ganzen Formular,
    gemeldet nur, was die Person betrifft (`nurPersonenPfade`) – vorher fehlte der Kontakt-Teil, und eine Pflichtfrage
    in einem übersprungenen Schritt aus dem Kontakt-Teil hätte die Anmeldung aufgehalten.
  - **Nachprüfung:** Eine Antwort in einem Schritt, der übersprungen worden wäre, zählt jetzt auch als Hinweis – der
    Satz nennt den Schritt und seine Bedingung. Vorher wurden nur Fragen mit eigener Bedingung geprüft.

### Neu (Dienstplaner)

- **Planen: Fokus-Modus – eine Person im ganzen Plan anleuchten.** Alle Einsätze einer Person werden in der Matrix, auf dem
  Handy-Zettel und in „Personen“ **gelb umrandet** (Rahmen außen, blasse Fläche – grün, „?“ und blau gestrichelt im Platz
  bleiben sichtbar). Oben steht die **Fokus-Leiste**: „Fokus: Daniel F. · 5 Einsätze in 5 Terminen · 1 angefragt · 1 Entwurf“
  mit „Fokus aus“. Ausgeblendete Dienste zählen mit („· 1 ausgeblendet“), abgesagte Termine nicht.
  - **Vier Wege hinein:** das **Fokus-Symbol** am Namen eines belegten Platzes (am Rechner beim Darüberfahren, am Handy
    **lang drücken**), der Knopf **„Im Plan hervorheben“** im Fenster eines belegten Platzes, das Suchfeld **„Person
    hervorheben“** in der Werkzeugleiste (am Handy hinter einem Such-Symbol) und „Personen“: Name antippen.
  - **„Wer kann?“** zeigt je Kandidat in einer Mini-Zeile seine Einsätze eine Woche vor und nach dem Termin. **„im Plan
    zeigen“** schließt das Fenster und stellt die Person in den Fokus; die Leiste führt mit **„Zurück zu ‚Wer kann?‘“** zum
    selben Platz zurück und kann mit **„Hier eintragen“** gleich den Entwurf anlegen.
  - Der Fokus bleibt beim Wechsel zwischen Matrix, „Personen“ und „Wer wie oft?“ und beim Blättern; er endet mit „Fokus aus“
    oder beim Verlassen von Planen und wird nicht gemerkt. Immer nur eine Person; Gäste und verborgene Namen lassen sich nicht
    anleuchten.
  - In „Personen“ ersetzt der Fokus das Festhalten per Antippen: kräftig gelb statt blassem Blau; das Hover mit der Maus bleibt.
  - Technik: Die eine Regel „wer steht an diesem Platz“ steht in `shared/dienstplan/fokus.ts`, daraus rechnen Umrandung,
    Leiste, Suchvorschläge und Mini-Zeile. Neue Farben `--fokus`, `--fokus-grund`, `--fokus-text` in `ui/design/_farben.scss`.

### Neu (Dienstplaner)

- **Planen: einzelne Dienste ausblenden.** Im Filter steht unter jeder Gruppe mit mehreren Diensten die Liste ihrer
  Dienste, jeder mit eigenem Haken (zum Beispiel Technik ▸ Ton, Bild, Licht). Wer nur Bild nicht sehen will, hakt Bild ab –
  die übrigen Dienste der Gruppe bleiben. Der Haken der Gruppe zeigt dann einen Strich; ihn antippen schaltet alle Dienste
  wieder ein. Sind alle Dienste einer Gruppe einzeln abgehakt, verhält sich die Gruppe wie „aus“.
  - Der Filter gilt für **Matrix, „Personen“ und „Wer wie oft?“**; ein ausgeblendeter Dienst hat dort keine Zeile und keinen
    Block. Termin-Kopf, Füllbalken, Handy-Zettel, die Zeile der Gruppe, „Noch offen“ und das Teilen als PDF zählen nur
    gezeigte Dienste. In „Personen“ steht ein ausgeblendeter Dienst am selben Tag blass als „+ Bild“ (ist die ganze Gruppe
    ausgeblendet, wie bisher „+ Ton (Technik)“).
  - Das Gerät merkt sich die Wahl wie die Gruppen. Ein Besuch von der Startseite („Nur Technik · nächste 6 Wochen“) zeigt
    trotzdem alle Dienste der Gruppe, nur für diesen Besuch; der gemerkte Filter bleibt unverändert. Der Regler in der
    Gruppenzeile (Plätze) zeigt weiter alle Dienste der Gruppe.
  - In **„Personen“** lässt sich jeder Dienst-Block zuklappen (Kopf „Bild · 5 Personen“ antippen). Zuklappen ist kein
    Ausblenden: „Noch offen“ zählt den Dienst weiter, gemerkt wird es nicht (wie bei den Gruppen der Matrix).
  - Technik: Die Regel „ist ausgeblendet“ steht an einer Stelle, `shared/dienstplan/planFilter.ts` (`gezeigteGruppen`),
    daraus rechnen Matrix, Raster, „Wer wie oft?“, Kopf, Zettel und Teilen. `FilterKnopf` kennt dafür eine Unterliste
    unter einer Möglichkeit.

### Geändert (Dienstplaner)

- **„Vorlage übernehmen“ ändert nur die Dienste der eigenen Gruppe.** Bisher hat die Vorlage im Plätze-Fach auch Dienste
  anderer Dienstgruppen verändert (aus „Moderation & Predigt“ zum Beispiel auch Café oder Parkplatz). Jetzt gilt sie nur
  für die Gruppe, deren Fach offen ist; Dienste anderer Gruppen in der Vorlage bleiben unberührt und stehen auch nicht
  in der Vorschau. Hat die Vorlage keinen Dienst dieser Gruppe, sagt das Fach es.

### Intern

- **Anmeldungen: Schritte im Baukasten** (Etappe F, Scheibe F2c; noch nicht freigegeben, veröffentlicht wird erst nach
  Etappe F). Nach dem abgenommenen Entwurf `f2-schritte-v1`, Klick-Runden 7 und 8:
  - Neuer Baustein **„Neuer Schritt“** in der Leiste (Gestaltung) – geht überall, auch mitten in den Fragen je Person.
    Der Name ist vorbelegt und Pflicht (höchstens 60 Zeichen); beim Bearbeiten nur Name und „Nur zeigen, wenn …“.
  - Im Baukasten steht ein Schritt als **Balken „Schritt 2 · Name“** zwischen den Feldern, verschiebbar wie jeder
    Baustein; bedingte zählen mit, ein Schritt ohne Fragen sagt „Noch keine Fragen in diesem Schritt“
    (`schrittImBaukasten`).
  - Sobald es einen Schritt gibt, steht oben der **feste Balken „Schritt 1“** – Name änderbar (`ersterSchritt`; leer
    gilt nicht, der Standardname „Deine Angaben“ wird nicht gespeichert), nicht verschiebbar, nicht zu entfernen.
  - **Bedingung am Schritt:** Fenster, Regel-Liste und Meldungen nennen ihn Schritt „Name“ und sagen, dass er mit allen
    Fragen darin übersprungen wird. Die Benennung steht an EINER Stelle (`feldName`, für Fehler, Sperre beim
    Verschieben, weggefallene Bedingungen); der Satz „… erscheint nur, wenn …“ ebenso (`zeigeSatz`, vorher im Fenster
    am Feld und im Regel-Fenster doppelt).

### Intern

- **Anmeldungen: das öffentliche Formular in Schritten** (Etappe F, Scheibe F2b; noch nicht freigegeben, veröffentlicht
  wird erst nach Etappe F). Nach dem abgenommenen Entwurf `f2-schritte-v1`, Klick-Runden 7 und 8:
  - Hat das Formular Schritte, zeigt es eine Seite nach der anderen – oben „Schritt 2 von 3 · Name“ und ein dünner
    Balken (übersprungene Schritte gestrichelt). „Weiter“ prüft nur die Pflichtfragen der Seite (`seiteFehlt`),
    „Zurück“ prüft nichts, die Antworten bleiben.
  - Die Fragen je Person stehen auf ihrer Seite für alle Personen; „+ Weitere Person“ und „Entfernen“ nur auf der
    ersten Seite mit Personen. Auswahl, Betrag, Datenschutz und „Anmelden“ am Ende der letzten Seite.
  - Gilt für das öffentliche Formular und die Vorschau; im Baukasten steht ein Schritt als Trennzeile mit Namen.
    Ohne Schritte sieht das Formular aus wie bisher.
  - Das Blättern steckt in `useSchritte` (die offene Seite merkt sich ihren Baustein; fällt sie weg, gilt die gezeigte
    davor), die Anzeige in `SchrittFortschritt`. `gezeigteSeiten` nimmt jetzt die schon gebauten Seiten an – sonst
    fand der Vergleich die offene Seite nicht.
  - Demo: Die Lobpreisfreizeit blättert („Mitarbeit“, „Team“ nur für Mitarbeitende).

### Intern (S8-1)

- **Regeln für „Mit KI füllen“** (Bauplan S8-1, Entwurf `s8-ki-v1`, ohne Oberfläche): `shared/protokolle/ki.ts` baut die
  Tagesordnung mit Unterpunkten (feste Punkte als „nichts zuordnen“) und den Auftrag an die KI (Sitzungsdatum mit
  Wochentag, Platzhalter-Regel, JSON-Aufbau), liest die Antwort tolerant (Codeblock, Text drumherum, Nummer als Zahl;
  Namen kommen zurück, Zuständige: Gruppenmitglied oder extern, ungültige Daten werden verworfen) und plant die
  Übernahme als Aufrufe für `EditorGriff.einfuegen` (hinter den Text des Punkts, vor den nächsten Punkt – bei Unterpunkten vor den ersten; neue Punkte ans Ende). Dazu
  `shared/protokolle/docxText.ts` (Text einer Word-Datei mit `fflate`). Getestet gegen die echten Blockarten und
  `namenFinden`, u. a. „kein gefundener Name im Auftrag“.

### Intern

- **Anmeldungen: Formular in Schritten – Regel-Teil** (Etappe F, Scheibe F2a; noch nicht freigegeben, veröffentlicht
  wird erst nach Etappe F). Entwurf `f2-schritte-v1`, Klick-Runden 7 und 8 (16.11.2026). Noch ohne Oberfläche:
  - Neuer Feldtyp `schritt` (Baustein „Neuer Schritt“, kommt mit F2c in die Leiste): ein Text-Baustein ohne Spalte in
    ChurchTools, der Name ist Pflicht. Der Name von Schritt 1 steht in den Einstellungen (`ersterSchritt`, sonst
    „Deine Angaben“).
  - Hat ein Schritt eine Bedingung und ist sie nicht erfüllt, wird er übersprungen: Seine Felder sind nicht zu sehen –
    geregelt in `feldSichtbar` (`schrittVon`), also auch für Pflicht, Leeren vor dem Absenden und Nachprüfung. Preis
    und Datenschutz gehören zu keinem Schritt, sie stehen immer am Ende des letzten (`amEnde`, dafür aus `baukasten.ts`
    in den Regel-Baustein verlegt und dort weitergereicht).
  - `shared/anmeldung/formularSchritte.ts`: die Seiten des Formulars (`seiten`, `gezeigteSeiten`, `seiteSichtbar`),
    die Pflicht je Seite (`seiteFehlt` – die Pflichtprüfung des ganzen Formulars, eingegrenzt) und `schrittName`.

### Neu (Organigramm)

- **Organigramm: „Bleibt noch ein Jahr“ – Ausnahme im Gruppenwechsel setzen** (Bauplan O9-3). Im Fenster eines Kindes
  im Reiter „Kinder & Jugend“ gibt es den Schalter **„Bleibt noch ein Jahr in …“**. Er speichert sofort, liest danach
  nach, und **„Rückgängig“** steht im Fenster selbst.
  - **Wer es darf, entscheidet das Recht an der Wechsel-Gruppe in ChurchTools**, nicht die Rolle in der App: Ist das
    Kind dort schon Mitglied, braucht man das Recht, den Status zu ändern (Leitungen ab der Ankündigung); sonst das
    Recht, Personen aufzunehmen – Bereichsleitung und Admins können eine Ausnahme deshalb schon **vor** der
    Ankündigung eintragen (das Kind wird gleich als „zu löschen“ aufgenommen). Fehlt das Recht, steht statt des
    Schalters ein Hinweis, z. B. „Eine Ausnahme kannst du ab dem … eintragen.“
  - **Ab dem Wechseltag** gibt es keinen Schalter mehr – dann käme die Ausnahme zu spät.
  - **Ausnahme vom letzten Jahr:** Wurde der Status vor dem Wechseltag des Vorjahres gesetzt, steht
    das Kind mit gelbem Chip „Ausnahme vom letzten Jahr“ da, die Gruppenseite weist darauf hin, und das Fenster sagt,
    wann das Kind wechselt, wenn man die Ausnahme aufhebt.
  - **Fehler:** Abgemeldet → wie überall auf der Seite; fehlendes Recht oder „ChurchTools hat es nicht übernommen“ →
    genau diese Meldung im Fenster; Netz oder Serverfehler → „Gerade nicht gespeichert“, der Stand bleibt, nichts wird
    von selbst wiederholt.

### Intern (Organigramm)

- **Organigramm:** Neue Regeln für Ausnahme setzen, aufheben und „Rückgängig“ in `shared/organigramm/mitgliedschaft.ts`
  (Nachlesen prüft den **Status**); `GruppenRechte.statusAendern` (`+edit groupmemberstatus`);
  `ausnahmeStand` und `ausnahmeVomVorjahr` in `gruppenwechselSicht.ts`. Der Reiter holt die Rechte an den
  Wechsel-Gruppen mit; lassen sie sich nicht lesen, gibt es dort keinen Schalter, die Listen bleiben.

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v0.4.0 gebracht: Ansicht „Personen“ in Planen; der
  Plätze-Regler schaltet Dienste ein und aus und übernimmt Terminvorlagen.

### Behoben (Organigramm)

- **Präsentation:** Die Kopfleiste steht jetzt in zwei Zeilen – oben der Name der Gemeinde mit „Vollbild“ und
  „Schließen“, darunter die Bedienung. Vorher wurde der Name bei 1280 px bis auf „Evange…“ gekürzt.
- **Liste am Handy:** Ist kein Platz, steht „13 Untergruppen“ unter dem Gruppennamen, statt sich über ihn zu schieben.

### Geändert (alle Apps)

- **PDF-Schrift kleiner:** Die Schrift der PDFs (Organigramm, Dienstplaner-Blätter, Protokolle) ist jetzt auf Latein,
  Kyrillisch und Satzzeichen gekürzt – sie sieht aus wie bisher. Die Erweiterungs-ZIPs werden dadurch deutlich kleiner;
  das Protokolle-ZIP mit dem neuen PDF (S6-3) passte vorher nicht in ChurchTools (3,2 MB wurden nicht ausgeliefert).
  Griechisch und Vietnamesisch stehen in PDFs nicht mehr zur Verfügung.

### Intern (PDF-Schrift)

- Die vier Lato-Schnitte (2.015) heißen gekürzt **„Gemeinde Sans“** (`ui/teilen/schrift/GemeindeSans-*.ttf`, `PDF_SCHRIFT
= 'GemeindeSans'`): Die Lizenz (SIL OFL) reserviert den Namen „Lato“ für unveränderte Fassungen. Erzeugt mit
  `scripts/schrift-kuerzen.py` (fonttools, nur einmalig), Herkunft und Prüfsummen in `schrift/HERKUNFT.md`.
  `latoEinbetten`/`latoKursivEinbetten` heißen jetzt `schriftEinbetten`/`kursivEinbetten`.
- Neuer Test `ui/teilen/schrift.test.ts`: alle nötigen Zeichen (Umlaute, „“ – …, €, Nachbarländer, Russisch, Ukrainisch)
  in jedem Schnitt, kein „Lato“ im Namen.

### Neu (Dienstplaner)

- **Planen: neue Ansicht „Personen“ (nur ansehen).** Dritter Knopf neben „Matrix“ und „Wer wie oft?“: dieselben Termine,
  derselbe Zeitraum und dieselben Filter wie die Matrix, aber als Raster – Zeilen = Personen, Spalten = Termine, ein Block
  je Dienst. So sieht man, wer wann eingeteilt, abwesend oder noch frei ist.
  - **Zeile je Person und Dienst** („auch Gesang“ neben dem Namen), mit **Einsätze** (zugesagt + angefragt in
    diesem Dienst). Zeilen sind die Mitglieder der ChurchTools-Gruppen des Dienstes (mehrere Gruppen werden zusammengeführt)
    und wer dort eingeteilt ist, ohne Mitglied zu sein.
  - **Zelle:** der Dienst als ChurchTools-Tag in der Farbe des Dienstes; Haken = zugesagt, Kreis mit ? = angefragt, Stift
    gestrichelt = Entwurf. Ein zweiter Dienst am selben Tag steht als „+ Gesang“, einer aus einer ausgeblendeten Gruppe
    blass als „+ Ton (Technik)“. Abwesend = grauer Tag mit dem Grund (auch mehrtägig, auch wenn sie vor dem Zeitraum
    begann); abwesend **und** eingeteilt zeigt beides mit rotem Rand.
  - **Gäste**-Zeile je Block, Fußzeile **„Noch offen“** (freie Plätze je Termin, gezählt wie in der Matrix). Maus über dem
    Namen bzw. Antippen hebt alle Zeilen der Person hervor. Am Handy dieselbe Tabelle, waagerecht scrollbar, die
    Namensspalte bleibt stehen. Ein Klick in eine Zelle tut noch nichts – Eintragen folgt.
  - **Abwesenheiten nur mit Recht:** „Abwesenheiten verwalten“ (global) oder „Abwesenheiten sehen“ in der Gruppe. Ohne
    Recht sagt der Block „Abwesenheiten nicht sichtbar“, statt leerer Zellen zu zeigen (ChurchTools liefert dann still eine
    leere Liste).
  - **Aussetzer zerstören nichts:** Scheitert eine Gruppe vorübergehend, steht im Block ein Hinweis mit „Nochmal
    versuchen“ (nur diese Gruppe wird neu geholt); der Rest bleibt nutzbar.
  - **Technik:** Rechnung in `shared/dienstplan/personenRaster.ts` (reine Funktionen aus Plan, Mitgliedern,
    Abwesenheiten, Entwürfen – dieselben Regeln wie die Matrix: `planAus`, `decktTermin`, Entwurf-am-Platz), Laden in
    `dienstplaner/src/ladePersonen.ts` (`GET /groups/{id}/members` und `/absences`, je Gruppe einmal, höchstens vier
    gleichzeitig), Farben an einer Stelle (`personenFarben.ts`). `PlanSpalte.ende` kommt aus derselben Regel wie
    `TerminZeile.ende` (`terminEnde`).
  - **Umbenannt:** Der gemerkte Wert `personen` (bisher „Wer wie oft?“) wird beim Lesen zu `werWieOft` übernommen – wer
    „Wer wie oft?“ gemerkt hatte, sieht weiter diese Ansicht. Das neue Raster heißt intern `raster`.

### Neu (Dienstplaner)

- **Plätze-Fach: alle Dienste der Gruppe und „Vorlage übernehmen“.** Der Regler in der Gruppenzeile (Planen, auch am
  Handy) zeigt jetzt **jeden Dienst der Dienstgruppe**, den man am Termin planen darf – auch Dienste, die im gezeigten
  Zeitraum noch nirgends vorkommen (zum Beispiel „Abendmahl“): Sie stehen mit „nicht vorgesehen“ da, „+“ schaltet sie
  ein, „−“ bis 0 aus. Belegte Plätze und Dienste mit Entwürfen bleiben unverändert. Die Matrix bekommt keine
  Leerzeilen; nach dem Schließen lädt sie neu.
  - Oben im Fach steht „Vorlage übernehmen“ (nur Vorlagen des Kalenders des Termins, aus ChurchTools
    `/eventtemplates`): erst die Vorschau („Abendmahl: 0 → 1 · Musik: 3 → 5“, dazu was übersprungen wird und warum),
    dann „Übernehmen“. Die Vorlage **nimmt nur dazu** – nie weniger, nie ein Dienst weg, der Terminname bleibt – und
    wirkt über alle Dienstgruppen, wo man planen darf. Dienste mit Entwürfen am Termin werden übersprungen.
  - Jeder Dienst wird einzeln gespeichert (frisch lesen, schreiben, nachlesen); scheitert einer, laufen die anderen
    weiter, und die Meldung nennt, was geklappt hat und was nicht. Sind die Vorlagen nicht erreichbar, sagt das Fach es
    ruhig, die Plätze lassen sich trotzdem ändern.
  - Technik: Die Rechnung steht in `shared/dienstplan/vorlage.ts`, der Leser der Vorlagen in
    `shared/ct/terminVorlagen.ts`, die Gruppenzugehörigkeit teilen sich Matrix und Fach (`diensteDerGruppe`), „darf
    planen“ kommt für Dienste ohne Matrixzeile aus denselben Funktionen wie in der Matrix (`planbar`, `ganzSichtbar`).

### Intern

- **Anmeldungen: Bedingungen auf gespeicherten Anmeldungen** (Etappe F, Scheibe F1e; noch nicht freigegeben,
  veröffentlicht wird erst nach Etappe F). Entschieden in Klick-Runde 6 (Alwin, 16.11.2026):
  - **Nachprüfung:** Neuer Abschnitt „Bedingungen“ in der Karte „Nachprüfung“. Er meldet, was das Formular verhindert
    hätte – eine gesperrte Antwort („„Bereich“: „Gruppenleiter“ gewählt – nur für Getaufte“) oder eine Antwort auf eine
    Frage, die nicht gezeigt worden wäre. Das entsteht nur durch Eintragen von Hand in ChurchTools; geändert wird nichts.
    Jeder Befund zählt als Hinweis, „Anmeldung öffnen“ springt ins Fenster dieser Anmeldung.
  - **„Person dazu“ (von Hand)** startet mit den Kontakt-Antworten der Anmeldung. Fragen der Person, die auf eine
    Kontakt-Frage schauen, erscheinen wie im Formular und werden gespeichert – bis F1e blieben sie unsichtbar und fielen
    beim Speichern weg. Die Kontakt-Felder selbst werden dabei nicht umgerechnet (`anmeldungAufbauen` mit `nurPerson`),
    eine inzwischen geänderte Kontakt-Antwort lässt „Person dazu“ also nicht scheitern.
  - Neu im Regel-Teil: `shared/anmeldung/antwortenAusListe.ts` – der Rückweg aus ChurchTools in die Antworten des
    Formulars (`antwortenAus`, Spiegel von `ctWert`, gelesen über `antwortText`) und `bedingungsBefunde`, gebaut auf
    `ungueltigeAntworten` (dieselbe Prüfung wie im Formular).
  - Demo (`?demo`, nur zum Entwickeln): Die Lobpreisfreizeit hat jetzt zwei echte Anmeldungen mit Antworten, Personen
    und Personensuche – Familie Beispiel verstößt gegen zwei Bedingungen (Nachprüfung), Tom Muster ist „im Team“
    („Person dazu“ zeigt die Fragen fürs Team).
  - Der Stichtag einer Veranstaltung (fürs Alter) steht in der Veranstaltungsseite an einer Stelle (`stichtagVon`).
  - Anzeige in Tabelle, Druckliste und „Anmeldung ansehen“: nichts zu tun – leere Antworten stehen dort schon als „–“
    bzw. leer, „fehlt“ gibt es nicht.

### Geändert (Anmeldungen)

- **Baukasten: Der Hinweis „Nicht gespeichert“ bleibt nicht mehr stehen.** Wer ein Feld ohne Frage verlässt, sieht
  jetzt, welches Feld es war: „„Gruppe“ nicht gespeichert: Bitte eine Frage eintragen.“ Der Hinweis verschwindet,
  sobald danach etwas anderes gespeichert wird (Design, ein anderes Feld, ein Feld entfernt) oder wenn das Feld selbst
  entfernt wird. Bisher blieb er stehen, bis wieder in ein Feld getippt wurde. Solange das Feld noch gewählt ist,
  bleibt der Hinweis wie bisher.

### Intern

- **„TT.MM.“ an einer Stelle:** `tagMonat` in `shared/ct/datum.ts`. Bisher wurde das Format an acht Stellen von Hand
  gebaut (Zeitraum, Anmeldungen, „zuletzt gespeichert“, Dateiname des Plan-Blatts, Offline-Stand, Abwesenheiten,
  `tagKurz`). Der Dateiname des Termin-Blatts nutzt jetzt `tagPunkt` statt eines eigenen „TT.MM.JJJJ“. Die Ausgaben
  bleiben gleich. Restpunkt aus #845.

### Intern

- **Volle Prüfung nur noch auf GitHub:** `CLAUDE.md` beschreibt unter „Tests & CI“, was vor dem Push lokal geprüft
  wird (nur die geänderten Dateien, das betroffene Teilprojekt und die Textprüfungen) und was allein die CI fährt.
  Die Release-Routine verlangt dafür eine grüne CI auf `main` statt eines vollen lokalen Laufs.

### Intern (alle Apps)

- **Erinnerung für die README-Bilder:** Ein neuer CI-Ablauf (`readme-bilder.yml`) nimmt bei jedem PR, der eine App
  berührt, die Demo-Ansichten als Standbilder auf – mit und ohne den PR – und vergleicht sie mit kleiner Toleranz für
  Kantenglättung. Ändert der PR sichtbar etwas, bekommt er das Label „README-Bilder“; den PR bricht das nie ab.
  `npm run readme-bilder -- --offen` listet vor dem Release die gemergten PRs mit diesem Label seit dem letzten
  Bilder-Stand. In der Release-Routine (`CLAUDE.md`) steht, wann neu aufgenommen wird und was eine neue App braucht.

### Intern (Anmeldungen, Protokolle)

- **Termine eines Kalenders:** Den Pfad `/calendars/appointments?calendar_ids[]=…&from=…&to=…` baut jetzt überall
  `terminPfad` aus `shared/ct/kalenderTermine.ts` – Anmeldungen (Termine im Zeitraum) und Protokolle (Termine mit
  Besprechungsanfrage, Termin nach unklarer Antwort suchen, beim Bearbeiten) bauten ihn bis dahin selbst. Keine
  sichtbare Änderung. Neuer Test für `termineIn` (Anmeldungen) gegen eine nachgebaute Kalenderliste.

### Neu (Organigramm)

- **Personen für alle ohne Leitung** (#915): Gruppen-Admins legen unter „Einstellungen“ fest, was Personen, die nichts
  leiten, höchstens sehen – alle Namen, wie „Rollen“, nur Zahlen oder keine Personen. Gilt für Diagramme, Liste,
  Karten, Präsentation, PDF und Gruppenfenster; Leitungen sehen ihre Gruppen samt Untergruppen voll, Admins alles. Nur
  eine Anzeige-Regel – in ChurchTools sieht jede Person weiter, was ihre Rechte erlauben. Ist die Einstellung gerade
  nicht lesbar, stehen Personen vorsichtshalber ohne Namen da.

### Intern (alle Apps)

- **README als Schaufenster:** oben Symbol, Download-Knopf und ein kurzer Rundgang durch alle vier veröffentlichten
  Apps als Animation, darunter die Apps in einer Tabelle (Zweck, Download, Anleitung) und je App ein eigener Abschnitt
  mit kurzem Video, den wichtigsten Punkten und Download-Link. Alle Bilder und Videos kommen aus den Demo-Modi
  (`docs/bilder/`, nur Beispieldaten). Die lange Funktionsliste der Musik-App steht aufklappbar darunter. Dabei
  korrigiert: Die Erweiterung kann inzwischen auch Abwesenheiten.
- **`npm run readme-bilder`** nimmt alle README-Videos und -Bilder neu auf: startet die nötigen Dev-Server (oder nutzt
  die dieser Arbeitskopie), spielt die Demo-Abläufe mit Playwright ab und baut mit `ffmpeg` die GIFs in `docs/bilder/`.

### Neu (Organigramm)

- **Organigramm: Reiter „Kinder & Jugend“ – Gruppenwechsel der Kinder ansehen** (Bauplan O9-2; nur lesen, Ausnahmen
  setzen kommt mit O9-3).
  - **Wer ihn sieht:** Leitungen der Kindergruppen („Meine Gruppe“), die Bereichsleitung Kinder & Jugend und Admins
    („Übersicht“ mit einer Kachel je Gruppe). Ohne Einrichtung im Speicher der Erweiterung (Kategorie
    „Gruppenwechsel“) gibt es den Reiter nicht.
  - **Je Gruppe:** Ankündigung, Wechseltag und Stichtag; wer wechselt, wer bleibt (auch „bleibt noch ein Jahr“ als
    Ausnahme), wer neu dazukommt. Leitungen sehen neue Kinder erst ab der Ankündigung, die Bereichsleitung schon
    vorher als Vorschau.
  - **Daten pflegen:** Kinder ohne Geburtstag (die wechseln nie von selbst) und, für die Bereichsleitung, wer bis zum
    Stichtag 18 wird.
  - Die **Wechseltage** kommen aus dem Ferienkalender („Schulferien NRW“). Wer ihn nicht sehen darf, bekommt einen
    Hinweis statt leerer Listen – der Kalender muss den Kinder-Leitungen freigegeben sein.

### Intern (Organigramm, Gebetsabend)

- **Organigramm:** `shared/organigramm/gruppenwechselEinrichtung.ts` (Format der Einrichtung, streng geprüft) und
  `gruppenwechselSicht.ts` (wer sieht was, welches Wechseljahr, je Stufe wechseln/bleiben/neu). Personen, die sich
  nicht lesen lassen, gelten als „unbekannt“, nicht als „ohne Geburtstag“; ein vorübergehender Fehler zeigt „Erneut
  versuchen“ statt falscher Listen.
- **Geteilt:** Das Laden je Gruppe (abgemeldet / kein Recht / vorübergehend) steht jetzt einmal in `jeGruppeLaden`
  (Organigramm-Mitglieder und Reiter „Kinder & Jugend“). Die Termin-Abfrage eines Kalenders liegt in
  `shared/ct/kalenderTermine.ts` (vorher im Gebetsabend).

### Intern

- **Anmeldungen: Reiter „Formular | Bedingungen“ im Baukasten** (Etappe F, Scheibe F1d; noch nicht freigegeben,
  veröffentlicht wird erst nach Etappe F). Nach dem abgenommenen Entwurf `f1-bedingungen-nachweise-v1`, Ansicht 1;
  die Reiter stehen über dem Formular (Alwin, 12.11.2026), nicht darin.
  - Der Reiter „Bedingungen“ zeigt alle Regeln als „Wenn … dann zeige …“; gleiche Bedingungen sind zu einer Regel
    zusammengefasst (`regelGruppen`), Antwort-Regeln als „„Leitung“ nur wählbar in …“. Kaputte Regeln stehen rot.
  - „Neue Regel“ mit mehreren Zielen per Häkchen; „Bearbeiten“ ändert die Regel für alle Ziele zugleich, ein
    abgewähltes Ziel verliert sie, „Regel entfernen“ nimmt sie von allen. Als Ziele gehen nur Felder nach allen
    Quellen (`zielKandidaten`), als Quellen nur Fragen vor allen Zielen (`gemeinsameQuellen`) – keine Kreise. Hat ein
    Feld schon eine andere Bedingung, sagt das Fenster vorher, dass sie ersetzt wird.
  - Gespeichert wird weiter je Feld und Antwort, in EINEM Schreiben für alle Ziele (`regelSpeichern` →
    `regelSetzen`), also mit EINEM „Rückgängig“; geprüft am frisch gelesenen Stand (422, wenn sie nicht stimmt).
  - Der gewählte Reiter bleibt je Veranstaltung stehen, auch wenn „Rückgängig“ die Seite neu aufbaut
    (`baukastenBlick.ts`).
  - Das Fenster an einer Frage oder Antwort sagt jetzt, wenn andere Felder dieselbe Bedingung haben („Hier änderst du
    sie nur für diese Frage …“).
  - Zusammengelegt statt kopiert: Der Block „Bedingung“ und „Sonst ausgrauen/ausblenden“ sind dieselben in beiden
    Fenstern (`BedingungBlock`, `DarstellungWahl`), was ein Fenster speichert regelt `bedingungAufbereiten`, „immer
    dabei“ (Name, E-Mail, Datenschutz, Preis) steht an einer Stelle (`kannBedingungTragen` und `kaputteStellen`).

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v0.3.2 gebracht: Planen zählt im Termin-Kopf nur die
  gezeigten Gruppen.

### Neu (Protokolle, S6-3b)

- **Protokoll als PDF teilen** (Entwurf `s6-freigabe-pdf-v1`, Alwin 09./11.11.2026): Oben in jeder Sitzung mit
  Protokoll – beim Lesen und beim Schreiben, für alle, die es lesen dürfen – gibt es **„Teilen / PDF“**. Das Fenster
  „Protokoll teilen“ zeigt die Seiten, dazu „Herunterladen“ und „Teilen“ wie im Dienstplaner. Das PDF hat Kopf mit
  Freigabe-Vermerk, das Protokoll wie beim Lesen und am Ende die Übersicht (Beschlüsse, To-Dos, Termine, nächste
  Sitzung). Ein **Entwurf** trägt „ENTWURF – NOCH NICHT FREIGEGEBEN“ im Kasten, ein blasses „ENTWURF“ auf jeder Seite
  und „ENTWURF“ im Dateinamen. Im Editor kommt auch noch nicht Gespeichertes mit.

### Intern (S6-3b)

- Fenster `protokolle/src/ProtokollTeilenFenster.tsx` auf den gemeinsamen Bausteinen (`PdfKnoepfe`,
  `PdfStandUndVorschau`, `useGebautesPdf`), nachgeladen über `ProtokollTeilen.tsx` (jsPDF und pdf.js erst beim
  Antippen). Anwesenheit und – außerhalb des Editors – Mitglieder werden frisch gelesen; scheitert eins, entsteht das
  PDF trotzdem (Hinweis im PDF, Grund im Log).
- Auf dem Blatt werden Zuständige, die man nicht kennt (Mitgliederliste verborgen), wie in der To-Do-Liste gezählt
  („eine weitere Person“) statt weggelassen – sonst stand „noch niemand“, obwohl jemand zuständig ist.

## [2.39.2] – 2026-11-13

**Überblick.** Musik-App: **Die Reiter oben am iPad sind wieder zu sehen und scharf** – in der installierten App
standen sie seit v2.38.0 unter der Statusleiste und im milchigen Band von iPadOS. Intern ist das Lied-Blatt weiter
aufgeteilt (#918). Aus dem anderen Teil des Repos (eigene Erweiterungen): Organigramm („Anfangen bei“ jede Gruppe,
„Welche Rollen“, Kern für den Gruppenwechsel), Protokolle S6-1 bis S6-3a (Freigeben, Bescheid geben, PDF), Dienstplaner
v0.3.1 (von der Startseite direkt hin) und L1/L2, Anmeldungen F1a–F1c (Bedingungen, noch nicht veröffentlicht).

### Behoben (Musik-App)

- **Reiter oben am iPad wieder zu sehen und scharf** (#931, #932): In der installierten App vom NAS standen die Reiter
  (Termine · Lieder · Abwesenheiten · Mehr) seit „Reiter am iPad oben“ unter Uhr und Akku der Statusleiste und im
  milchigen Band, das iPadOS inzwischen wie das iPhone oben über die App legt. Die Leiste reicht jetzt bis unter das
  Band (Safe-Area + 36 px, wie die Köpfe am iPhone), der Inhalt darunter beginnt direkt unter den Reitern. In
  ChurchTools ändert sich nichts (dort steht die Leiste von ChurchTools darüber).

### Neu (Organigramm)

- **Welche Rollen** (#915): Neben „Personen“ lässt sich je Rolle ein Häkchen setzen, benannt wie in ChurchTools, dazu
  „Alle“ und „Nur Leitung“. Abgewählte Rollen fehlen in Diagrammen, Liste, Präsentation (Kästchen und Personenlisten)
  und PDF; darunter steht klein, was ausgeblendet ist. Die Zahlen zählen weiter alle. Das Gerät merkt sich die Wahl.

### Intern

- **Lied-Blatt: Datei-Fenster, Seiten-Schlüssel und Teilen-PDF herausgelöst** (#845, Schritt 4, Scheibe 4e):
  `DateiFenster` (Dateien des Arrangements mit SongSelect-Rückfrage, Löschen, Umbenennen und Upload-Warnung),
  `useSeitenSchluessel` (Anmerkungs-, Zoom- und „Notizen von …“-Schlüssel je Seite) und `liedPdfBauen` (das aktive Lied
  als PDF zum Teilen) stehen jetzt in eigenen Dateien. Unverändert übernommen; `ChordChart.tsx` hat statt 1.063 noch
  896 Zeilen. Neue Tests für alle drei Teile – vorher war diese Verdrahtung ungetestet (16 Teile, 2 über E2E bewacht).

### Neu (Organigramm)

- **„Anfangen bei“ jede Gruppe, mit Suche** (#915, Scheibe A). Bisher ging die Auswahl nur bis zu den Bereichen; jetzt
  steht jede Gruppe darin, nach Ebene eingerückt wie im Baum – z. B. nur das Café-Team oder nur die Technik samt
  Untergruppen. Oben ein Suchfeld: Treffer mit ihren Obergruppen darunter, Pfeiltasten und Enter am Laptop; am Handy
  öffnet sich die Tastatur nicht von selbst. Dieselbe Auswahl gilt für den **Ausschnitt** der PDF. Eine Gruppe mit
  zwei Obergruppen steht einmal; was für alle ausgeblendet ist, fehlt.

### Intern (CI)

- Jeder CI-, Staging- und Release-Job hat ein Zeitlimit (10–30 Minuten, je nach üblicher Dauer; e2e 20). Am 11.11.2026
  hing die Installation der Testbrowser sechs Stunden lang, weil der Ubuntu-Paketserver nicht erreichbar war; jetzt
  scheitert ein hängender Job schnell und kann neu gestartet werden. Die Erweiterungs-Releases erben die Grenze aus
  `erweiterung-release.yml`.

### Behoben (Organigramm)

- **Das „−“ im runden Klapp-Schalter sitzt jetzt genau in der Mitte.** Es war ein Schriftzeichen, das Lato auf
  ihre Rechenachse setzt – sichtbar unter der Kreismitte. Jetzt ist es ein Strich durch die Mitte (Diagramm und
  Präsentation; die Zahlen im zugeklappten Schalter waren schon mittig).

### Intern

- **Anmeldungen: Bedingungen im Baukasten einstellen** (Etappe F, Scheibe F1c; noch nicht freigegeben, veröffentlicht
  wird erst nach Etappe F). Nach dem abgenommenen Entwurf `f1-bedingungen-nachweise-v1`, Ansicht 1:
  - An jeder Frage der Knopf „Nur zeigen, wenn …“ / „Bedingung ändern“, an jeder Antwort ein Pfeil für „nur wählbar,
    wenn …“ (auch bei Ja/Nein). Beide öffnen ein Fenster: beliebig viele Bedingungen, „eine reicht / alle müssen“, bei
    Antworten „ausgrauen mit Hinweis“ oder „ausblenden“. „Speichern“ speichert sofort. Als Quelle bietet das Fenster
    nur Fragen davor an (`moeglicheQuellen`).
  - Unter jedem Feld steht, wann es erscheint und welche Antworten nur unter Bedingung wählbar sind; links eine blaue
    Linie. Was an einer Bedingung nicht stimmt, steht rot darunter.
  - Freiwilliger **Kurzname** für Fragen, auf die eine Bedingung schaut (Alwin, 12.11.2026) – grau vorbelegt mit der
    automatischen Kürzung.
  - **Bedingungen ziehen mit:** Wird eine Antwort umbenannt, ziehen die Bedingungen darauf und daran mit. Wird eine
    Antwort oder Frage entfernt oder ausgeschaltet, fällt die Bedingung mit weg (Alwin, 12.11.2026), und die Meldung
    nennt die betroffene Frage; „Rückgängig“ holt alles zurück. Dasselbe beim Ausschalten des Geburtsdatums (`mitWer`)
    und beim Wechsel des Fragetyps. Bis F1c hätte so eine Änderung jedes weitere Speichern blockiert
    (`bedingungFehler`).
  - **Verschieben gesperrt,** wenn danach eine Quelle hinter ihrer Bedingung stünde (Alwin, 12.11.2026): „„Taufe“ muss
    vor „Bereich“ bleiben – dort ist sie Bedingung.“ – im Baukasten und beim Speichern (`feldEinordnen` → 409).
  - Die Feldgrenze je Teil (`FELDER_MAX` = 60) steht in der Leiste; ist ein Teil voll, kommt kein Baustein mehr hinein.
  - Neu im Regel-Baustein (`shared/anmeldung/bedingungen.ts`): `kaputteStellen` (die EINE Prüfung hinter
    `bedingungFehler`), `bedingungenUmbenennen`, `bedingungenAufraeumen`, `bedingungenNachziehen`, `verschiebenSperre`,
    `weggefallenText`, `istQuelle`, `bedingungSatz`, `umbenannteAntworten`.
  - Nebenbei behoben: Wurde ein Feld gesichert und im selben Klick verschoben, las der zweite Schritt den Stand vom
    letzten Zeichnen – die eben getippte Änderung fehlte kurz in der Anzeige (`setLokalF` im Baukasten).

### Behoben (Dienstplaner)

- **Planen zählt im Termin-Kopf nur die gezeigten Gruppen.** „N frei“, der Füllbalken und am Handy die Datumszettel
  zählten bisher immer alle Gruppen eines Termins – auch wenn nur eine Gruppe gezeigt wurde. Wer von der Startseite
  „Programm · 3 Plätze frei“ kam, sah an einem Gottesdienst „12 frei“, obwohl Programm dort nur einen Platz frei hatte.
  Jetzt zählen sie wie die Gruppenzeilen; hat keine gezeigte Gruppe an einem Termin einen Dienst, steht dort „—“.
- **Der Hinweis „Nur … · nächste 6 Wochen“ ist blau** – er war versehentlich rot wie eine Warnung.

### Intern

- Wächter `ui/design/extendReihenfolge.test.ts`: Eine Klasse mit `@extend` darf ihre eigenen Angaben nicht an die
  erweiterte Regel verlieren (Sass hängt sie dort an – steht die Klasse davor, gewinnt die andere). Geprüft am
  übersetzten CSS aller Apps.

### Behoben (Protokolle)

- **Termin mit unmöglichem Datum:** Editor und Lese-Ansicht zeigten bei einem Termin auch ein Datum wie den 30.02.,
  das die Bereiche unten schon verwarfen. Jetzt gilt überall dieselbe Regel (`terminDatum`) – ein ungültiges Datum
  erscheint nirgends.

### Intern (S6-3a)

- **Das Protokoll als PDF – Satz** (Bauplan S6-3a, noch ohne Knopf; der kommt mit S6-3b): Regel
  `shared/protokolle/protokollBlatt.ts` (Kopf mit Freigabe-Vermerk, das Protokoll wie in der Lese-Ansicht, Übersicht
  Beschlüsse · To-Dos · Termine · Nächste Sitzung; To-Dos mit Wer und Bis ohne Status, bei „Offene To-Dos von früher“
  die seit der letzten Sitzung erledigten ausgeschrieben – Alwin 12.11.2026), gezeichnet in `ui/teilen/protokollPdf.ts`
  auf dem gemeinsamen `PdfSatz` (Zeile für Zeile über die Seite, Überschriften nie allein unten, Tabellen mit
  verbundenen Zellen).
- `PdfSatz` und `Lauf` können jetzt auch kursiv, unterstrichen, durchgestrichen, Code, Schrift- und Hintergrundfarbe
  und Links (Termin- und Plan-Blatt unverändert). Kursive Lato (`Lato-Italic.ttf`, `Lato-BoldItalic.ttf`, unverändert
  aus google/fonts, Alwin 12.11.2026) in eigenem Modul `pdfSchriftKursiv.ts` – nur das Protokoll-PDF lädt sie.
- Eine Regel statt Kopien: `zustaendigeNamen` (Editor, feste Punkte, PDF), `terminDatum` (Ableitung, Editor,
  Lese-Ansicht, PDF), `wannLang` jetzt in `@shared/ct/zeit`, `zurueckText` (Seite und PDF). Der Textmarker auf Papier
  (`MARKIERT_PAPIER`) wird im Test aus `--markiert` nachgerechnet.

### Neu (Protokolle, S6-2)

- **In der Gruppe Bescheid geben** (Entwurf `s6-freigabe-pdf-v1`, Alwin 09./11.11.2026): Beim Freigeben gibt es das
  Häkchen „In der Gruppe Bescheid geben“ (vorbelegt an, mit Vorschau) – nur, wo man in ChurchTools Beiträge schreiben
  darf. Dann entsteht ein Beitrag in der Gruppe „Protokoll vom … ist freigegeben“ mit dem Link **„Protokoll öffnen“**.
  Klappt der Beitrag nicht, ist das Protokoll trotzdem frei („Nochmal versuchen“); ist unklar, ob er schon da ist,
  bittet das Fenster, in der Gruppe nachzusehen, statt ihn doppelt zu schicken.
- **Direkt zu einer Sitzung:** `#/sitzungen/<Gruppe>/<Sitzung>` öffnet die Protokolle gleich bei dieser Sitzung.

### Intern (S6-2)

- Gemessen 11.11.2026: `GET /post/groups` listet die Gruppen, in denen man schreiben darf (`type: 'postPossible'`);
  `POST /posts` (Markdown, Absatz = Leerzeile) → ID → nachgelesen.
- Regel `shared/protokolle/beitrag.ts` (Text, Markdown-sicherer Titel, Gruppen aus `/post/groups`); Schreiben
  `protokolle/src/beitragSchreiben.ts` mit `abgelehnt` aus `planen.ts` (abgelehnt → wiederholbar, unklar → `Unklar`,
  angelegt → der nächste Versuch liest nur nach).
- Das Freigabe-Fenster arbeitet die Folgeschritte (Treffen, Beitrag) einzeln ab; „Nochmal versuchen“ wiederholt nur,
  was gescheitert ist und sich gefahrlos wiederholen lässt.
- Den Listenschlüssel einer Sitzung mit Protokoll (`p:<Sitzung>`) bilden jetzt alle Stellen über `protokollSchluessel`
  (vorher fünfmal von Hand).

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v0.3.1 gebracht: von der Startseite direkt in Planen (nur
  die angetippte Gruppe, nächste 6 Wochen) und per Datum oder Titel direkt zum Termin.

### Intern

- **Release-Titel der Musik-App mit App-Namen:** Der Release-Schritt setzt den Titel „Musik-App vX.Y.Z“ statt nur des
  Tags – wie „Dienstplaner v0.3.0“ bei den Erweiterungen. Der Update-Hinweis liest weiter nur Tag und Link.

### Intern

- **Anmeldungen: Bedingungen wirken im Formular** (Etappe F, Scheibe F1b; einstellen lassen sie sich erst mit F1c).
  Das öffentliche Formular, die Vorschau und die Anmeldung von Hand wenden die Bedingungen aus
  `shared/anmeldung/bedingungen.ts` an – über EINE Stelle, `ui/anmeldeformular/useBedingungen.ts`.
  - Fragen mit Bedingung erscheinen erst, wenn sie zutrifft – beim Kontakt und je Person einzeln. Pflicht gilt nur,
    solange die Frage zu sehen ist.
  - Antworten mit Bedingung sind ausgegraut mit Grund („Gruppenleiter (nur für Getaufte)“) oder fehlen ganz – bei
    Ja/Nein, Auswahl, Auswahlliste und Mehrfachauswahl.
  - Wird eine gewählte Antwort ungültig, wird die Wahl sofort gelöst, und die Frage sagt warum („… ist nur für Getaufte
    möglich – bitte neu wählen.“). Der Hinweis bleibt, bis man an dieser Frage neu wählt.
  - Eine ausgeblendete Frage behält ihren Wert, solange man ausfüllt. Nach ChurchTools kommt sie nicht:
    `anmeldungAufbauen` leert vor dem Senden (`leeren`). Weil das Formular und „Von Hand“ beide durch diese Stelle
    gehen, gilt das für beide.
  - Der Betrag rechnet mit einem ausgeblendeten Geburtsdatum nicht (`buchungAus`) – angezeigt wie gespeichert.
  - Im Baukasten bleibt alles sichtbar und wählbar.
  - Neu im Regel-Baustein: `loesen` (nur ungültige Wahl lösen, `leeren` baut darauf auf) und `antwortZustand`.

### Neu (Protokolle, S6-1)

- **Protokoll freigeben** (Entwurf `s6-freigabe-pdf-v1`, Alwin 09./11.11.2026): Im Editor oben „Freigeben“ (nur die
  Leitung). Das Fenster zeigt **Hinweise, ohne zu zwingen** – offene Anwesenheit („geprüft?“), To-Dos ohne Zuständigen,
  offene Vorschläge – mit „Ansehen“ (springt an die Stelle) und einer Zusammenfassung.
- **Freigeben** speichert, hält die festen Punkte fest, macht das Protokoll fest und **schließt das Gruppentreffen** in
  ChurchTools ab (Kommentar und Gäste bleiben erhalten). Scheitert nur das Abschließen, ist das Protokoll trotzdem frei
  – „Nochmal versuchen“. To-Dos bleiben abhakbar. Oben steht danach **„freigegeben am … von …“**.
- **Freigabe zurücknehmen** (nur die Leitung, mit Rückfrage): wieder Entwurf, die festen Punkte zeigen wieder den
  aktuellen Stand; über dem Protokoll „Freigabe zurückgenommen am … von … – vorher freigegeben am … von …“. Das
  Gruppentreffen bleibt abgeschlossen.

### Intern (S6-1)

- Gemessen 11.11.2026 (`messung-s6-0-2026-11-11.md`): Abschließen braucht `startDate`, ein schlankes `PUT` leert
  Kommentar und Gäste → ganz lesen, alles zurück. Ein Baustein `treffenAendern` für Verschieben (K2b) und Abschließen.
- Regel `shared/protokolle/freigabe.ts` (Hinweise aus `ableiten`, Kopf frei/zurück, Verlauf mit Namen im Kopf,
  Vermerk); `festhaltenFuerFreigabe` und `festePunkteLoesen` in `festePunkte.ts` – die Freigabe markiert ihr
  „Letztes Protokoll“, eine bewusste Wahl (K3b-2) bleibt beim Zurücknehmen.
- Speichern in Bausteine geteilt (`teileSichern`, `alteTeileWeg`); Freigeben und Zurücknehmen nutzen dieselbe
  Reihenfolge (neue Teile → nachlesen → Kopf → nachlesen → alte weg). Der To-Do-Abgleich ist eine Funktion für Speichern
  und Freigeben.
- Der Test-Nachbau verhält sich beim Treffen wie gemessen (Pflicht `startDate`, leert Gäste, abgeschlossen = gesperrt).

### Intern (Organigramm)

- **Gruppenwechsel der Kinder – Kern ohne Oberfläche** (Bauplan O9-1): `shared/organigramm/gruppenwechsel.ts` rechnet
  aus dem Ferienkalender die Wechseltage (erster Montag nach den Sommerferien, Ankündigung 8 Wochen vorher, Aufnahme 14
  Tage), sagt voraus, wer wechselt, und baut die Regeln für Wechsel-Gruppe, neue und alte Gruppe, die Aufräum-Routine
  und die drei Leiter-Rechte am Typ „Gruppenwechsel“. Einstellbar für andere Gemeinden (Stufen, Stichtag, Fristen,
  Ferienkalender); `einstellungFehler` fängt Werte ab, mit denen die Regeln stillschweigend falsch wären. Die Tests
  werten die erzeugten Regeln mit einem kleinen Nachbau der ChurchTools-Auswertung aus und vergleichen mit der Vorschau.
- `alterAm` liegt jetzt in `shared/ct/datum.ts` (vorher `shared/anmeldung/formular.ts`), daneben neu `vorJahren` – „Stichtag
  minus N Jahre“ stand im Anmeldeformular (Musterdaten) schon einmal von Hand und nutzt es jetzt mit. Der Typ
  `RoutinenSchritt` liegt in `shared/ct/routinen.ts` (vorher `shared/anmeldung/ablaeufe.ts`, neu mit Warten nach Dauer).
  Die alten Stellen reichen weiter, die Anmeldungen ändern sich nicht.

### Intern

- **Anmeldungen: Bedingungen im Formular – der Regel-Baustein** (Etappe F, Scheibe F1a; noch ohne Oberfläche).
  Neue Datei `shared/anmeldung/bedingungen.ts` als die EINE Stelle für „Nur zeigen, wenn …“. Fragen und einzelne
  Antworten können eine Bedingung bekommen (`bed`, `antwortBed`; Antwort sonst ausgegraut mit Hinweis oder
  ausgeblendet). Dazu ein freiwilliger Kurzname (`kurz`).
  - Vergleiche: ist, ist nicht, enthält, enthält nicht, ausgefüllt, leer; mit „eine reicht / alle müssen“.
  - Quellen nur davor; eine Frage je Person darf auch auf Kontakt-Fragen schauen. Ausgeblendete oder ausgeschaltete
    Quellen zählen als nicht erfüllt.
  - Pflicht gilt nur, solange die Frage zu sehen ist (`pruefeAntworten`). `leeren` löst ungültige Antworten und leert
    Ausgeblendetes, auch über mehrere Stufen. `bedingungFehler` verhindert das Speichern kaputter Bedingungen
    (`pruefeFormular`).
  - Höchstzahl der Felder je Teil von 30 auf 60 (`FELDER_MAX`): Die AC-Mitarbeiter-Anmeldung braucht rund 37. Ein
    Test belegt, dass sie samt Bedingungen in die 5.000 Zeichen passt.
  - „Ja/Nein“ (`wahlAntworten`) und die Antwort-Länge (`ANTWORT_MAX`) stehen jetzt an einer Stelle statt an zwei.
  - Ein älteres Formular-Paket liest die Bedingungen nicht. Paket und Erweiterung deshalb zusammen hochladen.

### Neu (Dienstplaner)

- **Von der Startseite direkt hin.** Eine Gruppe in der Karte „Planen“ öffnet Planen mit **nur dieser Gruppe** und den
  **nächsten 6 Wochen** – genau den Terminen, deren freie Plätze die Karte zählt. Oben steht, dass es nur für diesen
  Besuch gilt; „Gewohnte Ansicht“ führt zurück zum eigenen Filter, der dabei unverändert bleibt. Aus einem Termin geht
  „zurück“ wieder in diesen Besuch.
- **Datum und Titel öffnen den Termin.** Auf der Startseite („Als Nächstes“, „Deine nächsten Dienste“, „Für dich offen“)
  und in Planen am Handy führen Datumskachel und Titel direkt in die Termin-Ansicht, in der Tabelle auch die Kachel im
  Spaltenkopf.

### Intern

- **Anmeldeformular: Absenden und freie Plätze als Hooks** (#845, Schritt 4, Scheibe 4d-2): `useAbsenden` prüft,
  schützt gegen Spam (Honigtopf, Mindest-Ausfüllzeit), schickt ab oder zeigt in der Vorschau, was herauskäme, und
  schickt bei „Noch einmal“ nur die Offenen mit derselben Anmelde-Nr.; `usePlaetze` fragt beim Hinzufügen einer Person
  die freien Plätze frisch nach. Unverändert übernommen (`ui/anmeldeformular/useAbsenden.ts`, dazu der Typ
  `Abschicken`); `AnmeldeFormular.tsx` hat statt 627 noch 537 Zeilen (vor Schritt 4: 1.113) → fertig aufgeteilt. Neue
  Tests: im Baukasten keine Person dazu, kein doppeltes Nachfragen, Fehler bei „Noch einmal“, Mail im Vorschau-Ergebnis.

### Intern

- **Anmeldeformular in Dateien geteilt** (#845, Schritt 4, Scheibe 4d-1): `FeldEingabe` (ein Feld, wie Gäste es sehen,
  mit Pflicht-Stern), `FormularRahmen` (Gestaltung, Kopf mit Logo und Titelbild, Symbole; dazu der Typ `Ansicht`) und
  `Ergebnis` (die Seite nach dem Abschicken, `FormularErgebnis.tsx`) stehen jetzt in eigenen Dateien unter
  `ui/anmeldeformular/`. Nur verschoben; `AnmeldeFormular.tsx` hat statt 1.113 noch 627 Zeilen. Neue Tests:
  Pflicht-Stern und „(freiwillig)“ an der Beschriftung, Symbole in den Fakten oben.

### Intern

- **Anmeldungen: die Fenster des Reiters als Hook** (#845, Schritt 4, Scheibe 4c-3): `useFenster` führt, welches Fenster
  offen ist – die Anmeldung (mit Rückfrage und der letzten Änderung samt „Rückgängig“), „Von Hand“, Zurückholen,
  Rundmail und Druckliste – und welche Anmeldung im Fenster steht, auch wenn sie nach einer Absage aus der Liste fiel.
  Unverändert übernommen; `AnmeldungenReiter.tsx` hat statt 710 noch 673 Zeilen (vor Schritt 4: 1.193) → fertig
  aufgeteilt. Neue Tests (`useFenster.test.ts`): Zurück aus „Person dazu“, Fenster bleibt nur mit „Rückgängig“,
  „fertig“ ohne alte Rückfrage, Rundmail erst mit Liste und genau einmal.

## [2.39.1] – 2026-11-09

**Überblick.** Musik-App: **„Darunter einfügen“** im Punkt-Fenster öffnet am Rechner und iPad ein kleines Menü am
Knopf statt eines Blatts über die ganze Breite (am Handy bleibt das Blatt). Aus dem anderen Teil des Repos (eigene
Erweiterungen): Dienstplaner v0.2.0 (Liedauswahl im Ablauf) und v0.3.0 (Einteilen und Senden direkt in der
Termin-Ansicht, Filter nach Kalender), Protokolle S5-4 (Punkte vorschlagen), Gebetsabend v0.1.0; dazu die Aufräum-Scheiben
von #845 (`useLaden` überall, „Planen“ und Baukasten in Hooks).

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v0.3.0 gebracht: Einteilen und Senden in der Termin-Ansicht,
  Filter nach Kalender in „Dienste“ und „Planen“.

### Neu (Dienstplaner)

- **Einteilen und senden direkt in der Termin-Ansicht.** Wer einen Dienst planen darf, tippt dort einen freien Platz an
  („Wer kann?“), zieht Einteilungen zurück oder ersetzt sie, öffnet Entwürfe und nutzt den Zauberstab je Gruppe – mit
  denselben Fenstern wie in „Planen“. Unten erscheint „Ansehen und senden“ für **nur diesen Termin**; liegen an anderen
  Terminen noch Entwürfe, sagt das Senden-Fenster, dass sie unter „Planen“ gesendet werden. So lässt sich ein einzelner
  Gottesdienst ganz in seiner Ansicht einteilen.

### Intern (Dienstplaner)

- Das Einteilen (Fenster, Leiste, Zauberstab, Entwurfs-Regeln) steht jetzt in `useEinteilen` statt in `Planen.tsx`, die
  Knopf-Regel der Plätze einmal in `EinteilPlaetze` (vorher zweimal in `PlanAnsicht`). Die Entwurfs-Attrappe der Tests
  liegt in `entwurfAnschluss.testutil.ts`.

### Neu (Dienstplaner)

- **Filter nach Kalender.** Unter „Dienste“ und in „Planen“ steht im Filter oben ein Abschnitt „Kalender“ – angehakt
  heißt gezeigt, gemerkt auf dem Gerät. Umbenannte Termine (z. B. „Ostergottesdienst“) bleiben so in der Auswahl,
  solange sie im richtigen Kalender liegen. „Veranstaltungen“ bietet dann nur noch Termine aus den angehakten
  Kalendern an; ＋ beim Zeitraum zählt ausgeblendete Kalender nicht mit. Gibt es nur einen Kalender, fehlt der
  Abschnitt.

### Intern (Musik-App + Dienstplaner)

- Die Kalender-Regeln des Termin-Filters (sichtbar?, welche Kalender im Menü, gemerkte IDs prüfen) stehen jetzt einmal
  in `shared/ct/kalenderFilter.ts`; die Terminliste der Musik-App nutzt sie mit, statt eigener Kopien.

### Intern

- **Anmeldungen: was die Liste zeigt, als reine Funktion** (#845, Schritt 4, Scheibe 4c-2): `listenAnsicht` rechnet je
  Reiter die Zeilen (je Anmeldung oder je Person; gesucht, sortiert, Angeheftetes zuerst), die Absagen (neueste zuerst),
  die Wartenden nach Warteplatz und die Zahlen an den Reitern. Unverändert übernommen; `AnmeldungenReiter.tsx` hat
  statt 760 noch 710 Zeilen. Neue Tests (`listenAnsicht.test.ts`, mit den Erzeugern der Liste): Warteplatz statt
  Anmeldetag, neueste Absage zuerst, „je Person · Zahlung offen“, Angeheftetes je Person.

### Geändert (Musik-App + Dienstplaner)

- **„Darunter einfügen“ am Rechner und iPad als kleines Menü direkt am Knopf.** Im Punkt-Fenster klappten „Programmpunkt
  / Lied / Überschrift hinzufügen“ bisher auch auf großen Bildschirmen als Blatt von unten über die ganze Breite auf –
  jetzt wie das Plus an einer Zeile ein Menü über dem Knopf. Am Handy bleibt das Blatt von unten wie in ChurchTools.

### Intern

- **Anmeldungen: das Fenster einer Anmeldung in eigener Datei** (#845, Schritt 4, Scheibe 4c-1): `AnmeldungAnsehen`
  (Antworten, Zahlungen, Nachrücken, Absagen, „Rückgängig“ im Fenster) steht jetzt in `AnmeldungAnsehen.tsx`; die
  Texte, die Liste und Fenster teilen (`kurz`, `ganzerName`, `absageText`), in `anmeldungText.ts`. Nur verschoben;
  `AnmeldungenReiter.tsx` hat statt 1.193 noch 760 Zeilen. Neuer Test: im Fenster je Person Platz oder Warteliste, Link
  zur Person in ChurchTools, Abgesagte mit Grund.

### Intern

- **Baukasten: Feld-Entwurf und Design-Speichern als Hooks** (#845, Schritt 4, Scheibe 4b-2): `useFeldEntwurf` trägt,
  welches Feld gewählt ist, was daran geändert wird und wann es gespeichert wird (nach einer Pause beim Tippen, beim
  Wechsel, beim Verlassen), den Fragetyp und was ChurchTools zu den Antworten weiß; `useDesignEntwurf` speichert das
  Design nach einer kurzen Pause. Unverändert übernommen; `Baukasten.tsx` hat statt 874 noch rund 710 Zeilen (vor
  Schritt 4: 1.109). Neue Tests: Leerzeichen am Rand, Speichern beim Verlassen (Feld und Design einzeln), ein gewähltes
  Vorlagen-Feld entfernen, Zwischenstand bei wartendem Design, Textfeld → Auswahl mit zwei Antworten.

### Intern

- **Baukasten: Ziehen und Ablegen als Hook, Knöpfe am Feld als Baustein** (#845, Schritt 4, Scheibe 4b-1): `useZiehen`
  trägt, was beim Ziehen geschieht – die Lücke unter dem Mauszeiger (gerechnet an den Plätzen vom Start), das Gleiten
  der Felder, das Mitscrollen am Rand, das Ausblenden des gezogenen Felds erst nach dem Start und das Ablegen „ganz
  unten“ vor Preis und Datenschutz. `FeldWerkzeug` sind die Knöpfe hoch, runter, kopieren und entfernen. Unverändert
  übernommen; `Baukasten.tsx` hat statt 1.109 noch rund 875 Zeilen. Neue Tests: Abbrechen des Ziehens, Gleiten,
  gesperrte Pfeile am Rand, „nach unten“ ans Ende und Kopieren.

### Intern

- **„Planen“: Zeitraum und Fenster als Hook** (#845, Schritt 4, Scheibe 4a-3): `usePlanZeitraum` trägt, welcher
  Zeitraum gilt (je Unteransicht), was dafür geladen ist (leise bei ＋ und nach dem Senden), welcher Ausschnitt zu
  sehen ist (‹ ›, Nachladen am Ende von „ab heute“) und was der Zeitraum-Knopf dazu sagt. Unverändert übernommen;
  `Planen.tsx` hat statt 909 noch rund 790 Zeilen (vor Schritt 4: 2.010). Neuer Test: Am Handy zählt der Zeitraum-Knopf
  alle geladenen Termine – dieselben teilt „Plan teilen“.

### Neu (Protokolle, S5-4)

- **Punkte vorschlagen** (Entwurf `s5-4-vorschlaege-v1`, Alwin 06.11.2026): Im Reiter „Sitzungen“ steht bei „Kommend“
  **„Punkt vorschlagen“** – für alle in der Gruppe. Man wählt die Sitzung (vorbelegt die nächste), ein Thema und
  freiwillig ein, zwei Sätze. Ist noch keine Sitzung festgelegt, gilt er **„für die nächste Sitzung“** und rutscht von
  selbst dorthin, sobald die Leitung eine festlegt.
- **Karte „Vorschläge“** unter „Kommend“: alle Vorschläge der Gruppe, nach Sitzung geordnet, mit Stand (offen,
  übernommen, im Protokoll, abgelehnt mit Begründung); in der Sitzungszeile steht „2 Vorschläge“. Eigene, offene
  Vorschläge lassen sich **ändern und zurückziehen**.
- **Gruppe „Vorschlagen“:** Die Leitung sieht beim Schreiben oben **„Vorschläge · n“** mit **Übernehmen** (der Punkt
  kommt vor „Verschiedenes“, sonst ans Ende), **Nächstes Mal** (zur Sitzung danach) und **Ablehnen** (Begründung
  freiwillig). Übernehmen geht auch schon in der Karte – eingefügt wird dann beim Öffnen des Protokolls.
- **Gruppe „Direkt eintragen“:** Beim Öffnen des Protokolls stehen die Vorschläge schon als Punkte vor „Verschiedenes“;
  ein Hinweis sagt es. Die Leitung ändert, verschiebt oder löscht sie wie jeden Punkt.
- Unter einem übernommenen Punkt steht kursiv **„vorgeschlagen von …“** – auch beim Lesen und später im PDF; die
  Leitung kann es wie jeden Text ändern.

### Intern (S5-4)

- Regel `shared/protokolle/vorschlaege.ts` (Ziel einer Sitzung über `gehoertZu`, Weiterrutschen, Karte, Einfügestelle);
  ein Wert je Vorschlag in „Mitarbeit“ (`art: 'vorschlag'`), nie hart gelöscht.
- Im Protokoll trägt der Punkt die Block-ID `vorschlag-<ID>`: Erst wird eingefügt und **gespeichert**, dann „im
  Protokoll“ vermerkt – scheitert das Vermerken, erkennt das nächste Öffnen den Punkt und fügt ihn nicht doppelt ein.
- Ein Weg für alle Werte in „Mitarbeit“: `protokolle/src/mitarbeitWerte.ts` (frisch lesen, anwenden, schreiben,
  nachlesen) – To-Dos und Vorschläge nutzen ihn; Sitzungsliste und Editor lesen „Mitarbeit“ einmal für beides.
- Neues Symbol `idee` (Glühbirne) in `ui/icons`.

### Intern

- **„Planen“: Entwürfe aus der Komponente gezogen** (#845, Schritt 4, Scheibe 4a-2): Die Regeln – Entwurf am Platz,
  alte Entwürfe und Entwürfe ohne Platz, Senden-Liste, Zauberstab-Zeilen, Plätze-Fach – sind reine Funktionen in
  `planEntwuerfe.ts`; Laden, Übernehmen, Speichern und die Nachfrage zu Terminen außerhalb des Zeitraums stehen im
  Hook `useEntwuerfe`. Unverändert übernommen; `Planen.tsx` hat statt 1.154 noch rund 910 Zeilen. Als Nächstes 4a-3:
  der Zeitraum als Hook.

### Doku (Dienstplaner)

- Anleitung `docs/betrieb/DIENSTPLANER.md` auf den Stand v0.2.0 gebracht: Liedauswahl im Punkt-Fenster samt der
  Rechte, die sie braucht.

### Intern

- **„Planen“ im Dienstplaner in Dateien geteilt** (#845, Schritt 4, Scheibe 4a-1): Die Teile, die schon eigene
  Komponenten waren, stehen jetzt in eigenen Dateien – `Terminleiste.tsx`, `PlanAnsicht.tsx` (Tabelle, Handy,
  Gruppenknöpfe), `WerWieOft.tsx`, `PlanPlaetze.tsx` (Plätze, auch für die Termin-Ansicht), `useBisUnten.ts` und
  `planSicht.ts` (gemeinsame Typen und Regeln wie `darfPlanen`, `freierPlatz`). Rein verschoben, nichts verändert:
  `Planen.tsx` hat statt 2.010 noch rund 1.150 Zeilen. Als Nächstes zieht 4a-2 Zustand und Abläufe aus der
  Komponente `Planen` in Hooks.

### Neu (Dienstplaner)

- **Lieder im Ablauf wählen, lösen und neu anlegen – wie in der Musik-App.** Im Punkt-Fenster öffnet die Zeile „Lied“
  die Liedauswahl: anderes Lied wählen (mit Suche, Häufigkeit und Zuletzt), „Verknüpfung aufheben“, „Neues Lied“ samt
  SongSelect und Notenblatt-Editor. Geschrieben wird erst mit „Speichern“. Wer keine Lieder sehen darf, sieht wie
  bisher die Lied-Ansicht. Das Fenster wird erst beim Öffnen geladen, der Start bleibt leicht.

### Geändert (Dienstplaner)

- **Planen mit gewähltem Zeitraum:** Scheitert das Nachladen bei ＋ oder nach dem Senden, bleibt die Matrix stehen –
  darüber steht der Fehler mit „Erneut versuchen“, wie schon bei „ab heute“ (Alwin, 06.11.2026). Vorher ersetzte der
  Fehler die ganze Matrix. „Erneut versuchen“ lädt leise, ohne „Termine werden geladen …“.

### Intern

- **`useLaden` im Dienstplaner, Teil 2** (#845, Scheibe 3e-2): der Zeitraum in „Planen“ und die Nachfrage zu Terminen
  außerhalb des Zeitraums (alte Entwürfe) laden über den gemeinsamen Hook. Damit gibt es in keiner Erweiterung mehr
  einen Ladeblock von Hand; der Wächter gilt jetzt auch für den Dienstplaner. Neu im Hook: Mit `behalten` steht ein
  gescheitertes Neuladen als `neuFehler` neben den behaltenen Daten, und `behalten` darf eine Prüfung auf die alten Daten
  sein (nur passende bleiben stehen).
- Neue Tests: ＋ scheitert → Matrix bleibt, Fehler darüber, „Erneut versuchen“ lädt leise; Termine, die in zwei Runden
  bekannt werden, bleiben bekannt (kein Hin und Her beim Nachfragen).

### Intern (Musik-App + Dienstplaner)

- Die Wege der ChurchTools-Erweiterung zu den Liedern – Liederliste, Liedblatt, Statistik, Kategorien, SongSelect,
  Lied anlegen und ändern, Notenblätter – liegen jetzt im gemeinsamen Ordner `ui/ct/lieder.ts` (E9, Wunsch 4,
  „LW2a“). Die Musik-App reicht sie nur weiter und behält dieselben Zwischenspeicher; der Dienstplaner kann sie für
  die Liedauswahl direkt nutzen. Für die Musik-App ändert sich nichts Sichtbares.

### Intern

- **E2E: keine fremden Dev-Server mehr still mittesten.** Lokal übernimmt Playwright Server, die schon auf seinen Ports
  laufen – bisher auch die einer anderen Arbeitskopie, deren Code dann still mitgetestet wurde (am 06.11.2026 zweimal
  passiert). Jetzt prüft die Konfiguration vorher je Port, aus welchem Ordner der Server läuft: aus dieser Arbeitskopie
  → weiter mitbenutzen, aus einer anderen → Abbruch mit Port und Ordner (`scripts/fremde-server.mjs`). Die Ports kommen
  aus den `webServer`-Einträgen selbst. In der CI ändert sich nichts.

### Behoben (Dienstplaner)

- **„Infos & Dateien“ in der Matrix:** Die Fenster für Infos und Dateien standen im HTML mitten in der Tabelle (ungültig,
  der Browser meldete es in der Konsole). Sie hängen jetzt wie die Fenster der Ablauf-Zeilen an der Seite selbst
  (`BodyPortal`). Sichtbar ändert sich nichts.

### Intern (Musik-App + Dienstplaner)

- „Neues Lied“ liegt jetzt im gemeinsamen Ordner `ui/lied` – der letzte Schritt, bevor der Dienstplaner beim
  Verknüpfen eines Liedes auch ein neues anlegen kann (E9, Wunsch 4, „LW1b-2“). Mit umgezogen sind die Abfragen für
  Kategorien, Stammdaten und Arrangements sowie das Anlegen und Ändern eines Liedes. Was nur die Musik-App danach neu
  laden muss (Liedblätter, Abläufe, Arrangement-Auswahl), meldet sie über ihren Liedzugriff. Für die Musik-App ändert
  sich nichts Sichtbares.

### Intern

- **`useLaden` im Dienstplaner, Teil 1** (#845, Scheibe 3e-1): Startseite (Lieder, Abwesenheiten), Termin-Ansicht,
  Ablauf (Lieder, roter Live-Punkt), „Wer kann?“, Vorlieben, Dateien, „Meine Dienste teilen“, Senden-Fach, Tausch und
  die Entwürfe in „Planen“ laden über den gemeinsamen Hook statt über 14 eigene Ladeblöcke. Die Adresse der Musik-App
  holt jetzt **eine** Stelle (`useMusikApp`) statt dreier Ladeblöcke mit verschiedenem Umgang mit Fehlern. Neu im Hook:
  `setze((alt) => …)` ändert die geladenen Daten, auch mehrmals kurz hintereinander (einen Entwurf übernehmen, ohne
  alles neu zu laden). Der Zeitraum in „Planen“ und die Nachfrage zu fremden Terminen folgen in Teil 2, mit ihnen der
  Wächter gegen Ladeblöcke von Hand.
- Neue Tests: `useMusikApp`, die Warnung im Log bei „Meine Dienste“, Senden ohne prüfbare Hinweise, „Diesen Dienst
  hast du nicht mehr“ beim Tausch, ein Lesen der Vorlieben, das wirft.

### Intern (Musik-App + Dienstplaner)

- Der Notenblatt-Editor liegt jetzt im gemeinsamen Ordner `ui/lied/editor` – Vorbereitung dafür, dass der
  Dienstplaner beim Anlegen eines Liedes denselben Editor anbietet (E9, Wunsch 4, „LW1b-1“). Mit ihm umgezogen sind
  die PDF-Erzeugung des Liedblatts, die Formular-Regeln für Lied und Arrangement sowie die Akkord-Umrechnung. Die
  Liedansicht (Scrollen/Blättern) und das Logo der PDF-Kopfzeile gibt die Musik-App über ihren Liedzugriff herein.
  Für die Musik-App ändert sich nichts Sichtbares.

### Intern

- **`useLaden` auch in den Anmeldungen** (#845, Scheibe 3d): Anmeldelink, QR-Code, Mails, „Mails und Löschen
  einrichten“, Druckliste, Termin (Kalender und Termine), Baukasten (Gemeindelogo, Antworten eines Felds),
  Logo-Auswahl, „Neue Veranstaltung“, „Einstellungen der Gemeinde“ und „Freigeben“ laden über den gemeinsamen Hook
  statt über zwölf eigene Ladeblöcke. Was im Fenster geändert wird (Leitung, Vorgaben, Adresse, Zahlarten, die frühere
  Veranstaltung), liegt jetzt über dem Geladenen, statt es nach dem Laden umzukopieren. Der Wächter gegen Ladeblöcke
  von Hand gilt jetzt auch für die Anmeldungen.
- Neue Tests für die Fehlerzweige, die bisher ungeprüft waren (Leitung, Kalender, Termine, QR-Code, Druckliste,
  Mails, Gemeinde, Logos, frühere Veranstaltungen), und für Vorwahlen: die erste frühere Veranstaltung, ein anderes
  Team fängt neu an, wer schon Leitung ist, bleibt gewählt; die Termine stehen sortiert; ein entferntes Logo
  verschwindet ohne Neuladen; „Heruntergeladen“ gilt nur für das heruntergeladene PDF.

### Intern (Musik-App + Dienstplaner)

- **Liedwahl in den gemeinsamen Ordner gezogen (Dienstplaner E9, „LW1a“):** `SongPicker` mit Suche, Vorschau,
  Statistik-Leiste und SongSelect-/Liedtext-Treffern liegt jetzt in `ui/lied`, die Such-Regeln in
  `ui/lied/suchRegeln.ts`, die Abfragen in `ui/lied/liedDaten.ts` (Schlüssel und Haltezeiten unverändert). Die Daten
  kommen über den `LiedZugriff` der App; die Musik-App gibt ihre bisherigen Wege. ChordPro-Leser nach
  `shared/lieder`, `CenterMessage` und `useEntprellt` nach `ui/bedienung`. Für die Musik-App ändert sich nichts
  Sichtbares – Vorbereitung für die Liedauswahl im Dienstplaner.

### Intern

- **`useLaden` auch in den Protokollen** (#845, Scheibe 3c): Vorlagen-Wahl, Anwesenheit, „Gruppe einrichten“,
  „Sitzung festlegen“, „Neues Protokoll“, „Sitzung bearbeiten“ und die Mitglieder beim Schreiben laden über den
  gemeinsamen Hook statt über sieben eigene Ladeblöcke. Was im Fenster geändert wird (Planung, Eingeladene, Stufen),
  liegt jetzt über dem Geladenen, statt es nach dem Laden umzukopieren. Neu im Hook: `setze` – was gerade geschrieben
  wurde und dessen Antwort den neuen Stand schon enthält, gilt sofort (Anwesenheit nach einem Tipp). Der Wächter gegen
  Ladeblöcke von Hand gilt jetzt auch für die Protokolle.
- Neue Tests für die Fehlerzweige, die bisher ungeprüft waren (Vorlagen, Sitzungen, Gruppe, Anwesenheit, Mitglieder,
  Termin), und für „Neues Protokoll“: Geändertes gilt beim Anlegen, eine andere Gruppe fängt mit ihrer Vorbelegung an.

### Geändert (Gebetsabend)

- **Erste Version v0.1.0 zum Installieren.** Die Anleitung (`docs/betrieb/GEBETSABEND.md`) beschreibt jetzt den
  Stand der ersten Version, wie man Zuhörer einrichtet und was das Gerät im Raum braucht (externe Webcam, kein
  Ruhezustand).

### Intern (Gebetsabend)

- `release-notizen.mjs`: Die Fehlermeldung zur fehlenden App in der Überschrift nennt jetzt auch „Gebetsabend“ –
  erlaubt war es schon, nur die Meldung kannte es nicht.

### Intern

- **`useLaden` auch im Gebetsabend** (#845, Scheibe 3b): der nächste Termin und das Fenster „Einstellungen“ laden über
  den gemeinsamen Hook statt über eigene Ladeblöcke. Neu im Hook: `behalten` – beim Neuladen bleiben die alten Daten
  stehen, bis neue da sind, auch wenn das Neuladen scheitert. So springt die Termin-Karte nach dem Speichern der
  Einstellungen nicht um, und ein laufender Player wird nicht neu aufgebaut. Der Dienstplaner braucht dasselbe für
  „leise neu laden“. Der Wächter gegen Ladeblöcke von Hand gilt jetzt auch für den Gebetsabend.
- Neue Tests: der Termin bleibt beim Neuladen und bei einem gescheiterten Neuladen stehen; nach einem Konflikt
  speichert das Einstellungen-Fenster mit der Version des anderen; die Kalender lassen sich nicht holen → Fehler.

## [2.39.0] – 2026-11-06

**Überblick.** Musik-App: **Filter in der Terminliste** (Kalender ausblenden, „auch ohne Ablauf“ je Person statt
„Termine ohne Ablauf“ unter Mehr); **Termin-Blatt teilen**; Ablauf mit **Info-Spalten als Tabelle**, antippbaren Kreisen
und **Einfügen an einer bestimmten Stelle**; **Dateien und Versionen umbenennen**, „Lieder öffnen mit: Nur Text“;
Abwesenheiten auch in der Erweiterung in ChurchTools; Uhr der Gemeinde überall. Sicherheit und Betrieb: kleineres
Docker-Image, Schalter `TRUST_PROXY` (Vorgabe „an“ – bestehende Installationen ändern nichts), Schutz vor großen
Anfragen ohne Anmeldung, Warteschlange der Anmerkungen übersteht Abmelden und Neustart, geteiltes Gerät räumt erst
auf. Alle Apps: Fenster erscheinen zuverlässig, Umschalter deutlicher, kein Zoom beim Antippen am iPhone. Aus dem
anderen Teil des Repos (eigene Erweiterungen): Dienstplaner E6b–E9 und T1–T2, Anmeldungen A9 und K1, Protokolle K3 und
S5-3, Gebetsabend G1–G4.

### Intern

- **Ein Laden für die Erweiterungen: `useLaden`** (#845, Scheibe 3). Statt je Stelle eines eigenen `useEffect` mit
  `let aktuell = true` gilt EINE Regel: späte Antworten zählen nicht, Fehler laufen über `fehlerMeldung`, `neu()` ist
  „Erneut versuchen“. Umgestellt sind zuerst `ui/teilen` (PDF-Vorschau, PDF-Bau der Blätter) und das Organigramm (Logo,
  PDF, Gruppenrechte); die übrigen Erweiterungen folgen je in einer eigenen Scheibe. Ein Wächter hält umgestellte
  Ordner frei von neuen Ladeblöcken von Hand, die Prüfregel `exhaustive-deps` prüft die `deps` von `useLaden`.
- Neue Tests für die PDF-Vorschau und den PDF-Bau der Teilen-Fenster – beides war bisher ungeprüft.

### Neu (Gebetsabend)

- **„Wer hört zu?“ (G4).** In einer eigenen Karte neben dem Sender sieht die Technik, wer gerade zuhört – Vor- und Nachname aus ChurchTools
  und seit wann. Wer sich still neu verbindet oder mit zwei Geräten zuhört, steht einmal da („2 Geräte“). „Ohne
  Namen“ heißt meist: Jemand hört mit einem weitergegebenen Link zu. Nach „Sender neu starten“ beginnt die Liste leer
  und füllt sich von selbst wieder. Gespeichert wird nichts.

### Geändert (Gebetsabend)

- **Aussehen wie die anderen Erweiterungen** (Entwurf v4). Die Technik sieht am Computer zwei Spalten wie im
  Dienstplaner: links „Übertragung“ mit dem Kamerabild, rechts „Wer hört zu?“ und den Gebetsabend. Termin und
  „Gebetsabend zuhören“ stehen in einer Karte wie „Als Nächstes“. „Einstellungen“ ist ein Knopf neben „Hallo …“ statt
  eines kleinen Zahnrads in der Karte. Alle Knöpfe sind normale ChurchTools-Knöpfe.

### Geändert (alle Erweiterungen)

- **Das Zahnrad bei „Einstellungen“ sieht aus wie „System-Einstellungen“ in ChurchTools** – die Form aus Font Awesome 7
  statt 6, mit breiteren Zähnen. Gilt auch für Anmeldungen und Organigramm.

### Intern (Gebetsabend)

- Regeln in `shared/gebetsabend/werHoert.ts`: Verbindungen je UUID aus `push-connection` / `push-connection-info`
  (auch das ältere `new-push-connection`), angezeigt je Person (Messung G0-3). Meldungen zählen nur aus dem eigenen
  Sender-iframe und von `https://vdo.ninja`; `meldungAus` reicht dafür die UUID mit durch, und `VDO_HERKUNFT` steht
  jetzt an EINER Stelle in `links.ts` (vorher in `Zuhoeren.tsx` berechnet). Gegenprobe je Teil (9 Teile).
- Seit Entwurf v4 meldet `Sender.tsx` nur noch weiter (`onMeldung`); die Verbindungen hält die Technik-Karte je Sender
  (neuer Schlüssel bei neuen Daten oder „neu starten“ = leere Liste), angezeigt in `WerHoertZu.tsx`. Der Termin kommt
  über `useNaechsterTermin` in die Zuhören-Karte; Knöpfe sind `FensterKnopf`.

### Neu (Gebetsabend)

- **Übertragen aus der Seite (G3).** Wer zur Technik gehört, sieht über allem die Karte „Übertragung“: „Bild + Ton“
  oder „Nur Ton“ wählen, **„Übertragung starten“** – das setzt neue Zugangsdaten, startet den Sender direkt in der
  Seite (Kamerabild in der Karte) und meldet allen „läuft“. Nach dem Neuladen oder auf einem anderen Gerät startet der
  Sender nie von selbst; **„Sender hier starten“** macht mit denselben Daten weiter, die Zuhörer bleiben verbunden.
  Dazu **„Sender neu starten“** und **„Übertragung beenden“** (mit Rückfrage). Auf dem Gerät, das sendet, gibt es kein
  Zuhören – der Ton liefe sonst wieder ins Mikrofon. Unter dem **Zahnrad** stellt die Technik ein, aus welchem
  Kalender der nächste Termin kommt und an welchem Wort im Titel er erkannt wird.
- **Die Seite steht in der Mitte.** Am Computer hingen die Karten links mit leerer Fläche rechts; jetzt stehen Kopf,
  Karten und Version schmal und mittig untereinander.

### Intern (Gebetsabend)

- Zugang und Einstellungen liegen jetzt als **Dokument mit Versionsnummer** in ihrer Kategorie – über den gemeinsamen
  Baustein `@shared/ct/versionierterWert` (wie Plan und Sichtbarkeit im Organigramm), nicht nachgebaut
  (`shared/gebetsabend/ablage.ts`). Starten zwei Technik-Geräte zugleich, wird nichts still überschrieben; gestartet
  ist erst, was nachgelesen dasteht. Ein Eintrag aus G2 ohne Version (nur Test-Instanz) zählt als „nichts
  gespeichert“.
- Regeln der Technik ohne Oberfläche in `shared/gebetsabend/technik.ts` (Stand „aus / hier / woanders“, wann der
  Sender aufhört, Texte). Die Zustandszeile mit Punkt ist ein Baustein für Zuhören und Technik (`ZustandZeile`).
  Gegenprobe je Teil (12 Teile), Komponenten-Tests mit Fake-Timern.
- `ErweiterungsSeite` kann `schmal` (eine Spalte in der Mitte, 640 px Inhalt) – nur der Gebetsabend schaltet es ein,
  die anderen Erweiterungen bleiben bei 1120 px. Die Breite 640 px stand vorher an drei Stellen im Gebetsabend und
  steht jetzt nur noch dort.

### Intern

- **E2E-Rauchtest für jede Erweiterung** (#845): Anmeldungen, Dienstplaner, Organigramm, Protokolle und Gebetsabend starten im
  E2E-Lauf je mit eigenem Dev-Server im Demo-Modus; je App werden Startseite, ein Hauptweg und „keine Seiten- oder
  Konsolenfehler“ geprüft (`e2e/erweiterungen-rauch.spec.ts`). Bisher gab es E2E nur für die Musik-App.

### Neu (Dienstplaner)

- **Monat direkt anklicken:** Im Zeitraum-Menü stehen zwölf Monatsfelder mit Jahr ‹ › – ein Klick zeigt den Monat,
  auch vergangene. Statt „Dieser Monat“ und „Nächster Monat“.
- **＋ auch im gewählten Zeitraum:** Neben dem Zeitraum-Knopf nimmt ＋ einzelne Termine davor oder danach dazu („Dezember
  2026 + 1 Termin“) – wie bei „Ab heute“, keine ganzen Monate.
- **„Wer wie oft?“ mit eigenem Zeitraum:** getrennt von der Matrix gemerkt, ohne Wahl die letzten 3 Monate; im Menü
  „Letzte 3/6/12 Monate“.

### Geändert (Dienstplaner)

- **Scroll-Leiste der Matrix immer sichtbar:** Am Mac blieb sie unsichtbar, bis man scrollte – ohne seitliches Mausrad
  sah man nicht, dass rechts weitere Termine kommen.

### Geändert (Musik-App)

- **Abwesenheiten:** Im Zeitraum-Menü dieselben Monatsfelder; Monate vor dem laufenden sind gesperrt.

### Neu (Musik-App)

- **Filter in der Terminliste.** Neben „Kommende | Vergangene“ steht der Knopf „Filter“ (wie bei den Abwesenheiten):
  je Kalender ein Häkchen – ohne Häkchen verschwinden alle Termine dieses Kalenders, auch die mit Ablauf. Wo man Abläufe
  anlegen darf, holt das eingerückte Häkchen „auch ohne Ablauf“ zusätzlich die Termine ohne Ablauf in die Liste – mit
  „Anlegen“. So lässt sich z. B. spontan ein Ablauf für den Frauentreff anlegen, ohne die Liste der anderen zu ändern.
  Die Auswahl merkt sich das Gerät. Die Einführung der Termine zeigt den Knopf (einmal neu für alle).

### Geändert (Musik-App)

- **„Termine ohne Ablauf“ unter Mehr → Verwaltung ist weg** – das wählt jetzt jede Person selbst im Filter. Wer noch
  nichts gewählt hat, startet mit den Kalendern, die die Verwaltung bisher für alle eingestellt hatte. Das Suchwort
  (z. B. „Gottesdienst“) gibt es nicht mehr: „auch ohne Ablauf“ zeigt alle Termine des Kalenders ohne Ablauf, also auch
  einen Gebetsabend im selben Kalender. Termine ohne Ablauf sieht man nur noch aus Kalendern, in denen man Abläufe
  anlegen darf.

### Intern (Musik-App)

- `GET /api/services/ohne-ablauf?kalender=2,5` nimmt die Kalender aus der Anfrage (höchstens 50, gelesen über
  `songIdsFromQuery`) statt aus `SiteConfig.ablaufAnlegen`; das Feld bleibt nur als Startwert im Schema.
  `GET /api/kalender` braucht kein Admin-Recht mehr. Regeln in `client/src/utils/kalenderFilter.ts`, Recht je Kalender
  in `darfAblaufImKalender` (`shared/ct/ablaufRecht.ts`, auch von `darfAblaufBearbeiten` genutzt). `FilterKnopf` kann
  ein eingerücktes Zusatz-Häkchen und einen Hinweis. `brauchtAblauf`/`termineOhneAblauf` nehmen eine Kalenderliste.

### Intern

- **Der Gebetsabend startet über den gemeinsamen Start** (`erweiterungStarten`, #845). #872 kam nach #877 und schrieb
  seinen Start noch selbst – der Wächter `ui/design/tippZoomAufruf.test.ts` schlug an, `main` war rot. Rechte-Meldung
  und `?demo` (nur beim Entwickeln) bleiben, wie sie waren.

### Neu (Gebetsabend)

- **Neue Erweiterung „Gebetsabend“ (G1 + G2).** Sie überträgt den Gebetsabend mit Bild und Ton an Gemeindeglieder,
  die nicht kommen können – nur mit ChurchTools-Zugang und Recht, ohne Link zum Weitergeben. Sie lässt sich
  installieren und mit einem Knopf **einrichten** (legt die Kategorien „Zugang“ und „Einstellungen“ an). Danach zeigt
  die Seite den nächsten Termin aus dem Kalender und einen großen Knopf **„Gebetsabend zuhören“**. Ohne Übertragung
  steht „Noch keine Übertragung“ da; die Seite merkt von selbst, wenn die Technik startet. Ein Tippen öffnet Bild und
  Ton ohne Bedienelemente von VDO.Ninja (bis auf den Wiedergabe-Knopf, wenn das iPhone das Abspielen sperrt – „Einmal
  ins Bild tippen“), darunter steht, was gerade passiert. Startet die Technik neu, verbindet sich der Player selbst neu;
  beendet sie, schließt er sich. Antwortet ChurchTools kurz nicht, läuft alles weiter. Im Bild liegt die
  Steuerleiste des Geräts – am iPhone Apples eigener Player mit echtem **Vollbild**, auch in der ChurchTools-App vom
  Home-Bildschirm; **Bild-in-Bild** bietet Apple nur in Safari an. Gesendet wird in Full HD, je Zuhörer mit höchstens
  2 Mbit/s. Übertragen starten und „Wer hört zu?“ folgen. Anleitung mit Rechte-Tabelle: `docs/betrieb/GEBETSABEND.md`.

### Intern (Gebetsabend)

- Regeln in `shared/gebetsabend/`: Zugangsdaten (nur Buchstaben und Ziffern, ohne Schieflage erzeugt), die
  VDO.Ninja-Adressen an einer Stelle, der Player-Zustand aus den VDO.Ninja-Meldungen, der Stand der Einrichtung,
  Einstellungen, nächster Termin und die Zuhör-Regeln (`nachNachfrage`: weiter / neu / beendet) – alles nach den
  Messungen S0/S0b/G0 vom 05.11.2026 (`gebetsabend-planung/s0-messung.md`). Meldungen von VDO.Ninja nur aus dem
  eigenen iframe **und** von `https://vdo.ninja` (`istVdoMeldung`). Gegenprobe je Teil, Komponenten-Test mit
  Fake-Timern.
- Vollbild und Bild-in-Bild kommen aus der Steuerleiste des Geräts (`&videocontrols`, iframe-Erlaubnis
  `fullscreen; picture-in-picture`), kein eigener Knopf. Gemessen am iPhone (05.11.2026): Vollbild geht auch in der
  PWA, Bild-in-Bild sperrt Apple in der PWA unabhängig vom Player (gegengeprüft mit eigenem `<video>` über das
  VDO.Ninja-SDK).
- Eingetragen in Workspaces, Build, Lint, Testlauf, CI-Paket, Release-Weg `gebetsabend-v*`, Release-Notizen. Die
  CSS-Klassen-Prüfung (`client/src/cssKlassen.test.ts`) prüft jetzt auch das Organigramm, das dort fehlte.

### Intern

- **Ein gemeinsamer Start für alle Erweiterungen** (#845): `erweiterungStarten()` in `ui/erweiterung/starten.tsx`
  ersetzt vier fast gleiche `main.tsx` (je 43 → 11–12 Zeilen). Klasse `ct-extension`, Home-Strich, Hell/Dunkel,
  Zoom beim Antippen und die Rechte-Meldung stehen damit an einer Stelle; `?demo` bleibt nur beim Entwickeln
  (gemessen: kein Demo-Code in den gebauten Erweiterungen). Ein Wächtertest hält fest, dass jede neue Erweiterung
  diesen Start nimmt.

### Behoben (Musik-App)

- **Keine Schrift-Fehler mehr in der Konsole** (#849). Vite bettete zwei kleine Lato-Dateien (Namen mit ł, č …) als
  `data:` ins CSS ein, die Sicherheitsregel der App blockierte sie bei jedem Start. Sichtbar war nichts, weil der
  Browser die woff2-Fassung nimmt – die Schriften liegen jetzt immer als eigene Dateien vor.

### Geändert (Anmeldungen)

- **Das öffentliche Formular erlaubt keine eingebetteten Schriften mehr** (`font-src 'self'` in der `.htaccess`).
  Es lädt Lato wie die Musik-App als eigene Dateien; die Regel braucht `data:` nicht mehr.

### Geändert (Musik-App)

- **Das Docker-Image enthält nur noch, was zur Laufzeit gebraucht wird** (#849). Es wird in zwei Stufen gebaut;
  Vite, Vitest, ESLint & Co. stecken nicht mehr im ausgelieferten Image. Die CI baut und startet es bei jedem PR
  (Job „docker-start“: Gesundheit, Web-App, läuft als `node`, keine Entwickler-Pakete).
- **Neuer Schalter `TRUST_PROXY`** (#849): `an` (Standard, wie bisher) hinter einem Reverse-Proxy, `aus` ohne. Die
  einfache Vorlage `deploy/docker-compose.yml` (Port im LAN, kein Proxy) setzt `aus` – sonst konnte jedes Gerät im
  WLAN eine erfundene Absender-Adresse mitschicken und das Login-Limit umgehen. Bestehende Installationen ändern sich
  nicht; wer die einfache Vorlage neu nimmt und später einen Proxy davorsetzt, stellt `TRUST_PROXY=an`.

### Behoben (Anmeldungen)

- **Das öffentliche Formular schickt Sicherheits-Header mit** (#849): Es darf nur die eigenen ChurchTools-Instanzen
  ansprechen, keine fremden Skripte laden und nur auf der eigenen Website eingebettet werden. Das Upload-Skript schreibt
  die `.htaccess` aus derselben Liste wie `instanzen.json`, prüft am Antwort-Kopf, dass der Webspace sie anwendet, und
  überschreibt nie eine fremde `.htaccess`. Für andere Gemeinden liegt `htaccess.beispiel` im Paket.

### Intern (alle Apps)

- GitHub-Actions mit Schreibrechten (Docker, Releases) stehen auf Commit-SHAs statt Tags; ein Test hält das fest. Die
  CI führt `npm audit --omit=dev --audit-level=high` aus.

### Intern

- **Erstes Release einer App ohne Liste** (Bauplan E9-1): Die Release-Seite zeigt beim ersten Release einer
  Erweiterung (kein voriger Tag) „Erste Version“ statt aller Einträge, die je für sie entstanden sind – beim
  Dienstplaner wären es 164 gewesen. `beschreibung()` in `scripts/release-notizen.mjs`.
- Betriebs-Anleitung des Dienstplaners (`docs/betrieb/DIENSTPLANER.md`) auf den Stand der ersten Version gebracht.

### Neu (Dienstplaner)

- **Meine Dienste teilen** (Bauplan E8-3, Entwurf `e8-teilen.html`): Unter Dienste → Meine steht neben „Meine | Alle“
  „Teilen“. Das Blatt nennt alle kommenden eigenen Dienste – Datum mit Uhrzeit, Termin, Dienst, zugesagt oder angefragt –,
  z. B. für den Familienkalender; im Kopf der eigene Name. Gelesen wird frisch beim Öffnen, nicht nur die geladenen
  Wochen der Liste. Vorschau, „Herunterladen“, „Teilen“.

### Geändert (Dienstplaner + Musik-App + Protokolle)

- **„Filter“ am Handy nur als Symbol** – wie die anderen Kopfknöpfe; die Zahl der ausgeblendeten bleibt sichtbar. Sonst
  rutschte „Teilen“ unter Dienste → Meine in eine eigene Zeile. Gilt überall, wo es den Filter gibt: Dienste und Planen
  im Dienstplaner, Abwesenheiten der Musik-App, To-dos der Protokolle.

### Intern

- Kern `shared/dienstplan/meineBlatt.ts` aus den Einteilungen von `einteilungenAus` (derselbe Erzeuger wie beim
  Tauschen), gezeichnet mit dem Plan-Blatt (`planBlattPdf`). `ladeIch` liest jetzt auch den Nachnamen (`nachname`).

### Intern (alle Apps)

- **zod 4.6.7 statt 3.25** (#849, GHSA-mrhx-c7xc-m3w5: Speicher bei übergroßen Sammlungen; nur angemeldet erreichbar).
  `npm audit --omit=dev` meldet jetzt 0 Schwachstellen. Alle Schemas laufen unverändert; ein Vergleich zod 3 ↔ 4 an den
  genutzten Mustern fand nur zwei Unterschiede: `datetime({ offset: true })` lehnt Zeiten ohne Sekunden und Abstände
  ohne Doppelpunkt ab (ChurchTools liefert beides nicht, gemessen), und die englischen Standard-Fehlertexte lauten
  anders. Der Fehler-Handler nutzt `z.flattenError` statt des veralteten `err.flatten()`.

### Behoben (Musik-App)

- **Andere Seiten unter derselben Domain können nichts mehr in der Musik-App ändern** (#849). Das Sitzungs-Cookie
  (`SameSite=Lax`) schützt nur vor fremden Domains; eine Seite wie die Gemeinde-Website oder das Anmeldeformular hätte
  im Namen einer angemeldeten Person schreiben können. Jetzt lehnt der Server schreibende Anfragen ab, die laut Browser
  nicht aus der App selbst kommen.

### Behoben (Dienstplaner)

- **Dateien in der Lied-Ansicht öffnen nur noch sichere Adressen** (#849). Eine `javascript:`-Adresse aus ChurchTools
  wurde vorher als Link gezeigt; ChurchTools lehnt sie beim Anlegen zwar ab, über die API oder aus älteren Einträgen
  kann sie trotzdem dastehen.

### Behoben (Anmeldungen)

- **Das Logo im Formular kommt nur noch aus der eigenen ChurchTools-Instanz** (#849). Die Adresse steht in der Gruppe;
  eine fremde Adresse hätte einem fremden Server verraten, wer das Formular öffnet.

### Intern (alle Apps)

- Eine Prüfung für Adressen aus Daten: `sichererLink`/`adresseInInstanz` in `shared/ct/sichereAdresse.ts` statt drei
  eigener (Protokolle, Termin-Dateien, Links der Musik-App). ESLint sperrt geschriebene `javascript:`-Adressen in
  `href`/`src`. Der frühere Platzhalter `hier-langen-zufallsstring-eintragen` gilt nicht mehr als Sitzungs-Geheimnis.
  `.gitignore` fängt `*.local.js`, `fotos.local/`, `rohdaten.local/` ab.

### Neu (Anmeldungen)

- **Termin im Kalender verschoben? Die Anmeldung zieht nach (K1).** Wird der Termin nur im ChurchTools-Kalender
  verschoben (Tag, Uhrzeit, Ort oder Kalender), übernimmt die Erweiterung das beim nächsten Öffnen – Formular,
  Löschdatum und Erinnerungen stimmen wieder. Oben steht, was vorher galt und was jetzt gilt, dass die Angemeldeten es
  noch nicht wissen, und „Rundmail schreiben“. Jede Person sieht den Hinweis einmal.
- **Termin im Kalender gelöscht** (oder bei einer Serie diese Wiederholung verschoben/abgesagt): Das Datum bleibt, die
  Karte „Termin“ bittet, ihn neu zu wählen.

### Intern (Anmeldungen + Organigramm)

- **Mitgliedschaften nur noch über einen Baustein** (`ui/ct/mitglieder.ts`, #848): anlegen per `PUT` mit `only_add`,
  ändern per `PATCH`, 404 heißt „nicht in der Gruppe“. Die Regel (#759) stand an sechs Schreibstellen in Anmeldungen
  (Nachrücken, Absagen zurückholen, von Hand eintragen, Zahlung, Leitung einrichten) und Organigramm, dazu viermal das
  Lesen und zweimal „404 = nicht dabei“. Richtig waren alle; der Wächter `ui/design/eineMitgliedschaft.test.ts` hält
  jetzt fest, dass niemand die Adresse einer Mitgliedschaft selbst baut. Am Verhalten ändert sich nichts.

### Behoben (Anmeldungen)

- **Erneut freigeben schickt keine zweite Bestätigung mehr.** Wurde eine Veranstaltung mit Anmeldungen wieder zum
  Entwurf und dann neu freigegeben, holte die Erweiterung die Angemeldeten noch im Entwurf in die Abläufe – dort laufen
  sie nicht, und beim Freigeben liefen sie dann über die Bestätigungsmail. Jetzt wird erst nach dem Freigeben
  nachgeholt, ohne Mail (gefunden bei der echten Prüfung am 05.11.2026, Mails nur an eine Testadresse).

### Neu (Dienstplaner)

- **Plan teilen** (Bauplan E8-2, Entwurf `e8-teilen.html`): In „Planen“ steht in der Werkzeugleiste „Teilen“. Das
  Fenster „Plan teilen“ bietet den **ganzen Plan** (je Gruppe eine Tabelle), **nur eine Gruppe** (z. B. für den
  Gruppenchat) oder **„Wir suchen noch …“** – nur die offenen Dienste je Termin, ohne Namen, zum Rumschicken. Geteilt
  werden die Termine und Gruppen, die „Planen“ gerade zeigt; nur Gesendetes, keine Entwürfe. Dazu die Seiten als
  Vorschau, „Herunterladen“ und „Teilen“; das Gerät merkt sich die Wahl.
- Das Blatt im selben Look wie das Termin-Blatt: Kopf mit Zeitraum, Gemeinde und Stand, Namen, „(angefragt)“, freie
  Plätze rot, keine leeren Spalten, ab sechs Spalten quer.

### Intern

- Der Satz der Blätter (`ui/teilen/pdfSatz.ts`: Schrift, Zellen, Spaltenbreiten, Tabellenkopf, Kopf und Fuß) und das
  Gemeinsame der Teilen-Fenster (`pdfFenster.tsx`, `pdfFensterZustand.ts`: PDF bauen, Status, Vorschau, Knöpfe) aus dem
  Termin-Blatt herausgelöst – Termin- und Plan-Blatt nutzen sie beide. Das Plan-Fenster lädt erst beim Antippen.

### Geändert (Musik-App)

- **Auch die Musik-App rechnet mit der Uhr der Gemeinde** (#847, Schritt Z3). Die Zeitzone kommt in der
  Server-Variante aus `ZEITZONE` (über `/api/site-config`), in der Erweiterung aus ChurchTools. Bisher nahmen „heute“,
  der Offline-Stand und die Abwesenheiten die Uhr des Geräts, und Tag, Monat, Wochentag und Uhrzeit der Terminkarten
  standen fest auf Berlin, auch wenn `ZEITZONE` etwas anderes sagte. In Deutschland ändert sich nichts Sichtbares.

### Intern (alle Apps)

- `client/src/utils/heute.ts` ist weg (`heuteImKalender`). `wochentagName` in `shared/ct/datum.ts`. Die drei
  `plusTage`-Nachbauten (Anmeldungen, Abwesenheiten, Dienstplaner) nutzen `plusTage`. Der Zeitzonen-Wächter kennt jetzt
  auch nachgerechnete Tage und hat nur noch zwei feste Ausnahmen.
- Zwei Client-Tests fordern die Node-Typen jetzt selbst an; sie kamen bisher still über `heute.test.ts`.

### Geändert (Anmeldungen + Dienstplaner + Protokolle + Organigramm)

- **Alle Erweiterungen rechnen mit der Uhr der Gemeinde** (#847, Schritt Z2). Bisher bestimmte gut ein Dutzend
  Stellen die Zeitzone selbst – meist die des Geräts, im Dienstplaner teils fest Berlin. Jetzt gilt überall die aus
  ChurchTools: für „heute“, Sitzungen, Termine, Abwesenheits-Uhrzeiten, „Angehängt am“ bei Termin-Dateien, „Zuletzt“
  im Organigramm sowie den Stand und Dateinamen gedruckter Listen und PDFs. In Deutschland ändert sich nichts
  Sichtbares bis auf eine Kleinigkeit: Der Stand auf Drucklisten und geteilten Terminblättern heißt jetzt „Stand
  05.11.2026 13:07“ ohne Komma, wie bei den Termin-Dateien.

### Intern (alle Apps)

- `uhrText` und `datumUhrText` in `shared/ct/zeit.ts`, `heuteImKalender` nimmt optional eine Zone. Der Wächter
  `ui/design/eineZeitzone.test.ts` verbietet eigene Zeitzonen, eigenes „heute“ und Anzeigen in Gerätezeit.

### Neu (Protokolle, S5-3)

- **Anwesenheit** als fester Punkt im Protokoll (Entwürfe `s5-3-anwesenheit-v1/-v2`, Alwin 05.11.2026): je Mitglied
  **Anwesend / Abwesend**, nochmal tippen = wieder offen. Jeder Tipp steht sofort im **ChurchTools-Gruppentreffen** –
  dort hat ChurchTools auch die Übersicht über alle Sitzungen.
- **Von selbst vorbelegt:** Wer zugesagt hat, ist anwesend, wer abgesagt hat, abwesend – solange am Treffen noch
  niemand etwas eingetragen hat. Danach tippt man nur noch die Abweichungen (kurzfristig krank …).
- **Gäste** als freie Namen – sie stehen nur im Protokoll, nicht in der Gruppe.
- **Einklappbar:** Zugeklappt (beim Lesen von selbst) steht „Anwesend (n): … · Abwesend: … · Offen: … · Gäste: …“.
- Ohne Gruppentreffen steht im Kasten **„Gruppentreffen anlegen“** (ohne Mail); danach geht die Anwesenheit gleich.
- Über „Einfügen ▾ → Anwesenheit“ und das „/“-Menü; die **Standard-Vorlage „Leitungssitzung“** beginnt mit
  „1. Anwesenheit“ (eingerichtete Vorlagen bleiben, wie sie sind).
- **„Gruppe einrichten“** gibt der Leitung „Gruppentreffen pflegen“ und „… durchführen“ – nur entzogen, wenn die
  Verwaltung sie selbst gesetzt hat.

### Behoben (Protokolle, S5-3)

- Ein fester Punkt, den diese Fassung nicht kennt, erschien als „Offene To-Dos“; bei der Freigabe hätte jeder Punkt
  außer „Letztes Protokoll“ den Stand der To-Dos festgehalten bekommen – jetzt je Art ausdrücklich.

### Intern (S5-3)

- Gemessen 05.11.2026 (`messung-s5-3-2026-11-05.md`): „Gruppentreffen pflegen“ = 10124, „durchführen“ = 10111;
  zurück auf offen = `DELETE …/members/{person}` mit `{status: 'unsure'}` (aus der ChurchTools-Oberfläche).
- Regel `shared/protokolle/anwesenheit.ts`, Schreiben `protokolle/src/anwesenheitSchreiben.ts` (Teilnehmerliste
  seitenweise; Vorbelegen schreibt alle und liest einmal nach), Kasten `Anwesenheit.tsx` (gemeinsamer Umschalter
  `Segment`), `treffenVerknuepfen` in `schreiben.ts`.
- Eine Liste der festen Punkte: `VERWEIS_ARTEN` / `istVerweisArt` in `dokument.ts` (vorher zwei `VerweisArt`-Typen
  und Einzelvergleiche in Vorlage und Formular).
- Der ChurchTools-Nachbau der Tests kennt Anwesenheit (seitenweise Teilnehmer) und läuft auch in jsdom.

### Neu (Musik-App)

- **Termin-Blatt teilen** (Bauplan E8-1b, Entwurf `e8-teilen.html`): Oben im Teilen-Fenster des Ablaufs wählt man
  „Liedblätter | Termin-Blatt“. Das Termin-Blatt ist dasselbe wie im Dienstplaner – Dienste je Gruppe, Ablauf mit
  Beginn und Ende, Infos, Unterseiten zum Wählen, Vorschau. Ein Ablauf ohne Lieder lässt sich jetzt auch teilen: „Teilen“
  öffnet dann gleich das Termin-Blatt.
- In ChurchTools stehen oben die **Dienste des Termins** (wer eingeteilt ist, angefragt, frei). Auf dem eigenen Server
  kommt das Blatt ohne Dienste – die Zeile „Dienste“ sagt es.

### Geändert (Dienstplaner)

- **„Musik-App“ über dem Ablauf** sieht jetzt aus wie die Knöpfe daneben (Rahmen, Symbol, Beschriftung; am Handy nur
  das Symbol) statt als blauer Text – neuer gemeinsamer Baustein `KopfLink`.

### Intern

- Die Dienste eines Termins mit derselben Plan-Regel wie im Dienstplaner (`shared/dienstplan/terminBlattDienste.ts`,
  vorher `dienstplaner/src/`): nur Dienste, deren Plätze ChurchTools vollständig liefert – ohne den Weg über geleitete
  Gruppen (die Musik-App liest sie nicht), im Zweifel fehlt ein Dienst, statt unvollständig dazustehen.
- `TeilenFenster` und `TerminTeilenFenster` haben einen Kopf (die Wahl) und blenden beim Umschalten nicht neu ein;
  `TerminTeilenFenster` sagt in der Zeile „Dienste“, wenn es keine gibt oder sie nicht zu haben sind.

### Geändert (Anmeldungen + Protokolle + Organigramm)

- **„Heute“ geht nach der Uhr der Gemeinde, nicht nach der des Geräts** (#847, Schritt Z1). Die Zeitzone kommt aus
  ChurchTools (`/api/config`) und wird beim Start einmal gelesen – in den Erweiterungen und im öffentlichen Formular.
  In Deutschland ändert sich nichts Sichtbares; wer im Ausland ist, sieht „heute“ jetzt am selben Tag wie die Termine.
  Antwortet ChurchTools beim Start nicht, gilt wie bisher die Zeitzone des Geräts.

### Geändert (Anmeldungen)

- **Startseite: ab drei Veranstaltungen ohne Mails eine Zeile für alle.** „8 Veranstaltungen: Mails und Löschen
  einrichten“ – „Anzeigen“ klappt die einzelnen auf. Vorher lief „Braucht deine Aufmerksamkeit“ damit voll.
- **„Mails und Löschen einrichten?“ nennt die Veranstaltung.** Von der Startseite aus war sonst nicht zu sehen, welche
  gemeint ist.

### Behoben (Musik-App)

- **Anmerkungen gehen nach einem automatischen Abmelden nicht mehr aus der Warteschlange verloren** (#846). Bisher
  warfen die Anmerkungen ausstehende Uploads weg, solange der Abgleich abgeschaltet war (die Einstellungen behielten
  sie). Nach der nächsten Anmeldung gehen sie jetzt mit hoch.
- **Eine Änderung während eines laufenden Uploads übersteht jetzt auch einen Neustart.** War der Upload danach
  erfolgreich, wurde der Merker für den Neustart abgehakt, obwohl schon die nächste Änderung wartete. Wurde die App
  genau dann beendet, fehlte sie.

### Intern (Musik-App)

- Die Speicher-Warteschlange von Anmerkungen und Einstellungen ist jetzt EIN Baustein (`services/schreibSchlange.ts`,
  #846): Verzögern, Merker, Wiederholen und alle Fehlerzweige an einer Stelle, auch für Abgleich und Migration. Neu:
  Ein 413 bei der einmaligen Migration der Einstellungen wird gemeldet. Ein Test, der echt 650 ms wartete, läuft mit
  Fake-Timern.

### Neu (Anmeldungen)

- **Ältere Veranstaltungen: „Mails und Löschen einrichten“ (A9-5).** Wer vor den eigenen Mails freigegeben hat, hat in
  ChurchTools keine Abläufe – es kommt die Standard-Mail ohne Betrag, und die Anmeldungen werden nie gelöscht. Die Karte
  „Mails“ bietet jetzt „Jetzt einrichten“, die Startseite zeigt es allen in der Gruppe. Schon Angemeldete bekommen keine
  neue Mail, für sie gelten aber Erinnerung und Löschdatum. Den Knopf hat, wer in ChurchTools Routinen verwalten darf.

### Behoben (Anmeldungen)

- **Vor den Abläufen Angemeldete werden mitgelöscht.** Eine neue Routine erfasst in ChurchTools nur, wer danach kommt –
  wer schon da war, wäre nie gelöscht worden und hätte keine Erinnerung bekommen. Beim Einrichten holt die Erweiterung
  sie jetzt ohne Mail nach (gemessen 05.11.2026).

### Behoben (Musik-App)

- **Der Server lässt sich nicht mehr ohne Anmeldung mit großen Anfragen lahmlegen** (#844). Bisher las er jeden
  Rumpf bis 8 MB, bevor das Rate-Limit zählte – auch beim Login. Jetzt zählt er zuerst und weist eine Anfrage über dem
  Kontingent ab, ohne sie zu lesen. Die Grenze liegt bei 1 MB, nur Anmerkungen und Einstellungen dürfen bis 8 MB
  groß sein. `body-parser` ist auf 2.4.0 angehoben (Lücke GHSA-27r3-jxmh-p828), dazu `dompurify` und `qs`.
- Eine zu große Anfrage bekommt **413 „Die Daten sind zu groß.“**, kaputtes JSON **400** – vorher wurde aus beidem
  ein 500 „Interner Serverfehler“ mit Stacktrace im Log.

### Neu (Dienstplaner)

- **Termin teilen als PDF** (Bauplan E8-1, Entwurf `e8-teilen.html` Version 5, Alwin 05.11.2026): In der
  Termin-Ansicht steht hinter dem Titel „Teilen“. Das Fenster „Termin teilen“ zeigt drei Zeilen – Dienste, Ablauf,
  Infos – mit dem, was gerade eingestellt ist, dazu Hoch-/Querformat, die fertigen Seiten als Vorschau,
  „Herunterladen“ und „Teilen“. Ein Tipp auf eine Zeile öffnet ihre Einstellungen im selben Fenster: ein/aus, welche
  Gruppen, freie und angefragte Plätze, Dienste über oder unter dem Ablauf; Uhrzeit, Dauer, Zuständig (Spalte oder
  unter dem Eintrag), Notiz, Tonart, Tempo, Arrangement, Vorlauf, weggelassene Einträge; Infos als Spalten oder
  unter dem Eintrag. Die Infos-Gruppen kommen vorab aus „Spalten“ der Ansicht. Das Gerät merkt sich die Wahl.
- **Das Termin-Blatt** im ChurchTools-Look (Lato): oben Titel, Datum mit Beginn und Ende, Gemeinde und Stand; die
  Dienste je Gruppe in Spalten (Dienst grau, Person fett, „frei“ rot, „angefragt“); der Ablauf mit Beginn und Ende als
  dunkle Bänder, Abschnitten mit ihrer Dauer, Liedern mit Tonart. Keine leeren Info-Spalten; ganze Teams stehen nur als
  Dienst-Name. Auf jeder Seite Kopf und „Seite x von y“.

### Geändert (Musik-App + Dienstplaner)

- **„Eintrag“ statt „Punkt“** in der Kopfzeile der Info-Spalten des Ablaufs (Musik-App und Dienstplaner) – so heißt es
  schon beim Hinzufügen.

### Intern

- Kern `shared/ct/terminBlatt.ts` (was aufs Blatt kommt, aus denselben Ablauf-Zeilen wie die Ansicht), Zeichnung
  `ui/teilen/terminBlattPdf.ts`, Fenster `ui/teilen/TerminTeilenFenster.tsx` – gemeinsam für Dienstplaner und (mit
  E8-1b) Musik-App.
- PDF-Vorschau, Seitenzeichnen mit pdf.js, Worker-Einrichtung, Bildgrößen-Grenze und Ladekringel aus der Musik-App
  nach `ui/` (`ui/teilen/`, `ui/bedienung/Spinner.tsx`); die Umlenkung des pdf.js-Workers auf eine eigene Datei steht
  jetzt im gemeinsamen Erweiterungs-Bau (`ui/erweiterung/viteErweiterung.ts`) und gilt für jede Erweiterung.
- Der Dienstplaner lädt „Termin teilen“ (mit pdf.js) erst beim Antippen.

### Neu (Protokolle, K3b-2)

- **Früheres Protokoll** (Entwurf `k3b-v1`, Alwin 04.11.2026): „Einfügen ▾ → Früheres Protokoll“ (auch im „/“-Menü)
  fragt in einem Fenster, **welches** – alle freigegebenen Protokolle der Gruppe, neueste zuerst, das letzte vorgewählt.
  Der Punkt heißt dann „Protokoll der letzten Sitzung“ oder „Protokoll vom 09.09.2026“.
- Am Kasten **„Ändern“** (nur beim Schreiben): ein anderes Protokoll wählen; ein selbstgesetzter Titel zieht mit, ein
  eigener bleibt. Ein Kasten ohne Wahl (aus der Vorlage) sagt „immer die letzte Sitzung“.
- **„Ansehen“** zeigt das Protokoll im kleinen Fenster (bisher hieß der Knopf „Öffnen“); dort springt **„Öffnen“** zu
  dieser Sitzung – aus dem Editor erst nach dem Speichern. „Zurück“ führt wieder zum Protokoll, aus dem man kam.

### Behoben (Protokolle, K3b-2)

- **Kasten am Handy:** Mit zwei Knöpfen rutschen „Ändern“ und „Ansehen“ unter den Text, statt ihn zu einer schmalen
  Spalte zu quetschen (im Entwurf gefunden).

### Intern (K3b-2)

- Eine Regel in `shared/protokolle/festePunkte.ts`: `fruehereProtokolle`, `fruehererTitel`, `istFruehererTitel`,
  `festesProtokollWert` (die Freigabe schreibt `props.fest` jetzt über dieselbe Funktion) und `TITEL_LETZTES_PROTOKOLL`
  (vorher als Text in Vorlage und Anzeige). Die Wahl steht gleich in `props.fest` – kein neues Datenformat.
- Leiste und „/“-Menü fügen feste Punkte über `festenPunktAnbieten` ein (`fruehesProtokoll.ts`); die Punkte des
  „/“-Menüs stehen in `festeImMenue` und sind damit erstmals getestet.

### Behoben (Anmeldungen)

- **Das öffentliche Formular spricht nur noch die ChurchTools-Instanzen der Gemeinde an** (#843). Bisher nahm es
  jede Instanz aus dem Link: Wer einen Link `…/#fremde-seite/1` verschickte und dort eine nachgebaute Schnittstelle
  hinstellte, zeigte unter der Adresse der Gemeinde ein fremdes Formular – mit fremder IBAN, und die Eingaben gingen
  an ihn. Jetzt liegt neben `index.html` eine Liste `instanzen.json`; ein Link auf eine andere Instanz zeigt „Diese
  Anmeldung gibt es hier nicht“, ohne die fremde Seite zu fragen. Das gilt beim Laden, Anmelden und für „Deine
  Anmeldung“. **Beim Aktualisieren einmal `instanzen.json` anlegen** (siehe `docs/betrieb/ANMELDUNGEN.md`) – ohne
  sie zeigt das Formular „noch nicht eingerichtet“. Das Paket enthält sie bewusst nicht, damit ein Update eure Liste
  nicht überschreibt; als Vorlage liegt `instanzen.beispiel.json` bei.

### Intern (Anmeldungen)

- `npm run formular:hochladen` braucht `ANMELDUNG_CT_INSTANZEN`, schreibt daraus `instanzen.json`, lädt sie vor
  `index.html` hoch und liest sie im Netz nach; der Ordner-Schutz kennt die Datei.

### Geändert (Musik-App)

- **Rechte-Übersicht neu aufgebaut** (`docs/betrieb/ERWEITERUNG.md`, „Rechte einrichten“): die drei Schritte beim
  Einrichten (als Admin in der Verwaltung eine Einstellung ändern und bei „Anmerkungen“ die Musikteam-Gruppe wählen –
  erst dann gibt es die Kategorien der App), eine Häkchen-Tabelle für die Rechte der Erweiterung (Nutzer, Musiker,
  Admin je Kategorie) und die übrigen Rechte als Vorschlag, den jede Gemeinde selbst anpasst. Neu darin: die
  Info-Spalten im Ablauf (`view servicegroup`).

### Intern

- **Prüfung `shared/ct/rechteDoku.test.ts`:** Jedes ChurchTools-Recht, das die Musik App auswertet, muss in der
  Rechte-Übersicht stehen – gefunden über die Erzeuger (`rechteAus`, `dienstgruppenSichtAus`), nicht über eine Liste.

### Neu (Protokolle, K3b-1)

- **Unterpunkte mit Nummer in bis zu vier Ebenen** (Entwurf `k3b-v1`, Alwin 04.11.2026): Tab macht aus einem
  Tagesordnungspunkt einen Unterpunkt (4.1), nochmal Tab eine Ebene tiefer (4.1.1) – bis 4.1.1.1.1. Umschalt+Tab geht
  zurück bis zum Tagesordnungspunkt. Ein Unterpunkt steht höchstens eine Ebene unter dem Punkt davor; der erste Punkt
  bleibt Punkt. Dasselbe unter „Absatz ▾ → Einrücken/Ausrücken“.
- **Die Nummern stehen überall gleich:** im Editor, beim Lesen, in den Bereichen (Beschlüsse · To-Dos · Termine) und in
  der Suche – Beschluss, To-Do und Termin unter einem Unterpunkt heißen dort „Punkt 4.2 · Essen“. Die Suche schreibt
  auch bei Tagesordnungspunkten „Punkt 4 · …“ (vorher „4. …“) und springt auch zu einem Unterpunkt.
- **Mehrere markierte Zeilen** rücken gemeinsam ein und aus.

### Behoben (Protokolle, K3b-1)

- **Tab auf einem Tagesordnungspunkt** hängte ihn als eingerückten Block unter den Text davor: Er verlor seine Nummer,
  wurde übergroß, und Beschlüsse und To-Dos darunter zählten in den Bereichen zum Punkt davor.
- **Mehrere markierte Zeilen** ließen sich mit Tab nicht einrücken – der Editor gab Tab bei einer Markierung an eine
  eigene Formatleiste weiter, die wir gar nicht zeigen.

### Intern (K3b-1)

- Eine Zählung für alle (`ableiten` in `shared/protokolle/dokument.ts`): `punktEbene`, `stufeDerEbene`,
  `punktNummer`, `punktBeschriftung`. Unterpunkte sind Überschriften der Stufe 2/4/5/6; **Stufe 3 bleibt „Überschrift“**,
  damit kein gespeichertes Protokoll seine Bedeutung ändert. Eine Überschrift 2 aus älteren Protokollen zählt jetzt als
  Unterpunkt.
- Der Editor zeigt die Nummern aus derselben Ableitung (`punktNummern.ts`, ProseMirror-Dekoration) statt aus einem
  eigenen CSS-Zähler; dafür sind `prosemirror-state`/`prosemirror-view` direkte Abhängigkeiten der Protokolle (gleiche
  Fassung wie in BlockNote, eine Kopie).
- Abschnitte ziehen und „Nach oben/unten“ rechnen nach Rang (Punkt › 4.1 › … › 4.1.1.1.1 › Überschrift), nicht nach
  gespeicherter Stufe – eine „Überschrift“ zerschneidet keinen Unterpunkt 4.1.1.
- Tab/Umschalt+Tab und die Leiste nutzen dieselbe Regel (`einruecken.ts`); in Tabellen bleibt Tab beim Zellenwechsel.

### Behoben (Anmeldungen)

- **Das Formular nennt Gästen den Tag, an dem wirklich gelöscht wird.** Es rechnete das Löschdatum selbst nach und
  nannte an Monatsenden einen späteren Tag (Termin 30.11., 3 Monate: „02.03.“ statt 28.02.). Jetzt gilt für Formular,
  Erweiterung und Abläufe dieselbe Regel.
- **„Sofort löschen?“ nur noch, wenn jemand angemeldet ist.** Eine frisch freigegebene Veranstaltung mit Löschdatum in
  der Vergangenheit fragte, obwohl nichts zu löschen war – beim Freigeben und im Fenster „Daten löschen“.
- **„1 Monat nach dem Ende“** statt „1 Monate“ in der Karte „Datenschutz“.

### Behoben (Musik-App)

- **Eine Liedversion oder das Original-Notenblatt kann beim Speichern nicht mehr verloren gehen** (#842). ChurchTools
  kann eine Datei nicht ersetzen, deshalb legt die App die neue Fassung daneben und löscht danach die alte. Gelöscht
  wurde bisher, sobald das Hochladen keinen Fehler meldete – hätte ChurchTools „erfolgreich“ geantwortet, ohne die
  Datei anzulegen, wäre die Version weg gewesen. Jetzt liest die App nach und löscht die alte Fassung erst, wenn die
  neue wirklich dasteht; sonst kommt „ChurchTools hat das Speichern bestätigt, die Datei ist aber nicht da. Es wurde
  nichts gelöscht.“ Gilt für Version ändern und umbenennen, das Original im Editor und das Holen aus SongSelect, in
  der Server-App wie in der Erweiterung. Beobachtet wurde der Fall bisher nicht; gefunden beim Code-Check vom
  04.11.2026.

### Intern (Musik-App)

- Testdoppel wie gemessen: `ctLiedAblage.testutil.ts` (Server) und `FakeCt` (Browser) legen hochgeladene
  Arrangement-Dateien mit neuer ID ab und blenden gelöschte aus; `uploadVerschwindet` / `ablageName` stellen den
  lügenden Erfolg und eine anders benannte Ablage nach.

### Neu (Anmeldungen)

- **Löschen und Archiv passen zum Löschdatum (A9-4).** Archivieren schaltet in ChurchTools die Abläufe ab – davor
  archiviert, würden die Anmeldungen nie gelöscht. „Löschen“ ist darum mit Anmeldungen bis zum Löschdatum gesperrt und
  nennt den Tag (Tipp: „Freigabe zurücknehmen“). Ohne Anmeldungen geht es jederzeit, ohne Löschdatum mit Hinweis.
- **Startseite: „Anmeldungen gelöscht – jetzt endgültig löschen“.** Nach dem Löschdatum stehen die Antworten noch im
  Verlauf der Gruppe. Alle in der Gruppe sehen den Hinweis; wer darf, löscht gleich endgültig (Namen eintippen), die
  Leitung legt die Veranstaltung ins Archiv – endgültig löschen darf in ChurchTools nur ein Admin (gemessen). Den Knopf
  zeigt die Erweiterung nach einem Lösch-Probelauf, der nichts löscht.
- **Freigeben fragt vorher**, wenn ChurchTools dabei sofort Anmeldungen entfernen würde – z. B. nach dem Wiederherstellen
  aus dem Archiv, wenn das Löschdatum schon vorbei ist.

### Behoben (Anmeldungen)

- **„Rückgängig“ nach dem Archivieren schaltet die Abläufe wieder ein.** ChurchTools schaltet sie beim Archivieren ab
  und beim Zurückholen nicht wieder an – danach blieben Bestätigungsmails, Erinnerungen und das Löschen still aus.

### Neu (Dienstplaner)

- **Dienste tauschen** (Bauplan E7-3, Entwurf `e7-3-tausch.html`, Alwin 04.11.2026): An jedem eigenen Dienst – zugesagt
  oder noch offen – steht „Tauschen“ (Startseite „Deine nächsten Dienste“ und „Für dich offen“, Dienste → Meine, in der
  Termin-Ansicht unter dem eigenen Platz). Ein Fenster zeigt alle, die denselben Dienst an einem anderen Termin haben;
  ein Tipp schickt die Tausch-Anfrage. Getauscht wird erst, wenn die andere Person annimmt – dann sind beide zugesagt.
- **Tausch-Anfragen an mich** stehen in „Für dich offen“: „A möchte tauschen: Du bekämst … am … und gibst deinen am …
  ab.“ mit Annehmen (ohne Rückfrage, ein Tausch lässt sich nicht rückgängig machen) und Ablehnen.
- **Eigene Anfragen am Dienst:** „Tausch angefragt bei … “ mit Zurückziehen; abgelehnt mit „Andere fragen“. Je Dienst
  eine Anfrage auf einmal.

### Intern (Dienstplaner)

- Kern `shared/dienstplan/tausch.ts` (gemessen als Spike, `messung-e7.md`): Die ID der eigenen Einteilung ändert sich
  bei jeder Antwort – sie wird vor jedem Schreiben frisch gelesen; nach jedem Schreiben wird nachgelesen (Annehmen
  zählt erst, wenn der getauschte Dienst wirklich da ist). Den eigenen Ausgang führt ChurchTools nur je Einteilung.
  Nachbau `tausch.testutil.ts` für Kern- und Oberflächen-Tests.

### Geändert (Protokolle, K3a)

- **Werkzeugleiste in Gruppen** (Entwurf `k3-leiste-v1`, Variante B, Alwin 04.11.2026): Textart und Fett · Kursiv ·
  Unterstrichen · Durchgestrichen · Formatierung entfernen direkt, dahinter die Menüs **Markieren ▾ · Absatz ▾ ·
  Einfügen ▾**. Am Rechner eine Zeile; am Handy Fett und „Aa“ vorn, die Menüs als Zeichen (Absatz = Zeilen).
- **Textarten heißen neu:** Text · Tagesordnungspunkt · **Unterpunkt** (Überschrift 2) · **Überschrift** (Überschrift 3),
  in Leiste und „/“-Menü.
- **Nur noch To-Do:** Die Checkliste ist aus Leiste und „/“-Menü verschwunden; alte Checklisten bleiben lesbar. Der Knopf
  „Aufgabe“ heißt jetzt „To-Do“.

### Neu (Protokolle, K3a)

- **Markieren in allen Farben des Editors** – Hintergrund und Schrift, neun Farben, hell wie dunkel. Die Lese-Ansicht
  zeigt dieselben Farben (vorher nur „markiert“, egal welche Farbe).
- **Tabellen:** „Einfügen → Tabelle“ (auch im „/“-Menü) fügt drei Spalten mit Kopfzeile ein; Zeilen und Spalten über die
  Griffe, Kopfzeile/-spalte im Griff-Menü. Lese-Ansicht und Suche kennen sie; Tabellen aus Word bleiben Tabellen.

### Behoben (Protokolle, K3a)

- **Termin am Handy:** Der Text eines Termins stand als Buchstabensäule rechts neben dem blauen Kasten, die Seite ließ
  sich seitlich schieben (am iPhone gefunden, seit S4-2). Die Handy-Regel für die Schildchen gilt jetzt nur am To-Do; ein
  langes Wort ohne Leerzeichen bricht im Kasten um.

### Behoben (alle Apps)

- **Kein Hineinzoomen beim Antippen am iPhone:** Safari vergrößerte die Seite leicht, sobald man in ein Feld oder den
  Protokoll-Editor tippte (Schrift unter 16 px; Alwin, 04.11.2026). Jede App setzt auf iPhone und iPad jetzt
  `maximum-scale=1` (`ui/fenster/tippZoom.ts`) – Vergrößern mit zwei Fingern geht weiter; Android bleibt unberührt.

### Intern (Protokolle, K3a)

- Farben kommen aus BlockNote selbst (`COLORS_DEFAULT` / `COLORS_DARK_MODE_DEFAULT`, `protokolle/src/farben.ts`); die eine
  Abweichung (Gelb = `--markiert`) prüft `ui/design/markierFarben.test.ts` gegen den Editor-Stil.
- Tabellen lesen: `tabellenZeilen` in `shared/protokolle/dokument.ts` (eine Lesart für Lese-Ansicht, Suche, später PDF).
- `useThema` liegt jetzt in `ui/design/useThema.ts` (vorher nur im Protokoll-Editor).

### Neu (Anmeldungen)

- **Erinnerung vor dem Termin (A9-3b).** Im Fenster „Mails“ gibt es den Reiter „Erinnerung“: bis zu drei Erinnerungen,
  je 1–30 Tage vorher (Vorschläge 1, 3, 7, 14 Tage oder eigene Zahl), beim Einschalten „3 Tage“. ChurchTools schickt sie
  von selbst an jede Person mit Platz – mit Datum, Ort, Anmelde-Nr. und Link zu „Deine Anmeldung“, ohne Bankdaten.
  Betreff, eigener Absatz und Gruß gelten für alle Erinnerungen und teilen sich die 1.000 Zeichen mit der Bestätigung.
  Schon Angemeldete bekommen neu eingeschaltete Erinnerungen auch. Ist ein Erinnerungstag schon vorbei, geht nur die
  zuletzt fällige noch an Spätangemeldete; ältere schaltet die Erweiterung ab. Die Karte „Mails“ zeigt die Tage.

### Intern (Anmeldungen)

- **Schritte der Routine nach ihrer Stellung** (`schrittFolge`): Bestätigung, je Erinnerung „warten“ + Mail, dann Löschen.
  Mit mehreren Mail- und Warte-Schritten fand „der erste Schritt dieser Art“ den falschen. Wegfallende Erinnerungen
  laufen erst ohne Mail auf heute (sonst 422 bzw. fielen Wartende aus dem Löschen); falsch Wartende werden neu gestartet,
  fällige Erinnerungen sind dabei aus. Nie eine `emailId` mitschicken – sie gehört zu genau einem Schritt (gemessen
  04.11.2026, Siebte Runde).

### Intern (Protokolle)

- **Wackler in den To-Do-Tests behoben:** `ToDos.test.tsx` und `ToDos.board.test.tsx` zeigen die To-Do-Seite, deren
  Einstellungen sich über die echte Personen-Ablage mit ChurchTools abgleichen. Im Test scheiterte die Abfrage („fetch
  failed“) erst nach dem Testende, und das `console.warn` kam, während Vitest die Umgebung schon schloss –
  „EnvironmentTeardownError: Closing rpc while onUserConsoleLog was pending“ machte die CI rot, obwohl alle Tests grün
  waren (PR #836). Beide Tests gleichen jetzt ohne Netz ab (`protokolle/src/ohneAbgleich.testutil.ts`); je ein Test
  prüft, dass der Abgleich darüber läuft. Die App selbst ist unverändert.

### Neu (Dienstplaner)

- **Reiter „Abwesenheiten“** (Bauplan E7-2c, Entwurf `e7-2-abwesenheiten.html`): dieselbe Seite wie in der Musik-App –
  Termine abhaken, Zeitraum eintragen, ändern, löschen, direkt in ChurchTools, für jeden (die eigenen Abwesenheiten
  braucht kein Recht). Der Platzhalter „Hier trägst du bald ein …“ ist weg; die Karte auf der Startseite führt hierher.
- **Eigene Dienste unter jedem Termin:** „Du bist eingeteilt: Ton“ bzw. „Angefragt: Gesang“. Wer einen solchen Termin
  abhakt, sieht in Rot „bitte auch den Dienst absagen“ – die Abwesenheit allein sagt dem Planer nichts.
- Der Filter nach Veranstaltung bildet sich wie in „Dienste“ aus den Terminen (jeder Name, der mehrfach vorkommt).

### Behoben (Musik-App + Dienstplaner)

- **Abwesenheiten auf schmalen Bildschirmen:** Zeitraum und Filter brechen um, statt dass der Filter-Knopf über den
  Rand ragt (gefunden bei der Abnahme E7-2c).

### Intern (Dienstplaner + Musik-App)

- Die gemeinsame Seite (`ui/abwesenheiten/AbwesenheitenSeite.tsx`) nimmt einen Zusatz je Termin (`terminZusatz`) und
  die Termin-Arten auch als Funktion der Termine. Die eigenen Dienste kommen in einem Aufruf aus
  `/persons/{ich}/servicerequests?only_future=true` (`shared/dienstplan/meineDienste.ts`).

### Neu (Musik-App)

- **Abwesenheiten jetzt auch in der Musik-App in ChurchTools** (Dienstplaner E7-2b, Alwin 04.11.2026: nur noch die
  Erweiterung zählt). Der Reiter „Abwesenheiten“ ist **für alle da, die die Musik-App öffnen** (Rechtekonzept E2,
  Alwin 04.11.2026 – auf dem NAS weiter nur fürs Musikteam), und schreibt direkt in ChurchTools: Termine abhaken, Zeitraum eintragen, ändern, löschen. Ändern bleibt
  derselbe Eintrag, denselben Zeitraum gibt es nie doppelt.

### Geändert (Musik-App)

- **Alle Abwesenheiten sehen gleich aus** – kein graues „in ChurchTools eingetragen“ mehr. Neue Einträge aus ChurchTools
  heraus tragen kein „[Musikteam]“ mehr (auf dem NAS schreibt der Server es weiter).
- **Löschen fragt immer nach** – „Abwesenheit löschen?“ mit Grund und Zeitraum, im Fenster selbst. Vorher fragte nur
  ein Eintrag, der direkt in ChurchTools gemacht wurde.

### Intern (Musik-App + Dienstplaner)

- Die Abwesenheiten-Seite ist ein **gemeinsamer Baustein** (`ui/abwesenheiten/`): Seite, Fenster, Helfer; Daten,
  Schreiben und Rahmen kommen je App von außen. `pages/Availability.tsx` ist nur noch der Rahmen der Musik-App. Die
  Tages- und Monats-Helfer liegen in `shared/ct/` (`wochen.ts`, `monate.ts`). Die Schreib-Hooks (`useCreateAbsence` …
  `useSaveAbsenceChanges`) sind weg – gesammelt gespeichert wird in der Seite, weiter erst anlegen, dann löschen,
  nacheinander. Der Dienstplaner bekommt die Seite mit E7-2c.

### Behoben (Anmeldungen)

- **Extras mit Komma im Namen zählen wieder mit.** Hieß ein Extra etwa „Bettwäsche, Handtuch“, zerfiel es beim
  Nachrechnen am eigenen Komma und fehlte im Betrag: Die Nachprüfung meldete „Betrag weicht ab“, und beim
  Nachrücken, Absagen, „Person dazu“ und Zurückholen schlug die Rückfrage einen zu niedrigen Betrag vor. Jetzt wird
  jedes Extra als ganzes Stück gesucht – wie die Antworten einer Mehrfachauswahl; beide nutzen dieselbe Regel.

### Intern (Dienstplaner + Musik-App)

- **Abwesenheiten direkt aus der Erweiterung – der Kern** (Dienstplaner E7-2a, Alwin 04.11.2026: nur noch die
  Erweiterung zählt, kein eigener Server). `shared/absences/abwesenheiten.ts` liest, trägt ein, ändert und löscht die
  eigenen Abwesenheiten über einen Anschluss (`ui/ct/abwesenheitPort.ts`) – für beide Apps; sichtbar wird er mit
  E7-2b/E7-2c. Gemessen 04.11.2026 als Spike:
  - **Ändern bleibt derselbe Eintrag** (`PUT`, ersetzt ganz) – der Server legt dafür noch neu an und löscht alt.
  - **Mit Uhrzeit gehen nur die Uhrzeiten mit:** Tage dazu lehnt ChurchTools mit 400 ab.
  - **Kein Doppel:** ChurchTools legt denselben Zeitraum zweimal an; der Kern prüft vorher – über alle eigenen
    Einträge, auch die in ChurchTools gemachten (kein Kennzeichen „[Musikteam]“ mehr, ein altes wird ausgeblendet und
    fällt beim Ändern weg).
  - **Einen Tag weiter lesen:** Einträge mit Uhrzeit liefert ChurchTools erst, wenn `to` nach ihrem Tag liegt – sonst
    fand die Doppel-Sperre ein Fenster am letzten Tag nie (in der Probe gegen die Test-Instanz gefunden).
  - **Löschen wird nachgelesen:** ChurchTools meldet immer Erfolg, auch ohne Wirkung.
  - **Gründe** aus `/event/masterdata` (deutsch, „Abwesend“ vorgewählt) statt über die alte Schnittstelle.
- `ladeAbwesenheiten` (Startseite des Dienstplaners) liest über denselben Anschluss.

### Neu (Dienstplaner, E7-1 – Alwin, 03.11.2026)

- **Anfragen beantworten:** Auf der Startseite unter „Für dich offen“ und im Reiter „Dienste → Meine“ stehen an jeder
  offenen Anfrage **Zusagen** und **Absagen** (Entwurf `e7-anfragen.html`, Variante A) – zusätzlich zur
  ChurchTools-App, mit denselben Wörtern. Absagen fragt nach einem freiwilligen **Grund**, den sieht, wer den Dienst
  plant. Ab zwei offenen Anfragen gibt es **„Alle zusagen“**. Nach dem Antworten bleibt die Zeile zehn Minuten lang mit
  **„Rückgängig“** stehen – so lange lässt ChurchTools es zu. Erlaubt ein Dienst kein Absagen, steht statt des Knopfs
  „Absagen geht hier nicht – bitte sprich mit dem Planer.“ Hat sich eine Anfrage inzwischen geändert (zurückgezogen,
  neu vergeben), wird nichts überschrieben: ein Hinweis, und die Liste lädt neu. Absagen und Rückgängig gehen auch
  ohne Recht auf den Dienst – wer ihn nicht plant, sieht den freien Platz nach der Absage gar nicht mehr (beim Prüfen
  als Nicht-Admin aufgefallen: Die Absage kam an, die Meldung sagte aber „gibt es nicht mehr“). Testfall TF-ABLAUF-20.

### Geändert (Dienstplaner)

- Die eigenen Dienste eines Termins stehen auf der Startseite und unter „Dienste“ in der Reihenfolge der Gemeinde (wie
  die Zeilen der Matrix), nicht mehr in der von ChurchTools – dort springt ein Dienst nach jeder Antwort nach hinten
  (beim Prüfen in der Test-Instanz aufgefallen).

### Intern (Dienstplaner)

- Der Schreibkern des Einteilens (`platzEinteilen`) ist jetzt ein Fall von `platzAendern` (frisch lesen, Konflikt statt
  Überschreiben, schreiben, nachlesen); Zusagen, Absagen und Rückgängig (`@shared/dienstplan/antworten`) benutzen
  dieselbe Regel. Gemessen 03.11.2026 als Nicht-Admin (`dienstplaner-planung/docs/messung-e7.md`).

### Neu (Dienstplaner, T2b – Alwin, 02.11.2026)

- **Dateien am Termin ändern** – wer den Termin ändern darf, hängt im Fenster „Dateien“ über **„Anhang hinzufügen“**
  Dateien an (auswählen oder hineinziehen, mehrere auf einmal) oder einen **Link** (Name und Adresse). Ein Tipp auf eine
  Datei zeigt – wie in ChurchTools – ein **kleines Fenster** mit Art, Größe, wann und von wem angehängt und **Öffnen**,
  **Umbenennen** (die Endung bleibt) und **Löschen** (mit Rückfrage). Wer nicht ändern darf, öffnet die Datei direkt.
  Dateien über **128 MB** stehen sofort rot da und gehen gar nicht erst hoch (ChurchTools lehnt sie sonst erst nach dem
  kompletten Hochladen ab); jede Datei zeigt beim Hochladen einen **Fortschritt in %**. Die Büroklammer steht für
  Berechtigte auch an Terminen ohne Dateien und öffnet dann gleich „Anhang hinzufügen“. Ohne „Hochladen und E-Mail
  schreiben“ – das kommt mit E8. Testfall TF-ABLAUF-19.
- Große Dateien brechen nicht nach einer festen Zeit ab: Die Zeitgrenze gilt für **Stillstand** (60 s ohne
  Fortschritt). Und nach einem Abbruch liest der Dienstplaner erst nach, ob die Datei trotzdem angekommen ist, bevor er
  „fehlgeschlagen“ sagt – sonst lädt man sie zweimal hoch. Jede Änderung zählt erst, wenn ChurchTools sie beim
  Nachlesen zeigt.

### Intern (alle Apps)

- Die Prüfung vor dem Hochladen (leer, zu groß, gleicher Name) steht jetzt in `@shared/dateien` (`pruefeHochladen`, die
  Grenze gibt die App mit); die Musik-App benutzt sie mit ihren 50 MB. `ui/ct/verbindung` hat `ctHochladen` – Hochladen
  mit Fortschritt nach denselben Regeln wie `ctAnfrage` (Bremse, CSRF-Token, Fehlerübersetzung).

### Geändert (Dienstplaner)

- **Matrix, „Infos & Dateien“ wie in ChurchTools:** Oben in jeder Zelle die Knöpfe **ⓘ** (Weitere Infos – hellblau,
  wenn es welche gibt) und **Büroklammer** (Anhang hinzufügen); darunter der Infotext grau hinterlegt zum Lesen und
  „Anhänge:“ mit den Dateien. Vorher sah man einem vorhandenen Text nicht an, dass er sich bearbeiten lässt (Alwin,
  03.11.2026, Entwurf `matrix-infos-bearbeiten.html` Variante D1). Ersetzt „+ Infos“ und „+ Datei“. ⓘ und Büroklammer
  sind – auch im Kopf der Termin-Ansicht – genau die Zeichen von ChurchTools (dessen Font Awesome, nichts kopiert).

### Behoben (Dienstplaner)

- **Die Matrix zeigt nach Änderungen in der Termin-Ansicht den neuen Stand:** Wer dort Infos speicherte oder Dateien
  änderte und mit „‹ Planen“ zurückging, sah bis zum Neuladen der Seite noch die alten (beim Prüfen von T2b in der
  Test-Instanz aufgefallen; die Infos betraf es seit T1). Jetzt lädt der Dienstplaner die Termine danach leise neu.

### Neu (Dienstplaner, T2a – Alwin, 02.11.2026)

- **Dateien am Termin** – die Büroklammer aus der Dienstplan-Liste von ChurchTools: Im Kopf der Termin-Ansicht steht sie
  neben dem ⓘ mit der Zahl der Dateien; antippen öffnet das Fenster „Dateien“ mit Art und Größe, ein Tipp öffnet die
  Datei bzw. den Link aus ChurchTools. In der Matrix steht unter den Infos je Datei eine Zeile (höchstens drei, dann
  „+ N weitere“), die dasselbe Fenster öffnet. Die Dateien kommen mit der Terminliste, ohne zusätzliche Anfrage; die
  Größe lädt das Fenster frisch nach – klappt das nicht, bleibt der bekannte Stand stehen. Dateien auf fremden Hosts und
  Links ohne `http(s)` führen nirgendwohin. Hochladen, Link anhängen, Umbenennen und Löschen folgen mit T2b.
  Testfall TF-ABLAUF-18.

### Intern (Dienstplaner)

- Die Dateizeile der Lied-Ansicht ist jetzt ein gemeinsamer Baustein (`ui/dateien/DateiZeile`), die Dateien am Termin
  benutzen ihn mit. `KopfKnopf` kann eine Zahl neben dem Symbol zeigen (`zahl`), auch am Handy.

### Neu (Dienstplaner, T1b – Alwin, 02.11.2026)

- **„Infos & Dateien“ in der Matrix** (Planen): eine eigene Gruppe über dem Ablauf (Entwurf `matrix-infos.html`,
  Variante 2) – je Termin die ersten zwei Zeilen der „Weiteren Infos“, so vergleicht man mehrere Termine auf einen Blick.
  Antippen öffnet dasselbe Fenster wie in der Termin-Ansicht; wer den Termin ändern darf, schreibt über „+ Infos“
  direkt in der Matrix, und die Zelle zeigt den Text sofort. Zuklappbar, auf dem Gerät gemerkt wie „Ablauf“; am Handy
  beim gewählten Termin. Die Dateien kommen mit T2 in dieselbe Gruppe. Testfall TF-ABLAUF-17.

### Geändert (Dienstplaner)

- **Noch keine Infos und man darf schreiben: das Fenster öffnet gleich mit dem Textfeld** – in der Matrix („+ Infos“)
  wie in der Termin-Ansicht (ⓘ). Vorher kam erst „Noch keine Infos“ und dann „Bearbeiten“ (aufgefallen beim Prüfen in
  der Test-Instanz). „Abbrechen“ schließt dann das Fenster.

### Neu (Dienstplaner, T1 – Alwin, 02.11.2026)

- **„Weitere Infos“ am Termin** – das „i“ aus der Dienstplan-Liste von ChurchTools (Entwurf `termin-einstellungen.html`,
  Variante B). Unter Datum und Uhrzeit steht der Anfang in einer Zeile, oben im Kopf ein ⓘ; beides öffnet das Fenster
  mit dem ganzen Text. Wer den Termin ändern darf (Admin, „Events bearbeiten“ für den Kalender oder Admin des Termins –
  gemessen), bearbeitet ihn dort: Textfeld mit Zähler, höchstens 4000 Zeichen wie ChurchTools. Dasselbe Feld wie
  „Weitere Infos“ in ChurchTools.
  - **Eine Absage bleibt bestehen:** ChurchTools setzt einen abgesagten Termin beim Speichern ohne diese Angabe wieder
    auf „findet statt“ (gemessen). Der Dienstplaner liest sie vorher frisch und schickt sie mit.
  - Hat jemand die Infos inzwischen anders gespeichert, wird nicht überschrieben: Das Fenster zeigt den Text aus
    ChurchTools und bietet „Ihre übernehmen“ oder „Meine speichern“.
  - Nach dem Speichern wird nachgelesen; kam es nicht an, steht „ChurchTools hat die Infos nicht übernommen“ da.
  - Testfall TF-ABLAUF-16.

### Intern (Dienstplaner)

- `DienstRechte.terminKalender` (`edit events`), `PlanSpalte.infos`, `darfTerminAendern` (derselbe Aufbau wie beim
  Ablauf, über `darfAblaufBearbeiten`). Demo: Termin 101 hat Infos, der Planer darf sie ändern.

### Behoben (Anmeldungen)

- **Startseite: „Plätze frei, wer rückt nach?“ auch ohne Platzgrenze.** Wartete jemand bei einer Veranstaltung
  ohne Platzgrenze, zeigten Kachel und Warteliste „nachrücken“, die Startseite unter „Braucht deine Aufmerksamkeit“
  aber nichts – sie rechnete die Regel selbst nach und verlangte dabei eine Grenze. Jetzt gilt dieselbe Regel
  (`wartenTrotzPlatz`); die Überschrift heißt dann „…: Plätze frei“ ohne Zahl.
- **Startseite zählt Personen auf der Warteliste, nicht Anmeldungen.** Die Zahl war schon immer die der Personen,
  der Text sagte „2 Anmeldungen warten“ – bei einer Familie mit zwei Kindern auf der Warteliste stimmte das nicht.
  Jetzt: „2 Personen warten auf der Warteliste.“

### Geändert (Anmeldungen)

- **Mehrfachauswahl lesbarer: „Fr, 14.05. · Sa, 15.05.“ statt „Fr, 14.05., Sa, 15.05.“.** Gilt im Fenster einer
  Anmeldung, auf der Druckliste und in der Tabelle. Steht in ChurchTools eine Antwort, die es im Formular nicht mehr
  gibt, bleibt der Text wie in ChurchTools – sonst verschwände sie still. Die Summenzeile zählt wie bisher je
  Antwort.

### Neu (Dienstplaner, E6b-2 L3 – Alwin, 02.11.2026)

- **„Live“ steuern:** Wer an einem Termin in einem Dienst mit „Live-Agenda steuern“ eingeteilt ist (genau die Regel
  von ChurchTools), bekommt in „Live“ unter dem Kreis **‹ Zurück**, **Weiter ›**, **− 1 Min** und **+ 1 Min** – vor
  dem Start nur **Starten**. Geschaltet wird im Live-Stand von ChurchTools: Die Live-Agenda dort und alle anderen
  Geräte folgen, und umgekehrt.
  - „Weiter“ und „Zurück“ überspringen Lieder ohne Dauer (wie ChurchTools) und weggelassene Punkte. ±1 Min ändert die
    Restzeit, der Punkt bleibt. Am Ende ist „Weiter“ gesperrt.
  - Der neue Stand steht sofort da; eine ältere Abfrage, die noch unterwegs war, überschreibt ihn nicht.
  - Vor jedem Schalten wird der Ablauf frisch gelesen. Hat ihn jemand geändert (Punkt davor gelöscht), wird die Stelle
    erst nachgezogen – sonst schaltete man vom falschen Punkt aus weiter.
  - Klappt das Schalten nicht, steht es daneben („Nicht übernommen – vermutlich hat gerade jemand anderes geschaltet.“
    bzw. „Nicht gespeichert – … Bitte noch einmal tippen.“).
  - Am Handy vier Symbolknöpfe ‹ › − + wie in der Live-Agenda von ChurchTools. Testfall TF-ABLAUF-15.

### Intern (Dienstplaner)

- `PlanSpalte.liveSteuern` aus `darfLiveSteuern` (eine Stelle in `planAus`); in der Demo darf „Ton“ steuern.

### Neu (Dienstplaner, E6b-2 L2 – Alwin, 02.11.2026)

- **„Live“ in der Termin-Ansicht** – der Live-Stand von ChurchTools zum Folgen, derselbe wie in dessen „Live-Agenda“
  (Ablaufpläne → „Live-Agenda ansehen“). Entwurf `e6b-2-live.html`, Variante A.
  - **Jetzt** mit Notiz (wie die Live-Agenda von ChurchTools), Zuständigen und den Infos der unter „Spalten“
    gewählten Gruppen, mitlaufende Lieder ohne Dauer, **Dann**, der Kreis mit der Restzeit (läuft ins Minus und wird rot: „+0:45 · über der Zeit“) und **Gesamt** mit der
    Abweichung in Worten („2 Min. später“). Darunter der ganze Ablauf: erledigte Punkte mit Haken, der aktuelle
    hervorgehoben, weggelassene durchgestrichen.
  - Folgt jedem Weiterschalten in ChurchTools nach spätestens 2,5 Sekunden – so oft fragt auch die Live-Agenda von
    ChurchTools. Nur solange „Live“ offen und sichtbar ist; gerechnet wird in der Uhr von ChurchTools, damit alle
    Geräte dieselbe Restzeit zeigen.
  - Noch nicht gestartet: „Jetzt · nach Plan“ folgt der Uhr. Nach dem letzten Punkt: „Ablauf vorbei“ mit Uhrzeit und
    Abweichung.
  - Antwortet ChurchTools kurz nicht, bleibt der letzte Stand stehen („Keine Verbindung – Stand von 10:08 Uhr. Wird
    wieder versucht.“).
  - Der Knopf steht an jedem Termin mit Ablauf (zum Vorbereiten); am Tag des Termins hat er einen roten Punkt, solange
    ChurchTools den Termin als gestartet führt. Bildschirm bleibt an, Vollbild wo möglich, Esc schließt.
  - Abweichung: Steht vor dem aktuellen Punkt ein weggelassener, rechnet die Live-Agenda von ChurchTools dessen Dauer
    mit ein, der Dienstplaner nimmt die Zeiten aus dem Ablauf (Test-Instanz: ChurchTools „−49 Minuten“, Dienstplaner
    „53 Min. später“ – laut Ablauf begann die Predigt um 12:50).
  - Steuern (‹ › − +) kommt mit L3. Testfall TF-ABLAUF-14.

### Geändert (Dienstplaner)

- **„Musik-App“ am Handy nur als Symbol** im Kopf des Ablaufs, im selben Kasten wie die Knöpfe daneben (Alwin,
  02.11.2026: „sieht sonst so komisch aus“). Am Rechner bleibt der Link mit Text.

### Intern (Dienstplaner)

- Der Demo-Ablauf hat eine ID wie in ChurchTools (die Live-Agenda braucht sie).

### Geändert (Musik-App + Dienstplaner)

- **Zuständige klappen direkt am Knopf auf** (Alwin auf Staging, 02.11.2026: „nach dem Klick ist die Position des
  Zuständigkeitsfensters nicht schön … entweder es kommt direkt aus diesem Button“). Statt eines Fensters an einer
  falschen Stelle der Seite steht die Liste jetzt unter den Kreisen – unten am Bildschirm darüber –, wie das Menü am
  Plus einer Zeile; Scrollen, Escape oder ein Tipp daneben schließen sie. Beim Drüberfahren färben sich nur noch die
  Kreise blau, statt eines Rahmens darum („wird nicht schön beim Hover angezeigt“).

### Geändert (Musik-App + Dienstplaner)

- **Info-Spalten als Tabelle** (Alwin, 02.11.2026: „Das mit den Spalten müssen wir irgendwie schöner hinbekommen“;
  Entwurf „Ablauf mit Info-Spalten“, abgenommen). Die Spalten haben keine feste Breite von 150 px mehr: Eine Spalte
  wird so breit wie ihr Inhalt (höchstens etwa 280 px, dann bricht der Text um), eine leere nur so breit wie ihr Name;
  der Punkt behält mindestens 380 px. Alle Zeilen teilen sich ein Raster – vorher rutschten die Spalten bei schmalerem
  Punkt nach links. Im Spaltenkopf steht, in wie vielen Punkten etwas eingetragen ist („Technik · 2“).
  - **Wird es eng** (iPad hochkant, viele Spalten), scrollt alles rechts vom Punkt waagerecht, der Punkt bleibt stehen.
    Rechts zeigt „›“, dass es weitergeht; steht in einer verdeckten Spalte etwas, trägt der Punkt ein Schildchen
    („Technik ›“), das dorthin scrollt.
- **Beim Bearbeiten stehen die Infos der gewählten Spalten unter dem Punkt** („Technik: …“) – vorher sah man dort
  nicht, was schon eingetragen war.
- **Die Kreise der Zuständigen sind antippbar** (Variante C): Direkt am Knopf klappt eine Liste mit allen Personen und
  ihrem Dienst auf, offene Dienste rot. Die Namen unter dem Titel bleiben. Bei Liedern öffnet der Punkt weiter das Blatt, die Kreise das
  Fenster.
- **Musik-App: nur Kürzel in den Kreisen** („in der eigenen App nur Initialen“). Auf dem eigenen Server blockte die
  Sicherheitsregel die Fotos aus ChurchTools – es blieb ein leerer Kreis. Im Dienstplaner (in ChurchTools) bleiben
  die Fotos; lädt eins nicht, steht das Kürzel da.

### Intern (Musik-App + Dienstplaner)

- `AblaufListe`: Punkt-Zelle (bei Liedern nur sie als Knopf, damit die Kreise ein eigener Knopf sein können), Spalten
  per `subgrid`, `useSpaltenSicht` misst verdeckte Spalten an den Köpfen; neu `ZustaendigeListe` (am Knopf, an `body`), `fotos`,
  `ResponsibleEntry.dienst`, `useAblaufBearbeiten({ infoSpalten })`. Gegenprobe: 20 Teile einzeln zurückgenommen,
  jeder macht Tests rot (die Matrix-Sonderregel für Infos war überflüssig – die schmale Form zeigt ohnehin nur den
  Titel – und ist entfernt). TF-ABLAUF-12, TF-EDIT-14.

### Intern (Dienstplaner, E6b-2 L1 – Alwin, 02.11.2026)

- **Kern für „Live“: der Live-Stand von ChurchTools** (`shared/ct/liveAgenda.ts`) – noch nichts Sichtbares, die
  Ansicht kommt mit L2. Der Dienstplaner liest und schreibt **denselben** Stand wie die „Live-Agenda“ von ChurchTools
  (alte Schnittstelle `loadAgendaLivePosition`/`saveAgendaLivePosition`, gemessen 02.11.2026 in der Test-Instanz,
  `dienstplaner-planung/docs/messung-e6b-2-live.md`), kein eigener Speicher.
  - Liste wie ChurchTools: Stelle 0 = nicht gestartet, dann alle Punkte ohne Überschriften **samt weggelassenen**,
    zuletzt Ende – sonst zeigte dieselbe Stelle etwas anderes als die Live-Agenda.
  - „Weiter“/„Zurück“ überspringen Lieder ohne Dauer (wie ChurchTools) und weggelassene Punkte (Alwin); Zusatzzeit
    ±1 Min als Gesamtwert, ohne den Beginn des Punkts zu verschieben (gemessen).
  - Daraus Jetzt, „mit“ (Lieder ohne Dauer), Dann, Restzeit (läuft ins Minus), Abweichung in Worten („2 Min. später“,
    abgeschnitten wie ChurchTools) und Ende; solange niemand gestartet hat, „Jetzt“ nach der Uhr.
  - Steuern darf, wer an dem Termin auf einem gültigen Platz in einem Dienst mit „Live-Agenda steuern“ eingeteilt ist
    – genau die Regel von ChurchTools (`darfLiveSteuern`, `Dienst.liveSteuern`). ChurchTools selbst prüft beim
    Speichern nichts (gemessen, auch ohne Admin).
  - Schreiben liest nach („nicht angekommen“ statt stillem Erfolg); vorübergehende Fehler zerstören keinen Stand.
  - Nach einer Ablauf-Änderung rechnet `stelleNachziehen` die Stelle neu, damit der aktuelle Punkt derselbe bleibt.
- **Ein Anschluss an die alte Schnittstelle für Regeln in `shared/`** (`AltAnfragePort`, im Browser
  `dienstplaner/src/altPort.ts`): Vorlieben und Live-Agenda nutzen ihn; vorher stand der Anschluss der Vorlieben als
  eigene Kopie da. `ablaufBeginn` liefert den Beginn eines Punkts als Zeitpunkt (eine Regel mit `ablaufUhrzeit`);
  `isValid` am Platz steht jetzt in `RohPlatz` statt als Zusatz im Organigramm.
- Demo des Dienstplaners kennt die Live-Agenda (für L2).

### Behoben (Musik-App)

- **Gerade Trennlinien im Lied-Menü** (Alwin, 02.11.2026: „Warum sind die Linien rechts und links so abgerundet?“).
  Seit dem Umbau zum Fenster (#779) bogen sich die Linien zwischen den Zeilen an beiden Enden nach unten: Sie hingen
  als Schatten an der Zeile, und die Zeile hat runde Ecken für die Hervorhebung. Jetzt ist die Linie ein eigenes,
  gerades Element über die volle Breite; die Hervorhebung bleibt rund.

### Intern (alle Apps)

- Wächter `ui/design/trennlinien.test.ts`: Eine Regel mit Rundung darf ihre Trennlinie nicht als
  `box-shadow: inset 0 1px 0` tragen. Gegenprobe: ohne den Fix meldet er genau die Zeile im Lied-Menü.

### Geändert (alle Erweiterungen)

- **„‹“ auch in Dienstplaner, Anmeldungen, Organigramm und Protokolle** (Alwin, 02.11.2026: „Wechselt ein Screen im
  Fenster, soll es einen Zurück-Pfeil geben“; Scheibe 2 nach dem Entwurf „Fenster mit Zurück“). Wo ein Fenster ein
  anderes ersetzt oder seine Seite wechselt, steht vor dem Titel „‹“ – ein Schritt zurück; das X schließt alles.
  - **Dienstplaner:** „Wer kann?“ aus einem Entwurf oder einem belegten Platz führt mit „‹“ dorthin zurück. Die
    Lied-Ansicht aus dem Punkt-Fenster hat „‹“ statt „Zurück“ unten, und kein „Schließen“ mehr neben dem X.
  - **Anmeldungen:** „Person dazu“ und „Zurückholen“ führen zur Anmeldung zurück, aus der sie kamen; die Bausteine
    „Nach Alter“, „Rabatt“, „Extra“ zu „Baustein hinzufügen“; „Veranstaltung verwalten“ hat zum ersten Mal einen Weg
    zurück zur Auswahl. Mail schreiben, Rundmail-Vorschau, „Anmeldung von Hand“ und „Sofort löschen?“: „‹“ statt
    „Zurück“ unten.
  - **Organigramm:** Von der Person zur Gruppe, weiter zur Ober- oder Untergruppe – „‹“ geht jeweils einen Schritt
    zurück. In den Schritten der Gruppe (Ändern, Aufnehmen, Rolle …) „‹“ statt „Zurück“ unten; aus „Umhängen?“ zurück
    zur Wahl des Ziels.
  - **Protokolle:** „Sitzung absagen“ mit „‹“ zurück zur Sitzung.
  - **Punkt-Fenster** (Musik-App und Dienstplaner): „Einfügen nach“ und „Zuständig“ mit „‹“; „Lied verknüpfen“ führt
    mit „‹“ zum Eintrag zurück.
- **Unten jetzt „Abbrechen · …“ wie in ChurchTools.** Bei einer Rückfrage („1 Mail jetzt senden?“, „Sitzung
  absagen“, „Umhängen?“) führt „Abbrechen“ dorthin zurück, wo man herkam – Geschriebenes geht nicht verloren. Bei
  einem Schritt nach vorn („Neue Person anlegen → Weiter“) bricht es ab wie das X.

### Intern (alle Erweiterungen)

- Wächter in `fensterAufbau.test.ts`: kein „Zurück“-Knopf unten mehr (das Muster erkennt auch `onClick={() => …}` –
  ein erster Entwurf hätte genau das übersehen, die Gegenprobe fand es). Organigramm mit einem Verlauf der Fenster,
  Dienstplaner merkt sich, woher „Wer kann?“ kam; `PreisFenster` trägt `ausNeu`. Gegenprobe: 24 Teile einzeln
  zurückgenommen, jeder macht Tests rot.

### Geändert (alle Apps)

- **Fenster nur zum Ansehen oder Wählen haben unten kein „Schließen“ mehr** (Alwin, 02.11.2026: „Schließen und X ist
  doppelt in dem Fenster“; Entwurf „Fenster mit Zurück“, abgenommen). Geschlossen wird mit dem X oben rechts, wie in
  ChurchTools; die Fenster werden kürzer. Das gilt auch für „Fertig“ und „Abbrechen“, wo sie nur schlossen
  (Tonart, Kapo, Abschnitte, Dateien, „Wer kann?“, Bausteine im Baukasten, Gruppe und Person im Organigramm …), und
  für Fenster, die gerade keinen eigenen Knopf haben (Ergebnis nach dem Senden, Laden). Fenster zum Bearbeiten
  behalten „Abbrechen“ neben „Speichern“.

### Neu (Musik-App)

- **„‹“ zurück ins Lied-Menü:** Transponieren, Kapo, Abschnitte, „Dateien verwalten“ und „Stammdaten …“ haben vor dem
  Titel einen Zurück-Pfeil; das X schließt ganz. Über den Stammdaten führen „‹“ und „Abbrechen“ im Arrangement-Fenster
  zurück zu den Stammdaten, ebenso beim Umbenennen zurück zu den Dateien; das X schließt beide. Im Liederheft führt
  „‹“ aus dem Formular „Neues Lied“ zurück zur Suche.
- **Version umbenennen zeigt den Dateinamen:** Unter dem Feld steht, wie die Datei in ChurchTools heißen wird
  („Datei in ChurchTools: Lied — Akustik (App).chordpro“). Alwin fragte, warum bei der einen Datei die Endung steht
  und bei der anderen nicht – bei einer Version setzt die App Liedtitel, „(App)“ und Endung selbst.

### Intern (alle Apps)

- `Sheet`: ohne eigene Knöpfe (`knoepfe={null}`) keine Fußzeile; neu `onAbbrechen` für Fenster über einem Fenster.
  `fensterAufbau.test.ts` meldet ein `cancelLabel` neben `knoepfe={null}` (16 tote Beschriftungen entfernt).
  `versionLiedTitel` liest den Liedtitel mit demselben Muster wie `versionNameOf`. Der Board-Test der Protokolle
  („Alphabetisch“) hing an einem festen Datum und fiel seit dem 02.11.2026 – die Fälligkeiten liegen jetzt weit in der
  Zukunft. Gegenprobe: 15 Teile einzeln zurückgenommen, jeder macht Tests rot. TF-EINST-21.
- Dienstplaner, Anmeldungen, Organigramm und Protokolle: Fensterwechsel und Schritte mit „‹“ folgen in einer zweiten
  Scheibe.

### Neu (Musik-App)

- **Dateien umbenennen** (Alwin, 30.10.2026: „wäre gut, wenn man die hochgeladenen Dateien irgendwo direkt umbenennen
  könnte“; Entwurf „Auswahl, Anzeige & Dateien“, Board 3). In **„Dateien verwalten“** hat jede Zeile einen **Stift**
  neben dem Papierkorb. Das Fenster zeigt den Namen zum Ändern und die **Endung fest daneben** – aus einem PDF wird
  kein Text. Der neue Name gilt für alle, in der App und in ChurchTools; eine gewählte Datei bleibt gewählt, Anmerkungen
  auf einem PDF bleiben (beides hängt an der Datei, nicht am Namen).
  - **Eine Version aus dem Editor** wird dort ebenso umbenannt: Im Feld steht nur ihr Name, und Tonart, Aussehen und
    die eigenen Anmerkungen gehen mit – wie beim Umbenennen im Editor.
  - Ein Name, unter dem das Notenblatt zur Version würde („… (App)“), geht nicht; ebenso nicht der Name einer anderen
    Datei daneben. Was ChurchTools ablehnt, steht im Fenster.

### Intern (Musik-App)

- `PATCH /files/<id> {name}` gemessen an der Test-Instanz (31.10.2026, `musik-planung/docs/messung-datei-umbenennen-31.10.md`,
  Mess-Skript `server/scripts/probe-datei-umbenennen.ts`): 204, Name wirklich geändert, ID/Adresse/Inhalt bleiben.
  `dateiUmbenennen` im geteilten Kern (Server und Erweiterung) liest danach nach – ein 204 ohne Wirkung wird zum Fehler.
  Neue Route `PATCH /api/songs/:songId/arrangements/:arrangementId/files/:fileId`. Die Namensregel `neuerDateiname`
  gilt im Fenster und im Kern. Was beim Umbenennen einer Version mitgeht, steht jetzt an einer Stelle
  (`umbenannteVersionMitnehmen`) – Editor und Dateiverwaltung rufen beide sie. Der E2E-Stub benennt wie ChurchTools
  wirklich um; `e2e/dateien-umbenennen.spec.ts` geht die Kette mit echtem Server durch (und ist der einzige Test, der
  die Route selbst bemerkt). Gegenprobe: 21 Teile einzeln zurückgenommen, jeder macht Tests rot. TF-EINST-09,
  TF-EXT-05.

### Geändert (Musik-App)

- **Lied-Menü: „Akkorde & Text · Nur Text · Datei“ als drei gleichrangige Zeilen** (Alwin, 30.10.2026: „irreführend,
  dass man unter Nur Text eine PDF wählt“; Entwurf „Auswahl, Anzeige & Dateien“, abgenommen). „Nur Text“ steht
  immer direkt da; die hochgeladenen Dateien (PDF oder Bild) liegen unter **„Datei ›“** mit ihrer Zahl daneben – bei
  genau einer Datei ist sie direkt wählbar. Die gezeigte Datei steht in Blau neben „Datei“. Unter der Auswahl steht für
  Berechtigte, wo umbenannt und gelöscht wird.
- **„Bearbeiten“ ohne Unterseite:** „Im Editor öffnen“, **„Dateien verwalten“** (vorher „Dateien …“ auf der
  Unterseite „Dateien · Stammdaten ›“) und „Stammdaten …“ stehen direkt da.

### Neu (Musik-App + Dienstplaner – Alwin, 30.10.2026)

- **Einen Punkt an einer bestimmten Stelle einfügen** – nicht mehr nur am Ende. Entwurf `einfuegen-entwurf.html`,
  abgenommen 30.10.2026 (A + B, am PC wie ChurchTools).
  - Im Fenster „Neuer Eintrag“ steht **„Einfügen nach“** (vorgegeben „Am Ende“); ein Tipp zeigt alle Punkte zur Wahl.
  - Im Fenster eines Punkts links unten **„Darunter einfügen“** (gesperrt, solange dort etwas ungespeichert ist).
  - **Am Rechner** erscheinen beim Drüberfahren neben dem Stift ein **Plus** – „Programmpunkt/Lied/Überschrift
    dahinter einfügen“ bzw. „… davor einfügen“, wie in ChurchTools – und ein **roter Papierkorb** mit derselben
    Rückfrage wie „Eintrag löschen“. Am Handy erscheinen sie nicht.
- **„Weitere Einstellungen“ beim Anlegen:** Infos je Gruppe, „Vor Gottesdienstbeginn“ und „An diesem Termin
  weglassen“ lassen sich gleich beim Anlegen setzen (zum Aufklappen). „Vor Gottesdienstbeginn“ startet mit der Seite der
  gewählten Stelle.

### Geändert (Musik-App + Dienstplaner)

- **„Vor Gottesdienstbeginn“ verschiebt nur noch diesen einen Punkt** (Alwin, 30.10.2026): Eingeschaltet rückt er
  direkt über „Beginn“, ausgeschaltet direkt darunter; alle anderen Punkte bleiben auf ihrer Seite – auch bei
  Überschriften (nur sie selbst). Vorher wanderte die Grenze, und alle Punkte darüber bzw. darunter wechselten mit. Der
  Hinweis am Schalter sagt, wohin der Punkt beim Speichern rückt.

### Intern (Musik-App + Dienstplaner)

- `vorlaufUmschalten` (ersetzt `beginnPositionFuer`), `anDieStelle` als eine Regel für Einfügen und Zurückholen,
  `angelegtePruefen` (frisch nachlesen statt der Antwort trauen), `vorlaufAnDerStelle`; `MenueListe` als gemeinsames
  Menü für den grünen Kopfknopf und das Plus an der Zeile; Fensterknopf-Art `link`; das Menü am Plus der Zeile hängt an `body` (`useAufklapp` kennt dafür `menue`), sonst schnitt die Ablauf-Karte es ab; ein `infosSchema` für Gesehen,
  Ändern und Anlegen. Gegenprobe: 15 Teile einzeln zurückgenommen, jeder macht Tests rot. TF-EDIT-15.

### Behoben (Musik-App)

- **Eigene Anmerkungen bleiben beim Umbenennen einer Version erhalten.** Ein neuer Versionsname ist intern ein neuer
  Schlüssel; Striche, Texte und Zoom lagen danach unter dem alten und waren auf jedem Gerät unsichtbar (gefunden beim
  Bau von #812). Jetzt gehen sie mit – kopiert, nicht verschoben, und über den normalen Upload-Weg auch aufs Konto.
  Eine **neu** angelegte Version bekommt weiterhin keine: Ihr Text ist ein anderer, die Striche säßen falsch.
  Grenze: Die Anmerkungen **anderer** Teammitglieder zu dieser Version liegen in deren Konto und bleiben beim alten
  Namen.

### Intern (Musik-App)

- `anmerkungenMitnehmen` in `services/annotations.ts` – welche Schlüssel dazugehören, entscheidet `versionKopien`
  (dieselbe Regel wie beim Schlüssel-Umzug vom 07.10.2026), nur der eigene Namensraum, Upload über `pushField`.
  Aufgerufen in `useChartEditor` beim Umbenennen, vor `selectVersion`.

### Behoben (Musik-App)

- **Geteiltes Gerät in der Erweiterung:** Meldete sich nach A jemand anderes in ChurchTools an (oder wurde eine Person
  simuliert), lag alles von A noch im Browser – die Erweiterung hat kein eigenes Abmelden. Was A ohne Netz geändert
  und nicht mehr hochgeladen hatte (Tonart, Kapo, Striche), landete dann **auf Bs Konto**, und bis zum Abgleich sah B
  As Werte und zwischengespeicherte Abläufe. Jetzt merkt sich das Gerät, für wen es zuletzt lief; wechselt die Person,
  wird es zuerst geräumt wie beim Abmelden der Server-App (`clearDeviceData`). Hochgeladen wird erst, wenn feststeht,
  wer angemeldet ist. Wie beim Abmelden gilt: Was A noch nicht hochgeladen hatte, ist dann weg statt bei B.

### Neu (Musik-App)

- **„Lieder öffnen mit: Akkorde & Text | Nur Text“** unter „Mehr › Während des Spielens“ (Alwin, 30.10.2026: „Für
  Sänger würde es Sinn machen, dass man voreinstellen kann, dass immer Nur Text als erstes gewählt ist“). Mit „Nur
  Text“ öffnet jedes Lied ohne Akkorde, an dem man selbst noch nichts gewählt hat; wer an einem Lied „Akkorde & Text“
  wählt, behält das für dieses Lied. Die Wahl gilt **auf allen eigenen Geräten** und geht der Gemeinde-Einstellung
  „PDF zuerst“ vor. Ein Lied ohne Text zeigt weiter sein Dokument.

### Behoben (Musik-App)

- **Nach dem Speichern im Editor sieht das Lied aus wie vorher** (Alwin, 30.10.2026: „soll bitte genau die Ansicht,
  mit dem gleichen Aussehen von vorher erscheinen, nicht wieder zurück in die Ursprungsansicht“). Schrift, Spalten
  und „Nur Text“ gelten je Version – eine im Editor neu gespeicherte Version startete deshalb mit Schrift 20, einer
  Spalte und Akkorden. Jetzt übernimmt sie Schrift, Spalten, Nur Text, Kapo und Zählweise der Version, aus der sie
  entstand. Dasselbe beim Umbenennen einer Version (neuer Name = neuer Schlüssel): dort geht alles mit, auch Tonart und
  Abschnitts-Transponierung.

### Intern (Musik-App)

- `einstellungenMitnehmen` in `utils/songVersions.ts` (vor `selectVersion`, nichts überschreiben, über `setLsVersion`
  auch ans Konto). Persönliche Konto-Einstellungen unter der Pseudo-Lied-ID `KONTO_ID = 0` (`worship_start_0`, neue
  Einstellungsart `start` in `SETTINGS_BASES`): `pullSettings` fragt sie immer mit, `GET /api/settings` ergänzt sie;
  Team-Notizen fragen nur echte Lieder ab und nehmen sie nie mit. Regel in `standardAnsicht.ts` (`liedStart`,
  `standardQuelle`), angewandt in `loadSettings` – damit auch in „Als PDF teilen“ und im Ablauf-PDF.
- Bekannt, nicht behoben: Anmerkungen einer umbenannten Version bleiben unter dem alten Schlüssel liegen.

### Neu (Protokolle, S7-3)

- **Board** im Reiter „To-Dos“ (Alwin 30.10.2026): „Liste | Board“; nach Status (Offen · In Arbeit · Erledigt) oder nach
  Person, „+ Neues To-Do“ je Spalte mit Vorbelegung.
- **Ziehen:** Maus über die ganze Karte, am Handy lange drücken (~0,4 s). Nach Status ändert es den Status, nach Person
  tauscht es nur die gezogene Person. Gibt ein Mitglied sein eigenes To-Do ab, fragt die Seite vorher.
- **Sortieren:** Dringlichkeit · Bis-Datum · Alphabetisch · Manuell (eigene Reihenfolge per Ziehen, auch in der Liste).
- **Verlauf „Zuständig“:** jeder Wechsel der Zuständigen steht jetzt im Verlauf – im Board, im Fenster, im Editor und
  beim Verschieben in eine andere Gruppe.
- **Gemerkt je Benutzer, auf allen Geräten:** Ansicht, Einteilung, Filter, Sortierung und Reihenfolge liegen in einer
  Datei am eigenen ChurchTools-Konto (vorher nur im Gerät).

- Beim Prüfen in der Test-Instanz gefunden und behoben: Ein To-Do mit zwei Zuständigen steht nach Person in zwei
  Spalten; Umordnen in der einen trug die Person der anderen aus (gleiche Zieh-Kennung). Jetzt je Spalte eindeutig.

- Ebenfalls in der Test-Instanz gefunden: Der Spiegel der Einstellungen im Gerät galt je Browser, nicht je Person – an
  einem geteilten Gerät bekam die zweite Person die Einstellungen der ersten (und in ihre Datei). Jetzt je Person.

- Am iPhone gefunden: Das Bild unter dem Finger war breiter als die Karte, der Inhalt brach anders um. Jetzt genau so
  groß wie die gezogene Karte.

### Intern

- `shared/ct/personenAblage.ts` verallgemeinert (Präfix/Dateiname als Parameter, `holeDaten`, `mischeEin`) statt einer
  zweiten Ablage; der Browser-Anschluss liegt jetzt in `ui/ct/ablagePort.ts` (Musik-App und Protokolle).
- `useZiehSensorenLangDruecken` und `WahlKnopf` in `ui/bedienung` für alle Apps.

### Behoben (alle Apps)

- **Fenster erscheinen wieder zuverlässig – nie mehr nur der dunkle Schleier.** iOS meldete manchmal noch eine
  Bildschirmtastatur, die längst zu war (nach dem Schreiben, nach einer Weile im Hintergrund). Jedes Fenster sparte
  dann unten Platz für sie aus und behielt selbst keinen: Man sah nur die Unschärfe, erst ein Neustart der App half
  (iPad: „Einstellungen“ im Organigramm; iPhone: Lied-Menü nach dem Editor). Eine Tastatur zählt jetzt nur noch, wenn
  gerade in einem Feld geschrieben wird – und ein Fenster behält in jedem Fall genug Höhe für Kopf und Knöpfe.
- **Untere Reiterleiste in der ChurchTools-App ganz über dem Home-Strich.** Am iPhone lagen die Beschriftungen bisher
  zum Teil im Strich-Bereich, die runden Ecken schnitten „Organigramm“ und „Neue Gliederung“ an. Gilt für alle
  Erweiterungen mit Reiterleiste; im Browser bleibt sie wie sie ist.

### Behoben (Organigramm)

- **Präsentation: „Zurück“ und „Weiter“ über dem Home-Strich.** Die Fußleiste lag am iPhone zu tief und wurde von
  den runden Ecken angeschnitten.

### Geändert (alle Apps)

- **Was in einem Umschalter gewählt ist, sieht man jetzt sofort: blau umrandet, zart blau hinterlegt, blaue Schrift**
  (Alwin, 30.10.2026: im Tempo-Fenster nicht gefunden, wo der sichtbare Puls an ist; Entwurf „Auswahl, Anzeige &
  Dateien“, Variante B). Vorher war das Gewählte nur eine Stufe heller grau – im Dunkeln kaum zu unterscheiden. Gilt
  für alle Umschalter aller Apps: Tempo-Fenster (Schläge je Takt, Sichtbarer Puls, Klick), Liederliste, Abwesenheiten,
  Dienstplaner, Protokolle-Suche, Anmeldungen. Volles Blau bleibt den Knöpfen, die etwas tun („66 in ChurchTools
  speichern“).

### Intern (alle Apps)

- `auswahlKnopfAn` setzt Rand `--blue`, Fläche `--blue-soft`, Schrift `--blue-ink`; der Farbwert `--seg-on` ist weg.
  Sechs Stellen hatten Rand und Schrift über dem Baustein selbst nachgezogen – die Zeilen sind entfernt. Der verbundene
  `Segment` (Dienstplaner) hat dafür einen durchsichtigen Rand. Wächter `ui/design/auswahlBlau.test.ts`.

### Geändert (alle Apps)

- **Die Release-Seite auf GitHub zeigt nur noch die Änderungen der App, die veröffentlicht wird** (Alwin, 30.10.2026:
  „wenn ich einen Release einer App mache, sollen auch nur die Features dieser einen App oder Erweiterung da
  erscheinen“). Vorher hing beim Musik-App-Release eine Liste aller Pull Requests seit dem letzten Tag dran – auch die
  von Protokollen, Organigramm, Dienstplaner und Anmeldungen. Jetzt stehen dort unter „Was sich geändert hat seit …“
  die Punkte Neu, Geändert und Behoben aus dem CHANGELOG, die diese App nennen oder alle Apps betreffen. Die
  Erweiterungen bekommen dieselbe Liste; vorher hatten sie gar keine.

### Intern (Release-Beschreibung)

- `scripts/release-notizen.mjs`: Abschnitte aus `CHANGELOG.md` und `changelog.d/` beim Tag minus denselben beim vorigen
  stabilen Tag derselben App (gleiches Präfix, ohne `-rc`), verglichen am Text – so gilt ein Eintrag, den ein
  Musik-App-Release aus `changelog.d/` ins CHANGELOG schiebt, beim nächsten Erweiterungs-Release nicht wieder als neu.
  `release.yml`, `erweiterung-release.yml` und `anmeldungen-release.yml` rufen es auf (`fetch-depth: 0`),
  `generate_release_notes` ist aus.
- `npm run changelog -- --pruefen` verlangt in jeder gezeigten Überschrift (Neu/Geändert/Behoben/Entfernt/Sicherheit)
  die App in der Klammer – sonst landete der Eintrag in keiner Release-Beschreibung.

### Neu (Dienstplaner, E6b-1 – Alwin, 30.10.2026)

- **„Ablauf zeigen“** in der Termin-Ansicht: der Ablauf ruhig im Vollbild – „wie ein Hintergrundbild am Handy“.
  Entwurf `e6b-anzeige.html`, abgenommen 30.10.2026.
  - Oben links die Uhr (Gemeinde-Zeit, läuft mit) und der Tag, rechts Titel, Beginn und Ende; darunter alle Punkte mit
    Zeit, Dauer, Titel, Zuständigen und den Infos der unter „Spalten“ gewählten Gruppen. Weggelassene Punkte fehlen.
  - Nichts hervorgehoben, nichts verstellbar: Die Schrift passt sich an, damit alles auf einen Blick passt (einspaltig,
    höchstens 1100 px breit); reicht es selbst klein nicht, wird gescrollt.
  - Farben folgen ChurchTools (hell oder dunkel). Nur **Vollbild** (wo der Browser es kann, auch Taste F) und
    **Schließen** (auch Esc); der Bildschirm bleibt an, solange die Anzeige offen ist.
  - Die Live-Steuerung bekommt später einen eigenen Knopf.

### Geändert (Dienstplaner)

- **„Ende“ heißt jetzt: wann der letzte Punkt des Ablaufs vorbei ist** – ohne „ca.“ (Alwin, 30.10.2026: „Ist ja klar,
  dass es nur so endet, wenn alles nach Plan läuft“). Vorher stand „Ende ca.“ mit dem Ende des Termins aus ChurchTools,
  das mit dem Ablauf nichts zu tun haben muss. Termin-Ansicht und „Ablauf zeigen“ rechnen wie der Balken „Ende“ der
  Matrix (`ablaufEnde`); ohne Ablauf steht kein Ende da. Die Startseite zeigt bei „Als Nächstes“ nur Tag und Beginn.

### Behoben (alle Erweiterungen)

- Wechselte die Breite über die Handy-Grenze (Handy quer drehen), baute die Seite sich neu auf – offene Fenster und
  Bearbeiten gingen zu. Der Rahmen hat jetzt mit und ohne Leiste unten denselben Aufbau.

### Intern (E6b-1)

- `useWakeLock` nach `ui/bedienung/` (Musik-App und Dienstplaner), neu `ui/bedienung/useVollbild.ts` – das Organigramm
  nutzt ihn für die Präsentation statt eigener Vollbild-Logik. `tagLang` in `shared/ct/datum.ts`.
- Gemeinsamer Wert `--ebene-vollflaeche` (2500) für alles, was die ganze Fläche über der Leiste von ChurchTools deckt
  (App-Vollbild, Präsentation, „Ablauf zeigen“) – vorher stand die Zahl an jeder Stelle selbst, und die Anzeige lag mit
  1000 unter der Leiste (1040, in der Test-Instanz gefunden). Wächter `ui/design/ebeneVollflaeche.test.ts`.
- Neuer Testfall TF-ABLAUF-13.

## [2.38.0] – 2026-10-30

**Überblick.** Musik-App: der **Lied-Editor** L1–L6 (Akkorde als Kärtchen, Ablauf, Liedinfo aus ChurchTools, Akkord-Leiste,
„Einfügen“, „Nur Text“); **Seiten und Liedblatt im ChurchTools-Look** (Seitenköpfe, Kopf mit Lied-Leiste, Fußleiste
„Zurück · Nächstes Lied · Weiter“, Lied-Menü als Fenster in der Mitte); **„zuletzt gesungen“** in den Liedlisten und im
Lied-Menü; Abwesenheiten wie im Dienstplaner; am iPhone gemessener unterer Rand, Plus wie in ChurchTools, Editor-Kopf
unter dem Band, keine hängenden Hover-Farben. Alle Apps: Fenster im Aufbau von ChurchTools (F1–F5). Aus dem anderen
Teil des Repos (eigene Erweiterungen): Dienstplaner E6 (Ablauf in der Planen-Matrix, Infos je Dienstgruppe),
Anmeldungen A8–A9 und U1–U2, Protokolle S2–S7 und K1–K2, Organigramm O2–O7b.

### Geändert (Musik-App)

- **Einführung im Liedblatt nachgezogen (Scheibe B5).** Schritt 1 nennt jetzt auch „Weiter“ und „Zurück“ unten,
  Schritt 2 das neue Fenster des Lieds (Tonart und Kapo, Akkorde oder nur Text, Version, „Bearbeiten“, zuletzt
  gesungen). Die Einführung bleibt bei Version `chart-v9` – nur neue Nutzer sehen sie automatisch (Alwin, 28.10.2026).

### Intern (Musik-App)

- `e2e/blatt-einfuehrung.spec.ts` klickt die Einführung im Liedblatt in allen Größen und im Scroll-Modus durch: Fehlt
  das Ziel eines Schritts, überspringt sie ihn sonst stillschweigend.

### Neu (Protokolle, S7-2b)

- **To-Dos aus einem Protokoll-Entwurf im Fenster ändern** (Alwin 30.10.2026): Text, Löschen und Gruppe gehen jetzt
  auch dort – der Entwurf wird nachgezogen. Text ändert sich mit, Löschen nimmt die Aufgabe heraus, eine andere Gruppe
  macht daraus einen Absatz „… – an „Jugend“ abgegeben“ (das To-Do lebt dort weiter).
- Schreibt gerade jemand am Protokoll, wird nichts gespeichert; das Fenster sagt, wer.

### Intern

- Kein eigener Schreibweg: Sperre nehmen, Dokument per reiner Regel (`shared/protokolle/nachziehen.ts`) ändern, normal
  speichern mit dem Abgleich des Editors, Sperre freigeben – auch nach einem Fehler.

### Intern (alle Apps)

- **Die CI prüft jetzt auch die manuellen Testfälle** (`npm run testplan -- --pruefen`). Der Schritt fehlte: TF-EDIT-14
  kam mit der ungültigen Priorität „mittel“ auf main – lokal rot, in der CI grün. Priorität auf „normal“ gesetzt.

### Behoben (Musik-App)

- **Scroll-Modus: Ganz unten ist das letzte Lied gewählt** (Scheibe B4, 30.10.2026). Gewählt wird das Lied in der
  Bildmitte; ein kurzes letztes Lied (kürzer als eine halbe Bildschirmhöhe) erreichte die Mitte nie – ganz unten
  zeigten Kopf und Ablauf-Leiste das vorletzte Lied. Jetzt gilt am Rand das erste bzw. letzte Lied
  (`seiteInDerMitte`).

### Intern (Musik-App)

- B4 durchgesehen: Ablauf-Leiste folgt im Scroll-Modus und scrollt mit (neuer E2E-Test), Tipp in die Mitte, Pedal,
  Dunkelmodus und Logo unverändert.

### Neu (Protokolle, S7-2a)

- **Fenster „To-Do“** (Alwin 30.10.2026): Ein Tipp auf ein To-Do im Reiter „To-Dos“ öffnet es – Text, Gruppe, Bis,
  Status, Zuständige (auch niemand oder jemand außerhalb der Gruppe), neue Notiz, Verlauf und Löschen (nur vermerkt).
  Gespeichert wird nur, was geändert wurde – hat inzwischen jemand anderes abgehakt, bleibt das.
- **„Auf Karte anzeigen“**: je ein Schalter bei „Notizen“ und „Aus welcher Sitzung“ – dann zeigt die Karte die letzte
  Notiz bzw. die Sitzung (mit Sprung ins Protokoll). Für alle gespeichert.
- **„Neues To-Do“** ohne Protokoll, für Leitung und Mitglieder; ohne Zuständige ist es ein To-Do der Gruppe.
- **Gruppe wechseln** verschiebt das To-Do (neu in der anderen Gruppe, das alte als gelöscht vermerkt).
- To-Dos aus einem **Protokoll-Entwurf**: Text, Gruppe und Löschen ändern sich dort (das Nachziehen aus dem Fenster
  folgt mit S7-2b).

- **Namen statt „Person 1“** (Test-Instanz 30.10.2026): Mitglieder sehen die Mitgliederliste oft nicht und sahen
  deshalb im Fenster, auf der Karte, im Editor und bei „Nach Person“ nur Nummern. Jetzt speichert, wer schreibt, seinen
  Vornamen am Verlauf mit; man selbst ist immer bekannt. Wer nie schrieb: „eine weitere Person“ bzw. „jemand“.

- „Auf Karte anzeigen“ bei „Aus welcher Sitzung“ nur noch, wenn das To-Do aus einer Sitzung stammt. Ist die Sitzung
  älter als die geladene Übersicht, steht „Aus einer älteren Sitzung.“ statt fälschlich „Ohne Sitzung angelegt.“.

### Intern

- Ein Schreibweg für To-Dos aus der Übersicht (`protokolle/src/todoSchreiben.ts`) – auch die Status-Marke nutzt ihn.
- Verschieben legt erst an (nachgelesen), dann wird das alte vermerkt; scheitert das Zweite, steht es doppelt statt
  nirgends, mit Hinweis.
- Ein Ort für den Namen im Verlauf: `mitNamen` in den beiden Schreibtoren (`aufgabenSchreiben`, `aufgabeAendern`),
  angezeigt über `nameFuer`/`nameAusListe`/`weitereZustaendige` – Karte, Fenster, Editor und fester Punkt gleich.

### Neu (Dienstplaner und Musik-App, E6-4 – Alwin, 30.10.2026)

- **Infos je Dienstgruppe** („Technik: Mikro 1“, „Musik: Intro leise“) – in ChurchTools gab es sie schon, die Apps
  zeigten sie nicht. Entwurf `e6-infos-spalten.html`, abgenommen 30.10.2026.
  - **Ansehen am Rechner:** Neben „Bearbeiten“ steht der Knopf **„Spalten“**. Er listet die Dienstgruppen, deren Infos
    man in ChurchTools sieht, mit der Zahl der Punkte, an denen schon etwas steht. Angehakt = eigene Spalte rechts im
    Ablauf, wie im Ablaufplan von ChurchTools. Die Wahl merkt sich das Gerät; ohne Haken bleibt alles wie bisher.
  - **Am Handy:** Die angehakten Gruppen stehen als Zeile „Technik: …“ unter dem Punkt.
  - **Bearbeiten im Punkt-Fenster:** Unter „Bemerkung“ der Abschnitt „Infos je Gruppe“ mit einem Feld je sichtbarer
    Gruppe; leer lassen = keine Info. Gespeichert wird je Gruppe einzeln – die Infos anderer Gruppen bleiben
    unangetastet. Hat jemand dieselbe Info inzwischen geändert, fragt das Fenster wie bei den übrigen Feldern.
  - **In der Matrix keine Infos** (dort ist kein Platz für Spalten je Gruppe).
- **Bekannt:** Bearbeitet jemand einen Punkt in der Ablauf-Ansicht von ChurchTools selbst, löscht ChurchTools alle
  Infos dieses Punkts (gemessen 22.10.2026, gemeldet als Entwurf `docs/churchtools-meldung-gruppen-infos.md`).

### Intern (E6-4)

- `ablaufZeileAus` liefert `infos` (aus `serviceGroupNotes`, dieselbe Auswahl wie beim Mitschreiben); `punktStand`
  vergleicht sie beim Speichern je geänderter Gruppe.
- Schreibkern: `PunktAenderung.infos` (Gruppe → Text, leer = löschen) schreibt je Gruppe über
  `PUT/DELETE …/items/{id}/servicegroups/{gruppe}` (gemessen E6-4-0); nur Infos geändert → der Punkt selbst wird nicht
  geschrieben. Das Server-Schema der Musik-App lässt `infos` durch.
- Welche Gruppen man sieht, steht an EINER Stelle (`infoGruppen`, `dienstgruppenSichtAus` in `shared/ct/dienstRechte.ts`)
  – für den Dienstplaner und für die Rechte der Musik-App (Server und Erweiterung, neues Feld `infoGruppen`).
- Neu `ui/ablauf/InfoSpalten.tsx` (Knopf) und `infoSpaltenWahl.ts` (Wahl, gemerkt über den gemeinsamen Gerätespeicher
  `ui/bedienung/geraet.ts`, dort neu `zahlen` neben `texte`); `AblaufListe` mit
  `infoSpalten`. Demo: Infos an drei Punkten, Schreiben je Gruppe wie gemessen.

### Geändert (Musik-App)

- **Liedblatt-Fußleiste im ChurchTools-Look (Scheibe B3).** Unten stehen jetzt „‹ Zurück“ mit Rahmen, in der Mitte
  „Nächstes Lied: …“ und „Weiter ›“ in Blau – dieselben Knöpfe wie im Kopf. Am Handy nur die beiden Pfeile und
  „Nächstes: …“. Die Punktreihe ist weg: Zu einem Lied springt man über die Ablauf-Leiste oben. Die Seitenangabe bei
  mehrseitigen Liedern bleibt als Schild auf dem Blatt (Alwin, 30.10.2026).

### Intern (alle Apps)

- `KopfKnopf` kann `symbolHinten` (Symbol hinter dem Wort, „Weiter ›“).

### Neu (Anmeldungen, U2-4 – Zeilen anheften)

- **Stecknadel am Zeilenanfang** im Bereich „Anmeldungen“ (je Anmeldung und je Person): heftet eine Zeile oben an. Sie
  bleibt beim Sortieren oben (darunter gilt die Sortierung weiter) und steht nur in den Reitern, in die sie ohnehin
  gehört. Gemerkt nur auf diesem Gerät, je Veranstaltung; was es nicht mehr gibt, fällt beim nächsten Anheften aus dem
  Speicher. Mit Maus erscheint die Nadel beim Darüberfahren, am Handy steht sie immer da; die Nadel-Spalte bleibt links
  stehen, auch am Handy. Bei „Abgesagt“ gibt es keine Nadel.

### Intern (U2-4)

- **Ein Gerätespeicher für die Erweiterungen:** Das Organigramm hatte eine eigene Kopie von „Im Gerät merken“ – es nutzt
  jetzt wie Dienstplaner und Protokolle `ui/bedienung/geraet.ts`, die Anmeldungen ebenso. Test des Bausteins selbst in
  `ui/bedienung/geraet.test.ts`. Die Musik-App behält `lokalSpeicher.ts` (meldet zusätzlich einen vollen Speicher).
- `personSchluessel` (`tabelle.ts`): ein Schlüssel je Personenzeile für Zeile und Nadel.

### Behoben (Protokolle)

- **To-Dos: Hover-Farben nur mit Maus** – drei `:hover`-Regeln aus S7-1 (#795) standen nicht in `@media (hover: hover)`
  (Status-Marke, Aufgabentext, „Ältere erledigte zeigen“). Am Handy wäre die Farbe nach dem Antippen hängen geblieben; der
  Wächter `ui/design/hoverNurMaus.test.ts` (#776) hatte main deshalb rot gemeldet.

### Geändert (Organigramm)

- **Keine Typ-Schildchen mehr über dem Baum** (Dienstbereich, Kleingruppe, Verteiler …). Ein abgewählter Typ ging
  samt allem darunter – seit dem Umbau stehen oben nur Dienstbereiche, also war nach einem Klick alles weg. Was nicht
  zu sehen sein soll, blenden Gruppen-Admins über „Einstellungen“ für alle aus (O7b-7). Ein früher im Gerät
  ausgeblendeter Typ ist wieder zu sehen; der alte Merk-Eintrag wird nicht mehr gelesen.

### Neu (Protokolle, S7-1)

- **Reiter „To-Dos“** (Alwin 30.10.2026, Entwurf `s7-todos-v2.html`): alle To-Dos der eigenen Gruppen in einer Liste,
  **nach Status oder nach Person** eingeteilt (im Gerät gemerkt). Die Leitung sieht alle To-Dos ihrer Gruppen,
  Mitglieder ihre eigenen und die, für die noch niemand zuständig ist. Der Status steht als **Marke mit Zeichen und
  Wort** („◐ In Arbeit“) und schaltet mit einem Tipp weiter – abhaken, ohne ins Protokoll zu springen, auch bei schon
  freigegebenen Protokollen. Filter für Gruppen und Zuständige; Erledigte älter als 30 Tage per Schalter. Ein Tipp auf
  den Text öffnet das Protokoll, aus dem das To-Do stammt.
- **Startseite:** „Alle anzeigen“ an „Meine offenen To-Dos“ öffnet den Reiter.

### Intern

- „Im Gerät merken“ (`leseImGeraet`/`merkeImGeraet`) liegt jetzt in `ui/bedienung/geraet.ts` statt nur im Dienstplaner.
- Ältere Erledigte sind bewusst **kein** Filter: Sonst stünde am Filter-Knopf ab Werk eine „1“.
- Mitglieder sehen die Mitgliederliste oft nicht – bei ihren eigenen To-Dos steht trotzdem ihr Name (beim Prüfen in der
  Test-Instanz gefunden: dort stand „eine weitere Person“).

### Behoben (alle Apps)

- **Am Handy bleibt nach dem Antippen keine Farbe mehr hängen** (Alwin am iPhone, 29.10.2026). Touch-Geräte halten den
  Maus-Zustand auf dem zuletzt angetippten Element fest – in der Liedleiste blieb so das vorher angetippte Lied
  hellblau und sah aus wie gewählt. Hover-Farben gelten jetzt nur noch mit Maus (`@media (hover: hover)`): 71 Regeln
  in 42 Dateien aller Apps (Musik-App, gemeinsame Knöpfe und Fenster, Dienstplaner, Organigramm, Protokolle,
  Anmeldungen, Anmeldeformular).

### Intern (alle Apps)

- Wächter `ui/design/hoverNurMaus.test.ts`: Jede `:hover`-Regel muss in `@media (hover: hover)` stehen.
- Hover- und Home-Strich-Wächter (`homeStrich.test.ts`) holen ihre Ordner jetzt aus `quelltexte.testutil.ts` statt aus
  einer eigenen Liste – der fehlte die App `formular`, eine neue App wäre ebenso ungeprüft geblieben.

### Neu (Anmeldungen, U2-3 – Spalten wählen)

- **Fenster „Spalten“** im Bereich „Anmeldungen“, je Ansicht (je Anmeldung, je Person): Häkchen zeigt eine Spalte,
  Pfeile ordnen, die **Stecknadel** heftet sie links an – mehrere möglich, in der Reihenfolge des Anheftens; am Handy
  bleibt nur die erste stehen. „Wie zu Beginn“ holt die Vorgabe zurück. Je Person stehen auch die Fragen der Anmeldung
  zur Wahl; ihre Summe zählt jede Anmeldung einmal.
- Die Wahl gilt **fürs ganze Team**: neues, freiwilliges Feld `tabelle` in den Einstellungen der Veranstaltung, wie die
  Druckliste (`druck`) – nur, was von der Vorgabe abweicht, und nur von dem, der die Veranstaltung bearbeiten darf.
  Gelöschte Fragen fallen weg (`nurVorhandene`, dieselbe Bereinigung wie die Druckliste), neue stehen hinten. Die Kopie
  einer Veranstaltung übernimmt die Wahl.
- Ohne Wahl angeheftet: der Name, je Person Vor- und Nachname (Entwurf). Der Warteplatz steht im Reiter Warteliste
  gleich hinter den angehefteten Spalten.

### Intern (U2-3)

- `ZeilenKnopf` kann an und aus sein (`an` → `aria-pressed`, blau); neue Symbole `nadel` und `chev-up`.
- Die Spalten der Tabelle kommen aus `spaltenKatalog`/`gezeigteSpalten` (`tabelle.ts`) statt aus festen Listen;
  Geburtsdatum sortiert nach dem Datum.

### Geändert (Dienstplaner, E6-Abschluss – Alwin, 30.10.2026)

- **Termin-Ansicht: „Bearbeiten“ mit Wort.** Über dem Ablauf steht statt des runden Stifts ein grauer Knopf
  **„Bearbeiten“**, im Bearbeiten das blaue **„Fertig“** – wie in der Musik-App und in der Matrix. Der Stift allein war
  leicht zu übersehen.
- **„Musik-App“ öffnet den Ablauf dieses Termins.** Der Knopf über dem Ablauf öffnete bisher nur die Musik-App selbst;
  jetzt springt sie direkt in den Ablauf genau dieses Termins (auch außerhalb ihrer üblichen Wochen).

- **Der Zeitraum-Knopf springt nicht mehr** (Alwin, 30.10.2026): Er hat jetzt eine feste Breite. Vorher wuchs er mit
  seinem Text – wechselte „5 Termine · passend zur Fensterbreite“ zu „6 Termine“, wurde er 39 px schmaler, und ＋ ›
  daneben rutschten beim mehrmaligen Klicken unter dem Finger weg. Gilt auch für die Abwesenheiten der Musik-App
  (derselbe Knopf). Am Handy bleibt er über die volle Breite.

### Geändert (Musik-App)

- Die Musik-App versteht den Direktlink jetzt auch **ohne Punkt** (`#/termin/<ID>`): Dann öffnet sie den Ablauf des
  Termins statt eines Lieds. Gebraucht vom Knopf „Musik-App“ im Dienstplaner.

### Intern

- `shared/ct/musikAppLink.ts`: `punktId` ist optional (`musikAppDirektLink(app, termin, null, tag)`); eine Stelle für
  beide Apps wie bisher. `useAppNav` öffnet ohne Punkt die Ablauf-Ansicht.

### Neu (Anmeldungen, U2-2 – je Person)

- **Umschalter „Je Anmeldung / Je Person“** im Bereich „Anmeldungen“ – je Person eine Zeile mit Vor- und Nachname,
  Status (Platz oder Warteplatz), Alter, jeder Frage der Person, „Angemeldet von“, Anmelde-Nr. und Betrag/Bezahlt der
  Anmeldung. Die Spalten kommen aus dem Katalog der Druckliste (`teilnehmerSpalten`, Zellen über `teilnehmerZelle`).
  Die Reiter zählen dann Personen; ein Klick öffnet die Anmeldung der Person. Bei „Abgesagt“ gibt es keinen Umschalter
  (Absagen sind je Person).
- **Summen je Person** – Personen mit Platz (+ Warteliste), Fragen der Person nach ihrer Art, Alter in den Altersstufen
  der Preise (`altersregel`, dieselbe Regel wie die Rechnung). Betrag und Bezahlt zählen jede Anmeldung **einmal**, auch
  wenn sie bei jeder Person steht.
- Sortieren je Person und je Anmeldung über dieselbe Regel (`ordnen` in `tabelle.ts`).

### Neu (Musik-App)

- **Wann ein Lied zuletzt gesungen wurde, steht jetzt immer da** (Alwin beim Planen, 30.10.2026: „Irgendwie fehlt mir
  die Anzeige, wann das Lied das letzte Mal gesungen wurde“). In der Liederliste und in der Lied-Auswahl beim
  Hinzufügen steht unter jedem Lied grau „zuletzt 12.10.2026“ bzw. „noch nie gesungen“ – in jeder Sortierung, auch
  bei A–Z; bei „Häufigkeit“ mit der Anzahl davor. Oben im Lied-Menü steht „Zuletzt gesungen“. Das Datum zählt über
  alle Termine, nicht nur über den eingestellten Zeitraum. Wie bisher nur mit dem ChurchTools-Recht für die
  Lied-Statistik.

### Geändert (Musik-App)

- Die Statistik in den Liedzeilen ist keine blaue Kapsel mehr (in der Lied-Auswahl stand sie rechts neben der
  Tonart), sondern eine graue Zeile unter Titel und Autor – an beiden Stellen gleich (`liedNotiz`).

### Neu (Musik-App)

- **Lied-Editor: „Nur Text“** (Alwin, 29.10.2026). Vorn in der Werkzeugleiste steht der Umschalter „Akkorde & Text |
  Nur Text“ – dieselben Wörter wie unter „Anzeige“ im Lied-Menü. Bei „Nur Text“ sind die Akkord-Kärtchen und die
  Akkord-Leiste weg; man bearbeitet nur Text und Zeilenumbrüche. Die Akkorde bleiben im Lied: Eine einzelne
  Rücktaste neben einem unsichtbaren Akkord löscht den Buchstaben, nicht den Akkord. Wer ein Wort samt Akkord
  markiert und löscht, löscht den Akkord mit (so entschieden). Leerzeichen und Akkorde am Zeilenende – SongSelect
  richtet Akkorde mit Leerzeichen aus – sind ganz unsichtbar; am iPhone brachen sie sonst in eine leere zweite Zeile
  um (Alwin, 30.10.2026: „Warum ist da jetzt so ein Abstand?“).

### Geändert (Musik-App)

- Die Knöpfe im Editor (Abbrechen, Speichern, Löschen, Einfügen, ChordPro-Text, Rückgängig) sind so hoch wie überall
  (`--knopf-hoehe`); vorher standen 34er- und 36er-Knöpfe in einer Reihe.

### Behoben (Protokolle)

- **Griff im Editor auf einer Höhe mit dem „+“** (Alwin 29.10.2026: „sitzt zu hoch“): Der Griff (⠿) neben Absätzen und
  Tagesordnungspunkten stand 2 px über dem „+“ und damit über der Zeilenmitte – er steckte in einem Inline-Element und
  stand auf dessen Grundlinie. In Safari und Chrome nachgemessen; jetzt sitzen beide auf der Mitte der ersten Zeile.

### Geändert (Musik-App)

- **Lied-Menü als Fenster in der Mitte, mit Unterseiten** (Alwin am iPhone, 29.10.2026). Vorher klappte es unter dem
  gewählten Lied der Leiste auf und stand je nach Lied an einer anderen Stelle. Jetzt öffnet es wie alle
  ChurchTools-Fenster in der Mitte. Die Übersicht hat die Gruppen **Tonart** (Transponieren · Kapo · Abschnitte ›),
  **Anzeige** (Akkorde & Text · Nur Text · PDF ›), **Version** (die gewählte Fassung ›), **Bearbeiten** („Im Editor
  öffnen“ direkt, rechts „als neue Version“ oder der Name der Version · Dateien · Stammdaten ›) und **Teilen** („Als
  PDF teilen“). Seltenes liegt eine Ebene tiefer, „‹“ führt zurück. Eine Unterseite mit nur einem Punkt entfällt; der
  Punkt steht dann direkt in der Übersicht (etwa „Kapo“, wenn ein PDF gezeigt wird).

### Intern (alle Apps)

- `Sheet` kann `zurueck`: „‹“ vor dem Titel für Unterseiten eines Fensters.
- Die Messung der Lied-Mitte (`--liedmenue-x`) und die Stile des alten Aufklappmenüs sind entfernt.

### Behoben (Musik-App)

- **Lied-Editor: Der Kopf steht unter dem Band, nicht mehr unter der Uhr** (Alwin am iPhone, 29.10.2026: „das
  Fenster ist zu hoch“). In der installierten App lagen Abbrechen, Titel und Speichern direkt unter der Uhr im
  Unschärfe-Band von iOS und wirkten weich. Jetzt beginnt der Kopf wie jeder andere unter dem Band. Er war der letzte
  mit der alten Regel; ein Messkasten am Gerät zeigte, dass sonst nichts verschoben war.

### Intern (Musik-App)

- Das Tempo-Menü rechnet seine größte Höhe mit der gemessenen Unterkante des Kopfs statt mit einem Nachbau der alten
  Regel (Safe-Area oder 20px + 78px).
- Wächter `ui/design/obenBand.test.ts`: Niemand außer `_variables.scss` (und der Messung in `main.tsx`) rechnet selbst
  aus der Safe-Area oben.

### Neu (Organigramm, O7b-7, #736)

- **Was das Organigramm für alle zeigt:** Gruppen-Admins blenden unter **„Einstellungen“** Gruppentypen und einzelne
  Gruppen für alle aus – im Reiter, in der Präsentation und in der PDF; eine ausgeblendete Gruppe nimmt ihre
  Untergruppen mit (Entwurf `o7b-6-7-v1.html`, entschieden 29.10.2026). Über dem Baum steht dann „Für alle
  ausgeblendet: …“; die Typ-Schildchen je Gerät bleiben zusätzlich. Gespeichert im Speicher der Erweiterung (Kategorie
  „Was das Organigramm zeigt“, Kürzel `sichtbar`) mit Version und Konfliktschutz; Lesen müssen es alle dürfen, ändern
  nur Gruppen-Admins (Rechte der Kategorie). In ChurchTools ändert sich nichts.

### Intern (Organigramm)

- Anschluss, Modulsuche und das Lesen eines Dokuments aus einer Kategorie stehen jetzt an einer Stelle
  (`organigramm/src/speicher.ts`) für Plan und Einstellung; die Fehlertexte beim Speichern ebenso (`planFehlerText`).
- `baumOhneTypen` blendet auch einzelne Gruppen aus – EIN Filter für Schildchen und Einstellung.

### Neu (Protokolle, K2b-Folgepunkte)

- **„Bearbeiten“ auch im Editor** (Alwin 29.10.2026): Ein Protokoll im Entwurf hat oben denselben Knopf wie die
  Sitzungsansicht – Zeit, Titel, Eingeladene der eigenen Sitzung ändern oder sie absagen. Danach zeigt der Kopf des
  Editors gleich den neuen Stand; der Text im Editor bleibt, wie er ist.

### Behoben

- Sitzungen mehr als 180 Tage voraus kamen ohne Einladungen und Zusagen in den Kasten „Nächste Sitzung“ und auf die
  Startseite – die Liste fragt den Kalender nur so weit. Für geplante und begonnene Protokolle mit Termin dahinter liest
  sie Termin und Einladungen jetzt gezielt nach (bemerkt beim Prüfen von K2b).

### Intern

- Termin und Besprechungsanfragen werden an einer Stelle gelesen (`protokolle/src/termin.ts`) – vorher las die Liste,
  das Festlegen und das Bearbeiten sie je selbst. Die Zeit einer Sitzung aus dem Termin (bei Serien: Beginn der Sitzung,
  Dauer vom Termin) ist `zeitAusTermin`. Der Test-Nachbau beachtet jetzt den gefragten Zeitraum des Kalenders.

### Intern (Musik-App)

- **Wackelnder E2E „Schreibansicht am Handy“ stabil.** Die Editor-Tests setzten den Cursor per Klick auf die halbe
  Höhe einer Zeile, gemessen, bevor die Schrift Lato geladen war. Mit der Ersatzschrift bricht die Zeile am Handy um
  (62 statt 31 px); kam die Schrift zwischen Messen und Klicken, lag am Klickpunkt die nächste Zeile, und Playwright
  versuchte es bis zum Timeout – unter Last gelegentlich, auch auf main. Die Klick-Folge stand viermal kopiert in den
  Editor-Tests; jetzt einmal als `cursorInZeile` in `e2e/werkzeug.ts`: erst auf die Schrift warten, dann in die erste
  Bildschirmzeile klicken. Neuer Test hält die Schrift gezielt zurück (alter Klick-Weg: rot, neuer: grün).

### Geändert (Anmeldungen, U2-1 – Tabelle)

- **Die Liste ist eine Tabelle** (Entwurf `u2-tabelle-v1`, abgenommen 29.10.2026) – eine Zeile je Anmeldung mit Name,
  Nr., Personen, jeder Frage der Anmeldung als Spalte, Betrag, Bezahlt und Anmeldetag. Kopf und Summenzeile bleiben beim
  Scrollen stehen, der Name links. Ein Tipp auf eine Überschrift sortiert (auf, ab, zurück zum Anmeldetag). Die
  Summenzeile zählt Anmeldungen, Personen mit Platz, Beträge (gesamt, offen, eingegangen – wie die Kacheln) und jede Frage
  nach ihrer Art (Zahl: Summe, Ja/Nein: Anzahl Ja, Auswahl: je Antwort, Text: ausgefüllt). Die Fragen kommen aus
  demselben Katalog wie die Spalten der Druckliste (`fragen`, `frageAntwort` in `druckliste.ts`), gerechnet wird in
  `shared/anmeldung/tabelle.ts`.
- **Reiter statt Filter-Chips**, mit der Zahl ihrer Zeilen; die Warteliste zeigt Anmeldungen mit Spalte „Warteplatz“,
  „Abgesagt“ eine Tabelle der Absagen (mit „Zurückholen“, wer ändern darf). `ReiterLeiste` kann dafür eine Anzahl
  hinter dem Text und einen eigenen Namen für Vorleser.
- **Leiste im ChurchTools-Stil** – eckige Suche (Name oder Nr.) in Knopfhöhe; Druckliste und Rundmail mit
  Linien-Symbol (neu in `ui/icons`: `drucker`, `brief`), am Handy nur das Symbol, damit „＋ Von Hand“ nicht mehr
  umbricht (Fund U1). ⎙ und ✉ stehen jetzt auf der Liste der Behelfszeichen.
- **Nach der echten Prüfung:** Spaltenüberschriften höchstens zwei Zeilen (die ganze Frage beim Darüberfahren) – der
  Prüfstand war 3.279 px breit; die Reiterleiste oben lässt sich wischen, wenn sie nicht passt (am Handy war
  „Abgesagt“ abgeschnitten).
- **„Platz frei – jemand wartet“ nur noch zweimal** – in der Kachel „Warteliste“ und im Reiter „Warteliste“ (mit
  „… nachrücken lassen“). Über der Liste und in der Nachprüfung fällt er weg; die Nachprüfung zählt ihn nicht mehr als
  Hinweis.

### Geändert (Dienstplaner – Durchklicken Alwin, 29.10.2026)

- **Nur noch zwei Spaltenbreiten, als Symbole:** Statt „S | M | L“ stehen oben zwei Symbole – **schmal** (vier Spalten
  im Rahmen, 176 px wie bisher M) und **breit** (zwei Spalten, 256 px wie bisher L). Beim Zeigen steht der Name dabei.
  S fällt weg: Dort waren die Titel im Ablauf abgeschnitten. Ein gemerktes S oder M wird „schmal“, L wird „breit“.
  Entwurf `e6-6-breiten-plus.html`.
- **Das grüne Plus in der Zeile „Ablauf“ ist kleiner:** 26 px statt voller Knopfhöhe – so groß wie Zauberstab und Regler
  der Dienstgruppen. Vorher füllte es die Zeile ganz aus („zu groß und nicht schön“).

### Intern (Spaltenbreite/Plus)

- `SPALTENBREITE` heißt jetzt `{ schmal, breit }`; `leseAnsicht` übernimmt gemerkte S/M/L-Werte.
- `Segment`: Optionen können einen `name` tragen (Screenreader und Tooltip) – für Optionen, die nur ein Symbol zeigen.
- `KopfKnopf` kann `klein` (nur Symbol, 26 px); `HinzufuegenMenue` reicht es durch (statt `nurSymbol`).
- Neue Symbole `spalten-schmal` und `spalten-breit`.

### Neu (Organigramm, O7b-8, #736)

- **Farbe in Diagrammen und Liste:** Vor jedem Gruppennamen steht die Kachel der Gruppe – Anfangsbuchstabe auf ihrer
  Farbe, wie in der Gruppenliste von ChurchTools (Wunsch Alwin 29.10.2026: „bunter … an den Gruppenansichten
  orientieren“; Entwurf `o7b-8-farbe-v1.html`, Variante „Kachel“). Gilt für Von oben, Von links, Mindmap, Liste, die
  Diagramme der Präsentation und die PDF. Die Farbe kommt wie bei den Karten aus der Gruppe, sonst aus ihrem Typ.

### Behoben (Organigramm)

- In der PDF saßen alle mittig gesetzten Texte im Diagramm (Namen, Rollen, Personen) zu hoch: Das Blatt wurde zum
  Messen der Grundlinie auf etwa 1 px verkleinert, der Browser rundete den Versatz dabei auf 0 (seit O7b-4; aufgefallen
  neben der Kachel). Gemessen wird jetzt am groß gezeichneten Blatt.

### Intern

- Die PDF übernimmt Rundungen, die per Stil kommen (`rx: var(--r-tile)`), damit die Kachel auch auf Papier rund ist
  und die Rundung nur an einer Stelle steht.

### Neu (Protokolle, K2b-2)

- **Serientermine bearbeiten und absagen** (Alwin 29.10.2026): Bei einer Sitzung aus einer Terminserie gelten
  Einladungen für die ganze Serie. Titel oder Zeit fragt **„Nur diese Sitzung“** (wird aus der Serie gelöst) oder
  **„Ab dieser Sitzung“** (die Serie wird hier geteilt, frühere Termine bleiben; spätere Protokolle und Gruppentreffen
  ziehen mit; am ersten Termin ändert sich die ganze Serie). Der neue Termin bekommt alle Eingeladenen neu – das Fenster
  sagt die Mails „Neue Besprechungsanfrage“ vorher an (gemessen 29.10.2026, `messung-k2b2-2026-10-29.md`).
- **Absagen bei Serien:** „Nur diese Sitzung“ und „Serie ab hier beenden“ ohne Mail, „Ganze Serie löschen“ mit Mail
  „Terminserie gelöscht“ und der Zahl der kommenden Termine. Gruppentreffen vergangener Termine bleiben.
- Das Fenster zeigt bei einer Serie die Zeit **dieser** Sitzung, nicht die des ersten Termins.

### Intern

- Geteilt wird ohne Einladungsliste und danach einzeln eingeladen – mit Liste mailt ChurchTools „Wöchentlicher Termin
  … bis <altes Ende> wurde geändert“, auch für einen einzelnen herausgelösten Termin.
- Ein zweiter Versuch legt keinen zweiten Termin an: Gehört der Tag nicht mehr zur Serie, sagt das Fenster es.
- Bleibt von einer Serie nur ein Termin übrig, macht ChurchTools daraus einen Einzeltermin. Die Erweiterung erkennt das
  (beim Prüfen in der Test-Instanz gefunden: „Serie ab hier beenden“ galt sonst als „nicht übernommen“, und ein zweiter
  Versuch hätte den übrigen Termin gelöscht). „Nur diese“ / „ab hier“ löschen nie.
- `docs/betrieb/PROTOKOLLE.md` beschreibt jetzt „Sitzung bearbeiten“ (K2b-1 und K2b-2).

### Neu (Protokolle, K2b-1)

- **Sitzung bearbeiten** (Alwin 29.10.2026): Die Leitung ändert eine Sitzung über „Bearbeiten“ in der Sitzungsansicht
  oder „Ändern“ im Kasten „Nächste Sitzung“ – Titel, Datum, Uhrzeit, Dauer und wer eingeladen ist. Termin,
  Gruppentreffen und Protokoll ziehen mit. Das Fenster sagt vor dem Speichern, wer welche Mail bekommt (gemessen
  29.10.2026, `messung-k2b-2026-10-29.md`):
  - neue Zeit: **„Alle neu einladen“** (vorgewählt) – ChurchTools schickt „Termin geändert“ und setzt die Zusagen
    zurück; abgewählt wird still verschoben, die Zusagen bleiben;
  - nur der Titel: still; einladen: „Neue Besprechungsanfrage“; ausladen: „Termin gelöscht“ an die Person.
- **Sitzung absagen**: Termin und Gruppentreffen werden gelöscht (Mail „Termin gelöscht“ an die Eingeladenen); ein nur
  geplantes Protokoll verschwindet, ein begonnenes bleibt als Entwurf ohne Termin.
- Serientermine und Termine mit Anmeldung ändert das Fenster noch nicht – es sagt das (Serien folgen mit K2b-2).
- Das Fenster liest Zeit, Dauer und Eingeladene beim Öffnen frisch vom Termin – auch für Sitzungen mehr als 180 Tage
  voraus (die Liste liest nur so weit) und wenn inzwischen jemand zugesagt hat.

### Intern

- Ein Termin-`PUT` leert, was fehlt (Beschreibung, Ort, Link; beim Gruppentreffen der Kommentar) – der gelesene Termin
  geht unverändert zurück, nur Titel und Zeit sind neu (Rundreise gemessen).
- Titel/Datum/Uhrzeit/Dauer und die Einladeliste als ein Baustein `Planungsfelder` für „Neue Sitzung“, „Neues
  Protokoll“ und „Sitzung bearbeiten“; `abgelehnt` aus `planen.ts` gemeinsam genutzt.

### Geändert (Dienstplaner, E6-6c – Durchklicken Alwin, 29.10.2026)

- **Neuer Punkt in der Matrix ohne Blatt von unten:** Im Bearbeiten steht je Termin ein grünes **„+“** neben „N Punkte“
  in der Gruppenzeile „Ablauf“. Es klappt direkt darunter ein kleines Menü auf („Programmpunkt hinzufügen“, „Überschrift
  hinzufügen“) – wie „+ Eintrag hinzufügen“ in der Musik-App. Vorher stand „+ Punkt“ unter jedem Ablauf und öffnete auch
  am Rechner das Blatt „Option wählen“ über die ganze Breite unten am Bildschirm. Der neue Punkt landet wie in
  ChurchTools am Ende. Bei einem abgeschlossenen Ablauf steht statt des Plus das Schloss. Entwurf
  `e6-6-neuer-punkt.html` Variante A.
- **„Ablauf bearbeiten“ mit Wort, oben in der Leiste:** Statt des kleinen Stifts links neben „Ablauf“ steht oben neben
  S/M/L und Filter ein grauer Knopf **„Ablauf bearbeiten“** wie in der Musik-App; im Bearbeiten wird er zum blauen
  „Fertig“. Neben „Ablauf“ passte ein Knopf mit Wort nicht in die erste Spalte (178 px) – Alwin wollte lieber die Leiste
  als eine breitere Spalte. Er gilt weiter für alle gezeigten Termine, so bleibt das Ziehen zwischen Terminen. Am Handy
  bleibt alles, wie es ist.

### Intern (E6-6c)

- `useAblaufBearbeiten`: Mit `plusImKopf` liefert auch die schmale Form (`schmal`) ihren `kopfKnopf` – nur als Symbol,
  mit `plusName` als Namen („Eintrag hinzufügen – Gottesdienst, So, 01.11.“). Die Matrix stellt ihn per Portal an seinen
  Platz in der Gruppenzeile; Optionen, Sperr-Hinweis und Punkt-Fenster bleiben an EINER Stelle in der Liste. Das „+ Punkt“
  am Listenende ist entfernt (in der Matrix ist die schmale Form nie am Handy).
- `HinzufuegenMenue` kann `nurSymbol` und `title`. Den Leisten-Knopf liefert `AblaufBearbeitenKnopf` aus
  `MatrixAblauf.tsx` – dort steht auch die Regel, wer bearbeiten darf.

### Neu (Organigramm, O7b-6b, #736)

- **Personen in der Präsentation:** In den Diagrammen (Von oben, Von links, Mindmap) oben **Personen: Aus · Rollen ·
  Alle** – dieselbe gemerkte Wahl wie im Reiter, hier geändert gilt sie auch dort. Neue Gruppen der neuen Gliederung
  zeigen nur den Namen.
- **Personen im PDF:** Häkchen **Personen** im PDF-Fenster (Alwin, 29.10.2026). Angehakt, wenn der Reiter Personen
  zeigt, und mit dessen Stufe – steht der Reiter auf „Aus“, die Rollen. Im Diagramm wie am Bildschirm; in der Liste
  stehen die Rollen etwas eingerückt unter dem Gruppennamen, und kein Gruppenname bleibt allein unten auf einer Seite.

### Behoben (Organigramm)

- Personen-Zeilen brachen eine Zeile zu früh um, wenn der letzte Name gerade noch passte: Gemessen wurde ein Komma, das
  nach dem letzten Namen gar nicht steht.

### Intern (Organigramm)

- Umbruch und Kürzen der Namen an einer Stelle (`umbruch.ts`) für Kästchen und PDF-Liste; „was unter dem Namen steht“
  an einer Stelle (`personenInhalt`) für Reiter, Präsentation und PDF; wo ein Name in der PDF-Liste steht (`namenX`)
  ebenso.

### Neu (Dienstplaner, E6-6b)

- **Punkte zwischen Terminen ziehen:** In der Planen-Matrix lässt sich im Bearbeiten (Stift in der Gruppe „Ablauf“) ein
  Punkt am Griff in einen anderen Termin ziehen. Eine gestrichelte Stelle „hier ablegen“ zeigt, wo er landet – am
  Beginn-Balken davor (dann läuft er im Vorlauf) oder dahinter. Beim Loslassen fragt die Matrix „„Begrüßung“
  verschieben? Vom So, 01.11. zum So, 08.11. – nach „Way Maker““ mit **Abbrechen / Kopieren / Verschieben**. Entwurf
  `e6-6-entwurf-2.html` Bild 3, abgenommen von Alwin am 28.10.2026.
- **Rückgängig** wie beim Löschen (Alwin, 29.10.2026): Verschieben legt den Punkt im alten Termin an der alten Stelle
  wieder an (samt Vorlauf und „weggelassen“) und löscht ihn im neuen; Kopieren löscht die Kopie.
- **Wohin nicht:** in Termine **ohne Ablauf** (Alwin, 29.10.2026: erst „+ Ablauf anlegen“, dann hineinziehen), in
  abgeschlossene Abläufe, aus abgeschlossenen heraus und zwischen zwei Terminen, die sich **einen** Ablauf teilen. Dort
  erscheint keine Stelle; beim Loslassen sagt ein Hinweis, warum.
- Ein im alten Termin weggelassener Punkt steht im neuen sichtbar – „weggelassen“ gilt je Termin (gemessen E6-6-0).
- Am Handy bleibt das Ziehen innerhalb des Termins (der Handy-Plan zeigt nur einen).

### Geändert (Dienstplaner – Durchklicken Alwin, 29.10.2026)

- **Deutlichere Trennung zwischen Ablauf und Diensten** in der Matrix (Entwurf `e6-6-trennung.html`, Variante C): Unter
  jedem Ablauf steht ein grauer Balken **„Ende“** mit der Uhrzeit, zu der der letzte Punkt aufhört (Beginn + Dauer aus
  ChurchTools; ChurchTools zeigt diese Zeit selbst nicht an) – auch im Bearbeiten, damit nichts springt. Darunter teilt
  ein Streifen in der Seitenfarbe die Tabelle, darüber leise **„Dienste“**. Vorher folgte auf den letzten Punkt sofort
  „Programm“, und man sah nicht, wo der Ablauf endet (Alwin). Termin-Ansicht und Musik-App bleiben, wie sie sind.

### Intern (E6-6b)

- Neu `shared/ct/punktUebertragen.ts`: verschieben/kopieren über den Schreibkern – Merkzettel wie beim Löschen
  (`merkzettelAus`, jetzt eine Stelle für `punktLoeschen` und das Übertragen) → im Ziel anlegen und nachlesen
  (`punktWiederherstellen`, liefert jetzt die neue ID) → **erst dann** im alten Termin löschen. Abgeschlossen und
  geteilt werden vor dem ersten Schreiben geprüft; scheitert nur das Löschen, sagt die Meldung, dass der Punkt doppelt
  steht. „Rückgängig“ in derselben Reihenfolge (erst zurückholen, dann im Ziel löschen). Geteilt erkennt
  `teilenAblauf` (Ablauf-ID oder `verbundeneTermine`, dieselbe Regel wie „Neu aufsetzen“).
- Neu `ui/ablauf/AblaufZiehBereich.tsx` + `ablaufZiehen.ts`: EIN Zieh-Bereich für alle Spalten der Matrix; jede
  Bearbeiten-Liste meldet sich mit `useAblaufBearbeiten({ ziehen })` an (Zieh-IDs Spalte + Punkt, sonst wären sie bei
  geteiltem Ablauf doppelt). Wo der Punkt landet, rechnet `platzIn`. Ohne Bereich (Musik-App, Termin-Ansicht, Handy)
  zieht jede Liste wie bisher für sich.
- Neu `ui/fenster/BodyPortal.tsx`: an `body` hängen **mit** dem Bereichs-Attribut – ohne es fehlten dort in der
  Erweiterung die Farben (das Zieh-Bild war beim Durchklicken durchsichtig). Frage und Zieh-Bild stehen so außerhalb der
  Tabelle; den versteckten Screenreader-Text von dnd-kit hängt der Bereich ebenfalls an `body` (sonst ein `div` in
  `tbody`).
- Der Sperr-Hinweis des Dienstplaners (`GESPERRT`) steht jetzt in `ablaufAktionen.ts` – eine Stelle für die
  Bearbeiten-Liste und das Ziehen.
- Demo (`?demo`): Termin 103 hat einen Ablauf (zum Ziehen zwischen zwei Terminen), alle Termine nennen ihren Kalender
  wie in ChurchTools (vorher scheiterte „Ablauf anlegen“ in der Matrix-Demo mit „Kalender unbekannt“).

### Geändert (Musik-App, Liedblatt)

- **Kopf im Lied bis an den oberen Rand:** Statt einer kleinen Karte, die im dunklen Rand schwebte, reicht die Fläche
  jetzt bis an den oberen Bildschirmrand (in der installierten App unter die Uhr, in ChurchTools bis an die Leiste).
  Am Handy sind Liedtitel und Knöpfe größer; quer bleibt der Kopf schmal, damit das Blatt Platz hat.

### Neu (Organigramm, O7b-6a, #736)

- **Personen im Diagramm und in der Liste:** rechts neben den Gruppentypen **Personen: Aus · Rollen · Alle**. Unter dem
  Namen einer Gruppe stehen ihre Rollen genau wie in ChurchTools mit den Personen – Leitung zuerst, dann wie ChurchTools
  sortiert, die Standardrolle (Mitarbeiter/Teilnehmer) zuletzt, bei „Rollen“ als Zahl („6 Mitarbeiter“), bei „Alle“ mit
  Namen (Wunsch Alwin 28.10.2026: „nichts weglassen oder hinzufügen“; Entwurf `o7b-6-7-v1.html`, entschieden
  29.10.2026). Ohne Leserecht steht „Mitglieder nicht sichtbar“ wie in der Präsentation. Vorgabe „Aus“, die Wahl merkt
  sich das Gerät. Präsentation und PDF folgen in O7b-6b.
- Die drei Diagramme ordnen dafür **Kästchen unterschiedlicher Höhe** an: von oben beginnt das Gestapelte unter dem
  hohen Kästchen, zur Seite (von links, Mindmap) schiebt ein hohes Kästchen die nächste Zeile weiter. Die Linien treffen
  immer die Zeile mit dem Namen.

### Geändert (Musik-App, Lieder)

- **„Neues Lied“ wie jedes Anlegen:** Am iPad und Rechner steht oben rechts der grüne Knopf **„+ Neues Lied“**, am Handy
  das runde **Plus** unten rechts – wie „Zeitraum eintragen“ bei den Abwesenheiten und „Eintrag hinzufügen“ im
  Ablauf. Der blaue Text-Link über der Liste ist weg. Beides baut jetzt ein gemeinsamer Baustein.

### Behoben (Anmeldungen)

- **„Zahlung offen“ auf der Startseite zählt wie Liste und Kennzahlen** – bisher zählte die Startseite jede aktive
  Person ohne Haken „bezahlt“, auch ohne Betrag; Liste und Kacheln zählen Anmeldungen mit offenem Betrag. Beim TEST
  Lobpreisabend stand so „5 Zahlungen offen“ neben „0,00 €“ (Fund der echten Prüfung von U1, 29.10.2026). `belegungAus`
  geht jetzt durch dieselbe Kette wie die Liste (`mitgliederstandAus` → `anmeldungenAus` → `listenZahlen`), aus den
  Mitgliedern, die die Startseite ohnehin lädt – keine Abfrage mehr. Getestet gegen die Daten, aus denen die Liste
  rechnet. Bekannte Lücke: Hat die erste Person einer Anmeldung abgesagt, fehlt deren Zahlung auf der Startseite (sie
  steht nur im Verlauf).

### Behoben (alle Apps, iPhone)

- **Unten saß alles mal zu tief, mal zu hoch:** In der installierten App meldet iOS die Fensterhöhe je nach Start
  verschieden (gemessen am Gerät, iOS 18.7: mal mit, mal ohne die Höhe der Statusleiste). Die App ragte dadurch mal
  34 pt unter die Bildschirmkante, mal blieb unten ein leerer Streifen. Jetzt richtet sie sich nach der Größe des
  Bildschirms selbst. Die Reiterleiste sieht aus wie vorher, die **Fußleiste im Lied** (Pfeile, „Nächstes Lied“)
  steht wieder deutlich über dem Home-Strich.
- **ChurchTools-App vom Home-Bildschirm:** iOS meldet dort keinen Home-Strich, obwohl er über dem Inhalt liegt. Die
  Apps messen das jetzt selbst – Reiterleiste, Fußleiste, Plus und Meldungen unten halten Abstand zum Strich.
- **Das runde Plus steht überall gleich:** wie in der ChurchTools-App 16 pt vom rechten Rand und 16 pt über der
  Reiterleiste bzw. über dem Home-Strich – vorher in den Abwesenheiten zu hoch, im Ablauf zu tief.

### Neu (Protokolle, K2a)

- **Neues Protokoll ohne Termin** (Alwin 29.10.2026): Knopf „Neues Protokoll“ auf der Startseite (bei „Nächste
  Sitzungen“) und im Reiter „Sitzungen“ – für alle, die in einer Gruppe schreiben dürfen. Im Fenster wählt man die
  Gruppe (nur die, in denen man schreiben darf), Titel, Datum und Uhrzeit (vorbelegt wie „Neue Sitzung“; auch
  nachträglich möglich) und Vorlage / „Wie letztes Mal“ / leer. Auf Wunsch wird ein **Gruppentreffen** für die
  Anwesenheit mit angelegt. Kein Kalendertermin, keine Mail; danach öffnet sich das Protokoll gleich im Editor.

### Geändert (Protokolle)

- „Neue Sitzung“ und „Neues Protokoll“ im Reiter „Sitzungen“ sind die gemeinsamen grünen Knöpfe der Apps (`KopfKnopf`,
  wie „+ Gruppe erstellen“ in ChurchTools) statt eines eigenen kleineren Knopfs.

### Behoben (Protokolle)

- „Wie letztes Mal“ war nicht vorbelegt, wenn die Vorlagen schneller geladen waren als die Protokolle der Gruppe – dann
  stand die erste Vorlage fest. Die Vorbelegung folgt jetzt dem aktuellen Stand (eine Wahl für „Protokoll beginnen“
  und „Neues Protokoll“, `useAnfangWahl`).

### Intern

- Felder der Protokoll-Fenster an einer Stelle (`Fensterfelder.module.scss`); `planungFehler` kennt `zukunft: false`.

### Geändert (Anmeldungen, U1 – Seitengerüst)

- **Zwei Bereiche statt drei Reiter** – „Vorbereiten“ (Termin, Anmeldung, „Wer meldet sich an?“, Formular, Preise,
  Bezahlung, Mails, Datenschutz, nach der Freigabe der Anmeldelink) und „Anmeldungen“. Ohne Angabe in der Adresse öffnet
  ein Entwurf „Vorbereiten“, eine freigegebene Veranstaltung „Anmeldungen“ (Alwin, 28.10.2026, Entwurf `ux-umbau-v1`).
  Der Baukasten öffnet sich über die Karte „Formular“; „‹ Zurück“ oder der Reiter „Vorbereiten“ führen zurück.
- **Einstieg je nach Stand** (Variante D) – vor der Freigabe eine Schrittleiste mit dem nächsten Schritt und einem
  Knopf dafür (Termin, Anmeldebeginn, Bankverbindung, Freigeben); danach Kennzahlen (Plätze, Warteliste, Zahlung offen,
  Anmeldeschluss), ein Klick öffnet die passende Ansicht der Liste. Hervorgehoben nur die Warteliste, wenn trotz freiem
  Platz jemand wartet. Die Zahlen standen vorher oben im Reiter „Anmeldungen“ – gezählt wird weiter mit `listenZahlen`.
- **Einheitliche Knöpfe** – die eigenen Knopfarten der Erweiterung sind durch die gemeinsamen aus `ui/` ersetzt
  (`FensterKnopf`/`FensterLink`, `KopfKnopf`, `ZeilenKnopf`); eine Dauerprüfung (`ui/design/knoepfeAnmeldungen.test.ts`)
  meldet jede neue eigene Knopfart. Die Nachprüfung ohne Hinweise steht jetzt unten bei den Anmeldungen.

### Neu (Organigramm, O7b-5, #736)

- **Präsentation mit Ansichten:** oben **Kacheln · Von oben · Von links · Mindmap**. Die Seiten bleiben dieselben
  (Übersicht, dann Bereich für Bereich – Alwin: „Seiten bleiben“), der Umschalter ändert nur die Darstellung: Kacheln
  und Personen-Spalten wie bisher, oder die Seite als Diagramm – auf der Übersicht die ganze Gemeinde, auf einer
  Bereichs-Seite der Bereich, anfangs ganz aufgeklappt. Im Diagramm der Übersicht öffnet ein Klick auf einen Bereich
  seine Seite. Die gewählte Ansicht merkt sich das Gerät.

### Behoben (Organigramm)

- **„Ganz zeigen“** lässt unten den Streifen der Knöpfe frei – vorher lagen − / + / „Ganz zeigen“ über dem untersten
  Kästchen (Reiter und Präsentation; gemeldet von Alwin 28.10.2026). Gilt auch für die Startansicht.
- Die Leertaste auf einem +/− im Diagramm der Präsentation klappt nur und blättert nicht zusätzlich weiter.
- „Neue Gliederung | Heute“ in der Präsentation steht auf einer Schiene wie die übrigen Umschalter: 38 px hoch,
  einzeilig – am iPad quer (1024 px) war es zweizeilig und 41 px hoch. Ebenso „Plan | Umbau“ im Reiter „Neue Gliederung“.
  Eine Dauerprüfung (`ui/design/umschalterVerbunden.test.ts`) hält fest, dass jeder Umschalter des Organigramms so gebaut ist.

- Reiter „Neue Gliederung“: **„Neuer Bereich“** (grün wie „+ Gruppe erstellen“ in ChurchTools) und **„Plan verwerfen“**
  sind wieder richtige Knöpfe, so hoch wie der Umschalter daneben. „Neuer Bereich“ zeigte seit O7b-3 auf eine
  gestrichene Stilklasse und stand als bloßer Text da; „Plan verwerfen“ war 31 statt 38 px hoch.

### Intern (Organigramm)

- Dauerprüfung `ui/design/stilKlassen.test.ts`: Jede benutzte Klasse einer `*.module.scss` muss es dort geben (für alle
  Apps; einziger Fund war der oben).

- Die Namen der Ansichten stehen an einer Stelle (`ANSICHT_NAMEN` in `auswahl.ts`) statt je einer Liste in Reiter
  und PDF-Fenster.

### Behoben (Protokolle, K1 – beim Durchklicken 28.10.2026 gefunden)

- **Datum am Termin:** Das Feld zum Wählen öffnete nach links und wurde am Rand des Blatts abgeschnitten – jetzt öffnet
  es nach rechts unter dem Datum.
- **Griff sitzt auf der Zeile:** Der Griff zum Ziehen stand an der Oberkante des Blocks, je nach Art 6 bis 9 px über der
  ersten Textzeile, und sah aus wie der der Zeile darüber. Jetzt steht er mittig neben der ersten Zeile – bei
  Tagesordnungspunkten, To-Dos, Beschlüssen, Terminen und festen Punkten.
- **Ziehen landet, wo die Linie steht:** Beim Ziehen eines Tagesordnungspunkts zeigte der Editor seine Linie zwischen
  zwei beliebigen Zeilen, abgelegt wurde aber an der nächsten Abschnittsgrenze. Jetzt steht die Linie genau dort, wo
  der Punkt landet; über dem eigenen Abschnitt erscheint keine (dort bewegt sich nichts).

### Geändert (Protokolle)

- **Wer und Bis vor dem Text:** An einem neuen To-Do lassen sich „Wer?“ und „Bis“ wählen, bevor Text dasteht. Die Wahl
  wird am Block gemerkt und übernommen, sobald das To-Do mit dem ersten Text entsteht – es gibt kein leeres To-Do bei
  den Zuständigen. Den Status gibt es weiter erst mit Text.

### Neu (Dienstplaner, E6-6a)

- **Der Ablauf in der Planen-Matrix:** Oben, über den Dienstgruppen, steht die Gruppe „Ablauf“ – je Termin „N Punkte“
  bzw. „kein Ablauf“, darunter der Ablauf in einer schmalen Form (Uhrzeit, Dauer, Titel; Lieder mit blauem Streifen,
  Überschriften und „Beginn“ als graue Balken – ohne Zuständige und Kürzel, dafür ist die Spalte zu schmal). Ein Lied
  antippen öffnet die Lied-Ansicht. Entwurf `e6-6-entwurf-2.html`, abgenommen von Alwin am 28.10.2026.
- **Ein Stift für alle gezeigten Termine** (Variante A): links in der Gruppenzeile, wo bei den Dienstgruppen der
  Zauberstab für alle Termine sitzt. Danach Griffe zum Ziehen innerhalb eines Termins, Zeile antippen öffnet das
  Punkt-Fenster, „+ Punkt“ am Ende, „+ Ablauf anlegen“ bei Terminen ohne Ablauf. Abgesagte Termine und solche, die man
  nicht bearbeiten darf, tragen ein Schloss. „Neu aufsetzen …“ bleibt in der Termin-Ansicht.
- **Zugeklappt merkt sich das Gerät** – lange Abläufe schieben die Dienste sonst weit nach unten (Alwin).
- **Am Handy** steht der Ablauf des gewählten Termins wie in der Termin-Ansicht (mit Zuständigen und Lied-Karte).

### Intern (E6-6a)

- Neu `dienstplaner/src/TerminAblauf.tsx`: der Ablauf eines Termins (Lieder nachladen, Ansicht, Bearbeiten-Liste,
  Lied-Ansicht, „Ablauf anlegen“/„Neu aufsetzen“, Neu-Lesen nach dem Speichern) – vorher fest in der Termin-Ansicht,
  jetzt dieselbe Stelle für die Termin-Ansicht und jede Spalte der Matrix. Matrix-Teil in `MatrixAblauf.tsx` und
  `useMatrixAblauf.ts` (lädt nur die gezeigten Termine, je Termin eine Abfrage; ein Ladefehler bleibt nicht hängen,
  „Erneut versuchen“).
- `ui/ablauf`: `AblaufListe`, `SortableRow` und `useAblaufBearbeiten` kennen `schmal` (ohne Zuständige/Kürzel/Notiz/
  Lied-Karte, Titel höchstens zwei Zeilen mit Silbentrennung; statt des schwebenden Plus „+ Punkt“ am Ende der Liste).
- Kalender und Admins eines Termins (Bearbeiten-Regel des Ablaufs) stehen an der Matrix-Spalte (`PlanSpalte.ablaufTermin`,
  dazu `beginn`), gelesen über `ablaufTerminVon` – vorher nur für den Einzeltermin; `TerminDaten.ablaufTermin` ist
  entfallen. `PlanenAnsicht.ablaufZu` neu.
- Der Hinweis-Stil der Termin-Ansicht liegt als Mixin in `_terminTexte.scss` (`composes … from` geht über SCSS-Dateien
  nicht).

### Geändert (Dienstplaner, Musik-App – Durchklicken Alwin, 28.10.2026)

- **Zeitraum-Leiste gleich hoch:** Zeitraum-Knopf (vorher 40 px), ‹ ＋ ＋ › (32 px) und Filter (34 px) nehmen alle die
  gemeinsame Knopfhöhe (38 px); der Zeitraum bleibt zweizeilig. Gilt mit Zeitraum- und Filter-Knopf auch für die
  Abwesenheiten der Musik-App. Wächter `ui/bedienung/leistenKnoepfe.test.ts`.
- **S/M/L ist die Spaltenbreite:** 124/176/256 px fest, nicht mehr auf die volle Breite gestreckt – vorher sahen S und M
  fast gleich aus und gar nicht verschieden, wenn alle Termine passten. Wie viele Termine passen, ergibt sich aus der
  Breite (S mehr, L weniger).

### Geändert (Musik-App, Seitenköpfe)

- **Keine doppelten Überschriften mehr:** Termine, Lieder, Abwesenheiten und Mehr zeigen oben nicht mehr groß ihren
  Namen – den sagt schon der markierte Reiter. An seiner Stelle steht jetzt, was man dort zuerst braucht: bei Termine
  „Kommende | Vergangene“, bei Lieder das Suchfeld, bei Abwesenheiten „Termine | Einträge“, bei Mehr die Gemeinde-Karte;
  Vollbild bzw. „+ Zeitraum eintragen“ rechts daneben. So macht es auch die ChurchTools-App bei „Kalender“ und
  „Beiträge“. Die Liste beginnt dadurch rund 50 px weiter oben. Seiten mit Zurück (Ablauf, Liedblatt) behalten ihren
  Titel.

### Behoben (alle Erweiterungen, iPhone)

- **Köpfe in der ChurchTools-App nicht mehr zu tief:** Wer ChurchTools vom Home-Bildschirm öffnet, sah über jedem
  Seitenkopf rund 36 pt leeren Platz. Den Abstand braucht nur unsere eigene installierte App (unter dem milchigen
  iOS-Band); in den Erweiterungen beginnt der Kopf jetzt 12 pt unter der ChurchTools-Leiste.
- **Das runde Plus sitzt nicht mehr in der Ecke:** Es steht jetzt 24 px vom rechten Rand und mindestens 40 px über der
  Unterkante – vorher lag es in der Geräte-Rundung auf Höhe des Home-Strichs. Listen darunter halten passend mehr Platz
  frei, damit das Plus nicht auf dem letzten Eintrag liegt.

### Neu (Protokolle, S5-2)

- **Nächste Sitzung festlegen** (Alwin 28.10.2026, Entwurf 7): Im Protokoll steht oben im Bereich „Termine“ die nächste
  Sitzung – mit Einladungen und Zusagen; ist noch keine festgelegt, hat die Leitung dort den Knopf **„Nächste Sitzung
  festlegen“**. Das Fenster ist vorbelegt **wie die letzte Sitzung** (Titel, Uhrzeit, Dauer; Datum im Abstand der
  letzten beiden Sitzungen, sonst vier Wochen, frühestens morgen). Eingeladen sind **alle aktiven Mitglieder**, einzeln
  abwählbar; das Fenster sagt vorher, dass die Einladung **sofort** per Mail rausgeht (wer festlegt und sich einlädt,
  hat gleich zugesagt und bekommt keine). Angelegt werden der **Kalendertermin mit Besprechungsanfrage**, das
  **Gruppentreffen** und die **geplante Sitzung**, die beides verknüpft – „Protokoll beginnen“ macht daraus später den
  Entwurf.
- **Neue Sitzung** (außerordentlich): derselbe Ablauf über den Knopf „Neue Sitzung“ im Reiter „Sitzungen“ – nur für die
  Leitung und nur, wenn die Gruppe einen Kalender hat; vorbelegt wie die letzte Sitzung, die schon stattgefunden hat
  (nicht nach einer schon geplanten). Danach öffnet sich die neue Sitzung.
- **Nie doppelt einladen:** Ist unklar, ob ChurchTools den Termin angelegt hat (keine Antwort, Zeitüberschreitung),
  sieht die Erweiterung im Kalender nach und macht mit dem gefundenen Termin weiter; findet sie keinen, sagt sie „bitte
  im Kalender nachsehen“ statt „noch einmal versuchen“. Scheitern danach Gruppentreffen oder Verknüpfung, bleibt der
  Termin stehen und das Fenster sagt, was fehlt – zurückgerollt wird nie (einen Termin zu löschen schickt allen
  Eingeladenen „Termin gelöscht“, gemessen 28.10.2026).

### Behoben (Protokolle)

- „Protokoll beginnen“ (S5-1): Übernahm ChurchTools das neue Protokoll nicht, stand im Fenster „ChurchTools antwortet
  gerade nicht“ statt der eigentlichen Meldung – jetzt „ChurchTools hat das neue Protokoll nicht übernommen“. Beim Bau
  von S5-2 gefunden.

### Intern

- Gruppentreffen werden über **eine** Abfrage gelesen (`treffenLesen`): ChurchTools zählt `end_date` nicht mit (gemessen
  28.10.2026). Beim ersten Prüfen in der Test-Instanz fand das Nachlesen nach dem Anlegen das Treffen deshalb nie;
  „Kommend“ ließ den letzten Tag aus.

- `@ui/ct/fehler`: neue Klasse `Unklar` – für Fälle, in denen ein zweiter Versuch Schaden anrichtet; `fehlerMeldung`
  zeigt ihre Meldung ohne „Erneut versuchen“.
- Termine bringen ihr Ende mit (`Termin.ende`, `Sitzung.ende`) – für die Dauer der nächsten Sitzung.

### Neu (Organigramm, O7b-4, #736)

- **Organigramm als PDF:** Knopf „PDF / Drucken“ im Seitenkopf (neben „Präsentieren“). Das Fenster übernimmt Ansicht,
  „Anfangen bei“ und was aufgeklappt ist, mit **Vorschau**: Ansicht (von oben, von links, Mindmap, Liste),
  Ausschnitt, Papier („Passend“ – das A4, auf dem das Diagramm am größten wird –, A4 quer/hoch, A3 quer/hoch),
  „Alles aufgeklappt“ und „Logo der Gemeinde“. Ein Diagramm steht auf einer Seite (Schrift höchstens 11 pt, unter 6 pt
  ein Hinweis), eine Liste läuft über mehrere Seiten.
- Das Blatt (Entwurf `o7b-4-pdf-v1.html`): oben Logo aus ChurchTools, „Organigramm“, Gemeinde und Stand, unten Gemeinde
  und Seitenzahl; Lato wie in ChurchTools, immer hell. **PDF öffnen** zeigt die PDF in einem neuen Tab – von dort
  drucken; **Herunterladen** speichert sie. Eine eigene PDF statt des Druckfensters des Browsers, weil Safari dort das
  Querformat nicht hielt und Adresse und Datum an den Rand druckte (Test 28.10.2026).

### Intern

- `ui/teilen/svgSeitenPdf.ts`: Seiten, die als SVG am Bildschirm stehen, werden zur PDF (svg2pdf.js, jede Seite in
  ihrem Format) – die ausgerechneten Stile wandern als Attribute mit, die Grundlinie mittig gesetzter Texte misst der
  Browser. `ui/teilen/pdfSchrift.ts`: Lato (unverändert, OFL) für PDFs, auch im Dokument unter eigenem Namen
  `LatoPdf`. `oeffnePdf` in `ui/teilen/sharePdf.ts`. `ui/ct/logo.ts`: Logo der Gemeinde (`/api/config` →
  `site_logo`).
- Die hellen Farben stehen jetzt im Mixin `hell` (`ui/design/_farben.scss`); `:root` bindet ihn ein (gebautes CSS
  unverändert), ebenso das Blatt – so bleibt Papier im Dunkelmodus hell, ohne zweite Werte.
- Organigramm: `DiagrammBild.tsx` zeichnet Bildschirm und PDF gleich (auf Papier mit dem Linienstück, wo sonst das +/−
  sitzt – `schalterStummel` im Ansichten-Kern), `messung.ts` misst an einer Stelle, `spitzenWahl` liefert die Auswahl
  für „Anfangen bei“ und „Ausschnitt“. Neue Abhängigkeiten im Organigramm: `jspdf` (wie Musik-App/Anmeldungen),
  `svg2pdf.js` – beide erst beim Öffnen des PDF-Fensters geladen.

### Neu (Anmeldungen, A9-3a)

- **Daten löschen nach Datum** – beide Abläufe in ChurchTools bekommen „warten bis zum Löschdatum“ und „entfernen“
  (Löschdatum = Ende des Termins, sonst Beginn, plus Frist in Monaten; `loeschDatum`). Die Karte „Datenschutz“ zeigt das
  Datum, wie es in ChurchTools steht; ohne Termin „kein Löschdatum“.
- **Rückfrage vor dem sofortigen Löschen** – liegt das neue Datum heute oder früher, entfernt ChurchTools beim Speichern
  alle Anmeldungen (gemessen 28.10.2026). Das Fenster „Daten löschen“ fragt darum mit der Zahl („Jetzt 3 Anmeldungen
  löschen“, ohne „Rückgängig“); der Abgleich beim Öffnen schreibt so ein Datum nie und zeigt stattdessen „schon
  erreicht“ (Alwin, 28.10.2026, E3).
- **Schon Angemeldete werden mit gelöscht** – ihr Ablauf war abgeschlossen; die Erweiterung bringt sie beim Einrichten
  ohne Mail ins Warten (Mail kurz aus, `restart: ['finished']`, Mail wieder an – auch nach einem Fehler; E6).
- Termin oder Frist geändert → der Abgleich zieht das Datum nach. Termin entfernt → Warten und Entfernen fallen weg,
  Wartende werden beendet (`finish`), nicht entfernt.
- **Anmeldeschluss vor dem Löschdatum** – steht die Anmeldung am Löschdatum noch offen, bekäme eine neue Anmeldung „Du bist
  dabei!“ und wäre im selben Augenblick entfernt (echte Prüfung 28.10.2026). Mit dem Löschdatum zieht die Erweiterung den
  Anmeldeschluss darum auf den Tag davor (23:59 Uhr), wenn keiner oder ein späterer gesetzt ist – vor den Routinen
  geschrieben und nachgelesen; der Abgleich zieht ihn wieder vor, falls jemand die Anmeldung erneut öffnet. Karte, Rückfrage
  und die Fenster „Daten löschen“ und „Anmeldung“ sagen es; dort lässt sich kein späterer Schluss speichern.

### Neu (Dienstplaner, E6-O O4)

- **Lied-Ansicht:** Ein Lied im Ablauf antippen öffnet ein Fenster wie die Song-Seite der ChurchTools-App – Autor ·
  Verlag · CCLI, Arrangement, Tonart · Tempo und die **Dateien** des Arrangements (antippbar, sie öffnen sich aus
  ChurchTools; die Versionen, die die Musik-App selbst ablegt, stehen nicht darin). Auch im Bearbeiten: Im Punkt-Fenster
  hat die Zeile „Lied“ jetzt einen Pfeil und zeigt die Ansicht an seiner Stelle; „Zurück“ kehrt mit allen ungespeicherten
  Eingaben zurück (Alwin, 28.10.2026: an beiden Stellen).
- **„In der Musik-App öffnen“ führt direkt zum Blatt dieses Lieds** im Ablauf dieses Termins. Ist die Musik-App in der
  Gemeinde nicht installiert, steht der Knopf ausgegraut da – mit dem Hinweis, dass ein ChurchTools-Admin sie installiert
  (Alwin).

### Neu (Musik-App, E6-O O4)

- **Direktlink** `…/ccm/<musik-app>/#/termin/<Termin>/punkt/<Ablaufpunkt>?am=<Tag>`: öffnet das Blatt des Lieds dieses
  Punkts (Punkt ohne Lied: den Ablauf) und nimmt den Link danach aus der Adresse, damit ein Neuladen nicht wieder
  hinspringt. **Auch für Termine außerhalb der geladenen Wochen** (vergangen oder weiter als sechs Wochen voraus): Den
  Tag holt die App dann eigens nach. In der Test-Instanz landete ein Termin von vor zehn Tagen sonst in der Übersicht.

### Behoben (Musik-App)

- **Wiederherstellung nach dem Start wartet auf die Rechte:** Solange sie unterwegs waren, galt die Terminliste schon als
  „fertig“, und die App gab den gemerkten Termin auf und landete in der Übersicht (gefunden mit dem Direktlink, in den
  E2E-Läufen ohne den Fix 1 von 3 grün).

### Intern (E6-O O4)

- Neu `shared/ct/musikAppLink.ts` (Direktlink bauen und lesen – eine Regel für beide Apps) und
  `client/src/utils/liedZumPunkt.ts` (welches Blatt gehört zu einem Punkt – dieselbe Zählung wie die Blätter).
- Ein Direktlink wird beim Start nur **gelesen**, aus der Adresse genommen erst danach in einem Effekt: React ruft
  Startwerte im StrictMode zweimal auf, und das frühere Löschen ließ den zweiten Aufruf leer ausgehen.
- Symbol, Art und Anzeige einer Datei (`DATEI_SYMBOL`, `DATEI_ART`, `dateiZeilen`, `dateiGroesse`) liegen jetzt in
  `ui/lied/` – die Lied-Ansicht nutzt dieselben wie die Dateiverwaltung der Musik-App.
- Dienstplaner: `ladeLiedAutoren` → `ladeLiedDaten` (dieselbe eine Abfrage, behält jetzt das ganze Lied); die Ablaufzeile
  trägt `songId` und den Namen des Arrangements; `AblaufListe.onLied` meldet auch den Punkt; `PunktFenster.liedAnsehen`.
- Musik-App: Der Direktlink wird in `useDirektLink` gelesen (vor der Terminabfrage, die ihn zum Nachladen braucht) und an
  `useAppNav` gereicht; neu `useTermineAm(tag)` (`from`=Tag, `to`=Folgetag – ChurchTools zählt `to` nicht mit,
  gemessen 28.10.2026).
- E2E `e2e/direktlink-lied.spec.ts` (auch ein vergangener Termin, mit und ohne Tag, und der Sprung auf ein **späteres**
  Lied am Rechner und am Handy – ein Sprung auf Lied 1 beweist nichts, dort steht das Blatt ohnehin). Der CT-Stub filtert
  `/api/events` jetzt wie ChurchTools nach `from`/`to` und hat einen vergangenen Termin mit zwei Liedern. Die Tests laden erst neu, wenn der
  Anmeldestatus gespeichert ist: Der Abfrage-Speicher schreibt höchstens einmal je Sekunde, und `['me']` gilt 60 s als
  frisch – wer früher neu lädt, sieht wieder das Anmelden (parallel in jedem zweiten bis dritten Lauf).

### Geändert (Musik-App, Ablauf)

- **„Bearbeiten“ ist nicht mehr blau:** Der Knopf steht jetzt grau mit Rahmen wie „Teilen“ – er wirkte zu aufdringlich.
  Blau ist erst **„Fertig“**, solange man den Ablauf bearbeitet.

### Geändert (Musik-App, Abwesenheiten wie im Dienstplaner)

- **Zeitraum statt Monats-Kapseln:** Oben steht jetzt derselbe Zeitraum-Knopf wie in Dienstplaner › Planen – ab heute
  (die nächsten vier Wochen), dieser Monat, nächster Monat oder ein eigener Zeitraum von–bis, höchstens ein Jahr
  voraus. Die Termine stehen nach Monaten überschrieben darunter.
- **Filter mit Häkchen:** Statt der Kapseln „Alle · Gottesdienst · …“ gibt es den Knopf „Filter“ wie im Dienstplaner.
  Je Termin-Art ein Häkchen; man kann jetzt auch mehrere Arten ausblenden. Die Zahl am Knopf zeigt, wie viele gerade
  ausgeblendet sind. Eine bisher gemerkte Wahl („nur Gottesdienst“) wird übernommen.

### Intern

- `ZeitraumKnopf`, `FilterKnopf` und `useAufklapp` liegen jetzt in `ui/bedienung` (vorher im Dienstplaner), die
  Zeitraum-Regel in `shared/ct/zeitraum.ts`; das „+ … hinzufügen“-Menü aus S2 nutzt denselben Aufklapp-Baustein statt
  einer eigenen Kopie. Die Jahresgrenze für Termine (`MAX_VORAUS_TAGE`) steht in `shared/absences` für Server und App.

### Behoben (Organigramm, Anmeldungen)

- **Mitgliedschaften: Anlegen und Ändern sind jetzt zwei Aufrufe** – ChurchTools meldete per Mail „Nutzung veralteter
  APIs“ (`PUT /groups/{id}/members/{personId}` → `PATCH`). Gemessen 28.10.2026 in der Test-Instanz: `PATCH` legt
  **keine** Mitgliedschaft an (404), `PUT` mit `only_add: true` legt an und lehnt ab, wenn es sie schon gibt (403).
  Veraltet ist nur das **Ändern** per `PUT` – und das löschte dabei still **Kommentar und Enddatum**, wenn sie nicht
  mitgeschickt wurden.
  - Organigramm: „Rolle ändern“, „Austragen“ und deren „Rückgängig“ per `PATCH`; „Aufnehmen“ legt neu an (`PUT` mit
    `only_add`) oder ändert, wer früher schon dabei war. Bisher verlor eine Mitgliedschaft beim Rolle-Ändern ihren
    Kommentar und ein gesetztes Enddatum.
  - Anmeldungen: „Von Hand anmelden“ und „Rückgängig“ nach einer Absage legen nur noch an (`only_add`) – ist die
    Person inzwischen doch dabei, wird ihre Anmeldung nicht überschrieben. „Leitung“ beim Freigeben: wer schon in der
    Gruppe ist, wird per `PATCH` zur Leitung, alle anderen werden angelegt.

### Intern (Organigramm, Anmeldungen)

- `MitgliedZugriff.schreiben` aufgeteilt in `anlegen` und `aendern`. Die Test-Nachbauten (Regeln, App, Anmeldungen) und
  die Organigramm-Demo verhalten sich wie ChurchTools: `PUT` ohne `only_add` ist ein Fehler, `PATCH` ohne
  Mitgliedschaft 404. Gegenprobe: jeder der sieben Teile einzeln zurückgenommen – es fallen 1 bis 8 Tests.

### Geändert (Musik-App, Liedblatt im ChurchTools-Look – Scheiben B1 und B2)

- **Neuer Kopf im Liedblatt:** ein Kopf im Look der Ablaufpläne in ChurchTools statt der runden Knöpfe und
  Titel-Kapseln. Am iPad steht oben „← Ablauf“ mit dem Termin, darunter in einer Zeile die **Lied-Leiste** und die
  beschrifteten Knöpfe **Aussehen, Tempo, Anmerken** (mit Recht „Notizen von …“). Am Handy ist die Karte kompakt:
  Zurück und Vollbild als Symbol neben der Leiste, die Knöpfe mit Kurzwort darunter; am Handy quer steht alles in
  einer Zeile.
- **Lied-Leiste:** alle Lieder des Ablaufs nebeneinander, nummeriert. Die sichtbaren sind grau hinterlegt, das
  gewählte ist blau unterstrichen und zeigt Tonart, Fassung und Tempo. Ein Tipp springt zu einem Lied; im Querformat
  wählt er das zweite sichtbare Lied, ohne dass das Blatt springt; ein Tipp auf das gewählte öffnet sein Lied-Menü.
  Die Leiste lässt sich seitwärts wischen und scrollt beim Blättern mit.
- Die Knöpfe wirken auf das gewählte Lied – im Querformat gibt es keine eigenen Knöpfe je Hälfte mehr. Beim Zeichnen
  heißt der Knopf „Anmerken beenden“, beim Ansehen fremder Notizen steht nur „Zurück zu den eigenen Notizen“.
- Aus der Liederliste: „← Lieder“, der Liedname als Titel, in der Leiste nur dieses Lied.
- In der ChurchTools-Erweiterung ist unter der Fußleiste kein großer leerer Streifen mehr – das Blatt wird dadurch
  etwas größer.
- Die Einführung im Liedblatt zeigt auf die neue Leiste und die Knöpfe (wer sie schon kennt, sieht sie nicht neu).
- Ablauf bearbeiten: Der Einführungs-Schritt zum Plus beschreibt jetzt „Option wählen“ (Programmpunkt, Lied,
  Überschrift) statt des alten Umschalters im Fenster.

### Neu (Protokolle, S5-1)

- **Protokoll beginnen** (Alwin 28.10.2026, Entwurf 7): Hat eine Sitzung (Termin mit Besprechungsanfrage oder
  Gruppentreffen) noch kein Protokoll, bietet die Sitzungsansicht der Leitung „Protokoll beginnen“ an. Im Fenster wählt
  man eine **Vorlage**, **„Wie letztes Mal“** (Tagesordnung des letzten freigegebenen Protokolls, ohne dessen Notizen)
  oder **„Leer“** – vorbelegt ist „Wie letztes Mal“, sonst die erste Vorlage. Danach öffnet sich das Protokoll gleich
  im Editor; die festen Aufgaben der Vorlage sind sofort To-Dos.
- Hat inzwischen jemand anderes dasselbe Protokoll begonnen, sagt das Fenster das und öffnet dessen Protokoll – es
  entsteht kein zweites.

### Behoben (Protokolle)

- **Serientermine:** Ein Protokoll hing an allen Terminen einer Serie (sie haben in ChurchTools dieselbe ID) – jetzt
  nur am Termin zu seinem Beginn; ein einzelner, verschobener Termin bleibt bei seinem Protokoll. Beim Bau von S5-1
  gefunden, bevor es auftreten konnte (bisher legte die Erweiterung keine Köpfe zu Terminen an).

### Intern (Protokolle, S5-1)

- Regel `shared/protokolle/beginnen.ts` (`anfangsDokument`, `neuerKopf`), Zuordnung `gehoertZu` in
  `shared/protokolle/sitzungen.ts` (eine Stelle für `sitzungenOrdnen` und „beginnen“); Schreiben
  `protokolle/src/beginnen.ts`: frisch lesen → Teile → nachlesen → Kopf → nachlesen → To-Dos (scheitern nur diese, steht
  das Protokoll und das nächste Speichern holt sie nach). Ein geplanter Kopf wird umgestellt statt ein zweiter angelegt.

### Neu (Organigramm, O7b-3, #736)

- **Drei Diagramme** im Reiter Organigramm: **Von oben** (das klassische Organigramm), **Von links** und **Mindmap**.
  Im Kästchen nur der Name; Klick oder Enter öffnet die Gruppe, das runde **+/−** klappt auf und zu (zugeklappt mit
  der Zahl der Untergruppen). **Ziehen** verschiebt, **Mausrad** und **zwei Finger** zoomen, dazu − / + / **Ganz
  zeigen**. Das Bild fängt lesbar groß an der Spitze an, wenn nicht alles lesbar passt; Auf- und Zuklappen lässt den
  Blick stehen. Mit der Tastatur springt das Bild zum gewählten Kästchen.
- **Startansicht** ohne Wahl: am Laptop **Von oben**, am Handy die Liste. **Alle auf-/zuklappen** und **Anfangen bei**
  gelten auch für die Diagramme.

### Geändert (alle Apps)

- **Eine Höhe für alle Knöpfe und Bedienelemente einer Reihe** (`--knopf-hoehe`, 38 px): Kopf-, Zeilen- und
  Fensterknöpfe, der Umschalter (`Segment`, bisher 40 px, jetzt auch im Dienstplaner und in den Protokollen 38 px) und
  die Auswahlfelder. Die Beschriftung im Umschalter bricht nicht mehr um („Neue Gliederung“ stand in zwei Zeilen);
  passt er nicht in die Breite, rutschen ganze Knöpfe in eine zweite, gleich hohe Reihe.
- **Organigramm:** In der Leiste standen fünf Höhen nebeneinander (30–40 px) – jetzt alles 38 px. **„Präsentieren“
  steht im Seitenkopf rechts neben „Hallo …“** (wie „+ Gruppe erstellen“ in ChurchTools), damit die Leiste auch bei
  1280 px in eine Zeile passt; „Alle auf-/zuklappen“ sind Kopfknöpfe, die Zoomknöpfe Zeilen- bzw. Kopfknöpfe (am
  Handy nur Symbole). Auch das Suchfeld bei Personen, die Knöpfe der Präsentation und die Felder im Gruppenfenster
  haben diese Höhe. Der lange Name der Gemeinde an der Spitze eines Diagramms wird nicht mehr gekürzt.

### Intern (Protokolle)

- **Wackelnder Test, zweiter Anlauf:** `abschnittZiehen.test.ts` (S4-3b) hängte echte Editoren ein und nie wieder aus –
  dieselbe Ursache wie bei `editorSchema.test.tsx` (26.10.2026); die CI scheiterte am 28.10.2026 wieder mit „document
  is not defined“. Der Helfer zum Aushängen stand nur in der einen Testdatei. Jetzt liegt er an einer Stelle,
  `protokolle/src/editorTest.testutil.ts`: `einhaengen(editor)` hängt den Editor ein und nach dem Test von selbst
  wieder aus. Beide Testdateien nutzen ihn.
- **Dauerprüfung** `ui/design/editorEinhaengen.test.ts`: Kein Test und keine Test-Hilfe in den Apps, `ui/` und
  `shared/` darf `.mount(` selbst aufrufen, nur der Helfer. Ein neuer Test prüft außerdem, dass das Aushängen ohne
  eigenes `afterEach` passiert.

### Neu (Anmeldungen, A9-2b)

- **Check-in-Code in der Bestätigung** – Schalter „Check-in-Code (QR) mitschicken“ im Fenster „Mails“ (Reiter
  Bestätigung, Standard aus). Er schaltet den Check-in der Gruppe in ChurchTools ein und **in demselben Aufruf** dessen
  eigene Mail „Dein Check-in-Code“ aus – gemessen 26.10.2026: sonst zwei Mails je Person und beim Einschalten eine an
  alle schon Angemeldeten. Der Code kommt als Bild in die Bestätigung, nur wenn die Person einen hat (`{{#if}}`,
  gemessen 28.10.2026). Nachgelesen wird danach. Die Karte „Mails“ zeigt den Stand; schaltet jemand den Check-in in
  ChurchTools um, zieht der Abgleich beim Öffnen die Mail nach und stellt die Code-Mail wieder ab. (Wer sie in
  ChurchTools bei laufendem Check-in einschaltet, verschickt sie dort sofort an alle – echte Prüfung 28.10.2026.)

### Geändert (Anmeldungen, A9-2b)

- **„Mail schreiben“ entfällt** nach Nachrücken, Von Hand, Person dazu und Zurückholen, wenn die Mails eingerichtet
  sind – die Bestätigung kommt von selbst. Nach einer Absage bleibt es. Die Regel steht an einer Stelle
  (`mailAnbieten`).
- „Leitung benachrichtigen“ (geplant für A9-2b) ist **gestrichen**: `informLeader` schickte in keinem Versuch eine Mail,
  auch nicht an eine zweite Leitung (gemessen 26./28.10.2026).

### Geändert (Ablauf in Musik-App und Dienstplaner, E6-O O3, #747)

- **Das Punkt-Fenster sieht aus wie ChurchTools** (Variante B des Fenster-Entwurfs, abgenommen 23.10.2026): Titel des
  Punkts links, X rechts; darunter „Position 2 von 8 · 10:00 – 10:04“ mit **‹ ›** zum vorigen und nächsten Eintrag.
  Die Felder stehen als **Liste „Beschriftung | Feld“** in einer umrandeten Fläche, alle gleichzeitig bearbeitbar;
  unten links **„Eintrag löschen“** (rot), rechts „Abbrechen · Speichern“. Am Handy stehen die Knöpfe untereinander.
- **‹ › blättern nur, wenn nichts ungespeichert ist** – sonst sind sie gesperrt, mit dem Hinweis „Zum Blättern erst
  speichern oder abbrechen.“ (Alwin). Beim Blättern blendet das Fenster nicht neu ein.
- **„Zuständig“ ist eine Zeile mit Pfeil** (Alwin): Sie zeigt die Dienste ohne Klammern und die eingeteilten Personen;
  ein Tipp öffnet die Bearbeitung im Fenster („Zurück · Übernehmen“). Gespeichert wird weiter erst mit „Speichern“.
- **„Lied“ ist eine Zeile mit Pfeil** (Musik-App): öffnet „Lied verknüpfen“ – jetzt ebenfalls ein Fenster im
  ChurchTools-Aufbau („Abbrechen“ führt zurück, das X schließt ganz). Leer steht „+ Hinzufügen“ da.
- Ein Tipp neben das Fenster schließt weiterhin nur, wenn nichts geändert ist.

### Geändert (Dienstplaner)

- **Am Rechner und iPad steht das grüne „+“ oben rechts im Ablauf** (wie „+ Termin“ im ChurchTools-Kalender, mit Menü
  „Programmpunkt · Überschrift hinzufügen“) statt des blauen Punkts unten rechts; am Handy bleibt der Punkt (Alwin,
  28.10.2026 – wie die Musik-App seit S2).
- **Der Reiter „Termine“ heißt jetzt „Dienste“** (Alwin) – oben in der Leiste, am Handy unten, als Überschrift der
  Liste und im Zurück-Knopf eines Termins. Die Adresse bleibt `#/termine`, gemerkte Links gehen weiter.

### Intern (E6-O O3)

- `Sheet` kann mehr: `links` (ein Knopf ganz links in der Fußzeile, auch im Dokument zuerst), `mittel` (560 px),
  `onHintergrund` (eigener Weg für den Tipp daneben) und `einblenden={false}` (ohne Einblenden, wenn ein Fenster ein
  gleiches ersetzt). Neue Knopf-Art `FensterKnopf art="loeschen"`.
- Das Punkt-Fenster war ein eigenes Overlay und fiel deshalb nie unter `fensterAufbau.test.ts`; jetzt ist es ein
  `Sheet`, ebenso die Liedwahl der Musik-App. `zeitPlus` und `zustaendigText` liegen in `shared/ct/ablaufZeile.ts`.
- `LiedKarte` kennt `flach` (ohne Rahmen, für die Feldliste).

### Intern (Protokolle)

- **Wackelnder Test behoben:** Die Tests der Suche (`Suche.test.tsx`) warteten nur auf die Überschrift („Treffer“,
  „Alle Beschlüsse“) und prüften dann sofort die Liste. Die Überschrift steht aber schon über „Wird geladen …“ – unter
  der Last der Gesamtsuite war die Liste am 28.10.2026 noch leer. Jetzt warten sie, bis das Laden fertig ist.
  Gegenprobe: Mit 50 ms Ladezeit fielen vorher 7 von 11 Tests, jetzt keiner. Für Nutzer kein Fehler – während des
  Ladens steht unter der Überschrift „Wird geladen …“, keine leere Liste.

### Neu (Protokolle, S4-3b)

- **Ein Tagesordnungspunkt zieht seinen Abschnitt mit** (Alwin 28.10.2026, Entwurf 7): Wer eine Überschrift am Griff
  zieht, verschiebt alles bis zur nächsten Überschrift gleicher oder höherer Stufe – Text, Aufgaben, Beschlüsse, Termine
  und feste Punkte. Überschrift 2 und 3 nach derselben Regel.
- **Abgelegt wird nur an Abschnittsgrenzen:** Lässt man mitten in einem anderen Punkt los, rückt der Abschnitt an die
  nächste Grenze – ein anderer Punkt wird nie zerschnitten. Einmal „Rückgängig“ holt alles zurück.
- **„Nach oben“ / „Nach unten“** im Griff-Menü einer Überschrift: springt um einen ganzen Abschnitt – auch der Weg am
  Handy, wo Ziehen mit dem Finger meist nicht geht.

### Behoben (Protokolle)

- Der Griff an einer Überschrift stand eine halbe Zeile tiefer, neben dem nächsten Block – wer „Punkt 2“ greifen
  wollte, zog Punkt 1 (seit S4-1: BlockNote verschiebt ihn passend zu seinen großen Überschriften, unsere sind kleiner).

### Intern (Protokolle, S4-3b)

- Regel `shared/protokolle/abschnitte.ts` (`abschnittEnde`, `ablegeStelle`, `nachbarStelle`, `abschnittVerschoben`);
  Anbindung `protokolle/src/abschnittZiehen.ts`: Beim Ziehen markiert sie den Abschnitt (BlockNote zieht dann alle
  markierten Blöcke im Bild), beim Loslassen setzt sie ihn selbst in einem Schritt. Die Markierung wird vorher
  aufgehoben – beim Durchklicken gefunden: „Rückgängig“ holte sie sonst zurück, und ein danach gezogener einzelner Block
  nahm die ganze Markierung mit. Blöcke ohne Überschrift legt BlockNote weiter frei ab.

### Geändert (Musik-App, Knöpfe im ChurchTools-Look – Scheibe S2)

- **„Eintrag hinzufügen“ wie in der ChurchTools-App:** Im Bearbeiten des Ablaufs fragt das Plus zuerst
  **„Option wählen“** – Programmpunkt, Lied oder Überschrift. Am Handy schwebt weiter das runde blaue Plus und öffnet
  ein Blatt von unten; am iPad und Rechner steht oben ein grüner Knopf **„+ Eintrag hinzufügen“** mit einem kleinen
  Menü (wie „+ Gruppe erstellen“ in ChurchTools). „Lied hinzufügen“ öffnet gleich die Liedsuche; wer sie ohne Lied
  verlässt, hat nichts angelegt. Escape schließt Menü und Blatt.
- **Abwesenheiten:** Am iPad und Rechner steht „+ Zeitraum eintragen“ grün oben rechts, am Handy bleibt das Plus.
- **Knöpfe in Listen eckig mit Rahmen** statt rund: Plus und Stift in der Liederliste, das Plus in der Liedsuche des
  Ablaufs und „+ Anlegen“ bei Terminen ohne Ablauf.

### Geändert (Dienstplaner)

- Das Plus im Ablauf fragt ebenfalls erst **„Option wählen“** (Programmpunkt oder Überschrift).

### Neu (Organigramm, O7b-2, #736)

- **Ansicht wählen** über dem Baum: **Karten** wie bisher oder die neue **Liste** – die Gemeinde als Gliederung mit
  Linien, nur Namen, jede Gruppe klappt auf und zu (anfangs Gemeinde und Bereiche offen), dazu **Alle auf-/zuklappen**.
  Die Wahl merkt sich das Gerät; ohne Wahl startet das Handy mit der Liste.
- **Anfangen bei** einem Bereich – Karten und Liste zeigen dann nur ihn. Im Gruppenfenster **„Im Organigramm hier
  anfangen“** für jede Gruppe mit Untergruppen (auch aus den Reitern Personen und Hinweise). Blendet der Typ-Filter
  die Spitze aus, gilt wieder die ganze Gemeinde.

### Intern (Organigramm)

- Der gefilterte, sortierte Baum wird einmal in `App` gerechnet und an Karten, Liste und „Hier anfangen“ gegeben.
- `auswahl.ts`: Lesen und Merken im Gerät über eine gemeinsame Stelle (Typ-Filter und Ansicht).

### Geändert (Organigramm und Protokolle, E6-O F5, #741)

- **Die letzten Fenster im ChurchTools-Aufbau:** im Organigramm das Fenster einer Gruppe und einer Person, in den
  Protokollen „Gruppe einrichten“ und „Vorlage“ – Titel links, **X rechts**, Knöpfe **rechts unten** (am Handy
  untereinander, Hauptknopf oben). Damit haben alle Fenster aller Apps diesen Aufbau.
- **Fenster einer Gruppe (Organigramm):** Austragen, Rolle ändern, Person aufnehmen, Obergruppe ändern/lösen/dazu und
  Untergruppe anlegen **ersetzen jetzt den Inhalt**, statt unter der Mitgliederliste zu erscheinen (Alwin). Unten
  stehen nur „Zurück“ und der Hauptknopf („Austragen“, „Ändern“, „Aufnehmen“, „Umhängen“ …); „Zurück“ führt zur
  Gruppe, ganz zu geht es über das X. Während etwas gespeichert wird, sind X und „Zurück“ gesperrt.
- **Vorlage (Protokolle):** „Speichern“ steht unten; „Vorlage löschen“ bleibt getrennt im Inhalt.
- Textknöpfe im Organigramm („Erneut versuchen“, „Wie heute“) sehen aus wie im Dienstplaner: halbfett statt
  unterstrichen, gesperrt blasser.

### Intern (E6-O F5)

- `ui/fenster/fensterAufbau.test.ts` prüft jetzt **alle** Apps – die Ausnahmeliste (`NOCH_NICHT_UMGEZOGEN`) ist weg,
  dazu ein Test, dass wirklich alle Apps im Blick sind.
- Die Schritt-Bausteine im Organigramm (`StrukturSchritte`, `MitgliedSchritte`) zeigen nur noch den Inhalt; Auswahl
  (Person, Rolle) und Knöpfe hält `GruppenFenster`, „Anlegen“ schickt das Formular per `form=` ab.
- Drei gleiche `.link`-Stile (Organigramm) nutzen `m.textKnopf`; entfernt: `.primaer` in „Gruppe einrichten“ und
  „Vorlage“.

### Intern (Protokolle)

- **Wackelnder Test behoben:** `editorSchema.test.tsx` hängte zwei echte Editoren ein und nie wieder aus. Ein später
  Zeitgeber von ProseMirror (20 ms) fasste dann nach dem Abbau von jsdom `document` an – die CI scheiterte mit
  „document is not defined“, obwohl alle Tests grün waren (26.10.2026). Jetzt werden eingehängte Editoren nach jedem
  Test ausgehängt (und damit zerstört); ein eigener Test prüft, dass ein ausgehängter Editor `document` nicht mehr
  anfasst.

### Geändert (Musik-App, Seitenköpfe im ChurchTools-Look)

- **Seitenköpfe wie in ChurchTools** statt runder Knöpfe: Der Ablauf hat oben eine weiße Kopfkarte mit
  „← Termine“, **Teilen**, **Abschließen** und **Bearbeiten** (am Handy nur als Symbol; blau ist erst **Fertig** im
  Bearbeiten); Übersichten zeigen
  ihren Titel links und Vollbild rechts. Der Kopf scrollt mit dem Inhalt.
- **Reiter oben am iPad und Rechner:** Termine · Lieder · Abwesenheiten · Mehr stehen dort oben als Text, der gewählte
  blau unterstrichen – wie die Reiter in ChurchTools „Events“. Am Handy bleibt die Leiste unten; der gewählte Reiter
  hat jetzt eine blaue Linie oben (in allen Apps mit dieser Leiste).

### Neu (Anmeldungen, A9-2a)

- **Mails bearbeiten** – „Bearbeiten“ an der Karte „Mails“ öffnet das Fenster „Mails“ (im ChurchTools-Aufbau) mit den
  Reitern **Bestätigung** und **Warteliste**: je Mail eigener Betreff, eigener Absatz und Gruß; der **Absender** ist
  aus der Leitung der Veranstaltung wählbar. Termin, Betrag, Bankdaten, Link und Kontakt bleiben fest (Alwin,
  24.10.2026: fester Rahmen + eigener Absatz). **Vorschau** über ChurchTools mit dem Text im Fenster – für eine echte
  Anmeldung mit passendem Status, sonst für den Absender.
- Der eigene Text steht in der **Beschreibung der Routine** (Alwin, 26.10.2026; gemessen: bis 1.000 Zeichen, bleibt beim
  Neuschreiben der Schritte stehen) – nicht öffentlich. Das Fenster zählt mit und sperrt „Speichern“, wenn es zu lang ist.
- **Die Mails bleiben aktuell:** Beim Öffnen einer Veranstaltung gleicht die Erweiterung die Mails mit den Einstellungen
  ab und schreibt sie neu, wenn Termin, Bezahlung, Kontakt, Preise oder Name sich geändert haben (auch über
  „Rückgängig“ oder in ChurchTools selbst) – mit Absender und eigenem Text von dort. Nur, wo beide Abläufe an sind.
- **Kopien** merken sich ihre Vorlage (`kopieVon`) und übernehmen beim Freigeben deren eigenen Mailtext.

### Geändert (Anmeldungen, A9-2a)

- Die Bestätigung nennt nur noch den Betrag, nicht mehr die Aufschlüsselung – sie kam in einer Zeile an (echte Prüfung
  A9-1, 24.10.2026; Alwin, 26.10.2026).

### Neu (Organigramm, O7b-1, #736)

- **Ansichten-Kern** (noch ohne Oberfläche, `shared/organigramm/ansichten.ts`): was von der Gemeinde zu sehen ist –
  Spitze ist die Gemeinde (in ChurchTools keine Gruppe, nur ihr Name) oder eine Gruppe („Anfangen bei“), jede Gruppe
  klappt auf und zu (anfangs Gemeinde und Bereiche offen), „Alle auf-/zuklappen“ nur unter der Spitze. Eine Gruppe mit
  zwei Obergruppen steht unter beiden und klappt an jeder Stelle für sich.
- **Drei Anordnungen** als reine Rechnung: **von oben** (Bereiche nebeneinander, darunter gestapelt), **von links**
  und **Mindmap** (Bereiche nach Zeilen auf rechts und links verteilt) – Kästchen, Linien, Rahmen und wo der Blick
  anfängt. Die Textbreite misst die Oberfläche; gezeichnet wird ab O7b-3.

### Neu (Protokolle, S4-3a)

- **Feste Punkte zeigen jetzt etwas** (Alwin 26.10.2026, Entwurf 7): **„Offene To-Dos“** listet die offenen To-Dos der
  Gruppe aus früheren Sitzungen mit Status-Kreis, Wer und Bis (überfällige zuerst); darunter eingeklappt **„Seit der
  Sitzung am … erledigt“**. Im Editor hakt man sie direkt am Kreis ab, in der Lese-Ansicht ist es nur Anzeige.
  **„Protokoll der letzten Sitzung“** zeigt das letzte freigegebene Protokoll der Gruppe; **„Öffnen“** zeigt es in
  einem Fenster, ohne den Editor zu verlassen.
- Feste Punkte lassen sich nachträglich einfügen – über zwei Knöpfe in der Werkzeugleiste und im **„/“-Menü** (Gruppe
  „Feste Punkte“): Tagesordnungspunkt mit Titel, darunter der Punkt und eine Zeile für Notizen.
- **Umschalter „Schreiben | Lesen“** im Editor: zeigt dasselbe Protokoll als ruhige Lese-Ansicht, ohne Werkzeugleiste.
  Lesen setzt keine Sperre; was noch nicht gespeichert war, wird beim Umschalten sofort gespeichert.
- **Werkzeugleiste bricht am Rechner um** statt rechts abgeschnitten zu sein – Zitat, Trennlinie und die festen Punkte
  waren mit der Maus nicht erreichbar (ohne sichtbaren Rollbalken). Am Handy bleibt sie wischbar.

### Intern (Protokolle, S4-3a)

- Regel `shared/protokolle/festePunkte.ts`: `letztesProtokoll`, `offeneVonFrueher` (nutzt `offene`/`erledigtSeit`) und
  `festePunkteFesthalten` für die Freigabe (S6) – **bis zur Freigabe live, danach festgehalten** in `props.fest` des
  Verweis-Blocks. „Wie letztes Mal“ und Vorlagen übernehmen nichts Festgehaltenes.
- Ein Baustein `FesterPunkt` für Editor und Lese-Ansicht, `FestePunkteRahmen` (Kontext + Fenster). Titel der festen
  Punkte an einer Stelle (`FESTE_PUNKTE`, auch fürs Vorlagen-Fenster).
- Ein Klick in einen festen Punkt im Editor setzt weder Cursor noch Markierung (beim Durchklicken gefunden: Tippen
  danach ersetzte den Punkt bzw. zog zwei Tagesordnungspunkte zusammen) – Test für beide Hälften.
- `Sheet` kann `breit` (bis 760 px) für Fenster zum Lesen; neues Symbol `todo-liste`.

### Geändert (Anmeldungen, E6-O F4)

- **Alle Fenster der Anmeldungen im ChurchTools-Aufbau** (#734): Titel links, **X rechts**, Knöpfe **rechts unten**,
  am Handy – und wenn sie nicht nebeneinander passen – untereinander mit dem Hauptknopf oben. Betroffen sind 33
  Fenster: Neue Veranstaltung, Verwalten (Umbenennen, Freigabe zurücknehmen, anderes Team, Löschen), Archiv, Termin,
  Anmeldung, Wer meldet sich an?, Bezahlung, Daten löschen, alle Preis-Fenster, Einstellungen der Gemeinde, Freigeben,
  QR-Code, Druckliste, Rundmail, Anmeldung von Hand, Zurückholen und das Fenster einer Anmeldung.
- **Mehrstufige Fenster haben unten nur „Zurück“ und den Hauptknopf**, ganz zu geht es über das X (Alwin): Anmeldung
  von Hand, Rundmail-Vorschau und „… jetzt senden?“, im Fenster einer Anmeldung „Nachrücken?“, „Absagen?“ (dort
  führt „Abbrechen“ zurück zur Anmeldung) und die fertige Mail.
- **Zwei Wege unten nebeneinander:** QR-Code „als Bild“ / „Aushang als PDF“, Druckliste „Herunterladen“ / „Teilen …“,
  Rundmail „Vorschau“ / „Senden …“, „Gibt es schon“ „Zurück“ / „Trotzdem neu anlegen“. „Baustein entfernen“ in den
  Preis-Fenstern bleibt getrennt im Inhalt.
- **Während etwas gespeichert, gesendet oder freigegeben wird**, sind X und „Abbrechen“ gesperrt.
- „Heruntergeladen“ in der Druckliste steht jetzt über den Knöpfen statt zwischen ihnen.

### Intern (E6-O F4)

- `anmeldungen/src` ist aus der Ausnahmeliste von `ui/fenster/fensterAufbau.test.ts` heraus – übrig sind Organigramm
  und Protokolle (F5).
- Neu: `FensterLink` (`ui/fenster/FensterKnopf`) – derselbe Knopf als Link, für „Im Mailprogramm öffnen“ (`mailto:`).
- Neuer Test-Helfer `ui/fenster/fenster.testutil.ts` (`knopfFolge`, `fensterKnoepfe`); er ersetzt 19 gleichlautende
  Kopien in den Tests von Dienstplaner und Musik-App.
- Entfernt: `.knoepfe` und `.gefahrKnopf` (Anmeldungen) – die Rückfragen reichen ihre Knöpfe als `FrageKnoepfe` bzw.
  `MailKnoepfe` an das Fenster.

### Behoben (Anmeldungen)

- **Kopie einer älteren Veranstaltung nahm keine Anmeldungen an** – „Wie eine frühere Veranstaltung“ übernahm den
  Bestätigungsmodus der Vorlage. Stand der auf „alle bestätigen“ (ältere Veranstaltungen), scheiterte das Formular schon
  beim ersten Schritt mit „PersonId or eMail must be present“. Der Modus „Unbekannte ohne Bestätigungsmail“ wird jetzt
  beim Anlegen, beim Kopieren und beim Freigeben gesetzt – eine Stelle (`ohneBestaetigungsmail`), jedes Mal
  nachgelesen. Das Freigeben repariert damit auch Kopien, die schon so entstanden sind. Gefunden bei der echten Prüfung
  von A9-1 (24.10.2026).

### Neu (Anmeldungen, A9-1)

- **Bestätigungsmails über ChurchTools** – beim Freigeben richtet die Erweiterung zwei Abläufe (Routinen) ein: „Platz“
  schickt nach dem Anmelden und beim Nachrücken eine Bestätigung mit Termin, Anmelde-Nr., Betrag, Bankdaten und dem
  Link zu „Deine Anmeldung“; „Warteliste“ nennt den Platz auf der Warteliste. Die Standard-Mail von ChurchTools geht
  danach aus. Absender ist, wer freigibt (wenn Leitung), sonst die erste gewählte Leitung. Gemessen 24.10.2026
  (`messung-a9-2026-10-24.md`), Entwurf `a9-ablaeufe-v1`.
- Betrag und Bankdaten stehen nur in der Mail zur ersten Person einer Anmeldung (dort liegt der Betrag), die Anrede an
  den Kontakt ebenso; Anmeldungen durchs Team bekommen die Bestätigung auch – ohne Link (Alwin, 24.10.2026).
- Neues Systemfeld **„Link zur Anmeldung“**: Das Formular schreibt beim Anmelden den Link mit dem Schlüssel der Person
  hinein (`abmeldeLink`) – die Routine-Mail kennt keinen Platzhalter für den Abmelde-Schlüssel.
- Karte **„Mails“** im Reiter „Veranstaltung“ (nur ansehen): eingerichtet, noch nicht eingerichtet (Standard-Mail), im
  Entwurf „wird beim Freigeben eingerichtet“.
- Fehlt das Recht „Routinen verwalten“, wird trotzdem freigegeben; die Meldung sagt, dass ChurchTools seine
  Standard-Mail schickt. Eine eigene Routine aus ChurchTools an derselben Stelle fasst die Erweiterung nicht an.
- „Rückgängig“ nach dem Absagen sagt jetzt, dass ChurchTools beim Wiedereintragen die Bestätigung noch einmal schickt;
  nach dem Rückgängigmachen verschwindet der Satz.
- Die Fenster „Nachrücken“, „Von Hand“ und „Zurückholen“ sagen, was ChurchTools schickt – mit eingerichteten Mails die
  Bestätigung, sonst wie bisher (`mailHinweis`, eine Stelle). Gefunden bei der echten Prüfung in der Test-Instanz.

### Intern (Anmeldungen, A9-1)

- `shared/anmeldung/ablaeufe.ts` baut die Mails (eine Stelle), `anmeldungen/src/ablaeufe.ts` schreibt und liest nach.
- Bankdaten-Zeilen an einer Stelle (`bankZeilen`) – Bescheid nach dem Nachrücken, Rundmail und Bestätigung nutzen
  dieselbe; `htmlSicher` aus der Rundmail für alle.

### Neu (Protokolle, S4-2)

- **Aufgaben im Protokoll sind To-Dos** (Alwin 24.10.2026): Eine Aufgabe mit Text wird beim Speichern sofort zum
  To-Do in „Mitarbeit“ – die Zuständigen sehen sie gleich unter „Meine offenen To-Dos“, auch solange das Protokoll
  Entwurf ist. **Das Protokoll führt:** Text ändern zieht ins To-Do mit; Aufgabe löschen vermerkt das To-Do als
  gelöscht (nie hart, mit Verlauf), „Rückgängig“ holt es mit Wer/Bis/Status zurück.
- An der Aufgabe wie in Entwurf 7: **Status-Kreis** vorne (offen → in Arbeit → erledigt), Schildchen **„Wer?“** (Häkchen
  je Gruppenmitglied + externer Name, z. B. „Hausmeister Müller“) und **„Bis“** (Datum, überfällig rot). Geändert wird
  direkt das To-Do, nicht das Protokoll.
- **Beschluss** und **Termin** (mit Datum-Schildchen, nur im Protokoll) als eigene Blöcke; Aufgabe, Beschluss und
  Termin haben Knöpfe in der Werkzeugleiste und Einträge im „/“-Menü. **„[] “ + Leertaste macht eine Aufgabe** (die
  einfache Checkliste gibt es weiter über Textart und „/“-Menü).

### Intern (Protokolle, S4-2)

- Regeln `aufgabenAbgleich`, `aufgabenIdsVergeben`, `alsWiederhergestellt` in `shared/protokolle/aufgaben.ts`;
  `protokolle/src/aufgabenSchreiben.ts` (frisch lesen, auf diesem Stand planen, schreiben, nachlesen) – auch
  `ladeAufgaben` liest jetzt darüber. Der Abgleich läuft beim Speichern **nach** der Sperr-Prüfung und **vor** dem
  ersten Schreiben am Protokoll: ein Fenster ohne Sperre fasst die To-Dos nie an.
- Aufgaben-IDs werden außerhalb des Rückgängig-Verlaufs vergeben (sonst nahm „Rückgängig“ die ID weg und das To-Do
  wäre als gelöscht vermerkt worden – beim Durchklicken gefunden, Test gegen den echten Editor).
- `ladeGruppenMitglieder` (nur aktive Mitglieder; `mitgliederAus` liefert die Angefragten mit – Test).
- Neue Symbole `kreis`, `kreis-halb`, `kreis-haken`, `aufgabe`, `stempel`; Baustein `StatusKreis`.

### Neu (Protokolle, S4-1)

- **Protokolle schreiben** (Bauplan S4-1, Entwurf 7). Öffnet die Leitung ein Protokoll im Entwurf, steht sie gleich im
  Editor (BlockNote 0.56, fest gepinnt): Text, Tagesordnungspunkt (Überschrift 1, nummeriert) und Überschrift 2/3,
  Aufzählung, Nummerierung, Checkliste, Zitat, Trennlinie, Einrücken beliebig tief (Tab/Umschalt+Tab), „/“-Menü,
  Kürzel wie „- “, Griffe zum Verschieben (nicht an normalem Text). Feste **Werkzeugleiste** oben – am Handy waagrecht
  wischbar – mit Rückgängig, Textart, fett/kursiv/unterstrichen/durchgestrichen, Markieren, Formatierung entfernen,
  Listen, Ein-/Ausrücken, Zitat, Trennlinie. Die Bereiche Beschlüsse · To-Dos · Termine darunter folgen dem Text live.
  Der Editor wird erst geladen, wenn jemand schreibt – wer nur liest, lädt ihn nie.
- **Automatisch speichern** (Alwin 24.10.2026): drei Sekunden nach der letzten Eingabe, oben „gespeichert 19:42“;
  scheitert es (Netz, ChurchTools), bleibt der Text im Editor, „nicht gespeichert – wird erneut versucht“, neuer Versuch
  nach zehn Sekunden. Gespeichert wird als Kopf + gepackte Teile in der Reihenfolge „neue Teile → nachlesen → Kopf →
  nachlesen → alte Teile löschen“; vor jedem Schritt wird frisch gelesen, nach jedem nachgelesen.
- **Schreibsperre** („Johann schreibt gerade“): entsteht mit der ersten Änderung – wer nur reinschaut, blockiert
  niemanden. Wer währenddessen öffnet, liest den gespeicherten Stand mit (alle 30 Sekunden) und kann das Schreiben mit
  Rückfrage **übernehmen**; das andere Fenster hört beim nächsten Speichern auf und behält seinen ungespeicherten Rest
  sichtbar. Dieselbe Person in zwei Fenstern oder auf zwei Geräten sperrt sich ebenso („Du schreibst gerade in einem
  anderen Fenster“). Hat inzwischen jemand anderes gespeichert, überschreibt das Fenster nichts, sondern bietet „Aktuellen
  Stand laden“ an. Verlassen mit Ungespeichertem fragt nach.
- **Einfügen aus Word:** Aufzählungen und Nummerierungen aus Word kommen als echte, verschachtelte Listen an (vorher
  Absätze mit „·“).
- **Markieren** und **Trennlinie** erscheinen auch in der Lese-Ansicht (neuer Wert `--markiert`); ein Test hält fest,
  dass die Lese-Ansicht jede Blockart zeigt, die der Editor kennt.

### Intern (Protokolle, S4-1)

- `protokolle/src/schreiben.ts` (Sperre nehmen, speichern, übernehmen, freigeben), `schreibSteuerung.ts` (Zeitregeln,
  mit Fake-Timern getestet), Regeln `schreibLage`, `sitzungAusWerten`, `sperreVon`, `wertInhalt` in
  `shared/protokolle/speicher.ts`; die Sperre trägt jetzt eine Fenster-Kennung. `dokumentAusTeilen` zählt einen doppelt
  liegenden Teil desselben Stands nur einmal. `fremdeTypen`: Protokolle mit Blöcken, die der Editor nicht kennt, öffnen
  nur zum Lesen, damit nichts verloren geht.
- Die Bereiche (Beschlüsse · To-Dos · Termine) sind ein gemeinsamer Baustein `Bereiche.tsx` für Ansicht und Editor.
- `modulRechteAus` liegt jetzt in `shared/ct/modulRechte.ts` (vorher im Dienstplaner) – die Protokolle lesen damit, wer
  schreiben darf.
- Pack-Prüfung der Erweiterungen herausgelöst nach `scripts/globaleCss.mjs` und getestet: Selektoren mit Klasse/ID gelten
  wie in `cssBereich.ts` als unbedenklich, Kommas in `:is(…)` teilen nicht mehr (vorher ~260 Fehlalarme durch
  BlockNote/Mantine).
- Neue Linien-Symbole für die Werkzeugleiste (`liste`, `nummern`, `zitat`, `trennlinie`, `einruecken`, `ausruecken`,
  `format-weg`).

### Geändert (Musik-App, E6-O F3)

- **Alle Fenster der Musik-App im ChurchTools-Aufbau** (#726): Titel links, **X rechts**, Knöpfe **rechts unten**, am
  Handy untereinander mit dem Hauptknopf oben. Betroffen sind 24 Fenster: Kapo, Tonart, Akkord, Abschnitte
  transponieren, Abwesenheit, Teil eines Zeitraums, PDF teilen, Notizen von …, Zum Ablauf hinzufügen, Dateien, Neues
  Lied, Lied bearbeiten, Arrangement, „Lied gibt es schon“ und alle Fenster der Verwaltung.
- **„Speichern“ steht unten** – auch bei „Lied bearbeiten“ und „Arrangement“, wo es vorher mitten im Fenster stand.
  „Zum Standard machen“ und „Löschen …“ bleiben getrennt im Inhalt.
- **Zwei Wege unten nebeneinander:** PDF „Herunterladen“ / „Teilen“, Zeitraum „löschen“ (rot) / „anpassen“, „Lied gibt
  es schon“: „Trotzdem neu anlegen“ / „… verwenden“.
- **Nach „Lied angelegt“** stehen alle nächsten Schritte unten: Fertig · Noch ein Lied · Notenblatt · Lied öffnen bzw.
  Zurück zum Eintrag.
- Speichern-Knöpfe zeigen „Wird gespeichert …“ statt eines Kreisels.

### Geändert (alle Apps, E6-O F3)

- **Passen die Knöpfe unten nicht nebeneinander, stehen sie untereinander** – auch am Rechner, der Hauptknopf oben
  (Alwin). Vorher rutschte bei drei langen Knöpfen der Hauptknopf allein in eine zweite Zeile. Gilt für alle Fenster
  und Bestätigungen, z. B. auch den Zauberstab im Dienstplaner bei vielen Vorschlägen.

### Intern (E6-O F3)

- „Links verwalten“, „Termin-Arten“ und „Termine ohne Ablauf“ zeichnen ihr Fenster selbst, damit „Speichern“ in die
  Fußzeile kann.
- Neuer Dauer-Test `ui/fenster/fensterAufbau.test.ts`: In umgezogenen Apps fällt jedes Fenster ohne `knoepfe` auf; die
  Liste der noch nicht umgezogenen Apps (Anmeldungen, Organigramm, Protokolle) muss ehrlich bleiben.
- `FensterKnopf` kann ein Symbol neben der Beschriftung zeigen. Neuer Hook `ui/fenster/useKnopfZeile` (misst die
  Knopfzeile, `data-stapel`/`data-messen` im Mixin `fensterKnopfZeile`). Entfernt: `TeilenFenster.module.scss` und die
  nachgebauten Hauptknöpfe (`.orgSave`, `.save`, `.primaryWide` u. a.).

### Neu (Organigramm, O7-4, #719)

- **Präsentation „Neue Gliederung | Heute“** für Gruppen-Admins mit einem Plan (wie im Entwurf vom 19.10.2026): Die
  Präsentation beginnt mit der neuen Gliederung – neue Gruppen und neue Namen aus dem Plan, archivierte Gruppen fehlen
  (ihre Untergruppen rücken hoch), neue Gruppen stehen als „Mitarbeitende gesucht“ da. Oben umschalten auf „Heute“;
  der Wechsel führt zur Übersicht. Ohne Plan, ohne Admin-Recht oder wenn der Plan gerade nicht lesbar ist: nur „Heute“.
- Die Kopfleiste der Präsentation bricht am Handy um, statt „Schließen“ über den Rand zu schieben.

### Intern (Organigramm)

- `planAlsBaum` (`shared/organigramm/plan.ts`): der Plan als dieselben Knoten wie heute – die Präsentation rechnet
  nichts nach.

### Neu (Organigramm, O7-3, #719)

- **Umbau** im Reiter „Neue Gliederung“ (Umschalter „Plan | Umbau · N offen“): die Schritte vom Plan nach ChurchTools –
  neue Gruppen anlegen, umhängen, umbenennen, archivieren – mit Fortschritt. **Ausführen** ändert ChurchTools sofort
  und liest nach; danach **Rückgängig** für den letzten Schritt. **Alle offenen nacheinander ausführen** (nach
  Rückfrage) liest vor jedem Schritt neu, macht auch, was erst dadurch frei wird, und hält beim ersten Fehler an.
- **Archivieren wartet**, solange in ChurchTools noch Gruppen darunter hängen (Alwin, 24.10.2026). Archivieren setzt
  den Status „archiviert“ – Mitglieder und Historie bleiben.
- Erledigt ist, was ChurchTools schon so zeigt; eine neue Gruppe, die es dort schon gibt, lässt sich **im Plan
  übernehmen**. Vom Umbau angelegte Gruppen bleiben als erledigt in der Liste – ebenso ein Umbenennen, wenn die Gruppe
  danach archiviert wurde (gefunden in der Test-Instanz).

### Intern (Organigramm)

- Messung `organigramm-planung/docs/messung-o7-3-2026-10-24.md`: Umbenennen/Archivieren per `PATCH /groups/{id}`;
  archivierte Gruppen fehlen in `GET /groups` und in der Hierarchie (eigens über `group_status_ids[]`), ChurchTools
  nimmt auch einen leeren Namen an.
- `shared/organigramm/umbau.ts` (Schritt ausführen/zurücknehmen), `obergruppenGenau` und `archivStatus` in
  `struktur.ts`, Anlegen ohne Obergruppe; `umbauSchritte` mit archivierten Gruppen als eigener Liste; der Nachbau von
  ChurchTools für Tests liegt jetzt an einer Stelle (`struktur.testutil.ts`); `ladeGruppenbaum` für Start und Umbau.

### Geändert (Musik-App, Lied-Editor L6)

- **„Einfügen“ statt „Format“** im Lied-Editor: Ein Menü mit den Teilen (Vers, Refrain, Pre-Chorus, Bridge, Intro,
  Zwischenspiel, Outro, Ende), dem **Pedal-Halt** und – abgesetzt – „Nur für andere Programme“ (Kapo, neue Spalte,
  neue Seite, Untertitel; mit dem Hinweis, dass sie in der App nichts bewirken). Ein neuer Teil kommt als Band
  **unter** die Zeile, in der der Cursor steht, mit einer leeren Zeile zum Lostippen; „Vers“ nummeriert sich selbst
  („Vers 2“), die übrigen nur, wenn es den Namen schon gibt. Titel, Interpret, Tonart, Tempo, Takt, CCLI und Copyright
  stehen im Abschnitt **Liedinfo**: Ein Tipp öffnet die Liedinfo bei genau diesem Feld (die Werte stehen in
  ChurchTools); wo es keine Liedinfo gibt, kommt die Angabe wie früher in den Text. Teile mit **eigenem Namen**
  (z. B. Tag, Instrumental) über „Eigener Name …“.
- **Ruhigerer Text:** Die Zeile `{key: …}` und die Ende-Marken `{end_of_verse}` & Co. sind im Editor ausgeblendet –
  die Tonart nennen Kopf und Akkord-Leiste, das Band markiert den Anfang jedes Teils. Im „ChordPro-Text“ sind beide
  zu sehen, gespeichert bleiben sie unverändert.

### Behoben (Musik-App, Lied-Editor L6)

- **Kapo und Untertitel einfügen:** Der Cursor stand hinter der Klammer statt davor – aus einer eingetippten „2“
  wurde `{capo: }2`. Schon im alten Format-Menü so; gefunden beim Prüfen in der Test-Instanz.

### Neu (Organigramm, O7-2, #719)

- **Reiter „Neue Gliederung“** – nur für Gruppen-Admins (Entwurf `o7-plan-v1`): **Plan anlegen** kopiert die heutige
  Gliederung; per Klick auf eine Gruppe im Plan umbenennen, woanders einhängen (Liste mit Suche, ohne Kreis), Untergruppe
  anlegen, archivieren oder eine neue Gruppe wieder herausnehmen, **Wie heute** nimmt alles zurück; **＋ Neuer Bereich**.
  Marken „neu“, „umgehängt“, „umbenannt“, „wird archiviert“ mit „vorher …“. ChurchTools selbst ändert sich nicht.
- Jede Änderung wird sofort gespeichert. Speichert ein anderer Admin gleichzeitig, wird **nichts überschrieben**: Der
  Hinweis nennt ihn, und **Nochmal auf dem neuen Stand** wendet die eigene Änderung auf seinen Stand an. Ebenso nach
  einer Zeitüberschreitung; bei fehlendem Recht auf die Kategorie sagt der Hinweis, welches Recht fehlt.
- **Plan verwerfen** (nach Rückfrage) löscht den Plan für alle.
- Eine Gruppe, die im Plan und in ChurchTools gegenläufig gehängt ist (Kreis), verschwindet nicht aus dem Plan.

### Intern (Organigramm)

- `shared/organigramm/plan.ts`: `planBaum`, `planUnterschied`, `planZiele` für die Ansicht; Demo (`?demo`) mit Speicher
  der Erweiterung, `?demo=konflikt` mit einem gleichzeitigen zweiten Admin.

### Geändert (Dienstplaner, E6-O F2)

- **Alle Fenster des Dienstplaners im ChurchTools-Aufbau** (#720): Titel links, **X rechts**, Knöpfe **rechts unten**.
  „Einteilungen senden“, „Alte Entwürfe“, „Vorlieben“ und der Zauberstab haben ihren Hauptknopf jetzt unten rechts
  neben „Abbrechen“. „Wer kann?“, belegter Platz, Entwurf und „Plätze“ haben unten nur „Schließen“.
- **Während etwas läuft** (senden, verwerfen, speichern, eintragen, Plätze ändern) sind X und „Abbrechen“ sichtbar
  gesperrt. Was gerade passiert, zeigt der Hauptknopf oder der Titel – kein „Bitte warten …“ mehr im Abbrechen-Knopf.
- **Zauberstab:** „Neu vorschlagen“ steht als Link oben neben „N Vorschläge“, unten nur noch Abbrechen und Übernehmen.
- **Vorlieben:** Die Auswahlfelder bekommen im Fokus den blauen Rand mit Schein wie alle Felder.

### Geändert (alle Apps, E6-O F2)

- **Am Handy stehen die Knöpfe unten in jedem Fenster untereinander**, über die volle Breite, der Hauptknopf oben – auch
  in allen Bestätigungen. Am Rechner bleibt alles nebeneinander rechts unten.
- Das X oben rechts heißt für Screenreader jetzt „Fenster schließen“, damit es sich vom Knopf „Schließen“ unterscheidet.

### Intern (E6-O F2)

- Neue Mixins `fensterX`, `fensterKnopfZeile` und `textKnopf` in `ui/design/_mixins.scss` statt je einer Kopie in
  `Sheet`, `ConfirmDialog` und den Fenstern; die vier nachgebauten `.primaer`-Knöpfe der Dienstplaner-Fenster sind weg.
- `Sheet` hat `beschaeftigt` (wie `ConfirmDialog`) und nimmt `knoepfe={null}` für Fenster nur zum Ansehen.

### Neu (Organigramm, O7-1, #719)

- **Plan-Kern für die „neue Gliederung“** (noch ohne Oberfläche): Der Plan speichert nur die **Änderungen gegenüber
  heute** – neue Gruppen, Umhängen, Umbenennen, Archivieren. „Plan anlegen“ ist damit eine Kopie von heute, und später
  direkt in ChurchTools angelegte Gruppen erscheinen von selbst im Plan (`shared/organigramm/plan.ts`).
- **Umbau-Schritte** aus dem Unterschied zu heute, in der Reihenfolge neu anlegen → umhängen → umbenennen → archivieren;
  „wartet auf …“, wenn etwas in eine noch nicht angelegte Gruppe soll; **erledigt**, sobald ChurchTools so aussieht wie
  der Plan (auch wenn es jemand direkt dort gemacht hat; eine neue Gruppe gilt als angelegt bei gleichem Namen unter
  derselben Obergruppe).
- Gespeichert als **ein Wert in der Kategorie „Plan“** mit Versionsnummer: Hat ein anderer Admin inzwischen gespeichert,
  wird nichts überschrieben (Konflikt); nach dem Schreiben wird nachgelesen. Gespeicherter Inhalt wird geprüft – kaputte
  Teile fallen weg, statt die Seite zu brechen.

### Intern (gemeinsam)

- Neuer Baustein `shared/ct/versionierterWert.ts`: ein Dokument im Speicher der Erweiterung mit Version, Konflikt und
  Nachlesen – nach dem Vorbild der Dienstplaner-Entwürfe. `ui/ct/modulPort.ts`: `versionPortFuer` (der Dienstplaner
  nutzt denselben Anschluss weiter als `entwurfPortFuer`).
- `untergruppenVon` (Organigramm) arbeitet mit beliebigen Schlüsseln – der Plan kennt neben ChurchTools-IDs eigene für
  neue Gruppen.

### Neu (Musik-App, Lied-Editor L4)

- **Liedinfo im Editor:** rechts umschaltbar **Vorschau | Liedinfo** (am Handy Reiter **Infos**) mit Titel,
  Interpret/Autor, Tonart, Tempo, Takt, CCLI-Nummer und Copyright – aus ChurchTools, gespeichert mit „Speichern“
  oben. Steht im Notenblatt etwas anderes, zeigt das Feld „Im Notenblatt steht: …“ mit **übernehmen**; ist das Feld
  in ChurchTools leer, wird es aus dem Notenblatt vorbelegt. Ohne Recht auf die Stammdaten nur zum Ansehen.
- **Die Kopfzeilen `{title}`, `{artist}`, `{tempo}`, `{time}`, `{ccli}`, `{copyright}` wandern beim Speichern nach
  ChurchTools** und verlassen das Notenblatt – aber erst, wenn ChurchTools den Wert nachweislich hat. Scheitert das
  Speichern in ChurchTools, wird gar nichts gespeichert. `{key}` (notierte Tonart) bleibt. Lieder, die nie im
  Editor gespeichert werden, bleiben wie sie sind. Im Text sind diese Zeilen ausgeblendet, im „ChordPro-Text“
  sichtbar. Die Vorschau zeigt das Blatt, wie es nach dem Speichern aussieht.
- **SongSelect-Import:** Leere ChurchTools-Felder werden aus dem importierten Notenblatt gefüllt (vorhandene nie
  überschrieben), danach verlassen die Kopfzeilen das Notenblatt. Klappt das Füllen nicht, kommt das Notenblatt
  trotzdem unverändert an.

### Intern (Lied-Editor L4)

- `shared/ct/liedinfo.ts` (Felder, Vergleich, `liedinfoZeilenEntfernen`, `LIEDINFO_ZEILE` – eine Grammatik für
  Entfernen und Ausblenden, `tempoAusText`), `shared/ct/liedinfoImport.ts`, `client/src/utils/liedinfoFormular.ts`
  (auf den Formularen des Stammdaten-Blatts), `useLiedinfoQuelle`. `metaWerte` liest alle Zeilen eines Felds
  (SongSelect bringt zwei `{artist}`).

### Geändert (alle Apps, E6-O F1)

- **Fenster wie ChurchTools, erster Schritt** (#716, Entwurf `fenster-entwurf.html`, abgenommen 23.10.2026). Der
  gemeinsame Fenster-Baustein kann jetzt den Aufbau der ChurchTools-Fenster: Titel links, **X rechts**, Knöpfe **rechts
  unten** („Abbrechen“ mit Rahmen, daneben der blaue Hauptknopf). Die Fenster ziehen App für App um; als erstes
  **„Ablauf anlegen“** (Musik-App und Dienstplaner).
- **Alle Bestätigungen** (Löschen, Ersetzen, Teilen …) stehen schon im neuen Aufbau: Text linksbündig, X oben rechts,
  Knöpfe rechts unten. Beim geteilten Ablauf stehen die drei Wege nebeneinander, am Handy untereinander.
- **Eingabefelder** bekommen beim Antippen zum blauen Rand einen hellblauen Schein, in allen Apps.
- Neuer Baustein `ui/fenster/FensterKnopf` – die eine Bauart der Knöpfe unten im Fenster.

### Neu (Protokolle, S3-4b)

- **Suche mit der Lupe** (Alwin, 23.10.2026): oben rechts im Kopf; ein Tipp klappt die Suchleiste neben den Reitern
  aus, ist es zu schmal (Handy), bekommt sie eine eigene Zeile. ✕ oder Esc schließt sie wieder, ein Reiter auch.
- **Eine Suche für alles:** Beschlüsse, To-Dos, Termine und Protokolltext aller Gruppen, filterbar nach Art und Gruppe;
  die Fundstellen sind markiert. **Ohne Suchbegriff stehen dort alle Beschlüsse** – die Beschluss-Übersicht über alle
  Sitzungen. Beschlüsse, Termine und Text kommen nur aus freigegebenen Protokollen, To-Dos aus allen.
- **Ein Treffer öffnet seine Sitzung und springt zum Tagesordnungspunkt**, der kurz hervorgehoben wird.

### Behoben (Protokolle)

- Ein Sprung von der Startseite in eine Sitzung ging verloren, wenn die Sitzungen zweimal kurz hintereinander geladen
  wurden (React-Prüfmodus, „Erneut versuchen“): Jedes Laden merkt sich sein Ziel jetzt selbst.

### Intern (Protokolle)

- `statusText()` in `shared/protokolle/aufgaben.ts` ist die eine Stelle für „in Arbeit“ – vorher stand der Text an
  drei Stellen (Protokoll, Sitzung, Startseite) und wäre mit der Suche die vierte geworden.

### Neu (Organigramm, O6, #709)

- **Leitung und Mitglieder pflegen** im Gruppenfenster – für alle, die es in ChurchTools dürfen: global (Gruppen-Admin,
  „Mitgliedschaften bearbeiten“ für die Gruppe oder ihren Typ) ODER mit der eigenen Rolle in der Gruppe
  (`/permissions/internal/groups/{id}`). Gemessen: Leitungen dürfen aufnehmen und Rollen ändern, aber nicht austragen –
  dann fehlt bei ihnen „Austragen“.
- **＋ Person aufnehmen**: Suche wie bei den Anmeldungen (nur bestehende Personen), „schon dabei“ gesperrt, Rolle =
  Standardrolle des Gruppentyps, wählbar.
- An jeder Person **Rolle** (nur Rollen des Gruppentyps, ohne versteckte; bei einer Leitungsrolle ein Hinweis auf die
  Rechte) und **Austragen** = Mitgliedschaft **beenden** (Enddatum heute), nicht löschen – die Historie in ChurchTools
  bleibt (Alwin, 23.10.2026).
- Nach jedem Schreiben wird nachgelesen; danach lädt nur diese Gruppe neu. **Rückgängig im Fenster**: Aufnehmen wird
  gelöscht (war die Person nie dabei) bzw. der alte Stand zurückgesetzt, Rolle zurück, Enddatum wieder leer.
- Rechte je Gruppe nicht ladbar → Knöpfe bleiben zu, ein Hinweis sagt es.

### Intern (gemeinsam)

- Personensuche (`personenSuchen`, `personenRoh`) aus den Anmeldungen nach `ui/ct/personen.ts` gezogen – EINE Suche für
  alle Erweiterungen; die Anmeldungen leiten weiter, ihre Oberfläche bleibt gleich.
- Rollen tragen jetzt Gruppentyp, Standard und versteckt (`rollenFuerTyp`, `standardRolle`).

### Intern (Protokolle, S3-4a)

- **Such-Kern für die globale Suche** (`shared/protokolle/suche.ts`, noch ohne Oberfläche): ein Index über
  Beschlüsse, Termine und Protokolltext aus **freigegebenen** Protokollen und über die To-Dos **aller** Protokolle
  (gelöschte nie), je mit Gruppe, Sitzung und Tagesordnungspunkt aus derselben Ableitung wie im Protokoll. Suchen
  nach Art und Gruppe, alle Wörter müssen vorkommen (auch im Punkt und im Sitzungstitel); ohne Suchbegriff die
  Beschlüsse. Dazu die Fundstellen zum Hervorheben.
- `dokumentDerSitzung()` in `shared/protokolle/speicher.ts` ist die eine Stelle für „ein geplantes Protokoll hat noch
  kein Dokument“ – vorher stand die Regel in der Ansicht, jetzt nutzen Ansicht und Suche dieselbe.

### Geändert (Musik-App + Dienstplaner, E6-O1, #710)

- **Der Ablauf sieht aus wie in der ChurchTools-App** (Entwurf `e6-optik-entwurf.html`, abgenommen 23.10.2026):
  - Liste mit feinen Linien statt Karten.
  - Uhrzeit fett, **Dauer klein darunter**; Titel fett, die Zuständigen grau darunter.
  - Rechts **Fotos oder Kürzel**, ab drei Personen „+N“.
  - Überschriften und **„Beginn“ als graue Balken**.
  - Lieder mit blauem Streifen und einer **Lied-Karte** (Liedname, Tonart · Tempo · Autor). Heißt der Punkt wie sein
    Lied, steht der Name nur einmal.
- Das Bearbeiten zeigt dieselbe Zeile: Griff links, Uhrzeit und Dauer wie in der Ansicht, rechts nur der Stift.
- Fotos und Kürzel kommen mit dem Ablauf, es gibt keine Abfrage je Person (gemessen E6-O0).
- Den Autor holt der Dienstplaner mit **einer** Sammelabfrage je Ablauf. Die Musik-App hat ihn schon.

### Behoben (Musik-App + Dienstplaner)

- **Weggelassene Punkte** standen im Bearbeiten nicht blass da. Ein fester Wert der Zieh-Bibliothek überschrieb das
  Blass-Machen, seit E6-3b.

### Geändert (Musik-App, Lied-Editor L5)

- **Mehr Platz beim Schreiben am iPad und Handy** (Alwin: „das Bearbeitungsfenster ist bei aufgeklappter Tastatur
  deutlich zu klein“): Solange im Liedtext getippt wird und die Bildschirmtastatur offen ist, verschwinden Ablauf,
  Fassung und „ChordPro-Text“; Format, die Akkorde der Tonart, **Im Lied** (als Ausklappmenü, darin auch „Anderer
  Akkord“) und Rückgängig stehen in einer Zeile. Tastatur zu → alles wie vorher. Eine angesteckte Hardware-Tastatur
  löst das nicht aus. Die Ansicht greift auch, wenn iOS das Fenster mit der Tastatur verkleinert, und springt nicht
  zurück, wenn ein Knopf dem Text kurz den Fokus nimmt.

### Behoben (Musik-App, Lied-Editor L5)

- **Das Menü eines Akkord-Kärtchens lag unter der Tastatur**, wenn das Kärtchen weit unten stand – es klappt jetzt
  über das Kärtchen.

### Geändert (Musik-App, Lied-Editor L5)

- **Akkord-Kärtchen antippen:** Ein Tipp auf einen Akkord im Text öffnet ein kleines Menü – **‹ ›** schieben ihn
  Buchstabe für Buchstabe (über einen Nachbar-Akkord springt er ganz hinweg, nicht über den Zeilenrand),
  **Ändern** öffnet das Akkord-Fenster mit diesem Akkord, **Entfernen** nimmt ihn heraus. Das Kärtchen ist dabei
  umrahmt. Solange das Menü offen ist, ersetzt ein Akkord aus der Leiste (oder „Anderer Akkord“) das Kärtchen.

### Geändert (Musik-App, Lied-Editor L5)

- **Akkorde einfügen ohne Menü:** Unter der Werkzeugleiste stehen die Akkorde der Tonart (in E: E, F#m, G#m, A,
  B, C#m) und unter **Im Lied** die übrigen, die das Lied schon benutzt – ein Tipp setzt den Akkord an die
  Cursorstelle. **Gedrückt halten** zeigt Varianten desselben Grundtons (Em7, Esus4 …). **Anderer Akkord**
  öffnet ein Fenster zum Eintippen (`em7`, `d/f#`, deutsches H) oder Zusammenstellen mit Vorschau; eingefügt
  wird einmal, fertig. Das Menü „Akkord ▾“, das Art und Bass an den zuletzt gesetzten Akkord anhängte, ist weg.

### Neu (Anmeldungen, A8-4)

- **QR-Code und Aushang** – vierter Knopf „QR-Code“ in der Karte „Anmeldelink“ (Alwin, 23.10.2026): QR-Code zum Link,
  „QR-Code als Bild“ (PNG zum Teilen) und „Aushang als PDF“ (A4: Gemeinde, Titel, Termin, QR-Code, Link,
  Anmeldeschluss in Ortszeit). Gegenprobe: Der QR-Code auf dem gerenderten Aushang wird vom QR-Leser von macOS als
  genau dieser Link gelesen.
- Neuer Baustein `ui/teilen/qr.ts` (Muster über `qrcode-generator`, MIT, ohne weitere Abhängigkeiten; gezeichnet als
  SVG, PNG und direkt ins PDF).
- Die Terminzeile („Sa, 21.11.2026 · Gemeindehaus“) liegt jetzt in `shared/anmeldung/termin.ts` – Formular und Aushang
  nutzen dieselbe; die eigene Datumsfunktion des Formulars (Kopie von `datumText`) ist weg.

### Geändert (Musik-App, Lied-Editor L3)

- **Der Text im Editor ohne Klammern:** Akkorde stehen als blaue Kärtchen im Text, jeder Teil beginnt mit einem
  Band („VERS“, „CHORUS“ – mit „2× im Ablauf“, sobald es einen Ablauf gibt), der Weiterschalt-Punkt `----` ist
  die Linie „Pedal hält hier“. Ein Kärtchen ist eins: Die Rücktaste löscht den ganzen Akkord, der Cursor springt
  darüber. **ChordPro-Text** zeigt den rohen Text wie bisher. Gespeichert wird weiter derselbe Text, Zeichen für
  Zeichen. Die Angaben oben (`{title}` …) bleiben sichtbar, bis die Liedinfo sie übernimmt.
- **Ablauf-Karte am iPad eingeklappt** (Alwin: mit Tastatur blieb für den Text zu wenig Platz): eine Zeile mit
  „Wie im Text“ oder der Marke **Eigener Ablauf** und der Reihenfolge; **Bearbeiten** klappt auf, **Fertig** zu.
  Am Handy bleibt der eigene Reiter.

### Behoben (Musik-App, Lied-Editor)

- **Ablauf-Kärtchen verziehen sich beim Ziehen nicht mehr** – verschieden breite Kärtchen wurden auf die Größe
  des Nachbarn gestreckt.

### Neu (Protokolle, S3-3)

- **Startseite** (Entwurf 7): links **„Heute“** – steht heute eine Sitzung an, mit Uhrzeit, „2 von 3 zugesagt“ und
  „Sitzung öffnen“ – und **„Meine offenen To-Dos“** über alle Gruppen (mir zugewiesen, nicht erledigt; überfällig
  zuerst und rot, dann in Arbeit, dann offen). Rechts **„Nächste Sitzungen“** über alle Gruppen, früheste zuerst, mit
  der eigenen Antwort auf die Besprechungsanfrage („du hast zugesagt“, „noch nicht beantwortet“), und **„Deine
  Gruppen“** mit der Zahl offener To-Dos. Am Handy eine Spalte.
- **Von der Startseite in die Sitzung:** Ein Tipp auf eine Sitzung oder ein To-Do öffnet den Reiter „Sitzungen“ mit
  der Gruppe und gleich der Sitzung; ein Tipp auf eine Gruppe öffnet ihre Liste. Wer danach über die Reiter wechselt,
  landet wieder in der normalen Liste.
- Scheitert das Laden der Übersicht vorübergehend, gibt es „Erneut versuchen“ – nicht „Nichts offen“.

### Intern (Protokolle)

- `offene()` in `shared/protokolle/aufgaben.ts` ist die eine Regel für „offen“ (nicht erledigt, nicht gelöscht);
  „Meine offenen“ und der Zähler je Gruppe nutzen sie. Die Antworten der Besprechungsanfragen (`accepted`,
  `declined`, `pending`, `tentative` laut OpenAPI der Instanz) liest der Lese-Kern jetzt mit (`ladeUebersicht`).

### Neu (Anmeldungen, A8-3)

- **Druckliste „Zahlungen“** (vorn, wenn die Veranstaltung etwas kostet): je Zahlung eine Zeile – die der Anmeldung und
  die eigenen (nachgerückt, dazu angemeldet, zurückgeholt) –, Betrag, bezahlt mit Tag und Zahlart oder „offen“, wer nur
  wartet „wartet“ (ohne Betrag leer, wie im Reiter). Unten: zusammen, da, offen – dieselbe Rechnung wie oben im Reiter.
- Der Titel einer Zahlung („Anmeldung (Maria)“, „Lena – nachgerückt“) kommt jetzt für Fenster und Druckliste aus
  `zahlungTitel` (`shared/anmeldung/zahlung.ts`) statt aus dem Reiter.

### Neu (Organigramm, O5, #694)

- **Gruppen umhängen und anlegen** im Gruppenfenster – für alle, die es in ChurchTools dürfen (Gruppen-Admin, oder
  „Gruppe bearbeiten“ für die Gruppe bzw. ihren Typ; Anlegen nur in freigegebenen Typen). Leitungen dürfen das in
  ChurchTools nicht und sehen keine Knöpfe.
- Unter „Gehört zu“: **Ändern** (Obergruppe ersetzen), **Lösen** (bei der letzten wird die Gruppe ein eigener Bereich)
  und **＋ Weitere Obergruppe**; das Ziel kommt aus einer Liste mit Suche und Pfad („Gottesdienst › Technik“). Die Gruppe
  selbst, ihre Untergruppen (das wäre ein Kreis) und ihre jetzigen Obergruppen stehen nicht zur Wahl.
- Vor jeder Änderung sagt das Fenster, was sich an den Rechten ändert (Rechte wirken in ChurchTools nach unten).
- **＋ Untergruppe anlegen** mit Name und Gruppentyp (vorbelegt mit dem Typ der Obergruppe); Status „aktiv“ über den
  internen Namen aus `/person/masterdata`, nicht über eine feste Zahl.
- Umhängen schreibt erst die neue Obergruppe, dann löst es die alte – die Gruppe hängt nie unter keiner. „Bereits
  gesetzt“ (400) zählt als erledigt. **Nach jedem Schreiben wird nachgelesen**; stimmt der Stand nicht, sagt das
  Fenster genau das. Danach lädt der Baum neu (Mitglieder nur für neue Gruppen); lädt er gerade nicht, bleibt der
  bisherige Stand stehen und das Fenster sagt es.
- **Rückgängig im Fenster** für jede Änderung (auch: neue Gruppe wieder löschen).
- Bei der Abnahme in der Test-Instanz (23.10.2026, leere Übungsgruppen) gefunden und behoben: Ohne Obergruppe heißt es
  „unter …“ / „Einhängen“ statt „zusätzlich“ / „auch“; liegt die neue Obergruppe unter der alten (oder bleibt eine
  darunter), sagt das Fenster „sieht es weiterhin“ statt „sieht es nicht mehr“ (`weiterSichtbarUeber`). „Eigener
  Bereich“ zählt jetzt alle Obergruppen, auch die, die man nicht sehen darf.

### Intern (gemeinsam)

- „Rückgängig im Fenster“ (`RueckgaengigImFenster`) samt Ablauf (`useAenderungZurueck`) aus den Anmeldungen nach
  `ui/fenster/` gezogen – EINE Umsetzung für alle Erweiterungen; die Leiste unten bleibt in den Anmeldungen.
- `ladeMitglieder`: Nachladen bestimmter Gruppen an einer Stelle (`fehlendeNachladen`, neu `neueGruppenNachladen`).

### Behoben (Dienstplaner)

- **Weitere Termine laden, wenn es scheitert:** Im ersten Bild mit „Erneut versuchen“ stand der Knopf noch auf „wird
  geladen …“ und gesperrt – in „Planen“ das ＋ samt „weitere Termine werden geladen …“, in „Termine“ „Weitere Termine
  laden“. Ein Effekt räumte den Ladezustand erst ein Bild später weg. Jetzt ist er mit der Antwort (oder dem Fehler)
  schon in diesem Bild vorbei. Gefunden, weil ein Test genau dieses eine Bild unter Last mal sah und mal nicht; die
  Tests prüfen es jetzt in jedem Commit (React-`Profiler`) und sind damit nicht mehr vom Zufall abhängig.

### Intern

- **Staging baut nur noch auf Zuruf – auch `main`** (Alwin, 23.10.2026): Merges anderer Sitzungen nach `main`
  hatten zweimal an einem Nachmittag den Stand überschrieben, den Alwin gerade am iPad prüfte. Bauen:
  `gh workflow run staging.yml --ref <zweig>` (vor einem Release `--ref main`). Doku nachgezogen, darunter zwei
  Stellen, die noch den Stand vor dem 22.10. beschrieben.

### Neu (Anmeldungen, A8-2)

- **Weitere Drucklisten: Küche & Allergien, Zimmer, Abholliste.** Vorn stehen die Listen, die zum Formular passen
  (Küche bei „Allergien & Essen“, Zimmer bei einer Auswahl im Preis – benannt wie die Auswahl –, Abholliste bei
  „Erziehungsberechtigte“); „＋ weitere“ öffnet die übrigen, mit Hinweis und leerer Spalte zum Ausfüllen von Hand.
  Küche: Zahlen oben (Personen, Kinder unter 12 / unter 3), darunter nur, wer einen Hinweis hat. Zimmer: je Option die
  Anmeldungen. Abholliste: je Kind die Erziehungsberechtigten mit Telefon und „Abgeholt von / Uhrzeit“.
- Leere Liste (niemand mit Hinweis, alle auf der Warteliste): ein Satz statt einer leeren Tabelle (echter Test
  23.10.2026).
- Teilnehmer, Küche und Abholliste teilen sich eine Zeilen-Regel (Platz, Warteliste, Summe); `listenPdf` kann eine fette
  Zeile über der Tabelle (`oben`, nur Seite 1).

### Neu (Anmeldungen, A8-1)

- **Druckliste: Teilnehmer als PDF** (Entwurf `a8-druckliste-v1`, abgenommen 23.10.2026). Knopf „⎙ Druckliste“ im
  Reiter „Anmeldungen“: Spalten aus den Fragen des Formulars, Sortierung (Nachname, Alter, Anmeldung), Warteliste
  zuschaltbar, Vorschau im Fenster, „Teilen …“ und „Herunterladen“. Kopf mit Gemeinde · Veranstaltung · Liste, Fuß mit
  Stand und „Seite x von y“ auf jeder Seite; der Tabellenkopf wiederholt sich, ab sechs Spalten quer. Die Wahl der
  Spalten merkt sich die Veranstaltung (neues, freiwilliges Feld `druck` in den Einstellungen).
- Neuer Baustein `ui/teilen/listenPdf.ts` für Listen als PDF (jsPDF wird erst beim Öffnen geladen); die Antwort als Text
  (`antwortText`) teilen sich jetzt das Fenster einer Anmeldung und die Druckliste.

### Neu (Protokolle, S3-2)

- **Reiter „Sitzungen“** (Entwurf 7): je Gruppe **Kommend** (Termine mit Besprechungsanfrage, Gruppentreffen,
  begonnene Protokolle) und **Protokolle** (freigegeben, neueste zuerst), bei mehreren Gruppen oben umschaltbar.
  Hinweise, wenn kein Kalender gewählt ist oder ChurchTools die Gruppentreffen nicht zeigt.
- **Eine Sitzung ansehen:** das Protokoll als Dokument in einer **eigenen, schlanken Darstellung** (Alwin,
  23.10.2026) – nummerierte Tagesordnungspunkte, Formatierung, verschachtelte Listen, Zitate, Links (nur Web- und
  Mail-Adressen), Aufgaben mit Stand und Frist aus „Mitarbeit“, Beschlüsse, Termine; unbekannte Blöcke zeigen ihren
  Text. Darunter die Bereiche **Beschlüsse · To-Dos · Termine** aus derselben Ableitung wie das Dokument. Ist ein
  Protokoll gerade nicht vollständig lesbar, steht das da statt eines halben Dokuments.

### Geändert (gemeinsam)

- **Listen in ChurchTools mit Punkten und Nummern:** ChurchTools (Tailwind) nimmt `ul`/`ol` ihre Zeichen – im
  Protokoll fehlten so die Aufzählungszeichen (nur in ChurchTools sichtbar, nicht in der Demo). Die Regel steht jetzt
  einmal als `listenMitZeichen` in `ui/design/_mixins.scss`; die zwei Einzelstellen der Anmeldungen nutzen sie mit.
  Die Hauptknöpfe der Protokolle-Fenster nutzen den vorhandenen `hauptKnopfBreit` statt einer eigenen Kopie.

### Neu (Protokolle, S3-1)

- **Lese-Kern ohne Oberfläche** (`protokolle/src/lesen.ts`, Regel `shared/protokolle/sitzungen.ts`): die Sitzungen
  einer Gruppe aus Protokoll-Köpfen, Terminen im Kalender der Gruppe und Gruppentreffen – „Kommend“ (alles noch
  nicht Freigegebene) und „Protokolle“ (freigegeben, neueste zuerst). **Nur Termine mit Besprechungsanfrage**
  (Alwin, 23.10.2026); ChurchTools zeigt das nur je Termin (`…/meetingrequests`, gemessen – auch Mitglieder dürfen
  es lesen). Termin und Treffen zur selben Minute sind eine Sitzung. Darf jemand die Gruppentreffen nicht sehen
  (403, je nach Gruppentyp), fehlen nur die Treffen, und das wird gemeldet. Dazu die Aufgaben einer Gruppe (ohne
  gelöschte) und Prüfer für Kopf und Teil (`istKopf`, `istTeil`). Gegen die Test-Instanz mit Test-Protokollen im
  echten Speicherformat geprüft. Die Oberfläche folgt mit S3-2.

### Geändert (Protokolle, S2-4)

- **„Deine Gruppen“ zeigt nur noch Gruppen, deren Protokolle man sehen darf** (Alwin, 22.10.2026). Vorher sah ein
  Mitglied ohne Zugriff seine eingerichtete Gruppe als „nicht eingerichtet“ – die Erweiterung kann die beiden Fälle
  nicht unterscheiden. Darunter steht jetzt immer: „Fehlt eine Gruppe? Ein Admin richtet sie ein oder gibt dir
  Zugriff.“ Den Stand aller Gruppen sehen Admins in der Verwaltung.
- Prüfung mit drei Rollen in der Test-Instanz (Admin, Leitung, Mitglied per „Benutzer simulieren“, dazu „Kein
  Zugriff“ und versteckte Gruppe), jeweils über die Schnittstelle gegengeprüft: Ein Mitglied ohne Recht liest das
  Protokoll nicht (401), Herabstufen wirkt sofort, „versteckte Gruppe sehen“ kommt und geht mit dem Zugriff.
  Anleitung `docs/betrieb/PROTOKOLLE.md` auf Stand S2 gebracht.

### Behoben (Musik-App)

- **Symbole im Lied-Menü und in Hinweisen** (Alwin am iPad: „Bearbeiten“-Symbol kaputt): Statt Behelfszeichen
  und Emoji (🖉 ⤴ 📎 ⚠️ 📴 📅 🎵 …), die je Gerät anders oder gar nicht dargestellt werden, stehen überall die
  Symbole aus `ui/icons` – Menü, Dateien-Liste, Links, Hinweis-Seiten, Ablauf-Liste, Fehlermeldungen am Blatt.

### Intern

- Neue Dauerprüfung `ui/design/keineBehelfszeichen.test.ts`: findet Behelfszeichen/Emoji im Oberflächen-Code.
  Gemeinsamer Datei-Sammler `ui/design/quelltexte.testutil.ts` (auch von `festeWerte.test.ts` genutzt).

### Neu (Organigramm, O4, #683)

- **Präsentation** (z. B. Mitgliederversammlung), wie im Entwurf am 19.10.2026 abgenommen: Knopf „Präsentieren“
  über dem Baum – für alle, im Rahmen ihrer ChurchTools-Rechte, sobald die Mitglieder geladen sind.
- **Übersicht:** die Bereiche als Kacheln in derselben Reihenfolge wie der Baum (`bereicheSortiert`, eine Regel für
  beide), mit Leitung samt Bild, Gruppen und Zahl der Personen.
- **Bereich:** seine Gruppen als Spalten; jede Spalte listet jede Person ihres Teilbaums einmal (Leitung zuerst, mit
  Rolle), die Untergruppen aufklappbar mit Pfad. Ein Bereich ohne Untergruppen ist selbst die Spalte.
- **Ehrlich bei fehlenden Rechten:** „Mitarbeitende gesucht“ / „Leitung wird noch gesucht“ nur, wo man die Gruppe
  samt Untergruppen sehen darf – sonst „Mitglieder nicht sichtbar“.
- Liegt über der Leiste von ChurchTools; „Vollbild“ (Browser) nur, wo es das gibt (Laptop am Beamer, nicht iPad).
  Tasten: Pfeile, Bild auf/ab, Leertaste, Pos1 = Übersicht, Esc = zurück/schließen, F = Vollbild.
- Blendet dieselben Gruppentypen aus wie der Baum (Alwin, 22.10.2026) – die Wahl liegt dafür jetzt in `App`.
- Nur „Heute“: „Neue Gliederung“ kommt mit dem Plan in O7.
- Gemeinsam für Baum und Präsentation: `gruppenLeitung` (Leitung einer Gruppe) statt einer Zeile im Baum; der Baum
  nimmt die lesbaren Mitglieder aus `App`, statt sie ein zweites Mal zusammenzustellen.

### Intern (gemeinsam)

- **Staging nur noch auf Zuruf:** Die Test-Instanz baut von selbst nur `main`; ein Zweig kommt mit
  `gh workflow run staging.yml --ref <zweig>` drauf. Die Version nennt den Zweig (`staging-feat-…-<sha>`).
  Vorher überschrieb jeder Push jeder Sitzung die eine Test-Instanz (Alwin: „da haben sich wieder andere
  vorgedrängelt“).
- **CHANGELOG-Einträge als Dateien je PR** in `changelog.d/`; der Release führt sie mit
  `npm run changelog -- --version X.Y.Z` zusammen. Damit gibt es beim Mergen keine CHANGELOG-Konflikte mehr
  zwischen gleichzeitigen PRs. Die CI prüft das Format (`npm run changelog -- --pruefen`).

### Behoben (Musik-App + Dienstplaner, #700)

- **Rückgängig nach dem Löschen** eines Punkts **vor dem Gottesdienstbeginn**: Kam der erste oder ein mittlerer
  Vorlauf-Punkt zurück, fielen die übrigen aus dem Vorlauf (Uhrzeit und Lage zum Beginn stimmten nicht mehr). Die Grenze
  ist in ChurchTools eine Platznummer – sie rückt jetzt beim Zurückholen um eins mit. Gefunden bei der Messung E6-6-0,
  in der Test-Instanz nachgestellt und nach dem Fix dort geprüft. Betraf die Musik-App seit v2.34.1.

### Neu (Musik-App + Dienstplaner, E6-5b-2, #691)

- **„Neu aufsetzen …“** im Bearbeiten (rechts in der Hinweiszeile; Entwurf `e6-5b-entwurf.html`, abgenommen 23.10.2026):
  ersetzt einen bestehenden Ablauf aus einer **Vorlage**, **wie ein früherer Termin** oder **leer** – im selben
  Fenster wie „Ablauf anlegen“, danach eine klare Nachfrage mit der Zahl der Punkte („Ablauf ersetzen?“ / „Ablauf
  leeren?“). **Kein Rückgängig.** Ist der Ablauf leer, geht nichts verloren – dann ohne Nachfrage.
- **Geteilter Ablauf** (in ChurchTools teilen sich mehrere Termine einen Ablauf): Die Nachfrage nennt die anderen
  Termine und bietet **„Für alle ersetzen“** oder **„Nur für diesen Termin neu“** – dann behalten die anderen den
  bisherigen Ablauf.
- Hat jemand den Ablauf seit der Nachfrage geändert, wird nichts ersetzt: Meldung, Liste neu geladen. Abgeschlossen
  zeigt der Knopf den Sperr-Hinweis wie das Plus.
- Ersetzen braucht keinen Kalender des Termins mehr (gemessen); nur „Nur für diesen Termin neu“ nimmt ihn, sonst den
  des bisherigen Ablaufs.

### Intern (Ablauf neu aufsetzen, E6-5b-1, #691)

- **Kern für „Neu aufsetzen“** (`shared/ct/ablaufNeu.ts`, noch ohne Oberfläche): einen bestehenden Ablauf aus einer
  Vorlage, wie ein anderer Termin oder leer neu aufsetzen – gemessen (E6-5b-0) ersetzt ChurchTools dabei still und
  bei einem **geteilten** Ablauf für alle Termine. Darum wird vorher mit dem Stand der Nachfrage verglichen (412,
  nichts geschrieben), abgeschlossen gibt 423, und hinterher wird nachgelesen (Zahl der Punkte, kein alter übrig –
  sonst 502). Bei geteiltem Ablauf geht auch „nur für diesen Termin“: Verbindung lösen, dann eigener Ablauf.
- Wege dafür: Dienstplaner im Browser, Musik-App als Erweiterung und über den eigenen Server
  (`GET /api/services/:id/agenda/bestand`, `PUT /api/services/:id/agenda/neu`). Der Schreib-Anschluss
  `CtSchreiber` liest dazu auch eine Vorlage frisch (`vorlage`).

### Neu (Anmeldungen, A7-5)

- **Rundmail** (Entwurf `a7-5-rundmail-v1`, abgenommen 22.10.2026): „✉ Rundmail“ im Reiter Anmeldungen – an alle
  Anmeldungen, „Zahlung offen“ oder „Warteliste“, **je Anmeldung eine Mail** an den Kontakt (Alwin). ChurchTools
  verschickt (gemessen: Absender „Name <noreply@churchtools.de>“, Antworten an die Absenderin, jede Familie ihre eigene
  Mail) über die Schnittstelle, die auch sein Mail-Editor nutzt (`churchhome/ajax` → `sendEMailToPersonIds`, nicht
  dokumentiert) – über `ctAltAnfrage`, dieselbe Stelle wie Lied-Kategorien und SongSelect (jetzt mit Modul und
  JSON-Rumpf; `AltFehler` sagt, ob ChurchTools ausdrücklich abgelehnt hat).
- Platzhalter lesbar in eckigen Klammern (`[Betrag]`, `[Anmelde-Nr.]`, `[Angemeldet von]` …) – beim Senden zu den
  Platzhaltern von ChurchTools (`/placeholders/group/{id}`); unbekannte werden genannt und sperren das Senden.
- Vorlagen „Leer“, „Zahlungserinnerung“ (Bankdaten aus „Bezahlung“) und „Infos vorab“ (Datum und Ort aus dem Termin);
  eigener Text wird nicht still überschrieben. Vorschau je Familie über ChurchTools (`/emails/preview`). „Kopie an mich“
  (aus zu Beginn).
- Rückfrage mit Anzahl, danach **im Protokoll von ChurchTools nachgelesen**. Antwortet ChurchTools beim Senden nicht und
  steht nichts im Protokoll, heißt es „unklar, ob verschickt“ – ohne zweites Senden (sonst doppelte Mails).
- Beim echten Test gefunden: Die Vorschau-Antwort von ChurchTools steht direkt da (`{subject, html}`), nicht in `data`;
  Platzhalter der Person ([Vorname], [Wartelistenplatz]) gelten für die Person, an die die Mail geht – Hinweis im Fenster.

### Neu (Dienstplaner, E6-5a, #681)

- **Ablauf anlegen in der Termin-Ansicht:** Bei einem Termin ohne Ablauf steht für alle, die den Ablauf bearbeiten
  dürfen, „Ablauf anlegen“ – mit denselben drei Wegen wie in der Musik-App: **aus einer Vorlage** (die des eigenen
  Kalenders zuerst und vorausgewählt), **wie ein früherer Termin** (derselbe Kalender, bis 12 Wochen zurück, nur
  Termine mit Ablauf, jüngster zuerst) oder **leer**. Danach steht der Ablauf da, und man ist gleich im Bearbeiten.
  Angelegt wird über den vorhandenen Kern (prüft vorher, ob es schon einen gibt, und liest nachher nach).

### Intern (Ablauf-Baustein, E6-5a, #681)

- Das Fenster „Ablauf anlegen“ ist ein gemeinsamer Baustein (`ui/ablauf/AblaufAnlegenFenster`); die Musik-App behält
  eine Hülle mit ihren Abfragen. Die Auswahl-Regeln stehen in `shared/ct/ablaufVorschlaege.ts` (vorher
  `client/src/utils/`), der blaue Hauptknopf als Mixin `hauptKnopfBreit`. Fotos des Fensters (Vorlage, früher, leer)
  sind vorher und nachher byte-gleich. Neu getestet: „Kalender unbekannt“ in der Musik-App legt nichts an.

### Neu (Protokolle, S2-3)

- **Vorlagen bearbeiten** (Verwaltung, nur Admins): Karte „Vorlagen“ unter den Gruppen mit Umfang und Punkten je
  Vorlage; das Fenster wie im Entwurf – Name, Tagesordnungspunkte mit vorbereitetem Text und Reihenfolge, feste
  Punkte („Offene To-Dos“, „Protokoll der letzten Sitzung“ – Titel änderbar), feste Aufgaben; „Neue Vorlage“ beginnt
  mit „Gebet“ und „Offene To-Dos“; Löschen mit Rückfrage. Jeder Schreibschritt nachgelesen, zu lange Vorlagen
  werden vorher abgelehnt.
- Die drei Standard-Vorlagen entstehen nur noch, wenn die Kategorie „Vorlagen“ **neu angelegt** wird – hat ein Admin
  alle gelöscht, kommen sie beim nächsten Einrichten nicht wieder (vorher: immer, wenn die Kategorie leer war).

### Neu (Organigramm, O3, #672)

- **Reiter Organigramm · Personen · Hinweise** (am Handy unten): Personen und Hinweise gibt es nur für die **Leitung
  eines Bereichs** – wer eine Gruppe leitet, sieht sie samt allen Untergruppen; Gruppen-Admins sehen alles; wer nichts
  leitet, sieht nur den Baum (auch nicht über die Adresse `#personen`). Das ist die Richtung, in der ChurchTools selbst
  Rechte vererbt (O0 §5).
- **Personen:** jede Person einmal, mit ihren Gruppen (Leitung hervorgehoben), Einsätzen der letzten 6 Monate (mit
  Balken) und Einteilungen der nächsten 3. Filter „Fast jede Woche“ (ab 24 Einsätzen), „In 3+ Gruppen“, „Ohne
  Einsatz“ (in einem Dienst-Team, aber weder vergangen noch kommend eingeteilt), „Leitung“; Suche nach Namen.
- **Personenfenster:** Gruppen mit Rolle (zum Weiterklicken), Einsätze je Dienst, letzter Einsatz, „In ChurchTools
  öffnen“.
- **Hinweise:** Teams ohne Leitung (Gruppe mit Mitgliedern, niemand mit Leitungs-Rolle), Personen, die fast jede
  Woche dienen, Personen in einem Dienst-Team ohne Einsatz, offene Mitgliedsanfragen. Filter und Hinweise nutzen
  DIESELBEN Regeln (`fastJedeWoche`, `dienstTeamOhneEinsatz`).
- **Offene Plätze** im Baum („x offen“): freie Plätze in kommenden Terminen – bei Diensten mit mehreren Gruppen nur an
  der ersten. Ein Platz ist frei nach der Regel des Dienstplaners (`istFrei`); „Namen verbergen“ (`-2`), Gäste,
  abgesagte Termine und ungültige Plätze zählen für niemanden.
- **Einsätze laden** (`/events?include=eventServices`, 6 Monate zurück, 3 voraus) läuft neben dem Baum. Scheitert es
  vorübergehend, sagen Personen und Hinweise das („Erneut versuchen“ lädt nur die Einsätze) – „fast jede Woche“ und
  „ohne Einsatz“ entfallen dann, statt jede Person als „ohne Einsatz“ zu melden. Keine Liste von ChurchTools gilt als
  Fehler, nicht als „niemand hat Einsätze“. Abgemeldet → Hinweis für die ganze Seite.
- **Mitglieder:** angefragte (`requested`) kommen getrennt für den Hinweis; wartende und beendete fallen weg.

### Neu (Musik-App, Lied-Editor L2)

- **Ablauf als Kärtchen** (Alwin: „wie in ProPresenter“): Über dem Text stehen die Teile des Lieds als
  Kärtchen in der Reihenfolge, in der gesungen wird. Am Griff ziehen verschiebt, **×** entfernt, **+ Vers 1**
  usw. hängt einen Teil an, **Wie im Text** stellt die Reihenfolge des Texts wieder her; Rückgängig wirkt wie
  beim Tippen. Ein Name, zu dem es keinen Teil gibt, ist rot markiert („fehlt im Text“). Am Handy ist
  „Ablauf“ ein eigener Bereich neben Text und Vorschau. Gespeichert wird wie bisher die `{flow: …}`-Zeile –
  im Text ist sie jetzt unsichtbar, und „Format → Ablauf“ entfällt.

### Intern (gemeinsam)

- Die Zieh-Einstellungen für umsortierbare Listen stehen einmal in `ui/bedienung/useZiehSensoren.ts` statt
  in jeder Liste (Ablauf-Liste, Links der Verwaltung, Ablauf-Kärtchen).

### Geändert (Musik-App, Lied-Editor L1)

- **Der Lied-Editor im ChurchTools-Look** (erste Scheibe des neuen Editors; Alwin: „zu kompliziert und zu
  altbacken"): weißer Kopf statt blauer Leiste – Abbrechen, Titel mit Tonart darunter, Speichern. Darunter
  Karten: am iPad links der Text (Fassung, Akkord, Format, Rückgängig/Wiederholen), rechts die Vorschau; am
  Handy ein Umschalter **Text | Vorschau**. Der Umschalter „Editor / Beide / Vorschau" entfällt. Am Text und
  am Speichern ändert sich nichts. Weitere Scheiben (Ablauf als Kärtchen, Akkorde als Kärtchen) folgen.

### Neu (Protokolle, S2-2)

- **Reiter „Verwaltung“** (nur wer in ChurchTools Rechte vergeben darf): alle Gruppen der Gemeinde als Liste,
  versteckte markiert, je Gruppe „eingerichtet“ oder „Einrichten“. Ein Tipp öffnet **„Gruppe einrichten“** wie im
  Entwurf: je Rolle Kein Zugriff · Lesen + eigene To-Dos · Leitung, Tagesordnungspunkte vorschlagen oder direkt
  eintragen, Kalender. Scheitert das Speichern, bleibt das Fenster offen und sagt warum; fehlt nach einem
  abgebrochenen Versuch die Einstellung, sagt es „unvollständig“. Am Computer Reiter oben, am Handy unten.
- Kalender-Rechte und „versteckte Gruppe sehen“ entzieht das Einrichten jetzt wieder (Herabstufen,
  Kalenderwechsel) – **nur die selbst gesetzten**, von Hand gesetzte bleiben (Alwin, 22.10.2026).

### Geändert (gemeinsam)

- Der Reiter in der Adresse (`#/termine`) steht jetzt in `ui/bedienung/reiterAdresse.ts` – Dienstplaner und
  Protokolle nutzen dieselbe Regel (vorher nur im Dienstplaner).

### Neu (Protokolle, S2-1)

- **Gruppe einrichten – der Kern ohne Oberfläche** (`protokolle/src/einrichten.ts`, Bauplan Protokolle S2-1): legt
  die Kategorien „Protokolle · <Gruppe>“, „Mitarbeit · <Gruppe>“ und „Vorlagen“ an, richtet die Rechte je Rolle aus
  (Leitung · Lesen + eigene To-Dos · Kein Zugriff, Kalender, „versteckte Gruppe sehen“), schreibt erst danach die
  Einstellung der Gruppe und legt beim ersten Mal die drei Standard-Vorlagen an. **Jeder Schritt nachgelesen**;
  erneut aufrufen ist gefahrlos. Gegen die Test-Instanz mit dem echten Code geprüft: ein entzogenes Leserecht wirkt
  sofort (Messung `messung-s2-1-2026-10-22.md`: ein `PUT` an irgendeiner Rolle leert den Rechte-Zwischenspeicher
  von ChurchTools). Jede Rolle mit Zugriff bekommt jetzt auch „Modul sehen“ (ohne das fehlt der Menüpunkt). Die Oberfläche folgt
  mit S2-2.

### Geändert (gemeinsam)

- `NichtUebernommen` („ChurchTools hat … nicht übernommen“) steht jetzt in `ui/ct/fehler.ts`, und
  `ui/ct/fehlerMeldung.ts` kennt den Fall für alle Erweiterungen (vorher nur in den Anmeldungen).

### Neu (Musik-App + Dienstplaner, #676)

- **Hinweis für Bearbeitende, die nicht alle Dienstgruppen sehen:** „Du siehst nicht alle Dienstgruppen. ChurchTools
  löscht beim Speichern oder Verschieben die Infos der Gruppen, die du nicht siehst.“ – über der Bearbeiten-Liste und
  im Fenster eines Punkts. Gemessen 22.10.2026: ChurchTools zeigt jedem nur die Gruppen-Infos der Dienstgruppen, die er
  sieht, und ersetzt sie beim Speichern eines Punkts; einen schonenden Schreibweg gibt es nicht. Wer alle sieht (oder
  wenn die Dienstgruppen gerade nicht lesbar sind), sieht keinen Hinweis. Regel `siehtAlleDienstgruppen` in
  `shared/ct/dienstRechte.ts`, für die Musik-App in den Rechten (`siehtAlleDienstgruppen`, Server und Erweiterung).

### Neu (Anmeldungen, A7-4c)

- **Abgesagte zurückholen** (Entwurf `a7-4-von-hand-v1`): im Filter „Abgesagt“ (Zeile anklicken), im Fenster einer
  Anmeldung unter „Abgesagt“ und in der Suche von „＋ Von Hand“ („hat abgesagt – zurückholen“). Die Person kommt mit
  allen Antworten von damals zurück (aus dem Verlauf; eine Auswahl wird wieder als Options-Nummer geschrieben, eine
  Antwort, die es nicht mehr gibt, bleibt leer und wird genannt). Platz nach der Regel des Formulars.
- **Zahlung** (Alwin, 22.10.2026): Besteht die Anmeldung noch, bekommt sie eine eigene Zahlung wie bei „Person dazu“
  (Kopf „Zurückgeholt am …“, dieselbe Rechnung); Kontakt, Unterschrift und Auswahl bleiben bei der Anmeldung. War sie
  allein, wird die Zahlung der Anmeldung nach den Regeln neu gerechnet und ist offen – hatte sie schon bezahlt, steht
  der Hinweis „Rückzahlung prüfen“ da.
- „Platz und Betrag“ ist ein Baustein für „Von Hand“, „Person dazu“ und „Zurückholen“ (`PlatzWahl`).
- Titel eigener Zahlungen als Tabelle je Art („nachgerückt“, „dazu angemeldet“, „zurückgeholt“) – beim Durchklicken
  stand die Zahlung einer Zurückgeholten als „Anmeldung (…)“ da.

### Behoben (Musik-App + Dienstplaner, #671)

- **Feldgrenzen eines Ablaufpunkts wie ChurchTools** (gemessen 22.10.2026: Titel bis 100, Zuständig bis 1000,
  Bemerkung und Gruppen-Info je bis 4000 Zeichen). Der Server der Musik-App lehnte Bemerkungen über **2000** Zeichen
  ab, obwohl ChurchTools 4000 annimmt (die Erweiterung ohne Server konnte schon mehr); Titel bis **255** ließ er
  durch, ChurchTools lehnte sie dann ohne Grund ab („… fehlgeschlagen (400)“). Jetzt eine Quelle
  (`ABLAUFPUNKT_GRENZEN` in `shared/types`) für die Server-Prüfung (Ändern, Anlegen, „Rückgängig“) und das
  Punkt-Fenster beider Apps, das nicht mehr Zeichen zulässt, als ChurchTools speichert.

### Neu (Organigramm, O2, #664)

- **Der ganze Baum:** je Bereich (oberste Gruppe) eine Karte – große Bereiche zuerst –, darin die Gruppen als Zeilen
  mit Baumlinien, in der Farbe der Gruppe, mit Zahl der Personen, Leitung und den Diensten der Gruppe; im Kopf des
  Bereichs die Personen des ganzen Bereichs (jede einmal) und die Leitung mit Bild.
- **Gruppenfenster** (Klick auf eine Gruppe): Mitglieder nach Rollen in der Reihenfolge von ChurchTools, Ober- und
  Untergruppen zum Weiterklicken, Dienste, „In ChurchTools öffnen“. Nur ansehen.
- **Leitung aus ChurchTools:** `isLeader`, `sortKey`, `nameTranslated` der Gruppenrollen (gemessen 22.10.2026) –
  die Namensliste aus O1 („Leiter“, „leader“, „Co-Leiter“) ist weg; die Rollen kommen aus dem Abruf, den `ladeIch`
  ohnehin macht.
- **Mitglieder aller Gruppen**, höchstens 4 Abrufe gleichzeitig. Ohne Leserecht (403) bleibt die Gruppe im Baum
  („Mitglieder nicht sichtbar“); ein vorübergehender Fehler ist **kein** „nicht sichtbar“, sondern steht als solcher
  da – mit „Erneut versuchen“, das nur die gescheiterten Gruppen nachlädt. Abgemeldet → Hinweis für alles.
- **Gruppentypen ein-/ausblenden** (z. B. Verteiler), pro Gerät gemerkt; der Code kennt keinen Typ beim Namen.
- Neue gemeinsame Bausteine `ui/bedienung/PersonBild` (Bild oder Initialen wie in ChurchTools) und
  `ui/bedienung/GruppenKachel`. Die Dienste (`/services`) sind Beiwerk: fehlen sie, steht der Baum ohne Schildchen.
- Nicht in O2: offene Plätze und Einsätze (kommen mit O3, sie brauchen die Termine).

### Neu (Anmeldungen, A7-4b)

- **Person zur Anmeldung dazu** (Entwurf `a7-4-von-hand-v1`): „＋ Person dazu“ im Fenster einer Anmeldung (nur mit
  Anmelde-Nr.). Suchen oder neu anlegen wie bei A7-4a, dann nur die Fragen der Person – Kontakt, Unterschrift und
  Auswahl stehen schon bei der Anmeldung. Gleiche Anmelde-Nr., Platz nach der Regel des Formulars.
- **Eigene Zahlung** (Alwin, 22.10.2026) wie beim Nachrücken: um so viel wird die Anmeldung nach den Regeln teurer
  (Kopfzeile „Dazu angemeldet am …“). Die Rechnung steht jetzt an EINER Stelle für Nachrücken und Person dazu
  (`eigeneZahlung`); Liste und Nachprüfung erkennen beide Arten eigener Zahlung (`istEigeneZahlung`). Wer wartet,
  bekommt noch keine Zahlung – sie folgt beim Nachrücken.
- Danach „Mail schreiben“ (an die Adresse der Anmeldung) und „Rückgängig“ im Fenster; Abbrechen führt zurück in die
  Anmeldung.
- Unter einer eigenen Zahlung steht „Gilt nur für <Name>“ statt „Gilt für die ganze Anmeldung“ (auch bei
  Nachgerückten; gefunden beim Durchklicken am 22.10.2026).
- „Rückgängig“ im Fenster bricht in schmalen Fenstern (Handy) um – „Mail schreiben“ und „Rückgängig“ liefen dort
  rechts aus dem Fenster.

## [2.37.0] – 2026-10-22

### Geändert (Musik-App, #554)

- **Team-Notizen auch in großen Gemeinden schnell** (Frage aus dem ChurchTools-Dev-Stammtisch: „Wie
  funktioniert das bei 6000 Mitgliedern?"): Der Eintrag im Verzeichnis „Wer teilt" nennt jetzt auch die Lieder,
  zu denen jemand Anmerkungen hat; er wird nach dem Speichern eigener Anmerkungen nachgeführt (nur wenn sich die
  Lieder ändern – sonst kostet es nichts). „Notizen von …" liest beim Öffnen eines Lieds deshalb nur noch die
  Dateien derer, die zu diesen Liedern etwas haben, statt die aller Teilenden (bei 200 Teilenden waren das ~400
  Anfragen je Öffnen). Ob jemand wirklich teilt und unter welchem Namen, steht weiter in seiner eigenen Datei und
  wird dort geprüft. Einträge älterer Fassungen werden gelesen wie bisher.

### Geändert (Musik-App, #557)

- **Weniger Last auf ChurchTools:** Ein offener Ablauf bzw. eine offene Liedansicht fragt jetzt alle 30 Sekunden
  statt alle 8 Sekunden nach, ob sich der Ablauf geändert hat (Frage aus dem ChurchTools-Dev-Stammtisch). Das war
  der größte Posten der Grundlast – je Gerät etwa 2 statt 7,5 Anfragen pro Minute. Eine Änderung am Ablauf kommt
  dadurch nach höchstens 30 Sekunden an. Terminliste (1 Minute) und Liedtexte (1 Minute) bleiben, wie sie sind.

### Geändert (alle Apps, #654)

- **Look der ChurchTools-Weboberfläche für alle Apps** – Erweiterungen und die Musik-App als PWA (Alwin, 22.10.2026;
  löst #393 „Look der ChurchTools-App“ ab). Erste Scheibe: nur die Werte in `ui/design/_variables.scss`, gemessen in
  der Test-Instanz an ChurchTools' eigenen Tokens: Seite slate-100, Karten weiß mit 8 px Rundung, Rand slate-200 und
  leichtem Schatten, Text slate-900/600/400, Blau `#155DFC`, Knöpfe/Felder 4 px, Kacheln 6 px, Dialoge 8 px,
  Schrift **Lato**. Rot und Grün eine Stufe dunkler als ChurchTools' Knopffarben, weil sie bei uns auch Text tragen.
  Das Dunkel bleibt (seit #565 schon das von ChurchTools); Rundungen und Schrift gelten auch dort.
- **Lato** bringen die Musik-App als PWA und das öffentliche Formular selbst mit (`ui/design/schrift.ts`,
  `@fontsource/lato`, OFL; offline im Service Worker). In ChurchTools ist sie schon geladen – Erweiterungen laden
  sie nicht. Ladebildschirm, Notfallansicht und die Schrift der Anmerkungstexte ziehen mit; die Ersatzwerte im
  Baukasten der Anmeldungen ebenso.
- **Rundungen nur noch über die gemeinsamen Werte** (Alwin: „einmal geändert, überall geändert“): 181 feste
  Rundungen in Musik-App, Anmeldungen, Dienstplaner, Formular und `ui/` stehen jetzt auf `--r-ctrl` (Knöpfe,
  Felder, Schildchen – 4 px), `--r-tile` (Kacheln – 6 px), `--r-card` (Flächen, Kästen – 8 px) oder `--r-dialog`
  (Fenster – 8 px), zugeordnet nach Bedeutung, nicht nach der alten Zahl. Werkzeugleisten und Schalter sind
  Kapseln (`999px`). Bewusst fest mit Vermerk: der Handy-Rahmen in der Formular-Vorschau und die wählbaren
  Knopfformen des Anmeldeformulars; dessen übrige Rundungen hängen an seinem eigenen Wert `--p-r`.
- **Neue Dauerprüfung** `ui/design/festeWerte.test.ts`: eine feste Rundung ab 4 px außerhalb von
  `_variables.scss` lässt den Testlauf (und die CI) scheitern – außer mit Vermerk „bewusst fest“ und Grund.
- Unverändert (eigene Gestaltung): das Aussehen des öffentlichen Anmeldeformulars je Veranstaltung (`--p-*`,
  wählbare Farbe) und die Notenblätter.

### Neu (Organigramm, O1, #649)

- **Neue Erweiterung „Organigramm“** (Kürzel `organigramm`, nur Erweiterung – Bauplan Organigramm, entschieden
  22.10.2026). O1 „leer, aber echt“: lädt Person, Gemeinde, alle sichtbaren Gruppen (alle Seiten), Gruppentypen,
  Hierarchie und Rechte und zeigt die **Bereiche** (oberste Gruppen) mit der Zahl ihrer Gruppen darunter, jede in
  der **Farbe der Gruppe** (eigene Farbe vor Typfarbe, Alwin 19.10.2026). Gruppen-Admins sehen, dass sie Gruppen
  verwalten dürfen. Eigener Release-Weg (Tag `organigramm-v*`, `make_latest: false`), Anleitung
  `docs/betrieb/ORGANIGRAMM.md`; Staging baut `feat/organigramm-**` nicht.
- **Regeln in `shared/organigramm/`** (aus dem abgenommenen Entwurf): Baum aus Gruppen + Hierarchie (Obergruppe
  nicht sichtbar → Gruppe wird Wurzel; zwei Obergruppen → unter beiden; Kreise brechen nicht), Gruppenfarbe,
  „jede Person einmal“ für Obergruppen (Leitung zuerst, auch die englische Rolle `leader`), Rechte aus `churchdb`.

### Neu (Protokolle, S1)

- **Neue Erweiterung „Protokolle“** (Bauplan Protokolle, Grundgerüst): Protokolle und To-Dos für Gruppen wie den
  Leitungskreis. In S1 zeigt sie, wer angemeldet ist, und **„Deine Gruppen“** mit dem Stand der Einrichtung
  (eingerichtet · unvollständig · nicht eingerichtet) – auch für versteckte Gruppen, deren Mitglieder sie in
  ChurchTools selbst nicht sehen (die Gruppen kommen aus den sichtbaren Kategorien `protokolle-g<ID>`).
  Anleitung: `docs/betrieb/PROTOKOLLE.md`. Eigener Release-Weg: Tag `protokolle-vX.Y.Z` (`make_latest: false`).
- Regeln ohne Oberfläche in `shared/protokolle/`: Protokoll als Dokument im Format des Editors (BlockNote) mit EINER
  Ableitung für Tagesordnungspunkte, Beschlüsse, Aufgaben und Termine; Speicher als Kopf + gepackte Teile (je Wert
  höchstens 10.000 Zeichen, gemessen); To-Dos (nie hart löschen); Rechte je Rolle beim Einrichten (nur Admin,
  Ausrichten Soll/Ist); Vorlagen; Namen finden und ersetzen für „Mit KI füllen“.

### Geändert (gemeinsam)

- Packen von Text in einen ChurchTools-Wert (deflate + Base64url) steht jetzt an EINER Stelle (`shared/ct/packen.ts`);
  die Anmeldungen nutzen sie für ihre Einstellungen (vorher eine private Kopie in `formular.ts`).
- `modulId(wer)` in `ui/ct/modulPort.ts` nennt die Erweiterung in der Meldung „… ist in ChurchTools nicht zu finden“
  (stand fest auf „Anmeldungen“).
- Zweige `feat/protokolle-**` / `fix/protokolle-**` bauen kein Staging-Image der Musik-App.

### Behoben (Musik-App)

- **Scroll-Modus: Eigene Textnotizen im Lied blieben beim Einschalten des Stifts nicht erhalten** (gefunden beim
  Bau von #626, nur im unveröffentlichten Malen auf der langen Seite, #608): Beim Öffnen der Mal-Ebene wurde
  einmal eine leere Textliste gespeichert, und die eigenen Texte im Liedbereich verschwanden von der A4-Seite –
  auch im Konto. Zwei Ursachen, beide behoben: Die Anmerkungen starten jetzt gleich mit den gespeicherten
  Texten statt leer, und der Entwurf der langen Seite wird neu angelegt, wenn die Mal-Ebene erneut eingehängt
  wird. Beim Blättern ging dasselbe kurz hinaus, wurde aber sofort überschrieben.

### Neu (Musik-App + Dienstplaner, E6-3c, #659)

- **Nichts wird still überschrieben, wenn zwei gleichzeitig bearbeiten** (entschieden mit Alwin 22.10.2026: nur bei
  echtem Konflikt). Hat jemand – in der anderen App, auf einem anderen Gerät oder in ChurchTools – **denselben Punkt**
  in einem Feld geändert, das ich im offenen Fenster auch ändere, fragt das Fenster: „Dieser Punkt wurde eben woanders
  geändert … Trotzdem speichern oder verwerfen?“; die Liste dahinter ist schon neu geladen, meine Eingaben stehen noch
  im Fenster. Hat jemand **umsortiert**, während ich ziehe, wird nicht auf der alten Reihenfolge geschrieben: Hinweis,
  neu geladen, noch einmal ziehen. Änderungen an **anderen** Punkten oder Feldern gehen ohne Rückfrage durch.
- Verglichen wird frisch vor dem Schreiben, Feld für Feld so, wie die Zeile es zeigt; ein Lied über sein Arrangement.
  Vorlauf und Auge setzen einen Zielzustand und brauchen keinen Vergleich.

### Neu (Anmeldungen, A7-4a)

- **Anmeldung von Hand** (Entwurf `a7-4-von-hand-v1`, abgenommen 22.10.2026): Knopf „＋ Von Hand“ im Reiter
  „Anmeldungen“ – für Telefon, Papier und nach dem Anmeldeschluss. Erst in ChurchTools suchen (wer schon dabei ist, ist
  gesperrt), sonst neu anlegen: mit den Vorgaben der Veranstaltung und der Zustimmung zum Datenschutz („außerhalb von
  ChurchTools“, Person selbst oder Elternteil). Gleicher Name → Rückfrage „dieselbe Person?“ (`force` nur auf Wunsch).
- Dieselben Fragen wie im Formular (`FeldEingabe` in den Farben der Erweiterung), E-Mail freiwillig; geschrieben wird
  mit derselben Regel wie im Formular (`anmeldungAufbauen`: Felder, Betrag, Aufschlüsselung, Anmelde-Nr.).
- **Unterschrift:** Schalter „liegt auf Papier vor“ → „✓ auf Papier – vermerkt von <Name>, <Tag>“; sonst leer (Alwin,
  22.10.2026).
- **Platz** nach der Regel des Formulars (wartet jemand oder voll → hinten an); „Trotzdem einen Platz geben“ erhöht bei
  voller Gruppe die Plätze. Fehlt bei einer vorhandenen Person das Geburtsdatum, wird es nachgetragen.
- Danach öffnet sich die neue Anmeldung mit **„Mail schreiben“** (fertiger Text: Platz mit Betrag und Bankdaten bzw.
  Warteliste) und **„Rückgängig“** (nimmt die Person wieder heraus, setzt erhöhte Plätze zurück). Gemessen 19.10.2026:
  Anlegen und Eintragen schicken keine Mail. Jeder Schritt wird nachgelesen; scheitert das Eintragen, werden die Plätze
  zurückgesetzt.
- Das Fenster einer Anmeldung zeigt „· von Hand“, wenn das Team sie eingetragen hat (Verlauf `origin: default`).

### Behoben (Anmeldungen, beim Durchklicken von A7-4a am 22.10.2026)

- Wer abgesagt hatte und später **mit neuer Anmelde-Nr.** wieder angemeldet wird (von Hand), bekam den alten
  Anmeldetag – das hätte auch Frühbucher-Preise verschoben. Der Tag bleibt jetzt nur beim Zurückholen mit derselben
  Nr. („Rückgängig“ nach einer Absage).
- Liste: Warten alle Personen einer Anmeldung, steht „Betrag beim Nachrücken“ statt „0,00 €“ (das Formular schreibt
  bei der Warteliste 0,00 €).
- „Mail schreiben“ ohne E-Mail-Adresse sagt jetzt „Text kopieren und anders weitergeben“ statt „Öffnet dein
  Mailprogramm“; bei „gibt es schon“ ist „Diese nehmen“ der hervorgehobene Weg, „Trotzdem neu anlegen“ nicht mehr.

### Neu (Musik-App + Dienstplaner, E6-3b, #652)

- **Auge „An diesem Termin weglassen“** im Fenster eines Ablaufpunkts (Schalter unter „Vor Gottesdienstbeginn“,
  gespeichert mit „Speichern“) – wie das Auge in ChurchTools: Der Punkt bleibt im Ablauf, hat an diesem Termin keine
  Uhrzeit, und ChurchTools rechnet seine Zeit nicht mit (die Punkte darunter rücken vor). Gilt nur für diesen
  Termin, auch wenn sich mehrere Termine den Ablauf teilen.
- **Weggelassene Punkte sieht man jetzt:** grau, „—“ statt der Uhrzeit und „an diesem Termin weggelassen“ – in
  Ansicht und Bearbeiten-Liste beider Apps. Vorher stand ein in ChurchTools ausgeblendeter Punkt nur ohne Uhrzeit da.

### Behoben (Musik-App, E6-3b, #652)

- „Rückgängig“ nach dem Löschen holte einen weggelassenen Punkt **als gezeigten** zurück – das Auge ging verloren
  (der Schreibweg war bis zur Messung E6-3-0 unbekannt). Jetzt wird es wieder gesetzt; der Server lässt das Feld im
  Merkzettel durch (zod hätte es sonst still gestrichen – der Test prüft das Schema jetzt gegen den echten
  Merkzettel).

### Neu (Dienstplaner, E6-3a, #645)

- **Ablauf in der Termin-Ansicht bearbeiten:** Wer in ChurchTools den Ablauf des Termins bearbeiten darf (Recht
  „Ablauf bearbeiten“ für den Kalender des Termins oder Admin des Termins – dieselbe Regel wie in der Musik-App),
  bekommt einen Stift. Danach dieselbe Liste wie in der Musik-App: am Griff ziehen, Punkt antippen und im Fenster
  ändern, „Eintrag hinzufügen“, Löschen mit Rückfrage, „Rückgängig“ für Verschieben und Löschen, „vor Beginn“.
  Lieder stehen nur da – ein Lied wählt man in der Musik-App. Gespeichert wird sofort in ChurchTools, danach wird der
  Ablauf frisch gelesen; ist er abgeschlossen, ändert sich nichts und ein Hinweis sagt warum. War ein Punkt
  inzwischen woanders gelöscht oder der Ablauf geändert, wird ebenfalls frisch gelesen.

### Intern (Schreibweg, E6-3a, #645)

- Der Schreiber des Browsers für die Ablauf-Regeln (`browserSchreiber`, samt Fehler-Übersetzung) steht jetzt in
  `ui/ct/schreiber.ts` – Musik-App (Erweiterung) und Dienstplaner schreiben über denselben; die Regeln bleiben im
  Schreibkern (`shared/ct/schreibKern.ts`). Den Kalender eines Termins liest eine Stelle (`kalenderVon`, vorher
  zweimal nachgebaut).
- Erweiterungsrahmen mit Reiterleiste (Handy): Die Fläche über der Leiste ist jetzt der Bezug für Schwebendes – das
  Plus des Ablaufs stand sonst hinter der Leiste (im Browser gefunden und geprüft; der Dienstplaner hat keine E2E).
- Demo des Dienstplaners (`?demo`): Der Ablauf des ersten Termins lässt sich bearbeiten (nur im Speicher), Uhrzeiten
  rechnet die Demo wie ChurchTools.

### Neu (Anmeldungen, A7-3)

- **Nachrücken lassen** (Entwurf `a7-3-nachruecken-v1`, entschieden 19.10.2026): an jeder wartenden Person im Fenster
  und im Hinweis „Plätze frei – N warten“, mit Rückfrage. Ist alles voll, werden die Plätze dabei erhöht (Alwin: „dann
  ändert sich auch das Limit“). Die Nachgerückte bekommt **eine eigene Zahlung** („als ob ein Kind neu angemeldet
  wurde“) – der Betrag, um den die Anmeldung nach den Regeln teurer wird. **Kein Rückgängig** (zurück auf die
  Warteliste löst in ChurchTools die Mail „Du stehst auf der Warteliste“ aus – gemessen).
- **Absagen** je Person, mit Rückfrage: Die Zahlung der Anmeldung wird neu gerechnet, eine Rückzahlung steht in der
  Aufschlüsselung (Zeile „Abgesagt am …“, auch wenn jemand Wartendes absagt und der Betrag bleibt); sagt die erste
  Person ab, gehen Kontakt, Unterschrift und Zahlung an die nächste. **Rückgängig im
  Fenster** holt die Person mit allen Antworten zurück (gemessen: ohne Mail). Scheitert ein Schritt, wird
  Halbgeschriebenes zurückgenommen.
- **„Mail schreiben“** nach dem Nachrücken bzw. Absagen: fertiger Text (Betrag, Frist, Bankdaten bzw. Rückzahlung),
  öffnet das Mailprogramm (`mailto:`) – ChurchTools selbst schickt nur „war erfolgreich“ bzw. nichts.
- Eine Anmeldung kann **mehrere Zahlungen** haben (Fenster: „Zahlungen“); Liste, „Zahlung offen“ und Nachprüfung zählen
  sie zusammen. „Betrag nach den Regeln“ steht an EINER Stelle (`sollBetrag`), die Nachprüfung, Nachrücken und Absagen
  nutzen.

### Behoben (Anmeldungen, A7-3)

- Anmeldetag aus dem Verlauf: Einträge derselben Sekunde nach ihrer Nummer; wer vom Team wieder aufgenommen wird,
  behält ihn (gemessen 19.10.2026: Entfernen und Wieder-Aufnehmen tragen dieselbe Sekunde).
- Weiße Seite, sobald „Rückgängig“ im Fenster verschwand (z. B. „Mail schreiben“, Fenster schließen; seit A7-2):
  Chrome 152 gibt bei `scrollIntoView` ein Promise zurück, der Effekt reichte es als Aufräum-Funktion an React weiter.
  ESLint verbietet solche Effekt-Rümpfe jetzt im ganzen Repo (`no-restricted-syntax`); vier harmlose Stellen
  (Baukasten, Dienstplaner-Termine, Formular) entsprechend umgestellt.

### Intern (Ablauf-Baustein, E6-2b-3, #643)

- **Die Bearbeiten-Liste des Ablaufs ist ein gemeinsamer Baustein** (`ui/ablauf/useAblaufBearbeiten.tsx`, für Nutzer
  unsichtbar): Ziehen, Punkt-Fenster, Plus, Löschen mit Rückfrage, „Rückgängig“ und der Hinweis bei abgeschlossenem
  Ablauf – die Musik-App steckt ihre Liedwahl ein (`LiedVerknuepfen`, vorher `ItemActionSheet`), der Dienstplaner
  nutzt die Liste ab E6-3. Mit umgezogen: `ConfirmDialog` (`ui/fenster`), `SchwebePlus` und die Ziehen-Hilfen
  (`ui/bedienung`), die Vorlauf-Regel beim Umsortieren (`vorlaufNachUmsortieren`, jetzt neben `beginnStelle` in
  `shared/ct/ablaufZeile.ts`). Fotos von Bearbeiten-Liste, „Eintrag bearbeiten“, Lösch-Rückfrage und „Neuer
  Eintrag“ sind vorher und nachher byte-gleich.

### Behoben (Musik-App, #643)

- Scheiterte beim Bearbeiten des Ablaufs das **Verschieben oder Löschen**, standen danach längst entfernte Punkte
  (die grauen „entfernt“-Platzhalter aus der Ansicht) wieder in der Bearbeiten-Liste. Ändern und „Rückgängig“
  rollten schon richtig zurück – jetzt alle vier über dieselbe Stelle.

### Intern (Ablauf-Baustein, E6-2b-2, #641)

- **Das Punkt-Fenster ist ein gemeinsamer Baustein** (`ui/ablauf/PunktFenster.tsx`, für Nutzer unsichtbar): Titel,
  Art, Dauer, Zuständig, Bemerkung, Vorlauf, Speichern, Löschen – ohne Dienste der Musik-App. Lieder verknüpfen
  und lösen gibt es nur über den **Steckplatz `liedWahl`**: Die Musik-App steckt dort ihre Liedsuche ein
  (`ItemActionSheet` ist jetzt eine dünne Hülle), der Dienstplaner lässt ihn leer und zeigt Lieder nur an (Alwin,
  17.10.2026). Fotos von „Eintrag bearbeiten“, „Neuer Eintrag“ und „Lied verknüpfen“ sind vorher und nachher
  byte-gleich.

### Intern (Ablauf-Baustein, E6-2b-1, #638)

- **Bearbeiten-Bausteine des Ablaufs gemeinsam** (für Nutzer unsichtbar, Vorbereitung für das Bearbeiten im
  Dienstplaner, E6-3): die Feld-Regeln des Punkt-Fensters nach `shared/ct/agendaItemChanges.ts` (React-frei;
  vergleichen nur noch die vier Felder, die sie brauchen), „Rückgängig“ nach `ui/bedienung/useRueckgaengig.ts`, das
  Zuständig-Feld nach `ui/ablauf/ResponsibleField.tsx` und die Zeile zum Ziehen nach `ui/ablauf/AgendaSortableRow.tsx`
  (Styles 1:1 aus `Setlist.module.scss`). Das Bildschirmfoto der Bearbeiten-Liste ist vorher und nachher
  byte-gleich; ein E2E-Test prüft am Griff `touch-action: none` und die Breite (ohne ließe er sich am Handy nicht
  ziehen).

### Geändert (Musik-App, E6-2a, #635)

- **Ablauf bearbeiten – je Termin, wie in ChurchTools** (Alwin, 19.10.2026: „wie ChurchTools“): Den Stift im
  Ablauf, „Ablauf anlegen“ und „Zu Ablauf hinzufügen“ gibt es jetzt genau dort, wo ChurchTools das Bearbeiten
  auch erlaubt – als Admin, mit „Abläufe bearbeiten“ (`edit agenda`) **für den Kalender dieses Termins** oder als
  **Admin dieses Termins** (gemessen 17.10.2026). Bisher galt „irgendein Kalender“: Termin-Admins ohne
  Kalender-Recht konnten nicht bearbeiten, und wer nur für einen anderen Kalender durfte, sah Knöpfe, die mit
  „verboten“ endeten. Bei „Zu Ablauf hinzufügen“ stehen nur noch Termine zur Wahl, deren Ablauf man bearbeiten darf.
- Kennt ein älterer Server den Kalender eines Termins noch nicht, bleibt es wie bisher (irgendein Recht genügt,
  ChurchTools entscheidet) – niemand verliert den Stift.
- Die Regel steht an **einer** Stelle (`shared/ct/ablaufRecht.ts`, `darfAblaufBearbeiten`); der Dienstplaner nutzt
  sie ab E6-3, die Termin-Admins liest er schon darüber (`terminAdminIds`). Die Termine tragen die Admin-IDs als
  Tatsache mit (`terminAdminIds`, kein zusätzlicher Abruf – `GET /events` liefert sie, gemessen 19.10.2026);
  verglichen wird erst im Browser mit der eigenen Person. Neuer E2E-Test `e2e/ablauf-recht.spec.ts`.

### Neu (Anmeldungen, A7-2)

- **Zahlung im Fenster einer Anmeldung** (Entwurf `a7-anmeldungen-v2`): **als bezahlt markieren** mit Zahlart und Tag,
  **zurücksetzen**, **Betrag ändern** – jeweils mit „Rückgängig“ **im Fenster selbst** (Alwin, 19.10.2026: „Rückgängig
  bitte immer bei modalen im modal direkt rein“ – die Leiste unten lag hinter dem Fenster; `RueckgaengigImFenster`, ein
  gemeinsamer Ablauf mit der Leiste). Geschrieben wird bei der ersten Person der Anmeldung
  (`zahlungBei`), nachgelesen nach jedem Schreiben. Gemessen 19.10.2026: `PATCH /groups/{id}/members/{personId}` mit
  `{fields: {…}}` ändert nur die geschickten Felder, keine Mail. Hat die erste Person abgesagt, wird nichts geschrieben
  (kommt mit A7-3).
- **Zahlarten** (Alwin, 19.10.2026: „je Gemeinde + je Veranstaltung“): Liste in den Einstellungen der Gemeinde
  (vorbelegt Überweisung, Bar, PayPal), je Veranstaltung abwählbar (Karte „Bezahlung“, `ohneZahlarten` – nur gespeichert,
  wenn etwas abgewählt ist). Neues Systemfeld **„Zahlart“**; ältere Veranstaltungen bekommen es beim ersten „bezahlt“
  (`systemfelderNachziehen`, dieselbe Stelle wie beim Freigeben).
- **Betrag von Hand:** In der Aufschlüsselung steht dann „Von Hand geändert am …“; die Nachprüfung meldet ihn danach
  nicht mehr als abweichend (`vonHandZeile`/`vonHandBetrag`).
- „TT.MM.JJJJ“ steht an EINER Stelle (`tagPunkt`) – Unterschrift, Zahlung und Reiter hatten je eine eigene Fassung.
- Nach einer Zahlungsänderung lädt die Seite auch die Einstellungen neu (echter Test 19.10.2026: Das erste „bezahlt“ legte
  das Feld „Zahlart“ an, ohne dessen Nummer fehlte die Zahlart in der Anzeige).

### Neu (Dienstplaner, E6-1b, #625)

- **Termin-Ansicht – Ablauf und Dienste eines Termins** (Bauplan E6-1b, Entwurf `e6-entwurf.html`): Eine Zeile in
  „Termine“, „Ablauf & Dienste“ bei „Als Nächstes“ auf der Startseite oder der Name im Spaltenkopf der Matrix (am
  Handy „Ablauf & Dienste“ im Kopf des Termins) öffnet den Termin – mit eigener Adresse (`#/termin/<id>`), Neuladen
  und Zurück gehen also. Oben Datum, Beginn und „Ende ca.“, ‹ › blättert durch die geladenen Termine; „zurück“ führt
  zum Reiter, von dem man kam (der bleibt hervorgehoben). Darunter **der Ablauf wie in der Musik-App** (Alwin,
  17.10.2026: „so wie bei der Musik App, die Dauer bitte neben Zeit“) – mit Vorlauf und Linie „Beginn“, Notizen und
  Zuständigen; Lieder nur zum Ansehen. Darunter **die Dienste** nach Gruppe, mit denselben Plätzen wie in „Planen“.
  Nur ansehen – Bearbeiten kommt mit E6-3.
- **Musik-App (sichtbar unverändert):** Die Ablauf-Ansicht und die sortierbare Zeile nutzen jetzt denselben Baustein
  `ui/ablauf/AblaufListe` (vorher fest in `AgendaFullView`, Styles 1:1 aus `Setlist.module.scss` verschoben).
- Ein Ablauf ohne Punkte-Liste zählt als leer – an einer Stelle (`ladeAblauf`), die auch die Lieder der Startseite
  nutzen; vorher prüfte jeder Aufrufer selbst.

### Neu (Anmeldungen, A7-1)

- **Reiter „Anmeldungen“** (Entwurf `a7-anmeldungen-v2`, nur ansehen): eine Zeile je Anmeldung (Anmelde-Nr.; ohne Nr.
  je Person) mit Personen, Alter am ersten Tag, Warteplatz, Betrag und Zahlung; oben Plätze, Warteliste und offene
  Zahlungen, dazu der Hinweis „Plätze frei – N warten“ (dieselbe Regel wie die Nachprüfung, `wartenTrotzPlatz`). Filter
  Alle / Zahlung offen / Warteliste / Abgesagt, Suche. Das Fenster einer Anmeldung zeigt alle Antworten – was für die
  ganze Anmeldung gilt (Kontakt, Erziehungsberechtigte, **Unterschrift als Bild**), einmal oben (Alwin, 19.10.2026).
  Adresse `#/v/<Nummer>/anmeldungen`.
- **Abgesagt aus dem Verlauf** (`/groups/{id}/members/history`, gemessen 19.10.2026): Er behält alle Antworten. Hat die
  erste Person einer Anmeldung abgesagt, kommen Betrag, Kontakt und Unterschrift von dort.
- Liste und Nachprüfung laden die Mitglieder **einmal gemeinsam** (`mitglieder.ts`, Rechnen in `shared/anmeldung/liste.ts`);
  Auswahl-Felder erscheinen als Text statt als Options-Nummer.

### Behoben (Anmeldungen, A7-1)

- **Nachprüfung: Anmeldetag nach dem Nachrücken.** Gemessen 19.10.2026: Beim Nachrücken setzt ChurchTools das
  Eintrittsdatum auf den Tag des Nachrückens. Die Nachprüfung nahm es als Anmeldetag – eine nachgerückte Anmeldung galt
  so als später angemeldet (Frühbucher, „Preise nach der Anmeldung geändert“ wurde zu „weicht ab“). Jetzt kommt der
  Anmeldetag aus dem Verlauf.

### Neu (Anmeldungen, A6-5c, #623)

- **Nachprüfung** (Entwurf `a6-5c-nachpruefung-v1`, Alwin 17.10.2026: „nachrechnen + markieren“) – neue Karte auf der
  Veranstaltungsseite, geprüft beim Öffnen und mit „Neu prüfen“, **nichts wird automatisch geändert**:
  - **Plätze** wie ChurchTools (ohne Leitung) und ein Hinweis, wenn Plätze frei sind, aber jemand wartet – ChurchTools
    lässt dann niemanden von selbst nachrücken (#619).
  - **Belegung je Auswahl** – ausgebucht, überbucht (rot).
  - **Betrag je Anmeldung** (Anmelde-Nr.), nachgerechnet mit derselben Regel wie im Formular (`betragAus`) aus dem, was
    in ChurchTools steht (Geburtstag, Auswahl, Extras, wer einen Platz hat, Anmeldetag): **nachgerückt** (neuer
    Betrag), **Preise nach der Anmeldung geändert** (nur Info), **weniger als gemeldet** (hat jemand abgesagt?),
    **weicht ab** (rot, bitte prüfen), **Auswahl fehlt** (die gespeicherte Auswahl gibt es nicht mehr – keine
    geratene Zahl; echter Test: Preise von „fest“ auf „nach Auswahl“ umgestellt). Anmeldungen ohne Anmelde-Nr. (vor dem 17.10.2026) werden beim Betrag nicht
    geprüft – dort wäre jede Prüfung ein Fehlalarm.
  - Mit Hinweisen steht die Karte oben unter dem Anmeldelink, sonst klein unten; in Entwürfen gibt es keine.
- Die Erweiterung merkt sich, **wann die Preise zuletzt geändert** wurden (`preiseGeaendert`).
- **Startseite und „Es gibt schon N Anmeldungen“ zählen ohne Leitung** – bisher zählte die Leitung als Teilnehmer
  mit, eine Veranstaltung konnte so zu früh „voll“ wirken (gemessen: ChurchTools zählt nur Teilnehmer).
- „Heute“ steht an EINER Stelle (`heuteImKalender`) – das Formular und die Startseite hatten je eine eigene Fassung.

### Behoben (Anmeldungen, #619)

- **Wer wartet, kommt zuerst:** Gemessen 17.10.2026 – wartet jemand, stellt ChurchTools jede neue Anmeldung hinten an,
  auch wenn Plätze frei sind (mehr Plätze lassen niemanden nachrücken). Das Formular rechnete nur `max − belegt` und
  zeigte „✓ angemeldet“ samt Betrag, obwohl ChurchTools auf die Warteliste setzte. Jetzt gibt es für Gäste keinen
  freien Platz, solange jemand wartet (`platzStandAus`, die eine Stelle für Anzeige, Hinweis, Betrag und Ergebnis).

### Neu (Anmeldungen, A6-5b, #616)

- **Kontingent je Auswahl** (Alwin, 17.10.2026): Je Option „Wie oft buchbar“ – jede Anmeldung mit dieser Option
  belegt eins (z. B. 6 Zweibettzimmer → 6) – und freiwillig „Für wie viele Personen“ (z. B. 2). Meldet jemand mehr
  Personen an, sagt das Formular „… ist für 2 Personen gedacht – ihr meldet 3 an. Passt das?“; anmelden geht trotzdem.
- **Ausgebucht → nicht mehr wählbar** („– ausgebucht“); vorausgewählt ist die erste freie Option, sind alle voll, geht
  keine Anmeldung. Beim Absenden prüft das Formular den frischen Stand noch einmal und schickt sonst nichts.
- Gemessen: Gäste können die Belegung nicht lesen (`/groups/{id}/statistics` 401). Deshalb **zählt die Erweiterung
  beim Öffnen der Veranstaltung** (wer bearbeiten darf; je Anmelde-Nr. mit mindestens einer Person mit Platz,
  `optionenBelegt`) und schreibt `belegt` in die Einstellungen – nur wenn sich etwas geändert hat; scheitert es, bleibt
  der alte Stand. Sichtbar wird die Belegung mit der Nachprüfung (A6-5c).
- „Ausgebucht“ ist EINE Regel (`optionRest`) – auch `berechnePreis` nutzt sie. Der alte Satz „… kommt auf die
  Warteliste“ stimmte nicht (ChurchTools kennt keine Warteliste je Auswahl) und ist ersetzt.
- **Formular-Paket mit aktualisieren.**

### Neu (Anmeldungen, A6-5a, #612)

- **Anmelde-Nr. je Person** (Alwin, 17.10.2026): Seit #602 wird jede Person einzeln angemeldet – damit man in
  ChurchTools sieht, wer zusammengehört, steht bei **jeder** Person derselbe Wert im neuen Systemfeld „Anmelde-Nr.“
  (sechs Zeichen ohne 0/O/1/I/L, z. B. „7K2P9X“; auch bei „noch einmal“ dieselbe). Grundlage für die Nachprüfung
  (A6-5c) und die Liste (A7). Ältere Veranstaltungen ohne das Feld: Das Formular schickt ohne Nr. weiter;
  „Freigeben“ legt das Feld an.
- **Betrag nur für Personen mit Platz** (Alwin: „15 €, Rest beim Nachrücken“): Wer auf die Warteliste kommt, zählt
  nicht im Betrag; die Aufschlüsselung nennt „<Name>: Warteliste – Betrag folgt beim Nachrücken“. Kommt niemand
  unter, ist der Betrag 0 (auch keine Gebühr je Anmeldung). Formular-Anzeige und Feld „Betrag“ nutzen dieselbe Regel
  (`betragAus`).
- **Formular-Paket mit aktualisieren.**

### Neu (Musik-App, Verwaltung)

- **Liedblatt: Logo zeigen** (Alwin, 19.10.2026): Unter Mehr → Verwaltung schaltet ein Admin das App-Logo oben
  rechts auf dem Liedblatt für die ganze Gemeinde aus oder wieder an. Es gilt überall, wo ein Liedblatt entsteht –
  Anzeige, „Als PDF teilen“, Liederheft im Ablauf und Editor-Vorschau. Ohne Logo rückt der Liedtext oben etwas nach
  oben. Vorgabe bleibt „an“. In der Erweiterung wird die Einstellung wie die übrigen in ChurchTools gespeichert.
- **Editor-Vorschau mit Logo:** Bisher zeigte die Vorschau beim Bearbeiten nie ein Logo – der Text stand dort höher
  als auf dem fertigen Blatt. Jetzt holt sie es wie das Blatt selbst.

### Geändert (Musik-App)

- **Dunkelmodus wie ChurchTools** (#565, Alwin: „wir haben da so ein dunkles Blau, ChurchTools bleibt eher bei
  Schwarz“): Im Dunkeln hat die Musik-App jetzt die Farben von ChurchTools – fast schwarzer Grund, graue Karten und
  Leisten, ChurchTools-Blau –, genau wie Anmeldungen und Dienstplaner. Das frühere blaugraue Dunkel ist entfernt; es
  gibt nur noch ein Dunkel für alle Apps. Auch der Kreis um das Logo (Anmelden, Mehr) ist jetzt grau statt blau, und
  die iPhone-Statusleiste zieht mit. Der Schalter Hell / Dunkel / Auto unter Mehr bleibt; „Auto“ folgt dem Gerät.
  Die Notenseite bleibt weiß.

### Neu (Musik-App)

- **Pedal Teil für Teil** (#609, Rückmeldung des Musik-Bereichsleiters): Im Scroll-Modus holt ein Pedal-Tritt
  den nächsten Teil des Lieds an den oberen Rand – bzw. die nächste Stelle mit einem Weiterschalt-Punkt `----`.
  Ist ein Teil länger als der Bildschirm (Emporen-Monitor), geht es erst um ⅔ weiter, damit keine Zeile
  übersprungen wird. Zurück springt an den Anfang des aktuellen bzw. vorigen Teils. Die Pfeile unten tun dasselbe.
  Über dem Teil bleibt etwas Luft, ohne dass von der Zeile davor oder vom Titelkopf ein Streifen hereinschaut –
  auch auf schmalen Handys. Hochgeladene PDFs scrollen weiter um ⅔.
- **Scroll-Modus: je Lied eine lange Seite** (#607, Rückmeldung des Musik-Bereichsleiters): Statt
  aneinandergehängter A4-Seiten ist jedes Lied beim Scrollen eine durchgehende Seite in einer Spalte – keine
  Lücke mehr, wenn ein Teil nicht mehr auf die Seite passte, und die CCLI-Angabe steht direkt unter dem
  letzten Teil. **Die Anmerkungen sind dieselben wie beim Blättern** (#614): Die lange Seite zeigt sie
  umgerechnet an derselben Stelle im Teil; was beim Blättern in einer Lücke am Seitenende steht, erscheint am
  Ende des Teils davor; was unten auf der letzten Seite unter dem letzten Teil steht, steht auf der langen Seite
  genauso weit darunter – die Seite wird dafür so lang wie nötig, und dort lässt sich auch malen und mit dem Lasso
  zurechtrücken (#626); aus 2-Spalten-Liedern werden sie übernommen, stehen aber nur ungefähr (zurechtrücken
  kommt mit dem Lasso, #615). Im Scroll-Modus gibt es keinen Spalten-Schalter. **Malen direkt auf der langen
  Seite** (#608): Stift an – ein Finger oder der Pencil malt, **zwei Finger scrollen**; gemalt wird auf dem
  Lied in der Bildmitte, ein Tipp auf ein anderes (abgeblendetes) Lied macht es zum Mal-Lied; Stift, Marker,
  Radierer, Text, Rückgängig und Löschen wie beim Blättern. Gespeichert wird auf den A4-Seiten, beim Blättern
  steht es also am selben Teil. Was beim Blättern in einer Lücke steht, greift auf der langen Seite das Lasso
  (siehe unten). Hochgeladene PDFs
  bleiben Seiten. Die **Vorschau im Editor** zeigt im Scroll-Modus ebenfalls die lange Seite. Sehr lange
  Seiten werden auf iPhone/iPad etwas weniger scharf gezeichnet statt gar nicht (Leinwand-Grenze von iOS).
- **Lasso** (#615, Alwin 17.10.2026): neues Werkzeug in der Anmerken-Leiste, beim Blättern und auf der langen
  Seite. Einkreisen wählt Striche und Texte aus; im Rahmen ziehen verschiebt, der blaue Punkt unten rechts
  vergrößert oder verkleinert gleichmäßig; daneben tippen, ein anderes Werkzeug oder Stift aus legt ab.
  **Rückgängig** nimmt die ganze Bewegung auf einmal zurück. Auf der langen Seite greift das Lasso auch, was beim
  Blättern in einer Lücke am Seitenende steht und hier über dem nächsten Teil liegt – zurechtgerückt steht es danach
  auch beim Blättern am neuen Platz (und nicht mehr in der Lücke). Wo es auf A4 keine Stelle gibt (bei
  2-Spalten-Liedern rechts neben dem schmalen Streifen), lässt sich nichts ablegen – das Abgelegte wäre beim
  Speichern verloren. Das Lasso sagt das („Hier wird nichts gespeichert“) und lässt die Auswahl schweben; muss es
  doch ablegen (Stift aus), kehrt sie an ihre alte Stelle zurück.
- **Flow-Zeile `{flow: …}`** (#606, Rückmeldung des Musik-Bereichsleiters): Steht im ChordPro z. B.
  `{flow: Intro, Vers 1, Chorus 1, Vers 2, Chorus 1, Bridge, Chorus 1, Outro}`, zeigt das Blatt die Teile in
  genau dieser Reihenfolge – Wiederholungen voll, nicht genannte Teile fallen weg. Die Namen sind die
  Überschriften der Teile (Groß-/Kleinschreibung egal). Der Ablauf steht als Wegweiser im Kopf des Blatts.
  Gilt beim Blättern, im Teilen-PDF und in der Editor-Vorschau. Eine Abschnitts-Transponierung bleibt am
  Teil, auch wenn er wiederkehrt. Passt kein einziger Name, bleibt das Blatt wie im Text.
- **Editor → Format:** „Ablauf (Reihenfolge der Teile)“ setzt die Flow-Zeile nach den allgemeinen Angaben
  vor den ersten Teil, vorbefüllt mit den vorhandenen Teilen (gibt es schon eine, springt der Cursor
  dorthin). Namen ohne passenden Teil nennt ein Hinweis unter der Werkzeugleiste.
- **Weiterschalt-Punkt `----`** (#606): vier Bindestriche allein in einer Zeile (Editor → Format →
  „Weiterschalt-Punkt fürs Pedal“). Auf dem Blatt, in der Liedtext-Vorschau und in der Suche erscheint er
  nicht; die Stelle wird für das Weiterschalten Teil für Teil gemerkt (#609).

### Behoben (Anmeldungen, #602)

- **Anmeldung mit mehreren Personen stürzte in ChurchTools ab** (500 `updatePerson … null`) – gefunden beim echten
  Test mit zwei Kindern. Gemessen: Weitere Personen in **einer** Anmeldung brauchen eine Beziehung zur ersten; ohne
  stürzt ChurchTools ab, mit „Kind“ würde das erste Kind zur Mutter des zweiten. Jetzt wird **jede Person einzeln**
  angemeldet (eigener Token, eigene Mail, eigener „Austreten“-Link); Betrag, „Angemeldet von“, Telefon … stehen wie
  bisher bei der ersten.
- **Plätze schon beim Hinzufügen** (Alwin, Entwurf `a6-mehrere-personen-v2`): „+ Weiteres Kind“ fragt die freien
  Plätze frisch ab. Mit Warteliste steht an der Person „Warteliste“ samt Satz; ohne Warteliste ist der Knopf
  gesperrt, sobald alles vergeben ist („Kein Platz mehr frei“). Alles belegt → Hinweis oben, Knopf „Auf die
  Warteliste“. Die Regel steht an einer Stelle (`platzPlan`) – Formular und Absenden nutzen sie.
- **Ergebnis je Person:** Vor jeder Person wird frisch nachgesehen (gemessen: genau so vergibt ChurchTools Platz oder
  Warteliste). Ändert sich dazwischen etwas, zeigt die Danke-Seite je Person „angemeldet“, „Warteliste“, „kein Platz
  mehr“ oder „nicht angemeldet“; „… noch einmal anmelden“ schickt **nur die Offenen**.
- **500 sagt nicht mehr „antwortet gerade nicht“**, sondern „ChurchTools hat einen Fehler gemeldet … sonst der
  Gemeinde Bescheid geben“.
- Farben `--p-ok` / `--p-warn` im Formular als Tokens statt Einzelwerten.
- **Formular-Paket mit aktualisieren.**

### Behoben (Anmeldungen, #597)

- **Anmeldung mit zwei oder mehr Personen scheiterte** („Das Feld darf nicht leer sein“) – gefunden beim echten Test
  von A6-4. Felder der Anmeldung (Telefon, Erziehungsberechtigte, Unterschrift …) waren in ChurchTools „Pflicht“;
  ChurchTools prüft das bei **jeder** Person, die Antworten der Anmeldung stehen aber nur bei der ersten. Jetzt sind
  diese Spalten in ChurchTools nie Pflicht (geprüft wird im Formular), Personen-Felder bleiben wie bisher (Alwin:
  „In CT nicht Pflicht“). **Ältere Veranstaltungen zieht „Freigeben“ nach** (`pflichtNachziehen`, über
  `feldSpeichern` und nachgelesen). Bereits freigegebene: das Feld im Baukasten einmal speichern (dieselbe Regel).
- Fuß des Formulars: statt „Fragen … als Antwort auf die Bestätigungsmail“ (die Mail kommt von noreply) steht der
  **Kontakt der Veranstaltung**, wenn einer eingetragen ist.

### Neu (Anmeldungen, A6-4, #595)

- **„Deine Anmeldung“** (Alwin, 16.10.2026: „Unsere Seite“, Entwurf `a6-4-deine-anmeldung-v1`). Gemessen: ChurchTools
  schickt nach dem Anmelden seine Standard-Mail („Hallo … Austreten“, je Person eine, Text nicht änderbar); wohin
  „Austreten“ führt, bestimmt `signOutUrlTemplate` beim Anmelden. Das Formular schickt es jetzt mit – der Link führt
  auf `…/#<instanz>/<gruppe>/abmelden/<schlüssel>` auf unserer Seite, im Design der Veranstaltung (gemeinsamer
  `FormularRahmen` mit dem Formular, keine Kopie der Gestaltungsregeln):
  - **Angemeldet:** jede Person mit „Absagen“ und Rückfrage darunter. Nach dem Absagen (`signout`, 204) wird
    **nachgelesen** – steht die Person noch da, gibt es eine Fehlermeldung statt „abgesagt“. Vorübergehende Fehler
    lassen die Rückfrage offen, ein zweiter Klick versucht es erneut.
  - **Bezahlung:** Bankdaten und Verwendungszweck, wenn die Veranstaltung etwas kostet und ein Konto hat (den Betrag
    gibt ChurchTools ohne Login nicht heraus).
  - **Etwas ändern?** Ändern geht ohne Login nicht – die Seite nennt den **Kontakt für Rückfragen** (neu je
    Veranstaltung im Fenster „Anmeldung“, auf der Karte zu sehen) und bietet „Weitere Person anmelden“.
  - Falscher oder verbrauchter Link → „Dieser Link gilt nicht“; Veranstaltung nicht mehr lesbar → Seite schlicht,
    Absagen geht trotzdem.
  - **Formular-Paket mit aktualisieren** – erst ein neues Paket schickt den Link mit.
  - „Absagen“ je Person als rote Pille wie im Entwurf (erst als grauer Link gebaut, Alwin: „Absagen-Knopf rot“).

### Neu (Anmeldungen, A6-3, #593)

- **Spam-Schutz im öffentlichen Formular – unsichtbar** (Alwin, 16.10.2026: „nur unsichtbar“). Gemessen: ChurchTools
  hat beim öffentlichen Anmelden keinen eigenen Schutz. Ein Captcha ohne eigenen Server ließe sich nicht prüfen (ein
  Bot schickt dann direkt an ChurchTools) – deshalb:
  - **Honigtopf:** ein Feld außerhalb des Bildschirms, ohne Tabulator, für Vorleser verborgen. Gefüllt → nichts
    geschickt, mit **sichtbarer** Meldung („Seite neu laden“) – nie still „Danke“, falls ein Browser es doch füllt.
  - **Mindest-Ausfüllzeit 3 Sekunden:** schneller → „Bitte kurz prüfen und noch einmal tippen“; beim zweiten Tippen
    geht es durch.
  - Doppel-Absenden verhindert schon „Wird gesendet …“ (gegengeprüft; eine zusätzliche Sperre wäre wirkungslos).
  - Regeln in `shared/anmeldung/spamschutz.ts`; Vorschau, Probelauf und Baukasten sind nicht betroffen.

### Neu (Anmeldungen, A6-2b, #574)

- **Bausteine „Erziehungsberechtigte“ und „Unterschrift“** (Alwin, 14./15.10.2026, Entwurf `a6-2b-entwurf-v2`).
  Empfohlene Bausteine, je einmal je Anmeldung, in der Vorlage „Kinder-Event“ schon als Pflicht dabei.
  - **Erziehungsberechtigte:** Name und Telefon (erste Person Pflicht, zweite freiwillig), Häkchen
    „erziehungsberechtigt und einverstanden“. In ChurchTools eine lesbare Spalte.
  - **Unterschrift** mit Finger oder Maus; **am Handy im Vollbild** („Tippen zum Unterschreiben“, quer groß,
    „Abbrechen“ stellt die vorige wieder her). Gemessen: Ein ChurchTools-Feld fasst höchstens **4.000 Zeichen**,
    nicht anhebbar (`maxLength` höher → 200, ignoriert). Gespeichert werden deshalb die geglätteten Striche
    (`shared/anmeldung/unterschrift.ts`, meist einige hundert Zeichen; wird es zu lang, stärker geglättet). In
    ChurchTools **zwei Spalten** (Alwin): „Unterschrift“ lesbar („✓ Erna Muster, 15.10.2026“) und „Unterschrift
    (Daten)“. Ein Feld kann dafür jetzt weitere Spalten haben (`ctZusatzSpalten`, in `ctFelder` als `sign.daten`).
  - Spalten anlegen/ändern und nachlesen steht an EINER Stelle (`spalteSpeichern`), die Hauptspalte und die
    weitere nutzen sie.
  - **Formular-Paket mit aktualisieren:** Ein älteres Paket kennt die neuen Feldtypen nicht.
- **Formular hochladen per Skript** (`npm run formular:hochladen`, Alwin: Zugangsdaten im Mac-Schlüsselbund): FTPS
  mit `curl`, Passwort nur aus dem Schlüsselbund (über die Standardeingabe, nie in der Befehlszeile); erst neue
  Dateien, dann `index.html`, dann Prüfung im Netz, dann alte Dateien löschen.
- **Aktionen sehen klickbar aus** (Alwin, 16.10.2026: „die Einstellungsbuttons sehen irgendwie ausgegraut und nicht
  klickbar aus“): „Veranstaltung verwalten“ zeigt weiße Zeilen mit dunkler Schrift und Pfeil („Löschen“ rot);
  „Bearbeiten“, „Verwalten“, „Link kopieren“ und die kleinen Knöpfe in den Preisen haben dunkle Schrift und werden beim
  Darüberfahren hellblau. Neue Knopf-Art `aktionKnopf` in `ui/design/_mixins.scss` – grau bleibt nur, was eine
  **Wahl** ist (`auswahlKnopf`: Vorlage, Schrift, Filter).
- `useMedienAbfrage` meldet sich bei älteren Safari (vor iOS 14, nur `addListener`) richtig an statt abzustürzen –
  das öffentliche Formular öffnen Gäste mit allen möglichen Handys.

### Neu (Dienstplaner)

- **Stift – Vorlieben einer Person** (#600, Bauplan E5-3, Entwurf `e5-entwurf.html`): Neben jedem Namen im
  Zauberstab-Fenster und in „Wer kann?“ steht der Stift (Symbol aus ChurchTools, `fa-pen`). Er öffnet die drei
  Vorlieben, die ChurchTools beim Zauberstab nutzt – wie oft höchstens, Tageszeit, mit Ehepartner – für diese
  Dienstgruppe. Gespeichert wird **sofort in ChurchTools** und **nachgelesen**: Ohne Recht meldet ChurchTools zwar
  Erfolg, übernimmt aber nichts (gemessen 16.10.2026) – dann steht das im Fenster, und die Eingabe bleibt. Danach
  rechnet „Wer kann?“ bzw. der Zauberstab mit den neuen Punkten neu; von Hand Gewähltes bleibt. Den Stift gibt es nur,
  wo man die Dienstgruppe plant (nicht als bloßer Admin eines Termins). Keine eigenen Vorlieben (Alwin, 16.10.).

- **Zauberstab – automatische Planung** (#591, Bauplan E5-2, Entwurf `e5-entwurf.html`, Alwin 16.10.2026): In der
  Gruppenzeile je Termin und im Gruppenkopf für alle gezeigten Termine steht der Zauberstab – mit **genau dem Symbol
  aus ChurchTools** (`fa-magic` aus der Schrift, die ChurchTools schon lädt; nichts kopiert, Font Awesome Pro). Er
  lädt „Wer kann?“ für alle freien Plätze (mit Fortschritt, abbrechbar) und zeigt die Vorschläge zum Prüfen: je
  Platz eine Auswahl, oben „Passt“, darunter „Passt eher nicht“ mit dem Grund von ChurchTools. „Neu vorschlagen“
  rechnet mit den von Hand gewählten Namen neu; „Übernehmen“ legt **Entwürfe** an (gesendet wird wie immer mit
  „Ansehen und senden“). **„Hat zuvor abgesagt“ zieht der Zauberstab ab wie ChurchTools** (−500, also „passt eher
  nicht“ – Alwin, 16.10., nach der Prüfung an der Test-Instanz; „Wer kann?“ bleibt ohne diesen Abzug). Weil
  ChurchTools eine Absage nicht von „vom Planer herausgenommen“ unterscheidet, heißt der Grund ehrlich „hat zuvor
  abgesagt oder wurde herausgenommen“; bewusst wählen geht trotzdem. Plätze mit Entwurf bleiben, wie sie sind;
  vorhandene Entwürfe der Gruppe zählen mit. Ein
  Konflikt mit einem anderen Planer steht an der Zeile und sofort in der Matrix. Die Eingabe eines neuen Entwurfs
  kommt jetzt für „Wer kann?“, Zurückziehen, Art ändern und Zauberstab aus **einer** Funktion.

- **Dunkelmodus wie ChurchTools** (#563, Alwin: „genauso“ wie bei den Anmeldungen): Der Dienstplaner ist hell oder
  dunkel, je nachdem, was in ChurchTools gewählt ist, und schaltet ohne Neuladen mit um (`folgeChurchToolsThema()`
  aus `ui/design/thema.ts`). Bisher war er immer hell. Der Hinweiskasten in „Wer kann?“ und im Entwurfs-Fach hatte
  als Einziges feste Farben (Gelb) – er nutzt jetzt wie die Warnungen der Anmeldungen `--red` aus den Tokens. Alle
  Seiten hell und dunkel durchgesehen (Start, Termine, Planen, Fächer, Menüs, Handy).

### Hinzugefügt (Dienstplaner)

- **Entwürfe ohne Platz und alte Entwürfe** (#582, Entwurf `entwuerfe-ohne-platz.html`): Ein Entwurf findet seinen
  Platz über Termin, Dienst und Platznummer. Ändert jemand in ChurchTools die Platzzahl (die Plätze werden dabei neu
  nummeriert – gemessen), steht jetzt beim Dienst am Termin ein Schild **„Entwurf ohne Platz“**; antippen nennt den
  Grund und bietet „Entwurf verwerfen“. Gehört der Dienst nicht mehr zum Termin, ist der Termin **vorbei** oder
  **gelöscht** (ChurchTools antwortet 404 – gemessen), zeigt ein Hinweis über der Matrix „N alte Entwürfe“; die Liste
  hat „Alle verwerfen“ (einer nach dem anderen, Ergebnis je Zeile). Termine außerhalb des Zeitraums fragt der
  Dienstplaner einmal nach (höchstens 4 gleichzeitig); ein künftiger Termin dort ist normal, ein Fehler beim Fragen
  meldet nichts als alt. Den Hinweis sehen alle Planer der Gruppe, die deren Entwürfe ändern dürfen (Alwin,
  15.10.2026). Bisher blieben solche Entwürfe unsichtbar für immer in der Schublade.
- **Anzahl der Plätze ändern** (#580, Bauplan E4-5-3, Entwurf `e4-5-entwurf.html`): Regler-Symbol in der Gruppenzeile
  je Termin (nur wo man einen Dienst der Gruppe plant, nicht an abgesagten Terminen) → Fenster „Technik · Plätze“
  mit − / + je Dienst. Jeder Tipp gilt **sofort** (Alwin, 15.10.2026): frisch lesen, mit der gesehenen Zahl
  vergleichen (sonst „Jemand hat die Zahl eben geändert“), schreiben, nachlesen – nie automatisch wiederholt.
  Belegte Plätze lassen sich nicht wegnehmen. **Liegen an einem Dienst Entwürfe, bleibt seine Zahl** („erst
  senden oder entfernen“) – gemessen nummeriert ChurchTools die Plätze beim Ändern neu (ein einzelner Platz hat keine
  Nummer, ab zwei heißen sie 1, 2, …), ein Entwurf fände seinen Platz sonst nicht mehr. ChurchTools verschickt dabei
  nichts (gemessen). Kein „Auf Vorlage zurücksetzen“: Ein Termin verweist nicht auf seine Vorlage (gemessen). Danach lädt
  die Matrix leise neu – dieselbe Funktion wie nach dem Senden.
- **Belegten Platz zurückziehen oder ersetzen** (#578, Bauplan E4-5-2, Entwurf `e4-5-entwurf.html`): Wo man plant,
  ist jetzt auch ein belegter Platz antippbar. Ein Fenster zeigt, wer dort steht und wie (angefragt, zugesagt, Gast),
  dazu „Andere Person wählen“ und „Zurückziehen“ – beides wird ein **Entwurf** und geht erst mit „Ansehen und
  senden“ an ChurchTools (Alwin, 15.10.2026). Vorher steht da, was die Person mitbekommt (gemessen):
  Zurückziehen – ChurchTools sagt **nicht** Bescheid; Ersetzen – „Du wurdest … ausgetragen“. In der Matrix steht
  Zurückziehen rot gestrichelt mit durchgestrichenem Namen, Ersetzen als „Greta statt Anna“; das Entwurfs-Fach und
  das Senden-Fach („Zurückziehen: Ben“, „Anfrage an Greta statt Anna“, Satz oben und Hinweis je Zeile) sagen
  dasselbe. Die Texte zur Mitteilung stehen an einer Stelle (`bisherHinweis`). Verborgene Namen und Plätze mit
  einem veralteten Entwurf sind kein Knopf. Fenster als Modal, auch am Handy.
- **Entwürfe senden** (#573, Bauplan E4-4-2, Entwurf `e4-4-entwurf.html`): Die Leiste unten heißt jetzt
  „Ansehen und senden“. Das Fach listet die Entwürfe nach Terminen mit **Häkchen je Zeile** (abgewählte bleiben
  Entwurf), auch die anderer Planer („von Spike“), und sagt vorher, was passiert: Anfragen und direkt Zugeteilte
  bekommen eine Mitteilung in der ChurchTools-App, Gäste stehen nur mit Namen im Plan. **Vorher geprüft**: Ist
  jemand an dem Tag abwesend oder schon eingeteilt, steht das rot an der Zeile (aus „Wer kann?“, höchstens 4
  Abfragen gleichzeitig); ließ sich das nicht prüfen, steht „Hinweise nicht geprüft“. Gesendet wird einer nach dem
  anderen mit Fortschritt, das Fenster lässt sich dabei nicht schließen. Danach das Ergebnis je Zeile (gesendet,
  oder warum nicht); nichts wird verworfen, „Erneut senden“ versucht nur, was sich lohnt (vorübergehend, nicht
  angekommen, abgemeldet). Ist etwas gesendet, laden Matrix und Entwürfe danach leise neu. Gezählt und gesendet wird nach **einer**
  Regel: gültige Entwürfe im geladenen Zeitraum, wo man planen und die Entwürfe der Gruppe ändern darf.
  Damit ist die Leiste aus E4-3-3 („Senden folgt“) aktiv.

### Geändert (Dienstplaner)

- **Planen: „nur ansehen“ statt „du planst“** (#586) – das Schild „du planst“ an jeder planbaren Dienstgruppe war
  unklar und stand je nach Namenslänge woanders. Jetzt tragen planbare Gruppen kein Schild mehr (dort sind die Plätze
  antippbar); ein graues „nur ansehen“ steht nur dort, wo man an keinem der gezeigten Termine einteilen darf –
  dieselbe Regel wie die Knöpfe (Gruppe planbar oder Admin des Termins), am Handy je Termin.

### Behoben (Dienstplaner)

- **„Platz x von y“ nach der Platznummer** (#604, gefunden beim E5-Vergleich mit dem ChurchTools-Zauberstab, 16.10.2026):
  ChurchTools liefert die Plätze eines Dienstes nicht immer in ihrer Reihenfolge (gemessen: Gesang 2 vor Gesang 1). Die
  Matrix zeigte sie so, und „Platz x von y“ zählte nach der Position – der freie Gesang 2 hieß „Platz 1 von 2“. Jetzt
  sortiert `planAus` die Plätze nach ihrer Nummer; gespeichert wurde schon vorher richtig.

- **Drei Anzeige-Funde aus der Prüfung mit zwei Planern** (#584, 16.10.2026, Messprotokoll): **a)** Nach einem Konflikt im
  Entwurfs-Fach zeigt das Fach die neue Fassung des anderen Planers, und der Hinweis nennt sie mit Art („Spike hat
  diesen Entwurf eben geändert: Direkt zuteilen: Anna“) – vorher stand dort die alte Fassung und nur der Name.
  **b)** Geht beim Senden nichts durch, hat sich aber etwas geändert (Konflikt, Entwurf geändert oder weg, Platz
  weg), lädt die Matrix nach dem Schließen trotzdem neu (`neuLaden`) – vorher zeigte sie den Entwurf weiter als
  gültig. **c)** Hat ein anderer Planer den Entwurf eben gesendet oder entfernt, heißt es jetzt genau das („Den
  Entwurf gibt es nicht mehr …“, neuer Grund `entwurf-weg` im Senden-Kern) statt „eben geändert“.

### Intern (Dienstplaner)

- **Ablauf-Zeile als gemeinsamer Baustein** (#620, Bauplan E6-1a – für Nutzer unsichtbar): Die Regeln einer Ablaufzeile
  (Uhrzeit mit „Auge“, Vorlauf, Dauer, Notiz, Zuständige, Bezeichnung mit Lied, Linie „Beginn“) liegen jetzt in
  `shared/ct/ablaufZeile.ts`, die Bausteine (Bezeichnung, Zuständige, Beginn-Linie) in `ui/ablauf/AblaufTeile` – vorher
  in der Musik-App (`utils/agendaItemTitle`, `utils/vorlauf`, `components/AgendaRowParts`). Die Musik-App nutzt sie
  unverändert; der Dienstplaner bekommt sie für die Termin-Ansicht (E6-1b) statt eines Nachbaus.
- **Behoben dabei (Musik-App):** Die Uhrzeit im Ablauf war fest auf `Europe/Berlin` gerechnet (`formatBerlinTime`),
  obwohl der Leser die Zeitzone der Gemeinde kennt (#414). Jetzt gilt die Zeitzone der Gemeinde; für die ECG ändert
  sich nichts. `formatBerlinTime` entfällt.

- **Zauberstab-Kern** (#588, Bauplan E5-1 – noch ohne Oberfläche, `shared/dienstplan/zauberstab.ts`): Vorschläge für
  freie Plätze nach der Regel des ChurchTools-Zauberstabs (höchste Punktzahl über −100, Punkte rechnet ChurchTools,
  Kandidaten aus derselben Funktion wie „Wer kann?“; „hat zuvor abgesagt“ zählt hier mit, s. E5-2). Über mehrere Termine zählen die eigenen Vorschläge, von Hand
  gewählte Namen und vorhandene Entwürfe **wie echte Einteilungen mit den Abzügen von ChurchTools selbst** (Alwin,
  16.10.2026: „mitzählen“): selber Tag −250, Monat −3/−2/−1, Abstand −50/−10 (der nähere zählt), „höchstens N× im
  Monat“ erreicht −100; bei Gleichstand zuerst, wer im Lauf seltener dran ist. Laden mit höchstens 4 Abfragen
  gleichzeitig, Fortschritt und Abbrechen; ein Fehler hält den Lauf an. `monateBis` neben `tageBis` in
  `shared/ct/datum.ts`.
- **Gemessen** (16.10.2026, E5-0): Der ChurchTools-Zauberstab arbeitet nur je Termin; die Abzüge für Monat (−3 je
  Dienst im Monat, −2 / −1 daneben) und Abstand (−50 unter 7, −10 unter 14 Tagen) und die Form der Vorlieben in „Wer
  kann?“ (`serviceGroupPreferences.maxPerMonth` …) stehen im Messprotokoll.
- **Kern für die Platzzahl** (#580, `shared/dienstplan/anzahl.ts`) mit derselben Fehler-Zuordnung wie der
  Schreibkern (`lesegrund`, eine Stelle statt zwei). Der ChurchTools-Nachbau der Tests kann jetzt auch die
  Platzzahl (mehr → neue freie Plätze, weniger → leere zuerst weg), und im Planen-Test gibt es nur noch **einen**
  nachgebauten Anschluss statt dreier Kopien.
- **Zurückziehen und Ersetzen im Kern** (#576, Bauplan E4-5-1 – noch ohne Oberfläche): Ein Entwurf kann jetzt auch
  „frei“ als Ziel haben (die Einteilung zurückziehen; beim Senden `decline`) und an einem belegten Platz eine andere
  Person eintragen (ersetzen). Neue Regel `gleicherStand` für beide Stellen – Schild „veraltet“ und Prüfung vor dem
  Schreiben: Hat eine angefragte Person inzwischen zugesagt, ist das eine Änderung; der Entwurf wird nicht gesendet
  (Alwin, 15.10.2026). Bisher zählte eine Zusage derselben Person als „unverändert“. Anzeige-Texte für das neue Ziel
  aus einer Stelle (`zielText`).
- **Gemessen** (15.10.2026, E4-5-0): Ersetzen schickt der bisherigen Person die Push-Mitteilung „Dienstaustragung – Du
  wurdest aus dem Dienst … ausgetragen“ (angefragt wie zugesagt); Zurückziehen schickt nichts; die Platzzahl ändern
  verschickt nichts. Keine Mails.
- **Senden-Kern** (#570, Bauplan E4-4-1 – noch ohne Oberfläche): `shared/dienstplan/senden.ts` macht aus Entwürfen
  echte Einteilungen. Je Eintrag, einer nach dem anderen: Entwurf noch in derselben Fassung? → einteilen mit dem
  Schreibkern (frisch lesen, schreiben, nachlesen; `gesehen` als erwartete Belegung) → **erst danach** den Entwurf
  entfernen. Ergebnis je Eintrag (gesendet, ggf. „Entwurf blieb“; nicht gesendet mit Grund; nicht versucht). Bei
  „abgemeldet“ und vorübergehenden Fehlern wird angehalten, der Rest bleibt Entwurf; nichts wird automatisch
  wiederholt oder verworfen. Echt an der Test-Instanz geprüft (direkt zugeteilt + Gast, danach ausgetragen).
- **Gemessen** (15.10.2026): „Direkt zuteilen“ über die Schnittstelle löst die Push-Mitteilung „Diensteinteilung“
  aus wie eine Anfrage; Austragen durch einen Planer benachrichtigt die Person **nicht**.
- Die ChurchTools-Nachbauten der Tests (`einteilen.testutil.ts`, `entwuerfe.testutil.ts`) nutzen Schreibkern,
  Entwürfe und Senden gemeinsam statt in Kopien.
- **Browser-Anschluss des Schreibkerns** (#573, `dienstplaner/src/dienstPort.ts`): Termin frisch lesen und Platz
  schreiben mit der Sitzung der Seite. Liefert ChurchTools einen Termin ohne Platzliste, gilt das als
  „vorübergehend“, nicht als „Platz weg“. Die Hinweise vor dem Senden nutzen `mapLimit` (keine eigene Kopie).
  Die Demo (`?demo`) spielt jetzt auch das Einteilen nach (neue Platz-ID je Schreiben, wie gemessen).

### Neu (Anmeldungen)

- **Dunkelmodus wie ChurchTools** (Alwin, 14.10.2026). Die Anmeldungen sind hell oder dunkel, je nachdem, was
  in ChurchTools eingestellt ist (gemessen: Klasse `light`/`dark` an `<body>`, unabhängig vom Gerät), und
  schalten mit um. Die Farben sind die von ChurchTools (Tailwind 4: zinc-900 Seite, zinc-800 Karten …).
  Die Formular-Vorschau im Baukasten bleibt in ihrem eigenen Design. Gemeinsamer Baustein für alle Apps:
  `ui/design/thema.ts` und ein eigener Farbblock in `_variables.scss`; die Musik-App und der Dienstplaner
  bleiben, wie sie sind, bis sie umsteigen (`docs/entwicklung/dunkelmodus.md`). Der Erweiterungs-Bau
  schreibt dafür jetzt auch Selektoren mit mehreren Attributen am `html` richtig um.
- **Zahnrad wie in ChurchTools:** Der Knopf „Einstellungen“ zeigt das Zahnrad von „System-Einstellungen“
  (Font Awesome „gear“, solid; CC BY 4.0). Stehen „Einstellungen“ und „Neue Veranstaltung“ beide im Kopf,
  bleiben sie zusammen rechts (vorher schwebte „Einstellungen“ mitten in der Zeile).
- **Formular-Adresse zum Testen:** Neben `https://…` ist auch `http://localhost:<Port>` erlaubt (das Formular auf
  dem eigenen Rechner), bis die eigene Adresse der Gemeinde steht.
- **Karte „Anmeldelink“** (Entwurf `link-kopieren-v2`, Alwin: „B – bitte mit einheitlichen Buttons“): Ist eine
  Veranstaltung freigegeben und die Formular-Adresse eingerichtet, steht oben auf ihrer Seite der Link als Text,
  dazu drei gleiche Knöpfe **Kopieren** (danach kurz „Kopiert“), **Öffnen** (neuer Tab) und **Teilen** (Teilen-Menü
  des Geräts; fehlt, wo der Browser keins hat). Vorher stand der Link nur im Termin-Fenster. Das Kopieren beider
  Stellen läuft über einen gemeinsamen Hook (`useLinkKopieren.ts`).
  **Erst geprüft, dann gezeigt** (Alwin, 15.10.2026): Die Karte fragt wie ein Gast bei ChurchTools nach. Nimmt
  ChurchTools nichts an (z. B. vor A6-2 freigegeben und nicht öffentlich – der Link führte zu „nicht geöffnet“),
  steht statt des Links, was fehlt, und „Jetzt einrichten“ öffnet das Freigeben-Fenster; danach prüft sie neu.
  Fehlt nur der laufende Anmeldezeitraum oder lässt sich gerade nicht prüfen, bleibt der Link mit Hinweis.
- **„Erst einrichten“ mit Nummern:** Die Schritte waren in ChurchTools ohne Zahlen (ChurchTools nimmt Listen
  die Nummern).
- **Demo** (`?demo`) kennt die Gemeinde-Einstellungen (Formular-Adresse, Vorgaben); `?demo=einrichten`
  zeigt den Zustand davor. Seit A6-2 blieb die Demo sonst bei „Erst einrichten“ stehen.
- **Echt anmelden** (A6-2, #548). Gemessen 14.10.2026 an der Test-Instanz (`messung-a6-2026-10-14.md`):
  Familie, Kind allein, Geschwister mit derselben Adresse, dieselbe Person doppelt.
  - **Öffentliches Formular:** Token → Formular-Aufbau (Feldnummern) → Anmeldung, ohne Login. **Variante A**
    (Alwin): Mitglied werden nur die Teilnehmenden; was es einmal je Anmeldung gibt (neues Systemfeld „Angemeldet
    von“, Telefon, Bemerkungen, Betrag, Aufschlüsselung, Auswahl, Extras), steht bei der ersten Person. Antworten
    im Format von ChurchTools (Auswahl als Options-ID, Ankreuzen `1`, Mehrfachauswahl als Text). Passt etwas nicht
    zu ChurchTools, wird nichts geschickt. Schon bekannt → „Fast geschafft, bitte per Mail bestätigen“. Fehler
    einzeln, die Eingaben bleiben. `?probe` = Trockenlauf.
  - **Freigeben** wählt die Leitung (ohne nimmt ChurchTools nichts an), setzt die Vorgaben für neue Personen –
    **flach** (`newPersonStatusId/CampusId/DepartmentId`; `newMember: {…}` meldet 200 und speichert nichts) –,
    ergänzt fehlende Systemfelder und fragt danach wie ein Gast, ob Anmeldungen angenommen werden.
  - **Einstellungen der Gemeinde** (Gruppen-Admins): Vorgaben für neue Personen einmal je Gemeinde, im
    Datenbereich der Erweiterung; ohne Einstellung der Vorschlag. Ein Aussetzer beim Lesen wirft, statt still den
    Vorschlag zu nehmen. Anschluss an den Datenbereich über `modulPortFuer` (`ui/ct/modulPort.ts`, derselbe wie
    beim Dienstplaner; beim Zusammenführen mit E4-3 lagen zwei Fassungen vor – jetzt eine).
  - **Formular auf dem eigenen Webspace jeder Gemeinde** (Alwin, 14.10.2026: „Voraussetzung für diese Extension,
    auf keinen Fall soll unsere Domain da sichtbar werden“). Statt einer festen Adresse (`FORMULAR_ADRESSE`,
    GitHub Pages) trägt ein Gruppen-Admin unter „Einstellungen“ die Adresse der Formular-Seite ein; die
    Erweiterung prüft, ob sie antwortet und in ChurchTools als erlaubte Herkunft steht. Ohne Adresse zeigt die
    Startseite nur „Erst einrichten“, Freigeben ist gesperrt, und es gibt keinen Link. Am Release hängt das
    Formular als `anmeldungen-formular-v….zip`; der Pages-Workflow ist weg. Gemessen: In ChurchTools selbst geht
    es nicht (Erweiterungsseiten und ihre Dateien nur mit Login, kein Recht für nicht angemeldete Besucher,
    Wiki-Dateien mit `Content-Security-Policy: sandbox`).
  - Die Preis-Buchung aus den Antworten steht an EINER Stelle (`buchungAus`) – angezeigter und gespeicherter
    Betrag können nicht auseinanderlaufen. Ein Test zählte die Systemfelder als Literal – jetzt gegen die Liste.

### Intern (Musik-App)

- **Tote Hülle `server/src/utils/mapEvent.ts` entfernt** (für Nutzer unsichtbar): Sie reichte nur
  `mapEventToService` aus `shared/ct/mapEvent.ts` mit der Zeitzone aus `config` weiter, wurde aber seit dem Umzug
  der Regel nach `shared/` (#335) nirgends mehr importiert – auch nicht in Tests. Die Aufrufer
  (`setlistKern`, `ablaufAnlegen`) geben die Zeitzone selbst mit. Die Testfälle TF-ABLAUF-04 und TF-VERF-08
  verweisen unter »Betrifft« jetzt auf `shared/ct/mapEvent.ts`.

## [2.36.0] – 2026-10-15

### Neu

- **Scroll-Modus: Lieder untereinander statt blättern** (#551, Idee vom ChurchTools-Dev-Stammtisch):
  - Unter **Mehr → Während des Spielens → Liedansicht** gibt es **Blättern** (wie bisher) und
    **Scrollen**. Die Wahl gilt nur für dieses Gerät.
  - Beim Scrollen stehen alle Seiten des Ablaufs untereinander, nahtlos und jede so breit wie der
    Bildschirm – quer am iPad eine Seite statt zwei, die Schrift wird dadurch deutlich größer.
  - Es sind dieselben Seiten wie beim Blättern: Anmerkungen und „Notizen von …“ stehen an derselben Stelle.
  - Die Kopfzeile und die Punkte unten zeigen das Lied in der Bildmitte; ein Punkt holt sein Lied nach oben.
  - Ein Tipp aufs Blatt blendet die Leisten aus und wieder ein.
  - Pedal und Pfeile unten scrollen ⅔ Bildschirm weiter; eine gestrichelte Linie zeigt kurz, wo der
    Bildschirm vorher endete.
  - Zum Malen öffnet der Stift die sichtbare Seite einzeln (alle Werkzeuge wie gewohnt); danach geht es
    an derselben Stelle weiter.
- **Pedale:** Die Liedansicht versteht jetzt auch ↓/↑, Bild↓/Bild↑ und die Leertaste (Umschalt+Leertaste
  zurück) – vorher nur ←/→, viele Bluetooth-Pedale taten darum nichts. Gedrückt gehaltene Tasten lösen
  keinen Dauerlauf mehr aus. Gilt fürs Blättern wie fürs Scrollen.

### Hinzugefügt (Dienstplaner)

- **Entwürfe ändern und entfernen** (#564, Bauplan E4-3-3): Einen Entwurf in der Matrix antippen öffnet sein Fach –
  wer, „Eingetragen von Spike, heute 18:42“, „Beim Senden: Anfrage senden | Direkt zuteilen“ (nicht bei Gästen),
  „Andere Person wählen“ (ersetzt ihn, „direkt“ bleibt) und „Entfernen“. Ein Konflikt mit einem anderen Planer
  steht da, mit „So lassen“ oder bewusst „Trotzdem …“.
- **Veraltete Entwürfe** (Alwin: Schild am Platz): Steht in ChurchTools inzwischen etwas anderes als beim
  Eintragen, zeigt die Matrix ChurchTools und darunter ein kleines Schild „Entwurf veraltet“. Antippen sagt, was
  dort jetzt steht, und bietet „Entwurf verwerfen“. Verglichen wird mit derselben Regel wie beim Einteilen – jeder
  Platz trägt dazu seine Belegung aus `belegungAus`.
- **Leiste unten:** „N Entwürfe noch nicht gesendet“ (nur gültige im geladenen Zeitraum, am Handy kurz „N
  Entwürfe · Senden folgt“). Senden selbst kommt mit E4-4.
- **Als Entwurf eintragen** (#561, Bauplan E4-3-2, Entwurf `e4-3-entwurf.html`): Im Fach „Wer kann?“ sind die
  Personen jetzt antippbar – sie stehen danach **als Entwurf** im Plan (blau gestrichelt mit Stift), **noch ohne
  Anfrage**. Darunter „Jemand ohne ChurchTools-Konto“ für einen Gast. Fremde Entwürfe tragen den Namen des
  Planers, Gäste das Schild „Gast“. Hat jemand anderes den Platz eben geändert, steht das da – mit „Entwurf von X
  lassen“ oder „Trotzdem … eintragen“ (Alwin). Fehlt einer Dienstgruppe der Speicher, bietet der Dienstplaner
  „Einrichten“ an (nur wer in ChurchTools Kategorien anlegen darf), sonst sagt er genau, welches Recht fehlt.
  Gesendet wird noch nichts – das kommt mit E4-4.

### Intern

- **Gemeinsame Bausteine statt Kopien** (#561): Der Browser-Anschluss an den Speicher der Erweiterung
  (`ui/ct/modulPort.ts`), das Kürzel aus der Bau-Adresse (`ui/erweiterung/kuerzel.ts`) und der Hinweis-Toast
  (`ui/fenster/Toast.tsx`, `useToast.ts`) standen nur in der Musik-App; jetzt nutzen beide Apps dieselben. Die
  Musik-App reicht sie nur weiter, ihr Verhalten bleibt gleich. `kategorieAusListe` hält die Regel „bei gleichem
  Kürzel die kleinste ID“ für eine schon geladene Liste – ohne sie nachzubauen.
- Die Demo (`?demo`) spielt den Speicher nach (Kategorien, Werte, Rechte des Anlegers) und hat einen Entwurf von
  Spike.

### Behoben

- **Gleiche Kategorie, verschiedene Geräte** (#558): ChurchTools nimmt dasselbe Kürzel für zwei Kategorien an
  (gemessen 14.10.2026). `kategorieSuchen` nahm bisher die erste in der Liste – je nach Antwort hätten zwei
  Geräte in verschiedene Kategorien geschrieben. Jetzt nehmen alle die mit der kleinsten ID. Gilt auch für die
  Einstellungen und Team-Notizen der Musik-App.

### Intern

- **Speicher-Kern für Entwürfe** (#558, Bauplan E4-3, erste Scheibe – noch ohne Oberfläche):
  `shared/dienstplan/entwuerfe.ts`. Noch nicht gesendete Einteilungen liegen im Speicher der Erweiterung,
  **eine Kategorie je Dienstgruppe** (Alwin), ein Wert je Platz (Termin + Dienst + `index`, nie die flüchtige
  Platz-ID) mit Version, „von wem“ und dem, was beim Eintragen in ChurchTools stand. Speichern und Entfernen
  lesen frisch, vergleichen die Version und lesen nach – eine andere Version ist ein Konflikt, nie ein stilles
  Überschreiben; kein Schreibvorgang wird automatisch wiederholt. Doppelte Werte (zwei gleichzeitige
  Anlegen) bekommen einen festen Gewinner. Ein Entwurf ist veraltet, sobald in ChurchTools etwas anderes
  steht – dieselbe Regel wie beim Einteilen (`gleichePerson`). Der Stand der Schublade (fehlt, einrichtbar,
  nur lesen, bereit) kommt aus den Rechten. Echt an der Test-Instanz geprüft (Wegwerf-Kategorie, danach
  gelöscht).
- **`modulSuchen`** meldet ein fehlendes Modul mit dem Namen des Aufrufers statt fest „Die Musik App“ (#558).

## [2.35.1] – 2026-10-14

### Hinzugefügt (Dienstplaner)

- **Zeitraum wählen** (#549, Alwin: „was heißt weitere Termine laden? Macht man das nicht über das + oben?“):
  - Der Datumsbereich in der Terminleiste der Matrix ist ein Knopf mit Menü: **Ab heute** (wie bisher,
    passend zur Fensterbreite), **Dieser Monat**, **Nächster Monat** oder ein **eigener Zeitraum** von–bis.
    Bei einem Monat oder eigenen Zeitraum stehen alle seine Termine in der Matrix; ‹ › springen um einen
    Monat bzw. um die eigene Länge. Das Gerät merkt sich die Wahl.
  - „Weitere Termine laden“ unter der Matrix entfällt: Bei „ab heute“ laden ＋ und › am Ende selbst nach,
    am Handy der letzte Datums-Chip. Kommt nichts dazu (lange Lücke, oder ein Filter auf eine selten
    eingesetzte Gruppe), wird weitergeladen, bis ein Jahr erreicht ist.
  - Nachladen ist jetzt still: Das Bisherige bleibt stehen, statt dass die Seite neu lädt. Ein Fehler
    dabei zeigt einen Fehlerkasten neben der Liste, und „Erneut versuchen“ lädt genau einen Schritt.
    In „Termine“ zeigt der Knopf solange „wird geladen …“.
  - Den Text einer Spanne („18.10. – 08.11.2026“) gab es zweimal, einmal ohne Jahreswechsel. Jetzt
    nutzen beide `spanneText`, und ein einzelner Tag heißt „18.10.2026“ statt „18.10. – 18.10.2026“.

### Behoben (Dienstplaner)

- **Matrix am Computer** (#546, Alwin):
  - „Passend zur Fensterbreite“ ragte heraus, weil der Kopf (Datumskachel + „Mi · 19:00“) die Spalten
    dehnte. Beim Wischen rutschte dann der erste Termin unter die Dienst-Spalte. Jetzt hat die Tabelle
    feste Breiten, und die Uhrzeit bricht in schmalen Spalten um.
  - Die Dienst-Namen klebten am linken Rand, weil eine allgemeinere Tabellen-Regel den Abstand nahm.
  - Nach „＋“ wurde die Terminleiste höher, weil „an Fensterbreite anpassen“ eine eigene Zeile bekam.
    Mit #549 entfällt dieser Knopf: Zurück zu „passend“ geht es über „Ab heute“ im Zeitraum-Menü.

### Geändert (Dienstplaner)

- **Weniger Knopf-Formen** (#541, Alwin am Handy: „zu viele verschiedene Buttons“; Entwurf A aus drei):
  - Statt zweier Reihen Filter-Pillen gibt es einen Knopf **„Filter“** mit Menü: je Abschnitt
    (Veranstaltungen, Gruppen) eine Überschrift und Häkchen. Angehakt heißt „wird gezeigt“. Die Zahl am
    Knopf sagt, wie viel ausgeblendet ist.
  - Die Umschalter (Reiter oben, Matrix | Wer wie oft?, Meine | Alle, S/M/L) sind **verbunden** (eine
    Schiene).
  - Die Status-Schildchen in der Termine-Liste sind schlichter Text statt getönter Pillen.
  - Die Funktion bleibt unverändert, ebenso der Zustand, den das Gerät sich merkt. Die Musik-App behält
    ihre Umschalter: Die neue Bauart `verbunden` am gemeinsamen `Segment` greift nur, wo sie angegeben ist.
  - `FilterChips` entfällt (ersetzt durch `FilterKnopf`).

### Intern

- **Bausteine für den Zeitraum** (#549): `plusTage`, `monatPlus` und `letzterTag` liegen jetzt in
  `shared/ct/datum.ts`. Die Musik-App holt sie von dort (`client/src/utils/monate.ts` und `wochen.ts`
  geben sie nur weiter). Die Regeln des Zeitraums stehen in `shared/dienstplan/zeitraum.ts`. Das
  Aufklapp-Menü (zu bei Tipp daneben oder Escape) ist ein gemeinsamer Hook `useAufklapp` für Filter- und
  Zeitraum-Knopf. Die Demo (`?demo`) beachtet jetzt `from`/`to` wie ChurchTools.
- **Monatsnamen an einer Stelle** (#535): Sie standen viermal von Hand im Code (`shared/ct/datum.ts`,
  `client/src/utils/monate.ts`, `client/src/pages/Agenda.tsx`, `shared/ct/mapEvent.ts`), und
  `kachel()` bildete die Kurzform noch einmal selbst. Jetzt gibt es `MONATE` und daraus abgeleitet
  `MONATE_KURZ` (die ersten drei Buchstaben, bei allen zwölf Monaten gleich) in `shared/ct/datum.ts`,
  alle anderen Stellen nutzen sie. Die Anzeige bleibt gleich: Die neuen Tests über alle zwölf Monate sind
  auch gegen den alten Code grün.

### Behoben

- **Endlosschleife beim ersten Öffnen eines Ablaufs** (#555, kritisch): Hatte jemand für einen Ablauf noch
  keinen „gesehen“-Stand – also bei jedem neuen Gottesdienst beim ersten Öffnen –, speicherte die App den
  Stand immer wieder, solange die Ablauf-Ansicht offen war: rund **6 ChurchTools-Anfragen pro Sekunde** je
  Gerät (gemessen in der Test-Instanz: 280 Anfragen in 45 s). Seit v2.34.1 (#484) in Web-App und
  Erweiterung. Ursache: Nach dem Speichern setzte die App nur die markierten Punkte im Speicher auf
  „gesehen“; Punkte ganz ohne Angabe blieben so – und das galt wieder als „noch nie gesehen“. Jetzt
  bekommt jeder Punkt „gesehen“; ein Test verdrahtet den Ablauf wie die App selbst und zählt: genau ein
  Schreiben.

- **Datumsfelder am iPhone** (#539): Safari gibt Datumsfeldern eine eigene Mindestbreite und mittigen Text –
  im Anmeldeformular ragte das Geburtsdatum dadurch über die Nachbarfelder (Bildschirmfoto von Alwin). In der
  Musik-App betraf es „Abwesenheit eintragen“ (Von/Bis zweispaltig) und den Zeitraum der Statistik. Neuer
  gemeinsamer Baustein `datumsfeld` in `ui/design/_mixins.scss`; die Spalten der Abwesenheit sind jetzt
  `minmax(0, 1fr)`. Weil die Statistik-Felder leer starten, haben sie eine feste Höhe (sonst fiele ein leeres
  Feld am iPhone zusammen). In Chrome in Handygröße nachgemessen, Höhen wie vorher; am iPhone zu bestätigen.
- **Scrollen im Scrollen** (#537, Alwin am Handy): In „Wer kann?“ (Dienstplaner), „Zum Ablauf hinzufügen“
  und „Abschnitte transponieren“ (Musik-App) hatte die Liste eine eigene Scrollfläche im ohnehin scrollenden
  Fenster. Jetzt scrollt nur das Fenster. Die Regel steht am gemeinsamen Baustein `ui/fenster/Sheet.tsx`.

### Neu (Dienstplaner, E4-2)

- **Fach „Wer kann?“** (#533, Entwurf v17): Einen freien Platz in der Matrix antippen, am Computer wie am
  Handy, zeigt die Leute aus der ChurchTools-Gruppe des Dienstes. Oben stehen die, die frei und selten
  dran sind. Bei jeder Person steht „frei“, „abwesend: Grund“ oder „am Tag schon: Dienst“, dazu
  „N× im Monat“; ab 7 Personen gibt es ein Suchfeld. Antippbar sind freie Plätze nur dort, wo man den
  Dienst planen darf oder Admin des Termins ist. Vorerst nur zum Ansehen, Einteilen kommt mit E4-3.
  **Frühere Absagen werden nicht gezeigt und zählen nicht für die Reihenfolge** (Alwin, 14.10.2026):
  ChurchTools unterscheidet über die Schnittstelle nicht zwischen „hat abgesagt“ und „vom Planer
  herausgenommen“, rechnet aber −500 Punkte ab. Den privaten Kommentar einer Abwesenheit zeigt das Fach
  nicht. Geladen wird erst beim Öffnen (`possiblepersons` je Dienst) und zwei Minuten gemerkt.
- Intern: `shared/dienstplan/werKann.ts` (Regeln), `PlanPlatz.index` und `PlanZeile.planbar`,
  `monatName` in `shared/ct/datum.ts`.

### Neu (Dienstplaner, E4-1)

- **Schreibkern zum Einteilen** (#531, noch ohne Oberfläche): `shared/dienstplan/einteilen.ts` bringt einen
  Platz sicher auf eine neue Belegung (Anfrage, Zusage, Gast oder frei). Dafür wird erst frisch gelesen.
  Steht inzwischen jemand anderes da, gibt es einen Konflikt statt eines Überschreibens. Dann wird
  geschrieben, und danach wird nachgelesen: Erfolg ist erst, wer am Platz steht. Gemessen in E4-0:
  Jedes Schreiben vergibt eine neue Platz-ID, deshalb wird der Platz über Dienst und `index` gemerkt.
  Leeren per PUT lehnt ChurchTools ab, Zurückziehen geht über `decline`. Kein Schreibvorgang wird
  automatisch wiederholt. Bei einem vorübergehenden Fehler wird nachgelesen, statt nochmal zu senden.
  Jeder Fehlerfall hat einen eigenen Ausgang. Echt geprüft am Mess-Termin der Test-Instanz.

### Behoben (Dienstplaner)

- **Matrix zeigte halbe Dienstgruppen** (#525, gefunden bei der Prüfung mit drei Rollen in der
  Test-Instanz): Wer eine Dienstgruppe nicht ganz sehen darf, bekommt von ChurchTools daraus nur die
  eigenen Einträge. Die Matrix stellte die übrigen Plätze dann als „nicht vorgesehen“ dar, und bei
  „Wer wie oft?“ fehlten Leute. Jetzt zeigen Matrix, Gruppen-Filter, Kopfzeile und „Wer wie oft?“ nur
  Dienste, die ChurchTools vollständig liefert: Dienstgruppe für alle sichtbar, Recht zum Sehen oder
  Bearbeiten, oder Leitung einer Gruppe des Dienstes (`siehtDienstGanz`, eine Regel). Die eigenen
  Dienste stehen weiter unter Start und Termine. Die Prüfung mit drei Rollen (Admin, Leitung von
  Technik, Mitglied) war sonst ohne Befund.
- „Wer wie oft?“ brach im Reiter Planen bei mittlerer Breite zweizeilig um (#529).

### Geprüft (Dienstplaner, E3)

- **E3 abgeschlossen** (14.10.2026): lesend an der Live-Instanz mit Alwins Konto gegengeprüft, nur GET,
  mit den Regeln des Dienstplaners über die echten Antworten. 18 Termine in 8 Wochen (217 KB, 0,2 s),
  7 Dienstgruppen, 199 Plätze. Kein unbekannter Dienst, Kopfzeile und Zeilen zählen gleich, „Wer wie
  oft?“ zählt jeden besetzten Platz genau einmal. Uhrzeiten stimmen über die Zeitumstellung hinweg.

### Neu (Dienstplaner, E3-5)

- **Die Matrix wird bedienbar** (#523, Entwurf v17): Terminleiste ‹ ＋ Zeitraum ＋ › – „passend zur
  Fensterbreite“ oder fest, mit „an Fensterbreite anpassen“ zurück –, Spaltenbreite S/M/L, Filter nach
  Veranstaltung (aus den Terminnamen, wie in der Termine-Liste) und nach Gruppe, beides im Gerät gemerkt.
  Termine einer anderen als der häufigsten Veranstaltung sind leicht abgesetzt (bei der ECG die
  Gebetsabende), die Kopfzeile ist einheitlich hoch. **„Wer wie oft?“**: Einsätze je Person im sichtbaren
  Zeitraum und in den sichtbaren Gruppen, mit Schnitt. „Abgesagt“ und die Monatsauslastung kommen mit E4
  (aus `possiblepersons`, 2,6 s und 508 KB je Termin – nur bei Bedarf).
- Intern: `FilterChips` (eine Gestaltung für Termine-Liste und Matrix), `geraet.ts` (Merken im Gerät an
  einer Stelle, auch für die Termine-Liste), `useBreite` misst per Callback-Ref – mit `useRef` maß es nie,
  weil der Bereich erst nach dem Laden erscheint (im Browser gefunden).

### Neu (Dienstplaner, E3-4)

- **Planen-Matrix** (#521, Entwurf v17, nur lesen): Termine als Spalten (Füllstand, „N frei“, abgesagt
  blass), Dienstgruppen als aufklappbare Zeilen mit freien Plätzen je Termin – was man plant, ist offen und
  „du planst“ –, darunter je Dienst die Plätze: zugesagt, angefragt, frei, Gast, „Nicht sichtbar“ (Namen
  verbergen). Am Handy eine Datumsleiste und ein Termin. Dieselbe Abfrage wie Start und Termine.
- **Wer planen darf** (gemessen in E0): globales Recht auf die Dienstgruppe **oder** Leitung einer
  ChurchTools-Gruppe des Dienstes **oder** Admin des Termins (`darfDienstPlanen`, eine Regel für Reiter,
  Startseite, Termine und Matrix). Vorher zählte nur das globale Recht – Gruppenleiter sahen „Planen“ nicht.
  Bei der ECG ist jeder Dienst einer Gruppe zugeordnet (live gemessen, nur lesend).

### Neu (Anmeldungen)

- **Öffentliches Formular anzeigen** (A6-1, #542 – erste von fünf Scheiben von A6). Die Seite `formular/` liest
  die Veranstaltung **ohne Login** aus ChurchTools (`/publicgroups/{id}`, `/info`) und zeigt sie mit demselben
  Formular wie der Baukasten. Link wie gehabt `…/#<instanz>/<gruppe>` (`ortAusLink` ist das Gegenstück zu
  `anmeldeLink`, nur Rechnername und Nummer). Abschicken ist noch ein **Probelauf** – echt anmelden kommt in A6-2.
  - Fehlerfälle einzeln: nicht freigegeben (403), nicht gefunden (404), keine Anmeldung hinterlegt, vorübergehend
    (429/5xx/Zeitüberschreitung nach 15 s → „Noch einmal versuchen“), keine Verbindung (Netz weg oder Seite für
    diese Gemeinde nicht freigeschaltet – sieht für den Browser gleich aus). Nimmt ChurchTools gerade keine
    Anmeldungen an (`canSignUp`), steht das oben.
  - **Freigeben macht die Anmeldung für Gäste lesbar** (`visibility: 'public'`, nachgelesen). Gemessen 14.10.:
    Ohne das liefert `/publicgroups` ohne Login 403, auch freigegeben – alle freigegebenen Testgruppen waren
    unsichtbar. Eine Liste aller öffentlichen Gruppen gibt es nicht (404); gefunden wird eine Anmeldung nur über
    ihren Link. Die Regel steht in `setzeStatus`, weil auch „Verwalten“ und „Rückgängig“ darüber freigeben.
  - Die Tests von `formular/` liefen bisher gar nicht mit – jetzt im gemeinsamen Testlauf.

- **Design frei einstellbar** (Entwurf v3, Alwin, 13.10.2026: „Diese Vorlagen sollten nicht so starr sein …
  gefällt mir sehr gut, gerne so umsetzen“). Die sechs Vorlagen sind nur noch **Startpunkte**; danach ist alles
  einzeln änderbar: Aufbau (Kopfband, Bild über alles, zweigeteilt, Karte), Kopfhöhe und Ausrichtung, Logo
  (Gemeindelogo aus ChurchTools – oben in der Mitte oder links daneben – oder keins), Hintergrund (Farbe, Muster
  Punkte/Konfetti/Sterne/Wellen/Raster in eigener Farbe, Titelbild), Haupt-, Seiten-, Formular- und
  Schriftfarbe, Schrift für Überschriften und Text, größere Schrift, Ecken, Schatten, Rahmen, bunte Abschnitte,
  Eingabefelder, Knopf. Die Leiste zeigt, was seit dem Startpunkt geändert ist. Ältere Einstellungen bekommen
  das Fehlende aus ihrer Vorlage; gespeichert wird nur, was abweicht (sonst brauchte die Sicherung zwei Felder).
  - Gemessen: Das Gemeindelogo steht angemeldet in `/config` (`site_logo`), ohne Login nicht; die Bildadresse
    selbst ist öffentlich – die Erweiterung übernimmt sie in die Gestaltung.
  - Ziehen ruckelt nicht mehr: Felder gleiten an ihren Platz, Mitscrollen gleichmäßig.
  - Steht das Logo oben in der Mitte, steht auch der Titel mittig (Alwin, 14.10.2026) – sonst wirkt der Kopf
    schief.
  - Der Name im Baukasten bricht um, statt am Handy abgeschnitten zu werden; Enter speichert wie bisher.
  - Beim Ziehen verschwindet das Feld, an seiner Stelle steht nur „Hier loslassen“ (Alwin, 14.10.2026: „muss
    nicht mehr in grau angezeigt werden“). Ausgeblendet wird erst nach dem Start des Ziehens – während
    `dragstart` bricht Chrome sonst ab; mit echter Maus geprüft (versteckt nach 9 ms, Ablegen 1 s später).
  - **Datumsfeld am iPhone** (Alwin, 14.10.2026, Bildschirmfoto): Das Geburtsdatum ragte rechts über die
    anderen Felder hinaus – Safari gibt Datums- und Zeitfeldern eine eigene Mindestbreite. Gemeinsamer Baustein
    `datumsfeld` in `ui/design/_mixins.scss`, eingesetzt im Anmeldeformular und in den Fenstern der Anmeldungen;
    gleiche Höhe wie die anderen Felder. In Chrome nachgemessen, am iPhone noch zu bestätigen.
  - **Klarere Linien, am Handy kein Ziehen** (Entwurf v6, Alwin 14.10.2026: „mich verwirren die vielen
    gestrichelten Linien“, „die 6 Punkte funktionieren nicht“, „am Handy passieren ungewollte Sachen“):
    - Keine Rahmen mehr um Felder: Maus darüber = hellblau, gewählt = kräftiger blau (immer das
      ChurchTools-Blau, nicht die Farbe des Designs). Gestrichelt ist nur noch die Lücke beim Ziehen.
    - Der Personen-Teil ist grau hinterlegt; im Baukasten steht „wiederholt sich für jedes Kind“.
      „+ Weitere Person“ und das Antwort-Muster sind nicht mehr gestrichelt (auch im öffentlichen Formular).
    - Die 6 Punkte (Griff) sind weg; gezogen wird am ganzen Feld.
    - Pfeile, Kopieren, Entfernen erscheinen **nur am gewählten Feld** (unten im Feld), nicht mehr beim
      Darüberfahren – am Handy blieben sie nach dem Antippen über der Frage hängen. Name und E-Mail lassen sich
      dafür wählen (nur ↑ ↓, „gehört immer dazu“).
    - **Am Handy** (`pointer: coarse`) lässt sich nichts ziehen – Ziehen und Scrollen kamen sich in die Quere.
      Feld antippen, ↑ ↓; ein neuer Baustein landet unter dem gewählten Feld.
    - ⓘ auch an „Kontakt“ (einmal je Anmeldung); das ⓘ hängt am letzten Wort der Überschrift.
  - **Woher kommt was?** (Alwin, 14.10.2026: „nicht ganz klar, was woher kommt und was warum Pflicht ist“;
    Entwurf v5 nach einem verworfenen v4 mit Schlössern und Schildchen). Ein kleines ⓘ an Name, E-Mail, Name
    jeder Person, Geburtsdatum, Datenschutz und an „Wer nimmt teil?“ / „Auswahl und Extras“; antippen zeigt
    den Grund. Im Feld ist der Inhalt `inert` – der Tipp landet bei der Hülle, die das ⓘ an der Stelle sucht
    (im Browser mit echter Maus geprüft). **„Wer meldet sich an?“** und „Geburtsdatum abfragen“ stehen jetzt
    auch oben in der Leiste.
  - Beim Bauen gefunden: Ob die Preise das Geburtsdatum brauchen, stand dreimal im Code – im Feld-Bearbeiten
    ohne den Geschwister-Rabatt. Jetzt eine Stelle (`wozuGeburtsdatum`); ebenso „Wer meldet sich an?“ ändern
    (`mitWer`) für Reiter und Leiste.
  - **Eigenes Logo** (Alwin, 14.10.2026): unter „Logo → Eigenes“ die bisherigen Logos zur Auswahl und „Neues
    hochladen“. Gemessen: ChurchTools kennt je Gruppe nur ein Bild, Anhänge sind nur vorübergehend und ohne
    Bildadresse. Deshalb liegt jedes Logo als Bild einer Hilfsgruppe, die gleich archiviert angelegt wird (Art
    und Team wie die Veranstaltung, also dieselben Rechte). Das Bild ist ohne Login abrufbar, auch archiviert;
    wird die Gruppe gelöscht, ist es weg (404). Die Gruppen tragen eine Kennung und erscheinen weder in der
    Übersicht noch im Archiv. Klappt das Hochladen nicht, wird die halbe Gruppe wieder entfernt. Entfernen nur
    für Gruppen-Admins, mit Warnung; von selbst wird nichts gelöscht, weil Kopien dasselbe Logo nutzen.

- **Feinheiten am Baukasten** (Alwin, 13.10.2026: „wenn du es genauso schaffst zu bauen, bin ich echt happy“).
  - **Alles verschiebbar** – auch Name, E-Mail und Bemerkungen (jeweils in ihrem Bereich). Nur Preisbereich und
    Datenschutz bleiben direkt vor dem Absenden. Das Formular zeigt die Anmeldung in der gespeicherten
    Reihenfolge.
  - **Beim Ziehen öffnet sich eine Lücke** „Hier loslassen“ (wie bei Campflow) statt der blauen Linie.
  - **Mehr Design (wie Jotform):** Schrift (Rund, Mit Serifen, Klassisch, Gut lesbar – nur Systemschriften,
    nichts von Google), eigene Farben für Seite, Formular und Schrift (zurück auf „wie Vorlage“), Breite des
    Formulars. Ein Vorlagenwechsel nimmt die eigenen Farben zurück.
  - **Kopf:** Preis, Plätze und Anmeldeschluss mit Symbol. Gemeindename und Zeichen im Kopf sind weg (Alwin).
    „Titelbild ändern“ steht nur noch im Bild (dort auch „entfernen“), nicht mehr zusätzlich unter „Design“.
  - **Titelbild scharf:** ChurchTools liefert als `imageUrl` ein Vorschaubild mit 150×150 Pixeln – das Bild war
    verzogen und unscharf (Alwin). Jetzt in voller Breite über den Bilddienst (`?w=1600&h=0`, ohne Login
    abrufbar, Seitenverhältnis bleibt; gemessen).
  - **Ziehen** (Alwin: „Lücke springt“, „hakelig“): Die Stelle wird an den Plätzen vom Start des Ziehens
    gerechnet, nicht an den Feldern, die die Lücke gerade verschoben hat – so springt sie nicht mehr hin und her
    (wie SortableJS). Das ganze Feld lässt sich greifen, nicht nur der Griff; am Rand scrollt die Seite mit; ein
    vorhandenes Feld wird beim Ziehen blass (ausblenden bricht das Ziehen in Chrome ab – kurz so ausgeliefert,
    „geht jetzt gar nicht mehr“, mit echter Maus nachgestellt); „ganz unten“ im Kontakt heißt beim Ziehen
    wirklich unter die Bemerkungen.
  - **Leiste:** Gruppen zum Einklappen mit Zahlen („5 von 8 im Formular“), Haken an Bausteinen, die schon
    drin sind, Kacheln heben sich beim Zeigen.
  - **Fragetyp ändern** unten im Feld – solange niemand geantwortet hat. ChurchTools ändert den Typ einer
    Spalte nicht (PATCH antwortet 200 und lässt ihn, gemessen); deshalb neue Spalte statt alter.

- **Formular-Baukasten mit Design und Vorschau** (Bauplan A5) – ein Reiter „Formular“, aufgebaut nach Alwins
  Vorbildern vom 13.10.2026 (Baukasten wie Campflow, Design wie Jotform, Bearbeiten wie Google Forms).
  - **In der Mitte das echte Formular** – dieselbe Darstellung wie für Gäste. Bausteine aus der Leiste rechts
    an die richtige Stelle **ziehen** (eine blaue Linie zeigt, wo sie landen) oder **antippen** (unter das
    gewählte Feld). Felder **direkt im Formular bearbeiten**: Frage, Hilfetext, Antworten, „Pflicht“.
    Verschieben am Griff oder mit den Pfeilen (Handy, Tastatur), kopieren, entfernen. Name und
    Begrüßungstext direkt im Kopf, „Titelbild ändern“ im Bild.
  - **Bausteine:** empfohlene mit fester Bedeutung (Geburtsdatum, Telefon, Anschrift, Notfallkontakt,
    Allergien, Gesundheit, Foto-Erlaubnis, Bemerkungen – je einmal), eigene Fragen (Text, Ja/Nein,
    Ankreuzen, Auswahl, Mehrfachauswahl, Datum, Zahl) und Gestaltung (Überschrift, Hinweistext,
    Trennlinie). Suche, Platzanzeige, ausgeblendete Felder lassen sich zurückholen.
  - **Design** in derselben Leiste: sechs Vorlagen mit Vorschaubild, Farben, Feldstil, Knöpfe,
    Titelbild (Gruppenbild), Gemeindename. Jede Änderung sieht man sofort im Formular. Umschalter
    Computer/Handy und „Vorschau“ zum Ausprobieren mit Musterdaten. Schriften ohne Google (Datenschutz).
  - **Gespeichert wird von selbst** – nach dem Ziehen, beim Verlassen eines Felds, nach einer kurzen
    Pause beim Tippen –, eins nach dem anderen, mit „Rückgängig“; scheitert etwas, steht es oben mit
    „Nochmal“.
  - Die Leiste **„Rückgängig“ schwebt jetzt unten** über der Seite (in der ganzen Erweiterung), statt oben
    Platz zu nehmen – beim Speichern von selbst schob sie sonst jedes Mal das Formular nach unten.
  - **Jedes Feld wird eine Spalte der Mitgliederliste** auf Sicherheitsstufe 3 (Alwin: „nur das Team“).
    Antworten umbenennen behält die Wahl der Personen – auch wenn man umbenennt, bevor die Antworten aus
    ChurchTools geladen sind; **entfernen mit vorhandenen Antworten blendet nur aus** (Alwin) – gemessen:
    Löschen hätte die Antworten still entfernt. Empfohlene Felder werden nur ausgeschaltet.
  - **Einstellungen unsichtbar** (Alwin: der Datenblock in „Infos“ „sieht nicht gut aus“): dort
    steht nur noch ein Satz, die Einstellungen stehen gepackt als unsichtbare Markdown-Zeile darunter
    (gemessen: ChurchTools zeigt sie nicht an). Gepackt ist der Block rund ein Drittel so lang – auch
    große Freizeiten passen (ungepackt 5.532 von 5.000 Zeichen). **Sicherung** in den Beschreibungen
    der Systemfelder; überschreibt jemand die Beschreibung in ChurchTools (der Editor wirft die
    unsichtbare Zeile weg – gemessen), stellt die Erweiterung sie selbst wieder her und behält den
    neuen Text. Ältere Veranstaltungen werden beim Öffnen umgestellt.
  - Termin-Fenster beginnt beim Kalender des gewählten Termins; Admins lesen auf der Startseite
    „Freigeben kannst du als Admin“ (beides aus der A3-Abnahme).

## [2.35.0] – 2026-10-13

### Neu

- **Ablauf direkt in der App anlegen** (Wunsch Alwin, 13.10.2026): Bisher musste man für eine Veranstaltung
  ohne Ablauf erst in ChurchTools einen anlegen. Jetzt stehen kommende Veranstaltungen ohne Ablauf mit
  „Kein Ablauf" in der Terminliste, und „Ablauf anlegen" erzeugt ihn – **aus einer Vorlage**
  (vorausgewählt, die des eigenen Kalenders zuerst), **wie eine frühere Veranstaltung** (meist der letzte
  Sonntag, samt Liedern) oder **leer**. Danach öffnet sich der neue Ablauf. Welche Veranstaltungen
  erscheinen, legt die Verwaltung unter **Termine ohne Ablauf** fest: Kalender und, wenn nötig, ein Wort im
  Namen (bei der ECG liegen Gottesdienst und Gebetsabend im selben Kalender). Ohne Recht „Ablauf
  bearbeiten" sieht man die Termine, aber ohne „Ablauf anlegen". Die App liest vor dem Anlegen nach, ob es
  schon einen Ablauf gibt, und danach, ob er wirklich da ist.

### Geändert

- **Abgeschlossener Ablauf: Öffnen als Knopf oben rechts** (Alwin, 13.10.2026): Statt des großen Kastens
  über dem Ablauf steht beim Bearbeiten oben rechts das offene Schloss („Ablauf öffnen", ohne Rückfrage).
  Will man trotzdem etwas ändern – Punkt antippen, ziehen oder das Plus –, sagt ein Hinweis unten, dass
  der Ablauf abgeschlossen ist und erst wieder geöffnet werden muss.
- **Reiterleiste in den ChurchTools-Erweiterungen schmaler** (#504, Musik-App und Dienstplaner): Im
  Handy-Browser fällt das Polster für den Home-Strich weg (nur noch der echte Abstand des Geräts + 6 px,
  ~60 statt 88 px). Die installierte Musik-App bleibt, wie sie ist. Die Höhe steht jetzt als Token
  `--reiter-polster` an einer Stelle; der Update-Hinweis, der über der Leiste schwebt, rechnet damit statt
  mit einer eigenen Kopie der Formel.

### Behoben

- **Ein leerer Ablauf ließ sich nicht bearbeiten:** Ohne einen einzigen Punkt fehlte oben der Stift – ein
  Ablauf ohne Punkte (etwa „Leer" angelegt) war eine Sackgasse. Der Stift steht jetzt immer da.
- **Verwaltung erst mit geladenen Einstellungen** (beim Bau von „Ablauf anlegen" gefunden, 13.10.2026):
  Öffnete man direkt nach dem Start ein Fenster der Verwaltung, bevor die Einstellungen vom Server da
  waren, zeigte es die Vorgaben („nichts gewählt") – und ein Speichern hätte die echte Einstellung
  überschrieben. Das galt für alle Fenster (Name, Links, Termin-Arten, Gruppen, Rollen). Die Verwaltung
  erscheint jetzt erst, wenn die Einstellungen geladen sind.

### Intern

- **Wächter für CSS-Klassen** (`client/src/cssKlassen.test.ts`): Jede in einer Komponente benutzte Klasse
  eines CSS-Moduls muss in dessen Stildatei stehen – sonst steht das Element still ungestylt da. Anlass:
  Beim Zusammenführen zog die Datumskachel nach `ui/bedienung/DatumKachel` um, die neue Zeile „Kein
  Ablauf" nutzte noch die alten Klassen (vor dem Release gefunden; die Kachel hat jetzt `gedimmt`). Dabei
  zwei alte Reste entfernt: `feld.form` (gab es nie) und `styles.verse` (seit dem Redesign weg).

### Neu (Dienstplaner, E3-3)

- **Startseite** (#518, Entwurf v17): „Als Nächstes“ mit deinem Dienst, dem Team (fünf Namen, dann „und N
  weitere“; „Namen verbergen“ wird beachtet), den Liedern aus dem Ablauf, dem Ende und dem Knopf zur
  Musik-App, wenn sie installiert ist; „Für dich offen“ (deine Anfragen, mit Warnung bei Abwesenheit);
  „Deine nächsten Dienste“ (→ Termine, Meine); Abwesenheiten (Anzahl); für Planer freie Plätze je
  Dienstgruppe in den nächsten 6 Wochen. Start und Termine laden dieselbe Liste einmal. Was nicht lesbar
  ist (Ablauf, Abwesenheiten), fehlt – statt „kein Ablauf“ oder „nichts eingetragen“ zu behaupten.
  Die Gruppenkarte aus E2 entfällt (nicht im Entwurf).

### Neu (Dienstplaner, E3-2)

- **Termine** (#511, Entwurf v17): Liste nach Monaten mit „Meine | Alle“ (Vorgabe Meine), Filter nach
  Veranstaltung – jeder Terminname, der mindestens zweimal vorkommt, wird ein Filter, einzelne fallen unter
  „Weitere“ (nichts fest eingebaut). Plaketten mit den eigenen Diensten (zugesagt/angefragt), „abgesagt“;
  Planer sehen „N frei“ ihrer Dienstgruppen oder einen Haken, wenn alles besetzt ist. Geladen wird in
  Schritten von 8 Wochen („Weitere Termine laden“), beim Wechseln der Reiter nicht neu. Die Wahl bleibt im
  Gerät gemerkt.

### Intern (E3-2)

- **Eine Zeitrechnung:** `ortszeitAus`/`utcAus` liegen jetzt in `shared/ct/zeit.ts`, `tagAusIso` rechnet
  darüber (vorher eigene Formatierer in `zeit.ts` und `shared/anmeldung/termin.ts`, dort ohne die Regel
  „ohne Zeitzone nicht umrechnen“). `termin.ts` leitet weiter.
- Neu geteilt: `shared/ct/datum.ts` (Wochentag, Kachel, Monat – auch für die Anmeldungen),
  `shared/ct/dienste.ts` (`/services` mit Dienstgruppe und Gruppen), `shared/dienstplan/termine.ts` (die
  Regeln der Liste) und `ui/bedienung/DatumKachel` – die Kachel der Terminliste der Musik-App, die sie jetzt
  ebenfalls nutzt (CSS unverändert).

### Neu (Anmeldungen)

- **Preise, „Probe rechnen“ und Bezahlung** (#507, Bauplan A4).
  - **Karte „Preise“** auf der Seite einer Veranstaltung: Grundpreis (fest oder nach Auswahl, z. B. Zimmer
    mit Kontingent), nach Alter, Rabatte und Zuschläge (immer, Frühbucher, ab dem n-ten Kind), Extras zum
    Ankreuzen. Ein Fenster je Baustein; Beträge mit Komma („12,50“). Was nicht stimmt (`pruefeRegeln`),
    steht im Fenster und wird nicht gespeichert.
  - **„Probe rechnen“:** eine Beispiel-Anmeldung durch dieselbe Rechnung wie im Formular
    (`berechnePreis`), für alle, die die Veranstaltung sehen. Gespeichert wird nichts.
  - **Preise ändern, wenn es schon Anmeldungen gibt**, ist erlaubt (Alwin, 13.10.2026). Das Fenster
    nennt die Zahl der Anmeldungen und sagt, dass ihr Betrag bleibt.
  - **Geburtsdatum** unter „Wer meldet sich an?“ ein- und ausschalten. Gibt es Preise nach Alter oder
    einen Geschwister-Rabatt ohne Geburtsdatum, warnen Karte und Fenster.
  - **Karte „Bezahlung“:** Kontoinhaber, IBAN (Prüfziffer wird geprüft), BIC freiwillig,
    Zahlungsfrist, Verwendungszweck mit `[Nachname]`. Neue Veranstaltungen bekommen ihren Namen in den
    Verwendungszweck. Die Angaben sind öffentlich lesbar (das Formular braucht sie), deshalb nur das
    Gemeindekonto eintragen. Freigeben weist darauf hin, wenn es Preise, aber kein Konto gibt.
  - Einstellungsformat: `bezahlung` mit Standardwert, ältere Veranstaltungen bleiben lesbar.

- **Veranstaltungen verwalten, mit „Rückgängig“** (#507, Alwin 13.10.2026: „alles muss möglich sein …
  immer mit Warnungen und Rückgängig-Knöpfen“).
  - **„Verwalten“** auf der Seite einer Veranstaltung: umbenennen, Freigabe zurücknehmen, in ein anderes
    Team verschieben, löschen. Jede Aktion sagt vorher, was passiert (auch wie viele Anmeldungen
    betroffen sind).
  - **Löschen schiebt ins Archiv** (Alwin: „erst Archiv“). Unter „Gelöschte Veranstaltungen (Archiv)“
    auf der Startseite lässt sich alles wiederherstellen; es kommt als Entwurf zurück. **Endgültig
    löschen** nur aus dem Archiv, nur für Gruppen-Admins und erst, wenn man den Namen eintippt.
  - **Leiste „Rückgängig“** nach jeder Änderung, auch nach dem Speichern eines Fensters (Termin,
    Anmeldung, Preise, Bezahlung …): Sie schreibt den Stand von vorher zurück (`wiederherstellen`,
    eine Stelle für alle Fenster). Ein im Kalender neu angelegter Termin bleibt dabei bestehen.
  - **Der Verwendungszweck folgt dem Namen:** Steht der alte Name darin, ersetzen Umbenennen und
    „wie eine frühere“ ihn durch den neuen („Freizeit 2027 [Nachname]“ statt „Freizeit 2026 …“). Beim
    Durchklicken in der Test-Instanz gefunden, ebenso: „Rückgängig“ wurde nach dem Neuladen der
    Übersicht erneut angeboten, und das zweite „Endgültig löschen“ hintereinander blieb auf
    „Wird gelöscht …“ stehen – beides behoben, je mit Test.
  - **Rechte, gemessen:** Umbenennen, Status und Archiv darf, wer einrichten darf. Verschieben und
    endgültig Löschen erlaubt ChurchTools nur Gruppen-Admins; für alle anderen sind die Knöpfe gesperrt,
    mit Grund.

### Behoben (Anmeldungen)

- **Zu lange Einstellungen meldeten „ChurchTools antwortet gerade nicht“** (beim Bau von A4 gefunden).
  Sprengen die Einstellungen die 5.000 Zeichen der Gruppen-Beschreibung, sagt die Seite jetzt genau das;
  eine zu lange Einzelangabe hat eine eigene Meldung. Beides wird nicht gespeichert.
- **„kostenlos“ in der Liste, obwohl Extras oder Altersstufen etwas kosten:** `preisKurz` sagt
  „kostenlos“ nur noch, wenn wirklich nichts kostet (`kannEtwasKosten`), sonst „Preis je nach Angaben“.
  Eine Auswahl zeigt immer „p. P.“.

## [2.34.2] – 2026-10-13

### Neu (Dienstplaner)

- **Grundgerüst des Dienstplaners** (#495, Bauplan E2): neue ChurchTools-Erweiterung `dienstplaner/` (Kürzel
  `dienstplaner`). Sie zeigt, wer angemeldet ist, die Gemeinde, die eigenen Gruppen mit Leitung/Mitglied
  und welche Dienstgruppen man laut ChurchTools-Recht „Dienste einer Dienstgruppe bearbeiten“ plant.
  Scheitert das Laden vorübergehend, gibt es „Erneut versuchen“; abgemeldet ist ein eigener Zweig. Demo
  ohne ChurchTools nur im Dev-Build (`?demo`, `?demo=mitglied`, `?demo=fehler`). Eigener Release-Weg:
  Tag `dienstplan-v*` über die neue gemeinsame Vorlage `erweiterung-release.yml` (`make_latest: false`
  fest darin). Für die Musik-App und die Anmeldungen ändert sich nichts.

- **Reiter Start · Termine · Planen · Abwesenheiten** (#502, E3-1, wie im Entwurf v17): am Computer oben
  neben dem Namen, am Handy unten als Leiste wie in der Musik-App. „Planen“ nur mit Planer-Recht (vorerst
  das globale; Gruppenleitung und Termin-Admin folgen), der Gruß nur auf Start. Der Reiter steht in der
  Adresse (`#/termine`), Neuladen und Zurück funktionieren. Termine, Planen und Abwesenheiten zeigen noch
  einen Platzhalter.

### Intern (Dienstplaner)

- **Geteilt statt nachgebaut** (#502): Die untere Leiste der Musik-App ist jetzt `ui/bedienung/ReiterLeiste`
  (die `TabBar` füllt sie mit ihren Reitern, Hochscrollen und Einführungs-Ziel; die Leiste ist jetzt ein
  `<nav>` mit `aria-pressed`). `ui/bedienung/useMedienAbfrage` ersetzt zwei handgeschriebene
  `matchMedia`-Muster (Notizen-Editor, Design „System“). Gebautes CSS der Musik-App (PWA und Erweiterung)
  mit `main` verglichen: gleich bis auf Hash-Kürzel. Neu getestet: das Einführungs-Ziel der Leiste und
  „Design System folgt dem dunklen System“ (beides vorher ohne Test).

- **Geteilt statt nachgebaut** (Dienstplaner E2): `ui/ct/ich.ts` (wer angemeldet ist, Gemeinde, Gruppen –
  wirft auch, wenn ChurchTools die Gruppen ohne Liste liefert, statt „keine Gruppen“ zu zeigen),
  `ui/ct/fehlerMeldung.ts` (was bei Fehlern gesagt wird) und `ui/erweiterung/ErweiterungsSeite.tsx`
  (Rahmen: Kopf, Laden, Fehler, Version).
- `shared/ct/rechte.ts`: `idsAusRecht` (Rechte in Listenform, mit der `Number(null)`-Falle) und
  `rechteAntwortPruefen` (leere Antwort = Aussetzer) herausgezogen; `parseSongEditRight` und `rechteAus`
  nutzen sie, der Dienstplaner auch (`shared/ct/dienstRechte.ts`, `shared/ct/dienstgruppen.ts`).
- Staging baut `feat/dienstplaner-**` und `fix/dienstplaner-**` nicht (sie überschrieben sonst das
  `:staging` der Musik-App).

### Intern (Anmeldungen)

- **Die Anmeldungen nutzen die gemeinsamen Bausteine** (#498): Fehlertexte (`ui/ct/fehlerMeldung.ts`, nur
  `NichtUebernommen` bleibt eigener Sonderfall), wer angemeldet ist (`ui/ct/ich.ts`) und der Seitenrahmen
  (`ErweiterungsSeite`, `ErweiterungsRahmen`, `FehlerKasten` – neu mit Platz für einen Knopf neben dem
  Gruß und einen Hinweis unter dem Kopf). `anmeldungen/src/App.module.scss` ist weg, die Regeln stehen nur
  noch in `ui/erweiterung/`. Einzige sichtbare Änderung: Liefert ChurchTools die Gruppen ohne Liste, steht
  „antwortet gerade nicht“ mit „Erneut versuchen“ da statt still „keine Gruppen“. Neu getestet: der
  Ladefehler der Veranstaltungsseite und das Datum neben dem Gruß.

### Behoben

- **Erweiterung: Ein Aussetzer von ChurchTools meldet nicht mehr ab** (#491): Lieferte ChurchTools bei
  „Wer bin ich?" etwas Unlesbares (etwa eine Wartungsseite), zeigte die Musik-App in ChurchTools
  „nicht angemeldet", und Anmerkungen wurden bis zum Neuladen nur noch auf dem Gerät gespeichert. Jetzt
  gilt das als vorübergehend: Die App bietet „Erneut versuchen" an, der Abgleich läuft weiter.
- **Antwortet ChurchTools nicht, sagt die App das jetzt auch** (#489): Lief eine Anfrage an ChurchTools in
  die Zeitgrenze, meldete die Web-App beim Laden, Speichern und Anmelden „Interner Serverfehler" (und
  schrieb einen Stacktrace ins Log). Jetzt kommt überall „ChurchTools antwortet gerade nicht. Bitte
  später erneut versuchen." – wie in der Erweiterung. Ursache: Der Server sprach ChurchTools an neun
  Stellen mit eigenem `fetch` an, und nur der Datei-Download übersetzte die Zeitüberschreitung. Jetzt
  läuft alles über **eine** Funktion (`ctFetch`), die Zeitgrenze, Drosselung (429) und
  Zeitüberschreitung regelt.
- **Liedtext-Index hört bei einer Zeitüberschreitung auf** (gefunden bei #489): Lief ein Datei-Download
  beim Bau des Index in die Zeitgrenze, erkannte der Lauf das nicht als „ChurchTools kann gerade nicht"
  und schickte weiter Anfragen. Jetzt bricht er ab wie bei einer Drosselung.
- **Einstellungen aus der `.env` kamen nicht im Container an** (beim Doku-Abgleich gefunden, 12.10.2026):
  Die Compose-Vorlagen reichten `ERWEITERUNG_KUERZEL` und `ABLAGE_UMZUG` gar nicht durch, die
  Basis-Vorlage `deploy/docker-compose.yml` auch `COOKIE_SECURE` nicht – obwohl `.env.example` und die
  Doku genau das empfahlen. Wer dort `COOKIE_SECURE=true` gesetzt hatte, bekam trotzdem ein Cookie
  ohne „Secure" (das Log warnte). Alle drei Vorlagen reichen die Variablen jetzt mit denselben
  Standardwerten durch, die der Server annimmt. **Wer eine ältere Kopie der Compose-Datei nutzt**, ergänzt
  die Zeilen unter `environment:` (UPDATE.md).

### Intern

- **Abfrage-Schlüssel an einer Stelle** (#492): Die Schlüssel des Zwischenspeichers standen rund 70-mal
  von Hand im Code; ein Tippfehler beim Erneuern wäre still geblieben. `useSongChart` baute seinen
  Schlüssel selbst, obwohl `chartQueryKey` genau dafür angelegt war. Jetzt stehen alle mehrfach
  genutzten Schlüssel in `hooks/abfrageSchluessel.ts`, die engeren bauen auf den weiteren auf, und Ablauf
  und Liedblatt haben je eine `queryOptions`-Fabrik für Anzeige, Vorladen und Offline-Vorrat. Namen
  unverändert – der gespeicherte Zwischenspeicher bleibt gültig.
- **Text-Anmerkungen haben nur noch einen Typ** (#490): `PageTextObj` war eine Kopie von `AnnotationText`.
  Ein neues Formatfeld wäre gezeichnet und lokal gespeichert, beim Sync vom Server aber abgeschnitten
  worden (das Muster von #115). Jetzt ist `PageTextObj` ein Alias, `TextAlign`/`TextStyle` sind daraus
  abgeleitet; das ungenutzte Feld `author` entfiel. Das `_text`-Suffix der Speicherschlüssel bilden und
  entfernen jetzt nur noch `textSchluessel`/`ohneTextSuffix` – vorher von Hand an über zehn Stellen.
  `usePageDraw` liest die Texte über `readPageTexts` statt zweimal mit eigenem Code. Gespeichertes
  Format unverändert.
- **Alte Schreibfunktionen der Volume-Ablage entfernt:** `putAnnotation`, `deleteAnnotation`,
  `putSettings` und `markSeenSetlist` (samt Konto-Obergrenzen #139/#195) wurden seit dem Umzug nach
  ChurchTools (v2.33.0) nicht mehr aufgerufen, nur noch von Tests. Die Dienste lesen jetzt nur noch den
  Altbestand für den Umzug und löschen ihn danach; Tests legen Altdaten über `testHilfen/altbestand.ts` an.

### Doku

- Betriebs-Doku an den Stand angeglichen: DEPLOYMENT.md beschreibt die Prod-Vorlage (fertiges Image, nur
  hinter einem Reverse Proxy) statt eines Baus aus dem Quellcode; „Nicht angemeldet" liegt an
  `COOKIE_SECURE=true` bei HTTP, nicht an HTTP an sich; Anmerkungen liegen in ChurchTools, nicht auf dem
  Volume; Testkonzept, README (Ablauf bearbeiten, Funktionen der Erweiterung), CLAUDE.md und
  Konfigurationsmanagement nachgezogen.

### Neu (Anmeldungen)

- **Veranstaltungen anlegen und einrichten** (#486, Bauplan A3 – der erste Schritt, der in ChurchTools
  schreibt). Eigene Gruppenart „Anmeldung“; Veranstaltungen ohne Anmeldung bleiben, wie sie sind.
  - **„Neue Veranstaltung“** für Leitung, Co-Leitung und Organisatoren eines Teams (nach den Rechten, die
    ChurchTools meldet): Vorlage (einfaches Event, Kinder-Event, Freizeit) oder **„wie eine frühere“** –
    die Kopie bekommt die neuen Feldnummern, ihr Datum wird geleert. Angelegt wird ein Entwurf unter dem
    Team, mit den Feldern Betrag, Aufschlüsselung, Auswahl, Extras, Bezahlt, Bezahlt am.
  - **Seite einer Veranstaltung** mit Termin, Anmeldung (Zeitraum, Plätze, Warteliste, freie Plätze
    zeigen), „Wer meldet sich an?“, Löschfrist – und **Freigeben**. Wer nicht einrichten darf, sieht alles
    ohne „Bearbeiten“.
  - **Termin immer aus dem Kalender:** vorhandenen wählen oder neu anlegen (nur in Kalendern, in die man
    schreiben darf). Neue Termine bekommen den Link zur Anmeldung; vorhandene bleiben unangetastet (ChurchTools
    ersetzt beim Ändern den ganzen Termin), dort gibt es „Link zur Anmeldung kopieren“. Datum und Ort werden
    kopiert, nicht verknüpft.
  - **Jeder Schreibschritt wird nachgelesen;** übernimmt ChurchTools etwas nicht, sagt die Seite genau
    das, statt „gespeichert“ zu melden.
  - Einrichtung in ChurchTools (Gruppenart, Anlegen, Rechte in den Veranstaltungen, Kalender) Schritt für
    Schritt in `docs/betrieb/ANMELDUNGEN.md`.

### Behoben (Anmeldungen)

- **Ältere Einstellungen bleiben lesbar:** Neue Angaben im Einstellungsformat (`loeschfristMonate`,
  `termin`) haben Standardwerte – sonst wären Veranstaltungen, die vorher angelegt wurden, als „unlesbar“
  aus der Liste gefallen (an der Test-Instanz beim Bauen aufgefallen).
- **Veranstaltungen, in denen man selbst Mitglied ist, stehen nicht mehr unter „Deine Gruppen“**
  (ChurchTools liefert sie dort mit, gemessen).
- **Die Erweiterungen lassen sich wieder scrollen, Anmeldungen und Dienstplaner** (Abnahme A3, 13.10.2026:
  am Handy ging es nicht; der Fehler steckt seit dem Grundgerüst drin). `#root { overflow-y: auto }` in
  den `main.scss` verlor gegen die Grundregel `.ct-extension #root { overflow: hidden }`, weil Klasse + ID
  schwerer wiegt. Alles unterhalb des Fensterrands war abgeschnitten. Jetzt scrollt der gemeinsame
  Seitenrahmen (`ui/erweiterung`, `.rolle`). `#root` bleibt der feste Rahmen, deshalb wandern die Fenster
  beim Scrollen nicht mit (im Browser gemessen).
- **Link zur Anmeldung als Text:** Bei einem vorhandenen Termin steht der Link jetzt in voller Länge da,
  darunter „Link kopieren“. Lässt der Browser das Kopieren nicht zu, ist der Link markiert und es gibt
  einen Hinweis.

## [2.34.1] – 2026-10-12

### Geändert

- **Schildchen „neu"/„geändert" verschwinden mit dem Hinweis** (Alwin, 12.10.2026: „nur ein kurzer Hinweis
  und fertig"): Sie stehen nur noch die etwa 6 Sekunden, die auch der Hinweis unten steht, statt bis man
  den Termin verlässt. Hinweis und Schildchen zeigen dabei nur, was diese eine Aktualisierung gebracht
  hat – kommt eine weitere Änderung, trägt nur der neu betroffene Punkt ein Schildchen.

### Behoben

- **Derselbe Hinweis kam nach einem Neuladen noch einmal** (12.10.2026): Die App zeigte ihren
  gespeicherten Ablauf samt der alten Markierungen, solange er als frisch galt (30 s) – in der
  Erweiterung schon nach einem kurzen Wechsel der ChurchTools-Seite. Nach dem Gesehen-Merken sind die
  Markierungen jetzt auch im Speicher weg. Gemerkt wird erst, wenn die Ablauf-Ansicht wirklich steht
  (sie wird nachgeladen; die Daten kamen sonst vorher an und galten als gesehen, bevor sie zu sehen
  waren).

### Neu (Anmeldungen)

- **Startseite der Anmeldungen: Veranstaltungen der eigenen Gruppen** (#480, Bauplan A2 – nur lesen).
  Eine Veranstaltung ist eine **Untergruppe der Gruppe, die sie anbietet** (entschieden 12.10.2026); die
  Rechte regelt damit ChurchTools („Berechtigung für die Untergruppen“, Anleitung in
  `docs/betrieb/ANMELDUNGEN.md`). Wie im Entwurf:
  - **Braucht deine Aufmerksamkeit:** Entwurf wartet auf Freigabe, Plätze frei bei Warteliste
    („Wer rückt nach?“), offene Zahlungen (nur für die Leitung), Einstellungen nicht lesbar.
  - **Veranstaltungen:** _Anstehend · Entwürfe · Vorbei_ mit Zähler, Gruppen-Filter, Monatsüberschriften;
    je Zeile Datum, Gruppe, Preis, Stand der Anmeldung, Anmeldeschluss, Belegung, Link zur Gruppe.
  - **Deine Gruppen:** Leitung/Mitglied, Anzahl; „Untergruppen für dich nicht freigegeben“ statt einer
    falschen leeren Liste, wenn ChurchTools sie verbirgt.
  - Datum und Ort stehen als Kopie in den öffentlichen Einstellungen (`termin`) – der Termin wird bewusst
    nicht verknüpft (A0).
  - Geprüft gegen die Test-Instanz mit dem echten Code: 7 Abfragen für die ganze Übersicht.

- `ctAlleSeiten` (`ui/ct/verbindung.ts`): ChurchTools-Listen über alle Seiten – `members` und `groups`
  liefern sonst nur 10 Einträge (gemessen). Mehr als erlaubt → Fehler statt still abgeschnitten. Die
  Liederliste der Musik-App nutzt es jetzt auch (bisher eigene Schleife, ohne Test – jetzt mit).

## [2.34.0] – 2026-10-12

### Geändert

- **Ablauf-Änderungen ohne Animation** (Alwin, 12.10.2026): Statt aufleuchtender Punkte und zerfallender
  Zeilen erscheint unten ein dunkler Hinweis „Ablauf aktualisiert · 1 neu · 2 geändert", darunter jeder
  entfernte Punkt durchgestrichen; er verschwindet nach etwa 6 Sekunden von selbst. Neue und geänderte
  Punkte tragen ein Schildchen „neu"/„geändert", solange man im Termin ist. Das Zerfallen fotografierte
  die ganze Seite ab (`html2canvas`) – in der ChurchTools-Erweiterung ist das die komplette
  ChurchTools-Seite, die dabei hängen blieb. Die direkte Abhängigkeit `html2canvas` ist entfallen (jsPDF
  bringt es weiter als eigenen Teil mit, der nur für `doc.html()` geladen würde – die App ruft das nicht
  auf).
- **„Gesehen" gilt nach dem Anzeigen, nicht erst beim Verlassen** (12.10.2026): In der Erweiterung
  verlässt man meist die ganze ChurchTools-Seite – dann wurde nichts gemerkt, und dieselben Änderungen
  kamen beim nächsten Öffnen wieder. Gemerkt wird jetzt, sobald der frisch geholte Ablauf mit
  Änderungen angezeigt wurde (und nur dann – in der Erweiterung ist jedes Merken ein Schreiben).
- **Hinweise unten hängen jetzt an der Seite, nicht am Inhalt** (12.10.2026): Mitten im Inhalt gezeichnet,
  saß ein Hinweis oben statt unten – der Bereich „Zum Aktualisieren nach unten ziehen" verschiebt per
  `transform`. `Toast` hängt deshalb wie die Einführung per Portal an `body`.

### Neu

- **Rückgängig nach Löschen und Verschieben** (Alwin, 12.10.2026): Im Bearbeiten-Modus steht danach unten
  „„Titel" gelöscht · Rückgängig" bzw. „… verschoben · Rückgängig", etwa 8 Sekunden lang. Ein gelöschter
  Punkt kommt an seine Stelle zurück – mit Dauer, Notiz, Zuständigen, Dienstgruppen-Notizen und Vorlauf
  (gemessen an der Test-Instanz); er hat danach eine neue ID. Eine in ChurchTools ausgeblendete Uhrzeit
  kommt nicht zurück, die Schnittstelle kennt das Feld nicht.

### Behoben

- **Seitenwechsel im Liedblatt: Text-Anmerkungen kamen einen Frame zu spät** (12.10.2026, Fehlerklasse
  #113): `usePageDraw` merkte sich den vorigen Seitenschlüssel in einem Ref und lud die Texte der neuen
  Seite noch während des Renderns. Rendert React zweimal (StrictMode im Entwicklungs-Build,
  unterbrochenes Rendern), war der Ref nach dem ersten Durchlauf schon umgestellt – das Laden ging
  verloren, die Seite stand einen Frame ohne Texte da. Jetzt liegt der Schlüssel im Zustand; ein Test
  unter StrictMode misst den ersten übernommenen Frame. Projektweit nach demselben Muster gesucht:
  sonst nur `AgendaFullView` (dort mit dem Ablauf-Umbau behoben).
- **Bearbeiten löschte die Notizen je Dienstgruppe:** ChurchTools leert sie bei einem Ändern ohne dieses
  Feld (gemessen 12.10.2026) – die App schickte es nicht mit. Gab es seit dem Bearbeiten-Dialog.
- **Löschen eines Vorlauf-Punkts schob den Gottesdienst in den Vorlauf:** ChurchTools zieht die Grenze
  „Beginn" beim Löschen nicht mit (gemessen 12.10.2026); der erste Punkt des Gottesdienstes rutschte samt
  Uhrzeiten davor. Die App rückt die Grenze jetzt selbst nach.

### Intern

- **Anmeldungen, erster Baustein: die Preisberechnung** (#474, Bauplan Anmeldungen A1 Teil 1). Neue App
  im Repo (Jotform-Ersatz für alle Gemeinden); hier zunächst nur die Regel ohne Oberfläche:
  `shared/anmeldung/preis.ts` rechnet Grundpreis (fest oder nach Auswahl mit Kontingent) → Alter →
  Rabatte/Zuschläge (immer, Frühbucher, ab dem n-ten Kind) → Extras, **in Cent**, und prüft die Regeln
  (`pruefeRegeln`). Formular, Erweiterung und Druckliste nutzen später genau diese eine Rechnung.
  21 Tests mit von Hand nachgerechneten Beträgen aus dem Entwurf; jede der sieben Rechenregeln einzeln
  gegengeprüft (eine Lücke dabei gefunden und mit einem Test geschlossen). Die Tests laufen im
  Client-Testlauf mit, wie die von `ui/`. Für die Musik-App ändert sich nichts.
- **Anmeldungen, zweiter Baustein: das Formular-Modell** (#474, A1 Teil 2): `shared/anmeldung/formular.ts`
  mit Feldern und Baukasten-Typen, Pflichtprüfung, Alter am ersten Tag, Zuordnung zu ChurchTools
  (Gruppen- oder Personenfeld) nach den Messungen an der Test-Instanz – „Mehrere Antworten“ als Text,
  weil ChurchTools bei der Anmeldung ohne Login nur einen Wert annimmt; Betrag als Text, weil Zahlen in
  Mails als „180.8“ erscheinen – und die öffentlichen Einstellungen als geprüftes JSON in der
  Gruppen-Beschreibung (höchstens 5.000 Zeichen, sonst Fehlermeldung statt Abschneiden). 23 Tests, acht
  Regeln einzeln gegengeprüft.
- **ChurchTools-Verbindung und Erweiterungs-Bau für alle Apps im Repo** (#474): Damit die Anmeldungen sie
  nicht nachbauen, liegen die Verbindung einer Erweiterung zu ChurchTools (Fehler-Übersetzung, Bremse,
  CSRF, Zeitgrenzen) jetzt in `ui/ct/verbindung.ts` und der Erweiterungs-Bau (`cssBereich`,
  `kopfInDenInhalt`) in `ui/erweiterung/`; das Packen (`scripts/paket-erweiterung.mjs`) liest das Kürzel
  aus dem gebauten `index.html`. Die Musik-App stellt die Verbindung in `ctRuntime.ts` ein (Meldung bei
  fehlendem Recht, „nicht erreichbar"), für sie ändert sich nichts. Das Attribut für Elemente außerhalb
  von `#root` heißt jetzt `data-gemeinde-app` und steht nur noch an einer Stelle (`BEREICH_ATTRIBUT`).
  Neue Tests für die Einstellung, fünf Gegenproben.
- **Anmeldungen: Grundgerüst** (#474, A1 Teil 3). Zwei neue Bereiche im Repo, für die Musik-App ändert
  sich nichts:
  - `anmeldungen/` – die ChurchTools-Erweiterung (Kürzel `anmeldungen`). Sie zeigt bisher, wer angemeldet
    ist, die Gemeinde und die eigenen Gruppen mit „Leitung"/„Mitglied" (gemessen an der Test-Instanz:
    Name aus `group.title`, Leitung aus `GET /api/group/roles` → `isLeader`; ohne Admin-Rechte lesbar).
    Sind Person oder Gruppen nicht lesbar, sagt sie es und bietet „Erneut versuchen" – statt „keine
    Gruppen" zu behaupten. Ansehen ohne ChurchTools: `npm run dev -w anmeldungen`, `…/?demo`.
  - `formular/` – Platzhalter des öffentlichen Formulars (statische Seite für GitHub Pages).
  - Eigener Release-Weg: Tag `anmeldung-v*` → ZIP am Release, **nie „latest"**; Formular-Veröffentlichung
    vorerst nur von Hand. Anleitung: `docs/betrieb/ANMELDUNGEN.md`.
  - Geteilt statt kopiert: die Gruppen-Regel (`meineGruppen` in `shared/ct/gruppen.ts`), der Gemeindename
    (`shared/ct/info.ts`, nutzt jetzt auch die Musik-App), die Grundregeln der Stile
    (`ui/design/_grundregeln.scss`, aus der `main.scss` der Musik-App – gebautes CSS Regel für Regel
    unverändert) und der Erweiterungs-Bau (`ui/erweiterung/viteErweiterung.ts`, nutzt jetzt auch die
    Musik-App). Das Packen prüft zusätzlich, dass kein Skript im `<head>` zurückbleibt.
  - Tests: 17 neue; zehn Gegenproben an den Regeln und zwei am Bau, jede schlägt an.

## [2.33.0] – 2026-10-12

**Beim Update bitte beachten (Server-App):** Anmerkungen, Lied-Einstellungen, „gesehen" und das Teilen
liegen jetzt in **ChurchTools** – als Anhänge an der eigenen Person, dieselben wie in der Erweiterung.
Dafür braucht jedes Konto das ChurchTools-Recht **„Eigene Personendaten bearbeiten"** (bei der ECG über den
Status „Mitglied"); fehlt es, sagt die App beim Speichern, dass ChurchTools es nicht erlaubt. Was bisher
auf dem Daten-Volume lag, zieht beim ersten Öffnen jedes Kontos von selbst um; das Volume **nicht
löschen** – die alten Dateien eines Kontos räumt die App 3 Monate nach seinem geprüften Umzug selbst weg.
Ohne Erweiterung in ChurchTools: `ERWEITERUNG_KUERZEL` muss nicht gesetzt werden.

### Neu

- **Ablage in ChurchTools – App und Erweiterung sehen dieselben Notizen** (Alwin, 09.10.2026: „so viel wie
  möglich bei ChurchTools"). Bisher sah die Erweiterung die Anmerkungen aus der Server-App nicht und
  umgekehrt. Jetzt schreibt der Server mit der Anmeldung der Person in ihre Personen-Dateien.
  - **Umzug beim ersten Öffnen:** im Hintergrund, Bild für Bild mit Pause (#300), bei einer
    ChurchTools-Bremse später fortgesetzt. Was in ChurchTools schon liegt (aus der Erweiterung), gewinnt
    – je Seite und je Einstellung; das Volume füllt nur Lücken. Bis der Umzug fertig ist, zeigt die App
    die fehlenden Seiten weiter vom Volume. Fertig ist er erst, wenn ChurchTools frisch gelesen nichts
    mehr vermisst.
  - **Team-Notizen:** dieselbe Liste „Wer teilt" wie die Erweiterung; ohne Erweiterung die bisherige
    Liste. Wer in der Server-App geteilt hat und seitdem nicht angemeldet war, bleibt sichtbar.
  - **Staging zieht nicht um** – bei der ECG hängt es am echten ChurchTools, seine Volume-Notizen sind
    Testreste (`ABLAGE_UMZUG` übersteuert).
- **Ablauf abschließen und öffnen** (Alwin, 09.10.2026): Im Bearbeiten-Modus schließt ein Schloss-Knopf
  den Ablauf in ChurchTools ab (nach Rückfrage); ist er abgeschlossen, sagt die App das und bietet
  „Ablauf öffnen" an – statt der irreführenden Meldung „Keine Berechtigung", die bisher beim Löschen
  oder Ändern kam. Server-App und Erweiterung; nur mit dem Recht „Ablauf bearbeiten". Die Einführung
  im Bearbeiten-Modus hat dafür einen Schritt mehr.

### Behoben (Ablage)

- **Woanders Gelöschtes verschwindet jetzt auch hier:** Wurde eine Seite auf einem anderen Gerät oder in
  der Erweiterung ganz geleert – oder eine Einstellung zurückgesetzt –, behielt ein Gerät, das sie schon
  geladen hatte, seine alte Kopie. Gab es schon mit der NAS-Ablage, fiel aber erst auf, seit App und
  Erweiterung dieselbe Ablage teilen. Entfernt wird nur, was auf dem Konto fehlt und nicht noch auf das
  Hochladen wartet.

Code-Check vom 09.10.2026 abgearbeitet (#455–#466).

### Behoben

- **Ein Netz-Aussetzer meldet nicht mehr ab** (#455): Lief die ChurchTools-Sitzung ab und war genau
  beim stillen Erneuern das Netz kurz weg, meldete die App ab und leerte das Gerät samt Offline-Liedern.
  Jetzt bleibt man angemeldet, und der nächste Versuch fragt neu. Auch der Abgleich von Anmerkungen und
  Einstellungen schaltete sich in diesem Fall still ab.
- **Voller Gerätespeicher verhindert kein Speichern aufs Konto mehr** (#457): Textnotizen, übernommene
  Team-Notizen und Lied-Einstellungen (Tonart, Version) gingen bei vollem Speicher nicht ans Konto; bei Textnotizen konnte es
  laut Code sogar zum Fehlerbildschirm führen (nicht nachgestellt). Jetzt kommt einmal der Hinweis „Speicher voll", und alles
  wird trotzdem gesichert.
- **Liedtext-Suche nur für Lieder, die man sehen darf** (#458): Treffer und Vorschau kamen aus einem
  Suchverzeichnis für alle, ohne die Lied-Rechte der fragenden Person zu prüfen. Jetzt nur aus der
  eigenen Liederliste in ChurchTools. Dabei behoben: Baute ein Mitglied (Liederbuch) das Verzeichnis,
  fehlten den Musikern eine Stunde lang Lieder – fehlende werden jetzt nachgeladen.
- **Liedtext-Suche während einer ChurchTools-Bremse** (#456): Mit älterem Verzeichnis lud jede Suche
  alle Notenblätter neu und verlängerte die Bremse. Jetzt wird das ältere Verzeichnis benutzt.
- **Login-Bremse je Anschluss statt für alle gemeinsam** (#459): Hinter Docker sah der Server sehr
  wahrscheinlich für jede Anfrage dieselbe Adresse (das Docker-Gateway) – 50 Fehlversuche von außen
  hätten dann die Anmeldung für die ganze Gemeinde gesperrt. Aus Aufbau und Code geschlossen, am NAS
  noch zu bestätigen: TF-AUTH-07.
- **Lied-Statistik prüft die Rechte gemerkt** (#466) statt bei jedem Aufruf mit zwei Anfragen an
  ChurchTools.

### Sicherheit

- **Abmelden beendet die Anmeldung auch serverseitig** (#460): Eine vor dem Abmelden kopierte
  App-Sitzung konnte sich mit dem Anmeldeschlüssel bis zu 90 Tage lang selbst wiederbeleben. Andere
  Geräte derselben Person bleiben angemeldet. Neue Datei im Daten-Volume: `abmeldungen.json`.
- **Abhängigkeit `proxy-addr` 2.0.8** (#461, GHSA-jqcg-44mw-7w3h), `npm audit` ohne Funde.
- **Betriebs-Doku: `SESSION_SECRET` ist ein Master-Passwort** (#462) – was die App in ChurchTools
  anlegt (persönlicher Anmeldeschlüssel) und was beim Wechseln des Geheimnisses passiert
  (`docs/betrieb/DEPLOYMENT.md`).

### Intern

- **Design und Icons liegen jetzt in `ui/`** (#469, Dienstplaner E1 Teil 1): Tokens und Mixins
  (`ui/design/`) und die Line-Icons (`ui/icons/icons.tsx`) sind aus `client/src` umgezogen, damit
  Musik-App und Dienstplaner dieselbe Quelle nutzen. Neuer Alias `@ui` (Vite, Vitest, tsconfig),
  `ui/` wird mit gelintet und im Build typgeprüft. Gebaute PWA und Erweiterung sind inhaltlich
  gleich wie vorher (CSS und JS verglichen).
- **Grundbausteine der Oberfläche liegen jetzt in `ui/`** (#469, E1 Teil 2): Fenster (`Sheet`,
  Tastatur-Aussparung, App-Höhe) in `ui/fenster/`, `Segment`, `Schalter`, `KnopfReihe` in
  `ui/bedienung/`, `shareFile`/`sharePdf` in `ui/teilen/`. Die Tests in `ui/` laufen im Client-Testlauf
  mit (vorher und nachher 150 Dateien, 1589 Tests); die Mock-Pfade der Tests sind mitgewandert.
  `ui/package.json` (`"type": "module"`) sorgt dafür, dass React hier genauso eingebunden wird wie im
  Client. Gebaute PWA und Erweiterung entsprechen dem Stand vor E1 (nur Hash-Kürzel und die
  Reihenfolge einer Vorlade-Liste weichen ab). Ablauf, Abwesenheiten und Seitengerüst ziehen erst in
  der Etappe um, in der der Dienstplaner sie nutzt.
- **Regel-Dopplungen zusammengeführt** (#463): ein Baustein für „Versprechen merken, bei Fehlschlag
  vergessen" (statt fünf Kopien, eine davon ohne Schutz gegen das Löschen eines neueren Eintrags), die
  whoami-Regel für Server und Erweiterung (zwei Stellen nahmen eine ID als Text nicht an), eine Adresse
  für Lied-Dateien (Offline-Vorrat und Betrachter müssen dieselbe nehmen), `mapLimit`,
  Vollbild-Knopf, JSON-Lesen.
- **Große Dateien aufgeteilt** (#465): Der Server-Controller (843 Zeilen) nach Fachbereich in fünf
  Dateien; das Liedblatt gibt Fenster-Zustand, Werkzeug-Knöpfe, Tempo und die Schlüssel-Umzüge an
  eigene Hooks ab (1.092 → 960 Zeilen; Umzüge jetzt per `useLayoutEffect` statt im `useMemo`).
- **Veraltete Kommentare** zur Lied-Statistik (~250 Anfragen) und Lücken in `eslint.config.mjs`
  berichtigt (#464).

### Geändert

- **Repo umbenannt in `FAlwin/churchtools-gemeinde-apps`** (09.10.2026, Vorbereitung Dienstplaner). Für Nutzer
  ändert sich nichts: GitHub leitet alte Links, die Update-Abfrage und git weiter (vorher gemessen); das
  Docker-Image heißt weiter `ghcr.io/falwin/churchtools-musik-app`. Links in Doku, Release-Text und
  „Für andere Gemeinden“ zeigen jetzt direkt auf den neuen Namen.

## [2.32.0] – 2026-10-09

**Beim Update bitte beachten (Server-Variante):** Die Lied-Statistik („Häufigkeit", „Zuletzt") braucht
jetzt das ChurchTools-Recht **„Song-Statistik sehen"** (`view song statistics`, Bereich Veranstaltungen).
Bisher reichte „Abläufe sehen" – wer das neue Recht nicht hat, sieht die Statistik nach dem Update
nicht mehr. Am besten dort vergeben, wo die Musiker ihre Lied-Rechte bekommen (z. B. ihre Gruppe).
**Erweiterung:** neue ZIP einspielen; für die Statistik dasselbe Recht (alle Rechte:
`docs/betrieb/ERWEITERUNG.md`). Sonst ist nichts zu tun. Einführung: ein einmaliger Hinweis auf den
neuen Vollbild-Knopf (nur Erweiterung).

### Neu

- **Vollbild-Knopf in der ChurchTools-Erweiterung:** Auf jeder Seite an derselben Stelle, ganz rechts
  oben – auch im Liedblatt, dort abgesetzt von den Werkzeugen und am iPhone nicht im Menü versteckt
  (man braucht ihn zum Ein- und Ausschalten). Er legt die App über die Leiste von ChurchTools – in jedem Browser,
  auch am iPhone. Mit ChurchTools als Homescreen-App füllt die App damit den ganzen Bildschirm. Der
  Zustand bleibt beim Wechsel zwischen Liste, Ablauf und Liedblatt. Nach dem Update weist ein
  einmaliger Hinweis darauf hin. (Ein erster Versuch mit dem
  Vollbild des Browsers war am iPad unruhiger – Safari-X, Hinweis, Flackern – und wurde verworfen.)

- **Lied-Statistik jetzt auch in der ChurchTools-Erweiterung:** „Häufigkeit" und „Zuletzt" bei den
  Liedern und in der Lied-Auswahl. Möglich, weil die App die Statistik jetzt aus ChurchTools selbst holt
  (siehe unten). Zu sehen ist sie nur mit dem Recht „Song-Statistik sehen" – die ECG gibt es nur den
  Musikern. Wer es nicht hat, bekommt die Reiter gar nicht angezeigt, und der Server gibt die Statistik
  auch nicht aus seinem Zwischenspeicher heraus.

### Geändert

- **Umschalter sind jetzt sichtbar getrennte Knöpfe** (Alwin): A–Z/Häufigkeit/Zuletzt, Kommende/
  Vergangene, Abwesenheiten, Mehr und die Liedblatt-Menüs (Spalten, Zählweise, Puls). Auch die nicht
  gewählten Teile haben einen eigenen Rand; der gewählte ist hell und abgehoben wie bisher. Die
  Liedblatt-Menüs hatten eine eigene, blaue Bauart – jetzt gibt es eine für die ganze App.
- **Die Lied-Statistik kommt aus ChurchTools selbst – ein Aufruf statt rund 250** (Alwin): Bisher las die
  App für jeden Termin der letzten vier Jahre den Ablauf – der Lauf, der ChurchTools schon einmal
  ausgebremst hat (#300). ChurchTools führt dieselbe Statistik selbst; die App holt sie jetzt mit einem
  einzigen Aufruf. Gegen die echten Daten der ECG verglichen: 62 von 64 Liedern identisch, die zwei
  Abweichungen an einem Tag mit zwei Gottesdiensten. Die Grenze von vier Jahren entfällt. **Für die
  Server-Variante:** Wer die Statistik sehen soll, braucht in ChurchTools das Recht „Song-Statistik
  sehen" (`view song statistics`).

### Behoben

- **Lied aus der Liederliste sprang sofort zurück** (Alwin, Test-Instanz): Die App merkt sich den
  zuletzt geöffneten Gottesdienst für einen Neustart. Stand der nicht mehr in der Terminliste, setzte
  die Suche danach jede Ansicht zurück – auch ein gerade geöffnetes Lied aus der Liederliste. Jetzt
  greift sie nur noch für Ablauf und Liederheft eines Gottesdienstes.

## [2.31.0] – 2026-10-08

**Beim Update ist nichts zu tun.** ChurchTools-Erweiterung: neue ZIP einspielen; für SongSelect braucht
es dort das Recht „SongSelect nutzen" (siehe `docs/betrieb/ERWEITERUNG.md`). Keine neue Einführung.

### Neu

- **Erweiterung: CCLI SongSelect (#335, 3b-5):** In der ChurchTools-Erweiterung lassen sich jetzt auch
  SongSelect-Lieder suchen, ansehen, anlegen und Notenblätter aus SongSelect holen – mit dem
  SongSelect-Abo der Gemeinde in ChurchTools und dem Recht „SongSelect nutzen". Die Regeln dafür liegen
  jetzt in `shared/ct/songselect.ts` und gelten für beide Varianten.

### Behoben

- **SongSelect zeigte „Keine Treffer", wenn CCLI innen einen Fehler meldete** (beim Durchklick der
  Erweiterung: „Treu" ergab einmal nichts, gleich danach 100 Treffer). ChurchTools packt die Antwort von
  CCLI in eine eigene Hülle, die auch bei einem CCLI-Fehler „success" sagt. Jetzt prüft die App den
  inneren Status und meldet „SongSelect hat nicht geantwortet … Bitte gleich noch einmal versuchen." Galt
  auch für die Server-Variante.
- **Ohne Rechte für Lieder und Abläufe stand „Berechtigungen konnten nicht geladen werden"** (#444) –
  „Erneut versuchen" half nie, weil ein Recht fehlte, kein Netz. Jetzt sagt die App „Dir fehlen in
  ChurchTools die Rechte für Lieder und Abläufe". Unterschieden wird an der Antwort: ChurchTools schickt
  immer alle Module, auch leer (gemessen); ist irgendwo ein anderes Recht gesetzt, ist sie echt. Beim
  Aussetzer aus #99 war nichts gesetzt – dann bleibt es beim alten Text, und die automatischen Versuche
  bleiben in beiden Fällen.

### Intern

- **Neu: `docs/betrieb/songselect-kontingent.md`** – was bei SongSelect aufs Kontingent zählt (CCLI: 200
  Lieder je Abo-Jahr, Texte unbegrenzt) und was die App dabei abfragt. Die Aussage „offen, ob CCLI einen
  Textabruf verbucht" ist an allen Stellen präzisiert: aufs Kontingent zählt er laut CCLI nicht.

- **„Ohne Tonart nicht raten" ist jetzt getestet:** Beim Holen eines Notenblatts aus SongSelect bricht
  die App ab, wenn weder das Arrangement noch CCLI eine Tonart nennt. Die Regel galt schon, hatte aber
  keinen Test (beim Umzug nach `shared` gefunden).

## [2.30.0] – 2026-10-08

**Beim Update ist nichts zu tun.** ChurchTools-Erweiterung: neue ZIP einspielen.

### Neu

- **Teilen als PDF: Vorschau und Herunterladen** (Alwin): Ist das PDF fertig, zeigt das Fenster seine
  Seiten als kleine Blätter – antippen zeigt eine Seite groß, mit Blättern. Neben „Teilen" gibt es
  **„Herunterladen"**: Die Datei landet direkt auf dem Gerät, ohne Teilen-Menü; das Fenster bleibt
  offen, man kann danach noch teilen. Klappt die Vorschau einmal nicht, gehen Teilen und Herunterladen
  trotzdem.

### Intern

- **Staging baut auch `feat/…`-Branches:** Die Branches hießen längst so und kamen nie auf die
  Test-Instanz. Dazu fehlte auf dem NAS der Watchtower der Test-Instanz (am 07.10. beim Neu-Anlegen
  verloren) – wieder gestartet, Staging zieht wieder selbst.

## [2.29.0] – 2026-10-08

**Beim Update ist nichts zu tun.** Neu ist eine Einstellung für Admins (**Mehr → Verwaltung →
„Liedblatt: Standard-Ansicht"**, Vorgabe wie bisher „Akkorde"). Die Einführung zeigt den Schritt „Als
PDF teilen" einmal neu. **ChurchTools-Erweiterung:** neue ZIP einspielen; für Gemeinde-Einstellungen und
Team-Notizen brauchen die Musiker zusätzliche Rechte – siehe `docs/betrieb/ERWEITERUNG.md`.

### Neu

- **Erweiterung: Ablauf bearbeiten und Tempo speichern (#335, 3b-1):** Wer in ChurchTools die Rechte
  hat, kann in der ChurchTools-Erweiterung jetzt den Ablauf umsortieren, Punkte anlegen, ändern und
  löschen, den Vorlauf setzen und das Tempo eines Lieds speichern – wie in der Server-Variante. Die
  Regeln dafür (frisch lesen, nichts nebenbei überschreiben, Lied-Punkte bleiben Lieder) liegen jetzt
  in `shared/ct/schreibKern.ts` und gelten für beide Auslieferungen; der Server nutzt sie unverändert.
  Dazu die Liedtext-Vorschau beim Hinzufügen eines Lieds (das Auge in der Lied-Auswahl) – sie wäre in
  der Erweiterung sonst ins Leere gelaufen.

- **Erweiterung: Lieder verwalten und Notenblätter bearbeiten (#335, 3b-2):** In der
  ChurchTools-Erweiterung lassen sich jetzt Lieder anlegen, ändern und löschen, Arrangements verwalten,
  Notenblätter und Versionen bearbeiten und Dateien hochladen – mit denselben Regeln wie in der
  Server-Variante (Recht an der Kategorie, keine doppelte CCLI-Nummer, Liednummer nur mit Liederbuch).
  Die Regeln liegen in `shared/ct/` und gelten für beide. SongSelect fehlt in der Erweiterung noch.

- **Erweiterung: Team-Notizen (#335, 3b-4b):** In der ChurchTools-Erweiterung gibt es jetzt auch
  „Notizen von …" und „Meine Anmerkungen teilen" – wer mitmacht, legt ein Admin unter **Mehr →
  Verwaltung → Anmerkungen** über Gruppen und Rollen fest, wie in der Server-Variante. Wer teilt, steht
  in einem Verzeichnis in den Daten der Erweiterung; gilt aber nur, wenn die Person es in ihrer eigenen
  Datei bestätigt. Die nötigen Rechte stehen in `docs/betrieb/ERWEITERUNG.md`. Die Regeln für Gruppen,
  Rollen und Mitgliedschaften liegen jetzt in `shared/ct/gruppen.ts` und gelten für beide.

- **Lieder ohne ChordPro öffnen ihr PDF – und „PDF zuerst" für die ganze Gemeinde:** Angefragt von
  einer Gemeinde ohne SongSelect Premium, die nur PDFs in ChurchTools hat: Bisher öffnete jedes Lied in
  der leeren Akkord-Ansicht, und jeder musste bei jedem Lied umstellen. Jetzt zeigt ein Lied ohne
  ChordPro von selbst sein PDF (sonst ein Bild). Dazu unter **Mehr → Verwaltung → „Liedblatt:
  Standard-Ansicht"** die Wahl **Akkorde** (Standard) oder **PDF zuerst**. Wer an einem Lied selbst
  umstellt, behält seine Wahl. Das Gerät merkt sich die Einstellung – sie gilt auch offline und nach
  dem Abmelden. Auch in der ChurchTools-Erweiterung (siehe „Gemeinde-Einstellungen").

- **Erweiterung: Gemeinde-Einstellungen (#335, 3b-4a):** Admins finden in der ChurchTools-Erweiterung
  jetzt unter **Mehr → Verwaltung** die Links und die Standard-Ansicht. Gespeichert wird in ChurchTools,
  in den Daten der Erweiterung (Kategorie „Einstellungen der Musik App"). Damit Musiker die Einstellungen
  bekommen, braucht ihre Gruppe dort die Rechte „view custom category" und „view custom data" – das
  steht in der Verwaltung dabei und in `docs/betrieb/ERWEITERUNG.md`. Prüfen und Zusammensetzen der
  Einstellungen liegen jetzt in `shared/ct/einstellungen.ts` und gelten für beide Auslieferungen; die
  Erweiterung prüft auch beim Lesen und liest nach dem Speichern nach. Scheitert das Speichern, nennen
  die Fenster der Verwaltung jetzt den Grund (etwa das fehlende Recht) statt nur „Speichern
  fehlgeschlagen.".

- **Teilen als PDF: mit oder ohne Anmerkungen, und auch mit den PDFs aus ChurchTools:** Teilen öffnet
  jetzt ein kleines Fenster mit dem Schalter **Meine Anmerkungen** (Striche und Texte so, wie sie auf
  dem Blatt stehen – etwa zum Üben digital, beim Auftritt auf Papier). Das Gerät merkt sich die Wahl;
  am Anfang ist sie aus. Jedes Lied kommt so ins PDF, wie es angezeigt wird – Akkorde oder sein
  PDF/Bild aus ChurchTools. Bisher fehlte der Teilen-Knopf ganz, wenn kein Lied im Ablauf eine
  ChordPro-Datei hatte (gemeldet von einer Gemeinde ohne SongSelect Premium). Im Liedblatt gibt es
  „Als PDF teilen" jetzt auch, wenn das Lied sein PDF zeigt.

### Behoben

- **Erweiterung: ChurchTools-Stile in der App** (gemeldet von Alwin): Die Einführung verdeckte das
  Liedblatt (Folge der CSS-Eingrenzung: das Overlay bekam die Seitenfläche), das „Aa" im Liedblatt-Kopf
  war dunkel auf dunkel (ChurchTools färbt fett gesetzten Text), und Symbole rutschten aus der Zeile
  (das „+" bei „Weiteres Arrangement", der Stift im Liedmenü – ChurchTools macht Symbole zu Blöcken).
- **Versionen bei Liedern mit Bindestrich im Titel hießen falsch** (beim Durchklick von 3b-2 gefunden,
  betraf auch die Server-Variante): Aus „Testlied 3b-2 — Akustik" wurde die Version „2 — Akustik" –
  und damit ein falscher Schlüssel für Tonart und Anmerkungen; Umbenennen machte den Namen jedes Mal
  länger. Jetzt zählt der letzte „ — " vor dem Kürzel. **Beim Update ist nichts zu tun:** Öffnet man
  ein betroffenes Lied, nimmt die App Tonart, Anmerkungen und die gewählte Version vom alten auf den
  neuen Schlüssel mit (kopiert, nichts wird gelöscht).
- **Eine Version ändern konnte sie verlieren:** Die alte Datei wurde gelöscht, BEVOR die neue
  hochgeladen war – scheiterte das Hochladen (Netz, Zeitüberschreitung), war die Version weg. Jetzt
  erst hochladen, dann löschen (beim Umzug der Regeln nach `shared/ct/` gefunden).
- **Erweiterung: ein abgelehntes CSRF-Token wurde nie verworfen** (die Lehre aus #298 fehlte im
  Browser) – nach einer neuen ChurchTools-Sitzung scheiterte dann jeder Schreibversuch bis zum Neuladen.
- **Lied-Kategorien bei Drosselung:** Bremste ChurchTools (429), wich der Server auf die ganze
  Liederliste aus – genau die Last, die ChurchTools gerade abwehrte (#300). Jetzt meldet er die Bremse.
- **Erweiterung: ChurchTools-Menüs sahen anders aus (gemeldet von Alwin):** Die allgemeinen Stilregeln
  der App (Abstände, Schrift, Seitenfarbe, `--shadow`) galten in der Erweiterung für die ganze
  ChurchTools-Seite – gemessen: Schrift Lato → unsere, Menü-Polster 8 → 0 px. Der Erweiterungs-Build
  grenzt sie jetzt auf den App-Bereich ein, und das Packen bricht ab, falls je wieder eine Regel die
  ganze Seite trifft. Die Server-Variante ist unverändert.

### Geändert

- **Eigenes Recht `canEditTempo`:** dasselbe ChurchTools-Recht wie „Lieder bearbeiten", aber eigens
  benannt – das Tempo-Menü fragt jetzt dieses. Für die Server-Variante ändert sich nichts.
- **Einführung „Als PDF teilen"** nennt die Wahl mit oder ohne Anmerkungen und die PDFs aus ChurchTools
  (Tour-Version `setlist-v2`, erscheint einmal neu).
- **Fehlermeldungen beim Speichern in der Verwaltung** nennen den Grund (z. B. ein fehlendes Recht)
  statt nur „Speichern fehlgeschlagen.".

### Intern

- **Release-Seite:** Über den automatischen Notizen steht ein fester Hinweis zur Erweiterung (ZIP unter
  Assets, was ins ChurchTools-Formular gehört) (#434).

## [2.28.0] – 2026-10-07

**Beim Update ist nichts zu tun** – keine neue Einstellung, keine neue Einführung. Für eure App ändert
sich sichtbar nichts; neu ist die Möglichkeit, sie zusätzlich als ChurchTools-Erweiterung zu betreiben
(für Gemeinden ohne eigenen Server, siehe unten).

### Neu

- **Die App als ChurchTools-Erweiterung (#333–#337):** Für Gemeinden ohne eigenen Server hängt an
  jedem Release jetzt zusätzlich `musik-app-<Version>.zip` – in ChurchTools unter Administration →
  Erweiterungen hochladen, angemeldet ist man dann über ChurchTools. Sie zeigt Termine, Ablauf,
  Liedblatt und Lieder und speichert Anmerkungen an der eigenen Person; Offline, Statistik und
  Bearbeiten gibt es nur mit eigenem Server. Neue Versionen meldet die Erweiterung unter „Mehr“
  (sie fragt dafür selbst bei GitHub nach). Anleitung: `docs/betrieb/ERWEITERUNG.md`.

### Geändert

- **Terminliste bei überlasteter ChurchTools-Instanz:** Bremst ChurchTools (HTTP 429 oder
  Zeitüberschreitung) mitten im Laden der Terminliste, bricht der Lauf jetzt ab, statt eine
  lückenhafte Liste auszuliefern. Die App zeigt dann weiter den letzten vollständigen Stand, statt
  dass Gottesdienste kurz verschwinden (#300, #335).

### Intern

- **Test für alle 18 Schreibvorgänge (#426):** Lehnt ChurchTools einen Schreibvorgang ab (401/403),
  holt der nächste Versuch ein frisches CSRF-Token, statt am abgelehnten hängenzubleiben (#298) –
  vorher nur für einen Teil der Schreiber geprüft. Ein Wächter meldet jede neue Schreibfunktion, die im
  Test fehlt.
- **Vorbereitung ChurchTools-Erweiterung, Phase 2 (#334):** Neuer Speicherweg für den späteren
  Betrieb als Erweiterung: Anmerkungen, Einstellungen und „gesehen" werden dort als Dateien an der
  eigenen Person in ChurchTools abgelegt (`personenAblage.ts`, `ctRuntime.ts`). Für die
  Server-Variante ändert sich nichts – die Weiche in `annotations.ts`/`userSettings.ts` wählt den Weg,
  alle bisherigen Absicherungen gelten für beide. Gemessen auf der Test-Instanz am 07.10.2026 (Plan
  §2a/§2b). Die Regel „zu welchem Lied gehört ein Schlüssel" und der „gesehen"-Stand liegen jetzt in
  `shared/` statt dreifach von Hand im Server.
- **Vorbereitung ChurchTools-Erweiterung, Phase 3a – Lesen (#335):** Die Erweiterung liest Termine,
  Ablauf, Liedblatt, Lieder und Rechte direkt aus ChurchTools – mit denselben Regeln wie der Server,
  die dafür nach `shared/ct/` gewandert sind (nicht kopiert). Gerätweite Bremse nach einem 429.
  `npm run build:extension -w client` baut das Paket. In der Test-Instanz durchgeklickt; dabei
  behoben: pdf.js-Worker (CSP), Vollbild-Fenster unter der ChurchTools-Leiste. Für die
  Server-Variante ändert sich außer der Terminliste oben nichts.
- **ChurchTools-Erweiterung, Phase 4 (#336):** Was es in der Erweiterung nicht gibt (Offline,
  Installieren, Abmelden, Verwaltung, Lied-Statistik, Liedtext-Suche, vorerst Bearbeiten), wird dort
  nicht mehr angezeigt; stattdessen ein Hinweis in „Mehr" auf die App mit eigenem Server. Gesteuert
  über `services/funktionen.ts` – für die Server-Variante bleibt alles, wie es ist.

## [2.27.0] – 2026-10-05

**Beim Update ist nichts zu tun** – keine neue Einstellung. Die Einführungen zum Ablauf-Bearbeiten und
zum Liedblatt erscheinen einmal neu. Wer nach dem Update noch eine alte App offen hat, bekommt bei
„Neues Lied" im Ablauf die Bitte, neu zu laden (angelegt wird dabei nichts) – ein Neuladen genügt.

### Neu

- **Vorlauf vor dem Gottesdienstbeginn** (#423). Im Bearbeiten-Dialog eines Punkts gibt es den
  Schalter **„Vor Gottesdienstbeginn"**: Ein Soundcheck läuft damit vor dem Beginn, ChurchTools rechnet
  seine Uhrzeit rückwärts, und der Gottesdienst bleibt um 10:00 – auch im Kalender. Bisher half nur, im
  Browser die Uhrzeit umzustellen. Weil ChurchTools nur eine Grenze kennt, gilt der Schalter für einen
  Block: an – dieser und alle Punkte darüber, aus – dieser und alle darunter. Im Ablauf und in der
  Bearbeiten-Liste steht zwischen Vorlauf und Gottesdienst die Linie „Beginn · 10:00 Uhr". Die Einführung
  zum Bearbeiten erscheint einmal neu.

### Geändert

- **Liedblatt: Auch im Hochformat stehen die Werkzeuge einzeln oben**, solange der Titel genug Platz
  behält – am iPad hochkant und im breiten Fenster also Aa, Tempo, Anmerken (und ggf. Notizen von …)
  direkt neben dem Titel, ohne Umweg über das Menü. Erst wenn das Fenster zu schmal wird (iPhone,
  kleines Stage-Manager-Fenster am iPad), wandern sie hinter den einen Werkzeuge-Knopf. Gemessen wird
  laufend an der echten Breite. Die Einführung zum Liedblatt erscheint einmal neu.

- **Ablauf: Hinzufügen über ein schwebendes Plus, im selben Fenster wie das Bearbeiten.** Das runde
  Plus schwebt im Bearbeiten-Modus unten rechts über dem Ablauf (vorher „Eintrag hinzufügen" am
  Listenende) – auch bei einem leeren Ablauf, der sich bisher gar nicht füllen ließ. Es öffnet
  „Neuer Eintrag" mit denselben Feldern wie „Eintrag bearbeiten" und dem Umschalter Programmpunkt ·
  Überschrift. Ein Lied ist ein Programmpunkt mit „Lied verknüpfen" – der Liedname wird zum Titel,
  Dauer und Zuständige setzt man gleich mit. Das frühere Hinzufügen-Blatt mit drei eigenen Formularen und der zweite Dialog
  nach einem neuen Lied entfallen. Das Plus der Abwesenheiten ist derselbe Baustein.
- **„Neues Lied" trägt nichts mehr selbst in den Ablauf ein.** Der Server legt nur noch Lied und
  Arrangement an (`POST /api/songs` ohne `eventId`, Antwort ohne `imAblauf`); in den Ablauf kommt es
  über „Neuer Eintrag". Eine noch nicht aktualisierte App, die `eventId` mitschickt, bekommt **410**
  mit der Bitte, neu zu laden – statt dass das Lied still nicht im Ablauf landet.

- **Eingabefelder sind überall als Felder zu erkennen.** Suchfeld, Von/Bis und „Alle" im Liederheft
  waren auf dem grauen Hintergrund unsichtbar – ihre Farbe war exakt die Seitenfarbe. Alle
  Eingabefelder der App teilen jetzt EIN Aussehen (weiß, feiner Rand, beim Antippen blau); vorher gab
  es neun Kopien mit leicht verschiedenen Rändern und Rundungen.

### Entfernt

- **Der Schalter „Uhrzeit ausblenden"** (#423). Er war falsch beschriftet: Das Auge in ChurchTools
  versteckt nicht die Uhrzeit, sondern nimmt den Punkt aus der Zeitrechnung – alle Punkte danach
  rücken auf. In ChurchTools gesetzte Augen zeigt die App weiter (der Punkt steht ohne Uhrzeit da).

## [2.26.1] – 2026-10-03

**Beim Update ist nichts zu tun.** Die Einführung zum Liedblatt erscheint einmal neu (Querformat mit
Titel und Werkzeugen je Lied). Am iPad gemeldete Fehler, behoben vor dem ersten Prod-Deploy von
v2.26.0 – beide Versionen gehen zusammen raus.

### Geändert

- **Querformat: Jedes Lied hat seinen eigenen Titel und seine Werkzeuge oben** (#421). Stehen zwei
  Lieder nebeneinander, sitzt über jeder Hälfte eine Titel-Kapsel mit Aussehen, Tempo, Notizen von …
  und Anmerken als einzelnen Knöpfen – auch auf kleinen iPads mittig über dem Lied. Das aktive Lied
  trägt einen blauen Ring; ein Tipp auf den blassen Titel oder eines seiner Werkzeuge wählt dieses
  Lied (und öffnet das Werkzeug gleich). Lied-Menü, Aussehen und Tempo öffnen unter ihrem Knopf, also
  über dem richtigen Lied. Vorher wählte man es mit einem
  Tipp aufs Blatt – und landete dabei im Vollbild, sodass man die Auswahl erst nach dem Zurückschalten
  sah. Der Tipp aufs Blatt schaltet jetzt nur noch das Vollbild.
- **iPad: Der Bereich oben ist wieder so schmal wie vorher.** Das milchige Band gibt es dort nicht;
  der zusätzliche Abstand gilt nur noch auf dem iPhone.

### Behoben

- **Zoom verrutschte beim Vollbild und beim Drehen** (#420). Wer mit zwei Fingern hineingezoomt
  hatte und dann ins Vollbild wechselte oder das iPad drehte, sah danach einen anderen Ausschnitt,
  das Blatt war seitlich angeschnitten und größer. Der Zoom wurde als Pixel-Verschiebung gemerkt;
  das Blatt wird bei einer neuen Fläche aber neu eingepasst. Jetzt merkt sich die App, **welche
  Stelle des Blatts** in der Mitte steht: Nach Vollbild oder Drehen steht dieselbe Stelle wieder
  dort, die Schrift bleibt gleich groß, und am Rand rutscht nichts heraus. Ältere gespeicherte
  Zooms werden wenigstens am Rand begrenzt.

## [2.26.0] – 2026-10-02

**Beim Update ist nichts zu tun.** Die Einführung zum Liedblatt erscheint einmal neu, weil die
Werkzeuge jetzt hinter einem Knopf stecken.

### Geändert

- **Die Setlist hat oben keine milchige Leiste mehr.** Seit iOS 26/27 legt das iPhone über den
  oberen Bildschirmrand ein Unschärfe-Band, das sich nicht abschalten lässt; die weiße Leiste mit
  „‹ Termine", Teilen und Bearbeiten lag darin und wirkte milchig und verwaschen. Jetzt schweben
  dort **runde Knöpfe** direkt unter dem Band – wie in den iPhone-Einstellungen –, scharf, und sie
  bleiben beim Scrollen stehen.
- **Das Liedblatt hat oben einen Knopf für alle Werkzeuge.** Auch hier lag der Kopf im milchigen
  iOS-Band, und vier Werkzeug-Knöpfe nahmen dem Liedtitel den Platz. Jetzt: runder Zurück-Pfeil, der
  Titel als Kapsel (deutlich länger lesbar) und **ein** Werkzeuge-Knopf mit Aussehen, Tempo, Anmerken
  und – wenn freigeschaltet – „Notizen von …". Läuft der Puls, ist er blau; beim Zeichnen wird er zum
  Haken, mit dem man fertig ist. Ist ein Menü offen, sind sein Knopf bzw. die Titel-Kapsel hellblau
  hinterlegt; Titel und Infos stehen mittig. Die Einführung zum Liedblatt erscheint dafür einmal neu.
- **Umschalter sind als Knöpfe erkennbar.** Bei „Kommende | Vergangene" und den anderen Umschaltern
  sah der nicht gewählte Knopf aus wie bloßer Text: Die Schiene dahinter hatte genau die Farbe des
  Seitenhintergrunds. Sie ist jetzt grau wie beim iPhone. Die Abwesenheiten hatten einen eigenen,
  nachgebauten Umschalter – sie nutzen jetzt denselben wie der Rest der App.
- **Der Server läuft auf Express 5** (#415). Reine Wartung, damit Express 4 nicht irgendwann unter
  Zeitdruck ersetzt werden muss – für Nutzer ändert sich nichts. Drei Stellen mussten angepasst
  werden, alle vorher an Express 5 nachgestellt: die Rückfall-Route, die jede Adresse der Web-App auf
  die Startseite leitet (neue Schreibweise `/{*splat}`), der Start (bei belegtem Port meldete der
  Server sonst „läuft", obwohl er nicht lief – jetzt bricht er mit einer Meldung ab) und ein Test.
  Nebenbei liest Express 5 Adress-Parameter einfacher: Aus `?a[b]=1` wird kein Objekt mehr.

### Behoben

- **Im Vollbild war die Seitenanzeige unten abgeschnitten.** „Seite 1 / 2" saß fest am unteren Rand
  der Blattfläche – im Vollbild also unter Home-Strich und runder Bildschirmecke des iPhones. Sie rückt
  dort jetzt um den Sicherheitsabstand nach oben. (Bestand schon vor dieser Version.)

## [2.25.4] – 2026-09-24

**Beim Update ist nichts zu tun.** Jede Person meldet sich nach dem Update **noch ein letztes Mal**
an, sobald ihre bisherige ChurchTools-Sitzung abläuft – den Anmelde-Schlüssel holt die App erst beim
Anmelden. Danach bleibt man angemeldet. Die neue Einstellung `ZEITZONE` ist optional (Standard
`Europe/Berlin`) und nur außerhalb Deutschlands nötig.

### Behoben

- **Einzelne Termine ließen sich nicht mehr als abwesend eintragen.** Seit dem 24.09.2026 lehnt
  ChurchTools jeden Abwesenheits-Eintrag mit Uhrzeit ab, den die App schickt – ohne neue
  Versionsnummer; am 22.09. nahm dieselbe Instanz genau diesen Aufruf noch an. Wer einen Termin
  abhakte, bekam beim Speichern eine Fehlermeldung. Die App schickt die Tage jetzt in der Form, die
  ChurchTools annimmt. Ganztägige Einträge (Urlaub über das Plus) waren nicht betroffen.
- **Termine kurz nach Mitternacht standen am Vortag** (#414). Ein Termin um 0:30 Uhr erschien in der
  Terminliste, im Ablauf und bei den Abwesenheiten am Tag davor, weil ChurchTools die Zeiten in UTC
  liefert. Jetzt zählt der Tag in der Gemeinde – so, wie ChurchTools selbst ihn anlegt.

### Neu

- **Einstellung `ZEITZONE`** (optional, Standard `Europe/Berlin`): die Zeitzone der Gemeinde. Nur
  außerhalb Deutschlands nötig; ein Tippfehler verhindert den Start, mit einer Meldung, was gemeint
  ist.

### Geändert

- **Man bleibt angemeldet – auch nach einem Update oder einer Pause.** Alwin am 23.09.2026: „Warum
  muss man sich nach jedem Update neu anmelden? Für die User wäre das schwierig, sie vergessen ihre
  Passwörter." Das lag nicht am Update, sondern an ChurchTools: Die App bewahrte nur die
  ChurchTools-Sitzung auf, und die endet nach rund **einem Tag** (gemessen). Wer die App länger nicht
  öffnete, sah deshalb den Login – nach einem Update eben meistens. Jetzt holt sich die App beim
  Anmelden den persönlichen **Anmelde-Schlüssel** des ChurchTools-Kontos und damit still eine neue
  Sitzung, wenn ChurchTools die alte beendet. Unsere Grenzen bleiben: 30 Tage ohne Nutzung, spätestens
  90 Tage nach dem Anmelden. **Neu ist auch:** Ein Abmelden in ChurchTools im Browser meldet die App
  nicht mehr ab – dafür „Mehr → Abmelden" in der App. Konten, die ihren Schlüssel nicht abrufen
  dürfen, verhalten sich wie bisher.
- **Ein Schalter für die ganze App** (#413). Die Schalter in „Mehr", bei den Links („Auch auf
  Login-Seite zeigen") und in „Uhrzeit ausblenden" waren drei verschieden große, mit zwei
  verschiedenen Farben für „aus". Jetzt ist es überall derselbe (48 × 29 wie bisher in „Mehr").
  Nebenbei meldet der Links-Schalter Screenreadern jetzt, ob er an oder aus ist.

## [2.25.3] – 2026-09-23

**Beim Update ist nichts zu tun.** Gemeinden, die die App über HTTPS betreiben, sollten prüfen, ob
`COOKIE_SECURE=true` gesetzt ist – fehlt es, steht seit dieser Version eine Warnung im Container-Log.

### Behoben

- **Abmelden räumt das Gerät auch ohne Netz** (#403). Bisher blieben Abläufe samt Personennamen und
  die Anmerkungen liegen, wenn der Server beim Abmelden nicht erreichbar war – ausgerechnet auf den
  geteilten Gemeindegeräten. Schwerer wog das Anmelde-Cookie, das nur der Server löschen kann: Die
  nächste Person wäre als die vorige angemeldet gewesen. Jetzt wird das Gerät immer geräumt; hat der
  Server nicht geantwortet, holt die App das Abmelden beim nächsten Start nach, bevor sie irgendwem
  ein Konto zeigt.
- **Rechte-Zwischenspeicher und „gesehene Abläufe" können bei einem Lesefehler nicht mehr gelöscht
  werden** (#404). Ein beschädigter oder unlesbarer Speicher galt bisher als „leer" und wurde beim
  nächsten Schreiben so zurückgeschrieben – die Einträge aller Konten waren weg. Beide nutzen jetzt
  den gehärteten gemeinsamen Speicher, wie alle anderen Ablagen.

### Geändert

- **Für Gemeinden mit HTTPS:** Fehlt `COOKIE_SECURE=true`, steht jetzt **einmalig** eine Warnung im
  Container-Log (#409), und `INSTALL.md` nennt die Einstellung im Kapitel „Externer Zugriff" – dort
  fehlte sie bisher ganz. Für die ECG ist sie gesetzt.
- **Der Abstand am Ende jeder Liste ist überall gleich** (#408) – bisher 16, 32 oder 36 px je nach
  Bildschirm. Unter den Abwesenheiten ist damit auch mehr Luft, bevor das Plus darüber schwebt.
- **Die Schalter im Tab „Mehr"** sind je ein einziger Knopf, den Screenreader mit seinem Zustand
  ansagen (#407).

### Intern

- `Settings.tsx` (623 Zeilen) in Bausteine geteilt, abgesichert durch Tests, die vor dem Umbau
  gegen den alten Stand geschrieben wurden (#407).
- Lint mit null Warnungen, erzwungen (#406); vier kleine Dopplungen zusammengeführt (#410).
- Abhängigkeiten: vitest 4.1.11, body-parser, qs und dompurify gehoben – `npm audit` meldet
  **keine** Lücke mehr (#405). Express 5 war dafür nicht mehr nötig.

## [2.25.2] – 2026-09-23

**Beim Update ist nichts zu tun:** keine neue Variable, kein Neu-Hinzufügen zum Home-Bildschirm. Die
Statusleisten-Einstellung der App ist dieselbe wie in v2.25.1; alles andere liest iOS beim Start.

### Geändert

- **Oben gibt es keinen Titel-Balken mehr – der Titel steht groß im Inhalt.** Unter iOS 26/27 legt
  das System hinter der Statusleiste ein Unschärfe-Band über jede App (Liquid Glass), und dort
  wirkte unser Titel verschmiert und doppelt; einen Schalter dagegen gibt es nicht (Alwin,
  21./22.09.2026, mit Screenshots). Termine, Lieder, Abwesenheiten und Mehr beginnen jetzt mit
  ihrer großen Überschrift, die beim Blättern mitwandert – wie in WhatsApp oder den Apple-Apps. Die
  Ablauf-Ansicht behält oben Zurück-Pfeil und Knöpfe, Name und Datum stehen darunter. Unverändert
  ist die Lied-Anzeige: An ihrem Titel hängt das Lied-Menü.
- **Die Leisten sind deckend statt milchig.** Kopf- und Tab-Leiste sowie Kopf und Fuß der
  Lied-Anzeige haben genau die Farbe, mit der iOS den Streifen hinter der Uhr färbt – vorher lag
  dort ein feiner Strich. Diese Farbe folgt jetzt dem **Farbschema der App**, nicht dem des Geräts:
  Wer die App auf Hell stellt, während das Telefon dunkel ist, bekommt keinen dunklen Balken mehr.
- **Ein Tipp auf den Tab, in dem man schon ist, scrollt nach oben.** Der Tipp auf die Uhrzeit, den
  iOS-Apps kennen, erreicht eine Web-App nicht; der aktive Tab ist der Ersatz dafür.
- **Termine am selben Tag lassen sich einzeln als abwesend markieren** (Alwin: „manchmal hab ich
  morgens keine Zeit, kann aber nachmittags"). Ein Haken trägt in ChurchTools jetzt die **Uhrzeit
  des Termins** ein statt des ganzen Tages. Ganztägige Einträge – Urlaub über das Plus, alles von
  früher, alles direkt in ChurchTools Eingetragene – gelten weiterhin für jeden Termin des Tages;
  nimmt man bei einem Termin einen solchen Eintrag weg, fragt die App nach und nennt die anderen
  Termine, die er ebenfalls abdeckt. Unter „Einträge" steht die Uhrzeit mit dabei.
- **Die Datumsfelder bei „Häufigkeit" und „Zuletzt" sind beschriftet** („Von", „Bis") – leer
  zeigte iOS dort nur zwei Kästen mit einem Strich.

### Behoben

- **Runterziehen zum Aktualisieren** verhielt sich auf den Bildschirmen verschieden (Alwin:
  „bei Abwesenheit und Termine ist das Neuladen nicht richtig, bei Lied stimmt es"). Bei den
  Abwesenheiten verschwand der Kreisel, bevor die Daten da waren; bei einer schnellen Antwort
  blitzte er nur auf; und bei kurzen Listen klebte der Hinweis oben im Unschärfe-Band, während er
  bei langen Listen zufällig herausrutschte. Jetzt steht der Hinweis auf jedem Bildschirm an
  derselben festen Stelle, erscheint nur während man zieht, und der Kreisel bleibt, bis geladen ist.

### Intern

- Alle Bildschirme bauen Kopf, Scrollen und Neuladen über **ein** Gerüst
  (`components/SeitenGeruest.tsx`) statt jeder für sich – genau dort waren sie auseinandergelaufen.
  Das Neuladen muss sein Versprechen zurückgeben; eine Funktion ohne Rückgabe lehnt der Compiler ab.
- Die Regel „deckt diese Abwesenheit diesen Termin?" steht einmal in `shared/absences` und wird von
  App (Häkchen) und Server (Doppel-Erkennung) geteilt. Uhrzeiten werden als Zeitpunkte verglichen,
  Zeitzonen-Angaben angenommen.
- **Ein Wächter, der auch bei optionalen Feldern anschlägt** (`server/src/utils/schemaSpiegel.ts`):
  Er bricht den Build, wenn ein Zod-Eingangsschema ein Feld des geteilten Typs nicht kennt – sonst
  entfernt Zod es beim Speichern stillschweigend. Der ältere Wächter konnte das bei optionalen
  Feldern nicht; so war die Uhrzeit der Abwesenheiten beim ersten Anlauf verlorengegangen.
  Nachgestellt zeigte sich, dass auch der ursprüngliche Wächter bei den Anmerkungen **genau den
  Fehler nicht gefangen hätte, gegen den er geschrieben wurde** (#115, `bold`). Anmerkungen,
  Arrangements und Abwesenheiten nutzen jetzt denselben Baustein; jede Stelle bricht nachweislich.
- Code-Check vor dem Release: zwölf Funde behoben, vier als Issues festgehalten (#407–#410).

## [2.25.1] – 2026-09-21

### Behoben

- **Ein unsinniges Tempo aus ChurchTools hätte beim Speichern eines Arrangements das Tempo für das
  ganze Team gelöscht.** Stand in `bpm` etwas, das keine Zahl ist, rechnete der Schreib-Payload
  daraus ein `NaN` – über JSON wird daraus `null`. Gefunden im Code-Check am 21.09.2026: Dieselbe
  Umrechnung stand an **drei** Stellen, eine war falsch, eine zweite fing den Fehler sechs Zeilen
  weiter zufällig wieder auf. Jetzt gibt es sie einmal (`arrangementTempo`), und der Doppelschutz
  daneben ist weg – er hätte die nächste Kopie wieder unauffindbar gemacht.

- **Zwischen Mitternacht und 2 Uhr galt der Vortag als „heute".** Sechs Stellen im Client rechneten
  „heute" in UTC (`toISOString`), die Abwesenheiten dagegen lokal. Wer um 0:30 Uhr die Termine
  öffnete, sah den gerade zu Ende gegangenen Gottesdienst noch als anstehend, und das Aufräumen der
  Offline-Reserve ließ ihn stehen. Es gibt jetzt eine Stelle dafür (`utils/heute.ts`, lokal), und ein
  Test stellt die Zeitzone dafür ausdrücklich auf Europe/Berlin – in UTC wären beide Rechenwege
  gleich, und der Fehler wäre auf der CI unsichtbar geblieben.

- **Das Formular nahm ein Tempo an, das danach kein Puls spielen konnte.** Das Arrangement-Fenster
  erlaubte 1 bis 999 Schläge, Metronom, Tipp-Tempo und der Tempo-Endpunkt aber nur 20 bis 300 – zwei
  Bereiche für dieselbe Sache, beide im geteilten Verzeichnis. Der Bereich kommt jetzt aus
  `@shared/tempo`, und das Fenster sagt es **vor** dem Speichern.

- **Sicherheit: `SESSION_SECRET` wurde nur auf „nicht leer" geprüft.** Der Beispielwert aus
  `.env.example` ist 36 Zeichen lang und wäre damit in Produktion durchgegangen – aus ihm werden die
  Signatur des Sitzungs-Cookies **und** der Schlüssel für das darin verschlüsselte
  ChurchTools-Cookie abgeleitet. In Produktion verlangt die App jetzt 32 Zeichen und lehnt die
  bekannten Platzhalter ab; in der Entwicklung bleibt der Komfort-Rückfall. **Für Gemeinden mit
  einem kurzen Geheimnis heißt das: Die App startet nach dem Update nicht, bis ein neues eingetragen
  ist** – der Weg dazu steht in `UPDATE.md`.

- **Sicherheit: `.dockerignore` deckte nur `.env`, nicht `.env.*`.** Bei einem lokalen Build hätte
  `COPY . .` die Zugangsdaten der Test-Instanz in einen Image-Layer gelegt. Dieselbe Lehre stand in
  `.gitignore` schon, samt Begründung – nur nebenan nicht. Mit aufgenommen: `.e2e-data`,
  `.entwuerfe`, `test-results`, `data`.

- **Abhängigkeiten: vier hohe Meldungen aus `npm audit` sind weg** (`browserslist`, `fast-uri`,
  `js-yaml`, `nanoid` – alle in Build- und Entwicklungsketten, aber im ausgelieferten Image
  enthalten). `express` ist auf dem neuesten Stand der 4er-Reihe. Offen bleiben sechs mittlere, die
  einen Hauptversionssprung brauchen (`express` 5, `vitest` 4) – eigene Runde.

### Geändert

- **Aufräumen nach dem Code-Check (21.09.2026), lauter Stellen, an denen dieselbe Regel zweimal
  stand:** `ArrangementOverrides` ist jetzt derselbe Typ wie `ArrangementAuftrag` statt einer
  feldgleichen zweiten Aufzählung (ein Test hält die Zod-Form dagegen); die Grenzen der Termin-Arten
  und Links kommen aus `SITE_CONFIG_GRENZEN` statt aus vier handgeschriebenen Zahlen; `genId` war in
  zwei Managern wortgleich kopiert und heißt jetzt `neueId`; die Datums-Formatierung des Servers
  stand dreifach und liegt jetzt in `utils/isoTag.ts`. Verhalten unverändert, aber die nächste
  Änderung trifft nur noch eine Stelle.

## [2.25.0] – 2026-09-21

### Neu

- **Abwesenheiten: Termine nach Art filtern (#400).** Unter der Monatsleiste stehen jetzt Knöpfe
  für die **Termin-Arten** der Gemeinde – „Alle · Gottesdienst · Gebetsabend · …". Ein Tipp zeigt
  nur diese Termine – **genau eine Art oder alles** (Alwin, nach einem Nachmittag mit
  Mehrfachauswahl: „entweder eins oder alles"); ein zweiter Tipp auf denselben Knopf oder auf
  „Alle" zeigt wieder alles. Die Zahl „n Termine" zählt mit, die App **merkt sich die Wahl auf dem Gerät**. Die Arten
  pflegt der Admin unter **Mehr → Verwaltung → „Abwesenheiten: Termin-Arten"**: je ein Name (der
  Knopf) und ein Suchwort; ein Termin gehört zur ersten Art, deren Suchwort in seinem Namen
  vorkommt, alles Übrige fällt unter „Sonstige". Ohne gepflegte Arten gibt es keinen Filter.
  Vorgemerkte Häkchen hängen am Tag und überstehen jeden Filterwechsel; „Einträge" bleibt
  unberührt. Alwins Wunsch vom 20.09.2026. Ein erster Bau filterte nach ChurchTools-Kalender –
  bei der ECG liegen Gottesdienst und Gebetsabend im selben Kalender, und eine eigene Kategorie
  kennt ChurchTools an Terminen nicht (gemessen); deshalb Suchwörter. Geführte Einführung
  `verfuegbarkeit-v5` mit dem neuen Schritt „Nur bestimmte Termine".

- **Arrangements in der App verwalten (#396).** Im **Stammdaten-Blatt** eines Liedes (Liederheft →
  Stift) steht jetzt der Abschnitt **„Arrangements"**: alle Arrangements mit Tonart, Tempo, Takt,
  Länge und Quelle, der Standard gekennzeichnet. Ein Tipp öffnet dasselbe Fenster, das ChurchTools
  dafür hat – **alle acht Felder**: Name, Quelle, Liednummer, Tonart, Tempo, Takt, Länge und
  Beschreibung. Dazu **„Zum Standard machen"**, **„Weiteres Arrangement"** und **Löschen mit
  Rückfrage**, die die Folgen nennt (Notenblätter, eigene Fassungen und, falls vorhanden, die Anzahl
  der Dateien). Alwins Wunsch vom 19.09.2026.

  Zwei Geländer, die ChurchTools selbst nicht hat: Das **letzte** Arrangement lässt sich nicht
  löschen (ein Lied ohne Arrangement ist unbrauchbar), und das **Standard-Arrangement** erst, wenn
  ein anderes den Platz eingenommen hat. Die Knöpfe fehlen dort einfach, statt in eine Fehlermeldung
  zu führen.

  **Was hier gemessen wurde, statt es zu glauben:** Ein erster Messlauf kam zum Schluss, „zum
  Standard machen" und Quelle/Liednummer gingen über die Schnittstelle gar nicht. Das war richtig
  gemessen, aber an den falschen Wegen – die ChurchTools-Oberfläche selbst nimmt andere, und die
  standen in ihrem JavaScript. Der Standard wechselt über einen eigenen Pfad (ein `PUT` meldet
  Erfolg und ändert nichts), eine Quelle braucht eine gültige ID aus der alten Schnittstelle (eine
  unbekannte verwirft ChurchTools stillschweigend), und eine **Liednummer speichert ChurchTools nur
  zusammen mit einer Quelle**. Das sagt die App jetzt **vor** dem Speichern, statt die Eingabe
  verschwinden zu lassen. Der Standardwechsel wird nach dem Schreiben **nachgesehen**: Ein
  Erfolgssignal ist kein Beleg.

  Neu ist auch eine kurze **Einführung** beim ersten Öffnen des Stammdaten-Blattes (`lied-stammdaten-v1`).

- **„Dieses Lied gibt es schon" – fragen statt abweisen (#395).** Trägt ein Lied der Bibliothek schon
  dieselbe **CCLI-Nummer**, öffnet vor dem Anlegen ein Dialog mit Name, Autor, Nummer und Tonart des
  vorhandenen Liedes. Drei Wege, und alle führen irgendwohin: **verwenden** (einfügen, verknüpfen oder
  öffnen – je nachdem, woher man kam), **trotzdem neu anlegen** (dann ohne CCLI-Nummer; ChurchTools
  vergibt sie nur einmal) oder **zurück zum Formular**. Bisher lief dieser Fall in eine Sackgasse: Der
  Server lehnte mit einer Fehlermeldung ab, und der einzige Ausweg war Abbrechen. Die Blockade bleibt
  beim Server (`songVerwaltung.ts`) – die App nimmt ihm nichts ab, sie kommt ihm nur zuvor. Das
  **Notenblatt kommt auch beim zweiten Lied**: Ohne Nummer im Formular nimmt `notenblattPlan` die des
  SongSelect-Treffers. Die Regel, wie CCLI-Nummern verglichen werden (getrimmter Text, nie eine Zahl),
  liegt jetzt als `ccliSchluessel` in `@shared/lieder` – eine Quelle für App und Server.

- **Tab „Abwesenheiten" – eigene Abwesenheiten in der App (#177, Phase 1 / PR 1).** Wer aktives
  Mitglied einer unter „Anmerkungen → Gruppen-Zuweisung" gewählten Gruppe ist, bekommt einen vierten
  Tab (Person mit Schrägstrich, das Symbol von ChurchTools). Aufbau nach **acht Runden** anfassbarer
  Entwürfe mit Alwin (05.09.–19.09.2026) – Vorbild ist die kleine Abwesenheits-App, die das Musikteam
  gern benutzt: „an diesem Sonntag kann ich nicht" ist ein Häkchen, kein Fenster.

  - **Termine des Monats mit Abhakfeld:** Monatsleiste oben (laufender Monat, sechs voraus, „Heute"
    zurück, der Pfeil klappt zwölf Monate auf – nur nach vorn). Je Termin ein Kästchen „Abwesend".
  - **Vorgemerkt bis „Speichern":** Kein Bearbeiten-Modus – die Kästchen sind immer aktiv, aber ein
    Haken bekommt nur einen blauen Ring. Sobald etwas vorgemerkt ist, erscheint unten die Leiste
    „Verwerfen · n Änderungen vorgemerkt · Speichern"; erst Speichern schreibt **alle** Häkchen auf
    einmal nach ChurchTools (erst anlegen, dann löschen, nacheinander). Entscheidung Alwin und seine
    Frau, 19.09.2026: so nah wie möglich am alten Planner, ohne dass ein Fehltipp sofort etwas löscht.
  - **Zeitraum mit Rückfrage:** Ein Termin in einem mehrtägigen Zeitraum (Urlaub) lässt sich nicht
    stumm herausnehmen – ein Fenster fragt: Zeitraum löschen (vorgemerkt) oder anpassen.
  - **Ein rundes Plus** trägt ganze Zeiträume ein: ein Fenster mit **Schnellauswahl** (nur dieser Tag,
    Wochenende, 1 Woche, 2 Wochen) und Von–Bis, verschwindet, solange etwas vorgemerkt ist.
  - **„Einträge":** die eigenen Abwesenheiten, **Anstehend** (mit den Terminen, die ein Eintrag trifft)
    und **Früher** (ein Jahr zurück, nur zum Ansehen). Ein Tipp öffnet „Abwesenheit ändern" mit
    Zeitraum, Kommentar, Grund und Löschen. Weil ChurchTools kein Ändern kennt, legt der Server erst den
    neuen Eintrag an und entfernt dann den alten.
  - Die Liste zeigt **alle** Termine aus ChurchTools – wer eingeteilt ist, spielt keine Rolle (die
    Dienst-Einteilung kennt die App nicht; sie ist Phase 2).

  **Alle eigenen Abwesenheiten sind bearbeitbar – auch die aus ChurchTools.** Zuerst durften nur
  Einträge mit dem Kommentar-Marker `[Musikteam]` angefasst werden; eine Messung an der ECG-Instanz
  zeigte, dass **keiner** der 31 Bestände diesen Marker trägt – die Regel hätte praktisch alles
  gesperrt. In der App ist man mit seinem eigenen Konto angemeldet: Was in ChurchTools erlaubt ist, ist
  hier erlaubt. Vor dem Löschen eines Eintrags, der nicht aus der App stammt, fragt die App nach. Der
  Marker bleibt Herkunftskennzeichen für den späteren Excel-Sync.

  **Der Grund gehört dazu.** Das Fenster zeigt die Gründe **der Gemeinde** (Abwesend, Urlaub, Krank
  oder was dort eingestellt ist); beim Ändern bleibt der Grund erhalten, neue Einträge bekommen den
  konfigurierten Standard. Löst die Weboberfläche des alten Musik-Planners ab. **Kein Excel in der
  App** – der Abgleich mit der ECG-Excel wird ein eigener Dienst (PR 2); Release erst mit beiden.
  - Server: `GET/POST /api/absences`, `PUT/DELETE /api/absences/:id`, `GET /api/absences/events?to=`
    (von heute bis zu einem Tag, höchstens ein Jahr; Personen-ID immer aus der Sitzung), neues Recht
    `canUseAvailability`, Env `CHURCHTOOLS_ABSENCE_REASON_ID` (Standard 1 = „Abwesend").
  - Geführte Einführung für den neuen Bereich (`verfuegbarkeit-v4`; mit #400 in diesem Release auf
    `verfuegbarkeit-v5`).

- **Der Editor arbeitet in der Tonart, die auf dem Blatt steht – und jede Version kennt ihre
  eigene Tonart (#398).** Wer ein Lied auf D transponiert hat und dann „Bearbeiten" oder „Neue
  Version" wählt, sieht im Editor D-Akkorde, nicht mehr die Original-Tonart. Über dem Text steht,
  in welcher Tonart er steht (mit Kapo auch, wie gegriffen wird). **Gespeichert wird, was man
  sieht:** Der Text bleibt in dieser Tonart und bekommt eine `{key: …}`-Zeile; die App liest bei
  jeder Version ihre eigene Tonart und transponiert von dort aus. Bis jetzt galt die Tonart der
  Original-Datei für **alle** Versionen – eine in D geschriebene Fassung eines G-Liedes wurde von G
  aus verschoben und stimmte nur, solange niemand die Tonart anfasste. Alwins Wunsch vom
  20.09.2026, nach einem Abend Zurückrechnen. Entschieden: kein heimliches Zurückrechnen beim
  Speichern (das hätte Schreibweisen wie Eb/D# verändert), das Original bleibt immer in seiner
  Tonart (vom Blatt aus wird es ohnehin nie überschrieben), der Kapo bleibt eine Anzeige-Sache.
  Eine neue Version aus einer transponierten Ansicht übernimmt die gewählte Tonart – sonst sähe man
  nach dem Speichern die ChurchTools-Zieltonart statt dessen, was man eben getippt hat. Geführte
  Einführung `chart-v6`: Der Schritt „Lied-Optionen" nennt jetzt die Tonart, in der der Editor arbeitet.

### Geändert

- **Look der ChurchTools-App statt des Web-Clients (#393).** Entscheidung Alwin (19.09.2026) anhand von
  Screenshots der App: kräftigeres Blau (`#2563EB` statt `#0061A1`), Seitenhintergrund und Text wie in der App,
  weiße Karten mit 12 px Rundung und feinem Rand statt Schatten, hellblaue Datumskacheln mit dunkler Schrift
  („21 / Sep" statt „21 / SEP" in Blau), Gruppen-Überschriften in normaler Schreibung. Alles über die Tokens in
  `styles/_variables.scss` – neu: `--blue-tile`, `--section`, `--green` und die Rundungen `--r-card`/`--r-tile`/
  `--r-ctrl`/`--r-dialog`; die Mixins `card-list`, `group-header` und `key-pill` tragen sie in alle Listen.
  Mitgezogen: PWA-Manifest (`theme_color`, `background_color`), `theme-color`-Meta, Lade-Bildschirm,
  Fehlerseite. **Drei Grün-Kopien zusammengeführt:** `--green` gab es nicht, drei Dateien hatten je einen
  eigenen Fallback-Wert (`#168a16`, `#168a16`, `#1bb0a2`). Das Logo (`logo.svg`/`favicon.svg`) behält seine
  Balkenfarben – es ist Markenzeichen, kein UI-Token.

- **„Neues Lied" und SongSelect auch in „Lied verknüpfen" (#391).** Wer im Ablauf einem vorhandenen
  Punkt ein Lied zuordnet, kann es jetzt an derselben Stelle anlegen – oben rechts „Neues Lied" (der
  Suchbegriff wird zum Titel) oder über einen SongSelect-Treffer, wie beim Hinzufügen. Das Lied
  entsteht ohne neuen Ablaufpunkt; danach steht es im Dialog **vorgemerkt** („Wird beim Speichern
  verknüpft.") und wird erst mit „Speichern" geschrieben – ein Fenster, ein Speicherweg. Die
  Erfolgsansicht bietet weiter „Notenblatt schreiben" an; „Zurück zum Eintrag" wie „Fertig" nehmen die
  Verknüpfung mit. Bisher gab es diesen Weg nur beim Hinzufügen und im Liederheft – bewusst, weil der
  Anlege-Weg nur einen neuen Punkt schreiben konnte (`docs/entwicklung/entscheidungen.md`). Geführte
  Einführung `setlist-edit-v4`.

### Behoben

- **`deploy/docker-compose.yml` reichte `CHURCHTOOLS_ABSENCE_REASON_ID` nicht durch.** Die Prod- und
  Staging-Compose taten es, die einfache Datei für andere Gemeinden (auf die `INSTALL.md` verweist)
  nicht – wer die Variable nach `.env.example` setzte, sah keine Wirkung. Gefunden beim Doku-Abgleich
  für dieses Release.
- **Ein Test, der in der CI mal grün, mal rot war – und der Grund war nicht, was er zuerst schien.**
  Im Lauf zu PR #397 fielen zwei Anmerkungs-Tests: einer an der Zeitgrenze, der nächste mit
  `ENOTEMPTY` beim Aufräumen. Derselbe Stand lief zur selben Zeit im Push-Workflow grün. Der erste
  Verdacht – ein Verzeichnisname aus der Prozess-ID, der zwei Läufe kollidieren lässt – war eine
  Hypothese und blieb es: Die Messung zeigte eine einfachere Kette. Der Test schreibt absichtlich
  rund 275 MB, um eine 50-MB-Grenze zu erreichen (lokal 1,2 s, auf dem Runner über 5 s); läuft er in
  die Zeitgrenze, schreibt seine Schleife **weiter**, während der nächste Test schon aufräumt – und
  `fs.rm` mit `force` schützt nur gegen „gibt es nicht", **nicht** gegen „ist nicht leer"
  (nachgestellt in 60 von 60 Durchgängen). Drei Änderungen, alle nur an der Testumgebung: Die beiden
  langsamen Tests bekommen eine begründete Zeitgrenze von 30 s; ein gemeinsamer Helfer
  (`testHilfen/tempAblage.ts`) würfelt für **alle sieben** Testdateien mit diesem Muster ein
  eindeutiges Verzeichnis je Lauf, räumt mit Wiederholungen und am Ende von selbst auf. Am
  Produktivcode der Anmerkungen ist nichts geändert.

- **Drei Stellen, an denen dieselbe Regel ein zweites Mal stand (#396).** Gefunden bei der
  Dopplungs-Suche zum Arrangement-Umbau, alle drei ohne sichtbare Auswirkung – aber alle drei von
  der Sorte, die später teuer wird:
  - Das **Tempo-Speichern** baute den Lese-Schreib-Zyklus nach, statt die gemeinsame Funktion zu
    benutzen – und zwar die gefährlichste Regel des Projekts (ein unvollständiger Schreibvorgang
    löscht Tonart und Dauer für das ganze Team).
  - Die **Liedquellen** wurden bei jedem geöffneten Lied neu geholt, während dieselbe Antwort für
    die Abwesenheitsgründe längst eine Minute gemerkt wird.
  - Dabei fiel auf: Das **Abmelden** räumte die Abwesenheitsgründe nicht weg. Sie kamen mit #177
    dazu und wurden in die Aufräum-Liste nicht eingetragen – in genau dem Modul, das gegen diesen
    Fehler gebaut wurde. Jetzt prüft es ein Test.

  Dazu eine Testlücke, die nur eine Gegenprobe zeigen konnte: Niemand belegte, dass das eingestellte
  **Tempo** in ChurchTools ankommt. Der Endpunkt war über seine Fehlerpfade geprüft, nicht über
  seine Wirkung.

- **„Neues Lied" warnte während des Anlegens vor dem eigenen Werk (#395).** Wer ein Lied aus SongSelect
  anlegte, sah für ein paar Sekunden „„<Titel>" gibt es schon. Anlegen geht trotzdem …" – für ein Lied,
  das es vorher nicht gab. `useLiedAnlegen` verwirft die Bibliothek, sobald das Lied in ChurchTools
  steht; danach läuft aber noch der Notenblatt-Download, und solange bleibt das Formular sichtbar. Die
  Warnung fand also den eben angelegten Eintrag. Sie ruht jetzt, solange das Anlegen läuft – wer
  gedrückt hat, kann den Namen ohnehin nicht mehr ändern. Beim **Ändern** eines Liedes gab es den
  Fehler nicht: Dort schließt das Blatt sofort, und das eigene Lied ist von der Suche ausgenommen.

## [2.24.1] – 2026-09-05

### Behoben

- **429 ist eine Drosselung – jetzt an allen sechs Stellen (#383).** `ctAjax` (SongSelect-Suche und
  -Download, Lied-Kategorien, Liedtext-Vorschau) und das CSRF-Token machten aus einer Drosselung von
  ChurchTools einen „abgelehnt"-Serverfehler; der Wiederholversuch beim Token schickte 300 ms später
  die nächste Anfrage in dieselbe Bremse. Beide werfen jetzt wie `ctGet`, Datei-Download, Schreibpfad
  und Anmeldung `CtOverloadedError` mit `Retry-After`; die Drosselung wird nicht wiederholt.

### Geändert

- **Prod-Update mit Trockenlauf (#387).** `UPDATE.md`, `docs/betrieb/DEPLOYMENT.md`, die
  Störungshilfe und die Entwickler-Notizen beschreiben denselben Schritt 0: **erst**
  `docker pull …:2`, **dann** den laufenden Container anfassen – und was `denied: denied` bedeutet
  (`docker logout ghcr.io`). Die Doppelklick-Skripte `update.command`/`update.bat` machten es schon
  richtig (`compose pull` bricht vor `up -d` ab).
- **Staging-Image auch für `fix/**`-Branches (#386)\*\* – Fehlerbehebungen sind vor dem Merge auf der
  Test-Instanz durchklickbar.
- **`container_name` der ECG-Prod-Compose heißt `worship-charts` (#385)** – wie der laufende Container.
- **`CHURCHTOOLS_LOGIN_TOKEN` ist als reines Entwickler-Werkzeug gekennzeichnet (#384).** Der Server
  liest die Variable nicht; `.env.example` sagt das jetzt, damit hostende Gemeinden keinen zwecklosen
  Token anlegen.

## [2.24.0] – 2026-09-05

### Neu

- **Nach dem Anlegen gleich das Notenblatt schreiben (#322, 04.09.2026).** Ein selbst eingetipptes Lied
  war bisher nach dem Anlegen **leer** – man musste es öffnen, eine Version anlegen und dann den Text
  tippen. Jetzt steht in der Erfolgsansicht **„Notenblatt schreiben"**: Der Editor öffnet sich mit Titel,
  Tonart und CCLI-Nummer als Gerüst, Speichern legt das **Original**-Notenblatt an – im Liederheft wie im
  Ablauf. Bei einem Lied aus SongSelect heißt der Knopf **„Notenblatt bearbeiten"** und zeigt das geholte
  Blatt zum Anpassen.

  **Ein Angebot, kein Schritt** (Entscheidung Alwin): Der Editor öffnet sich nur auf den Knopf, nie von
  selbst – wer den Text später tippt oder gar keinen braucht, wird nicht aufgehalten.

  **Auch im Stammdaten-Blatt** (Stift im Liederheft, „Stammdaten …" im Lied-Menü) steht jetzt
  **„Notenblatt bearbeiten"** – der Weg zum Text ohne den Umweg Öffnen → Neue Version. Geschrieben wird
  das Original des Arrangements; eigene Fassungen bleiben unangetastet.

  Technisch schreibt das dieselbe Stelle wie der SongSelect-Import: pro Arrangement genau ein Original,
  erst hochladen, dann das alte ersetzen, die eigenen Fassungen bleiben unangetastet.

## [2.23.0] – 2026-09-04

### Neu

- **Liedtext-Vorschau beim Einfügen (#379).** Heißen mehrere Lieder gleich und ist der Autor
  unbekannt oder ebenfalls gleich, war die Entscheidung ohne Öffnen nicht zu treffen. Jetzt zeigt ein
  Antippen im Dialog **„Lied hinzufügen"** zuerst den **Liedtext**, und darin steht der Knopf zum
  Einfügen – nach dem Vorbild von ProPresenter. Der Text ist damit die Entscheidungsgrundlage, nicht
  eine Randnotiz.

  Bei **SongSelect** wirkt das am stärksten: Eine Titelsuche liefert dort bis zu 100 Treffer, viele mit
  demselben Namen. Die Vorschau zeigt CCLIs Text **mit den Abschnitten** („Vers 1", „Chorus 1"), dazu
  Autoren, CCLI-Nummer und den Lizenzhinweis von CCLI, der mit jedem Text mitkommt.

  **Der kurze Weg bleibt:** In der Bibliotheksliste steht neben jedem Lied weiter ein **„+"** – ein
  Tipp, sofort im Ablauf, ohne Umweg. Im Gottesdienst zählt das.

  **Abgerufen wird nur, was du wirklich ansiehst.** Beim Durchsehen der Liste entsteht keine einzige
  Anfrage, und ein Lied, das du zweimal öffnest, wird nur einmal geholt. Für die eigenen Lieder nutzt
  der Server ohnehin den Bestand, den die Liedtextsuche schon angelegt hat.

  **Der ganze Text, mit Abschnitten** (04.09.2026): Bei eigenen Liedern zeigte die Vorschau erst nur
  einen gekürzten Anfang in einer Zeile. Jetzt steht der komplette Liedtext da – Vers 1, Chorus, Bridge,
  so wie das Blatt sie kennt –, scrollbar. Alwin: „Manchmal braucht man genau den Chorus und die eine
  Passage, um auf das Lied zu kommen."

  **Der Pfeil in der Vorschau führt zur Liste, der Knopf unten heißt „Abbrechen"** (04.09.2026) – er
  verlässt die Suche. Vorher hieß er beim Verknüpfen „Zurück" und tat dasselbe wie der Pfeil scheinbar,
  in Wahrheit aber etwas anderes: Er warf einen zwei Schritte zurück.

- **„Neues Lied" im Liederheft öffnet zuerst die Suche (#378, 04.09.2026).** Dieselbe Suche wie im
  Ablauf: Titel oder CCLI-Nummer tippen. Liegt das Lied schon bei euch, öffnet ein Tipp das Blatt – nichts
  anzulegen. Ein SongSelect-Treffer führt ins vorbelegte Formular, **„Selbst eintippen"** oben rechts ins
  leere – mit dem Suchbegriff als Titel, denn was man getippt und nirgends gefunden hat, ist mit hoher
  Wahrscheinlichkeit der Titel. Vorher kam hier direkt das leere Formular.

- **Ein Suchfeld, eine Liste, zwei Knöpfe je Zeile (#378).** Beim Einfügen eines Liedes tippst du Titel,
  Autor **oder CCLI-Nummer** – und das Lied erscheint. Eigene Lieder stehen oben, SongSelect-Treffer
  darunter mit eigener Überschrift und der Nummer in der Zeile, damit man die Herkunft sieht. **Jede Zeile
  hat ein Auge und ein Plus:** Das Auge (oder ein Tipp auf die Zeile) öffnet die Liedtext-Vorschau, das
  Plus fügt sofort ein – bei einem SongSelect-Treffer öffnet es „Neues Lied" vorbelegt, du wählst die
  Kategorie, und das Lied steht angelegt im Ablauf.

  **Die CCLI-Nummer gehört jetzt zur Bibliothekssuche.** Liegt das Lied schon bei euch, findet es die
  Bibliothek über seine Nummer – SongSelect wird dann gar nicht gefragt und es entsteht kein Doppel.

  **Findet die Bibliothek nichts, sucht SongSelect von selbst mit** – dann ist die Anfrage ja nötig.
  Findet sie etwas, steht am Ende der Liste eine dezente Zeile **„Bei SongSelect nach … suchen"**; ein
  Tipp darauf oder die Eingabetaste holt die Treffer nach. Ebenso dezent am Ende: **„Auch in den Liedtexten
  nach … suchen"**. So kostet der häufigste Fall („das Lied ist bei uns") keine einzige Anfrage an CCLI.

  Zwei Anläufe davor: ein **Umschalter** „Bibliothek · Liedtexte · SongSelect" über der Liste (verlangte
  die Entscheidung, _wo_ gesucht wird, vor dem Tippen) und danach **Angebots-Knöpfe** unter der Liste
  (wirkten wie Aktionen zwischen den Treffern). Beides nach Alwins Rückmeldung am 03./04.09.2026 wieder
  ausgebaut – jetzt ist es eine Liste, in der das Lied einfach erscheint.

  **SongSelect gibt es nur dort, wo aus einem Treffer ein Lied werden kann:** in „Lied hinzufügen". Beim
  **Verknüpfen** und im **Liederheft** fehlt es mit Absicht – einem vorhandenen Ablaufpunkt kann kein neu
  angelegtes Lied zugeordnet werden, und im Liederheft schlägt man nach. Ohne SongSelect-Lizenz erscheint
  das Angebot ebenfalls nicht. Die Liedtexte gibt es überall – Suchen darf jeder.

  **Das Blatt „Neues Lied" ist dadurch einfacher geworden:** Die vorgeschaltete Frage „Bei SongSelect
  suchen oder selbst eintippen?" ist weg. „Neues Lied" führt direkt ins leere Formular, und ein Treffer
  aus SongSelect öffnet dasselbe Formular gefüllt. Damit gibt es die SongSelect-Suche genau **einmal**.

  Kleinigkeit am Rand: Der Zähler schreibt bei einem einzigen Lied jetzt **„1 Lied"** statt „1 Lieder";
  der Fehler stand seit #322 drin und fiel bei 49 Liedern nie auf.

### Geändert

- **Die Suche im Liedtext gibt es jetzt auch beim Einfügen (#378)** – als dasselbe Angebot wie im
  Liederheft: **„Auch in den Liedtexten nach … suchen"** unter der Liste, ab **drei Zeichen**. Sie läuft
  nie von selbst, denn beim ersten Mal holt sie jeden Liedtext einmal von ChurchTools. Das bleibt der
  schonende Weg gegenüber ChurchTools, das uns bei zu vielen Anfragen bremst.

### Behoben

- **Die Suche im Liedtext konnte die falsche Fassung eines Liedes durchsuchen (#379).** Wer über die App
  eine eigene Fassung eines Notenblatts angelegt hat, hatte am Arrangement zwei ChordPro-Dateien: das
  Original und die bearbeitete Fassung. Der Suchindex sollte immer das Original nehmen, erkannte aber nur
  das heutige Namensmuster – **ältere Bestandsfassungen** („… (ECG).chordpro", „… — Bearbeitet.chordpro")
  gingen als Original durch. Stand so eine Datei in der Antwort von ChurchTools vor dem Original, wurde
  der bearbeitete Text durchsucht statt des echten.

  Gefunden beim Bau der Vorschau, weil dieselbe Regel dort noch einmal gebraucht wurde – und sie gab es
  längst als geprüfte Funktion. Jetzt nutzen beide Stellen sie, statt sie nachzubauen.

## [2.22.0] – 2026-09-03

### Neu

- **Bei der Liedsuche stehen Titel-Treffer zuerst.** Gesucht wird in Titel **und** Autor; bisher stand
  die Liste rein alphabetisch, ein Lied mit dem Wort nur im Autor konnte also vor dem stehen, das es im
  Titel hat. Wer ein Wort eintippt, meint fast immer den Titel.

  Bei **Häufigkeit** und **Zuletzt** gewinnen weiter die Zahlen – sonst wäre der Umschalter wirkungslos.
  Dort entscheidet die Trefferart nur bei Gleichstand.

- **Man kann jetzt im Liedtext suchen (#322).** Wer nur eine Zeile im Kopf hat, aber nicht den Titel,
  tippt sie ins Suchfeld im Liederheft und wählt darunter **„Auch im Liedtext nach … suchen"**. Die
  Treffer erscheinen mit der **Fundstelle**, sodass man sieht, warum ein Lied dabei ist.

  Beim ersten Mal dauert es einen Moment: Die App holt dafür jeden Liedtext einmal von ChurchTools.
  Danach ist es sofort da – der Bestand wird eine Stunde vorgehalten.

  **Warum es nicht einfach mitläuft:** Weder ChurchTools noch CCLI können im Liedtext suchen – gemessen
  am 13.08.2026: Ein Wort aus dem Text ergab bei ChurchTools 0 Treffer, dasselbe Wort aus dem Titel 1.
  Die Texte liegen dort als Datei am Arrangement. Unsere App durchsucht sie deshalb selbst, und das
  kostet einmal einen Durchgang durch alle Lieder. Ein Angebot auf Knopfdruck statt bei jedem
  Tastendruck ist der schonende Weg – auch gegenüber ChurchTools, das uns bei zu vielen Anfragen
  bremst.

- **Die Stammdaten eines Liedes lassen sich in der App ändern (#322).** Im Lied-Menü steht unter
  „Dateien …" nun **„Stammdaten …"**, und im Liederheft gibt es je Zeile einen Stift. Dort ändert man
  **Name, Kategorie, Autor, CCLI-Nummer und Copyright** – ohne den Umweg über ChurchTools.

  **Gespeichert wird nur, was du geändert hast.** Ein Feld, das du leerst, wird auch in ChurchTools
  leer; alles andere bleibt unangetastet. Das ist kein Selbstläufer: ChurchTools ersetzt beim
  Speichern den **ganzen** Datensatz, und alles, was nicht mitgeschickt wird, ist danach weg. Die App
  liest deshalb vor jedem Speichern den aktuellen Stand und legt nur deine Änderung darüber – wer
  einen Liednamen korrigiert, verliert dabei nicht den Autor.

  **Ein Lied kann hier auch gelöscht werden** – mit einer Rückfrage, die sagt, was mitgeht:
  Arrangements, Notenblätter und Dateien, und im Ablauf fehlt es danach. Über die App ist das nicht
  rückholbar. Nach dem Löschen aus einem geöffneten Lied heraus schließt sich die Ansicht.

  Zur Wahl stehen wieder nur die Kategorien, in denen ChurchTools dich arbeiten lässt – und zwar für
  **beide** Seiten: Du kannst nur Lieder ändern, die in einer deiner Kategorien liegen, und nur in
  eine deiner Kategorien verschieben. Eine CCLI-Nummer, die ein **anderes** Lied schon hat, wird
  abgelehnt; die eigene Nummer bleibt selbstverständlich erlaubt.

  **Ein Notiz-Feld gibt es bewusst nicht:** ChurchTools speichert die Lied-Notiz über diesen Weg gar
  nicht (gemessen) und hat sie selbst als veraltet markiert. Ein Feld, das nichts behält, wäre eine
  Falle.

- **Lieder lassen sich in der App anlegen (#322).** Im Liederheft steht rechts unter der Suche
  **„Neues Lied"**, und
  beim Bearbeiten eines Ablaufs gibt es unter „Hinzufügen → Lied" den Punkt **„Neues Lied anlegen …"**.
  Beides sieht nur, wer in ChurchTools Lieder bearbeiten darf.

  **Gesucht wird beim Tippen.** Ein Knopfdruck ist nicht mehr nötig; die App wartet kurz, bis man
  aufhört zu tippen, und sucht dann. Der Knopf bleibt daneben – er löst sofort aus.

  **Suchen geht mit dem Titel ODER mit der CCLI-Nummer** – im selben Feld. Text landet in der Suche
  nach dem Namen, reine Ziffern gehen direkt an die Nummer: Das ergibt genau einen Treffer statt einer
  langen Liste, denn die Titelsuche von SongSelect ist unscharf (147 Treffer für „Wo ich auch stehe"). Der
  Knopf heißt dann „Abfragen" statt „Suchen", und findet SongSelect zu der Nummer nichts, nennt der Hinweis
  den anderen Weg. Beim Tippen wird eine Nummer erst abgefragt, wenn sie **sieben Stellen** hat – so
  lang sind alle 46 Nummern im Bestand (nachgezählt). Sonst stünde viermal „nicht gefunden" da, während
  man noch tippt. Kürzere Nummern gehen weiter über den Knopf.

  **Zwei gleichrangige Wege.** Entweder **bei SongSelect suchen** – dann kommen Titel, Autoren, Nummer,
  Copyright und Tonart mit, und nach dem Anlegen holt die App auch gleich **das Notenblatt**, sodass
  das Lied sofort Akkorde hat. Oder **selbst eintippen**, für eigene Lieder, Übersetzungen und alles,
  was nicht bei CCLI steht. Ohne SongSelect-Lizenz gibt es nur den zweiten Weg – und keinen Knopf,
  der ins Leere führt.

  **Die Kategorie ist ein Pflichtfeld ohne Vorbelegung.** Zur Wahl stehen genau die Kategorien, in
  denen ChurchTools dich arbeiten lässt. Ist dir keine freigegeben, sagt die App das, statt ein
  Formular anzubieten, das am Ende abgelehnt würde.

  **Gleiche Namen sind erlaubt, gleiche CCLI-Nummern nicht.** Ein Lied darf so heißen wie ein
  vorhandenes – Übersetzungen und zweite Fassungen sind normal, es kommt nur eine Warnung. Eine
  CCLI-Nummer, die es schon gibt, lehnt die App ab und nennt das Lied, das sie hat.

  Nach dem Anlegen entscheidest du, wie es weitergeht: **Lied öffnen**, **noch ein Lied anlegen** oder
  **fertig**.

  **Was nicht glattgebügelt wird:** Ein Lied entsteht in ChurchTools in mehreren Schritten, und
  ChurchTools kennt dafür keine Transaktion. Klappt der Ablauf-Eintrag nicht oder kommt das Notenblatt
  nicht, steht das Lied trotzdem da – und die App sagt genau, was fehlt, statt einen Fehler zu melden,
  der wie „nichts passiert" aussieht. Nach einem unklaren Fehlschlag heißt der Knopf „Trotzdem erneut
  anlegen": Ein beiläufiger zweiter Versuch würde das Lied doppelt anlegen.

- **Das Notenblatt lässt sich aus CCLI SongSelect holen (#322).** Hat ein Lied eine CCLI-Nummer und
  eure Gemeinde die SongSelect-Integration, steht in „Dateien …" ein zweiter Knopf:
  **„Notenblatt aus SongSelect holen …"**. ChurchTools holt es dann bei CCLI – **in der Tonart des
  Arrangements**, denn CCLI transponiert beim Herunterladen.

  **Der Knopf erscheint nur, wenn das Arrangement noch kein Notenblatt hat.** Ist schon eines da,
  gäbe es nichts zu holen – er würde es durch dasselbe ersetzen. Zum Auffrischen bleibt der Weg über
  ChurchTools.

  Zum Transponieren braucht man ihn übrigens **nicht**: Die App rechnet die Tonart selbst um, sofort
  und ohne Netz. Verschiedene Tonarten gehören in **verschiedene Arrangements** – dort holt jedes
  seine eigene Fassung.

- **Die Dateien eines Liedes lassen sich in der App verwalten (#321).** Im Lied-Menü gibt es
  **„Dateien …"** – dort stehen alle Dateien des Arrangements: das Notenblatt als ChordPro, die
  Versionen, PDFs und Bilder. **Auch Dateien, die die App bisher gar nicht zeigte** (z. B. eine
  Aufnahme als MP3), sind dort zu sehen.

  Die Liste nennt jede Datei bei ihrem sprechenden Namen – **„Notenblatt (ChordPro)"** oder
  **„Version „Akustik""** –, den technischen Dateinamen klein darunter, damit man sie in ChurchTools
  wiederfindet. Die Größe steht nur dort, wo ChurchTools sie mitliefert.

  Antippen lädt eine Datei aufs Gerät (auf dem iPad über das Teilen-Menü). Über **„Datei
  hinzufügen …"** kommt eine neue hinein – ein neues PDF steht danach sofort im Menü unter
  „Anzeige" zur Auswahl. Der Papierkorb rechts löscht, **immer mit Rückfrage**, und die Rückfrage
  sagt, was danach fehlt: Beim ChordPro etwa, dass die App für dieses Arrangement keine Akkorde mehr
  zeigt.

  Sichtbar ist das nur, wer in ChurchTools Lieder bearbeiten darf. Zu große Dateien (über 50 MB)
  werden **vor** dem Hochladen abgelehnt, und bei einem Namen, den es schon gibt, kommt eine
  Warnung: ChurchTools ersetzt nicht, die Datei läge danach zweimal da.

### Behoben

- **Eine abgelaufene ChurchTools-Anmeldung führt wieder zur Anmeldemaske (#381).** Wer die App offen
  ließ, bis die ChurchTools-Sitzung ablief, landete in einer Sackgasse: Die App hielt einen für
  angemeldet, zeigte aber „kein Zugriff" – heraus kam man nur durch Löschen der Website-Daten.

  **Die Ursache lag nicht in der App: ChurchTools hat mit einer Aktualisierung sein
  Sitzungs-Merkmal umbenannt** und das alte dabei aktiv gelöscht. Die App suchte nach dem alten
  Namen und fand nichts – deshalb liess sich **gar nicht mehr anmelden** („Der Server antwortet
  gerade nicht"), obwohl das Passwort stimmte und ChurchTools selbst einwandfrei lief.

  Wer noch angemeldet war, war ab dem Moment mit einem entwerteten Merkmal unterwegs. Auf die Frage
  „wer ist angemeldet?" antwortete ChurchTools dann nicht mehr mit „niemand", sondern mit einem
  Platzhalter-Nutzer namens „Anonymous" – also scheinbar gültig. Der gesamte Schutz gegen Aussperren
  hing aber an dieser „niemand"-Antwort. Gemessen am 03.09.2026 an ChurchTools 3.136.2.

  Die App kennt jetzt beide Namensformen und bevorzugt die neuere – eine künftige dritte Fassung
  trägt sie damit von selbst.

  Erkennbar war das daran, dass beide Instanzen gleichzeitig betroffen waren, während die
  produktive App seit Wochen unveränderten Code auslieferte.

  Die App prüft jetzt an einer Stelle, ob die Antwort überhaupt eine Person beschreibt. Damit
  greifen alle vorhandenen Vorkehrungen wieder – ohne dass eine davon angefasst werden musste.

- **Ein fehlgeschlagener Login hinterlässt jetzt eine Spur im Protokoll (#381).** Zwei Fehlerfälle
  beim Anmelden waren stumm: Im Container-Protokoll stand nichts, obwohl die App „Der Server
  antwortet gerade nicht" zeigte. Damit war die häufigste Störung überhaupt nicht aufklärbar. Der
  echte ChurchTools-Statuscode steht nun im Protokoll und in der Meldung. Falsche Zugangsdaten
  werden weiterhin **nicht** protokolliert – das würde nur Rauschen erzeugen.

- **Auch beim Anmelden wird eine Drosselung als solche gemeldet (#381).** Bremste ChurchTools den
  Anmeldeversuch aus, stand da „am Passwort liegt es nicht" statt „bitte einen Moment warten".
  Damit gilt die Regel jetzt an allen vier Stellen: Lesen, Datei-Download, Schreiben und Anmelden.

- **Auch beim Speichern wird eine Drosselung jetzt als solche gemeldet.** Bremste ChurchTools einen
  Schreibvorgang aus (Lied anlegen, Datei hochladen, Tempo speichern), stand da „fehlgeschlagen" – statt
  „ChurchTools bremst uns gerade aus, bitte einen Moment warten". Das eine klingt nach einem Fehler, den
  man nicht lösen kann, das andere nach „gleich nochmal". Damit galt die Regel beim Lesen, beim
  Datei-Download und beim Schreiben – der Anmeldepfad kam mit #381 als vierte Stelle dazu.

- **Datei-Downloads erkannten eine Drosselung durch ChurchTools nicht.** Aufgefallen beim Bau der
  Textsuche: Ein `429` („zu viele Anfragen") wurde im Datei-Pfad wie ein normaler Serverfehler
  behandelt. Damit konnte ein Vorgang, der viele Dateien lädt, die Bremse nicht erkennen und schickte
  weiter Anfragen in ein erschöpftes Limit – genau das Muster, das im Juli die ganze App lahmgelegt hat.
  Die Regel gilt jetzt für Dateien genauso wie für alle anderen Abfragen.

- **Die Kopfzeile zeigte eine andere Überschrift als das Blatt** (gemeldet von Alwin). Sichtbar wurde
  es an einer überzähligen Klammer: „Die Schöpfung singt (Grosser Gott)**]**" oben, aber korrekt auf dem
  Blatt. Die Klammer steht tatsächlich im Original-ChordPro, das von CCLI kommt
  (`{title: … (Grosser Gott)]}`); die von der App gepflegte Version hat sie nicht.

  Der Fehler war, dass es **zwei Wege zur Überschrift** gab: Das Blatt las sie aus dem gerade
  angezeigten Text, die Kopfzeile aus dem Original. Bei einem Lied mit eigener Version standen damit
  zwei verschiedene Titel übereinander. Jetzt gehen beide durch dieselbe Funktion – wie es der
  Kommentar an dieser Funktion ohnehin versprach.

  **Die Klammer selbst bleibt sichtbar, wenn man das Original ansieht** – sie steht in der Datei, und
  die App zeigt, was drinsteht. Korrigieren lässt sie sich in ChurchTools oder in der Version.

- **„Neues Lied" sieht im Ablauf jetzt genauso aus wie im Liederheft**: eine ruhige Textaktion oben
  rechts statt einer breiten Karte, die neben der Liedliste wie ein eigener Menüpunkt wirkte. Der Stil
  liegt als gemeinsamer Baustein an einer Stelle.

- **Die Kopfzeilen waren unterschiedlich hoch** (gemeldet von Alwin). Bis auf 52 Pixel schrumpfte eine
  Leiste ohne Aktions-Knopf, während eine mit Knopf 63 Pixel hoch war – beim Wechsel zwischen
  „Termine", „Lieder" und „Mehr" sprang die Leiste sichtbar. Grund: Der Inhalt bestimmte die Höhe, und
  ein Knopf ist höher als eine Zeile Text.

  Jetzt hat die Kopfzeile eine feste Inhaltshöhe – gemessen mit dem echten CSS: **63 Pixel in allen
  Fällen**, mit Aktion, ohne Aktion und mit Untertitel. Aufgefallen ist es, als das Liederheft seine
  erste Kopfzeilen-Aktion bekam; betroffen war aber die ganze App.

- **„Neues Lied" sitzt nicht mehr in der Kopfzeile**, sondern im Listenkopf – **auf einer Höhe mit der
  Liedanzahl**, links „49 Lieder", rechts „Neues Lied". Die Zeile steht über dem Bereich, der beim
  Aktualisieren nach unten gezogen wird, und bleibt deshalb sichtbar: beim Blättern und auch dann, wenn
  die Suche **keinen Treffer** hat – also genau in dem Moment, in dem ein Lied fehlt.

- **Die CCLI-Suche stürzte beim ersten Treffer ab** (`e.map is not a function`, #322). Der Client
  erwartete eine Liste, der Server liefert `{treffer, gesamt, vollstaendig}` – und über die
  HTTP-Grenze prüft TypeScript nichts nach, `apiFetch<T>` ist dort nur eine Behauptung. Der Typ steht
  jetzt in `@shared/types` (`SongSelectSuchergebnis`), also nutzen Server und Oberfläche dieselbe
  Definition.

  Der Test hat es nicht gefunden, weil sein Mock **dieselbe falsche Annahme** hatte wie der Code.
  Die Testdaten sind jetzt gegen den geteilten Typ typisiert – so kann ein Mock die Form nicht mehr
  erfinden. Dazu drei Tests, die die Trefferliste wirklich rendern.

  Nebenbei aufgefallen: Der Hinweis „Liste unvollständig" rechnete mit einem geratenen
  `treffer.length >= 100`, obwohl der Server `vollstaendig` und `gesamt` mitliefert. Jetzt nennt der
  Hinweis die echte Zahl („CCLI hat 147 Treffer, angezeigt werden 100").

### Intern

- **Die Lied-Kategorien stehen der App zur Verfügung (#322, Schritt 7).** Grundlage für das Anlegen
  von Liedern: Der Server kennt die Kategorien der Instanz **mit Namen** und weiß, in welchen davon
  der Anmeldete arbeiten darf. Zu sehen ist das in der Kategorie-Auswahl des Anlege-Formulars.

  Bemerkenswert daran ist, wo die Namen herkommen: Einen `/api`-Endpunkt für Lied-Kategorien gibt es
  **nicht** (fünf Pfade geprüft, alle 404). Sie stecken in `getMasterData` der alten
  ChurchTools-Schnittstelle. Fällt die aus, werden die Kategorien aus den vorhandenen Liedern
  gebildet – das zeigt allerdings nur, was auch benutzt wird: Bei der ECG liegen alle 49 Lieder in
  „Aktive Songs", die Kategorie „Inaktive Songs" käme dort nicht vor.

- **`ctAjax.ts` ist die einzige Stelle, die die alte ChurchTools-Schnittstelle anspricht.** Sie stand
  privat in `ctSongSelect.ts`; mit den Kategorien kam ein zweiter Nutzer. Die Fehlermeldungen bleiben
  beim Aufrufer, damit ein Fehler beim Liedersuchen weiter anders klingt als einer beim Laden der
  Kategorien.

- **Der Server legt Lieder an (#322, Schritt 10a).** `POST /api/songs` legt ein Lied **samt
  Arrangement** an und trägt es auf Wunsch gleich in den Ablauf eines Termins ein.

  Die Sorgfalt steckt in den halben Durchläufen: ChurchTools kennt keine Transaktion. Scheitert das
  Arrangement, liegt dort ein Lied ohne eines – die Meldung sagt genau das und warnt vor einem
  zweiten Versuch, der es doppeln würde. Scheitert nur der Ablauf-Eintrag, ist das kein Fehler: Das
  Lied existiert, und die Antwort sagt beides. Doppelte CCLI-Nummern und fremde Kategorien lehnt der
  Server selbst ab, nicht erst das Formular.

- **Die Stammdaten-Felder gibt es genau einmal** (`SongFields`) – „Neues Lied" und „Stammdaten ändern"
  zeigen dieselben fünf Angaben. Als zwei Formulare nebeneinander wäre jede Korrektur an einem davon
  gelandet. Die Regeln beider Formulare liegen zusammen in `utils/liedFormular.ts`, der Schreibweg in
  `services/songVerwaltung.ts` (vorher `songErstellen.ts` – der Name stimmte nicht mehr).

- **`songWritePayload` baut den Lied-`PUT` aus dem gelesenen Ist-Zustand** – die dritte riskante reine
  Funktion des Projekts nach `agendaItemWritePayload` und `arrangementWritePayload`. Gemessen an der
  ChurchTools-Test-Instanz: Ein `PUT {name, categoryId}` setzte Autor, CCLI-Nummer und Copyright auf
  `null` und `shouldPractice` auf `false`.

  Beim Messen ist mir die Frage zuerst **falsch** geraten: Der erste Versuch schickte nur `{name}` und
  bekam 400, weil `categoryId` Pflicht ist – dass danach alle Felder noch standen, sah nach
  „ungefährlich" aus, obwohl gar nicht geschrieben worden war. Ein Messaufbau, der den geprüften
  Vorgang nicht auslöst, belegt nichts.

- **Auftrag, Ergebnis und Feldgrenzen des Anlegens stehen an EINER Stelle** (`@shared/types`:
  `LiedStammdaten`, `LiedAnlegenAuftrag`, `LiedAngelegt`, `LIED_GRENZEN`). Vorher hätte das Formular
  seine `maxLength` und der Server sein Zod-Schema je eigene Zahlen gehabt – zwei Listen über dieselben
  ChurchTools-Grenzen, von denen die zweite bei einer Änderung vergessen wird. `ctWrite.NeuesLied` ist
  jetzt nur ein anderer Name für `LiedStammdaten`.

- **Ein Lied aus dem Liederheft zu öffnen, passiert nur noch an einer Stelle** (`openLibrarySong` in
  `App.tsx`). Beim Antippen in der Liste und nach dem Anlegen sind es dieselben zwei Zustände; als
  zwei Kopien wäre die nächste Änderung an genau einer davon gelandet.

- **Die geführte Einführung nennt beide neuen Einstiege** (`termine-v3`, `setlist-edit-v2`).
  Nebenbefund dabei, gemessen im ausgelieferten Bundle: Produktiv läuft **v2.20.0**, nicht das in
  Doku und Code-Kommentaren behauptete v2.16.3. Damit ist `chart-v4` sehr wohl draußen – die nächste
  Textänderung an den Chart-Schritten braucht also `chart-v5`. Der irreführende Kommentar in
  `onboarding.ts` ist berichtigt.

## [2.21.0] – 2026-08-11

### Neu

- **Beim Ansehen fremder Notizen lässt sich das Arrangement direkt umschalten.** In der Leiste unten
  steht neben dem Personen-Knopf ein zweiter mit einem Notensymbol: Er führt sofort zur Auswahl der
  Arrangements und Versionen **derselben** Person. Bisher ging das nur über „Andere Person" – man
  musste dieselbe Person noch einmal antippen, obwohl man sie gar nicht wechseln wollte.

### Geändert

- **In „Notizen von …" sagt jetzt jede Angabe, was sie ist.** Eine Zeile hieß „Version „Original" ·
  Akkorde & Text" – drei Begriffe, durch Punkte getrennt, und keiner sagte, wofür er steht. Bei einem
  Lied mit zwei Arrangements sahen zwei verschiedene Zeilen dadurch **völlig gleich** aus.

  Jetzt steht das Arrangement oben, Version und Anzeige darunter – mit denselben Wörtern wie im
  Lied-Menü:

  > **Arrangement: Test**
  > Version: Original · Anzeige: Akkorde & Text

  Bei Liedern mit nur einem Arrangement bleibt die Zeile kurz; dort unterscheidet der Name nichts.
  Notizen aus der Zeit vor den Arrangements stehen unter **„Standard"**.

  Der blaue Streifen während des Ansehens und die Meldung nach dem Übernehmen benutzen **dieselben
  Wörter** – alle drei holen sie aus einer gemeinsamen Stelle, statt sie getrennt zu formulieren.

## [2.20.0] – 2026-08-11

### Behoben

- **Team-Notizen: Die Striche eines Kollegen sind auch dann zu finden, wenn er ein anderes
  Arrangement gewählt hat (#320).** Seit v2.19.0 gehören Anmerkungen zum Arrangement – beim Ansehen
  fremder Notizen fehlte diese Angabe aber noch, und man suchte unter einem Schlüssel, den es beim
  Kollegen nicht gab. In der Ebenen-Auswahl stehen zwei Arrangements mit gleichnamigen Versionen
  jetzt getrennt, statt zu einer Ebene zu verschmelzen.

  Betroffen war auch das **Übernehmen**: „Zusammenführen" und „Ersetzen" taten nichts, weil sie
  unter demselben unvollständigen Schlüssel lasen und schrieben.

- **Der Stift-Marker im Lied-Menü war verschwunden.** Neben einer Version zeigt ein kleiner Stift,
  dass du dort Notizen hast – seit v2.19.0 suchte er unter dem alten Schlüssel, während gespeichert
  längst mit Arrangement wird. Er erschien deshalb nie mehr, ohne Fehlermeldung.

## [2.19.0] – 2026-08-11

### Behoben

- **Das Vollbild behält jetzt die Vergrößerung (#319).** Wer hineingezoomt hat und in die Mitte
  tippt, bekommt die Leisten ausgeblendet und die Seite bildschirmfüllend – **die Vergrößerung
  bleibt, wie sie ist.** Bisher wurde sie dabei zurückgesetzt.

  Das war ein Missverständnis von mir: Der ursprüngliche Bericht („Text wird verdeckt") führte zu
  einem automatischen Einpassen beim Umschalten. Nötig war davon nur die eine Hälfte – dass die
  Seite ihren Rahmen nicht mehr überragt. Die erledigt eine andere Stelle; das Einpassen war
  überflüssig und ist entfallen.

### Neu

- **Das Arrangement lässt sich umschalten (#320).** Hat ein Lied mehrere, stehen sie im Lied-Menü
  unter **Arrangement** – über der Version, weil die Versionen ChordPro-Dateien _innerhalb_ eines
  Arrangements sind. Mit dem Wechsel gelten Tonart, Tempo und Dateien des neuen.

  **Der Wechsel gilt nur für dich.** In ChurchTools wird nichts geändert – ein Tippen im
  Gottesdienst stellt nicht den Ablauf des ganzen Teams um. Wer die andere Fassung für alle
  festlegen will, tut das beim Bearbeiten des Ablaufs. Die Wahl bleibt erhalten und folgt dir aufs
  zweite Gerät; die Wahl zurück auf das Arrangement aus dem Ablauf wird als „keine eigene Wahl"
  gemerkt – ändert das Team den Ablauf später, folgt die App wieder.

  **Der Wechsel geht flott.** Sobald das Lied-Menü offen ist, holt die App die anderen Arrangements
  im Hintergrund – meist ist das neue Blatt dann schon da, wenn man tippt. Dauert es doch, sagt eine
  Leiste „Arrangement wird geladen …"; das alte Blatt bleibt bis dahin stehen, denn ein leeres Blatt
  ist im Gottesdienst das Letzte, was man braucht.

  **Deine Anmerkungen gehören ab jetzt zum Arrangement.** Zwei Arrangements können je eine Version
  „Akustik" haben – gleicher Name, anderes Notenblatt. Bestehende Notizen wurden dem Arrangement
  zugeschlagen, das beim ersten Öffnen gilt; **kopiert, nicht verschoben**, der alte Stand bleibt
  als Sicherung liegen.

- **Das Arrangement steht in der Info-Zeile (#320).** Hat ein Lied in ChurchTools mehrere
  Arrangements („Band", „Akustik" …), sieht man jetzt im Liederheft, welches gerade gilt – neben
  Tonart und Tempo. Bei genau einem erscheint **nichts**: Der Name unterscheidet dann nichts und
  wäre nur Lärm auf einem Blatt, das im Gottesdienst gelesen wird.

  Am Arrangement hängen Tonart, Tempo, Taktart und die Dateien – es ist also nicht bloß ein
  Etikett. Bisher war es in der App unsichtbar. Das **Umschalten** kommt als nächster Schritt.

### Behoben

- **Zeigte ein Ablaufpunkt auf ein gelöschtes Arrangement, passte die gemeldete Nummer nicht zum
  gezeigten Blatt.** Der Server fällt in diesem Fall auf das erste Arrangement zurück, meldete aber
  weiter die Nummer aus dem Ablauf. Bisher kosmetisch – seit die Anmerkungs-Schlüssel diese Nummer
  tragen, hätten die Notizen unter einer falschen gelegen.

- **Die Zählweise folgte nicht aufs zweite Gerät.** Neu in v2.18.0 – und dabei war sie die einzige
  Lied-Einstellung, die nicht mit dem Konto wanderte: Tonart, Kapo, Spalten und Schriftgröße tun es
  längst. Gespeichert war sie, beim Abrufen fiel sie still heraus. Ursache war eine
  **Positivliste der Einstellungs-Namen, die zweimal im Code stand** – beim Hinzufügen wurde keine
  von beiden nachgezogen. Jetzt gibt es sie einmal, und ein Test läuft über die Liste selbst: Ein
  künftiger Name ist damit automatisch mitgeprüft.

## [2.18.0] – 2026-08-10

### Neu

- **Ein Menü für alles rund ums Tempo (#145).** Der Knopf oben rechts – jetzt ein **Metronom**
  statt einer Note – öffnet ein Menü statt nur den Puls zu schalten. Darin:
  - **Das Tempo einstellen** – eine Zahl, vier Wege dorthin: **−** und **+**, direkt **eintippen**
    oder im Takt **mittippen**. „Zurücksetzen" führt zurück auf das Tempo aus ChurchTools.
  - **Sichtbarer Puls** – der lautlose Punkt neben der Tempo-Angabe.
  - **Klick** – ein hörbares Ticken. **▶︎** startet und wird zu **⏸**, „Einzählen" klickt **zwei
    Takte** und hört von selbst auf. Die Eins ist höher und lauter. Der Takt kommt von der
    Audio-Uhr, nicht vom Bildtakt: Ein verspäteter Bildaufbau fällt dem Auge nicht auf, dem Ohr
    sofort.
  - **In ChurchTools speichern** – wer darf, legt das eingestellte Tempo dort ab; dann sehen es
    alle, die das Lied öffnen.

  **Puls und Klick laufen mit dem eingestellten Wert**, nicht mit dem gespeicherten. So hört man ein
  angetipptes Tempo erst und speichert es dann. Beim Blättern zum nächsten Lied gilt wieder dessen
  Tempo.

  **Wie viele Schläge je Takt gezählt werden, lässt sich einstellen.** Ein 6/8-Stück zählt man in
  Zweien und nicht als sechs Achtel; ein schnelles 4/4 zählt man in Zweien statt in Vieren. Im Menü
  steht dafür eine Reihe, und auf den Knöpfen steht die Zahl, die dabei herauskommt: bei 6/8 also
  **6 · 3 · 2**, bei 4/4 nur **4 · 2**. „Auto" fasst bei 6/8, 9/8 und 12/8 je drei Achtel zusammen
  (also 2, 3 bzw. 4 Schläge je Takt), sonst zählt es jeden Schlag. Was in der Taktart nicht aufgeht, trägt einen Strich und ist gesperrt.
  Darunter steht immer, wie schnell es dann tickt („klickt 40 ×/min"). Die Einstellung gilt **pro
  Lied und je Version** – wie Tonart und Spaltenzahl – und bleibt erhalten.

  Die Zahl im Tempo-Feld bleibt davon unberührt – sie geht so nach ChurchTools und bedeutet dort
  für jeden dasselbe, egal wie er zählt. Wer gröber mitzählt und mittippt, muss nichts umrechnen:
  Die App tut es.

  **Beide teilen sich einen Takt.** Wer den Puls laufen lässt und den Klick dazuschaltet, bekommt
  Blitz und Ton auf demselben Schlag – und die betonte Eins an derselben Stelle. Der Klick steigt
  dafür in das laufende Raster ein, statt bei sich selbst anzufangen; „Einzählen" wartet dabei auf
  den nächsten Taktanfang, weil „eins, zwei, drei, vier" nur ab einer Eins Sinn ergibt. Auch der
  **sichtbare Puls markiert jetzt die Eins** – ein deutlich weiterer Blitz zu Beginn jedes Takts.
  Ohne ihn sagt er nur, wie schnell es geht, nicht wo der Takt anfängt.

  Beides ist bewusst **nicht gemerkt**: Beim Öffnen des Liederhefts sind Puls und Klick aus. Ein
  Gerät, das im Gottesdienst von selbst losklickt, wäre eine Panne. Der Metronom-Knopf erscheint
  jetzt auch bei Liedern **ohne** hinterlegtes Tempo – genau dort will man eins nachtragen.

  Am iPhone kann der physische Stummschalter den Klick verstummen lassen; das ist eine Eigenheit
  von iOS und lässt sich aus der App heraus nicht umgehen. Der sichtbare Puls läuft weiter.

- **Tempo-Anzeige und Puls erscheinen auch ohne gespeichertes Tempo.** Bislang hing beides an dem,
  was in ChurchTools stand: Bei einem Lied ohne Tempo konnte man zwar eines antippen und der Klick
  lief damit – zu sehen war aber nichts, bis man gespeichert hatte.

### Behoben

- **Vollbild: Text wurde verdeckt (#319).** Beim Aus- und Einblenden der Leisten ändert sich die
  Höhe der Anzeigefläche – die Seite behielt aber ihre alte Größe und ragte dann hinter die
  Fußzeile. Sie wird jetzt neu eingepasst, auch wenn man direkt nach dem Zoomen tippt. Ein bewusst
  gesetzter Zoom geht dabei **nicht** verloren: Er kommt zurück, sobald man wieder auf die Seite
  blättert. Am deutlichsten war das in einem hohen Fenster am großen Bildschirm; am Handy im
  Hochformat begrenzt die Breite und der Fehler blieb unsichtbar. (Gemeldet direkt nach v2.17.0;
  zwei Anläufe davor griffen nicht, weil die Ursache eine dreifache war und nicht nur der Zoom.)

## [2.17.0] – 2026-08-07

### Behoben

- **Beim Abmelden werden jetzt alle Daten der Sitzung verworfen.** Der Server merkt sich zu jeder
  Anmeldung drei Dinge kurzzeitig: Konto-Nummer, Berechtigungen und ein Sicherheits-Token. Beim
  Abmelden wurde bisher nur das erste weggeworfen – die Berechtigungen blieben bis zu fünf Minuten
  stehen. Im Alltag fiel das nicht auf, weil die App-Sitzung beim Abmelden ohnehin endet; sauber war
  es nicht.

### Neu

- **Ein Tipp in die Mitte blendet die Leisten aus (#319).** Kopf- und Fußzeile verschwinden, das
  Liedblatt bekommt die ganze Fläche – nützlich auf dem Notenständer. Ein weiterer Tipp holt sie
  zurück; beim ersten Mal sagt ein kurzer Hinweis, wie. Die Ränder blättern weiter wie bisher, und
  im Anmerkungsmodus passiert nichts – dort gehört der Finger dem Stift. Beim Öffnen des
  Liederhefts sind die Leisten immer da.
- **Tempo-Puls zum Einzählen (#145).** Neben der Tempo-Angabe im Kopf pulst auf Wunsch ein kleiner
  Punkt im Takt des Lieds – lautlos, zum Einzählen, wenn kein Schlagzeuger da ist. Der Schalter `♩`
  sitzt oben rechts und erscheint nur, wenn im Lied ein Tempo hinterlegt ist. Beim Öffnen des
  Liederhefts ist er immer aus, damit im Gottesdienst nichts unerwartet blinkt. Bei sehr schnellen
  Liedern (über 180 Schläge) pulst jeder zweite Schlag – schneller zu blinken gilt als Auslöser für
  photosensitive Anfälle. Wer am Gerät „Bewegung reduzieren" eingestellt hat, bekommt denselben
  Takt ohne das Größerwerden.

### Intern

- **Der letzte Monolith ist aufgeteilt (#280).** `churchtools.ts` vereinte auf 1137 Zeilen das
  HTTP-Fundament, die Anmeldung, die Rechte-Policy, alle Rohdaten-Typen und zehn
  Schreiboperationen. Jetzt neun Module, deren Abhängigkeiten nur in eine Richtung zeigen; das
  größte hat 244 Zeilen. Dabei kam heraus, dass **sieben Schreibfunktionen dasselbe Ritual
  wortgleich enthielten** (Token holen, mitschicken, Ablehnung melden) – das steht jetzt einmal,
  und ein Test prüft die Regel für jede der sieben einzeln.
- **Sieben verwaiste Beschreibungen im Quelltext richtiggestellt** – Kommentare, die über einer
  Funktion standen, die sie gar nicht beschreiben (entsteht, wenn jemand später einen Block
  dazwischenschiebt). Neu `npm run doc-check`, jetzt Teil der CI: Zwei Doc-Kommentare direkt
  hintereinander lassen die Prüfung fehlschlagen.
- Drei weitere handgeschriebene Zwischenspeicher auf den gemeinsamen Baustein `ttlMemo` umgestellt
  (Konto-ID, Rechte, CSRF-Token). Dieselbe Map, dieselbe Ablaufprüfung, dasselbe Aufräumen stand
  viermal im Code – ein Kommentar verwies sogar ausdrücklich auf die Vorlage. Zwei der drei hatten
  **keinerlei Tests**; die gibt es jetzt (`churchtools.sessionMemos.test.ts`).
- **Auch der letzte Monolith im Client ist aufgeteilt (#314).** `ChordChart.tsx` hatte 860 Zeilen
  und **keinen einzigen Test** – und enthielt dabei die Entscheidung, auf welcher Ebene ein
  gezeichneter Strich landet. Ein Fehler dort heißt: Notizen am falschen Lied, an der falschen
  Version oder in der falschen Darstellungsart, bemerkt erst im Gottesdienst; genau das waren #199
  und #250. Jetzt 503 Zeilen – mit dem Vollbild oben aus demselben Release 547 –, und diese
  Entscheidung steht als reine, geprüfte Funktion in
  `utils/chartPageKeys.ts`. Dazu neu: `utils/activeSongView.ts`, die Hooks `useChartSync`,
  `useChartStream`, `useAppLogo` und die Komponenten `ChartHeader`, `ChartFooter`, `ChartOverlays`,
  `ChartTeamNotesBars`. Am Verhalten ändert sich nichts – im Browser durchgeklickt.
- **Die drei bereits ausgelagerten Chart-Hooks haben jetzt Tests** (`useChartNavigation`,
  `useChartEditor`, `useTeamNotesImport`). Sie waren seit Längerem eigene Dateien, aber ohne Netz –
  darunter die Querformat-Grenze („die letzte Seite darf nie allein links stehen") und die einzige
  Stelle der App, die fremde Daten in die eigenen schreibt.
- **Beim Aufteilen fiel auf, dass das App-Logo an drei Stellen vorgeladen wurde** – obwohl es dafür
  längst `loadAppLogo` gab, und nur diese Fassung den Fehlerfall behandelt. Jetzt gehen alle
  darüber.
- **Gerenderte Komponenten werden nach jedem Test wieder abgebaut.** Ohne das blieben sie samt
  ihrer Ereignis-Listener am Leben und mischten sich in spätere Tests derselben Datei ein – ein
  Test zählte dadurch acht Aufrufe statt einem. Betraf **jede** Datei mit `renderHook`, deshalb
  einmal zentral in `src/test-setup.ts` statt in jeder einzelnen.
- **Die Härtung der Test-Instanz ist jetzt wirklich angewendet (#196).** Die Änderungen lagen seit
  Anfang August im Repo, auf dem NAS lief aber noch die alte Fassung – die Test-Instanz lauschte
  weiter im ganzen WLAN, und das Sitzungs-Cookie mit der ChurchTools-Anmeldung lief dabei
  unverschlüsselt. Sie ist jetzt nur noch über eine eigene HTTPS-Adresse erreichbar. Für den
  Selbstbetrieb ist der Weg dorthin in `docs/betrieb/DEPLOYMENT.md` (Abschnitt 6) beschrieben,
  samt vier Prüfungen, mit denen sich nachweisen lässt, dass die Härtung wirklich greift.
- **Lücke in `.gitignore` geschlossen.** Bisher waren die Namen einzeln aufgezählt (`.env`,
  `.env.local`, `.env.*.local`). Eine neue Variante – etwa eine zweite Zugangsdatei – fiel durchs
  Raster und wäre samt Zugangsdaten im Repo gelandet. Jetzt greift die Regel für alle `.env.*`
  außer den Vorlagen. Betrifft alle, die den Quellcode selbst betreiben.
- **Tests: Client 565 · Server 347 · 5 E2E** (vorher 433 · 311 · 5).

## [2.16.3] – 2026-08-06

**Korrektur-Release zu v2.16.2.** v2.16.2 wurde getaggt, aber nie ausgeliefert – die Release-Prüfung
fand danach einen Rückschritt, den v2.16.2 selbst eingebaut hatte. Wer von v2.16.1 kommt, springt
direkt hierher; alles aus v2.16.2 ist enthalten.

### Behoben

- **Die Terminliste ist beim Zurückwechseln wieder sofort aktuell.** v2.16.2 hatte den
  Minutentakt pausiert, solange man die Liste nicht sieht – aber nicht dafür gesorgt, dass beim
  Zurückkommen nachgeladen wird. Nach zehn Minuten im Liederheft hätte man zehn Minuten alte Termine
  gesehen, und das noch bis zu einer Minute lang. Jetzt wird beim Wechsel zurück **einmal sofort**
  neu geladen – man wartet also höchstens eine Netzrunde statt bis zu zehn Minuten, bei deutlich
  weniger Anfragen als vor v2.16.2. (#306)

### Intern

- **Skripte werden jetzt mitgeprüft.** `server/scripts/` stand nicht in der TypeScript-Prüfung und war
  darum still verrottet: `test-pipeline.ts` (12 Fehler) und `test-editor.ts` (2) riefen längst
  gelöschte Funktionen auf. Sie sind entfernt, der Ordner wird geprüft – mit Gegenprobe, dass die
  Prüfung auch wirklich fehlschlagen kann.
- Ein doppeltes Erkundungs-Skript entfernt, das dieselbe Frage beantwortete wie ein bereits
  ausgeführtes und nie gelaufen war.
- Mehrere Falschaussagen in der Doku berichtigt: Skript-Zuordnung und Testzahlen im CHANGELOG, ein
  Selbstwiderspruch in `CLAUDE.md` (eine „wirksamste offene Optimierung", die wenige Absätze weiter
  bereits bewusst verworfen war), die OpenAPI-Aussage jetzt korrekt als Spezifikation **und**
  empirischer Lauf ausgewiesen, `api-referenz.md` von Stand v2.15.0 auf v2.16.3.
- **Tests: Client 433 · Server 311 · 5 E2E** (vorher 428 · 294 · 5).

## [2.16.2] – 2026-08-06

> ⚠️ **Getaggt, aber nie ausgeliefert.** Enthielt den unter v2.16.3 behobenen Rückschritt bei der
> Frische der Terminliste. Produktion ging von v2.16.1 direkt auf v2.16.3.

Kleines Nachfass-Release zu v2.16.1: Es senkt die **Dauerlast** auf ChurchTools deutlich – den Posten,
der sich nach dem letzten Release als der größere herausgestellt hat.

### Geändert

- **Die App fragt ChurchTools deutlich seltener.** Die Terminliste holte bei jeder Aktualisierung für
  jeden Termin **zwei** Dinge – den Ablauf und den Untertitel –, und das im Minutentakt, auch wenn man
  die Liste gar nicht ansah (etwa im Liederheft). Jetzt wird der Untertitel zehn Minuten
  zwischengespeichert, und der Takt läuft nur noch, wenn die Terminliste sichtbar ist. Für ein Gerät
  im Liederheft entfallen damit rund 17 ChurchTools-Anfragen pro Minute. (#306)

### Intern

- **Die Protokollzeile der Lied-Statistik zählt richtig.** Termine ohne Ablaufplan – im
  Vier-Jahres-Fenster der Normalfall – galten als „übersprungen" und ließen dauerhaft
  `vollständig=false` im Protokoll stehen. Eine Warnung, die immer leuchtet, wird ignoriert; und
  dieselbe Zahl sollte später einmal anzeigen, wenn die Statistik wirklich unvollständig ist. (#304)
- Zwei Bausteine zusammengeführt, bevor eine dritte Kopie entstand: der Zwischenspeicher mit
  Verfallszeit (`ttlMemo`, vorher handgeschrieben in `versionMemo`) und die Konto-Kennung für
  Speicher-Schlüssel (`accountKey`, stand wortgleich an zwei Stellen).
- Ein Erkundungs-Skript, das misst, wie viele Termine überhaupt einen Ablaufplan haben (nur lesend).
  Es hat die Zahlen geliefert, mit denen der Merker für „Termine ohne Lieder" bewusst verworfen wurde.

## [2.16.1] – 2026-08-06

Wartungs-Release: **elf Fehler behoben** – dazu die Codeprüfung deutlich verschärft.

Der wichtigste Fund kam beim Testen: **Die App hat ChurchTools selbst überlastet.** Die Statistik „wie
oft wurde dieses Lied gespielt" fragte für jeden Gottesdienst der letzten vier Jahre einzeln nach –
rund 250 Anfragen auf einen Schlag. ChurchTools bremste daraufhin **alles** aus, und plötzlich
scheiterten Anmelden, Berechtigungen und Speichern, obwohl ChurchTools einwandfrei lief. Genau das
waren die roten Meldungen, die im Test aufgetaucht sind.

Das rote Band durch fast alle übrigen Fehler: Ein **vorübergehendes** Problem (ChurchTools antwortet
nicht, Netz weg, Datei nicht lesbar) wurde als **endgültig** behandelt – Daten galten als leer, Erfolg
wurde gemeldet, wo nichts gespeichert war, und eine im Drosselungs-Sturm halb geladene Statistik galt
eine Stunde als Wahrheit.

An der Bedienung ändert sich nichts – die geführte Einführung bleibt unverändert. Neu sind nur
Meldungen, die man hoffentlich nie sieht.

### Behoben

- **Die App überlastet ChurchTools nicht mehr – und das war die Ursache fast aller Aussetzer.** Die
  Statistik „wie oft wurde dieses Lied gespielt" fragte für **jeden** Gottesdienst der letzten vier
  Jahre einzeln bei ChurchTools nach: rund **250 Anfragen auf einen Schlag**, bei fünf Geräten
  gleichzeitig über tausend. ChurchTools bremste daraufhin **alles** aus – Anmelden, Berechtigungen und
  Speichern bekamen Fehler, obwohl ChurchTools selbst einwandfrei lief. Behoben:
  - Bremst ChurchTools, **hört die Statistik sofort auf** statt weiter zu fragen.
  - Öffnen mehrere Geräte gleichzeitig die Liederliste, wird die Statistik **einmal** geholt statt für
    jedes Gerät neu.
  - **Das Vorbereiten des nächsten Gottesdienstes wirft die Statistik nicht mehr weg.** Vorher löste
    schon das Umbenennen eines Ablaufpunkts beim nächsten Blick in die Liederliste einen neuen
    250-Anfragen-Lauf aus – genau diese Schleife hat die Bremse ausgelöst.
  - Kam die Statistik nur halb an, wurde sie bisher **eine Stunde lang als Wahrheit angezeigt** (mit zu
    niedrigen Zahlen). Jetzt wird ein solcher Stand verworfen: Es bleibt der zuletzt bekannte stehen,
    und wenn es keinen gibt, sagt die App „–" statt „0× gespielt". Die Liederliste bleibt dabei
    vollständig. ⚠️ Fällt ein einzelner Termin mit einem anderen Fehler aus (kein Drosseln), sind die
    Zahlen wie bisher bis zu eine Stunde leicht zu niedrig – das bleibt offen. (#300)
- **Speichern belastet ChurchTools deutlich weniger.** Vor jedem Schreibvorgang holte die App ein
  Sicherheits-Token bei ChurchTools – bei **jedem** Speichern neu, beim Umsortieren mehrfach in Folge.
  Genau dieser Aufruf war es, der beim Testen zu mehreren reproduzierbar abgelehnt wurde. Das Token
  gilt jetzt eine Minute und wird bei gleichzeitigen Vorgängen nur einmal geholt. Lehnt ChurchTools
  einen Schreibvorgang ab, wird es sofort verworfen – es kann also kein altes Token hängen bleiben.
  (#298)
- **Ein einzelner ChurchTools-Zicker legt nicht mehr die ganze App lahm.** Schlug ein einzelner
  ChurchTools-Aufruf fehl (das Sicherheits-Token beim Speichern, eine Zeitüberschreitung), zeigte die
  App danach den Vollbild-Hinweis „ChurchTools antwortet gerade nicht" und teils den Login – obwohl
  der eigene Server lief und alles andere ging. Jetzt bleibt ein solcher Fehler auf die betroffene
  Aktion beschränkt. Die Speichern-Meldung nennt außerdem den ChurchTools-Statuscode, damit sich die
  Ursache einordnen lässt. (#296)
- **Das Speichern eines Ablaufeintrags gibt bei einem kurzen Aussetzer nicht mehr sofort auf.** Vor
  jedem Speichern holt die App ein Sicherheits-Token von ChurchTools. Ging das eine Mal daneben (ein
  kurzer ChurchTools-Schluckauf), erschien „CSRF-Token konnte nicht geholt werden." und man musste
  selbst noch einmal auf Speichern tippen. Jetzt versucht die App es einmal automatisch erneut. Das
  gilt für alle Schreibaktionen (Ablauf speichern und umsortieren, Eintrag ändern, Version
  hochladen). (#294)
- **Eine ohne Netz geänderte Einstellung übersteht jetzt auch das Schließen der App.** Wer im
  Flugmodus die Tonart oder den Kapo eines Lieds änderte und die App danach beendete (was iOS im
  Hintergrund von selbst tut), fand beim nächsten Öffnen den alten Wert vor – der Abgleich holte den
  älteren Stand vom Konto zurück. Die Anmerkungen hatten diesen Schutz seit v2.16.0, die
  Einstellungen nicht. Dazu behebt es zwei kleinere Wege zum selben Verlust: eine Änderung, die genau
  während des laufenden Uploads abgeglichen wurde, und eine Änderung direkt vor dem Weg-Wischen der
  App. (#275)
- **Eine nicht ladbare Akkord-Datei ergibt kein leeres Blatt mehr.** Antwortete ChurchTools beim Laden
  nicht (Zeitüberschreitung, Serverfehler), zeigte die App ein **leeres Blatt ohne ein Wort** – und in
  der Sammel-PDF fehlte das Lied ganz. Jetzt wird es gemeldet, und beim Teilen kommt eine Rückfrage.
  Ein Lied, dessen Datei in ChurchTools wirklich gelöscht wurde, bleibt wie bisher einfach leer. (#274)
- **Ein Lesefehler kann keine Kontodaten mehr vernichten.** Konnte der Server die Datei mit den
  Anmerkungen oder Einstellungen nicht lesen (Rechteproblem, beschädigter Inhalt), behandelte er sie
  als **leer** – und der nächste Speichervorgang schrieb diesen leeren Stand zurück. Damit waren alle
  Anmerkungen bzw. alle Lied-Einstellungen des Kontos weg. Umgestellt wurden vier Ablagen (zwei reine Zwischenspeicher bleiben bewusst tolerant), darunter die
  Teilen-Tabelle (die für **alle** gilt) und die Gemeinde-Einstellungen. (#273)
- **„Für offline speichern" meldet Erfolg nur noch, wenn wirklich alles geladen wurde.** Konnte ein
  Dokument nicht geladen werden (Serverfehler, ChurchTools-Aussetzer), wurde der Gottesdienst
  trotzdem als vollständig gespeichert eingetragen – wer sich darauf verließ, stand im Saal ohne
  Dokumente. Jetzt steht dort, wie viele Dokumente fehlen, und das Offline-Häkchen bleibt aus, bis es
  vollständig ist. Die schon geladenen Dateien bleiben erhalten; ein erneuter Versuch holt nur das
  Fehlende nach. (#277)
- **Ein unbrauchbares Anmelde-Cookie wird jetzt in allen Fällen entsorgt.** Nachtrag zu v2.16.0: Ein
  Sonderfall (unsigniertes Cookie) blieb liegen und wurde bis zu 30 Tage weiter mitgeschickt. (#281)
- **Entzogene Team-Notizen-Berechtigung wirkt sofort.** Der Rechte-Puffer, der kurze
  ChurchTools-Aussetzer überbrückt, hielt auch das Recht „fremde Notizen ansehen" bis zu 12 Stunden
  aufrecht. Wer aus der Musiker-Gruppe entfernt wurde, hätte in dieser Zeit weiter fremde Anmerkungen
  lesen können. Wie beim Admin-Recht (v2.16.0) wird es jetzt nicht mehr überbrückt. (#282)

- **„Teilen abschalten" meldet keinen Erfolg mehr, wenn nichts gespeichert wurde.** Scheiterte das
  Speichern, sagte die App „gespeichert" und der Schalter blieb aus – nach dem nächsten Neustart des
  Servers waren die Anmerkungen aber weiter für das Team sichtbar. Jetzt steht dort, dass es nicht
  geklappt hat, und dass weiter geteilt wird. (#276)

### Intern

- **Kleinere Aufräumarbeiten** (#283): Die fünf Auswahl-Overlays der Chart-Ansicht teilen jetzt EINEN
  Zustand statt fünf unabhängiger Schalter – zwei gleichzeitig offene Menüs sind damit nicht mehr
  darstellbar. **Dabei fiel ein Fehler auf, den nur das Durchklicken im Browser zeigte:** Das
  Lied-Menü rief erst die Aktion und dann sein Schließen auf; mit dem gemeinsamen Zustand hätte
  „Transponieren" das Menü geschlossen, **ohne** die Tonart-Auswahl zu öffnen. Reihenfolge korrigiert
  und mit einem Test festgehalten. Außerdem: Der gespeicherte Zoom wird beim Löschen jetzt auch unter
  dem alten Schlüssel vom Konto entfernt (vorher kam er beim nächsten Abgleich zurück), das
  Liederheft-PDF nimmt nur noch die Felder, die es wirklich braucht (ein Doppel-Cast weniger), toter
  Code entfernt und der Kurz-Puffer des Ablauf-Abgleichs erstmals getestet.

- **Die Codeprüfung erkennt jetzt Typ-Zusammenhänge** (`recommended-type-checked`). Damit greifen
  Regeln, die vorher nicht greifen konnten – vor allem „nicht abgewartetes Versprechen": Die Disziplin
  dafür wurde bisher überall von Hand gefahren. 114 Funde, davon **68 im Code behoben**; die restlichen
  waren React-Idiome (`onClick={async …}`) bzw. der normale Umgang mit fremden Daten in Tests und sind
  begründet abgeschaltet. Ein echter Fund dabei: `?songs=…` wurde an **drei** Stellen als String
  behandelt, obwohl Express dort auch ein Array oder Objekt liefert – jetzt EINE geprüfte Stelle
  (`utils/songIdsQuery.ts`). (#279)
- **ESLint 8 → 9, und aus vier Konfigurationen wurde eine** (`eslint.config.mjs` im
  Wurzelverzeichnis). ESLint 8 war am Ende des Supports. Vorher lag in jedem Paket eine fast
  identische Regelliste – `no-explicit-any` stand viermal da, und ob beim Ergänzen alle vier
  angefasst wurden, war Disziplin. `npm run lint` prüft jetzt in einem Lauf auch `scripts/`, das
  bisher niemand geprüft hatte (dort steckten sieben Fehler). Dabei kam heraus, dass fünf
  `eslint-disable no-console` im Server wirkungslos waren, weil die Regel nie aktiv war – sie ist es
  jetzt. Außerdem sind die beiden bekannten Schwachstellen in der Build-Kette (`brace-expansion`,
  `fast-uri`) mit dem Update verschwunden: `npm audit` meldet **0**. (#279)
- **`shared/` und `e2e/` werden jetzt mitgeprüft.** Beide fielen aus dem Lint heraus – `shared/` ohne
  `lint`-Skript (der Workspace wurde stillschweigend übersprungen) und ohne ESLint-Konfiguration, `e2e/`
  weil Client und Server nur ihr eigenes `src` prüfen. Betroffen war damit genau das Paket, das seit
  v2.16.0 Laufzeit-Code über die Prozessgrenze teilt. Zusätzlich deckt `shared`s eigene Typprüfung jetzt
  auch `keys/` ab. (#278)

## [2.16.0] – 2026-08-03

Aufräum- und Härtungs-Release nach dem Code-Check: **neun Fehler behoben, bei denen Daten still
verschwanden, die Anmeldung wegflog oder die App ausfallen konnte**, dazu die Verschlüsselung des
Sitzungs-Cookies und ein neuer automatischer Test für den ganzen Weg vom Anmelden bis zur
gespeicherten Anmerkung.

Zwei der Fehler fielen erst beim Prüfen auf der Test-Instanz auf (#270, #268) – der wichtigere davon
hätte bei einem kurzen ChurchTools-Aussetzer **alle gleichzeitig zum Neu-Anmelden gezwungen**.

An der Bedienung ändert sich nichts – die geführte Einführung bleibt deshalb unverändert. Neu ist nur
eine Meldung, die man hoffentlich nie sieht: „ChurchTools antwortet gerade nicht."

### Behoben

- **Eine Anmerkung übersteht jetzt auch das Schließen der App.** Zeichnete jemand ohne Netz und wurde
  die App danach beendet (was iOS im Hintergrund von selbst tut), war beim nächsten Start nicht mehr
  bekannt, dass der Strich noch nicht auf dem Konto liegt – der erste Abgleich holte den älteren Stand
  und der Strich war weg. Die offenen Uploads werden jetzt auf dem Gerät vermerkt und beim nächsten
  Öffnen nachgeholt. (#256)
- **Ein Netzaussetzer beim Zeichnen kostet keine Anmerkung mehr.** Scheiterte der Upload eines Strichs
  (kurzer WLAN-Aussetzer, Serverneustart), wurde er nicht wiederholt – und der nächste Abgleich holte
  den älteren Stand vom Server zurück, wodurch der Strich **sichtbar verschwand**. Jetzt wird der
  Stand zurückgelegt und erneut versucht, sobald der Server erreichbar ist; ein neuerer Strich gewinnt
  dabei gegen den zurückgelegten. Ist das Konto voll, erscheint jetzt ein Hinweis, statt die Anmerkung
  stillschweigend fallen zu lassen. (Der Fall „App wird zwischendurch geschlossen" kam mit #256 dazu.)
  (#245)
- **Ein kurzer ChurchTools-Aussetzer meldet nicht mehr alle ab.** Antwortete ChurchTools bei der
  Statusabfrage nicht (Zeitüberschreitung, Serverfehler, Netz-Schluckauf), verwarf der Server die
  Anmeldung – und weil das Cookie dabei weg war, half auch Warten nicht mehr: Im Gottesdienst hätten
  damit alle mitten im Lied ihre ChurchTools-Zugangsdaten neu eingeben müssen. Nur ein ausdrückliches
  „Sitzung ungültig" von ChurchTools beendet die Anmeldung jetzt noch; bei einem Aussetzer erscheint
  eine Meldung mit „Erneut versuchen", und die Anmeldung bleibt bestehen. Der Fehler steckte schon in
  v2.15.0, wurde durch die neuen Zeitgrenzen (#248) aber wahrscheinlicher. Die Offline-Reserve war
  dabei nie in Gefahr – die wird nur beim ausdrücklichen Abmelden geräumt. (#270)
- **Entzogene Admin-Rechte wirken sofort.** Der Rechte-Cache, der kurze ChurchTools-Aussetzer
  überbrückt, hielt seinen Stand bis zu **30 Tage** – und überbrückte dabei auch das Admin-Recht. Wem
  in ChurchTools die Verwaltung entzogen wurde, dessen Sitzung aber noch lief, hätte damit weiter
  Einstellungen ändern können. Das Fenster liegt jetzt bei 12 Stunden (der Zweck sind Aussetzer von
  Sekunden), und das **Admin-Recht wird grundsätzlich nicht mehr überbrückt**. (#249)

- **Ein Dokument, das nicht geladen werden kann, wird nicht mehr verschwiegen.** Wählte man zu einem
  Lied ein hochgeladenes PDF oder Bild und dessen Laden scheiterte, zeigte die App **ohne ein Wort**
  die Akkorde. Der Rückfall bleibt (lieber Akkorde als eine leere Seite), aber jetzt mit Hinweis. (#251)
- **Ein voller Gerätespeicher wird nicht mehr verschwiegen.** Passt eine Anmerkung nicht mehr in den
  Gerätespeicher, sagt die App das jetzt – einmal pro Sitzung, nicht bei jedem Strich. Die Anmerkung
  selbst ist nicht verloren: Sie geht weiter aufs Konto und kommt beim nächsten Abgleich zurück; nur
  der Offline-Vorrat funktioniert dann nicht. (#251)

- **Eine übergroße Datei in ChurchTools legt die App nicht mehr lahm.** Der Server hielt jede
  durchgereichte Datei vollständig im Speicher – ohne Obergrenze. Ein versehentlich hochgeladener
  Scan von einigen hundert MB hätte den Container umgelegt und damit die App für **alle
  gleichzeitig**. Jetzt ist bei 50 MB Schluss (weit über jedem realen Notenblatt), und wer so eine
  Datei öffnet, bekommt eine Meldung statt eines Ausfalls. Außerdem haben alle ChurchTools-Aufrufe
  jetzt eine Zeitgrenze: Antwortet ChurchTools nicht, endet die Anfrage nach 15 Sekunden (Dateien 60)
  mit einem verständlichen Hinweis, statt den Server mit hängenden Anfragen zu füllen. (#248)
- **„Notizen von …" zeigt wieder die Ansicht des Kollegen, nicht Standardwerte.** Hatte die andere
  Person ihre Spalten-/Schriftgröße noch unter einem älteren Schlüssel gespeichert, wurden diese Werte
  beim Ansehen ignoriert – man sah ihre Anmerkungen in der falschen Darstellung, wodurch sie
  verrutscht wirken konnten. Ursache: Die Umrechnung der Einstellungen gab es ein zweites Mal, ohne
  die Rückfälle auf die alten Schlüssel und ohne den Schutz gegen unsinnige Werte. Es gibt sie jetzt
  nur noch einmal. (#247)
- **Die einmalige Übernahme bestehender Anmerkungen aufs Konto verpasst sich nicht mehr.** Lief sie
  bei schlechtem Netz ins Leere, galt sie trotzdem als erledigt – die auf dem Gerät gesammelten
  Anmerkungen landeten damit **nie** auf dem Konto, still und ohne Meldung. Sie läuft genau einmal pro
  Gerät, es gab also keine zweite Chance. Jetzt wird der Merker nur gesetzt, wenn nichts
  netzbedingt gescheitert ist; ein einzelner zu großer Eintrag hält den Vorgang dagegen nicht auf
  (er würde auch beim nächsten Mal scheitern) und wird gemeldet. (#246)

### Geändert

- **Das ChurchTools-Cookie liegt nicht mehr lesbar im App-Cookie.** Wer das Sitzungs-Cookie in die
  Hände bekam – aus einem Backup, einem Proxy-Log oder einem verlorenen iPad –, konnte daraus die
  ChurchTools-Anmeldung herauslesen und damit **direkt in ChurchTools** arbeiten, also weit mehr als
  in der App möglich ist. Der Anteil ist jetzt verschlüsselt. **Niemand wird dadurch abgemeldet:**
  Bestehende Anmeldungen werden weiter gelesen und beim nächsten Aufruf automatisch umgestellt.
  ⚠️ Beim Deploy muss `SESSION_SECRET` unverändert bleiben – der Schlüssel wird daraus abgeleitet. (#194)
- **Eine unbrauchbare Anmeldung wird auf dem Gerät auch gelöscht, nicht nur ignoriert.** Ließ sich das
  Sitzungs-Cookie nicht mehr lesen (gewechseltes `SESSION_SECRET`, beschädigter Inhalt), behandelte
  der Server das als „nicht angemeldet" – ließ das tote Cookie aber liegen, sodass der Browser es bis
  zu 30 Tage bei jeder Anfrage weiter mitschickte. Kein Datenverlust, aber unnötiger Ballast; jetzt
  ist es nach dem ersten Aufruf weg. (#268)
- **Die Test-Instanz ist gehärtet** (betrifft nur die Einrichtung auf dem NAS, nicht die App): Ihr Port
  lauscht nur noch lokal statt im ganzen LAN, `COOKIE_SECURE` ist standardmäßig an, und der
  Auto-Update-Dienst ist auf eine feste Image-Fassung gepinnt. Vorher lief das Sitzungs-Cookie dort
  unverschlüsselt über HTTP durchs Netz. **Zum Anwenden ist ein Reverse Proxy auf die Test-Domain
  nötig** – die Anleitung in der Compose-Datei sagt, was zu tun ist. (#196)
- **Der Server beendet sich beim Neustart geordnet.** Bisher gab es kein Signal-Handling: Beim
  `docker stop` brach Node sofort ab, laufende Anfragen (z. B. ein gerade hochgeladener Strich)
  einfach mitten durch. Jetzt darf Laufendes fertig werden, untätige Verbindungen werden geschlossen,
  und nach 8 Sekunden greift eine Notbremse – in der Praxis ist er in rund einer Sekunde unten.
  Unbehandelte Promise-Fehler landen außerdem im Log statt still zu verpuffen. (#251)

### Intern

- **Die Schlüssel-Grammatik der Anmerkungen und Einstellungen liegt jetzt an EINER Stelle**
  (`shared/keys`), die Client und Server gemeinsam nutzen. Vorher wurden die Schlüssel an fünf Stellen
  von Hand zusammengesetzt und die Prüfmuster standen zweimal wortgleich über die Prozessgrenze – eine
  Abweichung hätte den Abgleich still lahmgelegt, wie es beim Querformat-Zoom schon einmal passiert
  ist. Für Mitspielende ändert sich nichts. (#250)
- **Der wichtigste Weg der App läuft jetzt automatisch durch:** Anmelden → Termin → Ablauf → Chart →
  Anmerkung → Abgleich, gegen einen kleinen ChurchTools-Ersatz (`e2e/ct-stub.mjs`), aber mit dem
  **echten** Server samt Sitzungs-, Rechte- und Proxy-Logik. Genau dort lagen die Fehler, die diese
  App am häufigsten getroffen haben (#186, #211, #245/#256) – geprüft wurde bisher nur das Rendern
  der Chart-Ansicht ohne Backend. (#174)
- **Tests: Client 383 · Server 205 · 5 E2E** (vorher 319 · 168 · 1). Neu abgedeckt: das
  Wiederholen fehlgeschlagener Uploads, die Dateigrenze und die Zeitgrenzen zu ChurchTools, die
  Cookie-Verschlüsselung samt Bestandsformaten, der Seitenstrom aus Akkorden und Dokumenten sowie die
  Zeichen-Werkzeugleiste. Vier Testfälle in `docs/tests/` ergänzt (58 insgesamt).
- **Aus den Funden dieses Releases wurden Regeln gemacht** statt nur Notizen: Nach jedem Fix wird per
  `grep` nach der **zweiten Stelle** derselben Regel gesucht, jeder neue Test wird durch Zurücknehmen
  des Fixes gegengeprüft, und Build/Lint/Tests werden am **Exit-Code** geprüft (ein `grep` auf die
  Ausgabe meldete einmal „0 Fehler", während die CI rot war).

## [2.15.0] – 2026-07-31

Sammel-Release: vier nutzersichtbare Korrekturen und eine große Aufräumrunde (#198 abgeschlossen).
Für Mitspielende ändert sich nichts an der Bedienung – die geführte Einführung bleibt deshalb
bewusst unverändert.

### Behoben

- **Eine eigene Überschrift über `{title: …}` wird jetzt übernommen.** Wer im Editor die Titelzeile
  änderte, sah den neuen Titel nur in der Vorschau rechts – auf dem fertigen Blatt stand weiter der
  Liedname aus ChurchTools. Tonart und Taktart aus der Datei hatten längst Vorrang, Titel und Autor
  waren dabei vergessen worden. Gilt nun auf dem Blatt, in der Kopfzeile, im Ablaufplan und im
  PDF-Export; eine Version mit eigener Überschrift trägt sie auch auf ihrem Blatt. Unter **Alle
  Lieder** bleibt bewusst der ChurchTools-Name, weil die Liste die Liedtexte nicht lädt. (#236)
- **Querformat wird auch erkannt, wenn die App aus dem Hintergrund zurückkommt.** Drehte man das
  iPad, während die App weggelegt war, kam kein `resize` – die Chart-Anzeige merkte es trotzdem, das
  Blättern aber nicht. Anzeige und Blättern waren dann unterschiedlicher Meinung darüber, ob eine
  oder zwei Seiten zu sehen sind. Alle drei Stellen nutzen jetzt dieselbe Erkennung. (#215)
- **Derselbe Ablauf-Titel wird überall gleich dargestellt.** Bei einem Punkt ohne verknüpftes Lied
  wurden führende/folgende Leerzeichen nicht entfernt, mit Lied schon – derselbe Titel sah dadurch
  je nach Stelle anders aus. (#215)
- **„Als PDF teilen" rechnet den Kapo mit.** Bei gesetztem Kapo war das geteilte PDF anders
  transponiert als der Bildschirm – bei Kapo 2 standen die Akkorde zwei Halbtöne zu hoch. Ursache
  waren drei Fassungen derselben Rechnung; einer fehlte der Kapo-Abzug. Es gibt sie jetzt nur noch
  einmal. Bei Kapo 0 war nichts zu sehen, deshalb fiel es lange nicht auf. (#239)

### Geändert

- **Einheitliche Code-Formatierung**, die auch geprüft wird: `npm run format:check` läuft in der CI
  vor dem Lint. Nötig, weil ESLint hier bewusst **nicht** greift (`eslint-config-prettier` schaltet
  alle Formatregeln ab) – der Stil war darum unbemerkt auseinandergelaufen (86 Dateien). Ändert nur
  Formatierung; gegengeprüft, indem alle geänderten Code-Dateien vor und nach dem Formatieren auf
  ihren Zeichen-Kern reduziert und verglichen wurden. (#233)

### Intern

- **Seiten-Engine aufgeteilt** (`PageDeck`: 1161 → 713 Zeilen). Die Anzeige verhält sich
  unverändert – am Gerät geprüft (Stift, Handballen, Zwei-Finger-Abbruch, Pinch-Zoom, Blättern,
  Querformat, Text). Herausgelöst: das Malen der Seiten, die Zoom-Steuerung, das Blättern, die
  Text-Ebene, der Blätter-Streifen und die Werkzeugleiste. Die abgeschalteten Hook-Prüfungen sind
  von 13 auf 1 gesunken; dabei kam eine stille Lücke ans Licht: Wechselte der Anmerkungs-Schlüssel
  einer Seite, ohne dass Seitenzahl oder Sync sich bewegten, blieb der alte Strich-Stand stehen.
  40 neue Tests. (#193)
- **Testmanagement für die Tests, die nur von Hand gehen** (`docs/tests/`): 56 Testfälle als
  Klickanleitung, aus den geschlossenen Fehler-Issues und der Doku rekonstruiert, jeder mit der
  Issue-Nummer, bei der es schon einmal wehgetan hat. Der Kern ist die Auswahl: `npm run testplan`
  vergleicht die Änderungen seit dem letzten Tag mit dem Feld **Betrifft** und trennt „immer prüfen"
  (12), „betroffen" und „übrige" – letztere nur als Zahl, damit sichtbar bleibt, was ausgelassen
  wurde. `--pruefen` findet Verweise auf verschobene Dateien; ohne das würde ein Fall nie wieder
  vorgeschlagen, ohne jede Fehlermeldung. (#234)
- **Ablauf-Ansicht aufgeteilt** (`Setlist`: 672 → 357 Zeilen): Zeilen-Bestandteile, der „poof"-Zerfall
  entfernter Punkte, die volle Ansicht und die sortierbare Zeile sind eigene Komponenten. +18 Tests,
  darunter zwei für die Stellen, die im Gottesdienst wehtun: Die Lied-Nummer beim Antippen zählt nur
  **Lieder**, nicht alle Ablaufpunkte, und ein gelöschter Punkt zerfällt dort, wo er stand. Dazu ein
  Test gegen den stillen Fehler dieser Art Umzug: Wäre der Pfad zum SCSS-Modul falsch, gäbe es keinen
  Fehler – die Zeilen ständen einfach ohne Layout da. (#232)
- **Persistenz raus aus den Komponenten** (#198): `useSongSettings` hält und speichert die
  Anzeige-Einstellungen; die Schlüsselbildung liegt an genau einer Stelle. Vorher wurden
  `worship_view_<id>`/`worship_ver_<id>` an je **zwei** Stellen zusammengesetzt – beim Lesen und beim
  Schreiben; ein Tippfehler auf einer Seite hätte die Einstellung still ins Leere laufen lassen. In
  `components/` und `pages/` steht jetzt kein einziger `localStorage`-Zugriff mehr. +12 Tests für die
  Regel, die man leicht verwechselt: Tonart, Kapo, Spalten, Schrift, Nur-Text und
  Abschnitts-Transponierung gelten **pro Version**, die gewählte Version selbst **pro Lied**. (#231)
- **Serverseitig aufgeteilt** (`setlistBuilder`: 660 → 447 Zeilen) in vier reine Module ohne
  Netzzugriff: Ablauf-Diff, Arrangement-Dateien, ChordPro-Kopfangaben, Ablauf-Formatierung. Die vier
  prozesslokalen Caches liegen jetzt beieinander statt zwischen Routing-Code, mit der Folge
  aufgeschrieben: Mit einer zweiten Instanz hinter einem Lastverteiler würde der Ablauf zwischen
  „geändert" und „unverändert" flackern. (#230)
- **Chart-Ansicht entlastet** (`ChordChart`: 1053 → 812 Zeilen) – der letzte offene Punkt von #198.
  Drei Komponenten heraus: Lied-Menü, Aussehen-Menü und der „Notizen von …"-Wähler. Das Lied-Menü
  schließt sich jetzt **selbst** nach jeder Auswahl; vorher stand derselbe Aufruf elf Mal in den
  Klick-Handlern. Die Schriftgrößen-Regel ist eine reine, geprüfte Funktion. +33 Tests. Dabei kam
  der Kapo-Fehler (#239) ans Licht: Die Aufteilung machte sichtbar, dass die PDF-Optionen an drei
  Stellen gerechnet wurden. `songPdfOpts` ist nun eine dünne Hülle über `loadSettings` +
  `pdfOptionsForSong`, samt zweiter Kopie von `loadSecShift` weniger. Beim Zusammenführen galt
  jeweils die robustere Fassung – dadurch macht Unsinn im Speicher (`capo: "kaputt"`) nun auch in
  der **Anzeige** keinen `NaN`-Versatz mehr. (#198, #239)
- **Kleinkram aus den Sammel-Issues**, zwölf Punkte, +36 Tests. Zusammengeführt statt kopiert
  (Querformat-Erkennung, Textstil-Regel, der letzte rohe `fetch` außerhalb von `services/`). Härter
  geworden: Der Rate-Limit-Schlüssel erkennt IPv4-mapped in jeder Schreibweise – vorher hätte ein
  Client über die ausgeschriebene Form **zwei** Kontingente gehabt; der Schlüssel-Filter der
  Lied-Einstellungen bekam einen End-Anker (bewusst nicht `_\d+$`, das hätte die versionsbezogenen
  Schlüssel still verworfen und Einstellungen geräteübergreifend gelöscht); die Tastatur-Aussparung
  nutzt einen Callback-Ref, sonst hätte ein zusätzlicher Wrapper sie still abgeschaltet. Endlich
  getestet: die einmalige Übernahme lokaler Anmerkungen ins Konto (Rest von #192) – der Merker darf
  nach einem 401 **nicht** gesetzt werden, sonst ist die Übernahme für immer verpasst. (#229, #215,
  #199, #192)

## [2.14.2] – 2026-07-26

### Behoben

- **Ein falsch getipptes Passwort löscht nicht mehr die Offline-Reserve.** Die App hielt einen
  fehlgeschlagenen Anmeldeversuch für eine abgelaufene Sitzung und räumte dabei alles vom Gerät –
  auch die für den Gottesdienst gespeicherten Lieder. Genau im schlechtesten Moment (im Saal, ohne
  Netz, einmal vertippt) waren die Charts damit weg. (#210)
- **Anmerkungen und Einstellungen werden nach einer erneuten Anmeldung wieder gespeichert.** Hatte
  die App zwischendurch automatisch abgemeldet, landeten sie bis zum Neustart nur noch auf dem Gerät
  und fehlten auf anderen Geräten – ohne jeden Hinweis. (#211)
- **Nach einer Offline-Phase findet die App von selbst zurück.** Bisher blieb der Hinweis „Keine
  Verbindung" stehen, und die Anmeldung scheiterte mit „Bitte E-Mail und Passwort prüfen", obwohl
  das Passwort stimmte – nur ein kompletter Neustart half. Die App prüft die Verbindung jetzt aktiv
  nach (auch beim Zurückkehren in die App), und die Meldung benennt die echte Ursache:
  Verbindungsproblem, falsche Zugangsdaten oder zu viele Versuche. (#218)
- **Das Liederheft blockiert die Bedienung nicht mehr.** Beim Ändern von Tonart, Spalten oder
  Schriftgröße wurde es mitten im Bildaufbau neu erzeugt – auf älteren Geräten stand die App
  solange. Jetzt reagiert die Oberfläche sofort, die bisherigen Seiten bleiben sichtbar, bis die
  neuen fertig sind. (#197)
- **Lied-Einstellungen: Aufräumen ist immer möglich**, auch wenn die Speichergrenze schon
  überschritten war (vorher kam man aus der Sackgasse nicht mehr heraus). Und wenn eine Einstellung
  nicht gespeichert werden kann, sagt die App das jetzt, statt sie stillschweigend zu verwerfen.
  (#213)

### Sicherheit

- **Schutz gegen Passwort-Rateversuche gehärtet:** Die Erkennung des Anschlusses hinter dem
  Reverse-Proxy hing an einer ungeprüften Annahme; sie ist jetzt korrekt und durch einen Test
  abgesichert. (#214)
- Abhängigkeiten aktualisiert – im ausgelieferten Stand sind **keine bekannten Schwachstellen**
  mehr offen. (#215)

### Intern

- **Tests an den Hotspots** (#192, #212): Der Schreibpfad, der eine Lied-Verknüpfung unwiderruflich
  zerstören könnte, ist jetzt abgesichert (11 Tests); die PDF-Erzeugung ging von 0 % auf 88 %
  Abdeckung, die Anmerkungs-Synchronisierung von 13 % auf 54 %.
- Nachschliff aus den Code-Checks (#198, #215): einheitlicher Sitzungs-Zugriff im Server statt 29
  stiller Typ-Zusicherungen, kein Session-Cookie mehr als Cache-Schlüssel, weniger Log-Rauschen,
  toter Code entfernt, eindeutigere Hook-Namen.
- Tests: Client 129 → 185, Server 133 → 150.

## [2.14.1] – 2026-07-26

### Behoben

- **Die Ansicht verrutscht nicht mehr, wenn die Tastatur aufgeht:** Beim Verknüpfen eines Lieds lagen
  die Suchtreffer hinter der Tastatur – man musste erst hochwischen, um das gefundene Lied antippen zu
  können. Und nach dem Speichern blieb die obere Leiste verschoben („Termine" und das Häkchen klebten
  oben, darunter eine Lücke). Die Dialoge sparen die Tastatur jetzt aus, und die Ansicht sitzt nach dem
  Schließen wieder normal. Betrifft alle Dialoge mit Eingabefeldern (Hinzufügen, Bearbeiten,
  Einstellungen). (#207)

## [2.14.0] – 2026-07-26

### Neu

- **Titel eines Lied-Punkts ist änderbar und wird immer angezeigt:** In ChurchTools hat ein
  Lied-Punkt im Ablauf einen eigenen Titel (bei uns meist schlicht „Lied") **und** ein verknüpftes
  Lied – und CT zeigt beides: „Lied – Du großer Gott". Die App zeigte bisher nur den Liednamen, und
  das Titelfeld war bei Liedern gesperrt. Jetzt lässt sich der Titel auch bei Liedern bearbeiten
  (z. B. „Lobpreis 1"), und der Ablauf zeigt Titel und Liedname gemeinsam. Fügt der Titel nichts
  hinzu (leer oder gleich dem Liednamen), bleibt es bei einer Angabe – keine Dopplung. (#200)

### Sicherheit

- **Lied-Einstellungen haben jetzt eine Obergrenze pro Konto** (20.000 Einträge / 5 MB, wie die
  Anmerkungen seit v2.11.0). Ohne Grenze hätte ein angemeldetes Gemeindeglied den Speicher des
  Servers mit beliebig vielen Einstellungen füllen können. Aufräumen bleibt immer möglich, auch
  wenn die Grenze erreicht ist. (#195)
- **Der Schutz gegen Passwort-Rateversuche greift jetzt auch bei IPv6.** Die Bremse am Login zählte
  pro IP-Adresse – bei IPv6 hat ein Anschluss aber Milliarden Adressen, sodass sie umgangen werden
  konnte. Gezählt wird jetzt pro Anschluss (IPv6-/64-Netz). (#146)
- **Datei-Abrufe folgen keinen Weiterleitungen mehr,** damit die ChurchTools-Anmeldung die eigene
  Instanz nicht verlassen kann. (Geprüft: ChurchTools liefert Dateien direkt aus – die
  Dokumenten-Anzeige bleibt unverändert.) (#199)

### Intern

- **Kleinkram aus dem Code-Check (#199):** Anmerkungen ermitteln die Konto-ID aus der eigenen
  Sitzung statt sie bei jedem Speichern erneut bei ChurchTools zu erfragen; der kurze Zwischen-
  speicher des Ablauf-Fingerabdrucks ist kontobezogen (vorher konnte ein Nicht-Berechtigter statt
  einer Absage einen Prüfwert erhalten); Fehlermeldungen verraten keine internen ChurchTools-Pfade
  mehr; `clearSession` spiegelt die Cookie-Attribute.
- Tests: Client 115 → 123, Server 116 → 133 (+25).

## [2.13.6] – 2026-07-26

### Behoben

- **Abgelaufene Anmeldung führt jetzt sauber zum Login statt in eine Sackgasse:** Wenn die
  ChurchTools-Sitzung im Hintergrund ablief, ließ sich der Ablauf nicht mehr laden („Ablauf konnte
  nicht geladen werden") bzw. das Speichern schlug mit einer technischen Meldung fehl
  („CSRF-Token konnte nicht geholt werden") – und „Erneut versuchen" half nicht weiter, nur
  Abmelden und neu Anmelden. Die App erkennt eine abgelaufene Sitzung jetzt an **jeder** Stelle
  und führt automatisch zur Anmeldung; danach ist alles wieder da. (#186)
- **Die Kopfleiste springt nicht mehr:** Auf iPhones mit Notch/Dynamic Island ruckte die obere
  Leiste kurz nach oben und zurück, wenn ein Dialog geschlossen wurde – etwa nach dem Verknüpfen
  eines Lieds und Speichern. Der Abstand nach oben bleibt jetzt stabil. (#187)

### Intern

- **Nachschliff aus dem Delta-Check zu v2.10.0 (#152):** Ein vorübergehendes „Kein Zugriff" von
  ChurchTools (403) löst keine Zwangs-Abmeldung mehr aus (wichtig zusammen mit #186); der
  Hinweis „Sitzung abgelaufen" bietet einen „Abmelden"-Knopf, falls das automatische Abmelden
  scheitert; die Team-Notiz-Endpunkte nutzen die Konto-ID aus der eigenen Sitzung statt sie jedes
  Mal bei ChurchTools zu erfragen (fallen bei einem CT-Aussetzer nicht mehr unnötig aus).
  Dazu 10 neue Wachtests (Beschneidung der öffentlichen Konfiguration, Update-Check-Cache,
  Weitertragen der Konto-ID) – Server-Tests 106 → 116.

## [2.13.5] – 2026-07-16

### Intern

- **Code-Check-Nachschliff (Note 1, 0 Sicherheitsfunde):** Zoom-Wiederherstellung in PageDeck
  entdupliziert (`restoreVisibleZoom`), localStorage-Schlüssel-Grammatik zentralisiert
  (`utils/annotationKeys` + Tests), Zeichen-Engine in `usePointerStrokes` ausgelagert
  (PageDeck 1355→1161 Z.), Redraw-Effekt entschärft, alle react-refresh-Lint-Warnungen beseitigt
  (Lint 0). Kein Verhaltensunterschied.

## [2.13.4] – 2026-07-16

### Behoben

- **Gelöschte Ablaufpunkte lösen sich jetzt immer sichtbar auf:** Ein Punkt, der erst nach dem
  Öffnen des Ablaufs hinzukam und dann wieder gelöscht wurde, verschwand bisher kommentarlos
  (er stand noch in keiner „gesehen"-Basislinie, daher kam kein Auflöse-Platzhalter vom Server).
  Die Ablauf-Ansicht erkennt solche Löschungen jetzt selbst und zeigt auch dafür die
  durchgestrichene Zeile mit Zerfalls-Effekt – nahtlos, ohne Aufblitzen. (#178)
- **Start-Fehlerschirm heilt sich selbst und ist diagnostizierbar:** Der Auffang-Schirm „Die App
  konnte nicht richtig starten" lädt bei einem Chunk-Ladefehler (typisch direkt nach einem Deploy)
  jetzt einmalig still neu, statt stehen zu bleiben; bei echten Fehlern zeigt er zusätzlich die
  Fehlermeldung an (ein Screenshot reicht zur Ferndiagnose). (#176)

### Intern

- **UI-Monolithen aufgeteilt (#140):** `PageDeck.tsx` (1552→1355 Z.) und `ChordChart.tsx`
  (1292→1093 Z.) – Zoom-Persistenz, iOS-Tastatur, Slide-Übergang und Team-Notizen-Import in eigene
  Hooks (`useZoomPersistence`/`useKeyboardInsets`/`useSlideTransition`/`useTeamNotesImport`),
  `mergeStrokes` nach `utils/strokes.ts`. Kein Verhaltensunterschied.
- **Interaktionskern getestet (#141):** Tests für `usePageDraw` (Undo/Redo, Push-Dedup, Key-Wechsel)
  und `Coachmarks`; Playwright-Render-Smoke (`?demo=chart`) als eigener CI-Job `e2e`; Coverage auch
  über `hooks/` + `services/`. Voller Auth-Flow-E2E bleibt offen (#174).

## [2.13.3] – 2026-07-15

### Behoben

- **Hinweis-Balken und Menüs sitzen im Browser wieder unter der Kopfleiste:** Nach dem
  Kopfleisten-Fix (2.13.1) konnten der „Ablauf wurde geändert"-Balken und die beiden
  Chart-Menüs (Aussehen/Modus) im Safari-Tab leicht in die höhere Kopfleiste hineinragen –
  sie halten jetzt denselben Mindestabstand. Installiert unverändert.

## [2.13.2] – 2026-07-15

### Geändert

- **Offline-Anzeige verständlicher:** Statt der technischen Zählung („X Datensätze · Y Dateien")
  zeigt der Mehr-Tab jetzt schlicht „Offline bereit ✓ · zuletzt gespeichert am <Datum, Uhrzeit>".

## [2.13.1] – 2026-07-15

### Behoben

- **Obere Leiste im Browser nicht mehr abgeschnitten:** Im Safari-Tab (nicht installiert) wurde der
  Titel oben von der Adress-/Statusleiste angeschnitten. Die Kopfleisten (Termine/Lieder-Titel,
  Chart-Ansicht, Akkord-Editor) halten jetzt einen ausreichenden Mindestabstand nach oben – im
  installierten Modus unverändert.

## [2.13.0] – 2026-07-15

### Hinzugefügt

- **Zeitfilter für Lied-Statistik (#158):** In der Lieder-Bibliothek lässt sich bei den
  Sortierungen „Häufigkeit" und „Zuletzt" jetzt ein Zeitraum wählen (Von–Bis oder „Alle"). Dann
  zählen und erscheinen nur die Lieder, die in diesem Zeitraum tatsächlich gespielt wurden – so
  siehst du z. B. „was lief in den letzten 3 Monaten am häufigsten". Die Sortierung „A–Z" bleibt
  davon unberührt und zeigt weiter alle Lieder. Nebenbei: „Zuletzt" bezieht sich jetzt auf das
  letzte tatsächlich gespielte Datum (geplante Zukunftstermine zählen nicht mehr als „gespielt").
- **Volle Lied-Auswahl beim Hinzufügen & Verknüpfen (#157):** Beim „Lied hinzufügen" und beim
  Verknüpfen eines Lieds an einen Ablaufpunkt werden jetzt sofort alle Lieder gezeigt (statt einer
  leeren Suche) – mit denselben Möglichkeiten wie in der Bibliothek: durchsuchen, sortieren nach
  A–Z / Häufigkeit / Zuletzt und Zeitfilter. So sieht man beim Planen direkt, was lange nicht dran
  war oder oft läuft. Ein Lied = eine Zeile (Standard-Arrangement); Start alphabetisch.

### Geändert

- **Eintrag bearbeiten – alles in einem Schwung:** Änderungen an einem Ablaufpunkt (Titel, Dauer,
  Zuständige, Bemerkung, Lied verknüpfen/aufheben) werden jetzt in einem einzigen Speichervorgang
  geschrieben statt Schritt für Schritt – schneller und ohne halb gespeicherte Zwischenstände.
  Ein geleertes Dauer-Feld entfernt die Dauer; ein versehentlicher Tipp neben den Dialog verwirft
  vorgemerkte Änderungen nicht mehr.
- **Intern:** Die Nutzungsstatistik liefert je Lied die vergangenen Spieltermine (bis zu 4 Jahre
  zurück); Häufigkeit und „zuletzt" für den gewählten Zeitraum rechnet die App daraus direkt aus –
  ohne erneute Server-Abfrage beim Verstellen des Zeitraums.

### Behoben

- **„Geändert"-Markierungen bleiben nach Updates erhalten:** Der zuletzt gesehene Ablauf-Stand
  wurde in der produktiven Installation nicht dauerhaft gespeichert und ging nach jedem Update
  verloren (der „geändert"-Punkt wäre danach fälschlich überall erschienen). Jetzt liegt er
  zuverlässig auf dem Daten-Volume.

### Sicherheit

- **Ablauf-Abgleich ohne Klartext:** Der Live-Abgleich des Ablaufs überträgt nur noch eine
  Prüfsumme statt der eigentlichen Inhalte (Titel/Notizen/Verantwortliche).
- **Dateien nur von der eigenen ChurchTools-Instanz:** Beim Laden von Datei-Anhängen wird die
  Anmelde-Sitzung ausschließlich an die eigene ChurchTools-Adresse gesendet, nie an fremde Ziele.

## [2.12.0] – 2026-07-14

### Hinzugefügt

- **Live-Aktualisierung:** Änderungen am Ablauf erscheinen jetzt fast sofort bei allen – egal ob
  sie in ChurchTools oder in der App gemacht wurden. Die sichtbare Terminliste aktualisiert sich
  jede Minute von selbst (der „geändert"-Punkt taucht ohne Zutun auf), ein geöffneter Ablauf
  gleicht sich alle paar Sekunden ab und sortiert sich bei Änderungen sofort um. Im geöffneten
  Liederheft springt dagegen nichts von selbst: Dort erscheint ein dezenter Hinweis „Ablauf wurde
  geändert" mit „Neu laden"-Knopf – mitten im Spielen bewegen sich die Seiten nie ungefragt.
- **Im Ablauf sichtbar, was sich geändert hat (#161):** Öffnest du einen Ablauf, in dem sich seit
  deinem letzten Blick etwas getan hat, leuchten die betroffenen Punkte kurz auf – neue, inhaltlich
  geänderte (Tonart, Verantwortliche, Dauer, Notiz) und verschobene Punkte pulsen dreimal in der
  Akzentfarbe. Entfernte Punkte erscheinen noch einen Moment durchgestrichen und lösen sich dann in
  vielen kleinen Teilchen auf („poof", wie beim Löschen einer Nachricht auf dem iPhone). So siehst
  du auf einen Blick, was passiert ist. Wer im Gerät „Bewegung reduzieren" aktiviert hat, bekommt
  eine ruhige, bleibende Hervorhebung statt der Animation.

## [2.11.0] – 2026-07-14

### Hinzugefügt

- **Hinweis, wenn sich ein Ablauf geändert hat (#143):** An der Termin-Karte erscheint ein
  dezenter blauer Punkt, sobald sich der Ablauf geändert hat, seit du den Termin zuletzt geöffnet
  hast – ähnlich wie bei ungelesenen Nachrichten. Er verschwindet, sobald du wieder reinschaust.
  Erfasst wird die ganze Ablauf-Struktur (Lieder, Reihenfolge, Tonart, aber auch verschobene oder
  umbenannte Punkte, Verantwortliche, Dauer, Notiz). Der Hinweis ist persönlich und gilt
  geräteübergreifend (einmal angeschaut, überall weg).

### Geändert

- **ChurchTools-Änderungen erscheinen zeitnah (#159):** Verschobene Ablaufpunkte oder geänderte
  Setlists waren bis zu 5 Minuten lang nicht sichtbar. Jetzt lädt die App die aktuellen Daten beim
  nächsten Öffnen / Zurückkehren nach; die Offline-Verfügbarkeit bleibt unverändert.

### Behoben

- **Update während geöffneter App führt nicht mehr zum Fehler-Bildschirm (#151):** Wird ein neues
  Release eingespielt, während die App gerade offen ist, konnte das erste Öffnen einer noch nicht
  geladenen Seite fehlschlagen (die alte Version verwies auf inzwischen ersetzte Dateien) – es
  erschien die Meldung „Die App konnte nicht richtig starten". Jetzt lädt die App in diesem Fall
  einmal automatisch neu und holt sich die aktuelle Version; ein zweites Fehlschlagen führt weiter
  zur verständlichen Meldung (kein endloses Neuladen). Dauert ein Nachladen ungewöhnlich lange,
  erscheint zusätzlich nach einigen Sekunden ein „Neu laden"-Knopf.

### Sicherheit

- **Datei-Proxy gehärtet (#138):** Aus ChurchTools durchgereichte Dateien werden nur noch als
  sichere Typen (PDF, Bilder, Klartext) direkt angezeigt; alles andere wird heruntergeladen statt
  ausgeführt. Verhindert, dass eine hochgeladene HTML-/Skript-Datei im App-Kontext läuft.
- **Speicher-Obergrenzen für Anmerkungen (#139):** Pro Konto gelten jetzt großzügige Höchstgrenzen
  (Anzahl + Gesamtgröße), und der Server-Zwischenspeicher ist gedeckelt – schützt Server-Speicher
  vor Missbrauch. Im Alltag nicht spürbar.

## [2.10.0] – 2026-07-13

### Geändert

- **Deutlich schnellerer Erststart (#142):** Die App lädt beim Start nur noch das Nötigste
  (Anmeldung + Terminliste, ~69 kB statt ~863 kB komprimiert). Die schweren Teile – v. a. die
  Chart-Anzeige mit dem PDF-Renderer – kommen erst beim ersten Öffnen nach (kurzer Lade-Moment,
  einmalig). Alle nachgeladenen Teile stecken weiter im Offline-Vorrat der installierten App:
  Einmal online geöffnet, funktioniert alles wie gehabt auch ohne Netz. Spürbar vor allem im
  langsamen Kirchen-WLAN.
- **Intern: Anmerkungs-Typen zu einer Quelle zusammengeführt (#137):** Die Datenform der
  Anmerkungen (Striche/Texte/Zoom) war an vier Stellen getrennt definiert und auf dem Server
  bereits veraltet (Format-Felder fehlten). Jetzt gibt es genau eine Definition in `shared/types`,
  und ein Compile-Wächter bricht den Build, falls Server-Prüfung und Typ je wieder
  auseinanderlaufen – Anmerkungsfelder können damit nicht mehr stillschweigend beim Speichern
  verloren gehen (die Bug-Klasse hinter #115). Keine sichtbare Änderung in der App.

### Behoben

- **Hängende ChurchTools-Anmeldung führt nicht mehr in die „Erneut versuchen"-Sackgasse (#149):**
  Liefert ChurchTools minutenlang leere Berechtigungen (realer Vorfall am 13.07.), überbrückt der
  Rechte-Speicher das jetzt zuverlässig – er kennt das Konto neuerdings direkt aus der Anmeldung
  und ist nicht mehr auf eine zweite ChurchTools-Abfrage angewiesen. Ist die ChurchTools-Sitzung
  wirklich unbrauchbar, führt die App automatisch zur Anmeldung, statt vergebliche „Erneut
  versuchen"-Knöpfe zu zeigen. Greift vollständig ab der ersten Neuanmeldung nach dem Update.

### Sicherheit

- **Feinschliff (#146, Teil 1):** Anmeldefelder längenbegrenzt; die öffentliche Konfigurations-
  Abfrage (Login-Screen) verrät keine internen Gruppen-/Rollen-Zuordnungen mehr; die
  Update-Prüfung fragt GitHub bei Netzwerkfehlern nicht mehr ungebremst an.

## [2.9.1] – 2026-07-10

### Behoben

- **Rechte-Änderungen greifen ohne Ab-/Neuanmelden:** Die Berechtigungen wurden auf dem Gerät bis
  zu 30 Minuten zwischengespeichert. Gab der Admin z. B. die Team-Notizen frei, sahen die anderen
  das erst nach langem Warten oder erst nach Abmelden/Neuanmelden. Jetzt wird der gespeicherte Stand
  zwar sofort angezeigt (kein Flackern), aber bei jedem App-Start frisch geprüft – geänderte Rechte
  erscheinen damit schon beim nächsten Neuladen.

## [2.9.0] – 2026-07-10

### Hinzugefügt

- **Team-Notizen (#124):** Anmerkungen bleiben persönlich – aber wer mag, **teilt** sie mit dem
  Team („Mehr → Team-Notizen → Meine Anmerkungen teilen"). Berechtigte wählen im Lied über den
  Personen-Knopf **„Notizen von …"** eine Person und dann eine ihrer Ebenen (Version +
  Darstellungsart, nur solche mit Anmerkungen) und sehen sie **schreibgeschützt in der Ansicht
  dieser Person** (Spalten, Schrift, Version), damit alles an der richtigen Stelle sitzt. Eine
  Leiste bietet **Ansehen / Zusammenführen / Ersetzen** mit **Live-Vorschau** direkt im Chart;
  erst **„Übernehmen"** kopiert die Anmerkungen in die eigenen (bei „Zusammenführen" zusätzlich zu
  den vorhandenen), zusammen mit der Ansicht dieser Ebene – die eigene Tonart bleibt. Wer
  Team-Notizen nutzen darf, legt der Admin unter „Mehr → Verwaltung → Anmerkungen" fest:
  **Gruppen-Zuweisung** (ChurchTools-Gruppen) + **Rollen-Zuweisung** (freigegebene Rollen je
  Gruppe; nichts angehakt = niemand). Die geführte Einführung der Chart-Ansicht wurde um den
  Schritt „Notizen von anderen" ergänzt.
- **Eigene Anmerkungen je Darstellungsart:** „Akkorde & Text" und „Nur Text" haben jetzt getrennte
  Anmerkungen (und eigenen Zoom) – beim Umschalten verrutscht nichts mehr. Bestehende Anmerkungen
  gelten als „Akkorde & Text". Im Lied-Menü zeigt ein kleines Stift-Symbol, welche Versionen und
  Darstellungsarten eigene Anmerkungen haben.
- **Anmerkungsleiste beweglich:** Die Werkzeugleiste lässt sich am Griff senkrecht verschieben und
  über den Pfeil zu einem kleinen Rand-Knopf einklappen (Position und Zustand bleiben pro Gerät
  erhalten).

### Behoben

- **Zoom bleibt nicht mehr in einer Hälfte stecken** beim Wechsel Hochformat ↔ Querformat oder nach
  dem Zurückkehren aus einer anderen App.
- **Anmerkungen auf der inaktiven Chart-Hälfte** (Querformat) lassen sich nicht mehr versehentlich
  auswählen oder bearbeiten – ein Tipp aktiviert dort nur die Seite.

## [2.8.1] – 2026-07-09

### Behoben

- **Kein fälschliches „keine Berechtigung" mehr bei ChurchTools-Aussetzern:** ChurchTools liefert
  gelegentlich für ein paar Sekunden leere Rechte zurück (während es die Berechtigungen einer
  Sitzung neu berechnet), obwohl der Nutzer normal berechtigt ist. Bisher sah man in diesem Moment
  den Hinweis „keine Berechtigung" bzw. musste die Seite mehrfach neu laden. Der Server merkt sich
  jetzt pro Konto die zuletzt gültigen Rechte und liefert sie während eines solchen Aussetzers aus –
  der Nutzer merkt nichts mehr davon. Ein dauerhaftes „keine Berechtigung" wird bewusst nie gemerkt,
  damit tatsächlich Nicht-Berechtigte weiterhin korrekt den Hinweis sehen. Die Rechte werden auf dem
  Daten-Volume abgelegt (überstehen Updates) und gelten bis zu 30 Tage als vertrauenswürdig.

## [2.8.0] – 2026-07-08

### Hinzugefügt

- **Hilfe „Als App installieren":** Der Mehr-Tab erklärt jetzt passend zum Gerät, wie man die App
  auf den Startbildschirm legt – auf iPhone/iPad („Teilen → Zum Home-Bildschirm"), auf dem Mac
  („Teilen → Zum Dock hinzufügen") und auf Android; unter Chrome/Edge erscheint ein echter
  „Installieren"-Knopf. Der Hinweis verschwindet, sobald die App bereits installiert läuft.

### Geändert

- **Deploy robuster gegen Datenverlust:** Die Compose-Dateien setzen den Projektnamen jetzt fest
  (`name:`). Damit bleibt das Daten-Volume (Gemeindename, Links, Anmerkungen) auch dann erhalten,
  wenn beim Aktualisieren im Container Manager versehentlich ein abweichender Projektname entsteht.
  (Hintergrund: Ein einmalig falsch benanntes Projekt hatte am 08.07. dazu geführt, dass die App
  ein leeres Volume einhängte und Werkseinstellungen zeigte – die Daten waren nie verloren.)

## [2.7.2] – 2026-07-08

### Sicherheit

- **Session-Cookie in Produktion nur über HTTPS:** In der Produktiv-Konfiguration trägt das
  Anmelde-Cookie jetzt das `Secure`-Flag und geht damit nie über eine unverschlüsselte Verbindung.
  (#45)
- **Restriktive Content-Security-Policy in Produktion:** Statt die CSP komplett abzuschalten gilt
  jetzt eine enge Richtlinie (nur eigene Quellen, kein eingeschleustes Fremd-Script; pdf.js-Worker
  und Anmerkungs-Bilder ausdrücklich erlaubt). Im reinen LAN-HTTP-Betrieb bleibt die App voll
  nutzbar. Zusätzliche Schutzschicht gegen Cross-Site-Scripting. (#47)

### Behoben

- **Neutraler Marker für bearbeitete Lieder:** Von der App gespeicherte Songversionen tragen jetzt
  den Zusatz „(App)" statt des gemeindespezifischen „(ECG)". Bestehende „(ECG)"-Dateien (und die
  ganz alten „— Bearbeitet"/„— ECG") werden weiterhin erkannt – es geht nichts verloren. (#34)
- **Einseitige Lieder mittig:** Ein Lied/Ablauf mit nur einer Seite wird im Querformat jetzt über
  die volle Breite zentriert statt links neben einer leeren Fläche angezeigt. (#128)

### Geändert

- **Direkt nachnutzbar für andere Gemeinden:** Die Produktiv- und Test-Compose-Dateien wurden von
  gemeindespezifischen Namen befreit (generische Container-/Watchtower-Namen), und die
  Installationsanleitung erklärt jetzt die drei Betriebs-Varianten (Basis / Produktiv / Test).
  Bestehende Instanzen behalten ihr Daten-Volume ohne Migration. (#35)

## [2.7.1] – 2026-07-07

### Sicherheit

- **Abmelden räumt jetzt vollständig auf:** Beim Logout wird auch die dahinterliegende
  ChurchTools-Sitzung serverseitig beendet (vorher blieb sie bis zu ihrem eigenen Ablauf gültig),
  und alle auf dem Gerät zwischengespeicherten Konto-Daten werden entfernt – Offline-Vorrat
  (Abläufe, Lieder, PDFs), lokale Anmerkungs-/Einstellungs-Caches. Wichtig für geteilte
  Gemeinde-Geräte: Der nächste Nutzer sieht keine Daten des vorherigen. Geräte-Einstellungen
  (z. B. „Einführung gesehen") bleiben erhalten.
- **Anmeldung läuft nach spätestens 90 Tagen ab:** Die automatische Verlängerung bei Nutzung
  verlängert nicht mehr unbegrenzt – 90 Tage nach dem Login ist eine Neuanmeldung nötig.
  Bestehende Anmeldungen bleiben beim Update erhalten (Frist zählt ab jetzt).

## [2.7.0] – 2026-07-07

### Hinzugefügt

- **Geführte Einführung für neue Nutzer:** Beim ersten Mal erklären kleine Hinweisblasen direkt am
  jeweiligen Knopf, was wofür da ist – in den Terminen (Terminliste, Liedblätter öffnen,
  Offline-Symbol, Bereiche), in der Ablauf-Ansicht (Lied öffnen, als PDF teilen, bearbeiten) samt
  Bearbeiten-Modus (Sortieren, Punkt bearbeiten, Hinzufügen) und in der Liedansicht (Blättern &
  Zoomen, Lied-Optionen, Darstellung, Anmerkungen). Jederzeit „Überspringen"; im Mehr-Tab lässt
  sich die Einführung erneut starten.

### Geändert

- **Termine-Ansicht aufgeräumt:** Die Liederanzahl steht jetzt als kleine Zahl am Noten-Knopf
  (vorher in der Textzeile abgeschnitten). Das Symbol zum Offline-Speichern ist eine Wolke mit
  Pfeil (statt eines Geräte-Download-Pfeils), passend zur „Wolke mit Haken" für „liegt offline vor".
- **„Vergangene" ohne Netz ausgegraut:** Vergangene Gottesdienste werden live geladen und sind
  offline nicht verfügbar – der Umschalter ist dann ausgegraut und erklärt das per kurzem Hinweis.

## [2.6.0] – 2026-07-06

### Hinzugefügt

- **Offline-Reserve (#32):** Gottesdienste sind im Saal auch ohne Netz verfügbar. Der **nächste**
  Gottesdienst wird automatisch komplett vorgehalten (Ablauf, Charts, PDFs/Bilder – Schalter im
  Mehr-Tab); weitere kommende Gottesdienste lassen sich per **Download-Knopf direkt am Termin**
  offline speichern und werden danach automatisch aktuell gehalten. Ein **Wolken-Symbol am Termin**
  zeigt dauerhaft, was offline bereitliegt. Ohne Netz werden nicht verfügbare Termine und die
  Liedersammlung **ausgegraut** (Tipp erklärt es kurz). Technik: React-Query-Persistenz in
  IndexedDB, Datei-Cache im Service Worker, PDF-Renderer komplett im App-Bundle; Dokumente werden
  als Ganzes geladen statt gestreamt – dadurch öffnen Lieder offline ohne die früheren ~10-Sekunden-
  Hänger. Das App-Logo in der Ecke der Akkord-Blätter ist jetzt fest eingebettet und erscheint
  daher auch offline (vorher fehlte es dort). Grenze: Ohne Netz kein neues Anmelden.
- **Verlässliche Offline-Erkennung & keine Sackgassen (#32):** Die App erkennt „offline" jetzt am
  tatsächlichen Server-Kontakt statt nur an der Netz-Anzeige des Geräts – so greift das Ausgrauen
  auch im Gemeinde-WLAN ohne Internet-/Server-Zugang. Beim Neustart wartet die App, bis der
  Offline-Speicher geladen ist (kein kurzer Anmelde-Bildschirm mehr, der gemerkte Gottesdienst
  bleibt erhalten). Lade- und Fehleransichten haben immer einen Rückweg, und der Anmelde-Bildschirm
  erklärt offline, dass eine Verbindung nötig ist – man bleibt nicht mehr in einer Schleife hängen.
- **Weißer Bildschirm beim Öffnen ohne Netz behoben (#32):** Nach dem kompletten Schließen blieb die
  App beim Wieder-Öffnen ohne Netz manchmal weiß. Ursache war ein „wartender" Hintergrund-Prozess
  (Service Worker), der auf iPad/iPhone beim Kaltstart die App-Hülle nicht auslieferte. Der neue
  Stand aktiviert sich jetzt sofort und zuverlässig – **ohne** die laufende App mitten im
  Gottesdienst neu zu laden. Zusätzliches Sicherheitsnetz: Startet die App einmal nicht, erscheint
  statt eines weißen Bildschirms eine Meldung mit „Neu laden".

### Geändert

- **„Aktualisieren"-Knopf im Lied entfernt:** Der Inhalt (Ablauf/Liedtexte) aktualisiert sich jetzt
  alle 60 Sekunden von selbst – auch wenn das Gerät dauerhaft offen im Lied bleibt. Neu gezeichnet
  wird nur bei echten Änderungen; ohne Netz scheitert das Nachladen lautlos.

## [2.5.2] – 2026-07-06

### Geändert

- **„Nach Updates suchen"-Knopf entfernt:** Er war überflüssig – beim (kompletten) Neu-Öffnen der App
  wird ohnehin automatisch die neueste Version geladen. Die stille Auto-Aktualisierung und der
  Versions-Hinweis bleiben.

### Behoben

- **Normaler Anmerkungs-Text wurde nach kurzer Zeit fett (#115):** Beim Server-Abgleich gingen die
  Format-Angaben (fett/kursiv/unterstrichen/Ausrichtung) verloren, weil sie serverseitig nicht
  gespeichert wurden – beim nächsten Laden wurde normaler Text fälschlich wieder fett. Die Formate
  werden jetzt vollständig mitgespeichert.
- **Gestrichelter Text-Rahmen blieb stehen (#114):** Beim Verlassen des Anmerkungsmodus wird die
  Text-Auswahl jetzt sofort aufgehoben – der Rahmen bleibt nicht mehr bis zum Seitenwechsel sichtbar.
- **Text-Anmerkungen blinkten beim Weiterwischen (#113):** Die Blätter-Animation nutzte einen
  doppelt breiten Schiebe-Streifen, der auf dem iPad (Retina) die maximale GPU-Texturbreite
  überschritt – WebKit zeichnete den Anmerkungs-Text dadurch verzögert (Striche/Seiten sind eigene
  Texturen und waren nicht betroffen), und vorwärts endete die Animation auf einer krummen Position.
  Jetzt werden alte und neue Seite als zwei getrennte, je bildschirmbreite Ebenen geschoben; beide
  Richtungen enden exakt deckungsgleich mit der Live-Ansicht. Zusätzlich: Text-Formatierung im
  Übergang exakt wie live (fett/normal/kursiv/…), Textebene wird beim Seitenwechsel synchron
  zurückgesetzt, Abdeckung steht garantiert vor dem ersten Frame.
- **Altes Lied blitzte bei sehr schnellem Blättern auf:** Startete ein neuer Übergang, während der
  vorherige noch lief (z. B. schnelles Tastatur-Blättern), blieb die alte Seiten-Grafik über der
  neuen liegen. Die Übergangs-Ebenen werden jetzt pro Blättern frisch aufgebaut.

## [2.5.1] – 2026-07-05

### Behoben

- **„Too many requests" im Gemeinde-WLAN behoben:** Das Anfrage-Limit galt versehentlich auch für
  statische Dateien und zählte pro IP – da im Gemeinde-WLAN alle Geräte über eine öffentliche IP
  laufen, teilte sich das ganze Team ein Kontingent und lief beim gemeinsamen Nutzen sofort voll.
  Das Limit greift jetzt nur noch für echte Aktionen und zählt **pro angemeldetem Nutzer**;
  Grenzwerte großzügiger.

## [2.5.0] – 2026-07-05

### Hinzugefügt

- **Update-Hinweis in der App:** Liegt eine neue Version bereit, erscheint ein dezenter Balken
  „Neue Version verfügbar" mit **Jetzt laden** (übernimmt sie sofort) und **Später**. Die App
  sucht dafür aktiv nach Updates – beim Start, bei Rückkehr in den Vordergrund und stündlich.
  Bisher blieben Geräte (v. a. iPhone/iPad-PWA) unbemerkt auf altem Stand hängen; so erreichte
  z. B. der Fix für das „keine Berechtigung"-Schloss die Geräte nie von selbst. Es wird weiterhin
  **nie ungefragt** mitten in der Nutzung neu geladen.
- **„Nach Updates suchen" im Mehr-Tab:** Ein Knopf unter der Versionszeile prüft sofort auf eine
  neue Version und **lädt sie direkt** (kurz „Aktualisiere…", dann neu geladen) bzw. meldet „Du bist
  auf dem neuesten Stand". Verlässlicher Hebel gerade auf dem iPhone, wo die automatische Suche
  beim App-Wechsel manchmal nicht anschlägt.

### Behoben

- **Kopfleiste rutschte beim Sortieren weg (iPhone):** Beim Ziehen eines Ablauf-Punkts mit
  Auto-Scroll verschwand die obere Leiste („‹ Termine" / „✓ Fertig") nach oben und war nur durch
  Drehen des Geräts zurückzuholen. Der Auto-Scroll bleibt jetzt auf die Liste begrenzt und die
  Ansicht wird nach dem Ziehen automatisch zurechtgerückt. (#56)
- **Abgelaufene Sitzung führt jetzt zum Login statt in eine Sackgasse:** War die App-Anmeldung noch
  gültig, die ChurchTools-Sitzung dahinter aber abgelaufen, zeigte die App „Berechtigungen konnten
  nicht geladen werden – Erneut versuchen" – was zwecklos war (nur Neu-Anmelden half). Jetzt erkennt
  die App die abgelaufene Sitzung, meldet automatisch ab und führt direkt zum Login. (#104)

## [2.4.1] – 2026-07-04

### Geändert

- **Spalten & Textgröße geräteübergreifend:** Diese Einstellungen sind jetzt auf allen Geräten
  gleich (über das Konto synchronisiert). Nur der **Zoom** bleibt bewusst pro Gerät getrennt
  (iPad/PC vs. iPhone).
- **Eintrag hinzufügen (Text):** zeigt jetzt dieselben Feld-Überschriften wie das Bearbeiten
  (Titel · Dauer · Zuständig · Bemerkung).
- **Verknüpfung aufheben:** entfernt jetzt auch den Titel (kein zurückbleibender Liedtitel), und
  der Bearbeiten-Dialog bleibt offen – so kann man den Punkt direkt neu benennen.
- **Ladekringel** ist ein weich auslaufender Ring statt eines harten Segments.

### Behoben

- **Sporadisches „keine Berechtigung"-Schloss:** Liefert ChurchTools kurzzeitig leere Rechte
  (ein bekannter Aussetzer, z. B. beim Neu-Laden), versucht die App es jetzt automatisch erneut,
  statt sofort das Schloss zu zeigen. Ein **Admin** bekommt zudem immer Zugriff.

## [2.4.0] – 2026-07-03

### Neu

- **PDFs mitten im Ablauf:** Hochgeladene Lied-PDFs/Bilder sind jetzt Teil des **durchgehenden
  Ablaufs** – man wischt nahtlos über alle Lieder (Akkorde und PDFs gemischt), und im Querformat
  stehen zwei Seiten nebeneinander (auch über Lied-Grenzen). Vorher war eine PDF eine isolierte
  Einzelansicht.
- **Weiche Blätter-Animation:** Beim Blättern schiebt sich die neue Seite horizontal herein (wie
  im Foto-Viewer) – ruhiger Übergang statt hartem Umschalten.
- **Anmerkungen im 2-Seiten-Modus:** Nur die **aktive** Seite ist beschreibbar und hervorgehoben,
  die andere ist ausgegraut und gesperrt; ein Tipp wechselt die aktive Seite (kein versehentliches
  Kritzeln auf der falschen Seite mehr).
- **Text-Anmerkungen direkt auf der Seite:** Antippen setzt einen Cursor genau an der Stelle
  (wie in Word) – lostippen, außerhalb tippen legt den Text fest. Zeilenumbrüche möglich;
  ausgewählten Text verschieben, Größe über einen Ziehknopf ändern (Anzeige in vertrauten „pt");
  ein Tipp auf einen bestehenden Text öffnet ihn direkt zum Bearbeiten.
- **Text formatieren:** Fett, Kursiv, Unterstrichen sowie linksbündig/zentriert/rechtsbündig –
  je Textblock, wirkt live auf den ausgewählten Text bzw. auf den nächsten neuen.
- **Dickere Strichstärken:** Stift, Marker und Radierer bieten zusätzliche, deutlich dickere
  Stufen (Radierer bis „Flächen-Format").
- **Akkorde per 1-Tipp:** Im Editor fügt ein Tipp auf den Grundton den Akkord sofort ein; Zusätze
  (m, 7, maj7, sus4 …) und Bass (Slash-Akkorde wie A/C#) hängen sich direkt an.
- **Staging-Version sichtbar:** Auf der Test-Instanz zeigt der „Mehr"-Tab den Build-Stand
  (`staging-<commit>`), damit man den geladenen Stand erkennt.

### Geändert

- **Zoom-/Blätter-Gesten neu:** **ein Finger blättert, zwei Finger zoomen und verschieben** – auch
  im Zeichenmodus (Zoomen/Verschieben kritzelt nicht mehr ins Dokument; beim Apple Pencil zeichnet
  der Stift, die Finger zoomen). Die „Zurück/Fertig"-Leiste entfällt – ein Pinch zoomt und speichert
  automatisch, Zurücksetzen über den Knopf in der Kopfleiste.
- **Anmerkungs-Werkzeugleiste** aufgeräumt: klare, einheitliche Icons, größere Knöpfe, ein
  Farbknopf mit aufklappender Farbreihe. Vier Farben (Rot, Blau, Grün, Orange) + eigener Farbwähler.
  Alle Werkzeuge einheitlich bedienbar: erster Tipp wählt, zweiter Tipp klappt die Einstellungen
  auf (Strichstärke bzw. Text-Einstellungen als eigener Balken), ein dezenter Punkt-Hinweis am
  aktiven Werkzeug zeigt das an. Die Einstellungen klappen jeweils auf Höhe ihres Werkzeugs auf.
- **Editor** aufgeräumt: kompakter Kopf, moderner Text-Look (proportional statt „Schreibmaschine",
  Akkorde farbig), mehrseitige und scharfe Vorschau.
- Die Fußzeilen-Punkte markieren im Querformat beide sichtbaren Lieder.

### Behoben

- **Zoom bleibt zuverlässig erhalten** – lokal wie serverseitig, über App-Wechsel/Neustart,
  Lied-/Seitenwechsel, Hochformat↔Querformat und das Öffnen/Schließen des Editors; kein
  Zurückspringen zur Mitte mehr, gleiche Seite links wie rechts.
- **Editor-Tastatur** schiebt nicht mehr die ganze Ansicht hoch – nur der Textbereich scrollt.
- **Text-Anmerkung auf dem iPad:** Die Bildschirmtastatur öffnet jetzt zuverlässig und schiebt
  die Ansicht nicht mehr weg – nur der Notenbereich hebt sich so weit, dass der Cursor sichtbar
  bleibt; kein hängender Balken beim Schließen der Tastatur mehr.
- **Sporadisches „keine Berechtigung"-Schloss behoben:** Eine kurzzeitig leere Rechte-Antwort von
  ChurchTools wird jetzt als Aussetzer erkannt und automatisch erneut versucht, statt fälschlich
  „keine Berechtigung für Lieder oder Abläufe" anzuzeigen.
- Einseitige PDF steht im Querformat an der richtigen Stelle (rechts neben dem Vorgänger).

## [2.3.2] – 2026-07-02

### Geändert

- **Länger angemeldet bleiben:** Die Anmeldung gilt jetzt **30 Tage** statt nur 12 Stunden und
  verlängert sich bei jeder Nutzung automatisch (gleitendes Ablaufdatum) – das ständige
  Neu-Anmelden entfällt bei regelmäßiger Nutzung. Hinweis: ChurchTools kann seine eigene Sitzung
  unabhängig davon früher beenden; auf dem iPhone/iPad (Web-App vom Home-Bildschirm) löscht iOS
  Cookies nach etwa 7 Tagen ohne Nutzung – beides liegt außerhalb der App.

## [2.3.1] – 2026-07-02

### Neu

- **Mehr Einstellungen beim Hinzufügen:** Das Fenster „Eintrag hinzufügen" hat für Text-Punkte
  jetzt ein Feld **Dauer (Minuten)** – vorher fehlte es hier.
- **Direkt weiterbearbeiten nach Lied-Hinzufügen:** Sobald ein Lied zum Ablauf hinzugefügt wurde,
  öffnet sich automatisch dessen Bearbeiten-Dialog, sodass Dauer, Zuständige, Bemerkung und die
  Uhrzeit-Anzeige gleich gesetzt werden können.

### Behoben

- **Überschriften im Bearbeiten-Modus wieder bearbeitbar:** Eine Überschrift lässt sich jetzt per
  Antippen (bzw. über den Stift) umbenennen; bisher war sie nur verschiebbar.

### Geändert

- **Optik im Bearbeiten-Modus:** Das unsauber dargestellte Zeichen „⠿" ist durch ein sauberes
  6-Punkte-Griff-Icon ersetzt; die Ziehgriffe sind kräftiger und der Bearbeiten-Stift in
  Akzent-Blau hervorgehoben.

## [2.3.0] – 2026-07-01

### Neu

- **Komfortabler ChordPro-Editor (neu gebaut):** Der Lied-Editor basiert jetzt auf CodeMirror und
  bietet Syntax-Farben (Akkorde blau, Direktiven teal), echtes **Rückgängig/Wiederholen**, sauberes
  Einfügen an der Cursorposition, **Auswahl-Menüs** für Akkorde (Dur/Moll/7) und Formate (deutsch
  beschriftet mit Erklärung), zuletzt genutzte Akkorde, Transponier-Regler und eine **echte
  PDF-Vorschau** („wie gedruckt") mit Umschalter **Editor · Beide · Vorschau** (je nach Fenstergröße). (#37)

### Geändert

- **Editor besser lesbar:** In den Info-Zeilen (`{title: …}`, `{artist: …}`, `{key: …}`) wird nur
  noch das Label dezent teal eingefärbt – der eigentliche Wert (Titel/Artist/Tonart) steht jetzt
  kräftig und gut lesbar in normaler Textfarbe. Liedtext etwas größer und luftiger.
- **Ablauf-Bearbeiten an die Ansicht angeglichen:** Der Bearbeiten-Modus sieht jetzt genauso aus wie
  die normale Ablauf-Ansicht (gleiche Positionen und Höhen) – kein Springen mehr beim Umschalten;
  Ziehgriff in der Zeit-Spalte, Bearbeiten per Stift.
- **Lied-Menü leichter auffindbar:** In der Akkord-Ansicht öffnet jetzt der gesamte Kopf-Bereich
  (Titel samt Tonart/Capo/Version/Tempo) das Lied-Menü – mit deutlich sichtbarem Auslöser, nicht
  mehr nur über den Titel. (#42)
- **Ablauf-Bearbeiten an die Ansicht angeglichen:** Beim Umschalten in den Bearbeiten-Modus bleiben
  Zeilenhöhe und Position gleich (die Uhrzeit-Spalte wird zum Ziehen-Griff, Dauer und Zuständige
  bleiben sichtbar). Lieder sind deutlich hervorgehoben, die Minutenangaben stehen auf einer Linie,
  ein Stift zeigt die Bearbeitbarkeit; Überschriften ohne Uhrzeit.

### Behoben

- Termine am gleichen Tag werden nach Uhrzeit sortiert. (#36)
- Manuell (als Freitext) zugeordnete Zuständige werden im Ablauf angezeigt. (#38)
- Beim Wechsel des Zeichenwerkzeugs schließt eine offene Textbearbeitung. (#39)
- Pinch-Zoom in der Akkord-Ansicht bleibt erhalten und friert beim Drehen (Hoch-/Querformat)
  nicht mehr ein. (#33)

### Behoben

- **Festhängender Zoom in der Akkord-Ansicht (iPad):** Ein reingezoomter Ausschnitt konnte beim
  Drehen bzw. über mehrere Lieder hinweg „kleben" bleiben oder fälschlich für alle Lieder gelten.
  Der Zoom wird jetzt pro Ausrichtung (Hoch-/Querformat) und pro Lied-Seite getrennt gemerkt. (#33)
- **Reihenfolge gleichzeitiger Termine:** Termine bzw. Einträge mit derselben Uhrzeit werden jetzt
  stabil und nachvollziehbar sortiert. (#36)
- **Zuständige als Freitext:** Frei eingetragene Namen (ohne Dienst-Klammern) werden im Ablauf jetzt
  mit angezeigt – nicht nur die über den Dienstplan zugewiesenen Personen. (#38)
- **Textfeld-Werkzeug:** Das Wechseln des Werkzeugs bzw. ein Tipp ins Leere schließt ein offenes
  Textfeld jetzt sauber und legt kein ungewolltes neues Feld an. (#39)

### Intern

- Anzeige- und Zustandslogik von `App` und `ChordChart` in eigene Hooks ausgelagert
  (`useAppNav`/`navStorage`, `useChartNavigation`, `useChartEditor`), tote Kopf-Styles entfernt –
  reine Wartbarkeit, ohne Funktionsänderung.
- GitHub-Actions auf Node-24-fähige Versionen gehoben (beseitigt die Node-20-Abkündigungswarnung).
- Die geplante **Offline-Reserve** (Issue #32) wurde bewusst wieder aus `main` herausgetrennt und
  liegt separat auf einem eigenen Branch – auf iPad noch nicht zuverlässig; wird später fortgesetzt.

## [2.2.0] – 2026-06-30

Großes Aufräum-, Verteilungs- und Härtungs-Release.

### Neu

- **Setup per Doppelklick** für andere Gemeinden: `deploy/setup.command` (macOS/Linux) und
  `deploy/setup.bat` (Windows) – prüfen Docker, fragen die ChurchTools-URL ab, erzeugen das
  Session-Secret und starten die App.
- **Update per Doppelklick:** neue Skripte `deploy/update.command` / `deploy/update.bat`
  (Daten bleiben erhalten).
- **Hilfeseite** `docs/betrieb/troubleshooting.md` mit Schritt-für-Schritt-Lösungen für die
  häufigsten Stolpersteine.
- **Update-Hinweis in der App:** Im „Mehr"-Tab erscheint dezent ein Hinweis, sobald eine neuere
  Version verfügbar ist – mit Link zu „Was ist neu". Quelle ist die neueste GitHub-Release-Note
  (serverseitig gecacht); jeder Release-Tag erzeugt nun automatisch ein GitHub Release.

### Geändert

- **Dokumentation & Repo-Struktur aufgeräumt:** Der Projekt-Root enthält nur noch das Nötigste
  (`README`, `INSTALL`, `UPDATE`, `CHANGELOG`, `LICENSE`, `CLAUDE.md`); die übrige Doku ist jetzt
  nach `docs/betrieb/`, `docs/entwicklung/` und `docs/archiv/` einsortiert.
- **Veraltete Doku-Inhalte korrigiert:** öffentliches Repo + MIT-Lizenz (statt „privat/proprietär"),
  White-Label als verworfen markiert, Doppelungen entfernt (Changelog und Backend-API jeweils nur noch
  an einer Stelle) und tote Verweise (gelöschte `WHITE-LABEL.md`) bereinigt.
- **Installation robuster:** Setup-Skripte unterscheiden „Docker nicht installiert" vs. „nicht
  gestartet", prüfen Compose v2 und halten das Fenster bei Fehlern offen; `INSTALL.md` erklärt den
  Doppelklick-Weg inkl. macOS-Gatekeeper- und Windows-SmartScreen-Hinweis.
- **Update-Strategie überarbeitet:** Releases tragen jetzt auch einen Major-Tag (`:2`); Gemeinde- und
  Prod-Instanz sind auf `:2` gepinnt (sichere Updates, kein ungewollter v3-Sprung). Das veraltete
  `containrrr/watchtower` wurde abgelöst – die Test-Instanz nutzt den gepflegten Fork
  `nickfedor/watchtower`, die Prod-Instanz aktualisiert bewusst (Hinweis künftig über das In-App-Banner).
- **Container-Healthcheck** im Docker-Image: Docker/Container-Manager erkennt jetzt, ob die App
  wirklich antwortet (prüft `/api/health`).
- **Automatische Tests für die ChurchTools-Anbindung** ergänzt (39 zusätzliche Server-Tests):
  Versions-Erkennung, Uhrzeit-Ausblenden, Zuständige, Zeitzonen-Umrechnung u. a. – fängt Fehler
  bei künftigen Änderungen früh ab, statt erst im Gottesdienst.

### Sicherheit

- **App läuft im Container jetzt als unprivilegierter Benutzer** (statt als root): zusätzliche
  Schutzschicht. Ein Entrypoint übereignet das Daten-Volume beim Start automatisch – auch
  bestehende Instanzen funktionieren ohne manuellen Eingriff weiter.
- **`SESSION_SECRET` ist in Produktion jetzt Pflicht** – kein unsicherer Fallback mehr (sonst wären
  die signierten Login-Cookies fälschbar). In der Entwicklung bleibt ein Komfort-Default.
- **Neues Flag `COOKIE_SECURE`** (Standard aus): Wer ausschließlich über HTTPS läuft (Reverse
  Proxy/Cloudflare), setzt es auf `true` und liefert das Login-Cookie dann nur noch über HTTPS aus.
  Im reinen LAN-HTTP-Betrieb bleibt es aus (unverändertes Verhalten).

## [2.1.7] – 2026-06-26

### Geändert

- **Bearbeiten-Hinweis** im Ablauf-Bearbeiten-Modus präzisiert: „Ziehen zum Sortieren · Eintrag antippen zum Bearbeiten" (vorher „Punkt …").

## [2.1.6] – 2026-06-26

### Neu

- **Neue Ablauf-Ansicht** in der Setlist (ersetzt die reine Lied-Liste): zeigt den kompletten Gottesdienst-Ablauf wie in ChurchTools – aufgeräumt mit Uhrzeit, Dauer je Punkt, Notizen und Zuständigen, auch Nicht-Lied-Positionen. Lieder darin sind antippbar und führen direkt zu den Charts.
- **Liederheft direkt aus der Terminübersicht:** Jede Termin-Karte hat (wenn Lieder vorhanden) rechts einen Noten-Button, der sofort die Lieder-Charts des Gottesdienstes öffnet – ohne Umweg über den Ablauf.
- **Uhrzeit pro Punkt ausblenden** (mit Bearbeiten-Recht): über das Bearbeiten-Fenster eines Punkts lässt sich die Uhrzeit aus-/einblenden (z. B. bei Soundcheck oder wenn mehrere Dinge gleichzeitig laufen) – **echt mit ChurchTools synchronisiert** (das „Auge"), in beide Richtungen. Der Punkt selbst bleibt mit Titel und Dauer erhalten.
- **Dauer pro Punkt bearbeiten** (mit Bearbeiten-Recht): über das Aktionsmenü eines Punkts die Dauer in Minuten setzen – schreibt nach ChurchTools, die Uhrzeiten verschieben sich automatisch.
- **Bemerkung bearbeiten** (mit Bearbeiten-Recht): Notiz/Beschreibung eines Eintrags im Bearbeiten- und Hinzufügen-Fenster setzen (wie „Bemerkung" in ChurchTools); wird im Ablauf angezeigt.

### Geändert

- **Einheitliche Dialoge:** Eintrag bearbeiten/hinzufügen sowie die Einstellungs-Dialoge (Organisation, Links verwalten) erscheinen jetzt als zentrierte Fenster mit allen Feldern auf einen Blick – statt der von unten einfahrenden Schublade. Konsistent und näher an ChurchTools.

### Behoben

- **Versionsanzeige im Mehr-Tab** zeigte fest „v2.0" statt der echten Version. Sie wird jetzt zur Build-Zeit aus dem Git-Tag gesetzt (`VITE_APP_VERSION`, vom CI als Build-Arg) und veraltet damit nicht mehr.

## [2.1.5] – 2026-06-26

### Neu

- **„Kaffee spendieren"-Bereich** im Mehr-Tab **und auf der Login-Seite**: dezente, freiwillige Unterstützung für den ehrenamtlichen Entwickler über PayPal mit vorgewählten Beträgen (1/3/5 €) und freier Eingabe. Bewusst zurückhaltend ganz unten platziert.

## [2.1.4] – 2026-06-26

### Geändert

- **Button „Punkt hinzufügen" → „Eintrag hinzufügen"** im Ablauf-Bearbeiten-Modus (passt besser, da auch Überschriften und Texte hinzugefügt werden).

## [2.1.3] – 2026-06-26

### Behoben

- **Unnötige Lücken bei breiten Akkorden:** Steht ein Akkord über einer kurzen Silbe (z. B. `E/G#`
  über „ler", `C#m` über „An"), wurde bisher immer mindestens die Akkordbreite freigehalten – auch
  wenn das nächste Wort gar keinen Akkord hat. Das erzeugte sichtbare Lücken („An␣␣␣den",
  „Ich␣␣␣glaube"). Jetzt darf ein breiter Akkord über die folgenden akkordlosen Wörter ragen (wie
  in Lead-Sheets üblich); Extra-Platz wird nur erzwungen, wenn direkt danach wieder ein Akkord
  käme – Akkorde überlappen also nie.
- **Einheitlich linksbündige Zeilen:** Zeilen, die im Quelltext nach dem ersten Akkord mit
  Leerzeichen beginnen (`[A]   Ich…`), starteten eingerückt, während andere bündig am Rand
  standen. Jetzt beginnt jede Zeile bündig am linken Rand. Mehrfach-Leerzeichen innerhalb der
  Zeile bleiben unberührt.

## [2.1.2] – 2026-06-26

### Behoben

- **Lücken in der „Akkorde & Text"-Ansicht:** Akkorde, die im Quelltext mit Leerzeichen vor dem
  Wort notiert sind („[C] wort"), landeten auf einem reinen Leerzeichen und wurden auf Akkordbreite
  aufgezogen – das erzeugte eine Lücke, über der der Akkord schwebte. Jetzt sitzt der Akkord bündig
  über dem zugehörigen Wort. Reine Instrumental-Akkorde ohne Text behalten ihren Abstand.
- **„Nur Text"-Ansicht sauber dargestellt:** Bisher wurden nur die Akkorde ausgeblendet, sodass
  Silbentrenner („Va - ter"), akkordbedingte Lücken und Einrückungen stehen blieben. Jetzt wird der
  reine Liedtext als ordentlicher, linksbündiger Fließtext gerendert – Silben werden zusammengeführt
  („Vater"), Mehrfach-Leerzeichen reduziert und Einrückungen entfernt. Die Akkord-Ansicht bleibt
  unverändert.

### Geändert

- **Zoom-Notausgang in die Kopfleiste:** Der Knopf „Zoom zurücksetzen" sitzt jetzt oben in der
  Menüleiste neben „Aa" (statt schwebend über dem Liedtext) und erscheint nur, wenn eine Seite
  reingezoomt ist. Neues Symbol (Lupe mit Rahmen-Ecken) passt zum übrigen Icon-Stil.
- **Seitenzahl nur bei mehrseitigen Liedern:** Die Anzeige unten rechts erscheint in der
  Strom-/Mehrseiten-Ansicht nur noch, wenn das aktuelle Lied mehr als eine Seite hat, und zählt
  lied-bezogen (z. B. „Seite 1 / 2"). Bei einseitigen Liedern entfällt sie – die Pfeile genügen.

## [2.1.1] – 2026-06-25

### Behoben

- **Festhängender Zoom in der Strom-/Mehrseiten-Ansicht (iPad):** Eine reingezoomte Seite konnte
  „kleben" bleiben – besonders, wenn ein gespeicherter Zoom beim Öffnen wiederhergestellt wurde
  (dann gab es keinen sichtbaren Ausweg). Neu erscheint ein Knopf **„Zoom zurücksetzen"**, sobald
  eine Seite vergrößert ist; ein Tipp setzt die Seite auf Normalgröße zurück **und** löscht ihren
  gespeicherten Zoom dauerhaft. Pinch-Zoom und das bewusste Speichern eines Ausschnitts bleiben
  unverändert.

## [2.1.0] – 2026-06-25

### Neu

- **Mehrere benannte Lied-Versionen:** Statt nur „Original/Bearbeitet" lassen sich pro Lied
  beliebig viele benannte Versionen anlegen (z. B. „Akustik", „Jugend"), umschalten, umbenennen
  und löschen. Versionen liegen im ChurchTools-Arrangement und sind für das ganze Team sichtbar.
  Tonart, Kapo, Spalten, Schrift, Abschnitts-Transponierung **und Anmerkungen gelten je Version**.
- **Persönliches Setup pro Konto (geräteübergreifend):** Anmerkungen (Stift/Text), Zoom sowie die
  Lied-Einstellungen werden jetzt am ChurchTools-Konto auf dem Server gespeichert und synchronisiert
  (vorher nur lokal pro Gerät). **Musikalische Einstellungen** (Tonart, Kapo, Abschnitte, gewählte
  Version, Nur-Text, Anzeige) gelten auf allen Geräten gleich. **Display-abhängige Einstellungen**
  (Spalten, Schrift, Zoom) werden **pro Gerätetyp** geteilt – Handy und „Tablet/Computer" getrennt,
  damit z. B. 2 Spalten vom iPad nicht auf dem Handy landen. Aktualisiert sich automatisch (alle
  30 s bzw. beim Zurückkehren zur App); vorhandene Geräte-Daten werden beim ersten Start übernommen.
- **Akkord-Ansicht als PDF (SongSelect-Look):** Jedes Lied wird aus dem ChordPro-Text als
  sauberes PDF erzeugt und angezeigt. Komplett **schwarz** (saubere S/W-Ausdrucke), deutliche
  Abschnitts-Labels (Vers/Refrain), Kopfzeile mit Tonart/Taktart/BPM und dem
  **ChurchTools-Musik-App-Logo oben rechts**. Lange Zeilen werden umbrochen, Abschnitte bleiben
  zusammen, 2-spaltiger Satz ohne Überlappung.
- **Zoom als Modus:** Pinch zum Zoomen, dann **✓ (Fertig) / ✗ (Zurück)** zum Festsetzen der
  Ansicht – danach funktionieren Wischen und Tippen wieder normal. Der Zoom wird **pro Lied-Seite
  dauerhaft gespeichert** (kein blauer Aktiv-Balken im Live-Betrieb).
- **2-Seiten-Querformat-Strom:** Im Querformat laufen zwei Seiten nebeneinander als ein Strom
  über den ganzen Ablauf; jede Seite ist ein eigener Bereich mit eigenem Zoom. Seiten auf leicht
  grauem Grund mit Mittelstreifen (Seitenränder beim Zeichnen sichtbar); eine einzelne Seite ist
  linksbündig, das letzte Lied steht nie allein (rechts, vorheriges links).
- **Volle Anmerkungen pro Lied-Seite:** Stift, Marker (glatter Leuchtstrich), Radierer (Farben
  Schwarz/Rot/Gelb), Textfelder sowie **Rückgängig/Wiederholen** – pro Version gespeichert.
- **Ablauf-Export als PDF** (Teilen-Symbol) – exportiert die Lieder genau wie angezeigt.

### Geändert

- **Viewer-Hintergrund** der Akkord-Ansicht jetzt leicht grau (statt weiß) + dezenter Seitenschatten,
  damit beim Zeichnen die Seitenränder klar erkennbar sind.
- **App-Logo** im PDF eng in die obere rechte Ecke gesetzt (eigene, zugeschnittene Logo-Variante
  ohne transparenten Rand; das App-Icon bleibt unverändert).
- **Auslieferung Test-Instanz:** Auto-Deploy über ein `:staging`-Image (GitHub-CI) + Watchtower auf
  dem NAS – kein manueller Container-Neubau mehr (siehe `deploy/docker-compose.staging.yml`).
- **Wartung:** Build-Werkzeug **Vite auf 8** angehoben (inkl. Vitest 3, `@vitejs/plugin-react`,
  `vite-plugin-pwa`). Behebt die zurückgestellten `npm audit`-Findings in `esbuild` (betrafen nur
  den lokalen Dev-Server, kein Produktivrisiko): von 7 Hinweisen (u. a. „high"/„critical") auf 1
  „low" (Windows-only Dev-Server). Build/Tests (44)/Lint grün. Keine Änderung am App-Verhalten.
- Basis-Image und CI auf **Node 22** (Vite 8 setzt Node ≥ 20.19 voraus).
- Vitest: deprecated `environmentMatchGlobs` entfernt – Komponenten-Tests setzen ihre
  jsdom-Umgebung per `// @vitest-environment`-Docblock.

### Behoben

- **Anmerkungen zuverlässiger:** kein Festhängen mehr (Pointer-Capture, nur Primär-Finger,
  Abbruch-Behandlung); über Textfeldern kann nun mit Stift/Marker gezeichnet werden.
- **Marker** zeichnet wieder einen glatten, gleichmäßigen Leuchtstrich (kein „Gepunktel" mehr).
- **Textfelder:** ließen sich nicht platzieren (Text-Ebene war 0×0) – behoben. Nach dem Eintippen
  ist der Text ausgewählt (Bearbeiten-/Verschieben-Rahmen); ein Klick ins Leere schließt nur das
  Eingabefeld bzw. hebt die Auswahl auf, statt ein neues Feld anzulegen oder den Text zu verschieben.
- **Auto-Auffrischung** überschreibt keine gerade gemachten Anmerkungen/Einstellungen mehr, bevor
  sie hochgeladen sind (Text bleibt stehen, „Alles löschen" wird nicht wieder zurückgeholt).
- **Letztes Lied** im 2-up-Querformat steht jetzt rechts (vorheriges links) statt allein links.
- **„Link hinzufügen"** stürzt nicht mehr ab, wenn die App über HTTP läuft (`crypto.randomUUID`
  nur im sicheren Kontext – Fallback ergänzt).
- Akkord-Seiten füllen im **Hoch- und Querformat** korrekt die Höhe (kein zu kleines Dokument).
- Rand-Tippen überspringt keine zweite Seite mehr; nach Rückkehr in die App stimmt die
  Querformat-Ansicht wieder.
- Liederliste: runder **Hinzufügen-Knopf** statt eckigem Kasten, einheitliche Zeilenhöhen;
  keine ungewollte vertikale Scroll-Bewegung der ganzen WebApp mehr.

## [2.0.1] – 2026-06-22

### Behoben

- **iOS-PWA-Layout (Homescreen/Standalone):** App füllt jetzt zuverlässig den vollen Bildschirm
  in **beiden** Ausrichtungen. Ursachen behoben:
  - `100dvh` aktualisierte sich beim Drehen nicht (Tab-Leiste rutschte im Querformat unter den
    Bildschirm) → App-Höhe wird jetzt aus `window.innerHeight` gesetzt (`--app-h`, mehrfach
    nachgesetzt bei `load`/`pageshow`/rAF) **plus** der unteren Safe-Area, die `innerHeight` im
    Standalone-Modus ausschließt (sonst dunkler Streifen unter der Leiste).
  - Detailansichten (Setlist/Chart) richteten ihr `position:absolute`-Layout am Layout-Viewport
    aus (ohne untere Safe-Area) → `#root` ist jetzt Bezugsrahmen, die Ansichten füllen die volle
    Höhe (kein leerer Balken / dunkler Streifen mehr).
  - Scrollbereiche bekommen unten Platz, damit der letzte Eintrag über den Home-Strich hinaus
    scrollbar ist.
- **Chord-Chart-Footer** springt nicht mehr zwischen 1- und 2-zeiligen „Nächstes Lied"-Titeln
  (feste Mindesthöhe, max. 2 Zeilen) und sitzt mit stabilem Abstand über dem Home-Strich.
- Tab-Leiste: Abstand der Symbole über dem Home-Strich vereinheitlicht und feinjustiert.

## [2.0.0] – 2026-06-19

Erster **öffentlicher** Release, für die Verteilung an andere Gemeinden
(jede Gemeinde betreibt ihre eigene, autarke Instanz desselben Codes).

### Geändert

- **ChurchTools-Look** als feste App-Optik (Tab-Navigation, neue Farb-/Schrift-Tokens,
  Light/Dark). Die frühere White-Label-Idee (Theming pro Gemeinde) ist verworfen.
- **Von ECG entkoppelt:** `CHURCHTOOLS_BASE_URL` ist Pflichtfeld ohne Default (die App
  startet nicht ohne eigene URL), Gemeindename-Default neutral, Titel generisch.
- Feature „bearbeitete Songversion" intern neutral benannt (vorher überall „ECG"); der
  Datei-Suffix heißt jetzt `— Bearbeitet.chordpro`. Alte `— ECG.chordpro`-Dateien werden
  weiterhin erkannt und beim nächsten Speichern automatisch übernommen.

### Hinzugefügt

- **Verteilung per fertigem Image:** automatischer Build bei jedem Versions-Tag
  (`v*`) → Multi-Arch-Image (amd64 **und** arm64) nach GHCR.
- End-User-Verteilpaket unter `deploy/` (image-basiertes `docker-compose.yml` + `.env.example`).
- **Frei konfigurierbare Links** (Mehr-Tab + optional Login-Seite), pro Instanz anpassbar.
- **Dokumentation:** `README.md`, `INSTALL.md`, `UPDATE.md` und interne Onboarding-Checkliste.
- **MIT-Lizenz** + Disclaimer (inoffizielles Community-Projekt, nicht mit der ChurchTools GmbH verbunden).

## [1.0.0] – 2026-06-18

- Internes/privates Release der App (Setlist aus ChurchTools, Auto-Transponierung,
  ChordPro-Editor, Dokumenten-Viewer, rechtebewusste UI). Produktiv für die ECG Donrath.

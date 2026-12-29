# Gemeinde-Stream (früher Gebetsabend) – ChurchTools-Erweiterung

> **Umbenannt am 14.12.2026:** Die Erweiterung heißt jetzt **„Gemeinde-Stream“** und ist für beliebige interne Übertragungen gedacht (Gottesdienst, Gebetsabend, Mitgliederversammlung …). Das Kürzel **`gebetsabend`** bleibt (Adresse `/ccm/gebetsabend/`, Dateiname dieser Anleitung, Release-Tags `gebetsabend-v…`).
>
> **Stand: v1.0.0 (23.12.2026, neuer Name; die Einrichtung führt durch alle Rechte und lässt sich jederzeit prüfen; Passwort und
> Name der Zuhörenden gehen nicht mehr an den Server von VDO.Ninja). v0.2.0 (20.11.2026, „Ruhige Bedienung“: Reiterleiste „Start · Einstellungen“ – die Einstellungen sind der letzte Reiter, nur mit Recht; Seitenkopf wie in den anderen Erweiterungen, Fenster liegen immer ganz oben. v0.1.1, 19.11.2026: volle Fensterbreite, Esc schließt Fenster, Fenster am iPhone ruckeln nicht mehr; erste Version v0.1.0 vom 06.11.2026, Bauplan G1–G4).** Die Erweiterung lässt sich installieren und
> **geführt einrichten** (legt ihre zwei Kategorien an und vergibt die Rechte nach einer Vorschau). Danach zeigt sie den **nächsten Termin** und **„Jetzt
> zuhören“**; die Technik **startet und beendet** die Übertragung direkt in der Seite, sieht **wer zuhört** und stellt
> den Kalender ein. Die Zuhörer richtet man am besten persönlich ein: anmelden mit „Angemeldet bleiben“, Passwort im
> Handy speichern, die Seite als Symbol auf den Home-Bildschirm legen.

Der Gemeinde-Stream überträgt Veranstaltungen für Gemeindeglieder, die nicht kommen können – mit Bild und Ton, nur für Personen mit
ChurchTools-Zugang und Recht an der Erweiterung. Übertragen wird mit **VDO.Ninja** (Peer-to-Peer im Browser) im
eingebetteten Fenster; einen Link zum Weitergeben gibt es nicht. Es gibt **keinen eigenen Server**.

## Installieren

> **Vorher einmalig:** Erweiterungen muss der ChurchTools-Support für eure Instanz freischalten. Fehlt unter
> _Administration_ der Punkt „Erweiterungen“, beim Support melden – siehe
> [Erweiterungen freischalten](ERWEITERUNG.md#erweiterungen-freischalten).

1. Bei den [Releases](https://github.com/FAlwin/churchtools-gemeinde-apps/releases) die neueste Datei
   **`gebetsabend-v….zip`** herunterladen (nicht entpacken). Die Releases heißen „Gemeinde-Stream v…“ – nicht verwechseln
   mit den Releases der anderen Apps.
2. In ChurchTools: **Administration → Erweiterungen → Erweiterung hinzufügen**.
3. Ausfüllen:
   - **Name:** frei wählbar, z. B. „Gemeinde-Stream“ oder „Gebetsabend“ – so heißt der Menüpunkt.
   - **Kürzel:** genau **`gebetsabend`**. Die Erweiterung ist für diese Adresse gebaut (`/ccm/gebetsabend/`); mit
     einem anderen Kürzel lädt sie nicht.
   - **Im Menü anzeigen:** an.
   - **ZIP-Datei:** die heruntergeladene Datei.
4. **Speichern.**

**Aktualisieren:** beim Eintrag auf den Stift und die neue ZIP hochladen, sonst nichts ändern. ChurchTools speichert die
Dateien einer Erweiterung **7 Tage** im Browser zwischen (gemessen 05.11.2026); die Erweiterung hat deshalb Dateinamen
mit Fingerabdruck – unten auf der Seite steht die Version, daran erkennt man, welche gerade läuft.

## Einrichten

Die Erweiterung führt dich durch. Du brauchst dafür in ChurchTools **zwei Rechte**: **„Kategorien erstellen“** bei der
Erweiterung und **„Berechtigungen verwalten“**. Fehlt eines, sagt die Seite, welches.

1. Die Erweiterung öffnen und **Einrichten** tippen.
2. **Wer darf zuhören?** Einen oder mehrere Status wählen. „Mitglied“ ist vorbelegt.
3. **Wer startet die Übertragung?** Eine Gruppe wählen und die Rollen darin.
4. **Wann wird übertragen?** Den Kalender wählen und, wenn du magst, ein Wort im Titel. Beides geht auch später.
5. **Das ändert sich in ChurchTools:** Hier steht jede Änderung. **Mehr** zeigt die einzelnen Rechte. Was du
   nicht möchtest, wählst du ab. Bis hierher ist nichts gespeichert.
6. **Einrichten** tippen. Nach jedem Schritt sieht die Erweiterung in ChurchTools nach, ob er angekommen ist.

Dabei entstehen zwei Kategorien im Speicher der Erweiterung:

- **„Gemeinde-Stream: Zugang“** (Kürzel `zugang`) – Zugangsdaten der laufenden Übertragung (wechseln bei jedem Start).
- **„Gemeinde-Stream: Einstellungen“** (Kürzel `einstellungen`) – der Kalender der Übertragungen und deine Auswahl aus dem
  Assistenten.

Bei Installationen vor dem 14.12.2026 heißen die Kategorien noch „Gebetsabend: …“ – das ist nur der Anzeigename, die Kürzel sind gleich geblieben; es funktioniert alles weiter.

**Was der Assistent nie tut:** Er setzt kein Recht ohne deinen Klick, und er nimmt keines weg. Wählst du später einen Status
oder eine Rolle ab, bleiben die Rechte in ChurchTools bestehen – wegnehmen kannst du sie nur dort.

**„ChurchTools macht kurz Pause“?** Bei vielen Gruppen stellt die Einrichtung viele Fragen hintereinander, dann bremst ChurchTools für ein
paar Minuten. Die App wartet und macht danach selbst weiter; lass die Seite offen. **„Anhalten“** geht jederzeit: Was einen Haken hat, ist gespeichert.

**Unterbrochen?** Antwortet ChurchTools auch nach ein paar Versuchen nicht, bleibt gespeichert, was einen Haken hat. „Erneut versuchen“ oder später
„Weiter einrichten“ macht am offenen Punkt weiter; doppelt angelegt wird nichts.

**„… Ablagen, die du nicht sehen darfst“?** Dann hat schon jemand anderes eingerichtet. Gib dir bei der Erweiterung „Kategorien
sehen“, „Daten in Kategorie sehen“ und „Daten in Kategorie bearbeiten“ für die beiden Kategorien und tippe **Erneut prüfen**.

### Später nachsehen, ob noch alles stimmt

**Einstellungen → Einrichtung** (nur mit „Berechtigungen verwalten“) prüft Ablagen und Rechte und sagt genau, welches Recht wo
fehlt. **Beheben …** ergänzt es, wieder mit Vorschau. **„Nicht prüfbar“** heißt: ChurchTools hat gerade nicht geantwortet oder
zeigt dir nicht alles – dann wird auch nichts geändert.

Läuft der Gemeinde-Stream bei euch schon, weil ihr die Rechte von Hand vergeben habt, ändert sich nichts. Unter
**Einrichtung** legst du einmal eure Auswahl fest, danach kann die Erweiterung auch dort prüfen.

Von Hand geht es weiterhin: Alle Rechte stehen unten in der Tabelle. Die Rechte auf die beiden Kategorien lassen sich erst
vergeben, wenn es die Kategorien gibt.

## Zuhören

Die Seite zeigt eine Karte wie „Als Nächstes“ im Dienstplaner: oben den **nächsten Termin** (mit seinem Titel) aus dem gewählten
Kalender (die Technik stellt Kalender und Suchwort im Reiter **„Einstellungen“** ein; ohne Suchwort zählt jeder Termin des Kalenders – bei neuen Installationen ist das die Vorgabe, bestehende behalten ihr Suchwort, meist „Gebet“), darunter den
Knopf **„Jetzt zuhören“**. Ohne passenden Termin steht „Nächste Übertragung“ oben. Wer nicht zur Technik
gehört, sieht nur diese eine Karte (über die volle Breite wie alle Erweiterungen):

- **Noch keine Übertragung:** Der Knopf ist aus, darüber steht, dass es kurz vor dem Termin losgeht. Die Seite
  fragt alle 20 Sekunden nach und schaltet den Knopf von selbst frei – Neuladen ist nicht nötig.
- **Läuft:** Ein Tippen öffnet Bild und Ton (ohne Bedienelemente von VDO.Ninja). Am iPhone sperrt
  Safari das Abspielen im eingebetteten Fenster manchmal, bis man selbst ins Bild tippt – dann zeigt das Bild einen
  Wiedergabe-Knopf, und darunter steht „Bleibt das Bild schwarz? Einmal ins Bild tippen.“ Unter dem Bild steht, was gerade
  passiert („Verbindet …“, „Der Ton kommt an.“, „Kurz unterbrochen – verbindet von selbst wieder …“). Der Ton läuft auch
  bei gesperrtem Handy weiter (gemessen an iPhone und iPad).
- **Vollbild und Bild-in-Bild:** Ein Tippen ins Bild zeigt die Steuerleiste des Geräts – am iPhone Apples eigener
  Player. Dort gibt es **Vollbild** über den ganzen Bildschirm, auch in der ChurchTools-App vom Home-Bildschirm.
  **Bild-in-Bild** (kleines Fenster, während man etwas anderes macht) bietet Apple nur an, wenn ChurchTools in
  **Safari** geöffnet ist – in der App vom Home-Bildschirm sperrt Apple es, das lässt sich nicht einbauen (gemessen
  05.11.2026).
- **Bildqualität:** Der Sender schickt fest **1920×1080** (`&quality=0`), jeder Zuhörer bekommt höchstens **2 Mbit/s**
  Bild. VDO.Ninja passt die Auflösung je Zuhörer an die Playergröße an (im Vollbild mehr) und tastet sich am Anfang
  hoch – die ersten Sekunden sind oft unscharf.
- **Neu gestartet / beendet:** Startet die Technik neu, lädt der Player die neuen Daten selbst; beendet sie, schließt
  er sich mit „Die Übertragung ist beendet“. Antwortet ChurchTools dabei kurz nicht, bleibt alles, wie es ist.
- Zuhörer melden sich beim Sender mit **Vor- und Nachnamen** an – die Technik sieht, wer zuhört (darunter steht „Die
  Technik sieht, dass du zuhörst.“).

## Übertragen (Technik)

Wer zur Technik gehört (die Kategorie „Zugang“ bearbeiten darf), sieht die Seite in **zwei Spalten** wie die Startseite
des Dienstplaners: links die Karte **„Übertragung“** mit dem Kamerabild, rechts „Wer hört zu?“ und die Zuhören-Karte; am
Handy steht alles untereinander.

- **Starten:** „Bild + Ton“ oder „Nur Ton“ wählen und **„Übertragung starten“** tippen – auf dem Gerät im Raum. Das
  setzt eine neue StreamID und ein neues Passwort, startet den Sender **in der Seite** (Kamerabild in der Karte) und
  meldet allen „läuft“. Erst wenn ChurchTools das nachgelesen bestätigt, startet der Sender; sonst steht da, was
  schiefging. Beim ersten Mal fragt der Browser nach Kamera und Mikrofon – „Erlauben“, am besten dauerhaft.
  Empfohlen wird Chrome auf dem Gerät im Raum. Bei „Nur Ton“ zeigt VDO.Ninja eine Geräteauswahl, dort einmal das
  Mikrofon bestätigen.
- **Gerät im Raum:** Ein Rechner ohne eingebaute Kamera (z. B. Mac mini) braucht eine externe Webcam mit Mikrofon.
  Ruhezustand und Bildschirmschoner ausschalten, sonst bricht die Übertragung ab. Wer im Raum sitzt, sollte vorher
  wissen, dass übertragen wird.
- **Seite offen lassen:** Der Sender läuft nur, solange die Seite offen ist und das Gerät nicht gesperrt wird.
- **Seite neu geladen oder anderes Gerät:** Dann steht „Läuft – der Sender ist auf diesem Gerät nicht aktiv“. Die
  Seite startet den Sender **nie von selbst** (sonst könnten zwei Geräte gleichzeitig senden). **„Sender hier
  starten“** nimmt dieselben Zugangsdaten – die Zuhörer bleiben verbunden.
- **Sender neu starten:** lädt den Sender mit demselben Passwort neu, etwa wenn Kamera oder Mikrofon hängen.
- **Übertragung beenden:** mit Rückfrage. Alle Zuhörer werden getrennt; beim nächsten Start gibt es neue Zugangsdaten.
- **Kein Zuhören auf dem Sender-Gerät:** Dort stünde der Ton wieder im Mikrofon – statt des Knopfs steht ein Hinweis.
- **Zwei Geräte gleichzeitig:** Startet oder beendet ein anderes Technik-Gerät inzwischen, wird nichts überschrieben;
  die Seite zeigt, was jetzt gilt. Hat ein anderes Gerät neu gestartet, hört der Sender hier von selbst auf.
- **Wer hört zu?** Eine eigene Karte neben dem Sender zeigt, wer gerade zuhört – Vor- und Nachname aus ChurchTools und seit wann. Wer
  sich still neu verbindet (das iPhone tut das manchmal) oder mit zwei Geräten zuhört, steht einmal da („2 Geräte“).
  **„Ohne Namen“** heißt meist: Jemand hört mit einem weitergegebenen Link zu. Die Liste gibt es nur auf dem Gerät,
  das sendet, und nur solange der Sender dort läuft; gespeichert wird nichts. Den Namen setzt der Zuhörer selbst –
  die Liste ist ein Hinweis, kein Schutz.
- **Einstellungen (letzter Reiter neben „Start“, seit B8b; nur wer „Einstellungen“ bearbeiten darf):** aus welchem Kalender der nächste Termin kommt
  und an welchem Wort im Titel er erkannt wird. Zur Auswahl stehen die Kalender, die man selbst sieht.

Zugang und Einstellungen liegen je als ein Eintrag **mit Versionsnummer** in ihrer Kategorie (wie der Plan im
Organigramm). Ein Eintrag aus G2 (ohne Version, nur in der Test-Instanz) gilt als „noch nichts gespeichert“.

## Rechte

Die Erweiterung kann nichts, was die Person in ChurchTools nicht auch selbst dürfte – sie arbeitet mit deren Sitzung.
Vergeben werden sie vom Assistenten (siehe „Einrichten“) oder von Hand in der **Rechteverwaltung** von ChurchTools: für die
Zuhörer über den **Status** (z. B. „Mitglied“), für die Technik über die **Technik-Gruppe**. **Diese Tabelle ist die eine Stelle für alle Rechte des
Gemeinde-Streams**; braucht eine neue Funktion ein Recht, kommt es hier dazu.

| Recht                                                                      | Zuhörer (z. B. Status „Mitglied“) |         Technik-Gruppe          |
| -------------------------------------------------------------------------- | :-------------------------------: | :-----------------------------: |
| Die Erweiterung sehen (`view`)                                             |                 ✓                 |                ✓                |
| Kategorien sehen (`view custom category`): Zugang, Einstellungen           |                 ✓                 |                ✓                |
| Daten in Kategorie sehen (`view custom data`): Zugang, Einstellungen       |                 ✓                 |                ✓                |
| Daten in Kategorie erstellen (`create custom data`): Zugang, Einstellungen |                 –                 |                ✓                |
| Daten in Kategorie bearbeiten (`edit custom data`): Zugang, Einstellungen  |                 –                 |                ✓                |
| Daten in Kategorie löschen (`delete custom data`): Zugang, Einstellungen   |                 –                 |                ✓                |
| Kategorien erstellen (`create custom category`)                            |                 –                 | einmalig zum Einrichten (Admin) |
| Kalender der Übertragungen sehen                                           |                 ✓                 |                ✓                |

> **Den Unterpunkt „-- Alle --“ nirgends anhaken** – er gilt sonst auch für jede künftige Kategorie. Wer „Zugang“
> bearbeiten darf, kann die Übertragung beenden oder umleiten – deshalb nur die Technik. „Bearbeiten“ schließt Löschen
> ein: ChurchTools lässt einen Wert auch ohne Löschrecht löschen, wenn man ihn bearbeiten darf. Zuhörer haben nur
> „sehen“ – damit lässt sich nichts ändern oder löschen (403, gemessen 14.12.2026).

**Gemessen (05.11.2026, Test-Instanz):** Ohne „Erweiterung sehen“ sperrt ChurchTools die Seite selbst („Keine
ausreichende Berechtigung“); die Erweiterung fehlt dann auch in der Modul-Liste. Ohne Kategorie-Recht liefert
ChurchTools eine leere Liste und beim Direktzugriff auf die Werte per ID **403**. Einfache Mitglieder sehen die
öffentlichen Kalender, nicht interne wie „Gemeindeleitung“ – die Übertragungen gehören in einen Kalender, den Mitglieder
sehen.

**Zur Sicherheit:** Wer zuhören darf, könnte die Zugangsdaten technisch auslesen und weitergeben. Jeder Start setzt
deshalb neue Daten – ein weitergegebener Link gilt höchstens bis zum nächsten Start. Bild und Ton laufen direkt zwischen den
Geräten; den Verbindungsaufbau (und, wo nötig, die Umleitung) übernehmen Server von VDO.Ninja.
Passwort und Name der Zuhörenden stehen in der Adresse **hinter dem `#`** (`shared/gebetsabend/links.ts`): Diesen Teil
schickt der Browser nicht an den Server von vdo.ninja, sie landen also nicht in dessen Zugriffsprotokollen. Beide VDO.Ninja-Fenster (Sender und Zuhörer) schicken
keine Herkunft mit (`referrerPolicy="no-referrer"`, 14.12.2026): ChurchTools setzt selbst keine Referrer-Policy, der Browser
verriete vdo.ninja sonst die Adresse eurer Gemeinde. Siehe
[DATENSCHUTZ.md](DATENSCHUTZ.md#gemeinde-stream).

## Für Entwickler

- Regeln (ohne Oberfläche, getestet): `shared/gebetsabend/` – `zugang.ts` (StreamID/Passwort, nur Buchstaben und
  Ziffern), `links.ts` (Sender- und Zuhörer-Adresse, eine Stelle), `zustand.ts` (Player-Zustand aus den
  VDO.Ninja-Meldungen; `istVdoMeldung` nimmt nur Nachrichten aus dem eigenen iframe von `https://vdo.ninja` an),
  `einrichten.ts` (Kategorien, Stand der Einrichtung), `einrichtungSoll.ts` (Rechte als Daten und die Auswahl aus dem
  Assistenten; der Test vergleicht sie mit der Tabelle oben – **neues Recht: an beiden Stellen**), `einstellungen.ts` (Kalender, Suchwort), `termin.ts` (nächster
  Termin), `zuhoeren.ts` (Texte, Nachfragen, „neu laden / beendet“), `ablage.ts` (Zugang und Einstellungen als Dokument
  mit Version über `@shared/ct/versionierterWert`), `technik.ts` (Technik-Stand „aus / hier / woanders“, wann der Sender
  aufhört, Texte), `werHoert.ts` („Wer hört zu?“ aus den Meldungen des Sender-iframes: je Verbindung, angezeigt je
  Person).
- Erweiterung: `gebetsabend/` (`npm run dev -w gebetsabend`, dann `http://localhost:5193/ccm/gebetsabend/?demo`;
  Fälle `?demo=zuhoerer`, `?demo=aus`, `?demo=technik`, `?demo=mitglied`, `?demo=fehler`;
  Einrichtung: `?demo=halb`, `?demo=fehlt`, `?demo=bestand`, `?demo=stoerung`).
- Der Assistent ist ein gemeinsamer Baustein für alle Erweiterungen: Regeln in `shared/ct/einrichtung.ts`, Fenster und
  Prüfliste in `ui/einrichtung/`.
- Messungen: `gebetsabend-planung/s0-messung.md` (S0, S0b, G0 – Einbettung, Rechte, VDO.Ninja-Parameter und
  -Meldungen).
- Release: Tag `gebetsabend-vX.Y.Z` (Workflow `gebetsabend-release.yml`, immer `make_latest: false`).

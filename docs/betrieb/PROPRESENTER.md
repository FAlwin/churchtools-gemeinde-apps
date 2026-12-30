# ProPresenter und Dienstplaner

> Stand: A17-6f (29.12.2026). Diese Anleitung gehört zum [Dienstplaner](DIENSTPLANER.md).

Der Dienstplaner kann mit **ProPresenter** zusammenarbeiten – auf zwei Wegen:

1. **Die Brücke** (ein kleines Programm auf dem Rechner mit ProPresenter). Sie legt vor jedem Gottesdienst eine **Playlist** mit
   dem Ablauf aus ChurchTools an, hält sie aktuell und kann die **Live-Ansicht** des Dienstplaners mitschalten lassen, wenn in
   ProPresenter ein Eintrag live geht.
2. **Die Bühne** (eine Web-Adresse, die in ProPresenter oder auf einem Bildschirm läuft): zeigt, was gerade dran ist und wie lange
   noch. Mit der Brücke ist sie schon dabei, sie geht aber auch **ohne Brücke** – siehe [Bühne und Bildschirme](#bühne-und-bildschirme-auch-ohne-brücke).

## Voraussetzungen

- **Rechner:** der Rechner, auf dem ProPresenter läuft. **Mac** mit macOS 13.5 oder neuer, oder **Windows 10 oder neuer
  (64 Bit)**. Ein Administrator-Konto ist nicht nötig, Node oder andere Programme musst du nicht installieren.
- **ProPresenter** mit eingeschalteter Netzwerk-Schnittstelle (Schritt 3). Gemessen wurde mit ProPresenter 22 auf dem Mac.
- **Dienstplaner** in der neuesten Version: Unter **Einstellungen › ProPresenter** stehen die Schritte zum Einrichten (Ablage
  anlegen, Zeile zum Kopieren) und später der Hinweis „Neue Version“.
- **Die Adresse eurer ChurchTools** endet auf `.church.tools`, zum Beispiel `https://eure-gemeinde.church.tools`. Mit einer eigenen
  Domain arbeitet die Brücke noch nicht zusammen; der Dienstplaner zeigt die Einrichtung dort auch nicht. Die **Bühne** ist davon
  nicht betroffen.
- **In ChurchTools:** jemand mit den Rechten „Kategorien erstellen“ **und** „Berechtigungen verwalten“ (für Schritt 1 und die Rechte in Schritt 2) und
  jemand, der ein neues Konto anlegen darf.
- **Zwei Personen sind sinnvoll:** eine in ChurchTools, eine am ProPresenter-Rechner. Das Passwort des Kontos tippt am Ende, wer am
  Rechner sitzt – es muss nicht weitergegeben werden.

## Schritt für Schritt

### 1. Ablage anlegen

Im Dienstplaner **Einstellungen › ProPresenter** öffnen. Wer dort „Kategorien erstellen“ darf, sieht drei Schritte und den Knopf
**„Ablage anlegen“**. Er legt die Ablage **„Dienstplaner: ProPresenter“** an, wenn es sie noch nicht gibt, und liest nach. Ein
zweiter Klick legt nichts doppelt an.

- Anlegen darf nur, wer auch **„Berechtigungen verwalten“** hat. Ohne dieses Recht kann der Dienstplaner nicht sehen, ob die Ablage
  schon da ist – dann steht dort „Nicht prüfbar“ und es gibt keinen Knopf (sonst könnte eine zweite Ablage entstehen).
- **Rechte setzt der Dienstplaner nicht.** Sie kommen von Hand, nach der Tabelle unter [Rechte](#rechte): Nr. 14 für das Konto der Brücke (Schritt 2), Nr. 15 für Planer und Steuernde.

### 2. Konto „ProPresenter“ in ChurchTools anlegen

Die Brücke meldet sich mit einem **eigenen Konto** an, nicht mit einer echten Person.

1. In ChurchTools eine neue Person anlegen (z. B. „ProPresenter Brücke“), **ohne E-Mail-Adresse** (dann geht keine Einladung raus),
   mit Benutzername und Passwort. Ohne diesen Zugang gibt ChurchTools keinen Anmelde-Schlüssel heraus.
2. Status wie bei einer Person, die Namen sehen darf („Freund“, Namen bis Stufe 1).
3. Dem Konto die Rechte aus **Nr. 14** der Tabelle unter [Rechte](#rechte) geben. Die Ablage aus Schritt 1 muss dafür schon da sein – die
   Rechte beziehen sich auf sie. **Nr. 15** gilt nicht dem Konto, sondern Planern und allen, die die Live-Agenda steuern (ebenfalls
   nach Schritt 1).

Ist für das Konto Zwei-Faktor-Anmeldung eingeschaltet, fragt die Brücke später nach dem Code.

### 3. In ProPresenter das Netzwerk einschalten

In ProPresenter **Einstellungen › Netzwerk**: **„Netzwerk aktivieren“** einschalten. Dort steht auch der **Port** (eine Zahl wie
64375). Am Mac findet die Brücke ihn von selbst; unter Windows tippst du ihn später auf der Seite der Brücke ein.

### 4. Die Zeile auf dem ProPresenter-Rechner ausführen

Im Dienstplaner steht dieselbe Zeile unter **Einstellungen › ProPresenter** zum Kopieren (Mac oder Windows). Sie lädt die Brücke
samt allem, was sie braucht, aus dem GitHub-Release, prüft die Prüfsumme, richtet den Autostart ein und öffnet ihre Seite.

**Mac** – im Programm **Terminal** einfügen und Enter drücken. **Nicht** die Datei über den Browser laden: Der Mac sperrt sie
sonst.

```bash
curl -fsSL https://raw.githubusercontent.com/FAlwin/churchtools-gemeinde-apps/main/bruecke/einrichten.sh | bash
```

**Windows** – in **PowerShell** einfügen (kein Administrator nötig):

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/FAlwin/churchtools-gemeinde-apps/main/bruecke/einrichten.ps1)))
```

Am Ende steht „Fertig: Die ProPresenter-Brücke … läuft und startet bei jeder Anmeldung von selbst.“ und die Adresse ihrer Seite
(meist `http://127.0.0.1:47817`). Die Seite öffnet sich im Browser.

Wo die Brücke liegt: **Mac** `~/Library/Application Support/ProPresenter-Bruecke`, **Windows** `%LOCALAPPDATA%\ProPresenter-Bruecke`.
Autostart: am Mac ein Eintrag, der die Brücke nach einem Absturz neu startet; unter Windows ein Autostart-Eintrag ohne Fenster
(nach einem Absturz von Hand über das Startmenü, Eintrag „ProPresenter-Brücke“).

### 5. Auf der Seite der Brücke anmelden

1. **Adresse eurer ChurchTools** eintragen, so wie sie im Browser vorne steht: `https://eure-gemeinde.church.tools`, ohne etwas
   dahinter. Alles, was nicht auf `.church.tools` endet, weist die Brücke ab.
2. **Benutzername** und **Passwort** des Kontos aus Schritt 2 eintragen. Bei Zwei-Faktor danach den 6-stelligen Code aus der
   Authenticator-App.
3. Unter „ProPresenter“ steht grün „gefunden“ mit dem Port. Sonst den Port aus Schritt 3 eintragen.
4. **Anmelden und starten.** Die Seite fragt nach: **„Ist das eure Gemeinde?“** und zeigt Namen und Adresse, an die das Passwort
   geht. **Bitte beides lesen.** Stimmt es, **„Ja, anmelden“**; sonst **„Zurück“** und die Adresse berichtigen – vorher wird das
   Passwort nicht verschickt.

Die Brücke holt damit den **Anmelde-Schlüssel** des Kontos, meldet sich zur Probe mit ihm an und legt ihn in der Datei `token` ab
(nur für den eigenen Benutzer lesbar). **Das Passwort wird nicht gespeichert** und steht nie im Protokoll. Danach steht oben
**„läuft“** und darunter, was sie gerade tut: ChurchTools, ProPresenter, Termin und Abgleich. Die Seite darf zubleiben, die Brücke
läuft im Hintergrund weiter.

## Rechte

Alle drei Zeilen gelten **zusätzlich** zu den Rechten aus [DIENSTPLANER.md › Rechte](DIENSTPLANER.md#rechte-einrichten--was-warum-wie-schritt-für-schritt)
(Nr. 1–13). Die Nummern 14–16 setzen die Zählung dieser Tabelle fort.

| Nr. | Wo in ChurchTools                                                                              | Wem                                                                             | Was                                                                                                                                                                                                                                                                                                                                                                                                         |
| --- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 14  | globale Rechte des **Kontos der ProPresenter-Brücke** (Bereich Dienste + Dienstplaner)         | nur dieses Konto                                                                | „Events“ sehen; Abläufe sehen je Kalender mit Gottesdiensten; „Dienstplaner“ sehen; auf **„Dienstplaner: Einstellungen“**: Kategorie + Daten sehen; auf **„Dienstplaner: Live-Verlauf“** und **„Dienstplaner: ProPresenter“**: Kategorie sehen + Daten **sehen, erstellen, bearbeiten**                                                                                                                     |
| 15  | dto.                                                                                           | allen Rollen, die einen Dienst mit „Live-Agenda steuern“ haben, und den Planern | auf die Ablage **„Dienstplaner: ProPresenter“**: Kategorie sehen + Daten **sehen, erstellen, bearbeiten, löschen**                                                                                                                                                                                                                                                                                          |
| 16  | globale Rechte des **Kontos „Bühne“** (eigene Person; Bereich Termine, Dienste + Dienstplaner) | nur dieses Konto                                                                | „Events“ sehen; Abläufe sehen je Kalender mit Gottesdiensten; „Dienstplaner“ sehen; auf **„Dienstplaner: Einstellungen“** und **„Dienstplaner: Live-Verlauf“**: Kategorie + Daten **sehen** – **nichts** erstellen, bearbeiten oder löschen; für die Ansicht „Ablauf“ mit Infos zusätzlich **„Dienstgruppen sehen“** (`view servicegroup`) für die Dienstgruppen, deren Infos die Bildschirme zeigen sollen |

**Warum so:**

- **Nr. 14:** Die Brücke hält in der Ablage „Dienstplaner: ProPresenter“ ihr Lebenszeichen und ihre Merkliste fest und schaltet die
  Live-Agenda mit. Ohne „Ändern“ an „Dienstplaner: Live-Verlauf“ fehlen danach ± und Zeitkonto. „Live-Agenda steuern“ braucht das
  Konto nicht. Die Brücke legt selbst nichts an – auch die Ablage nicht.
- **Nr. 15:** Damit erscheinen im Dienstplaner der Abschnitt „ProPresenter“ in den Einstellungen und in Live- und Termin-Ansicht das
  Band „In ProPresenter aktualisieren“ (Erstellen/Bearbeiten für den Auftrag, Löschen für „Auftrag zurücknehmen“). Mitarbeitende ohne
  Steuer-Recht brauchen es nicht.
- **Nr. 16:** Der Schlüssel dieses Kontos steht in der Adresse der Bühne – wer die Adresse kennt, sieht, was das Konto sieht. Darum
  **nur Leserechte**.

## Bühne und Bildschirme (auch ohne Brücke)

Die Bühne läuft **durchsichtig über dem Bühnen-Layout von ProPresenter** oder auf einem **Bildschirm am Bühnenrand** (Browser im
Vollbild). Es gibt zwei Wege, sie sieht auf beiden gleich aus:

| Wo soll sie laufen?                                                       | Weg                 | Was du brauchst                                      |
| ------------------------------------------------------------------------- | ------------------- | ---------------------------------------------------- |
| In ProPresenter, auf dem Rechner mit der Brücke                           | **von der Brücke**  | nur eine Adresse, kein Konto „Bühne“, kein Schlüssel |
| Auf einem anderen Gerät, ohne Brücke oder mit den Infos der Dienstgruppen | **aus ChurchTools** | das Konto „Bühne“ (Nr. 16) und seinen Schlüssel      |

### Von der Brücke

1. Auf dem ProPresenter-Rechner die Seite der Brücke öffnen (nach dem Einrichten `http://127.0.0.1:47817`). Unter dem Stand steht
   **„Bühne für ProPresenter“** mit der Adresse: **„Kopieren“**.
2. **In ProPresenter:** im **Bühnen-Layout** eine Form anlegen, **Füllen › Web**, die Adresse eintragen, zum Beispiel
   `http://127.0.0.1:47817/buehne`.

- **Nur auf diesem Rechner:** Andere Geräte erreichen die Adresse nicht. Für einen Raspberry Pi oder Infoscreen den Weg aus
  ChurchTools nehmen.
- **Ansichten** hängst du hinter ein `?`: `…/buehne?ansicht=klein`, `…/buehne?ansicht=ablauf&aufbau=liste`. Es gelten dieselben Angaben
  wie auf dem anderen Weg, nur `infos` nicht: Die Notizen der Dienstgruppen gibt die Brücke nicht heraus.
- **Mehrere Formen oder Fenster** sind kein Problem: Die Brücke fragt ChurchTools für alle zusammen nur einmal.
- **Eine Änderung am Termin selbst** (neuer Termin, andere Zeit) kommt nach höchstens zehn Minuten an, eine am Ablauf nach einer
  Minute, ein Klick in der Live-Ansicht nach wenigen Sekunden.
- **Port:** Nimmt die Seite wegen eines belegten Ports einen anderen, erst unten auf der Seite mit „Port dieser Seite ändern …“ einen
  festen wählen und dann die Adresse eintragen. Sonst stimmt sie nach dem nächsten Start nicht mehr.
- Steht dort **„Anmeldung abgelaufen“**, ist die Brücke abgemeldet oder ChurchTools lehnt ihren Schlüssel ab: auf ihrer Seite neu
  anmelden. Die Adresse in ProPresenter bleibt.

### Aus ChurchTools

1. Konto **„Bühne“** in ChurchTools anlegen: eine eigene Person, keine echte, **ohne E-Mail-Adresse** (dann geht keine Einladung
   raus), mit Benutzername und Passwort – **erst dann** gibt ChurchTools einen Login-Token heraus. Status wie beim Konto der Brücke
   („Freund“: Namen bis Stufe 1 – die braucht die Bühne für die Zuständigen). Rechte aus **Nr. 16**, **nur Leserechte**. Ohne
   „Dienstplaner: Live-Verlauf“ fehlt auf der Bühne das Zeitkonto, ohne „Einstellungen“ gilt die Standard-Betriebsart.
2. Den **Login-Token** des Kontos erzeugen (Person öffnen › Sicherheit › Login-Token). Er ist ein Passwort: nicht in Mails, Chats
   oder Tickets kopieren.
3. Im Dienstplaner **Einstellungen › Bildschirme › „Adresse zusammenstellen …“** (nur Planer): Ansicht wählen (bei „Ablauf“ auch
   Aufbau, Erledigte und Infos), die Vorschau ansehen, den Token einfügen, **„Adresse kopieren“**. Der Token steht dann zweimal in
   der Adresse, wird aber nirgends gespeichert (beim Schließen des Fensters ist er weg). Ohne Token steht zweimal der Platzhalter
   `HIER` – ihn dann von Hand ersetzen. Die Adresse sieht so aus (`<S>` = Schlüssel):
   `https://<instanz>/ccm/dienstplaner/?login_token=<S>#/buehne?login_token=<S>`
4. **In ProPresenter:** im **Bühnen-Layout** eine Form anlegen, **Füllen › Web**, die Adresse eintragen.
   **Auf einem Bildschirm** (z. B. Raspberry Pi oder PC, Vollbild/Kiosk, Bildschirmschoner und Ruhezustand aus): die Adresse mit
   **`&hintergrund=schwarz`** öffnen – ohne diese Angabe ist die Bühne durchsichtig, das braucht ProPresenter, und im Browser stünde
   die weiße Schrift auf Weiß. Im Fenster „Adresse zusammenstellen“ heißt das „Für: Bildschirm mit Browser“.

Alle Ansichten (`ansicht=…`, `aufbau`, `erledigt`, `infos`) und was die Bühne von selbst tut, stehen in
[DIENSTPLANER.md › Bühne und Bildschirme](DIENSTPLANER.md#bühne-und-bildschirme-a17-4-a17-4b-seit-v260).

## Aktualisieren

Dieselbe Zeile aus Schritt 4 **noch einmal** ausführen. Einstellungen, Schlüssel, Merkliste und Protokoll bleiben. Scheitert das
Laden oder die Prüfung, läuft die bisherige Brücke unverändert weiter; meldet sich die neue nicht, kommt die bisherige zurück.

Im Dienstplaner steht **„Neue Version“** am Rechner, wenn die Brücke älter ist als die, die die Zeile heute einrichtet. Wer
Kategorien erstellen darf, sieht dann die Zeile gleich aufgeklappt.

## Entfernen

Dieselbe Zeile mit **`entfernen`** am Ende:

```bash
curl -fsSL https://raw.githubusercontent.com/FAlwin/churchtools-gemeinde-apps/main/bruecke/einrichten.sh | bash -s -- entfernen
```

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/FAlwin/churchtools-gemeinde-apps/main/bruecke/einrichten.ps1))) entfernen
```

Programm und Autostart sind danach weg. Das Skript fragt, ob **Einstellungen und Anmelde-Schlüssel auf diesem Rechner** auch
gelöscht werden sollen (`j` oder `N`). In ChurchTools wird **nichts** gelöscht, auch der Anmelde-Schlüssel des Kontos bleibt dort,
wie er ist. Soll er ungültig werden: beim Konto „ProPresenter“ einen neuen Anmelde-Schlüssel erzeugen.

## Was die Brücke tut – und was nicht

- Sie legt für den nächsten Termin mit Ablauf **eine Playlist** an (Name: das Datum, bei zwei Terminen mit Ablauf am selben Tag mit
  Uhrzeit), mit **Liedern als Präsentation** (wenn es sie in ProPresenter gibt) und **allem anderen als Platzhalter** mit Titel und
  Dauer. Sie gleicht bis zum Beginn von selbst ab.
- **Die Playlist erscheint in ProPresenter unten in der Bibliothek.** Alte Playlists löscht man von Hand – die Brücke räumt nichts
  auf.
- **Mitschalten nur live:** Es zählt, was in ProPresenter **live** geht. Das bloße Auswählen eines leeren Platzhalters schaltet die
  Live-Ansicht nicht weiter. Der Schalter „ProPresenter schaltet die Live-Ansicht mit“ steht unter Einstellungen › ProPresenter
  (ändern dürfen nur Planer).
- **Punkt im Ablauf gelöscht:** Ein leerer Platzhalter verschwindet aus der Playlist. Ein **vorbereiteter Eintrag** (Präsentation)
  bleibt stehen, damit nichts verloren geht, und wird als „im Ablauf gelöscht“ gemerkt – **in ProPresenter ist diese Markierung
  aber nicht zu sehen** (dort steht nur der Name der Präsentation). Solche Einträge also von Hand prüfen.
- **Pause:** Läuft die Live-Ansicht oder ist die Playlist in ProPresenter live, ändert die Brücke nichts. Offene Änderungen
  schreibt der Knopf **„In ProPresenter aktualisieren“** im Dienstplaner.
- **Alter Live-Stand:** Wurde die Live-Ansicht an einem früheren Tag gestartet und nie beendet, pausiert die Brücke. Im Dienstplaner
  in der Live-Ansicht im Menü **„⋯“ › „Zurücksetzen“** wählen (nur mit Recht zum Steuern).

## Was auf dem Rechner liegt

Im Ordner der Brücke (Pfade siehe Schritt 4): `einstellungen.json`, `token`, `merkliste.json`, `laeuft.json` und `protokoll.txt`.

- `token` ist der Anmelde-Schlüssel – nur für den eigenen Benutzer lesbar, nie weitergeben.
- `merkliste.json` schreibt die Brücke selbst: welche Einträge der Playlist ihr gehören. So verdoppelt sich die Playlist nicht, wenn
  die Brücke genau beim Aktualisieren neu startet. **Nicht von Hand ändern.**
- `laeuft.json` nennt die Brücke, die den Ordner gerade benutzt; beim Beenden verschwindet sie.
- `protokoll.txt` ist das Protokoll der Seite (höchstens 1 MB, dazu eine ältere `protokoll.alt.txt`). Schlüssel und Passwort
  stehen nie darin.

**Sicherheit:** Die Seite ist nur auf diesem Rechner erreichbar (`127.0.0.1`), nimmt nur Anfragen an, die von ihr selbst kommen,
und lässt sich nicht in eine fremde Seite einbetten. Nach fünf abgelehnten Versuchen pausiert sie eine Minute. **Abmelden …** auf
der Seite löscht nur den Schlüssel auf diesem Rechner. **Port dieser Seite ändern …** leitet die Seite auf den neuen Port um.

## Wenn etwas nicht geht

Die Meldungen stehen so auf der Seite der Brücke, im Protokoll oder im Terminal.

Eine **gleichbleibende Störung** (z. B. ProPresenter ist zu) steht nur **einmal** im Protokoll – erst bei einer anderen Meldung oder
wenn es wieder geht („Abgleich geht wieder“) kommt eine neue Zeile. Die Seite zeigt den Stand und die Uhrzeit der letzten Prüfung
weiter laufend.

| Meldung                                                                                                                                                                                                                                           | Was es heißt                                                                                                                                                          | Was du tust                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| „Benutzername oder Passwort stimmt nicht – oder das Konto ist gesperrt. Noch 4 Versuche, dann eine Minute Pause.“                                                                                                                                 | Anmeldung abgelehnt (die Zahl zählt herunter). Nach dem letzten Versuch: „… Jetzt eine Minute Pause.“, danach „Zu viele Fehlversuche – bitte noch … Sekunden warten.“ | Eingaben prüfen; das Passwort tippt die Person, der das Konto gehört. Ist das Konto gesperrt, in ChurchTools freigeben. |
| „Der Code stimmt nicht. Noch … Versuche, dann eine Minute Pause.“                                                                                                                                                                                 | Der Code aus der Authenticator-App war falsch oder zu alt.                                                                                                            | Den aktuellen Code eingeben.                                                                                            |
| „Die Anmeldung ist abgelaufen – bitte noch einmal mit Passwort anmelden.“                                                                                                                                                                         | Zwischen Passwort und Code vergingen mehr als 5 Minuten.                                                                                                              | Noch einmal mit dem Passwort beginnen.                                                                                  |
| „Für dieses Konto verlangt ChurchTools die Zwei-Faktor-Anmeldung, sie ist aber noch nicht eingerichtet. Bitte einmal im Browser bei ChurchTools anmelden und sie einrichten.“                                                                     | Zwei-Faktor ist verlangt, aber nie eingerichtet worden.                                                                                                               | Einmal im Browser bei ChurchTools mit dem Konto anmelden und sie einrichten.                                            |
| „ChurchTools gibt diesem Konto seinen Anmelde-Schlüssel nicht heraus (keine Berechtigung) – siehe Anleitung, Rechte Nr. 14.“                                                                                                                      | Dem Konto fehlen Rechte.                                                                                                                                              | Konto und Rechte Nr. 14 prüfen.                                                                                         |
| „Die Anmeldung ist nicht abgeschlossen – bitte noch einmal.“ / „ChurchTools hat unerwartet geantwortet.“                                                                                                                                          | ChurchTools hat die Anmeldung nicht sauber abgeschlossen.                                                                                                             | Noch einmal anmelden; hilft das nicht, Protokoll lesen.                                                                 |
| „ChurchTools ist nicht erreichbar (Internet?). Bitte noch einmal versuchen.“ / „ChurchTools antwortet gerade nicht richtig (HTTP …). Bitte noch einmal versuchen.“ / „ChurchTools bremst Anmeldungen gerade – bitte in einer Minute noch einmal.“ | Keine Verbindung, oder ChurchTools ist gerade gestört oder drosselt.                                                                                                  | Internet prüfen, eine Minute warten.                                                                                    |
| „Diese Adresse nimmt die Brücke nicht an. Bitte genau so eintragen: https://eure-gemeinde.church.tools – ohne etwas dahinter. Eine eigene Domain geht noch nicht.“                                                                                | Die Adresse passt nicht. Das Passwort wurde nirgendwohin geschickt.                                                                                                   | Die Adresse ohne Pfad und mit `https://` eintragen.                                                                     |
| „Unter dieser Adresse meldet sich keine Gemeinde mit ihrem Namen. Bitte die Schreibweise prüfen – das Passwort wurde nicht verschickt.“                                                                                                           | Unter der Adresse gibt es keine ChurchTools-Seite, oder in ChurchTools ist kein Name der Gemeinde eingetragen.                                                        | Die Adresse mit der im Browser vergleichen; stimmt sie, in ChurchTools den Namen der Gemeinde eintragen.                |
| „Die Bestätigung der Adresse fehlt oder ist abgelaufen – das Passwort wurde nicht verschickt. Bitte noch einmal anmelden (hilft das nicht: Seite neu laden).“                                                                                     | Die Rückfrage stand länger als 5 Minuten offen, oder die Seite ist noch die einer älteren Brücke.                                                                     | Passwort noch einmal eingeben und anmelden; sonst die Seite neu laden.                                                  |
| „Die Brücke ist schon eingerichtet – zum Wechseln erst abmelden.“                                                                                                                                                                                 | Es gibt schon einen Schlüssel.                                                                                                                                        | **Abmelden …**, dann neu anmelden.                                                                                      |
| Etikett „abgelehnt“: „… lehnt den Anmelde-Schlüssel ab (Konto gesperrt oder neuer Schlüssel erzeugt) – bitte oben neu anmelden“                                                                                                                   | ChurchTools nimmt den Schlüssel nicht mehr.                                                                                                                           | Auf der Seite neu anmelden.                                                                                             |
| „nicht angemeldet – siehe Protokoll; die Brücke versucht es jede Minute weiter“                                                                                                                                                                   | ChurchTools war nicht erreichbar oder lehnt ab.                                                                                                                       | Internet prüfen, Protokoll lesen.                                                                                       |
| „nicht erreichbar – ProPresenter geöffnet? Unter Einstellungen › Netzwerk „Netzwerk aktivieren“ an?“                                                                                                                                              | Die Brücke erreicht ProPresenter nicht.                                                                                                                               | ProPresenter starten, Netzwerk einschalten, Port prüfen („Erneut suchen“).                                              |
| „Die Ablage „Dienstplaner: ProPresenter“ ist für dieses Konto nicht zu sehen. Anlegen bzw. Rechte geben: Anleitung, Rechte Nr. 14.“                                                                                                               | Ablage fehlt oder das Konto darf sie nicht sehen.                                                                                                                     | Schritt 1, dann Rechte Nr. 14.                                                                                          |
| „„…“ (Datum) hat noch keinen Ablauf. Sobald er angelegt ist, kommt die Playlist.“                                                                                                                                                                 | Für den nächsten Termin gibt es noch keinen Ablauf. Die Brücke schaut nur auf die nächsten 3 Termine.                                                                 | Den Ablauf in ChurchTools anlegen.                                                                                      |
| „Den Ablauf von „…“ (Datum) darf dieses Konto nicht sehen (Anleitung, Rechte Nr. 14).“                                                                                                                                                            | Dem Konto fehlt das Recht für diesen Kalender.                                                                                                                        | Recht Nr. 14 ergänzen.                                                                                                  |
| „In den nächsten 14 Tagen kein Termin gefunden. Steht einer an? Dann fehlt dem Konto vielleicht ein Recht (Anleitung, Rechte Nr. 14).“                                                                                                            | Es steht kein Termin an – oder das Konto sieht ihn nicht.                                                                                                             | Im Kalender nachsehen; sonst Recht Nr. 14 prüfen.                                                                       |
| „Die nächsten geprüften Termine sind abgesagt oder vorbei. Geschaut wird nur auf die nächsten 3 Termine.“                                                                                                                                         | Unter den geprüften Terminen ist keiner mehr offen; spätere sieht die Brücke erst danach.                                                                             | Sobald sie vorbei sind, schaut die Brücke weiter.                                                                       |
| „Termin … übergangen: Seinen Ablauf darf dieses Konto nicht sehen (Recht „Abläufe sehen“ für seinen Kalender).“                                                                                                                                   | Dem Konto fehlt das Recht für diesen Kalender.                                                                                                                        | Recht Nr. 14 ergänzen.                                                                                                  |
| „Playlist … nicht zuzuordnen – in ProPresenter löschen, dann entsteht sie neu.“                                                                                                                                                                   | Die Brücke erkennt ihre Playlist nicht wieder (z. B. von Hand verändert).                                                                                             | Die Playlist in ProPresenter löschen.                                                                                   |
| „Die Playlist wäre zu lang für die Merkliste – nicht geschrieben.“                                                                                                                                                                                | Zu viele Einträge für die Merkliste.                                                                                                                                  | Ablauf kürzen oder melden.                                                                                              |
| Beim Einrichten (Terminal): „… ließ sich nicht laden (…)“ oder „… fehlt in …“                                                                                                                                                                     | Die Zeile lief, aber die Brücken-Datei oder die Prüfsummen gibt es unter der Version nicht (kein Release?) oder GitHub ist nicht erreichbar.                          | Internet prüfen; gibt es noch kein Release, geht es erst danach.                                                        |
| „Als Quelle geht nur eine Adresse mit https:// oder ein Ordner – nichts geändert.“                                                                                                                                                                | Hinter `--quelle` (Windows `-Quelle`) steht etwas anderes.                                                                                                            | Die Angabe weglassen oder berichtigen.                                                                                  |
| Beim Einrichten (Terminal): ein Fehler von `curl` oder PowerShell, bevor irgendetwas von der Brücke erscheint                                                                                                                                     | Das Skript selbst ließ sich nicht laden (kein Netz, Adresse falsch abgeschrieben).                                                                                    | Internet prüfen, die Zeile genau so kopieren.                                                                           |
| „Die Prüfsumme von … stimmt nicht – es wurde nichts geändert.“                                                                                                                                                                                    | Das Laden war fehlerhaft.                                                                                                                                             | Zeile noch einmal ausführen.                                                                                            |
| „In … läuft schon eine Brücke, die nicht von dieser Einrichtung stammt (Prozess …, Seite …). Bitte diese zuerst beenden – nichts geändert.“                                                                                                       | Eine von Hand gestartete Brücke hält den Ordner.                                                                                                                      | Diese beenden, dann die Zeile noch einmal.                                                                              |
| „Die neue Brücke hat sich nach … Sekunden nicht mit Version … gemeldet.“ (Windows: „… Was die Brücke dazu schreibt, steht in …\protokoll.txt.“)                                                                                                   | Die neue Brücke startet nicht; die bisherige kommt zurück.                                                                                                            | `protokoll.txt` im Ordner der Brücke lesen.                                                                             |
| „macOS … ist zu alt – die Brücke braucht macOS 13.5 oder neuer.“ / „Die Brücke braucht Windows 10 oder neuer.“                                                                                                                                    | Rechner zu alt.                                                                                                                                                       | –                                                                                                                       |

## Noch nicht gemessen

Das steht ehrlich offen:

- **ProPresenter unter Windows** (der Port wird dort von Hand eingetragen).
- **Intel-Mac:** nur auf dem GitHub-Prüfrechner geprüft, nicht an einem echten Rechner.
- **Windows mit „Smart App Control“** und der Download von GitHub mit SmartScreen.
- **Eine Gemeinde mit eigener Domain** (ChurchTools mit eigener Adresse, nicht unter `….church.tools`) – die Brücke weist sie
  deshalb ab.
- Kein Fenster unter Windows nach der Anmeldung, Autostart nach einem echten Neustart, ältere Systeme (macOS 13.5/14, Windows 10).
- Die Bühne über mehr als 24 Stunden am Stück.
- **Die Bühne von der Brücke** in ProPresenter selbst und mit einem echten Gottesdienst (bisher nur mit nachgebauten Daten). Offen ist auch, ob
  sie von selbst erscheint, wenn ProPresenter vor der Brücke startet.

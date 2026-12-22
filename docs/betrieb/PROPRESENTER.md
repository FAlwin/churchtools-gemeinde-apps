# ProPresenter und Dienstplaner

> Stand: A17-6e (22.12.2026). Diese Anleitung gehört zum [Dienstplaner](DIENSTPLANER.md).

Der Dienstplaner kann mit **ProPresenter** zusammenarbeiten – auf zwei Wegen:

1. **Die Brücke** (ein kleines Programm auf dem Rechner mit ProPresenter). Sie legt vor jedem Gottesdienst eine **Playlist** mit
   dem Ablauf aus ChurchTools an, hält sie aktuell und kann die **Live-Ansicht** des Dienstplaners mitschalten lassen, wenn in
   ProPresenter ein Eintrag live geht.
2. **Die Bühne** (eine Web-Adresse, die in ProPresenter oder auf einem Bildschirm läuft): zeigt, was gerade dran ist und wie lange
   noch. Sie braucht **keine Brücke** – siehe [Bühne und Bildschirme](#bühne-und-bildschirme-auch-ohne-brücke).

<!-- 6f-HINWEIS-ANFANG: Dieser Kasten fällt mit Paket 6f (Öffnen für andere Instanzen) und dem Release bruecke-v1.0.0 weg – nur hier. -->

> **Ehrlicher Stand (22.12.2026):** Die Brücke nimmt **vorerst nur die Test-Instanz** von ChurchTools an
> (`https://test-ecg-donrath.church.tools`); jede andere Adresse weist sie ab, bevor ein Passwort irgendwohin geht
> („Vorerst ist nur … erlaubt.“). Außerdem gibt es **noch kein Release `bruecke-v1.0.0`** – die Zeile in Schritt 4 funktioniert
> erst danach. Die **Bühne** ist davon nicht betroffen.

<!-- 6f-HINWEIS-ENDE -->

## Voraussetzungen

- **Rechner:** der Rechner, auf dem ProPresenter läuft. **Mac** mit macOS 13.5 oder neuer, oder **Windows 10 oder neuer
  (64 Bit)**. Ein Administrator-Konto ist nicht nötig, Node oder andere Programme musst du nicht installieren.
- **ProPresenter** mit eingeschalteter Netzwerk-Schnittstelle (Schritt 3). Gemessen wurde mit ProPresenter 22 auf dem Mac.
- **Dienstplaner** ab v2.6.0 für die Brücke selbst; der Bereich **Einstellungen › ProPresenter › „Brücke einrichten“** (Ablage
  anlegen, Zeile zum Kopieren, Hinweis „Neue Version“) ist erst in der Version nach v2.7.0 dabei.
- **In ChurchTools:** jemand mit den Rechten „Kategorien erstellen“ **und** „Berechtigungen verwalten“ (für Schritt 1 und 2) und
  jemand, der ein neues Konto anlegen darf.
- **Zwei Personen sind sinnvoll:** eine in ChurchTools, eine am ProPresenter-Rechner. Das Passwort des Kontos tippt am Ende, wer am
  Rechner sitzt – es muss nicht weitergegeben werden.

## Schritt für Schritt

### 1. Konto „ProPresenter“ in ChurchTools anlegen

Die Brücke meldet sich mit einem **eigenen Konto** an, nicht mit einer echten Person.

1. In ChurchTools eine neue Person anlegen (z. B. „ProPresenter Brücke“), **ohne E-Mail-Adresse** (dann geht keine Einladung raus),
   mit Benutzername und Passwort. Ohne diesen Zugang gibt ChurchTools keinen Anmelde-Schlüssel heraus.
2. Status wie bei einer Person, die Namen sehen darf („Freund“, Namen bis Stufe 1).
3. Dem Konto die Rechte aus Nr. 14 der Tabelle unten geben.

Ist für das Konto Zwei-Faktor-Anmeldung eingeschaltet, fragt die Brücke später nach dem Code.

### 2. Ablage anlegen

Im Dienstplaner **Einstellungen › ProPresenter** öffnen. Wer dort „Kategorien erstellen“ darf, sieht drei Schritte und den Knopf
**„Ablage anlegen“**. Er legt die Ablage **„Dienstplaner: ProPresenter“** an, wenn es sie noch nicht gibt, und liest nach. Ein
zweiter Klick legt nichts doppelt an.

- Anlegen darf nur, wer auch **„Berechtigungen verwalten“** hat. Ohne dieses Recht kann der Dienstplaner nicht sehen, ob die Ablage
  schon da ist – dann steht dort „Nicht prüfbar“ und es gibt keinen Knopf (sonst könnte eine zweite Ablage entstehen).
- **Rechte setzt der Dienstplaner nicht.** Sie kommen von Hand, nach der Tabelle unten (Nr. 14 und 15).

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

1. **Adresse eurer ChurchTools**, **Benutzername** und **Passwort** des Kontos aus Schritt 1 eintragen. Bei Zwei-Faktor danach den
   6-stelligen Code aus der Authenticator-App.
2. Unter „ProPresenter“ steht grün „gefunden“ mit dem Port. Sonst den Port aus Schritt 3 eintragen.
3. **Anmelden und starten.**

Die Brücke holt damit den **Anmelde-Schlüssel** des Kontos, meldet sich zur Probe mit ihm an und legt ihn in der Datei `token` ab
(nur für den eigenen Benutzer lesbar). **Das Passwort wird nicht gespeichert** und steht nie im Protokoll. Danach steht oben
**„läuft“** und darunter, was sie gerade tut: ChurchTools, ProPresenter, Termin und Abgleich. Die Seite darf zubleiben, die Brücke
läuft im Hintergrund weiter.

## Rechte

Alle drei Zeilen gelten **zusätzlich** zu den Rechten aus [DIENSTPLANER.md › Rechte](DIENSTPLANER.md#rechte-einrichten--was-warum-wie-schritt-für-schritt)
(Nr. 1–13). Die Nummern 14–16 bleiben, damit ältere Verweise („Schritt 14“) weiter stimmen.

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
Vollbild). Sie braucht nur das Konto „Bühne“ (Nr. 16), keine Brücke.

1. Konto **„Bühne“** in ChurchTools anlegen (eigene Person, keine echte) mit den Rechten aus **Nr. 16**.
2. Den **Login-Token** des Kontos erzeugen (Person öffnen › Sicherheit › Login-Token). Er ist ein Passwort: nicht in Mails oder
   Chats weitergeben.
3. Im Dienstplaner **Einstellungen › Bildschirme › „Adresse zusammenstellen …“** (nur Planer): Ansicht wählen, den Token einfügen,
   **„Adresse kopieren“**. Der Token wird nirgends gespeichert.
4. **In ProPresenter:** im **Bühnen-Layout** eine Form anlegen, **Füllen › Web**, die Adresse eintragen.
   **Auf einem Bildschirm:** die Adresse mit **`&hintergrund=schwarz`** im Browser öffnen (im Fenster „Adresse zusammenstellen“
   heißt das „Für: Bildschirm mit Browser“).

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
  Uhrzeit), mit **Lieder als Präsentation** (wenn es sie in ProPresenter gibt) und **allem anderen als Platzhalter** mit Titel und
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

| Meldung                                                                                                                 | Was es heißt                                                              | Was du tust                                                                             |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| „Vorerst ist nur https://test-ecg-donrath.church.tools erlaubt.“                                                        | Die Brücke nimmt vorerst nur die Test-Instanz an.                         | Warten, bis das Öffnen (Paket 6f) fertig ist.                                           |
| „Benutzername oder Passwort stimmt nicht … Noch 4 Versuche“                                                             | Anmeldung abgelehnt. Nach fünf Fehlversuchen eine Minute Pause.           | Eingaben prüfen; das Passwort tippt die Person, der das Konto gehört.                   |
| „ChurchTools gibt diesem Konto seinen Anmelde-Schlüssel nicht heraus (keine Berechtigung)“                              | Dem Konto fehlen Rechte oder der Zugang.                                  | Konto und Rechte Nr. 14 prüfen.                                                         |
| „Für dieses Konto verlangt ChurchTools die Zwei-Faktor-Anmeldung, sie ist aber noch nicht eingerichtet …“               | Zwei-Faktor ist verlangt, aber nie eingerichtet worden.                   | Einmal im Browser bei ChurchTools mit dem Konto anmelden und sie einrichten.            |
| „Die Brücke ist schon eingerichtet – zum Wechseln erst abmelden.“                                                       | Es gibt schon einen Schlüssel.                                            | **Abmelden …**, dann neu anmelden.                                                      |
| Etikett „abgelehnt“: „… lehnt den Anmelde-Schlüssel ab (Konto gesperrt oder neuer Schlüssel erzeugt)“                   | ChurchTools nimmt den Schlüssel nicht mehr.                               | Auf der Seite neu anmelden.                                                             |
| „nicht angemeldet – siehe Protokoll; die Brücke versucht es jede Minute weiter“                                         | ChurchTools war nicht erreichbar oder lehnt ab.                           | Internet prüfen, Protokoll lesen.                                                       |
| „nicht erreichbar – ProPresenter geöffnet? Unter Einstellungen › Netzwerk „Netzwerk aktivieren“ an?“                    | Die Brücke erreicht ProPresenter nicht.                                   | ProPresenter starten, Netzwerk einschalten, Port prüfen („Erneut suchen“).              |
| „Die Ablage „Dienstplaner: ProPresenter“ ist für dieses Konto nicht zu sehen.“                                          | Ablage fehlt oder das Konto darf sie nicht sehen.                         | Schritt 2, dann Rechte Nr. 14.                                                          |
| „Termin … übergangen: Seinen Ablauf darf dieses Konto nicht sehen (Recht „Abläufe sehen“ für seinen Kalender).“         | Dem Konto fehlt das Recht für diesen Kalender.                            | Recht Nr. 14 ergänzen.                                                                  |
| „Playlist … nicht zuzuordnen – in ProPresenter löschen, dann entsteht sie neu.“                                         | Die Brücke erkennt ihre Playlist nicht wieder (z. B. von Hand verändert). | Die Playlist in ProPresenter löschen.                                                   |
| „Die Playlist wäre zu lang für die Merkliste – nicht geschrieben.“                                                      | Zu viele Einträge.                                                        | Ablauf kürzen oder melden.                                                              |
| „Die Prüfsumme von … stimmt nicht – nichts geändert, die bisherige Brücke läuft weiter.“                                | Das Laden war fehlerhaft.                                                 | Zeile noch einmal ausführen.                                                            |
| „… ließ sich nicht laden …“                                                                                             | Kein Zugriff auf GitHub.                                                  | Internet prüfen, noch einmal versuchen; gibt es noch kein Release, geht es erst danach. |
| „In … läuft schon eine Brücke, die nicht von dieser Einrichtung stammt … Bitte diese zuerst beenden – nichts geändert.“ | Eine von Hand gestartete Brücke hält den Ordner.                          | Diese beenden, dann die Zeile noch einmal.                                              |
| „Die neue Brücke hat sich nach … Sekunden nicht mit Version … gemeldet.“                                                | Neue Brücke startet nicht; die bisherige kommt zurück.                    | `protokoll.txt` im Ordner der Brücke lesen.                                             |
| „macOS … ist zu alt – die Brücke braucht macOS 13.5 oder neuer.“ / „Die Brücke braucht Windows 10 oder neuer.“          | Rechner zu alt.                                                           | –                                                                                       |

## Noch nicht gemessen

Das steht ehrlich offen:

- **ProPresenter unter Windows** (der Port wird dort von Hand eingetragen).
- **Intel-Mac:** nur auf dem GitHub-Prüfrechner geprüft, nicht an einem echten Rechner.
- **Windows mit „Smart App Control“** und der Download von GitHub mit SmartScreen.
- **Eine Gemeinde mit eigener Domain** (ChurchTools unter anderer Adresse als die Test-Instanz).
- Kein Fenster unter Windows nach der Anmeldung, Autostart nach einem echten Neustart, ältere Systeme (macOS 13.5/14, Windows 10).
- Die Bühne über mehr als 24 Stunden am Stück.

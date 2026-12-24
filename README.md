<p align="center">
  <img src="client/public/icon-192.png" width="96" alt="Symbol der Musik App">
</p>

<h1 align="center">Gemeinde-Apps für ChurchTools</h1>

<p align="center">
  Chord Charts, Dienstpläne, Anmeldungen, Organigramm, Protokolle und Gemeinde-Stream – direkt mit eurem ChurchTools verbunden.<br>
  Kostenlos, quelloffen, ohne eigene Datenbank.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/ChurchTools-Erweiterung-2b6cb0" alt="Läuft als ChurchTools-Erweiterung">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/FAlwin/churchtools-gemeinde-apps" alt="MIT-Lizenz"></a>
</p>

<p align="center">
  <a href="https://github.com/FAlwin/churchtools-gemeinde-apps/releases/latest"><img src="https://img.shields.io/github/v/release/FAlwin/churchtools-gemeinde-apps?display_name=release&label=Download&filter=Musik-App%2A" alt="Musik-App herunterladen"></a>
  <a href="https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=dienstplan"><img src="https://img.shields.io/github/v/release/FAlwin/churchtools-gemeinde-apps?display_name=release&label=Download&filter=Dienstplaner%2A" alt="Dienstplaner herunterladen"></a>
  <a href="https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=anmeldung"><img src="https://img.shields.io/github/v/release/FAlwin/churchtools-gemeinde-apps?display_name=release&label=Download&filter=Anmeldungen%2A" alt="Anmeldungen herunterladen"></a>
  <a href="https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=organigramm"><img src="https://img.shields.io/github/v/release/FAlwin/churchtools-gemeinde-apps?display_name=release&label=Download&filter=Organigramm%2A" alt="Organigramm herunterladen"></a>
  <a href="https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=protokolle"><img src="https://img.shields.io/github/v/release/FAlwin/churchtools-gemeinde-apps?display_name=release&label=Download&filter=Protokolle%2A" alt="Protokolle herunterladen"></a>
  <a href="https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=gebetsabend"><img src="https://img.shields.io/github/v/release/FAlwin/churchtools-gemeinde-apps?display_name=release&label=Download&filter=Gemeinde-Stream%2A" alt="Gemeinde-Stream herunterladen"></a>
</p>

<p align="center">
  <a href="docs/betrieb/ERWEITERUNG.md"><strong>So installiert ihr sie</strong></a>
</p>

---

Die Apps holen ihre Daten aus dem ChurchTools eurer Gemeinde und schreiben dorthin zurück. Es gibt keine
zweite Datenbank und keine zentrale Stelle: Jede Gemeinde installiert die Apps selbst, jede Person meldet sich
mit ihren eigenen ChurchTools-Zugangsdaten an und sieht nur, was ihre Rechte erlauben.

## Die Apps

Alle Apps gibt es als **ChurchTools-Erweiterung**: ein ZIP, das ihr in ChurchTools unter
_Administration → Erweiterungen_ hochladet (einmalig vom ChurchTools-Support
[freischalten lassen](docs/betrieb/ERWEITERUNG.md#erweiterungen-freischalten)). Die Musik-App läuft außerdem auf einem eigenen Server
(dann auch offline und als App auf dem Home-Bildschirm). Weiter unten stellt sich jede App mit einem kurzen Video vor.

| App                                     | Wofür                                                                                             | Download                                                                                        | Anleitung                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| [**Musik-App**](#musik-app)             | Chord Charts der Setlist, automatisch transponiert; Ablauf, Lieder, Abwesenheiten                 | [ZIP herunterladen](https://github.com/FAlwin/churchtools-gemeinde-apps/releases/latest)        | [Erweiterung](docs/betrieb/ERWEITERUNG.md) · [Server](INSTALL.md) |
| [**Dienstplaner**](#dienstplaner)       | Dienste aller Gruppen planen, zusagen, tauschen; freie Plätze auf einen Blick                     | [ZIP herunterladen](https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=dienstplan)  | [Anleitung](docs/betrieb/DIENSTPLANER.md)                         |
| [**Anmeldungen**](#anmeldungen)         | Anmeldungen zu Veranstaltungen mit eigenem Formular, Preisen und Warteliste – statt Jotform & Co. | [ZIP herunterladen](https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=anmeldung)   | [Anleitung](docs/betrieb/ANMELDUNGEN.md)                          |
| [**Organigramm**](#organigramm)         | Bereiche, Gruppen und Leitung als Baum, Karten oder Mindmap – auch als PDF                        | [ZIP herunterladen](https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=organigramm) | [Anleitung](docs/betrieb/ORGANIGRAMM.md)                          |
| [**Protokolle**](#protokolle)           | Sitzungsprotokolle mit Beschlüssen und To-Dos; die Leitung schreibt, die Gruppe liest             | [ZIP herunterladen](https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=protokolle)  | [Anleitung](docs/betrieb/PROTOKOLLE.md)                           |
| [**Gemeinde-Stream**](#gemeinde-stream) | Interne Veranstaltungen als Audio-/Video-Übertragung nur für Mitglieder                           | [ZIP herunterladen](https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=gebetsabend) | [Anleitung](docs/betrieb/GEBETSABEND.md)                          |

> **Hinweis:** Dies ist ein **inoffizielles Community-Projekt** und steht in keiner Verbindung
> zur ChurchTools GmbH. „ChurchTools" ist eine Marke der jeweiligen Inhaber. Die Namen der Apps
> sind rein beschreibend gemeint („Musik-App **für** ChurchTools").

## Musik-App

<p align="center">
  <img src="docs/bilder/musik-demo.gif" width="400" alt="Musik-App: Ein Lied wird von G nach A transponiert, das Klick-Fenster zählt ein, das nächste Lied zählt beim Weiterblättern von selbst ein, und ein Zwischenspiel steht im Ablauf und auf dem Blatt">
</p>

Die Chord Charts der Setlist kommen direkt aus ChurchTools – in der Tonart, die im Ablauf steht.

- **Transponieren mit einem Tipp**, mit Kapo und eigenen Versionen eines Liedes (z. B. „Akustik“)
- **Ablauf bearbeiten**, Lieder suchen und einfügen, Notenblätter aus CCLI SongSelect holen
- **Anmerkungen** mit Stift und Marker, auf Wunsch mit dem Team geteilt
- **Am iPad zwei Seiten nebeneinander**, als PDF teilbar; mit eigenem Server auch offline im Saal

<table>
  <tr>
    <td width="72%"><img src="docs/bilder/musik-liedblatt.png" alt="Musik-App am iPad quer: zwei Liedblätter nebeneinander"></td>
    <td width="28%"><img src="docs/bilder/musik-handy.png" alt="Musik-App am Handy"></td>
  </tr>
</table>

<details>
<summary><strong>Alle Funktionen im Detail</strong></summary>

- **Ablaufpläne & Setlists** aus ChurchTools anzeigen (kompletter Ablauf, nicht nur Lieder) – ein Tipp auf einen **Punkt** zeigt alles dazu
  (Uhrzeit, Dauer, Zuständige, Bemerkung, Lied, Infos je Gruppe) mit **Davor / Danach** zum Weiterblättern: am Handy als eigene
  Seite, am iPad und Rechner als Fenster; die **Lied-Karte** öffnet direkt das Liedblatt. Teilen und Spalten liegen im **⋯-Menü**
- **Ablauf bearbeiten** (mit dem ChurchTools-Recht dafür): Punkte und Lieder anlegen, ändern, löschen und
  per Ziehen sortieren, Vorlauf vor dem Beginn festlegen, Ablauf abschließen und wieder öffnen;
  Löschen und Verschieben lassen sich kurz danach **rückgängig** machen
- **Ablaufvorlagen** (unter **Termine → ⋯**): Vorlagen nach Kalender ansehen; mit dem ChurchTools-Recht „Ablaufvorlagen
  bearbeiten“ (je Kalender) anlegen, füllen, umbenennen und löschen – dieselbe Seite wie im Dienstplaner; im Bearbeiten-Modus eines
  Termin-Ablaufs speichert **„Als Vorlage …“** den Ablauf als neue Vorlage oder ersetzt eine vorhandene
- **Chord Charts als PDF** (SongSelect-Look) mit automatischer Transponierung, Kapo, Spalten- und
  Schrift-Optionen; im Querformat zwei Seiten nebeneinander, als PDF teil-/druckbar
- **Alle Lieder** durchsuchbar inkl. Nutzungs-Statistik (Häufigkeit / zuletzt gespielt, mit
  wählbarem Zeitraum). Gesucht wird in Titel und Autor, Titel-Treffer stehen vorn; findet der Titel
  nichts, lässt sich **auch im Liedtext** suchen – für den Fall, dass man nur eine Zeile kennt
- **Beim Einfügen eines Liedes: ein Suchfeld, eine Liste** – Titel, Autor oder CCLI-Nummer tippen, eigene
  Lieder oben, SongSelect darunter; jede Zeile mit Auge (Vorschau) und Plus (einfügen). Findet die
  Bibliothek nichts, sucht SongSelect von selbst mit – auch beim **Verknüpfen** eines Ablaufpunkts
  mit einem Lied
- **Liedtext-Vorschau vor dem Einfügen** – ein Antippen zeigt erst den Text, dann den Knopf zum
  Hinzufügen; so unterscheidet man gleichnamige Lieder, ohne sie zu öffnen. Bei SongSelect mit
  Abschnitten, Autoren und CCLI-Nummer. Für den Alltag bleibt der **„+"**-Knopf: sofort einfügen
- **Lieder anlegen** – über die Quelle **SongSelect** gefunden (Titel oder CCLI-Nummer; Autoren,
  Copyright und Tonart kommen mit, das Notenblatt gleich dazu) oder über „Neues Lied" selbst
  eingetippt. Aus dem Liederheft, direkt beim Ergänzen eines Ablaufs oder beim Verknüpfen. Trägt ein
  Lied der Bibliothek schon dieselbe CCLI-Nummer, fragt die App, ob das vorhandene verwendet werden soll
- **Stammdaten pflegen** – Name, Kategorie, Autor, CCLI-Nummer und Copyright eines vorhandenen Liedes
  ändern; Löschen mit Rückfrage, die die Folgen nennt
- **Live-Aktualisierung**: Änderungen am Ablauf erscheinen zeitnah bei allen; ein kurzer Hinweis unten
  nennt, was neu, geändert oder entfernt ist, und markiert die betroffenen Punkte für ein paar Sekunden
- **Mehrere benannte Lied-Versionen** (z. B. „Akustik", „Jugend") – team-weit in ChurchTools,
  Original bleibt erhalten. Der **Editor arbeitet in der Tonart, die gerade auf dem Blatt steht**;
  jede Version kennt ihre eigene Tonart
- **Anmerkungen, Zoom & Einstellungen pro ChurchTools-Konto** – geräteübergreifend synchronisiert
  (Stift/Marker/Text auf den Seiten, Rückgängig/Wiederholen); optional **mit dem Team teilen**
- **Offline-Reserve**: einmal geladene Abläufe/Charts sind ohne Netz im Saal verfügbar; als App
  installierbar (Home-Bildschirm)
- **Hochgeladene PDFs/Bilder** je Lied – direkt im durchgehenden Ablauf (mitwischen, im Querformat
  neben dem Nachbarlied) und ebenfalls mit Anmerkungen
- **Dateien eines Arrangements verwalten** – ansehen, aufs Gerät laden, hinzufügen und löschen,
  ohne den Umweg über die ChurchTools-Oberfläche
- **Arrangements verwalten** – Name, Quelle, Liednummer, Tonart, Tempo, Takt, Länge und Beschreibung
  im Stammdaten-Blatt ändern, weitere Arrangements anlegen, zum Standard machen, löschen mit Rückfrage
- **Notenblatt aus CCLI SongSelect holen** – wenn die Gemeinde die SongSelect-Integration in
  ChurchTools aktiviert hat und das Lied eine CCLI-Nummer trägt; in der Tonart des Arrangements
  (was dabei aufs SongSelect-Kontingent zählt: [docs/betrieb/songselect-kontingent.md](docs/betrieb/songselect-kontingent.md))
- **Abwesenheiten** – Musikerinnen und Musiker tragen je Termin per Häkchen oder als Zeitraum ein,
  wann sie fehlen; gespeichert wird direkt in ChurchTools. Termine lassen sich nach Art filtern
  (z. B. nur Gottesdienste); die Arten pflegt der Admin. Sichtbar für Mitglieder der gewählten
  Musikteam-Gruppen
- **Rechtebewusste Oberfläche** – jede Person sieht nur, wozu ihre ChurchTools-Rechte passen
- **Geführte Einführung** (Onboarding-Touren) beim ersten Öffnen
- **Frei konfigurierbare Links** (z. B. zu weiteren Gemeinde-Angeboten) im „Einstellungen“-Reiter und optional
  auf der Login-Seite

</details>

**[Download](https://github.com/FAlwin/churchtools-gemeinde-apps/releases/latest)** · [Als Erweiterung installieren](docs/betrieb/ERWEITERUNG.md) · [Auf eigenem Server](INSTALL.md)

## Dienstplaner

<p align="center">
  <img src="docs/bilder/dienstplaner-demo.gif" width="640" alt="Dienstplaner: Dienst zusagen, Live-Ansicht, eigene Dienste, „Wann kann ich?“ beantworten, Planen">
</p>

Ein Dienstplan für alle Dienstgruppen der Gemeinde – gespeichert in ChurchTools.

- **Startseite** mit dem nächsten Dienst samt Team und Liedern, offenen Anfragen und freien Plätzen – am Termintag direkt in die Live-Ansicht
- **Zusagen, absagen, tauschen** mit einem Tipp, kurzfristig **Vertretung suchen**; eigene Dienste als PDF teilen
- **Live** im Gottesdienst: was jetzt dran ist, Zeitkonto und „Ende voraussichtlich“, Weiterklicken mit Schutz vor Fehlklicks; danach ein **Rückblick** mit dem Schnitt der bisherigen Gottesdienste
- **Wann kann ich?** – je Termin Ja, Vielleicht oder Nein (Nein = Abwesenheit in ChurchTools), mit Notiz; Urlaub als Zeitraum
- **Planen** für Planer: Termine als Spalten, freier Platz → „Wer kann?“ (sortiert nach den Antworten), Vorschläge per Zauberstab, „Personen“ mit den Antworten als Farbe, „Auswertung“ (Einsätze und Verfügbarkeit je Person)
- **Erinnern** – eine Mail an alle, die noch nicht geantwortet haben, mit ihren offenen Terminen; **Plan teilen** als PDF: nach Terminen, nach Personen oder je Person

**[Download](https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=dienstplan)** · [Anleitung](docs/betrieb/DIENSTPLANER.md)

## Anmeldungen

<p align="center">
  <img src="docs/bilder/anmeldungen-demo.gif" width="640" alt="Anmeldungen: Startseite, eine Freizeit mit Plätzen, Warteliste und Anmeldungsliste, dann das Formular im Baukasten mit Design">
</p>

Anmeldungen zu Freizeiten, Kindertagen oder Essen – angelegt vom Team, gespeichert in ChurchTools, ohne Jotform & Co.

- **Eigenes Formular** im Baukasten: Fragen, Bedingungen, Farben und Logo der Gemeinde; Gäste brauchen kein Konto
- **Preise und Bezahlung:** Preise nach Alter, Rabatte und Extras, Verwendungszweck mit Namen, „Zahlung offen“ auf einen Blick
- **Plätze und Warteliste**, Bestätigung per Mail mit Link zum Absagen, Rundmail und Druckliste
- **Datenschutz eingebaut:** Jede Veranstaltung hat ein Löschdatum, danach entfernt ChurchTools die Anmeldungen selbst
- Mit der zweiten Erweiterung **„Anmelden“** melden sich Mitglieder mit Login direkt in ChurchTools an

Das Formular legt jede Gemeinde auf ihren eigenen Webspace – es gibt keine fremde Seite dazwischen.

**[Download](https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=anmeldung)** · [Anleitung](docs/betrieb/ANMELDUNGEN.md)

## Organigramm

<p align="center">
  <img src="docs/bilder/organigramm-demo.gif" width="640" alt="Organigramm: Mindmap, Karten und Präsentation">
</p>

Die Gemeinde als Baum – Bereiche, Gruppen, Leitung und Personen, so wie die Gruppen in ChurchTools stehen.

- **Fünf Ansichten:** Karten, Liste, von oben, von links und Mindmap – auf Wunsch mit den Personen
- **Präsentation** im Vollbild und **PDF** zum Drucken
- **Offene Plätze** je Gruppe auf einen Blick
- Für Gruppen-Admins: **Gruppen umhängen und anlegen**, Leitung und Mitglieder pflegen

**[Download](https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=organigramm)** · [Anleitung](docs/betrieb/ORGANIGRAMM.md)

## Protokolle

<p align="center">
  <img src="docs/bilder/protokolle-demo.gif" width="640" alt="Protokolle: Sitzung öffnen, Protokoll mit Tagesordnung und Beschluss, als PDF teilen, To-Dos im Board">
</p>

Sitzungsprotokolle für Gruppen wie den Leitungskreis – geschrieben wie in Word oder Notion, gespeichert in ChurchTools.

- **Protokoll schreiben** mit Tagesordnung, Beschlüssen, Terminen und To-Dos; mehrere sehen, wer gerade schreibt
- **To-Dos und Beschlüsse sammeln sich von selbst:** Liste oder Board, Suche über alle Protokolle
- **Nächste Sitzung festlegen** mit Einladung, Anwesenheit aus den Zusagen, Protokoll **freigeben** und als **PDF teilen**
- **Mit KI füllen:** aus einem Transkript Vorschläge machen lassen – Namen bleiben dabei im Browser

**[Download](https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=protokolle)** · [Anleitung](docs/betrieb/PROTOKOLLE.md)

## Gemeinde-Stream

<p align="center">
  <img src="docs/bilder/gebetsabend-demo.gif" width="640" alt="Gemeinde-Stream: Ansicht zum Zuhören und Übertragung starten">
</p>

Gottesdienst, Gebetsabend oder Versammlung für alle, die nicht kommen können – mit Bild und Ton, nur für Gemeindeglieder mit ChurchTools-Zugang.

- **Zuhören mit einem Tipp** – die Seite merkt selbst, wann die Übertragung läuft
- **Geführt einrichten** – die Erweiterung fragt, wer zuhören und wer übertragen darf, zeigt jede Änderung und setzt die Rechte erst nach deinem Klick
- **Die Technik startet und beendet** die Übertragung direkt in der Seite, mit Bild oder nur Ton, und sieht, wer zuhört
- **Kein eigener Server**, kein Link zum Weitergeben: übertragen wird von Browser zu Browser (VDO.Ninja)

**[Download](https://github.com/FAlwin/churchtools-gemeinde-apps/releases?q=gebetsabend)** · [Anleitung](docs/betrieb/GEBETSABEND.md)

Alle Bilder und Videos zeigen Beispieldaten aus dem Demo-Modus der Apps.

## Für andere Gemeinden

Jede Gemeinde betreibt ihre **eigene, eigenständige Instanz** – mit ihrer ChurchTools-Verbindung
und ihrem Gemeindenamen. Es gibt **keine zentrale Infrastruktur** und keinen geteilten Zugang:
Jede App spricht ausschließlich mit dem ChurchTools der eigenen Gemeinde, jede Person meldet sich
mit ihren **eigenen ChurchTools-Zugangsdaten** an.

Anpassbar sind nur:

| Was                                          | Wo                                          |
| -------------------------------------------- | ------------------------------------------- |
| ChurchTools-URL, Session-Secret, Admin-Recht | `.env` auf eurem Server                     |
| Gemeindename + eigene Links                  | in der App (Admin → „Einstellungen“-Reiter) |
| Liedblatt zuerst als Akkorde oder PDF        | in der App (Admin → „Einstellungen“-Reiter) |

Optik und Funktionen sind für alle identisch (eine gemeinsame Codebasis).

**Ohne eigenen Server?** Die App gibt es auch als **ChurchTools-Erweiterung** – ein ZIP, das ihr in
ChurchTools hochladet; angemeldet ist man dann über ChurchTools selbst. Sie kann weniger (kein Offline,
keine Suche im Liedtext) und läuft nur im Browser, nicht in der ChurchTools-App:
**[Anleitung zur Erweiterung](docs/betrieb/ERWEITERUNG.md)**.

## Schnellstart

Die App läuft als fertiges Docker-Image – kein eigener Build nötig:

```bash
# 1. Verteilpaket aus dem Ordner deploy/ holen (docker-compose.yml + .env.example)
# 2. .env ausfüllen (eigene ChurchTools-URL + Session-Secret)
docker compose up -d
```

Ausführliche Anleitung: **[INSTALL.md](INSTALL.md)** · Updates: **[UPDATE.md](UPDATE.md)**

## Lizenz & Haftung

Veröffentlicht unter der **[MIT-Lizenz](LICENSE)** – Nutzung, Anpassung und Weitergabe sind frei.
Die Software wird **ohne jede Gewährleistung** bereitgestellt (siehe Lizenztext).

Jede Gemeinde ist für ihre eigene Instanz, ihren ChurchTools-Zugang und die **Einhaltung der
DSGVO** selbst verantwortlich.

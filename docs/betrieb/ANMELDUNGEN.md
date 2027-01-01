# Anmeldungen – ChurchTools-Erweiterung

> **Stand 27.12.2026: `anmeldung-v1.1.0`** – neu ist die geführte Einrichtung mit Prüfliste. Wer von v1.0.0 kommt, liest
> kurz „Von v1.0.0 auf v1.1.0“ in „Im Betrieb“. Erste Version war `anmeldung-v1.0.0` (21.12.2026): Verwaltung, öffentliches Formular,
> Anmeldungsliste, Nachweise und die Seite „Anmelden“ für Mitglieder mit Login sind in der Test-Instanz abgenommen
> (Nutzertest in zwei Runden, Sicherheitsprüfung mit vier behobenen Funden).
> Was die Gemeinde einmal einrichtet, steht in „Einrichten zum Live-Gang“; was im Alltag hilft, in „Im Betrieb“.

Die Anmeldungen ersetzen Jotform & Co.: Veranstalter legen Anmeldungen zu Veranstaltungen selbst an und
verwalten sie in ChurchTools. Teilnehmende melden sich über ein öffentliches Formular an und können
selbst absagen. **Alles liegt in ChurchTools** – es gibt keinen eigenen Server.

Sie besteht aus zwei Teilen:

|              | **Erweiterung** (für das Team)              | **Formular** (für Teilnehmende)                                  |
| ------------ | ------------------------------------------- | ---------------------------------------------------------------- |
| Wo           | Menüpunkt in ChurchTools                    | eigene Adresse der Gemeinde (z. B. `anmeldung.eure-gemeinde.de`) |
| Anmelden     | Wer in ChurchTools angemeldet ist, ist drin | ohne Konto; absagen über den Link in der Bestätigung             |
| Installieren | ZIP hochladen (unten)                       | Formular-Paket auf den eigenen Webspace legen (unten)            |

## Installieren

> **Vorher einmalig:** Erweiterungen muss der ChurchTools-Support für eure Instanz freischalten. Fehlt unter
> _Administration_ der Punkt „Erweiterungen“, beim Support melden – siehe
> [Erweiterungen freischalten](ERWEITERUNG.md#erweiterungen-freischalten).

1. Bei den [Releases](https://github.com/FAlwin/churchtools-gemeinde-apps/releases) die neueste Datei
   **`anmeldungen-v….zip`** herunterladen (nicht entpacken). Die Anmelde-Releases heißen „Anmeldungen
   v…" – nicht verwechseln mit den Releases der Musik App.
2. In ChurchTools: **Administration → Erweiterungen → Erweiterung hinzufügen**.
3. Ausfüllen:
   - **Name:** z. B. „Anmeldungen" – so heißt der Menüpunkt.
   - **Kürzel:** genau **`anmeldungen`**. Die Erweiterung ist für diese Adresse gebaut
     (`/ccm/anmeldungen/`); mit einem anderen Kürzel lädt sie nicht.
   - **Im Menü anzeigen:** an.
   - **ZIP-Datei:** die heruntergeladene Datei.
4. **Speichern.**

**Aktualisieren:** beim Eintrag auf den Stift und die neue ZIP hochladen, sonst nichts ändern.

### Das Formular für Gäste (Voraussetzung)

Gäste ohne Konto können Seiten von Erweiterungen nicht öffnen (gemessen: ChurchTools zeigt ihnen die
Login-Seite, auch für die Dateien der Erweiterung, und es gibt kein Recht für nicht angemeldete Besucher).
Das Formular ist deshalb eine kleine Seite **auf eurem eigenen Webspace** – ohne Server-Logik, sie spricht
direkt mit eurem ChurchTools. **Ohne sie ist die Erweiterung nicht nutzbar** (Alwin, 14.10.2026); die
Startseite zeigt bis dahin nur „Erst einrichten“.

#### Zum ersten Mal hochladen

Ihr braucht den Zugang zu eurem Webspace (beim Anbieter eurer Website, zum Beispiel Hetzner, IONOS oder Strato) und ein
FTP-Programm wie FileZilla. Den Namen eurer ChurchTools-Instanz seht ihr oben im Browser, wenn ihr ChurchTools öffnet – zum
Beispiel `eure-gemeinde.church.tools`.

1. **Subdomain anlegen:** beim Anbieter eurer Website, z. B. `anmeldung.eure-gemeinde.de`, mit HTTPS (heißt dort oft
   „SSL-Zertifikat“) und einem **eigenen, leeren Ordner**. Am besten auch einen eigenen FTP-Zugang nur für diesen Ordner – dann
   kann eurer Website nichts passieren.
2. **Paket herunterladen:** beim [Release](https://github.com/FAlwin/churchtools-gemeinde-apps/releases) die Datei
   **`anmeldungen-formular-v….zip`**, und zwar in derselben Version wie die Erweiterung. Entpacken.
3. **Eure Gemeinde eintragen:** Im entpackten Ordner die Datei `instanzen.beispiel.json` in **`instanzen.json`** umbenennen und
   mit einem einfachen Textprogramm öffnen (Editor unter Windows, TextEdit am Mac). Darin steht eine Zeile. Setzt dort eure
   Instanz ein, ohne „https://“, mit geraden Anführungszeichen:

   ```json
   ["eure-gemeinde.church.tools"]
   ```

   Habt ihr auch eine Test-Instanz, kommt sie mit Komma dahinter:
   `["eure-gemeinde.church.tools", "test-eure-gemeinde.church.tools"]`.

4. **Schutz eintragen (empfohlen):** Die Datei `htaccess.beispiel` öffnen und überall `deine-gemeinde` durch euren Namen
   ersetzen („Suchen und Ersetzen“), sodass dort dieselben Instanzen stehen wie in `instanzen.json`. Ohne Test-Instanz stört der
   zweite Eintrag nicht. Speichern, noch nicht umbenennen.
5. **Hochladen:** Mit dem FTP-Programm verbinden und den Ordner der Subdomain öffnen. Er muss leer sein oder nur unser Formular
   enthalten. **Seht ihr dort andere Dateien (z. B. `wp-admin` oder `index.php`), ist es der Ordner eurer Website – dann nichts
   hochladen.** Sonst den ganzen Inhalt des entpackten Ordners hineinziehen: `index.html`, den Ordner `assets`,
   `instanzen.json` und `htaccess.beispiel`.
6. **Auf dem Webspace umbenennen:** im FTP-Programm `htaccess.beispiel` in **`.htaccess`** umbenennen (mit Punkt am Anfang).
   Manche Programme zeigen solche Dateien danach nicht mehr an; das ist in Ordnung. Zeigt die Seite danach einen
   „Internal Server Error“, die Datei wieder löschen: Dann unterstützt euer Webspace sie nicht, das Formular läuft auch ohne.
7. **In ChurchTools erlauben:** Oben rechts auf das Werkzeug-Symbol, dann **System-Einstellungen → Integrationen → Cross-Origin
   Resource Sharing**. Unter „Access Control Allow Origin“ auf **Hinzufügen** und die Adresse eintragen, z. B.
   `https://anmeldung.eure-gemeinde.de` – mit „https://“, ohne Schrägstrich am Ende. Stehen dort schon andere Adressen, bleiben
   sie stehen; sie gehören zu anderen Seiten. Fehlt eure Adresse, blockt der Browser jede Anfrage des Formulars. Der Eintrag gibt
   keine Daten frei: Er erlaubt nur dieser Seite, die Schnittstellen zu nutzen, die ChurchTools für Gäste ohnehin hat.
8. **In der Erweiterung eintragen:** Reiter **„Einstellungen“** (für Gruppen-Admins und alle mit „Berechtigungen verwalten“), dort
   die Adresse des Formulars. Die Erweiterung prüft, ob die Seite antwortet und ob sie in ChurchTools erlaubt ist.
   Gibt es schon offene Veranstaltungen, speichert jede danach einmal, damit sie die Adresse kennt. Welche das sind, steht unter
   **Einstellungen → Einrichtung** bei „Formular für Gäste“.

#### Aktualisieren

**Immer zusammen mit der Erweiterung:** Ein älteres Formular kennt neue Bausteine nicht (z. B. „Erziehungsberechtigte“,
„Unterschrift“) und kann Formulare mit ihnen nicht anzeigen. Das neue Paket entpacken und zuerst den Ordner `assets`, dann
`index.html` hochladen („Überschreiben“). `instanzen.json` und `.htaccess` bleiben, wie sie sind – das Paket enthält sie mit
Absicht nur als Beispiel, damit eure Angaben nicht überschrieben werden.

#### Wozu die zwei Dateien da sind

- **`instanzen.json`** sagt dem Formular, mit welchen ChurchTools-Instanzen es sprechen darf. Ein Link auf eine andere Instanz
  zeigt „Diese Anmeldung gibt es hier nicht“, ohne die fremde Seite zu fragen – sonst könnte jemand unter eurer Adresse ein
  fremdes Formular mit fremder IBAN zeigen. Fehlt die Datei, steht auf der Seite „Diese Anmeldeseite ist noch nicht
  eingerichtet“.
- **`.htaccess`** sagt dem Browser dasselbe noch einmal und verhindert, dass jemand euer Formular in eine fremde Seite einbaut.
  Sie wirkt auf Webspace mit Apache und `mod_headers` (z. B. Hetzner). Wollt ihr das Formular auf eurer eigenen Website
  einbetten, tragt deren Adresse hinter `frame-ancestors 'self'` ein, z. B.
  `frame-ancestors 'self' https://eure-gemeinde.de;`.

Lieber mit einem Skript statt von Hand? Siehe [Für Entwickler](#für-entwickler).

**Spam-Schutz** (unsichtbar): ein verstecktes Feld, das nur Bots ausfüllen, und eine Mindest-Ausfüllzeit von 3
Sekunden. Gäste merken davon nichts. Ein Captcha gibt es bewusst nicht – ohne eigenen Server ließe es sich nicht
prüfen. Was trotzdem durchkommt, entfernt die Leitung in ChurchTools (sehen kann sie es im Bereich „Anmeldungen“).

**Nachprüfung:** Auf der Seite einer freigegebenen Veranstaltung rechnet die Erweiterung nach, was Gäste geschickt haben
(Beträge je Anmelde-Nr., Belegung je Auswahl, Plätze) und zeigt Hinweise – geändert wird nichts. Wichtig: Wartet
jemand, rückt in ChurchTools niemand von selbst nach, auch wenn ihr Plätze dazugebt; neue Anmeldungen kommen dann
hinten an. Das zeigen seit U2-1 die blaue Kachel „Warteliste“ und der Reiter „Warteliste“ im Bereich „Anmeldungen“
(dort mit „… nachrücken lassen“) – die Nachprüfung wiederholt es nicht mehr.

**Anmeldestart mit Uhrzeit:** Karte „Anmeldung“, „Anmeldung ab“ samt „Uhrzeit“ (Vorgabe 00:00 = ab Beginn des Tages). Der Anmeldeschluss
bleibt ein ganzer Tag. Das öffentliche Formular nennt den Start **nicht**: ChurchTools gibt ihn ohne Login nicht heraus. Schreibt die
Uhrzeit also in eure Einladung. Wer die Seite schon vor dem Start offen hat, muss sie danach neu laden.

**Höchstens … Anmeldungen:** Unter „Vorbereiten“, Karte „Anmeldung“, wählt ihr „Begrenzen nach: Personen | Anmeldungen“.
„Anmeldungen“ passt, wenn Familien zusammen kommen und nicht die Zahl der Personen zählt, sondern die der Familien. Dazu
könnt ihr eine Grenze für Personen setzen.

- **So wird zugemacht:** ChurchTools kann nur Personen begrenzen. Darum zählt die Erweiterung. Ist die Zahl erreicht, macht
  sie die Anmeldung in ChurchTools zu. Neue kommen auf die Warteliste oder werden nicht mehr angenommen, je nachdem, was bei
  „Wenn alles belegt ist“ steht.
- **Wann gezählt wird:** wenn jemand mit Bearbeiten-Recht „Anmeldungen“ oder die Veranstaltung öffnet, nach jeder Änderung
  dort und alle zwei Minuten, solange die Veranstaltung offen ist. Dafür braucht es auch „Gruppenmitglieder sehen“ und
  „Gruppenmitgliedsfelder sehen“ (siehe „Rechte je Team“). **Bis dahin können mehr ankommen.** Lasst die
  Veranstaltung beim Anmeldestart also offen.
- **Zu viele:** Dann steht „22 von 20 Anmeldungen, 2 zu viel“ auf der Startseite. Es wird niemand von selbst abgemeldet.
- **Meldet sich jeder nur selbst an,** gilt die Grenze von Anfang an.
- **Jemand sagt ab:** Eine einzelne Person aus einer Familie macht keinen Platz frei. Sagt eine ganze Familie ab, geht die
  Anmeldung beim nächsten Zählen wieder auf. Wartet jemand, bleibt sie zu, und ihr lasst nachrücken, eine Familie auch auf
  einmal. Hat erst ein Teil der Familie einen Platz, bleibt die Kachel „Warteliste“ blau, bis alle nachgerückt sind.
- **Voll heißt: erst die Grenze anheben** (siehe „Kein Platz frei“ unten). „2 zu viel“ steht nur noch da, wenn vor dem Zählen
  zu viele ankamen oder ihr die Grenze von Hand senkt.
- **In ChurchTools** steht dann bei „Maximale Teilnehmerzahl“ eine kleine Zahl, zum Beispiel 20 bei 62 Personen. Das ist die
  Sperre. Ändert sie dort nicht von Hand: Beim nächsten Zählen wird sie wieder gesetzt.
- **Gäste** sehen vorher keine Zahl. Ist es voll, steht dort „ausgebucht“. Die Mails nennen keinen Platz auf der Warteliste.
- Meldet eine Familie später über das Formular noch jemanden an, zählt das als weitere Anmeldung. „Person dazu“ im Fenster
  der Anmeldung zählt nicht.

**Leitung bestätigt jede Anmeldung:** Wer sich anmeldet, ist zuerst nur angefragt. Fest wird der Platz, wenn ihr bestätigt. Gedacht zum Beispiel für neue Mitarbeiter
beim Sommerlager, mit denen ihr vorher sprechen wollt. Das gilt immer für die ganze Veranstaltung, darum bekommen Mitarbeiter am besten eine eigene.

> **Vor dem ersten Einschalten:** Ladet das **öffentliche Formular** und die Seite **„Anmelden“** neu hoch, aus demselben Release wie die Erweiterung. Ein älterer Stand sagt
> weiter „angemeldet“ und bittet gleich ums Überweisen. Die Erweiterung kann nicht prüfen, welcher Stand bei euch liegt, sie erinnert nur beim Einschalten daran.

- **Einschalten:** „Vorbereiten“, Karte „Anmeldung“, **„Leitung bestätigt jede Anmeldung“**. Die Vorgabe ist aus, bestehende Veranstaltungen ändern sich nicht. In einer schon
  freigegebenen Veranstaltung braucht ihr dafür das Recht „Routinen verwalten“, denn zuerst wird die Mail „Anfrage eingegangen“ eingerichtet und danach der Schalter
  umgelegt. Im Entwurf richtet das Freigeben sie ein; ohne das Recht lässt sich so eine Veranstaltung nicht freigeben.
- **Hält eine Anfrage schon einen Platz frei?** „Ja“ (Vorgabe): Anfragen zählen bei den Plätzen mit, eine Zusage passt immer noch hinein. „Nein“: Es dürfen sich beliebig viele
  bewerben, und belegt ist ein Platz erst mit eurem Ja.
- **Mittendrin umstellen** geht. Niemand ändert dabei seinen Stand, nur gezählt wird sofort anders. Das Fenster sagt vor dem Speichern, wie viele Plätze dann belegt sind. Wartet
  schon jemand, lasst zuerst nachrücken: Solange jemand wartet, kommen auch alle Neuen auf die Warteliste.
- **Ausschalten:** Neue Anmeldungen gelten sofort. Offene Anfragen bleiben offen, bis ihr entscheidet.
- **„Wie eine frühere Veranstaltung“ und eigene Vorlagen** nehmen beide Einstellungen mit.
- **In ChurchTools selbst umgestellt?** Dann fehlt die Mail „Anfrage eingegangen“. Die Karte „Mails“ und die Startseite zeigen das, „Jetzt einrichten“ holt es nach.

Danach gilt:

- Im Bereich „Anmeldungen“ heißt „Alle“ dann „Bestätigt“, daneben steht „Angefragt“. In den Drucklisten, in eigenen Ansichten und in der
  Rundmail an alle stehen nur Bestätigte und Wartende.
- Beide Einstellungen stehen nur in der Gruppe in ChurchTools. Die Erweiterung zählt genauso wie ChurchTools und nennt die Angefragten extra.
- Die Startseite zeigt unter „Offene Anfragen“, wo jemand auf eine Antwort wartet.
- **Bestätigen:** Anmeldung öffnen, unten „… bestätigen“. Bei mehreren Personen sind alle angehakt; wer keinen Haken hat, bleibt angefragt. Das Fenster zeigt den
  Betrag für die Angehakten. Wer später dazukommt, bekommt eine eigene Zahlung. Zurückholen lässt sich eine Bestätigung nicht, weil ChurchTools die Mail sofort schickt.
- **Reicht der Platz nicht,** fragt das Fenster, ob die Grenze steigen soll. Gezählt werden dabei nur Bestätigte. Anheben kann nur, wer die Veranstaltung einrichten
  darf; Mitarbeiter bestätigen, solange Platz ist.
- **Mails:** Sind die Mails der Veranstaltung eingerichtet, schickt ChurchTools je Person die Bestätigung. Der Betrag steht nur in einer davon. Ist nur ein Teil bestätigt, gibt es
  danach „Mail schreiben“, denn für wen der Betrag gilt, kann die Mail aus ChurchTools nicht sagen.
- **Ablehnen:** eine Person oder „Alle ablehnen“. Von selbst geht keine Mail raus, eine fertige Absage steht danach bereit. „Rückgängig“ macht daraus wieder eine Anfrage.
- **Direkt in ChurchTools bestätigt?** Dann gilt der Betrag womöglich noch für jemanden mit, der erst angefragt hat. Die Nachprüfung meldet das, „Richtigstellen“ in der
  Anmeldung rechnet neu. Bis dahin sind Absagen, Ablehnen und Dazunehmen dort gesperrt.
- Nachrücken geht erst, wenn in der Anmeldung keine Anfrage mehr offen ist. Dazunehmen und Zurückholen gehen, sobald jemand bestätigt ist.
- Wer über den Link in der Mail absagt, steht sofort unter „Abgesagt“, auch wenn ChurchTools die Person noch zum Löschen vorgemerkt führt.
- **Formular und „Anmelden“** sagen dann, dass es erst eine Anfrage ist: „Anfrage abschicken“, danach „angefragt“, und überwiesen wird erst nach der
  Bestätigung. Hält eine Anfrage keinen Platz frei, steht statt der freien Plätze die Gesamtzahl da („40 Plätze. Die Leitung entscheidet, wer dabei ist.“).
  Ist alles belegt, kommt man wie sonst auf die Warteliste.
- **„Deine Anmeldung“** erfährt von ChurchTools nicht, ob jemand schon bestätigt ist. Die Seite nennt darum für alle, woran man es erkennt: an der Bestätigung
  per Mail. Deren Betreff nennt sie nicht, denn den könnt ihr ändern.
- **Mail „Anfrage eingegangen“:** Sie geht sofort raus, mit Anmelde-Nr. und dem Link zum Zurückziehen, und sagt, dass noch nichts zu bezahlen ist. In ChurchTools
  gehören dazu zwei weitere Abläufe: „Anmeldungen: Anfrage“ schickt die Mail und entfernt offene Anfragen am Löschdatum, „Anmeldungen: Absage“ entfernt, wer über den Link
  absagt. Beide entstehen mit dem Schalter und bleiben nach dem Ausschalten für offene Anfragen da. Euren Text schreibt ihr im Fenster „Mails“, Reiter **Anfrage**.
- Lehnt ihr eine Anfrage ab und drückt „Rückgängig“, bekommt die Person „Anfrage eingegangen“ noch einmal. Das Fenster sagt es vorher.
- Kostet die Veranstaltung etwas, steht in der Aufschlüsselung eine Zeile „Anmeldung vom …“. Bitte stehen lassen: Nach diesem Tag richtet sich der
  Frühbucherpreis, wenn der Betrag später neu gerechnet wird und jemand den Verlauf in ChurchTools nicht lesen darf.

**Ohne Anmeldeformular** (E120): Jede Veranstaltung hat auch eine ChurchTools-eigene Anmeldeseite
(`/publicgroup/<Nummer>`). Wer sich dort anmeldet – oder wer direkt in ChurchTools eingetragen wird –, umgeht Preise,
Fragen und die Mail ans Team. Sperren lässt sich die Seite nicht, ohne auch das eigene Formular zu sperren (beide nutzen
dieselben Schnittstellen, gemessen 11.12.2026). Solche Anmeldungen haben keine Anmelde-Nr. und stehen deshalb unter
„Braucht deine Aufmerksamkeit“ und in der Nachprüfung. Dann: die Person anschreiben und auf den Anmeldelink schicken
oder sie austragen.

**Fremde Einstellungs-Zeile** (Sicherheitsfund 15.12.2026): Die Seite „Anmelden“ zeigt nur Gruppen der Art „Anmeldung“ –
eine kopierte Einstellungs-Zeile (z. B. mit eigener IBAN) in der Beschreibung einer anderen Gruppe bleibt dort wirkungslos
(einfache Mitglieder dürfen die Gruppenarten lesen, gemessen 17.12.2026). Das **öffentliche Formular** bekommt die Gruppenart nicht (`/publicgroups/{id}` liefert sie nicht) und
kann das nicht prüfen: Wer Gruppen öffentlich stellen darf, könnte eine fremde Einstellungs-Zeile nutzen – das Recht
„öffentlich stellen“ deshalb sparsam vergeben.

**Aufbau einer Veranstaltung** (U1, 29.10.2026): zwei Bereiche – **„Vorbereiten“** (Termin, Anmeldung, „Wer meldet sich
an?“, Formular, Preise, Bezahlung, Mails, Datenschutz, nach der Freigabe oben der Anmeldelink) und **„Anmeldungen“**
(was danach reinkommt). Ohne Angabe in der Adresse öffnet ein Entwurf „Vorbereiten“, eine freigegebene Veranstaltung
„Anmeldungen“ (`#/v/91/vorbereiten`, `…/formular`, `…/anmeldungen` öffnen gezielt). Darüber der **Einstieg**: vor der
Freigabe eine Schrittleiste (Termin, Anmeldung, Formular, Bezahlung, Freigeben) mit **einem blauen Knopf, der mit dem
Schritt wandert** (Termin wählen → Anmeldung einstellen → Bezahlung eintragen → Freigeben; B7). **„Freigeben“** steht erst
dort, wenn es dran ist – vorher liegt es im **⋯**-Menü oben rechts, zusammen mit **„Verwalten“**; „In ChurchTools“ steht
daneben. „Bearbeiten“ an den Karten ist blauer Text. Danach (freigegeben) gibt es oben keinen blauen Knopf mehr; im Bereich
„Anmeldungen“ ist **„Von Hand“** grün (am Handy der schwebende grüne Kreis mit „+“), **Spalten**, **Druckliste** und **Rundmail** liegen im **⋯**-Menü der Liste. Danach **Kennzahlen** – Plätze, Warteliste, Zahlung offen, Anmeldeschluss. Ein Klick auf eine Kachel öffnet
die passende Ansicht der Liste. Hervorgehoben (blau) ist nur die Warteliste, wenn trotz freiem Platz jemand wartet –
offene Zahlungen sind kurz nach der Anmeldung der Normalfall. **„Zahlung offen“ heißt überall dasselbe** (Startseite,
Kachel, Reiter, Rundmail, Druckliste): eine Anmeldung mit Betrag über 0, ohne Haken „bezahlt“, mit Platz. Eine Anmeldung
von Hand ohne Betrag ist also nicht offen. Einzige Lücke der Startseite: Hat die erste Person einer Anmeldung abgesagt,
steht deren Zahlung nur im Verlauf – die Startseite lädt ihn nicht und zählt sie nicht, die Liste schon. Das Formular (Baukasten) öffnet „Bearbeiten“ an der
Karte „Formular“; zurück geht es mit „‹ Zurück“ oder dem Reiter „Vorbereiten“. Knöpfe sind die gemeinsamen aus `ui/`
(wie in den ChurchTools-Fenstern); eine Dauerprüfung (`ui/design/knoepfeAnmeldungen.test.ts`) meldet jede neue eigene
Knopfart.

**Bereich „Anmeldungen“** (Tabelle seit U2-1, 29.10.2026): eine Zeile je Anmeldung (über die Anmelde-Nr.) – Name, Nr.,
Personen mit Alter und Warteplatz, jede Frage der Anmeldung als eigene Spalte, Betrag, Bezahlt, Angemeldet am. Die
Fragen kommen aus demselben Katalog wie die Spalten der Druckliste. Reiter: Alle, Zahlung offen (wenn es etwas kostet),
Warteliste (mit Spalte „Warteplatz“ und dem Hinweis, wenn Plätze frei sind und jemand wartet), Abgesagt; die Zahl am
Reiter ist die Zahl seiner Zeilen. Suche nach Name oder Anmelde-Nr. Ein Tipp auf eine Spaltenüberschrift sortiert
(auf, ab, wieder nach Anmeldetag). Die **Summenzeile** unten: Anmeldungen, Personen mit Platz (+ Warteliste), Betrag
gesamt/offen/eingegangen (dieselbe Zählung wie die Kacheln), bei Fragen je Art – Zahl: Summe, Ja/Nein: Anzahl „Ja“,
Auswahl: Anzahl je Antwort, Text: Anzahl ausgefüllt; Fragen zählen nur Anmeldungen mit Platz (im Reiter Warteliste die
Wartenden). Kopf und Summe bleiben beim Scrollen stehen, die angehefteten Spalten links (ohne Wahl der Name). Lange Antworten sind gekürzt – ganz stehen sie
beim Darüberfahren und im Fenster. **„Je Person“** (U2-2) zeigt eine Zeile pro Person: Vor- und Nachname, Status,
Alter, jede Frage der Person, „Angemeldet von“, Anmelde-Nr., dazu Betrag und Bezahlt der Anmeldung (einen Preis je
Person kennt ChurchTools nicht). Die Spalten kommen aus demselben Katalog wie die Druckliste. Die Summen zählen Personen
mit Platz; Betrag und Bezahlt zählen jede Anmeldung einmal; das Alter steht in den Altersstufen der Preise (ohne
Altersstufen keine Summe). Die Wahl gilt in allen Reitern außer „Abgesagt“ – Absagen sind ohnehin je Person.
**„Spalten“** (U2-3) wählt je Ansicht (je Anmeldung, je Person), welche Spalten in welcher Reihenfolge stehen: Häkchen
zeigt eine Spalte, Pfeile ordnen, die Stecknadel heftet sie links an – mehrere sind möglich, in der Reihenfolge des
Anheftens; am Handy bleibt nur die erste stehen. Je Person stehen auch die Fragen der Anmeldung zur Wahl (ohne Wahl
ausgeblendet, ebenso das Geburtsdatum); ihre Summe zählt jede Anmeldung einmal. Die Wahl gilt fürs ganze Team und steht
wie die Wahl der Druckliste in den Einstellungen der Veranstaltung – gespeichert wird nur, was von der Vorgabe abweicht,
und nur von dem, der die Veranstaltung bearbeiten darf (alle anderen können umstellen, bis die Seite neu lädt).
Gelöschte Fragen fallen aus der Wahl, neue stehen hinten; „Wie zu Beginn“ holt die Vorgabe zurück. Eine Kopie der
Veranstaltung übernimmt die Wahl. **Eigene Felder aus ChurchTools** (H2, 30.12.2026): Felder, die ihr selbst an der Gruppe
der Veranstaltung anlegt (z. B. „Stamm“ für die Einteilung), stehen im „⋯ → Spalten“ je Person ganz unten unter
„Ausgeblendet“, in der Druckliste und in „Neue Ansicht“ in der Gruppe „Eigene Felder aus ChurchTools“ (bei „Eine
Person“ gibt es kein „Je Person“ – dort stehen sie in der einen Tabelle). Sortieren, Filtern und die Summenzeile gehen wie
bei einer Frage, im Fenster einer Anmeldung steht der Wert bei der Person, wenn er ausgefüllt ist. Die Erweiterung **zeigt
sie nur**: Eintragen und Ändern geht in ChurchTools. Umbenennen ändert an der Wahl nichts (gemerkt wird die Nummer des
Felds), ein gelöschtes Feld fällt still aus Spalten, Filtern und Druckliste. Beim Kopieren einer Veranstaltung nimmt
ChurchTools auch diese Felder mit, aber mit neuen Nummern – **in der Kopie die Spalte einmal neu anhaken**. Nicht zur Wahl
stehen die Felder der Erweiterung selbst („Betrag“, „Anmelde-Schlüssel“ …). Sieht jemand ein Feld nicht, fehlt in
ChurchTools das Recht dafür (Sicherheitsstufe des Felds); die Liste funktioniert trotzdem. **Filter** (R2, 23.11.2026): Neben jeder Spaltenüberschrift (außer Name, Nr., Vor-
und Nachname, Geburtsdatum, Angemeldet am) steht ein Trichter; er öffnet das Filterfenster direkt dort (am Handy als
Fenster). Auswahl, Ja/Nein, Ankreuzen, Bezahlt und Status bieten ihre Antworten mit Anzahl an (mehrere angehakt = eine
davon reicht; die freie Antwort unter ihrer Beschriftung, nicht der getippte Text), Zahlen „ab / bis“ (Betrag in Euro,
„Personen“ = alle Personen der Anmeldung), Text „ist ausgefüllt / ist leer / enthält …“. Gesetzte Filter stehen als
Chips über der Tabelle (antippen = ändern, × = entfernen, „Alle Filter entfernen“), darunter „n von m Anmeldungen“;
mehrere Filter gelten zusammen, die Summen zählen nur das Gefilterte, die Zahlen an den festen Reitern nicht. Je Person
filtern Fragen je Person (und Status, Alter) die einzelne Person; je Anmeldung zählt eine Anmeldung, wenn **eine** Person
alle diese Filter erfüllt. Ein Filter gilt nur für jetzt und nur im gewählten Reiter. **Rundmail und Druckliste nehmen
immer das Gefilterte** („Rundmail an diese 4“, „Druckliste (nur diese 4)“, im Fenster steht, welche Filter gelten); die
Druckliste zeigt bei Filtern je Person nur die passenden Personen. Die eine Regel steht in
`shared/anmeldung/tabellenFilter.ts`. **Eigene Ansichten** (U3, 23.11.2026): „Als Ansicht speichern“ (neben den
Chips) legt Name, Filter, Sortierung, „je Anmeldung / je Person“ und – wenn sie von denen des Teams abweichen – die
Spalten als eigenen Reiter mit blauem Punkt hinter „Abgesagt“ ab; „＋ Ansicht“ rechts neben den Reitern legt eine leere
an. Eine Ansicht zeigt alle Anmeldungen mit ihren Filtern; weicht man ab, erscheinen „Verwerfen“ und „Änderungen
speichern“. „⋯ → Diese Ansicht“: umbenennen, „Spalten dieser Ansicht“, nach links/rechts, löschen („Rückgängig“ direkt
unter den Reitern). **Gespeichert im Datenbereich der Erweiterung** (Kategorie „Ansichten der Anmeldelisten“, je
Veranstaltung ein Wert; seit E129 nicht mehr in der Gruppenbeschreibung – die ist ohne Anmeldung lesbar, und ein Filter
„enthält …“ kann einen Namen tragen), höchstens 12, bei „wie eine frühere Veranstaltung“ und in eigene Vorlagen
mitkopiert; Filter auf gelöschte Fragen fallen still weg. Anlegen, ändern und löschen darf in der Erweiterung, wer die
Anmeldungen bearbeitet – alle anderen nutzen die Ansichten und können sie bis zum Neuladen umstellen. **Rechte:** Kategorie
und Rechte (sehen, anlegen, ändern) legt die geführte Einrichtung an. Fehlt sie oder das eigene Recht daran, lässt sich keine
Ansicht speichern; die Meldung sagt den Weg zur Einrichtung. Die Rechte gelten in ChurchTools für alle Veranstaltungen zugleich: Über die Schnittstelle könnte jeder
mit „„Anmeldungen“ sehen“ auch die Ansichten anderer Veranstaltungen lesen, ändern oder löschen; die Erweiterung bietet
das nur an, wer die Veranstaltung bearbeiten darf. **Ältere Veranstaltungen**, deren Ansichten noch in der Beschreibung
stehen: Sie werden weiter angezeigt und beim nächsten Speichern (egal was) in den Datenbereich umgezogen – erst wenn sie
dort nachweislich stehen, verschwinden sie aus der Beschreibung; klappt das nicht (Netz, nicht eingerichtet), bleiben sie
stehen, nichts geht verloren. Endgültig löschen entfernt auch die Ansichten. Regeln in `shared/anmeldung/ansichten.ts`,
Ablage in `shared/anmeldung/ansichtenAblage.ts`. **Zeilen anheften** (U2-4): Die Nadel am Zeilenanfang heftet eine Anmeldung oder
Person oben an – sie bleibt beim Sortieren oben und steht nur in den Reitern, in die sie ohnehin gehört. Das merkt sich
nur dieses Gerät (je Veranstaltung, im Speicher des Browsers); im privaten Fenster gilt es bis zum Neuladen. Mit Maus
erscheint die Nadel beim Darüberfahren, am Handy steht sie immer da und bleibt mit der ersten Spalte links stehen. Ein
Klick in eine Zeile öffnet alle
Antworten – was für die ganze Anmeldung gilt (Kontakt, Erziehungsberechtigte, Unterschrift als Bild), steht einmal
oben. **Abgesagt** kommt aus dem Verlauf von ChurchTools (gelesen bis zum Anfang, höchstens 10.000 Einträge – darüber steht unter der Liste ein Hinweis): Er behält auch die Antworten der Abgesagten, deshalb gehen
Betrag oder Unterschrift nicht verloren, wenn die erste Person einer Anmeldung absagt. Sehen kann die Liste, wer in
ChurchTools die Mitglieder der Gruppe sehen darf. Gut zu wissen: Entfernt ihr in ChurchTools jemanden, bekommt die
Person **keine** Mail. Wer auf „aktiv“ kommt (Nachrücken, von Hand, zurückgeholt), bekommt die **Bestätigung** aus der
Karte „Mails“ – sofern die Mails eingerichtet sind (siehe „Mails“ unten); sonst nur „Deine Anmeldung war erfolgreich“
ohne Betrag.

**Nachrücken und Absagen:** Im Fenster einer Anmeldung hat jede wartende Person „Nachrücken lassen“, jede Person
„Absagen“ – beides mit Rückfrage. Warten mehrere aus einer Anmeldung, gibt es dort und im Reiter „Warteliste“ auch **„Alle …
nachrücken lassen“**: eine Rückfrage für alle, danach eine gemeinsame fertige Mail. Sind die Mails eingerichtet, schickt
ChurchTools stattdessen jeder Person ihre eigene Bestätigung. Geht es mittendrin nicht weiter, sagt das Fenster, wer schon
einen Platz hat und wer noch wartet. Wer nachrückt, bekommt eine eigene
Zahlung (wie eine neue Anmeldung); beim Absagen wird die Zahlung der Anmeldung neu gerechnet und eine Rückzahlung
notiert – die Aufschlüsselung bekommt die Zeile „Abgesagt am …“, auch wenn der Betrag gleich bleibt (wer wartet). Beim Nachrücken schickt ChurchTools die Bestätigung
mit Betrag und Bankdaten, beim Absagen gar nichts – nach dem Absagen gibt es darum „Mail schreiben“ mit fertigem Text.
Sind die Mails nicht eingerichtet, schickt ChurchTools beim Nachrücken nur „war erfolgreich“; dann gibt es auch danach
„Mail schreiben“. Absagen
lässt sich im Fenster rückgängig machen – dabei kommt die Bestätigung noch einmal, das Fenster sagt es –, Nachrücken
nicht (sonst schickt ChurchTools „Du stehst auf der Warteliste“).

**Betrag von Hand geändert und jemand sagt ab:** Das Fenster fragt, ob euer Nachlass (oder Aufschlag) bleiben soll, und zeigt
bei beiden Antworten den neuen Betrag. Beispiel: Zwei Geschwister kosten 12 €, ihr habt auf 8 € gesenkt, eins sagt ab. „Behalten“
ergibt 2 €, „Ohne Nachlass“ 6 €. Vorgewählt ist „Behalten“, unter 0 € geht es nie. War schon bezahlt, steht die Rückzahlung dabei;
kostet es ohne Nachlass mehr, als bezahlt wurde, ist die Zahlung wieder offen. Hat ein Geschwister eine eigene Zahlung (etwa
weil es nachgerückt ist), bleibt deren Betrag, wie er ist. „Rückgängig“ stellt den alten Betrag wieder her.

**Kein Platz frei:** Sind alle Plätze oder Anmeldungen vergeben, fragt die Erweiterung zuerst: „Grenze von 20 auf 21
anheben?“ Das gilt beim Nachrücken, bei „Von Hand“, „Person dazu“ und „Zurückholen“, egal ob ihr nach Personen oder nach
Anmeldungen begrenzt. Erst wenn die höhere Grenze in ChurchTools steht, bekommt die Person ihren Platz. Sagt ihr Nein oder
klappt das Anheben nicht, kommt niemand dazu; bei „Von Hand“ und „Zurückholen“ geht die Person mit Nein auf die Warteliste,
wenn es eine gibt. Die Grenze anheben darf nur, wer die Veranstaltung bearbeiten darf. **„Rückgängig“** setzt auch die Grenze
zurück, außer jemand hat sie inzwischen geändert.

**Anmeldung von Hand** (Telefon, Papier, auch nach dem Anmeldeschluss): Knopf „＋ Von Hand“ im Bereich „Anmeldungen“.
Erst die Person in ChurchTools suchen; gibt es sie nicht, legt ihr sie neu an (mit Geburtsdatum, E-Mail und wer dem
Datenschutz zugestimmt hat – die Person selbst oder ein Elternteil). Kennt ChurchTools den Namen schon, fragt die
Erweiterung nach, ob es dieselbe Person ist. Dann dieselben Fragen wie im Formular; die E-Mail-Adresse ist hier
freiwillig. Die **Anrede** (Baustein „Anrede / Geschlecht“) kommt ins Profil, wenn dort noch keine steht; steht schon
eine (auch „divers“), ist sie gesperrt und wird nicht geändert. Unterschreiben kann nur die Familie selbst – liegt die Unterschrift auf Papier vor, schaltet ihr „liegt
auf Papier vor“ ein, dann steht in ChurchTools „auf Papier – vermerkt von …“ mit eurem Namen und dem Tag. Platz wie im
Formular: Wartet jemand oder ist alles voll, kommt die Person hinten auf die Warteliste – oder ihr gebt ihr trotzdem
einen Platz (ist keiner frei, hebt ihr dafür zuerst die Grenze an, siehe „Kein Platz frei“). Sind die Mails eingerichtet, schickt ChurchTools die
Bestätigung (mit E-Mail-Adresse; ohne Link zu „Deine Anmeldung“); sonst gibt es danach „Mail schreiben“. Danach steht
„Rückgängig“ da (nimmt die Person wieder aus der Anmeldung – eine neu angelegte Person bleibt in ChurchTools). Neue Personen anlegen darf, wer in ChurchTools das Recht dazu hat; Status, Standort und Bereich kommen
aus den Vorgaben beim Freigeben.

**Person dazu:** Im Fenster einer Anmeldung (mit Anmelde-Nr.) holt „＋ Person dazu“ eine weitere Person in dieselbe
Anmeldung – etwa ein Geschwisterkind, das am Telefon nachgemeldet wird. Gefragt wird nur, was die Person betrifft;
Kontakt, Unterschrift und Auswahl gelten von der Anmeldung. Bekommt sie einen Platz, hat sie eine eigene Zahlung (wie
beim Nachrücken): den Betrag, um den die Anmeldung teurer wird. Die bisherige Zahlung bleibt, wie sie ist.

**Zurückholen:** Wer abgesagt hat, lässt sich zurückholen – im Reiter „Abgesagt“ die Zeile anklicken, im Fenster einer
Anmeldung unter „Abgesagt“ oder über die Suche bei „＋ Von Hand“. Die Person kommt mit allen Antworten von damals
zurück. Gehört sie zu einer Anmeldung, die es noch gibt, bekommt sie eine eigene Zahlung (wie „Person dazu“); war sie
allein angemeldet, wird ihre Zahlung neu gerechnet und ist wieder offen. Hatte sie schon bezahlt, weist das Fenster
darauf hin – dann bitte prüfen, ob schon zurückgezahlt wurde. Sind die Mails eingerichtet, bekommt sie die
Bestätigung (beim Zurückholen auf die Warteliste die Mitteilung mit ihrem Platz); sonst gibt es danach „Mail schreiben“.

**Rundmail:** „Rundmail“ im Bereich „Anmeldungen“ schreibt an alle Anmeldungen, an die mit offener Zahlung oder an die
mit Wartenden – je Anmeldung eine Mail an den Kontakt. ChurchTools verschickt sie mit deinem Namen als Absender;
Antworten kommen bei dir an. Platzhalter wie `[Betrag]`, `[Anmelde-Nr.]` oder `[Angemeldet von]` füllt ChurchTools je
Familie; die Vorschau zeigt, wie es bei jeder Familie aussieht. Vorlagen: Zahlungserinnerung (mit den Bankdaten aus
„Bezahlung“) und Infos vorab. Verschickte Mails lassen sich nicht zurückholen. Gut zu wissen: Die Erweiterung nutzt dafür
dieselbe Schnittstelle wie der Mail-Editor von ChurchTools; sie ist nicht offiziell beschrieben und könnte sich mit
einem Update ändern – dann meldet das Fenster einen Fehler, und die Mail geht weiter über ChurchTools selbst
(Mitgliederliste der Gruppe → „E-Mail“).

**QR-Code und Aushang:** In der Karte „Anmeldelink“ öffnet „QR-Code“ ein Fenster mit dem QR-Code zum Anmeldelink.
„QR-Code als Bild“ gibt ihn als PNG weiter (Beamer, Gemeindebrief), „Aushang als PDF“ ist ein A4-Blatt für Schaukasten
und Foyer: Gemeinde, Titel, Termin, groß der QR-Code, darunter der Link und der Anmeldeschluss. Der QR-Code ist immer
schwarz auf weiß – umgekehrt lesen ihn viele Handys nicht.

**Druckliste:** „Druckliste“ im Bereich „Anmeldungen“ macht aus der Liste ein PDF oder eine Excel-Datei zum Teilen (Handy, iPad)
oder Herunterladen. Vorn stehen die Listen, die zum Formular passen; „＋ weitere“ öffnet die übrigen (ohne passende Frage
bleibt die Spalte leer zum Ausfüllen von Hand):

- **Teilnehmer** – eine Zeile je Person, die Spalten wählt ihr aus den Fragen des Formulars (Alter, Angemeldet von,
  Telefon, Allergien …) und aus euren eigenen Feldern in ChurchTools (z. B. „Stamm“), sortiert nach Nachname, Alter oder
  Anmeldung.
- **Küche & Allergien** (bei „Allergien & Essen“) – oben die Zahlen (Personen, Kinder unter 12 und unter 3), darunter
  nur, wer einen Hinweis hat.
- **Zimmer** (bei einer Auswahl im Preis, die Liste heißt dann wie die Auswahl) – je Option die Anmeldungen mit ihren
  Personen, dazu eine leere Spalte zum Einteilen.
- **Abholliste** (bei „Erziehungsberechtigte“) – je Kind, wer es abholen darf, mit Telefon, und eine Spalte „Abgeholt
  von / Uhrzeit“.
- **Zahlungen** (wenn die Veranstaltung etwas kostet) – je Zahlung eine Zeile (die der Anmeldung und die eigenen von
  Nachgerückten, später Dazugekommenen und Zurückgeholten), bezahlt mit Tag und Zahlart oder „offen“, unten die Summen
  wie oben in den Kennzahlen.
  Gedruckt wird,
  wer einen Platz hat; „Auch Warteliste“ nimmt die Wartenden in einem eigenen Abschnitt dazu. Oben stehen Gemeinde,
  Veranstaltung und Liste, unten Stand und Seitenzahl – auf jeder Seite. Ab sechs Spalten wird quer gedruckt. Die Wahl
  der Spalten merkt sich die Veranstaltung (gespeichert beim Teilen/Herunterladen, wenn ihr sie ändern dürft). Das PDF
  verlässt ChurchTools – nur drucken, was gebraucht wird.

**Excel:** In der Druckliste unter „Datei“ **Excel** wählen – dieselbe Liste mit denselben Spalten wie im PDF. Oder im Bereich
„Anmeldungen“ **⋯ → Als Excel herunterladen**: die Tabelle, wie sie gerade zu sehen ist (Reiter oder Ansicht, Spalten, Filter,
Suche, Sortierung). Die Kopfzeile bleibt beim Scrollen stehen und hat Filterknöpfe. Alter, Anzahlen und Beträge sind Zahlen, Tage
echte Daten; Telefon, Postleitzahl und Anmelde-Nr. bleiben Text mit ihren führenden Nullen. Was jemand ins Formular tippt, wird in
Excel nie zur Formel. Eine Zwischenüberschrift des PDF („Warteliste“, die Zimmerart) steht als Spalte „Abschnitt“, damit Sortieren
und Filtern gehen; Summe, Filter und Stand stehen unter der Tabelle. Die Datei ist ein Stand von jetzt – Änderungen darin kommen
nicht nach ChurchTools zurück. Nach der Veranstaltung bitte löschen.

**Zahlung:** Im Fenster einer Anmeldung markiert ihr sie als **bezahlt** (Zahlart und Tag), setzt das zurück oder
**ändert den Betrag** (z. B. nach Absprache – in der Aufschlüsselung steht dann „Von Hand geändert am …“, und die
Nachprüfung meldet ihn nicht mehr). Bezahlt gilt für die ganze Anmeldung und steht in ChurchTools bei der ersten Person
(„Bezahlt“, „Bezahlt am“, „Zahlart“). Nach jeder Änderung gibt es „Rückgängig“. Die **Zahlarten** legt ihr in den
Einstellungen der Gemeinde fest (vorbelegt: Überweisung, Bar, PayPal); jede Veranstaltung kann einzelne abwählen
(Karte „Bezahlung“).

**Begrenzte Auswahl** (z. B. Zimmer): Je Option „Wie oft buchbar“ (jede Anmeldung belegt eins) und freiwillig
„Für wie viele Personen“ (nur ein Hinweis im Formular). Die Erweiterung zählt die Belegung, sobald jemand mit
Bearbeiten-Recht die Veranstaltung öffnet – erst dann sieht das Formular, was ausgebucht ist. Gäste können die
Anmeldungen selbst nicht lesen. Ausgebuchte Optionen sind im Formular nicht mehr wählbar.

**Mehrere Personen:** Das Formular meldet jede Person einzeln bei ChurchTools an (eine Anmeldung mit mehreren
Personen ohne Familienbeziehung lässt ChurchTools abstürzen – gemessen). Beim Hinzufügen einer Person prüft es die
freien Plätze: Mit Warteliste steht an der Person „Warteliste“, ohne Warteliste lässt sich niemand mehr hinzufügen,
wenn alles vergeben ist. Nach dem Absenden steht je Person, was daraus wurde. Wer zusammen angemeldet wurde,
erkennt ihr in ChurchTools an der gleichen **Anmelde-Nr.** Betrag, „Angemeldet von“ und Aufschlüsselung stehen bei
der ersten Person; der Betrag zählt nur, wer einen Platz bekommen hat – wer auf der Warteliste steht, zahlt erst beim
Nachrücken (die Aufschlüsselung nennt ihn).

**Mails** (A9): Beim Freigeben richtet die Erweiterung in ChurchTools zwei Abläufe (Routinen) ein und schaltet die
Standard-Mail von ChurchTools aus. **Bestätigung** – nach dem Anmelden und beim Nachrücken: Termin, Anmelde-Nr., Betrag
und Bankdaten (nur in der Mail zur ersten Person einer Anmeldung, dort steht der Betrag; ohne Aufschlüsselung – die käme
in einer Zeile an) und der Link zu „Deine Anmeldung“. **Warteliste** – mit dem Platz; bezahlt wird erst beim Nachrücken. Jede Person bekommt ihre eigene Mail an
die Kontakt-Adresse (zwei Kinder = zwei Mails). Absender ist, wer freigibt (wenn Leitung), sonst die erste gewählte
Leitung; Antworten gehen an diese Person. Die Karte „Mails“ im Bereich „Vorbereiten“ zeigt den Stand. Einrichten darf,
wer in ChurchTools das Recht „Routinen verwalten“ hat – fehlt es, wird trotzdem freigegeben, und ChurchTools schickt
seine Standard-Mail (ohne Betrag). Ausnahme: Bestätigt die Leitung jede Anmeldung, geht es nicht ohne das Recht. In ChurchTools heißen die Abläufe „Anmeldungen: Platz“ und „Anmeldungen: Warteliste“ – bitte dort
nicht von Hand ändern; eine eigene Routine an derselben Stelle lässt die Erweiterung stehen.

**Ältere Veranstaltungen** (A9-5): Wer vor A9 freigegeben hat, hat keine Abläufe – ChurchTools schickt seine
Standard-Mail und **löscht die Anmeldungen nie**. Die Karte „Mails“ sagt das und bietet **„Jetzt einrichten“**; die
Startseite zeigt allen in der Gruppe „…: Mails und Löschen einrichten“ (vergangene nur, solange noch jemand angemeldet
ist; ab drei stehen sie zusammen in einer Zeile, ein Klick darauf klappt sie auf; jede Zeile der Startseite ist selbst der Knopf
mit „›“ und einem Etikett, B7). Den Knopf hat, wer Routinen verwalten darf; alle anderen lesen, wer es kann. Die Rückfrage nennt die Veranstaltung und, was sich
ändert: Ab jetzt kommt die Bestätigung mit Betrag, Bankdaten und Link; **die schon Angemeldeten bekommen keine neue
Mail**, für sie gelten aber Erinnerung und Löschdatum. Absender ist, wer einrichtet (wenn Leitung), sonst die erste
Leitung. Ist das Löschdatum schon vorbei und noch jemand da, fragt erst „Sofort löschen?“. Dasselbe gilt für jede
Veranstaltung, deren Abläufe aus sind. Auch beim gewöhnlichen Einrichten holt die Erweiterung jetzt Personen nach, die
vor den Abläufen angemeldet waren – sonst würden sie nie gelöscht (gemessen 05.11.2026). Das geschieht erst, wenn die Veranstaltung
freigegeben ist: Im Entwurf laufen Abläufe nicht, und die nachgeholten Läufe liefen sonst beim Freigeben über die
Bestätigung (gefunden bei der echten Prüfung am 05.11.2026).

**Mails bearbeiten** (A9-2a): „Bearbeiten“ an der Karte „Mails“ öffnet ein Fenster mit den Reitern **Bestätigung**,
**Warteliste** und **Erinnerung** (A9-3b, siehe unten) – je Mail ein eigener Betreff, ein eigener Absatz (z. B. Mitbringliste) und ein eigener Gruß; dazu der
**Absender** aus der Leitung der Veranstaltung. Termin, Betrag, Bankdaten, Link und Kontakt setzt die Erweiterung
selbst ein. „Vorschau“ lässt ChurchTools die Mail mit dem Text im Fenster rechnen – für jemanden, der schon so
angemeldet ist (sonst ohne Betrag, Nr. und Link). Der eigene Text steht in der **Beschreibung** der jeweiligen Routine
in ChurchTools (höchstens 1.000 Zeichen, das Fenster zählt mit). Ändert ihr Termin, Bezahlung, Kontakt, Preise oder
den Namen, schreibt die Erweiterung die Mails beim nächsten Öffnen der Veranstaltung neu – mit eurem Text und Absender.
Eine Kopie („Wie eine frühere Veranstaltung“) übernimmt beim Freigeben den eigenen Text der Vorlage.

**Gestaltung der Mails:** Im selben Fenster wählt ihr unter **„Gestaltung“** eine E-Mail-Vorlage eurer Gemeinde, zum Beispiel mit Logo und
Farben. Sie gilt für alle Mails der Veranstaltung an Gäste: Bestätigung, Warteliste, Erinnerungen und zweite Mail. Mails ans Team gehen
ohne sie raus.

- **Vorlage anlegen:** in ChurchTools unter **Personen → E-Mails → „Vorlagen verwalten“**, als Vorlage der Gemeinde. Persönliche Vorlagen
  bietet die Erweiterung nicht an.
- **Die Stelle für den Text:** In der Vorlage muss `{{body}}` stehen. Dort kommt unser Text hinein. Fehlt es, käme die Mail ohne Text an.
  Solche Vorlagen lassen sich darum nicht wählen.
- **Änderungen an der Vorlage gelten sofort,** auch für Veranstaltungen, die schon laufen.
- **`{{body}}` nicht aus einer benutzten Vorlage entfernen.** Sonst bekommen Gäste Mails ohne unseren Text, also ohne Betrag und Link. Das
  endet erst, wenn jemand die Veranstaltung öffnet, der die Mails bearbeiten und die Vorlagen der Gemeinde benutzen darf. Dann gehen die
  Mails ohne Vorlage raus, und die Karte „Mails“ nennt den Grund.
- **Vorlage gelöscht:** Auch dann nimmt die Erweiterung sie beim nächsten Öffnen von den Mails und sagt es auf der Karte. Eine Vorlage, mit
  der schon eine Mail verschickt wurde, lässt ChurchTools nicht mehr löschen.
- **Recht:** Zum Auswählen braucht ihr in ChurchTools das Recht, E-Mail-Vorlagen der Gemeinde zu benutzen (`use church html templates`).
  Ohne das Recht bleibt eine gewählte Vorlage bestehen, ihr könnt sie nur nicht ändern.
- **Bitte nur hier ändern:** Was ihr in ChurchTools an diesen Mails ändert, ersetzt die Erweiterung beim nächsten Öffnen. Einzige Ausnahme:
  Ist hier noch nichts gewählt, übernimmt sie eine Vorlage, die dort schon an einer der Mails hängt, für alle Mails der Veranstaltung.

**Check-in-Code** (A9-2b): Im Reiter **Bestätigung** schaltet „Check-in-Code (QR) mitschicken“ den Check-in der Gruppe
in ChurchTools ein – und zugleich dessen eigene Mail „Dein Check-in-Code“ aus. Sonst bekäme jede Person zwei Mails, und
beim Einschalten bekämen alle schon Angemeldeten eine. Jede Person bekommt ihren Code als Bild in der Bestätigung; wer
schon angemeldet ist, hat dann auch einen, bekommt ihn aber nicht nachgeschickt. Standard ist aus. Wird der Check-in in
ChurchTools selbst umgeschaltet, zieht die Erweiterung die Mail beim nächsten Öffnen der Veranstaltung nach. Achtung:
Schaltet jemand in ChurchTools bei laufendem Check-in die Mail mit dem Code ein, schickt ChurchTools sie **sofort an
alle** Angemeldeten (echte Prüfung 28.10.2026) – die Erweiterung stellt sie erst beim nächsten Öffnen wieder ab. „Leitung
benachrichtigen“ gibt es bewusst nicht: ChurchTools schickte dabei in keinem Versuch eine Mail (gemessen 26./28.10.2026).

**Erinnerung** (A9-3b): Im Reiter **Erinnerung** des Fensters „Mails“ lassen sich bis zu **drei Erinnerungen** vor dem
Termin einschalten – je 1–30 Tage vorher, als Vorschlag (1, 3, 7, 14 Tage) oder eigene Zahl; beim Einschalten ist „3
Tage“ gewählt. Standard ist aus. Die Erinnerung geht an jede Person mit Platz (nicht an Wartende, je Person eine Mail
wie die Bestätigung) und nennt den Termin **mit Datum**, Ort, Anmelde-Nr. und den Link zu „Deine Anmeldung“ – keine
Bankdaten, denn die Mail weiß nicht, ob schon bezahlt ist. Betreff, eigener Absatz und Gruß gelten für alle
Erinnerungen; sie stehen mit dem Text der Bestätigung in der Beschreibung der Routine „Anmeldungen: Platz“, beide
zusammen höchstens 1.000 Zeichen. Die Tage stehen in den Einstellungen der Veranstaltung (eine Kopie übernimmt sie);
wird der Termin verschoben, ziehen die Tage beim nächsten Öffnen mit. Ohne Termin gibt es keine Erinnerung.
In ChurchTools hängt die Erweiterung je Erinnerung „warten bis“ und eine Mail vor das Löschen. Wer schon angemeldet ist,
bekommt neu eingeschaltete Erinnerungen auch (ohne Mail beim Einrichten). **Ist ein Erinnerungstag schon vorbei**, bekäme
jede spätere Anmeldung die Erinnerung sofort mit der Bestätigung (gemessen) – die Erweiterung lässt darum nur die
**zuletzt fällige** an und schaltet ältere ab. Das geschieht beim Speichern und beim Öffnen der Veranstaltung, nicht von
selbst am Tag; bis jemand sie öffnet, können noch mehrere fällige mitkommen.

**Daten löschen** (A9-3a): Die Karte „Datenschutz“ zeigt die Frist („3 Monate nach dem Ende“, 1–36 Monate) und das
Datum, an dem ChurchTools alle Anmeldungen entfernt – Ende des Termins (ohne Ende: der Beginn) plus Frist. Dafür hängt
die Erweiterung an beide Abläufe „warten bis zum Löschdatum“ und „entfernen“. Wer sich schon vorher angemeldet hatte,
kommt beim Einrichten ohne Mail mit ins Warten. Ohne Termin wird nicht gelöscht. Wird der Termin verschoben oder die
Frist geändert, zieht das Datum mit – beim Speichern im Fenster „Daten löschen“ oder beim nächsten Öffnen der
Veranstaltung. **Liegt das neue Datum heute oder früher, entfernt ChurchTools beim Speichern sofort alle Anmeldungen**
(gemessen): Das Fenster fragt darum vorher („Jetzt 23 Anmeldungen löschen?“), ebenso das Freigeben, und beim bloßen
Öffnen schreibt die Erweiterung so ein Datum nie – die Karte zeigt dann „schon erreicht“. Ist niemand angemeldet, geht
nichts verloren: dann ohne Rückfrage. Das öffentliche Formular nennt Gästen beim Einverständnis denselben Tag. Entfernt wird die Mitgliedschaft; die Antworten
bleiben im Verlauf von ChurchTools, bis die Gruppe gelöscht wird. Archivieren („Löschen“ unter „Verwalten“) schaltet die
Abläufe ab – dann wird nicht mehr gelöscht. Darum geht „Löschen“ mit Anmeldungen erst, wenn ChurchTools sie gelöscht hat
(siehe „Umbenennen, verschieben, löschen“).
Mit dem Löschdatum schließt die Anmeldung spätestens am Tag davor (23:59 Uhr): Die Erweiterung zieht einen fehlenden oder
späteren Anmeldeschluss vor, und im Fenster „Anmeldung“ lässt sich kein späterer speichern. Sonst bekäme, wer sich am
Löschdatum noch anmeldet, die Bestätigung und wäre im selben Augenblick wieder entfernt (echte Prüfung 28.10.2026).

**„Deine Anmeldung“:** Beim Anmelden schreibt das Formular nur den **Schlüssel** der Person in das Feld „Anmelde-Schlüssel“.
Den Link davor baut die Bestätigung selbst – aus der Formular-Adresse in den Einstellungen der Veranstaltung, der Instanz
und der Nummer der Veranstaltung (Sicherheit, 15.12.2026: Felder kann ein Gast per direktem Aufruf frei füllen; stünde
dort der ganze Link, könnte er jedes Ziel in eine Mail der Gemeinde setzen). Das ältere Feld „Link zur Anmeldung“ bleibt
stehen, wird aber nicht mehr geschrieben und in keiner Mail mehr benutzt – Anmeldungen von vorher haben keinen Schlüssel,
ihre Mails kommen ohne den Absatz mit dem Link. Das neue Feld legt die Erweiterung beim Freigeben, beim Speichern der Mails
und beim Öffnen einer eingerichteten Veranstaltung an. Ändert ihr die Formular-Adresse der Gemeinde, kommt sie beim
nächsten **Speichern** in die Veranstaltung, beim nächsten **Öffnen** schreibt der Abgleich die Mails neu. Ohne
Formular-Adresse fehlt der Absatz mit dem Link.

**Standard-Mail von ChurchTools:** Sie ist ab dem Anlegen (auch bei „Wie eine frühere Veranstaltung“) aus – im Entwurf
kann sich ohnehin niemand anmelden. Beim Freigeben richtet die Erweiterung ihre eigenen Mails ein; fehlt das Recht
„Routinen verwalten“, schaltet sie die Standard-Mail wieder an. **Bekannte Grenze:** Die Standard-Mail übernimmt den
„Austreten“-Link aus dem Aufruf des Gasts (`signOutUrlTemplate`) – dort ist das Ziel weiter frei wählbar. Das betrifft
Veranstaltungen, die mit der Standard-Mail laufen: ohne das Recht „Routinen verwalten“ freigegeben, ältere Veranstaltungen
vor „Jetzt einrichten“, und solche mit einem eigenen Ablauf in ChurchTools (die Erweiterung lässt ihn stehen). Abhilfe:
Mails einrichten lassen.
Er führt auf eure Formular-Seite
(`…/#<instanz>/<Nummer>/abmelden/<Schlüssel>`) im Design der Veranstaltung: Dort sieht man, wer angemeldet ist, kann
einzelne Personen **absagen** (mit Rückfrage), sieht die **Bankdaten** (wenn etwas kostet) und an wen man für
Änderungen schreibt – den **Kontakt für Rückfragen** stellt ihr je Veranstaltung im Fenster „Anmeldung“ ein. Angaben
ändern geht dort nicht: Ohne Login gibt ChurchTools sie nicht heraus.

**Die Leitung sagt dort nicht ab (R2-1):** ChurchTools zählt Leiter einer Veranstaltung als „in der Gruppe“ – ein Absagen
nähme sie aus dem Team. Darum schreibt die Erweiterung „Anmeldungen“ die **Personennummern der Leitung** (Mitglieder in einer
Leiter-Rolle; nur Nummern, keine Namen) beim Speichern in die Einstellungen der Veranstaltung – öffentlich lesbar wie die übrigen
Angaben dort. Wer darin steht, bekommt auf „Deine Anmeldung“ statt „Absagen“ den Hinweis „Leitung – hier nicht absagen“ und in
„Anmelden“ das Wort „Leitung“ statt „angemeldet“. Die Nummern gelten **nach einmal Speichern** der Veranstaltung (Freigeben
schreibt sie auch); **neue Leiter erst nach dem nächsten Speichern**, ältere Veranstaltungen ohne Angabe verhalten sich wie
bisher. Antwortet ChurchTools beim Lesen der Mitglieder nicht, bleibt die bisherige Angabe stehen. Vorlagen und Kopien tragen
die Leitung nicht mit.

Jeder Link zu einer Anmeldung lautet dann `https://anmeldung.eure-gemeinde.de/#eure-instanz.church.tools/<Nummer>`
– hinter `#` stehen Instanz und Gruppe. Damit Veranstalter die Adresse bekommen, brauchen sie das Recht, die
Kategorie „Einstellungen der Anmeldungen“ zu **sehen** – das setzt die geführte Einrichtung nach der
Vorschau (nächster Abschnitt).

## Geführt einrichten

Die Grundeinrichtung macht die Erweiterung selbst – **nach einer Vorschau**, nie von allein (ER-6a, 26.12.2026). Du brauchst
dafür in ChurchTools **zwei Rechte**: **„Kategorien erstellen“** bei der Erweiterung „Anmeldungen“ und **„Berechtigungen
verwalten“**. Fehlt dir eines, sagt die Startseite, welches. (Sind die drei Ablagen schon da, genügt „Berechtigungen
verwalten“.)

1. Die Anmeldungen öffnen und auf **Einrichten** tippen.
2. **Wer arbeitet mit den Anmeldungen?** Status und/oder Rollen in Gruppen wählen. Wer die Erweiterung in ChurchTools schon
   sehen darf (z. B. die Leitung der Nachweise), steht darunter und wird mit geprüft.
3. **Welche Teams bieten Veranstaltungen an?** Je Team wählen, welche Rollen Veranstaltungen anlegen, einrichten und freigeben,
   welche die Anmeldungen bearbeiten und in welche Kalender das Team Termine stellt. Nimmst du ein Team dazu, schlägt die App nach
   den Namen vor: Leiter, Co-Leiter und Organisator richten ein, Mitarbeiter bearbeiten. Kalender sind nie vorgewählt. Du kannst
   die Frage überspringen und Teams später ergänzen.
4. **Was bekommen neue Personen?** Status, Standort und Bereich.
5. **Wer darf sich mit eigenem Zugang anmelden?** Welche Status die Seite „Anmelden“ sehen und ob das Anmeldeformular eine
   Einladung zu ChurchTools anbietet. Vorgewählt sind Mitglied, Freund und Interessent, die Einladung nicht. Mehr dazu unter
   „Anmelden und Einladung“ weiter unten.
6. **Das ändert sich in ChurchTools:** Hier steht jede Änderung, **Mehr** zeigt die einzelnen Rechte. Was du nicht möchtest,
   wählst du ab (nur die Ablagen sind nötig). Erst der Knopf darunter speichert.
7. Danach fehlt noch das **Formular für Gäste** (oben) und seine Adresse unter **Einstellungen**.

Lehnt ChurchTools einen Punkt ab (beim Gruppentyp ist mit nur diesen zwei Rechten noch nicht gemessen, ob es reicht), sagt die
App das; dann öffnet jemand mit allen Rechten die Einrichtung. Bricht etwas ab, bleibt stehen, was schon gespeichert ist – „Weiter einrichten“ macht dort weiter. Rechte werden nur
ergänzt, **nie entzogen**; ein zweiter Durchlauf ändert nichts.

**„ChurchTools macht kurz Pause“?** Bei vielen Gruppen stellt die Einrichtung viele Fragen hintereinander, dann bremst ChurchTools für ein
paar Minuten. Die App wartet und macht danach selbst weiter; lass die Seite offen. **„Anhalten“** geht jederzeit: Was einen Haken hat, ist gespeichert.

**Später prüfen:** **Einstellungen → Einrichtung** (nur mit „Berechtigungen verwalten“) prüft Ablagen, Rechte, Teams, Gruppentyp,
Angaben für neue Personen, „Anmelden“, Einladung und das Formular und sagt genau, was wo fehlt. **Beheben …** zeigt wieder erst die Vorschau.
„Nicht prüfbar“ heißt: ChurchTools hat nicht geantwortet oder zeigt dir das nicht – dann ändert die App daran nichts.
Bekommt jemand später „Anmeldungen sehen“, ergänzt die App **nichts mehr von selbst** (bis 26.12.2026 tat sie das still beim
Öffnen): Die Prüfliste zeigt es, „Beheben …“ holt es nach. Bis dahin sieht diese Person die Seite „Noch nicht bereit“ mit dem
Hinweis, an wen sie sich wendet.

### Rechte an der Erweiterung

**Diese Tabelle ist die eine Stelle für die Rechte der drei Ablagen** – ein Test vergleicht sie mit dem, was die Einrichtung
setzt. Alle, die mit den Anmeldungen arbeiten, bekommen dieselben:

| Recht                                               | Einstellungen der Anmeldungen | Vorlagen für Veranstaltungen | Ansichten der Anmeldelisten |
| --------------------------------------------------- | :---------------------------: | :--------------------------: | :-------------------------: |
| Die Erweiterung sehen (`view`) – gilt für die ganze |               ✓               |              ✓               |              ✓              |
| Kategorien sehen (`view custom category`)           |               ✓               |              ✓               |              ✓              |
| Daten in Kategorie sehen (`view custom data`)       |               ✓               |              ✓               |              ✓              |
| Daten in Kategorie erstellen (`create custom data`) |               –               |              ✓               |              ✓              |
| Daten in Kategorie bearbeiten (`edit custom data`)  |               –               |              ✓               |              ✓              |
| Daten in Kategorie löschen (`delete custom data`)   |               –               |              –               |              –              |

In den **Einstellungen** speichern darf, wer dort Daten erstellen und bearbeiten darf – wer die Ablage anlegt, bekommt das von
ChurchTools von selbst; weiteren Admins gebt ihr es von Hand.

### Rechte für die Nachweise

Nur wenn ihr Nachweise nutzt (es gibt in ChurchTools den Gruppentyp „Nachweis“), steht in der Einrichtung auch der Abschnitt
**„Nachweise“**. Wer eine Nachweis-Art anlegt oder speichert, richtet dabei alles für sie ein. Fehlt später etwas, zum Beispiel
nach einem Update oder weil jemand neu „Anmeldungen sehen“ bekommen hat, zeigt es die Prüfliste, und „Beheben …“ holt es nach der
Vorschau nach. Bis 30.12.2026 geschah das still, sobald ein Admin die Erweiterung öffnete.

**Diese Tabelle ist die eine Stelle für diese Rechte** – ein Test vergleicht sie mit dem, was die Einrichtung setzt.
„Vertrauenspersonen“ ist die Rolle „Leiter“ des Gruppentyps „Nachweis“, „Wer einen Nachweis braucht“ die Rolle „Teilnehmer“.
Die Angaben sieht nur die Leitung der jeweiligen Nachweis-Gruppe.

| Wer                          | Recht                                                           | Gilt für                     |
| ---------------------------- | --------------------------------------------------------------- | ---------------------------- |
| Vertrauenspersonen           | Gruppeninfos sehen (`+see group`)                               | Stufe 1                      |
| Vertrauenspersonen           | Gruppenmitglieder sehen (`+see persons`)                        | Stufe 1                      |
| Vertrauenspersonen           | Gruppenmitgliedsfelder sehen (`+see group member fields`)       | Stufe 4                      |
| Vertrauenspersonen           | Gruppenmitgliedsfelder bearbeiten (`+edit group member fields`) | Stufe 4                      |
| Vertrauenspersonen           | Follow-ups durchführen (`+do followup`)                         | die eigene Nachweis-Gruppe   |
| Vertrauenspersonen           | Gruppenmitglieder hinzufügen (`+add person`)                    | die eigene Nachweis-Gruppe   |
| Vertrauenspersonen           | Gruppenmitglieder entfernen (`+remove from group`)              | die eigene Nachweis-Gruppe   |
| Vertrauenspersonen           | Anmeldungen sehen (`view`)                                      | die Erweiterung              |
| Vertrauenspersonen           | Gruppen eines Gruppentyps sehen (`view groups of grouptype`)    | Gruppentyp „Anmeldung“       |
| Vertrauenspersonen           | Kategorien sehen (`view custom category`)                       | „Nachweis-Stand“             |
| Vertrauenspersonen           | Daten in Kategorie sehen (`view custom data`)                   | „Nachweis-Stand“             |
| Vertrauenspersonen           | Daten in Kategorie erstellen (`create custom data`)             | „Nachweis-Stand“             |
| Vertrauenspersonen           | Daten in Kategorie bearbeiten (`edit custom data`)              | „Nachweis-Stand“             |
| Vertrauenspersonen           | Kategorien sehen (`view custom category`)                       | „Nachweis-Angaben“ ihrer Art |
| Vertrauenspersonen           | Daten in Kategorie sehen (`view custom data`)                   | „Nachweis-Angaben“ ihrer Art |
| Vertrauenspersonen           | Daten in Kategorie erstellen (`create custom data`)             | „Nachweis-Angaben“ ihrer Art |
| Vertrauenspersonen           | Daten in Kategorie bearbeiten (`edit custom data`)              | „Nachweis-Angaben“ ihrer Art |
| Vertrauenspersonen           | Daten in Kategorie löschen (`delete custom data`)               | „Nachweis-Angaben“ ihrer Art |
| Wer einen Nachweis braucht   | Gruppeninfos sehen (`+see group`)                               | Stufe 1                      |
| Alle mit „Anmeldungen sehen“ | Kategorien sehen (`view custom category`)                       | „Nachweis-Stand“             |
| Alle mit „Anmeldungen sehen“ | Daten in Kategorie sehen (`view custom data`)                   | „Nachweis-Stand“             |

Im „Nachweis-Stand“ steht je Person nur, bis wann der Nachweis gilt oder dass er fehlt, nie das Ergebnis.

**Wer Berechtigungen verwaltet, aber die Ablagen der Nachweise nicht sieht**, liest dort „nicht prüfbar“. Das hält die übrige
Einrichtung nicht auf, und die App legt nichts doppelt an.

### Rechte je Team

**Diese Tabelle ist die eine Stelle für die Rechte je Team** (ER-6b, 29.12.2026) – auch sie vergleicht ein Test mit dem, was die
Einrichtung setzt. Welche Rolle was bekommt, wählst du im Schritt „Welche Teams bieten Veranstaltungen an?“.

| Recht je Team                                                                   | Richtet ein | Bearbeitet | Gilt                   |
| ------------------------------------------------------------------------------- | :---------: | :--------: | ---------------------- |
| Untergruppen erstellen und kopieren, nur „Anmeldung“ (`+create group`)          |      ✓      |     –      | im Team                |
| Gruppeninfos sehen, Stufe 3 (`+see group`)                                      |      ✓      |     ✓      | in den Veranstaltungen |
| Gruppenmitglieder sehen, Stufe 3 (`+see persons`)                               |      ✓      |     ✓      | in den Veranstaltungen |
| Gruppenmitgliedsfelder sehen, Stufe 3 (`+see group member fields`)              |      ✓      |     ✓      | in den Veranstaltungen |
| Gruppenmitgliedsfelder bearbeiten, Stufe 3 (`+edit group member fields`)        |      ✓      |     ✓      | in den Veranstaltungen |
| Gruppenmitgliedschaften bearbeiten (`+edit basic group memberships`)            |      ✓      |     ✓      | in den Veranstaltungen |
| Gruppenmitglieder hinzufügen (`+add person`)                                    |      ✓      |     ✓      | in den Veranstaltungen |
| Gruppenmitglieder entfernen (`+remove from group`)                              |      ✓      |     ✓      | in den Veranstaltungen |
| Gruppeninfos bearbeiten (`+edit group infos`)                                   |      ✓      |     –      | in den Veranstaltungen |
| Grundeinstellungen bearbeiten (`+edit group basic settings`)                    |      ✓      |     –      | in den Veranstaltungen |
| Gruppenmitgliedsfelder verwalten (`+admin group member fields`)                 |      ✓      |     –      | in den Veranstaltungen |
| Routinen verwalten (`+admin routines`)                                          |      ✓      |     –      | in den Veranstaltungen |
| In den gewählten Kalendern Termine erstellen, bearbeiten etc. (`edit category`) |      ✓      |     –      | überall                |

- **„Eine Ebene von Untergruppen“:** Damit die Rechte in den Veranstaltungen wirken, stellt die App das beim Team ein, falls dort
  noch „keine“ steht. Eine höhere Einstellung bleibt. Stehen beim Team schon andere Rechte für Untergruppen, wirken sie dann auch –
  die Vorschau nennt sie vorher.
- Kann die App diese Einstellung nicht lesen oder setzen (ChurchTools bietet dafür keinen offiziellen Weg), steht sie unter „Das bleibt für
  dich“, alles andere läuft weiter. Von Hand geht es mit Schritt 3 unten.
- Was der Gruppentyp des Teams schon gibt, zählt mit. **Entzogenes** überschreibt die App nie, und sie nimmt nichts weg, auch nicht,
  wenn du ein Team wieder abwählst.
- **Die Erweiterung selbst** sehen diese Rollen nur, wenn sie auch bei „Wer arbeitet mit den Anmeldungen?“ dabei sind.
- Du musst das Team in ChurchTools sehen dürfen, sonst ist es „nicht prüfbar“.

### Anmelden und Einladung

**Diese Tabelle ist die eine Stelle für diese zwei Rechte** (ER-6c, 29.12.2026) – auch sie vergleicht ein Test mit dem, was die
Einrichtung setzt.

| Recht für „Anmelden“ und Einladung                           | Wer bekommt es                      |
| ------------------------------------------------------------ | ----------------------------------- |
| Die Erweiterung „Anmelden“ sehen (`view`)                    | die gewählten Status                |
| Gruppenmitglieder zu ChurchTools einladen (`+invite person`) | Rolle „Leiter“ des Typs „Anmeldung“ |

- **„Anmelden“** ist eine eigene Erweiterung. Ist sie nicht installiert, sagt die Einrichtung das und meldet nichts als fehlend.
- **Die Einladung ist freiwillig** und nie vorgewählt. Einrichten legt die öffentliche Gruppe „Zugang zu ChurchTools“ an, macht dich dort
  zur Leitung, richtet den Ablauf für die Einladung ein und gibt den Leitungen das Recht aus der Tabelle. Die Vorschau sagt das vorher.
  Ist sie einmal eingerichtet, prüft die Prüfliste sie immer mit.
- **Vorher nachsehen, was der Status für neue Personen in ChurchTools sehen darf:** Über die Einladung kann sich jede Person mit einer
  eigenen, bestätigten Adresse einen Zugang mit diesem Status holen.
- **Altersgruppe für Kinder:** Die App prüft nur, ob es in ChurchTools eine Altersgruppe für jüngere Kinder gibt (Beginn höchstens 10,
  Ende unter 18). Ab Werk gibt es nur „11-13“ und ältere. Anlegen musst du sie selbst, in ChurchTools bei den **Stammdaten der Gruppen**, z. B.
  „0-12“ mit den Grenzen 0 und 12. Ohne sie lässt sich eine Veranstaltung unter „Für wen?“ nicht auf Kinder begrenzen.
- **Offene Veranstaltungen einmal speichern:** Die Adresse des Formulars, die Einladung und die Links zu Impressum und Datenschutzerklärung
  stehen in jeder Veranstaltung und kommen erst beim Speichern dorthin. Die Prüfliste nennt unter „Formular für Gäste“ die offenen Veranstaltungen, denen etwas fehlt. Eine kleine
  Änderung genügt.

## In ChurchTools einrichten

Die Erweiterung kann nichts, was die Person in ChurchTools nicht auch selbst dürfte – sie arbeitet mit
deren Sitzung. **Jede Veranstaltung ist eine Untergruppe der Gruppe, die sie anbietet** (z. B.
„Gemeindeessen“ unter dem Team, das es organisiert), von der eigenen Gruppenart **„Anmeldung“**. Damit
regelt ChurchTools selbst, wer was darf:

| Wer im Team                    | Anmeldung anlegen        | Einrichten und freigeben | Termin im Kalender anlegen        | Anmeldungen bearbeiten                                           |
| ------------------------------ | ------------------------ | ------------------------ | --------------------------------- | ---------------------------------------------------------------- |
| Leiter, Co-Leiter, Organisator | ✅ (nur Art „Anmeldung“) | ✅                       | ✅ in den freigegebenen Kalendern | ✅                                                               |
| Mitarbeiter                    | –                        | –                        | –                                 | ✅ „bezahlt“, Warteliste, nachrücken, absagen, von Hand anmelden |

So an der Test-Instanz eingestellt und gemessen (12.10.2026). Admins dürfen ohnehin alles.

**Was Mitarbeiter im Reiter „Anmeldungen“ können** (seit 31.12.2026): als bezahlt markieren, Betrag ändern, nachrücken lassen,
absagen, zurückholen, „Person dazu“ und „Von Hand“. Die App liest dafür die Rechte aus ChurchTools, nicht den Namen der Rolle: Nötig sind
„Gruppenmitglieder sehen“, „Gruppenmitgliedsfelder bearbeiten“ (Stufe 3), „Gruppenmitgliedschaften bearbeiten“, „hinzufügen“ und
„entfernen“. Fehlt eines davon, sieht die Person die Anmeldungen nur an.

Das bleibt bei der Leitung (Leiter, Co-Leiter, Organisator):

- **Einstellungen, Baukasten, Ansichten und Spalten fürs Team, Rundmail.**
- **Die Grenze anheben.** Ist es voll, lesen Mitarbeiter, dass das nur die Leitung kann. Bis dahin kommt niemand dazu.
- **Bei „höchstens … Anmeldungen“ das Formular öffnen oder schließen.** Nach einer Änderung durch Mitarbeiter stellt es sich erst um, wenn
  jemand aus der Leitung die Anmeldungen öffnet. Bis dahin kann das Formular zu lange zu sein oder noch jemanden zu viel annehmen. Steht
  ChurchTools noch auf „voll“, kommt eine Person von Hand zuerst auf die Warteliste. Von dort lassen Mitarbeiter sie nachrücken.
- **Ältere Absagen.** Sie stehen nur im Verlauf von ChurchTools, und den dürfen Mitarbeiter nicht lesen. Direkt nach dem Absagen geht
  „Rückgängig“.

Neue Personen anlegen und fehlende Geburtsdaten nachtragen hängt an eigenen Rechten in ChurchTools, die nicht vom Team kommen. Fehlen sie, sagt es
die App.

### 1. Gruppenart „Anmeldung“ anlegen (einmal je Gemeinde)

Das macht die geführte Einrichtung (oben). Von Hand geht es so:

**Gruppen → Einstellungen → Gruppentypen → Gruppentyp hinzufügen:** Einzahl **Anmeldung**, Mehrzahl
**Anmeldungen**, Kürzel **AN**, Farbe frei, Beschreibung z. B. „Liste der Anmeldungen zu einer
Veranstaltung. Liegt unter dem Team, das sie anbietet.“ – _Leitung muss vorhanden sein_, _In „Neue Person
erstellen“ aufnehmen_ und _Beiträge aktivieren_ **aus**. Rollen: **Teilnehmer** (Standardrolle) und
**Leiter** (legt ChurchTools selbst an). Die Erweiterung findet die Art über den Namen „Anmeldung“.

Veranstaltungen **ohne** Anmeldung brauchen diese Art nicht – sie bleiben Termine (oder Gruppen anderer Art).

**Schritte 2 bis 4 macht die geführte Einrichtung** (Abschnitt „Rechte je Team“). Von Hand geht es so:

### 2. Anlegen erlauben (je Gruppe, die Veranstaltungen anbietet)

Rechteverwaltung → Reiter **„Gruppe“** → Gruppe wählen → **Gruppeninterne Berechtigungen** →
„Personen und Gruppen“ → Zeile **„Untergruppen erstellen und kopieren“**: bei **Leiter, Co-Leiter und
Organisator** nur **„Anmeldung“** auswählen (nicht „Alle“). Mitarbeiter bleiben bei „Keine“.

### 3. Rechte in den Veranstaltungen (je Gruppe)

Dieselbe Seite, ganz unten **„Berechtigung für die Untergruppen“** → _Wie viele Ebenen…_: **Eine Ebene
von Untergruppen** → bei „Personen und Gruppen“:

- **Mitarbeiter:** Gruppeninfos sehen, Gruppenmitglieder sehen, Gruppenmitgliedsfelder sehen,
  Gruppenmitgliedsfelder bearbeiten – jeweils **Stufe 3 (Hoch)** (damit das Team auch z. B. Allergien sieht);
  Gruppenmitgliedschaften bearbeiten, Gruppenmitglieder hinzufügen, Gruppenmitglieder entfernen ✅; alles
  andere **leer**.
- **Organisator** (wie die Leitung): dieselben vier mit Stufe 3, dazu ✅ Gruppeninfos bearbeiten,
  Grundeinstellungen bearbeiten, Gruppenmitgliedsfelder verwalten, Gruppenmitgliedschaften bearbeiten,
  hinzufügen, entfernen, Routinen verwalten.
- Die **Leitung** hat das bei der ECG schon über den Gruppentyp „Dienst“ (orange markiert).

„Grundeinstellungen bearbeiten“ ist in ChurchTools **ein** Schalter für Plätze, Anmeldezeitraum **und**
Status – wer eine Veranstaltung einrichten darf, darf sie also auch freigeben.

**Freigeben macht die Anmeldung für Gäste lesbar:** Die Erweiterung stellt die Gruppe dabei auf „öffentlich“
(`visibility`). Nur so kann das Formular sie ohne Login lesen. In einer öffentlichen Liste taucht sie dadurch
nicht auf – Gäste finden sie über ihren Link, Mitglieder mit Login auch auf der Seite „Anmelden“ (falls eingerichtet).

**Freigeben richtet das Anmelden ein** (A6-2): ChurchTools nimmt eine Anmeldung erst an, wenn die Gruppe eine
**Leitung** hat und feststeht, welchen **Status, Standort und Bereich** neue Personen bekommen. Beim Freigeben
wählt man die Leitung (Leute aus dem Team; wer freigibt, ist vorgewählt) – sie bekommt in dieser Gruppe die Rolle
„Leiter“, sieht die Anmeldungen auch direkt in ChurchTools und ist dort Ansprechpartner. Danach fragt die
Erweiterung ChurchTools wie ein Gast, ob Anmeldungen angenommen werden, und sagt sonst, was fehlt.

**Einstellungen der Gemeinde** (Reiter „Einstellungen“ neben „Start“ – seit B8b ein Reiter statt eines Knopfes neben „Neue Veranstaltung“; für Gruppen-Admins und alle mit „Berechtigungen verwalten“): Status, Standort und Bereich
für neue Personen – einmal für alle Veranstaltungen. Ohne gespeicherte Einstellung gilt der Vorschlag
„Interessent“ und – wenn es nur einen gibt – der einzige Standort und Bereich. Gespeichert im Datenbereich der
Erweiterung (Kategorie „Einstellungen der Anmeldungen“, angelegt von der geführten Einrichtung). Damit Veranstalter die
gespeicherte Wahl beim Freigeben bekommen – und damit sie die Startseite nicht für „noch nicht eingerichtet“ halten –,
brauchen sie in ChurchTools das Recht, diese Kategorie zu **sehen** (Kategorie sehen + Daten sehen, nur Lesen). Das setzt die
geführte Einrichtung nach der Vorschau (Abschnitt „Geführt einrichten“).

**Impressum und Datenschutzerklärung:** Beide Links tragt ihr einmal in den Einstellungen der Gemeinde ein. Sie stehen dann unten
auf dem Anmeldeformular, auf „Deine Anmeldung“ und bei „Anmelden“. Eine Veranstaltung kann eigene Links haben, zum Beispiel ein
Camp mit eigener Internetseite: **Vorbereiten → Mails & Datenschutz → „Links in der Fußzeile“ → Bearbeiten**. Bleibt dort ein
Feld leer, gilt der Link der Gemeinde.

- **Schon vorhandene Veranstaltungen** bekommen neue oder geänderte Links erst, wenn dort einmal gespeichert wird: dieselbe Karte
  öffnen, **Bearbeiten**, **Speichern**. Die Karte sagt, wenn das noch fehlt. Eigene Links der Veranstaltung bleiben dabei
  stehen. Entfernt ihr einen Link in den Einstellungen der Gemeinde, verschwindet er auf demselben Weg.
- **Das Formular neu hochladen:** Ein älteres Formular läuft weiter, zeigt die Links aber nicht.
- Die Erweiterung prüft nur, ob es eine Internet-Adresse ist, nicht, ob die Seite erreichbar ist.

**Wer bei einer Anmeldung Mitglied wird** (Alwin, 14.10.2026, „Variante A“): genau die Personen unter „Wer
nimmt teil?“. Name der Kontaktperson („Angemeldet von“), Telefon, Bemerkungen, Betrag, Aufschlüsselung, Auswahl
und Extras stehen als Felder bei der **ersten** Person; alle bekommen die E-Mail-Adresse der Kontaktperson. Bei
„Nur Kinder“ belegen Eltern so keinen Platz. Ist jemand schon bekannt (Name und Adresse), schickt ChurchTools
eine Mail zum Bestätigen – erst danach gilt die Anmeldung.

Fehlt Schritt 3, zeigt die Startseite bei der Gruppe „Untergruppen für dich nicht freigegeben“ statt die
Veranstaltungen stillschweigend wegzulassen.

**Wer nur Leitung in der Veranstaltung ist, sieht dadurch noch keine Anmeldungen.** Die Rechte dieses Schritts kommen über die
Rolle im **Team** (Mitarbeiter, Organisator, Leitung der Obergruppe). Wer nur beim Freigeben als Leitung der Veranstaltung gewählt
wurde und im Team keine dieser Rollen hat, sieht die Veranstaltung mit **0 Anmeldungen** – die Leiter-Rolle der Gruppenart
„Anmeldung“ bringt „Gruppenmitglieder sehen“ nicht mit (Abnahme L5, 14.12.2026). Umgekehrt gilt beim Einladen (L5): **„Zu
ChurchTools einladen“ hat nur, wer in der Veranstaltung selbst Leitung ist** – Mitarbeiter, die nur über das Team Rechte haben,
sehen den Menüpunkt nicht. Wer einladen soll, gehört also beim Freigeben zur Leitung **und** ins Team.

### 4. Kalender (je Gruppe)

Der Termin kommt immer aus dem Kalender; fehlt er, legt die Erweiterung ihn an – mit dem Link zur
Anmeldung. Dafür: Dieselbe Seite, Kasten **„Globale Berechtigungen durch Gruppenzugehörigkeit“** → in den
Spalten **Leiter, Co-Leiter, Organisator** je auf **„Bearbeiten“** → **Kalender** → **„In einzelnen Kalendern
Termine erstellen, bearbeiten etc. (edit category)“** → die Kalender anhaken, in die dieses Team
Termine stellen darf (nicht „-- Alle --“). Danach steht unter der Spalte „Kalender: edit category (…)“.

Die Erweiterung bietet beim Anlegen genau diese Kalender an. Fehlt das Recht, meldet ChurchTools übrigens
401 statt 403 – die Erweiterung sagt dann, dass ChurchTools es nicht erlaubt, und an wen man sich wendet.

In **vorhandene** Termine trägt die Erweiterung nichts ein (ChurchTools ersetzt einen Termin beim Ändern
ganz – Räume, Dienste oder Bild gingen verloren); dort steht „Link zur Anmeldung kopieren“.

**Termin im Kalender verschoben** (K1): Datum und Ort sind eine Kopie. Öffnet jemand mit Bearbeiten-Recht die
Veranstaltung, liest die Erweiterung den Termin im Kalender nach und übernimmt einen neuen Tag, eine neue Uhrzeit, einen
neuen Ort oder Kalender – Formular, Löschdatum und Erinnerungen ziehen mit. Oben auf der Seite steht dann, was vorher
galt und was jetzt gilt, und dass die Angemeldeten es noch nicht wissen („Rundmail schreiben“ öffnet die Rundmail;
verschickt wird nur, was ihr schreibt). Den Hinweis sieht jede Person einmal („Verstanden“, gemerkt je Gerät). Ist der
Termin im Kalender gelöscht – oder bei einer Serie genau diese Wiederholung verschoben oder abgesagt (ChurchTools macht
daraus einen neuen, fremden Termin) –, bleibt das Datum stehen und die Karte „Termin“ bittet, ihn neu zu wählen.
Antwortet ChurchTools gerade nicht, ändert sich nichts. Hinweis: Im Kalender von ChurchTools ist beim Bearbeiten „Alle
Infos auch per E-Mail zustellen“ schon angehakt.

### 5. Den Menüpunkt sehen

Erweiterung **„Anmeldungen“ sehen** (`view`, Bereich „anmeldungen“ in der Rechteverwaltung) – für alle, die
mitarbeiten (z. B. über den Status oder global über die Gruppen). Am einfachsten über die geführte Einrichtung: Sie setzt dazu
gleich die Rechte an den drei Ablagen (Tabelle oben).

## Preise und Bezahlung

- **Preise** stellt die Leitung auf der Seite der Veranstaltung ein. Gerechnet wird immer in derselben
  Reihenfolge: Grundpreis → Alter → Rabatte und Zuschläge → Extras. Mit **„Probe rechnen“** prüft man an
  einer Beispielfamilie, ob herauskommt, was man erwartet; das Formular rechnet genauso.
- **Preise nach Alter** brauchen das Geburtsdatum (ein Baustein im Formular; bei „Weitere Personen“ mit dem Haken „Für jede weitere Person fragen“). Gezählt wird das Alter am
  ersten Tag der Veranstaltung.
- **Preise ändern** geht auch, wenn es schon Anmeldungen gibt. Wer angemeldet ist, behält seinen Betrag.
- **Bankverbindung:** je Veranstaltung („wie eine frühere“ übernimmt sie). Sie steht im öffentlichen
  Formular und in der Bestätigung, ist also **ohne Anmeldung lesbar**. Bitte nur das Konto der Gemeinde
  eintragen. Im Verwendungszweck wird `[Nachname]` durch den Nachnamen ersetzt.
- **Zahlungsfrist:** entweder **Tage** nach der Anmeldung (0 = keine Frist) oder ein **festes Datum**, zum Beispiel „bis
  01.05.“ für alle. Ein festes Datum geht nur mit Anmeldeschluss und liegt am selben Tag oder danach – sonst bekäme
  jemand bei der Anmeldung ein Datum, das schon vorbei ist. Das Speichern verhindert beides und sagt, warum, auch wenn ihr
  später den Anmeldeschluss verschiebt oder leert. Ändert ihn jemand direkt in ChurchTools, steht der Hinweis an der Karte
  „Bezahlung“. Das Datum steht in der Bestätigung, in „Deine Anmeldung“, in der Mail nach dem Nachrücken und in der
  Zahlungserinnerung. **Wer erst nach dem Datum nachrückt,** liest in der automatischen Bestätigung das Datum und den Satz
  „Ist dieser Tag schon vorbei, überweise bitte gleich.“ – ChurchTools kann dort nicht nach dem Tag unterscheiden; in den
  Mails, die ihr selbst schickt, steht dann nur noch „gleich“. „Deine Anmeldung“ nennt weiter das Datum und bittet danach alle, die
  noch nicht überwiesen haben, es gleich zu tun. Eine Kopie und eine Vorlage übernehmen das
  Datum nicht, dort gilt wieder die übliche Frist von 14 Tagen.

## Formular und Gestaltung

- **Formular** – der Baukasten („Bearbeiten“ an der Karte „Formular“ im Bereich „Vorbereiten“). Hier steht nur der
  Baukasten: oben **eine Zeile** mit „‹ Zurück“, dem Namen, „Formular | Bedingungen“, „Computer | Handy“, „Vorschau“
  und dem Speicherhinweis; Kennzahlen und Reiter der Veranstaltung sind ausgeblendet. In der Mitte steht das Formular
  so, wie Gäste es sehen; rechts die Leiste mit **Bausteine** und **Design**.
  - **Hinzufügen:** einen Baustein an die richtige Stelle ins Formular ziehen oder antippen (er landet unter
    dem gewählten Feld). Die Bausteine stehen als schlanke Zeilen in Gruppen: **Personen** · **Häufig** · **Eigene
    Frage** · **Gestaltung**. Empfohlene Bausteine (Geburtsdatum, Telefon, Adresse …) gibt es je einmal; ist
    einer schon im Formular, steht er unten unter **„Schon im Formular (N)“** (beim Öffnen zugeklappt) – ein Tipp
    springt zur Frage und hebt sie kurz hervor.
  - **Entfernen:** beim Darüberfahren erscheint an jeder Frage ein ✕ (am Handy, sobald die Frage gewählt ist) –
    nicht an Name, E-Mail, Datenschutz und dem Preisbereich. „Rückgängig“ steht danach wie überall in der Meldung.
  - **Bearbeiten:** ein Feld anklicken – Frage, Hilfetext, Antworten und „Pflicht“ stehen direkt im Feld.
    Am gewählten Feld stehen unten Pfeile, Kopieren und Entfernen; am Computer lässt sich jedes Feld auch
    ziehen. **Am Handy wird nicht gezogen** – Feld antippen und mit den Pfeilen verschieben; ein neuer Baustein
    landet unter dem gewählten Feld.
  - **Kopf:** Name und Begrüßungstext direkt anklicken; „Titelbild ändern“ (und entfernen) steht im Bild. Das
    Titelbild ist das Gruppenbild in ChurchTools und öffentlich sichtbar.
  - **Design:** Startpunkt, Farben, Schrift, Logo, Feldstil, Knöpfe … – man sieht es sofort im Formular. Oben
    „Computer/Handy“ und „Vorschau“ (zum Ausprobieren, ohne Bearbeiten).
  - **Woher kommt was?** Ein kleines ⓘ steht dort, wo etwas Pflicht ist oder aus einer Einstellung kommt
    (Name, E-Mail, Name jeder Person, Geburtsdatum, Datenschutz, „Wer nimmt teil?“, „Auswahl und Extras“);
    antippen zeigt den Grund. **„Weitere Personen“** und **„Kinder anmelden“** sind Bausteine in der Leiste
    („Personen“): Höchstens einer steht im Formular, ein zweiter tauscht den ersten, ohne beides meldet sich eine
    Person an (die frühere Auswahl „Wer meldet sich an?“ gibt es nicht mehr; die Karte „Formular“ nennt den
    Baustein). Der Baustein ist ein eigener Kasten: ziehbar zwischen die Anmeldungsfragen – nicht hinter den
    Preis, der aus den Personen darüber rechnet –, mit ✕ zum Herausnehmen. Wählt man den Kasten an, steht darin je
    Personenfrage der Haken **„Für jede weitere Person fragen“** (aus = nur die erste Person wird gefragt). Gibt
    es schon Anmeldungen, lassen sich der Baustein und die Haken nicht mehr ändern; der Grund steht daneben.
    Der **Preis** lässt sich ebenfalls ziehen (nie vor den Kasten). Das **Geburtsdatum** ist ein Baustein wie
    jeder andere: Brauchen es Preise nach Alter, der Geschwister-Rabatt oder „Kinder anmelden“ und fehlt es (oder
    ist es nicht Pflicht, bei „Weitere Personen“ auch: nur für die erste Person), steht beim Preis bzw. bei den
    Kindern ein Hinweis mit dem Knopf „Geburtsdatum hinzufügen“, „als Pflicht“ bzw. „Für weitere Personen
    fragen“ – von selbst ändert sich nichts.
  - **Erziehungsberechtigte und Unterschrift** (empfohlene Bausteine, in der Vorlage „Kinder-Event“ schon drin,
    je einmal je Anmeldung): Bei „Erziehungsberechtigte“ tragen Gäste Name und Telefon ein (eine zweite Person
    freiwillig) und setzen das Häkchen „erziehungsberechtigt und einverstanden“. Die **Unterschrift** zeichnen sie
    mit Finger oder Maus; **am Handy** öffnet ein Tipp die Fläche im Vollbild (quer gehalten wird sie groß). In
    ChurchTools stehen sie bei der ersten angemeldeten Person: „Erziehungsberechtigte“ lesbar, „Unterschrift“
    lesbar als „✓ Erna Muster, 15.10.2026“ und die Striche in der Spalte „Unterschrift (Daten)“ (die man in der
    Liste ausblenden kann). Als Bild zu sehen ist die Unterschrift im Fenster einer Anmeldung (Bereich
    „Anmeldungen“); auf der Druckliste steht sie lesbar („✓ Erna Muster, 15.10.2026“). Ein ChurchTools-Feld fasst höchstens 4.000 Zeichen (gemessen) – eine Unterschrift braucht meist
    einige hundert.
  - **Anrede / Geschlecht** (empfohlener Baustein, je Person): Am Feld wählst du je Veranstaltung die Antworten
    **„Frau / Herr“** (Vorgabe) oder **„weiblich / männlich“**. Beides wird im ChurchTools-Profil unter „Geschlecht“
    gespeichert. Beim Umstellen wechselt die Frage mit („Anrede“ ↔ „Geschlecht“), solange du sie nicht selbst
    geschrieben hast, und die neuen Worte gelten auch für schon eingegangene Anmeldungen. Nutzt du im eigenen Text an
    das Team den Platzhalter `[Anrede]`, ändere ihn dort in `[Geschlecht]`. Das Formular für Gäste muss dafür aktuell
    sein – ein älteres zeigt weiter „Frau / Herr“.
  - **Gespeichert wird von selbst**; oben steht, ob gerade gespeichert wird, und bei einem Fehler „Nochmal“.
    Nach jeder Änderung bietet die Leiste oben „Rückgängig“ an (nicht beim Titelbild).
  - Jedes Feld außer Name, E-Mail und Geburtsdatum wird in ChurchTools eine **Spalte der Mitgliederliste**
    (Sicherheitsstufe 3 – das Team sieht die Antworten). Hat schon jemand geantwortet, wird ein Feld oder
    eine Antwort beim Entfernen nur **ausgeblendet**; die Antworten bleiben, und unter „Ausgeblendet“ lässt
    sich das Feld zurückholen. Überschrift, Hinweistext und Trennlinie sind nur Text, ohne Spalte.
  - Ziehen geht mit der Maus (es öffnet sich eine Lücke, wo der Baustein landet); auf dem Handy Bausteine
    antippen und mit den Pfeilen verschieben. **Meldet sich genau eine Person an** (weder „Weitere Personen“
    noch „Kinder anmelden“ im Formular), lassen sich alle Felder beliebig mischen, auch Preis und Datenschutz: zum Beispiel
    „Bemerkungen“ zwischen „Geburtsdatum“ und „Allergien“. Gäste sehen genau diese Reihenfolge. Nur eine Regel bleibt: Eine
    Frage, von der eine Bedingung abhängt, steht vor der Frage mit der Bedingung. **Setzt du später „Weitere Personen“ oder
    „Kinder anmelden“ ein, ordnen sich die Fragen wieder in Blöcke**; die gemischte Reihenfolge wird nicht gemerkt. **Bei „Weitere Personen“ und „Kinder anmelden“ bleiben die Fragen je Person zusammen**, weil sie
    für jede Person wiederholt werden; der Preis bleibt dort unter den Personen. An dieser Grenze ist der Pfeil grau: Antippen nennt oben den Grund und, wenn es ihn
    gibt, den Ausweg, zum Beispiel stattdessen „Bemerkungen“ unter den Kasten zu setzen.
  - **Reihenfolge beim Aktualisieren** (nur bei gemischten Feldern wichtig): zuerst das Formular auf dem Webspace und „Anmelden“
    aktualisieren, dann „Anmeldungen“. Ein älteres Formular zeigt die Fragen in Blöcken, es geht nichts verloren. Ist
    „Anmeldungen“ noch in einem alten Tab offen und wird dort gespeichert, fällt die gemischte Reihenfolge weg: Tab vorher neu
    laden. Im Login („Anmelden“) und bei „Von Hand“ stehen die Fragen weiterhin in Blöcken.
  - **Fragetyp ändern** (unten im gewählten Feld) geht nur, solange niemand geantwortet hat: ChurchTools kann
    den Typ einer Spalte nicht ändern, die Erweiterung legt dafür eine neue an.
  - **Design:** Eine Vorlage (Klassisch, Foto, Einladung, Bunt, Zweigeteilt, Groß und deutlich) ist nur der
    Startpunkt – sie füllt alle Werte. Danach lässt sich alles einzeln ändern: Aufbau, Kopf, Logo, Hintergrund
    (Farbe, Muster, Titelbild), Farben, Schriften, Abschnitte, Eingabefelder, Knopf, Breite. Ein anderer
    Startpunkt setzt alles wieder auf dessen Werte (Logo, Begrüßung und Breite bleiben). Schriften kommen nur
    vom Gerät selbst – nichts wird von Google geladen. Das Titelbild ändert man direkt im Bild.
  - **Logo:** das Gemeindelogo aus ChurchTools (Einstellungen → Allgemein); die Erweiterung übernimmt es beim
    Öffnen des Baukastens. Ist dort keins hinterlegt, gibt es keins. **Oder ein eigenes:** „Eigenes“ zeigt die
    schon hochgeladenen Logos zur Auswahl, dazu „Neues hochladen“. Weil ChurchTools je Gruppe nur ein Bild kennt
    (das Titelbild), liegt jedes eigene Logo als Bild einer **archivierten Hilfsgruppe** „Logo: …“ unter dem
    Team (Gruppenart „Anmeldung“, Beschreibung „Logo für die Anmeldungen. Bitte nicht löschen …“). In der
    Erweiterung tauchen diese Gruppen nicht als Veranstaltung auf. **Wird so eine Gruppe in ChurchTools
    gelöscht, fehlt das Logo in jedem Formular, das es zeigt.** Entfernen geht in der Leiste nur für
    Gruppen-Admins, mit Warnung; von selbst wird nichts gelöscht (Kopien nutzen dasselbe Logo).
- **Wo die Einstellungen stehen:** in der Beschreibung der Gruppe, unsichtbar unter dem Satz „Diese
  Anmeldung wird mit der Erweiterung **Anmeldungen** verwaltet.“ Wer den Text in ChurchTools ändert,
  schadet nicht: Die Erweiterung stellt die Einstellungen aus ihrer Sicherung wieder her (in den
  Beschreibungen der Felder „Betrag“, „Bezahlt“ …) und behält den neuen Text.

## Einteilung in Gruppen

Für Freizeiten, Lager und Schulungen: Ihr teilt die Angemeldeten in Gruppen ein, zum Beispiel in Kleingruppen, Zimmer oder Teams.

**Anfangen** (Leitung): **Anmeldungen → ⋯ → „Einteilen …“**.

- **Neu anfangen:** der Einteilung einen Namen geben („Kleingruppe“), danach mit **„+ Gruppe“** die Gruppen anlegen, je mit Name und Farbe.
- **Feld übernehmen:** Habt ihr in ChurchTools schon ein Feld dafür, übernehmt ihr es samt Gruppen und Zuordnungen. Aus einem
  Textfeld entsteht dabei eine neue Auswahl. Das alte Feld bleibt, wie es ist.

Danach gibt es neben „Anmeldungen“ den Bereich **„Einteilung“**.

**Einteilen:** links eine oder mehrere Personen antippen, dann die Gruppe. Ohne Auswahl öffnet ein Tipp auf die Gruppe, wer
darin ist; von dort nehmt ihr jemanden heraus oder setzt ihn um. „3 von 7“ heißt: 3 sind darin, bei gleich großen Gruppen wären es
höchstens 7. Mehr geht auch, die Zahl fällt dann auf. Mitarbeiter zählen nicht mit und stehen unter der eigenen Überschrift.

**Mitarbeiter:** Die Leitung der Veranstaltung zählt immer als Mitarbeiter. Sollen andere dazukommen, fragt im Formular danach, zum Beispiel „Ich komme
als …“ mit den Antworten „Teilnehmer“ und „Mitarbeiter“. Unter ⋯ → **„Einstellungen …“** → **„Personen“** wählt ihr die Frage und hakt die Antworten an. Steht beim Anfangen der Einteilung schon
eine Antwort mit dem Wort „Mitarbeiter“ im Formular, ist sie gleich gewählt, außer mehrere Fragen passen. Kommt die Frage erst später dazu, steht sie dort als Vorschlag zum Anhaken. Wer nichts geantwortet hat, ist Teilnehmer. Fragen, die nur einmal je Anmeldung
gestellt werden, stehen bei Familien nicht zur Wahl, weil die Antwort dann nicht für jede Person gilt.

Gibt es Mitarbeiter, schaltet ihr oben zwischen **„Alle“**, **„Teilnehmer“** und **„Mitarbeiter“** um. Das ändert nur die Ansicht, nicht die Einteilung, und jedes Gerät merkt es sich.

**Gruppen nur für Mitarbeiter**, zum Beispiel Küche oder Technik: ⋯ → „Einstellungen …“ → „Gruppen“, dort neben dem Namen „nur Mitarbeiter“ wählen. Sie zählen
bei der Größe der übrigen Gruppen nicht mit. Steht doch ein Teilnehmer darin, heißt es an der Gruppe „1 passt nicht“. Das ist nur ein Hinweis, gesperrt wird nichts.

**Ziehen:** Am Rechner und am iPad lassen sich Personen auch auf eine Gruppe ziehen, am iPad nach kurzem Halten. Sind mehrere ausgewählt,
gehen alle mit. Am Handy wird nur angetippt.

**Gehören zusammen:** Geschwister oder Freunde, die zusammenbleiben sollen, gemeinsam auswählen und unten **„Gehören zusammen“** antippen. Sie
stehen dann in einem blauen Rahmen, und wer eine davon antippt, hat alle ausgewählt. Stehen sie schon in verschiedenen Gruppen, fragt die App, in
welche alle kommen. „Lösen“ hebt es wieder auf, „Nur Ben herausnehmen“ nimmt eine Person heraus. Steht doch jemand woanders, heißt es
an der Person „nicht bei Mia“.

**Suchen und eingrenzen** (⋯): Der Name findet alle, auch wer schon eine Gruppe hat; rechts steht, in welcher. Fragt euer Formular nach der
Anrede, zeigen „Mädchen“ und „Jungen“, wer von den Teilnehmern noch keine Gruppe hat. Für die angehakten Antworten der Mitarbeiter gibt es ebenfalls je einen Knopf.

**Wer nicht dabei ist**, steht als Zahl unter der Liste: „1 abgesagt, 2 angefragt, 3 auf der Warteliste“. Ein Tipp darauf zeigt die Namen der Abgesagten
und der Warteliste. Einteilen lassen sie sich erst, wenn sie einen Platz haben. Absagen sieht nur, wer in ChurchTools den Verlauf der Gruppe sehen darf.

**Drucken** (⋯ → „Drucken …“): entweder alle Gruppen auf einem Blatt oder je Gruppe ein Blatt zum Aushängen. Auf den Blättern stehen nur Veranstaltung,
Gruppen und Namen, kein Alter und keine Antworten. Nachnamen sind abgekürzt („Mia M.“), das lässt sich abschalten, ebenso die Mitarbeiter. Gruppen „nur Mitarbeiter“ fallen dann weg. Gedruckt wird immer der
gespeicherte Stand. Das Fenster macht daraus ein PDF: herunterladen oder teilen und von dort drucken. Wer noch keine Gruppe hat, fehlt auf dem Blatt; das Fenster sagt, wie viele das sind.

**Mehrere Einteilungen**, zum Beispiel Zimmer und Workshops: ⋯ → **„Weitere Einteilung …“** (Leitung). Ab der zweiten ist der Name oben ein Umschalter.
Jede Einteilung hat eigene Gruppen und weiß nichts von der anderen.

**Gespeichert wird erst mit „Speichern“.** Bis dahin geht alles mit „Rückgängig“ oder „Verwerfen“ zurück. Wer die Seite verlässt, wird gefragt.
Am Handy steht die Leiste mit „Speichern“ erst wieder da, wenn niemand mehr ausgewählt ist.
Hat inzwischen jemand anderes dieselbe Person woanders eingeteilt oder anders zusammengelegt, fragt die App, was gelten soll.

**Wer darf was?**

| Aufgabe                                         | Wer                                                                                    |
| ----------------------------------------------- | -------------------------------------------------------------------------------------- |
| Personen einteilen                              | Team mit „Gruppenmitgliedsfelder bearbeiten“, wie bei den Anmeldungen                  |
| Einstellen, wer Mitarbeiter ist                 | wer einteilen darf                                                                     |
| Einteilung anfangen, Gruppen anlegen und ändern | Leitung – dafür braucht es „Gruppenmitgliedsfelder verwalten“ (Schritt 3, Organisator) |

**Keine heiklen Gruppennamen:** Bei einer öffentlichen Veranstaltung lassen sich die Namen der Gruppen von außen abrufen, auch ohne
Zugang zu ChurchTools. Wer in welcher Gruppe ist, sieht man dort nicht. Also lieber „Adler“ als „Schwierige Kinder“.

Die Einteilung steht in ChurchTools als Feld bei jeder Person der Veranstaltung. Löscht ihr dort das Feld, ist auch die Einteilung weg.

## Umbenennen, verschieben, löschen

- **„Verwalten“** im **⋯**-Menü oben rechts auf der Seite einer Veranstaltung: umbenennen, Freigabe zurücknehmen, in ein
  anderes Team verschieben, löschen. Nach jeder Änderung – auch nach dem Speichern eines Fensters – steht
  oben **„Rückgängig“**. Steht der Name im Verwendungszweck, zieht er beim Umbenennen und bei „wie eine
  frühere“ mit; der Titel des Kalendertermins bleibt, wie er ist.
- **Löschen schiebt ins Archiv.** Die Veranstaltung verschwindet aus der Liste, Gäste können sich nicht
  mehr anmelden, die Anmeldungen bleiben. Unter **„Gelöschte Veranstaltungen (Archiv)“** auf der
  Startseite lässt sie sich wiederherstellen (als Entwurf).
- **Mit Anmeldungen erst nach dem Löschdatum** (A9-4): Archivieren schaltet in ChurchTools die Abläufe ab –
  davor archiviert, würden die Anmeldungen nie gelöscht. „Löschen“ ist dann gesperrt und nennt den Tag; wer keine
  weiteren Anmeldungen will, nimmt die Freigabe zurück. Ohne Anmeldungen geht es jederzeit. Ohne Löschdatum (kein
  Termin) geht es mit dem Hinweis, dass ChurchTools dann nichts von selbst löscht. **„Rückgängig“** nach dem Archivieren
  schaltet die Abläufe wieder ein.
- **Nach dem Löschdatum** zeigt die Startseite allen in der Gruppe „…: Anmeldungen gelöscht“ – die Antworten stehen
  noch im Verlauf, weg sind sie erst mit der Gruppe. Wer darf, löscht sie dort gleich **endgültig**; die Leitung legt
  sie **ins Archiv**, dort löscht ein Admin.
- **Endgültig löschen** (nicht umkehrbar, Namen eintippen) geht aus dem Archiv – oder, wenn ChurchTools die
  Anmeldungen schon gelöscht hat, direkt von der Startseite. Das darf in ChurchTools nur ein **Gruppen-Admin**, eine
  Leitung nicht (gemessen 04.11.2026); den Knopf zeigt die Erweiterung nach einem Lösch-Probelauf nur, wer ihn nutzen
  kann. Das Verschieben in ein anderes Team dürfen ebenfalls nur Gruppen-Admins.
- **Wiederherstellen** holt eine Veranstaltung als Entwurf zurück; die Abläufe gehen beim Freigeben wieder an. Ist das
  Löschdatum dann schon vorbei und sind noch Anmeldungen da, fragt das Freigeben vorher – ChurchTools entfernte sie
  sonst im selben Moment.

## Die Seite „Anmelden“ für alle mit Login (Paket L)

**Stand 21.12.2026:** L1–L6 sind in der Test-Instanz abgenommen; die ZIP `anmelden` hängt seit `anmeldung-v1.0.0` am
Release. Was die Gemeinde dafür einmal einrichtet, steht unten in **„Einrichten zum Live-Gang“**.

Neben der Verwaltung gibt es eine **eigene, kleine Erweiterung „Anmelden“** (Kürzel **`anmelden`**, eigener Menüpunkt, eigenes
Recht „sehen“). Sie ist für **alle Gemeindeglieder mit Login** gedacht – die Verwaltung „Anmeldungen“ bleibt beim Team. Der Link zum
öffentlichen Formular bleibt unverändert; „Anmelden“ ist der zweite, freiwillige Weg.

**Stand L1 (nur lesen):** Oben „Für wen?“ – die Personen, die man anmelden darf (das sagt ChurchTools: man selbst, Ehepartner,
Kinder unter 16, Personen mit derselben Mail-Adresse). Darunter alle **offenen Veranstaltungen** der Erweiterung „Anmeldungen“ mit
Datum und Ort und – je Person – dem Etikett „angemeldet“ oder „angefragt“. Ist nichts offen, steht dort: „Gerade ist nichts offen –
über einen Anmelde-Link geht es wie bisher.“ „Passt zu mir“ und Sortieren kamen mit L3 (siehe unten).

**Stand L2 (Anmelden im Fenster):** Jede Zeile hat **Anmelden** (nicht, wenn alle Personen schon `angemeldet` oder `angefragt` sind).
Vergangene Veranstaltungen (Ende bzw. Beginn vor heute, E111) werden nicht gezeigt; ohne Termin bleibt sie stehen. Das Fenster hat
zwei Schritte: **Wer kommt mit?** (die Personen aus ChurchTools zum Anhaken, Bereits-Angemeldete grau mit Etikett, Kontakt aus dem
Profil nur als Anzeige, „einzeln“ erlaubt nur eine Person) und **die Fragen** – `AnmeldeFormular` im Login-Modus (Preise,
Bedingungen, Warteliste, Datenschutz wie beim Link; keine Namensfelder; statt „Weiteres Kind“ der Hinweis „Jemand fehlt?“ mit dem
Link zum öffentlichen Formular, sofern die Adresse lesbar ist). Danach die Ergebnis-Seite.

**Ein Sendeweg (E112):** `shared/anmeldung/sendeSchleife.ts` (`abschickenMit`) schickt für das öffentliche Formular und für
„Anmelden“. Der **Zugang** schaltet um: `anonym` (Schlüssel ohne Angaben, Name und Mail aus dem Formular) oder `login` (Schlüssel mit
`{personId: ich}`, jede Anfrage trägt die `personId` der gewählten Person; je Person eine Anfrage, wie gemessen in L2-0). Im Login
lässt `anmeldungAufbauen` aus: Vor- und Nachname (ChurchTools kennt die Person; ein Überschreiben wäre falsch), das Datenschutz-Feld
des öffentlichen Formulars (stattdessen `privacyForSelf` nur in der Form der angemeldeten Person, oben beide Einwilligungen) und die
Kontakt-Mail für alle (jede Person nimmt ihre eigene aus `signUpPersons[].formData`, sonst die des Profils). Der Spam-Schutz
(Mindestzeit, Honigtopf) und das Einsetzen des Kontaktnamens als Person 1 gelten im Login nicht.

**In der Test-Instanz geklärt (Abnahmen L2/L2b, 11.12.2026):** ChurchTools nimmt `signOutUrlTemplate` und das Link-Feld im Login an
(je Person ein eigener Link „Deine Anmeldung“ in der Mail); der Schlüssel mit `personId` gilt auch für `mailToLeaders` (die Team-Mail
kam); Name und Profil der angemeldeten Personen blieben unverändert; `formData` liefert nur Felder aus dem CT-Formular der Gruppe –
das Geburtsdatum von Kindern gibt ChurchTools der Mutter nicht heraus. **Weiter ungemessen:** ob ein im Fenster eingetragenes
Geburtsdatum das Profil eines Kindes überschreibt.

**Adresse des Formulars für Mitglieder (L2b, E113):** Ein Mitglied ohne Rechte kann die Einstellungen der Gemeinde (Modul
„Anmeldungen“) nicht lesen (gemessen: leer bzw. 403). Darum übernimmt die Erweiterung „Anmeldungen“ die Adresse **beim Speichern in
die Einstellungen der Veranstaltung** (Beschreibung, ohnehin öffentlich); „Anmelden“ liest sie dort – für „Jemand fehlt?“ und den
Link „Deine Anmeldung“ in der Mail. **Alte Veranstaltungen einmal speichern** (irgendeine Änderung genügt), dann haben sie die
Adresse; bis dahin gibt es dort keinen Link und die Abmelde-Seite von ChurchTools. Das **Geburtsdatum** (wenn das Formular danach
fragt) ist im Fenster vorbelegt: die eigene Person aus dem Profil, die anderen aus ChurchTools, wo es es nennt – änderbar.

**Stand L3 („Für wen?“ und Sortieren, E104/E105):** In „Anmeldungen“ gibt es in „Vorbereiten“, Schritt 1, die Karte **„Für wen?“**:
Zielgruppe und Altersgruppen der Veranstaltung, aus den ChurchTools-Stammdaten der Gruppen gewählt (ohne Auswahl: für alle). Sie
stehen an der Gruppe selbst, also auch in der CT-App. **Eine Altersgruppe wie „0-12“ gibt es erst, wenn ein Admin sie einmal in
ChurchTools unter den Stammdaten der Gruppen anlegt** – die Karte weist darauf hin. Speichern darf, wer die Gruppe in ChurchTools
bearbeiten darf; eine Leitung ohne dieses Recht bekommt eine Meldung. „Anmelden“ sortiert danach: Zielgruppe „Männer“/„Frauen“ prüft
das Geschlecht, Altersgruppen das Alter am ersten Tag der Veranstaltung (eine Gruppe genügt); jede andere Zielgruppe gilt für alle.
**Unbekannt passt** – bei Kindern nennt ChurchTools Geschlecht und Geburtstag oft nicht. Passendes steht oben mit „passt für …“, der
Rest zugeklappt unter „Weitere offene Veranstaltungen“; im Fenster ist, wer nicht passt, grau und nicht vorgewählt, aber anhakbar.
_Die Stammdaten liest die Erweiterung aus `/group/targetgroups` und `/group/agegroups` (gemessen 14.12.2026, auch für einfache Mitglieder lesbar); „Männer“/„Frauen“ erkennt die Regel am festen internen Namen `men`/`women`._

**Stand L4 (Einladung zu ChurchTools im öffentlichen Formular, E102/E107/E115/E121):** Wer sich über den Link anmeldet, kann am
Ende, vor „Verbindlich anmelden“, einen **freiwilligen, nicht vorausgewählten Haken** setzen: „Ich möchte mich künftig auch mit einem
Zugang zu ChurchTools anmelden (ab 16 Jahren). Dazu bekomme ich eine Einladung per E-Mail.“ Ohne Haken ändert sich nichts. **Den Haken
gibt es nur ab 16 Jahren:** Fragt das Formular das Geburtsdatum und ist Person 1 (sie ist zugleich der Kontakt) unter 16, fehlt er; ein
schon gesetzter zählt dann nicht. Ohne Geburtsdatum-Frage oder ohne Eingabe bleibt er. Bei „Kinder anmelden“ ist der Kontakt ein
Elternteil – dort gibt es keine Altersprüfung.

- **Einrichten (einmal je Gemeinde, mit „Berechtigungen verwalten“):** Anmeldungen → Reiter **Einstellungen** → Bereich **„Einladung zu
  ChurchTools“** → **Einrichten …**. Das öffnet die Einrichtung mit der gewählten Einladung; gesetzt wird erst **nach der Vorschau** (seit
  ER-6c, vorher sofort beim Klick). Es legt die Gruppe **„Zugang zu ChurchTools“** an – Art „Anmeldung“,
  ohne Obergruppe, öffentlich, nimmt sofort auf, **Bestätigung per E-Mail für alle**, Ablauf mit dem Schritt „Einladung zu
  ChurchTools“, keine Mail an die Leitung – und liest alles nach. Fehlt später etwas („nicht vollständig eingerichtet“, Gruppe
  gelöscht, **ältere Gruppe noch auf „nur schon bekannte Personen bestätigen“**), holt „Einrichten“ es nach. Die Gruppe erscheint nicht
  als Veranstaltung.
- **Die Gruppennummer gilt erst, wenn eine Veranstaltung einmal gespeichert ist (E115):** Das Formular ist anonym und sieht die
  Einstellungen der Gemeinde nicht; die Erweiterung schreibt die Nummer deshalb beim Speichern in die Einstellungen der
  Veranstaltung (wie die Formular-Adresse, E113). **Ältere Veranstaltungen zeigen den Haken erst nach dem nächsten Speichern**
  (irgendeine kleine Änderung genügt). Vorlagen nehmen die Nummer nicht mit.
- **Mit Haken: ein Link statt einer zweiten Anmeldung (E121):** Das Formular liest die Einladungsgruppe (nur mit der Kennung der
  Erweiterung in der Beschreibung geht etwas raus – sonst nichts) und bittet ChurchTools um einen Schlüssel für die Adresse des
  Kontakts. ChurchTools schickt die Mail „Anmeldung zur Gruppe „Zugang zu ChurchTools“ abschließen“ mit einem Link auf **seine eigene
  Seite**; dort schickt die Person ab – kennt ChurchTools die Adresse schon (der Normalfall, die Anmeldung legt die Person an), ist sie
  dort vorgewählt; nur bei einer neuen Adresse trägt sie Vor- und Nachnamen ein (die Adresse steht fest). Erst dann ist sie Mitglied,
  danach folgt die Einladung. Die Ergebnis-Seite sagt: „Für den Zugang zu ChurchTools kommt eine E-Mail mit einem Link. Dort die
  Anmeldung abschließen – danach folgt die Einladung.“ Scheitert das, bleibt die Anmeldung gültig – die Ergebnis-Seite
  sagt es. Der Abschluss auf der Seite von ChurchTools belegt die Einwilligung; die Mitgliedschaft in „Zugang zu ChurchTools“ ist der
  Nachweis (mit Datum), wer austritt, widerruft. _(Eine Gruppe, die noch auf „nur schon bekannte Personen bestätigen“ steht, geht bis
  zum nächsten „Einrichten“ den alten Weg: zweite Anmeldung mit eigener Mail zum Bestätigen für bekannte Personen.)_
- **Die Lücke von E114 ist zu (E121, Sicherheitsprüfung L6):** Mit „Bestätigung für alle“ kann niemand mehr per direktem Aufruf der
  Schnittstelle eine neue Adresse ohne Bestätigung in die Gruppe melden. Wer eine **fremde** Adresse eingibt, löst nur die Mail
  „Anmeldung abschließen“ aus – keine Einladung. Wer sich mit einer **eigenen** Adresse einen Login holen will, muss den Link in der Mail
  öffnen und dort abschließen. Der Hinweis zum **Status für neue Personen** in „Einrichten zum Live-Gang“ (Schritt 2) bleibt: Dieser
  Status soll in ChurchTools nicht mehr sehen als nötig.
- Im Login (Fenster von „Anmelden“) und im Baukasten des Designs gibt es den Haken nicht.

**Stand L5 (Früher Angemeldete einladen, E103/E117–E119):** Wer sich ohne Haken angemeldet hat, kann vom Team einzeln eingeladen
werden – nie als Sammel-Einladung.

- **Etikett „Zugang zu ChurchTools“** an jeder Person im Fenster einer Anmeldung und als Spalte im Reiter „Anmeldungen“ (über „Spalten
  wählen“, filter- und sortierbar): **hat Zugang** (grün), **eingeladen**, **möchte Zugang** (blau; Mitglied der Einladungsgruppe) oder
  **kein Zugang**. Etikett und Spalte gibt es nur bei Veranstaltungen, die die Einladungsgruppe kennen (einmal gespeichert, E119).
  Kann die Leitung die Einladungsgruppe nicht lesen, fehlt nur der Zusatz „möchte Zugang“.
- **⋯ der Person → „Zu ChurchTools einladen“** (im Personenblock des Fensters, neben „Absagen“): Die Rückfrage nennt Name und Adresse
  und sagt, dass sich die Mail **nicht zurückholen** lässt. Danach liest die Erweiterung nach; erst `pending` gilt als „eingeladen“.
  Steht eine Einladung schon aus, heißt der Eintrag „Noch einmal zu ChurchTools einladen“; wer schon einen Zugang hat, bekommt keinen
  Eintrag.
- **Das Recht setzt „Einrichten“ (E117):** Die Leitung darf nur **Personen der eigenen Veranstaltung** einladen – gruppeninternes
  Recht „Gruppenmitglieder zu ChurchTools einladen“ (`+invite person`, authId **10103**) an der Leiter-Rolle der Gruppenart
  „Anmeldung“, nicht das globale Recht „Personen einladen“. „Einrichten“ (siehe L4) ergänzt es nach der Vorschau, entzieht nichts und lässt ein entzogenes Recht entzogen. Den Menüpunkt
  sieht nur, wer **in der Veranstaltung Leitung** ist (siehe den Hinweis bei Schritt 3).
- **Kinder werden nie eingeladen (E118):** Als Kind gilt, wer bei „Kinder anmelden“ angemeldet ist, wer am ersten Tag oder heute
  unter 16 ist, und bei „Weitere Personen“ jede weitere Person ohne bekanntes Alter. Bei „Weitere Personen“ geht die Einladung an die
  **erste Person der Anmeldung** („… (Kontakt) einladen“), wenn sie selbst kein Kind ist und noch dabei ist. Sonst – bei „Kinder
  anmelden“ (der Kontakt ist dort kein Mitglied, ChurchTools antwortet 403), wenn der Kontakt abgesagt hat oder selbst ein Kind ist –
  steht nur ein Hinweis: Die Einladung kommt dann über den Haken im Formular oder durch einen Admin.
- **Alter unbekannt (L6):** Kennt ChurchTools von der Person, die eingeladen würde, weder Alter noch Geburtstag, zeigt die Rückfrage
  zusätzlich „Das Alter von ‹Vorname› ist nicht bekannt. Lade nur ein, wer mindestens 16 Jahre alt ist.“ Eingeladen werden kann
  trotzdem – die Leitung entscheidet.
- **Die Kinder-Regel gilt in der Oberfläche der Erweiterung.** ChurchTools selbst erlaubt der Leitung die Einladung jedes Mitglieds
  der eigenen Veranstaltung (das Recht kennt kein Alter); wer die Schnittstelle direkt aufruft, umgeht die Regel.
- Vorübergehende Fehler melden „unklar“ und ändern das Etikett nicht.

**Einrichten zum Live-Gang (einmal, Admin der Gemeinde – setzt Alwin in ChurchTools selbst):**

1. Release hochladen: `anmeldungen-<Version>.zip` (Kürzel `anmeldungen`) **und** `anmelden-<Version>.zip` (Kürzel **`anmelden`**),
   beide aus demselben Release (siehe „Installieren“). Danach „Anmeldungen“ öffnen und **einmal geführt einrichten** (Abschnitt
   „Geführt einrichten“): Ablagen, Rechte des Teams, Angaben für neue Personen, Gruppentyp, „Anmelden“ und Einladung. Die Schritte 2
   und 4 macht der Assistent nach der Vorschau, die Schritte 3 und 5 **prüft** er nur, 6 und 7 bleiben für dich.
2. Im Assistenten bei **„Wer darf sich mit eigenem Zugang anmelden?“** (von Hand: Recht **„Anmelden“ sehen** in der Rechteverwaltung,
   in der Test-Instanz authId **2100**, je Instanz anders) die Status **Mitglied, Freund und Interessent** wählen
   (E101; wer über das Formular kam, ist Interessent). Ohne das zeigt ChurchTools „Berechtigung „Anmelden“ sehen notwendig“.
   **Dabei nachsehen, was der Status für neue Personen sonst noch darf:** Über die Einladungsgruppe kann sich jeder mit einer eigenen,
   bestätigten Adresse einen Login mit diesem Status holen (siehe L4, E121) – er sollte nichts sehen, was nicht ohnehin öffentlich ist.
3. In den **Stammdaten der Gruppen** die Altersgruppe **„0-12“** anlegen (Grenzen 0 und 12), falls es sie nicht gibt – sonst lässt
   sich „für Kinder unter 13“ in „Für wen?“ nicht wählen (E104).
4. Im selben Schritt des Assistenten die **Einladung zu ChurchTools** wählen (setzt auch das Recht 10103 der Leitung, siehe L5).
5. Offene Veranstaltungen **einmal speichern**, damit sie Formular-Adresse, Einladungsgruppe und die **Leitung** (R2-1, damit „Deine Anmeldung“ sie nicht absagen lässt) kennen (E113/E115).
6. Prüfen, dass Leitungen, die einladen sollen, in der Veranstaltung Leitung **und** im Team sind (Schritt 3).

7. **Nur ECG Donrath, AC-Mitarbeiter-Anmeldung:** Beim echten Formular im Baukasten der Frage zum erweiterten Führungszeugnis den
   **Kurznamen „Führungszeugnis“** geben – sonst steht der ganze Satz in der Team-Mail und als Spaltenkopf (Nutzertest R2-3).

Das öffentliche Formular ist schon hochgeladen (seit 21.12.2026 im Stand v1.0.0, gilt für Test und Live; für v1.1.0 muss es nicht
neu hochgeladen werden): In Live zeigt es
den Haken erst nach Schritt 4 und 5.

**Installieren:** Die ZIP `anmelden-<Version>.zip` hängt am **selben Release** wie die Anmeldungen (Tag `anmeldung-v…`). Hochladen wie
oben beschrieben, aber mit dem **Kürzel `anmelden`**. Das Recht „Anmelden sehen“ vergibt die Gemeinde in ChurchTools an die Status
Mitglied, Freund und Interessent, am einfachsten im Einrichtungsassistenten (Schritt 2 oben).

## Im Betrieb

**Aktualisieren:** Erweiterung(en) und Formular immer **aus demselben Release** und zusammen hochladen (siehe „Installieren“ und „Das
Formular für Gäste“) – ein älteres Formular kennt neue Bausteine nicht. Danach die Seite einmal neu laden; ChurchTools liefert eine
neue ZIP manchmal erst nach einigen Minuten aus.

**Von v1.0.0 auf v1.1.0:** Die App ergänzt Rechte für Einstellungen, Vorlagen und Ansichten **nicht mehr still**. Wer „Berechtigungen
verwalten“ darf, öffnet nach dem Aktualisieren einmal **Einstellungen → Einrichtung**. Steht dort „Es fehlt: …“, holt **Beheben …** es
nach einer Vorschau nach; steht dort „Eingerichtet“, ist nichts zu tun. Dasselbe gilt später, wenn jemand neu „Anmeldungen sehen“
bekommt. Bestehende Rechte bleiben. Das Formular verhält sich in v1.1.0 wie in v1.0.0 – ausnahmsweise muss es nicht neu hochgeladen
werden.

**Lange Fragen:** Eine Frage ohne **Kurzname** steht in Team-Mail, Tabelle und Druckliste in voller Länge. Im Baukasten bekommt jede
lange Frage einen Kurznamen (das Feld schlägt oft selbst einen vor).

**Datenschutz:** Jede Veranstaltung hat ein **Löschdatum** (Schritt 4 „Mails & Datenschutz“). An diesem Tag entfernt ChurchTools die
Anmeldungen selbst; die Antworten stehen dann noch im Verlauf der Gruppe, bis sie **endgültig gelöscht** wird (siehe „Umbenennen,
verschieben, löschen“). Was wo gespeichert ist und wer es lesen kann: [DATENSCHUTZ.md](DATENSCHUTZ.md#anmeldungen-erweiterung).

**Wenn das Formular eine Meldung zeigt:**

| Meldung (gekürzt)                                                                                    | Bedeutung                                                                                        | Was tun                                                                   |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| „Diese Anmeldeseite ist noch nicht eingerichtet“                                                     | `instanzen.json` fehlt auf dem Webspace                                                          | Datei anlegen (siehe „Das Formular für Gäste“)                            |
| „Diese Anmeldung gibt es hier nicht“                                                                 | Der Link zeigt auf eine ChurchTools-Instanz, die nicht in `instanzen.json` steht                 | Link prüfen; ggf. Instanz in die Liste                                    |
| „Diese Anmeldung gibt es nicht“                                                                      | Veranstaltung gelöscht oder Link unvollständig                                                   | Link aus der Erweiterung neu kopieren                                     |
| „Diese Anmeldung ist nicht geöffnet“                                                                 | noch nicht freigegeben oder schon beendet (ChurchTools: 403)                                     | Freigabe und Zeitraum in „Vorbereiten“ prüfen                             |
| „Hier ist kein Anmeldeformular hinterlegt“                                                           | die Gruppe hat keine Einstellungen der Erweiterung                                               | Veranstaltung in der Erweiterung anlegen bzw. einmal speichern            |
| „… ist gerade nicht richtig eingerichtet …“                                                          | Formular und Gruppenfelder in ChurchTools passen nicht zusammen (z. B. Feld gelöscht)            | Veranstaltung öffnen – die Nachprüfung zeigt, was fehlt; einmal speichern |
| „ChurchTools antwortet gerade nicht“                                                                 | vorübergehend (Zeitgrenze, zu viele Anfragen, Störung); die Angaben bleiben stehen               | gleich noch einmal                                                        |
| „Keine Verbindung zu ChurchTools“                                                                    | Netz weg – oder bleibt es dabei: die Formular-Adresse fehlt in ChurchTools als erlaubte Herkunft | Schritt 7 bei „Das Formular für Gäste“ prüfen                             |
| „ChurchTools hat nicht rechtzeitig geantwortet – vielleicht ist die Anmeldung trotzdem angekommen …“ | unklar, ob die Anmeldung ankam                                                                   | erst ins Postfach (Bestätigung) bzw. in die Liste schauen, dann erneut    |
| „… ausgebucht“ / „Inzwischen ist kein Platz mehr frei …“                                             | Plätze oder Anmeldungen voll, keine Warteliste                                                   | Grenze erhöhen oder Warteliste einschalten                                |
| „Dieser Link gilt nicht (mehr)“ (Deine Anmeldung)                                                    | der Link aus der Mail passt zu keiner Anmeldung mehr, z. B. schon abgesagt                       | nichts; bei Bedarf neu anmelden                                           |
| „Leitung – hier nicht absagen“                                                                       | die Person leitet die Veranstaltung (R2-1)                                                       | Leitung in ChurchTools ändern                                             |

Fällt **alles gleichzeitig** aus (Formular, Erweiterung, „Anmelden“), liegt es meist an ChurchTools selbst (Wartung, zu viele
Anfragen) – erst dort nachsehen.

**Ansprechpartner:** Teilnehmende wenden sich an die Kontaktadresse, die unten im Formular steht (je Veranstaltung). Leitungen fragen
den Admin ihrer Gemeinde. Fehler in der Erweiterung oder im Formular gehen an den, der sie betreut – bei der ECG Donrath Alwin
Friesen.

## Für Entwickler

- Code: `anmeldungen/` (Erweiterung), `formular/` (öffentliche Seite), Regeln in `shared/anmeldung/`,
  ChurchTools-Verbindung, Anmeldung und Fehlertexte in `ui/ct/`, Seitenrahmen in `ui/erweiterung/` –
  dieselben wie beim Dienstplaner.
- Ansehen ohne ChurchTools: `npm run dev -w anmeldungen`, dann
  `http://localhost:5176/ccm/anmeldungen/?demo` (`?demo=leer`, `?demo=fehler` für die Sonderfälle).
  Einteilung: `?demo=einteilung#/v/7700/einteilung` (`einteilung-neu`, `einteilung-stoss`, `einteilung-nur`, `einteilung-viele`, `einteilung-zwei`, `einteilung-mitarbeiter`).
  Die Seite „Anmelden“: `npm run dev -w anmelden`, dann `http://localhost:5195/ccm/anmelden/?demo` – mit erfundenen Fragen und
  Preisen, abgeschickt wird ohne Netz.
- Release: Tag `anmeldung-vX.Y.Z` (Workflow `anmeldungen-release.yml`, **nie „latest"** – sonst sähen
  die Musik-Apps einen falschen Update-Hinweis).
- Formular: `npm run dev -w formular` (Port 5177; die Test-Instanz erlaubt `http://localhost:5177`). Am Release
  hängt es als `anmeldungen-formular-v….zip` – jede Gemeinde legt es auf ihren eigenen Webspace.
- **Formular per Skript hochladen (macOS):** Zugangsdaten einmal im Schlüsselbund ablegen (fragt nach dem Passwort, es steht
  nirgends sonst), dann hochladen:

  ```bash
  security add-internet-password -s <FTP-Server> -a <FTP-Benutzer> -r "ftp " -w
  ```

  ```bash
  ANMELDUNG_FTP_SERVER=<FTP-Server> ANMELDUNG_FORMULAR_ADRESSE=https://anmeldung.… ANMELDUNG_CT_INSTANZEN=<instanz>.church.tools npm run formular:hochladen
  ```

  - Instanzen kommagetrennt. Das Skript baut das Formular, schreibt `instanzen.json` und die `.htaccess`, lädt per FTPS erst die
    neuen Dateien und zuletzt `index.html`, prüft Seite und Header im Netz und löscht erst dann alte Dateien. Eine fremde
    `.htaccess` im Ordner bricht ab.
  - Optional: `ANMELDUNG_EINBETTEN` (wo das Formular eingebettet werden darf, z. B.
    `https://eure-gemeinde.de,https://*.eure-gemeinde.de`), `ANMELDUNG_FTP_ORDNER` und `ANMELDUNG_FTP_BENUTZER` – Pflicht, sobald es
    für denselben Server mehrere Schlüsselbund-Einträge gibt.
  - Am besten ein **eigener FTP-Zugang nur für den Ordner der Subdomain**, nicht der der Website. Als FTP-Server den Namen nehmen,
    auf den das Zertifikat des Anbieters lautet (bei Hetzner `wwwNNN.your-server.de`), sonst lehnt die verschlüsselte Verbindung ab.

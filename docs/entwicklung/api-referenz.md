# API des eigenen Backends

> Referenz der Endpunkte, die das Express-Backend dem Client anbietet (ausgelagert aus `CLAUDE.md`).
> ChurchTools-spezifische Schreib-/Lese-Eigenheiten stehen weiterhin in `CLAUDE.md`.
> Stand: 12.10.2026 (v2.34.1).
> Alle `/api/...`-Routen erfordern eine gültige Session – **außer** `health`,
> `site-config` (GET), `update-check` und dem kompletten `auth/`-Router (`login`, `logout`, `me`;
> `me` antwortet ohne Session bewusst mit `{authenticated:false}`).
>
> **503 bei Drosselung (#300):** Antwortet ChurchTools mit **429** („zu viele Anfragen"), wird das zu
> einem **503** mit `Retry-After`-Kopf – bewusst nicht als 429, weil der Client einen 429 als „zu viele
> Anmeldeversuche" deuten würde. Betrifft **alle** ChurchTools-gestützten Endpunkte (Lesen, Schreiben,
> Anmelden, CSRF-Token, Dateien, alte Schnittstelle), weil es in `ctFetch` sitzt (#489).
> `/api/song-usage` liefert 503 zusätzlich **während seiner Sperrfrist**, also auch ohne einen
> ChurchTools-Aufruf.
>
> **504 bei Zeitüberschreitung (#489):** Antwortet ChurchTools nicht innerhalb der Zeitgrenze (15 s; Dateien,
> Uploads und alte Schnittstelle 60 s), kommt **504** „ChurchTools antwortet gerade nicht" – auf allen Wegen,
> auch wenn erst das Lesen der Antwort zu lange dauert. Vorher wurde das außer beim Datei-Download ein
> **500** „Interner Serverfehler".
>
> **401/403-Vertrag (wichtig für den Client):** `ctGet` reicht nur echte **401** als 401 weiter
> („Session abgelaufen"), ein **403** von ChurchTools bleibt **403** – denn jeder 401 löst im Client
> einen Zwangs-Logout aus (#152/#186). `getCsrfToken` mappt eine tote CT-Session dagegen bewusst auf
> **401** (nicht 502), damit auch ein Aussetzer beim Speichern sauber zum Re-Login führt.
>
> 🔴 **Das Session-Cookie heisst seit CT 3.136.2 `ChurchToolsV2_ct_<gemeinde>`** (#381, gemessen
> 03.09.2026); das alte `ChurchTools_ct_<gemeinde>` wird von der Anmeldung aktiv geloescht
> (`Max-Age=0`). `extractSessionCookie` akzeptiert `ChurchTools(V<n>)?_…` mit **nicht-leerem** Wert
> und nimmt bei mehreren Treffern die hoechste Fassungsnummer. Wurde der alte Name allein gesucht,
> schlug **jede** Anmeldung mit `502 Keine Session von ChurchTools erhalten.` fehl.
>
> ⚠️ **Folge davon: bei toter Session kommt kein 401 mehr** (#381):
> `/api/whoami` antwortet mit **200** und `{"id":-1,"lastName":"Anonymous"}`, `/api/permissions/global`
> mit **200** und lauter `false`. Nur `/api/csrftoken` verhält sich noch wie früher. `whoami()` erzeugt
> das 401 deshalb selbst, wenn die Antwort keine Person beschreibt (`id > 0`, gelesen mit `ctId`) –
> sonst hielte die App den Phantom-Nutzer für angemeldet.

## System / Auth / Konfiguration

- `GET  /api/health` → `{status, env}` (öffentlich, für Reverse-Proxy/Monitoring)
- `GET  /api/update-check` → neueste veröffentlichte Version (liest GitHub-Release; für den In-App-Hinweis)
- **Alle schreibenden Aufrufe** (`POST`/`PUT`/`PATCH`/`DELETE` unter `/api`) → **403** „Diese Anfrage kommt nicht aus der App.“, wenn der Browser `Sec-Fetch-Site` mit etwas anderem als `same-origin` schickt (#849) – also von einer anderen Seite, auch derselben Domain. Ohne den Kopf (alte Browser, Werkzeuge) wie bisher.
- `GET  /api/site-config` → öffentlich `{ zeitzone, appName, description, orgName, links, standardAnsicht }` plus leere `musicianGroupIds`/`noteRoles` (`zeitzone` = `ZEITZONE`, nur gelesen – die App rechnet „heute“ und alle Uhrzeiten damit, #847); **angemeldet die vollständige Konfiguration** (die internen Gruppen-/Rollen-IDs gelangen so nicht unauthentifiziert nach außen)
- `PUT  /api/site-config` → Gemeinde-Name/Anmerkungs-Zuweisungen speichern (nur Admin, Zod-validiert) Seit #400 auch `terminArten` –
  `{id, name, suchwort}[]` für den Filter im Tab „Abwesenheiten" (Admin: Einstellungen → Verwaltung →
  „Abwesenheiten: Termin-Arten"); Name/Suchwort getrimmt, Längen aus `SITE_CONFIG_GRENZEN`
  (`@shared/types`, seit v2.25.1 eine Quelle für Formular und Schema – vorher vierfach von Hand),
  IDs eindeutig. Seit 07.10.2026 auch `standardAnsicht` (`'akkorde'` | `'dokument'`, Standard
  `'akkorde'`) – was ein Lied beim ersten Öffnen zeigt; steht auch in der öffentlichen Antwort (das
  Gerät merkt sie sich, sonst fiele sie beim Abmelden zurück). Seit 19.10.2026 auch `liedblattLogo`
  (Ja/Nein, Standard ja) – das App-Logo oben rechts auf dem Liedblatt, im geteilten PDF, im Liederheft
  und in der Editor-Vorschau; nur in der angemeldeten Antwort (ein Liedblatt gibt es erst nach dem Anmelden)

- `POST /api/auth/login` {email, password} → `{authenticated, user}` + setzt signiertes Session-Cookie; holt dabei den persönlichen ChurchTools-Anmelde-Schlüssel (bestes Bemühen) und legt ihn verschlüsselt mit ins Cookie. Falsche Zugangsdaten: 401. Verlangt ChurchTools einen Zwei-Faktor-Schritt (Code nötig oder noch einzurichten): 403 mit Erklärung, keine Sitzung (#1373)
- `POST /api/auth/logout` → Session + ChurchTools-Session beenden (den Anmelde-Schlüssel widerruft er bewusst NICHT).
  Seit #460 merkt sich der Server die Anmeldung (Konto + Login-Zeitpunkt) in `abmeldungen.json` als
  beendet: Eine vorher kopierte App-Sitzung gilt danach nicht mehr und kann sich auch mit dem Schlüssel
  nicht wiederbeleben. Andere Geräte derselben Person bleiben angemeldet.
- `GET  /api/auth/me` → `{authenticated, user?}`; meldet ChurchTools die Sitzung als tot und liegt ein Schlüssel vor, holt der Server still eine neue und setzt das Cookie neu (Login-Zeitpunkt unverändert). Ungültiger Schlüssel → abgemeldet; ChurchTools-Aussetzer → Fehler, Anmeldung bleibt. Der Client ruft diesen Endpunkt nach jedem 401 einmal auf, bevor er abmeldet
- `GET  /api/capabilities` → Rechte des Nutzers (view/edit agenda, view/edit songcategory, canUseGlobalNotes, **canUseCcli** aus `use ccli`) → steuert UI

## Termine / Ablauf

- `GET  /api/services?from=&to=` → `Service[]` (nur mit Setlist; Default-Fenster -7d…+42d; enthält `setlistChanged`-Markierung je Konto). Der Termin-**Untertitel** kommt aus einem 10-Minuten-Memo je Konto+Kalender+Termin (#306) – er war die Hälfte der Dauerlast. Ein Fehler wird bewusst NICHT gemerkt.
- `GET  /api/services/ohne-ablauf?kalender=2,5` → `Service[]` (13.10.2026): Veranstaltungen **ohne** Ablauf ab heute bis +42 Tage aus den genannten Kalendern – seit 05.11.2026 aus dem Filter der Person (vorher `SiteConfig.ablaufAnlegen` samt Suchwort). Höchstens 50 Kalender (sonst 400), gelesen über `songIdsFromQuery`. Leer ohne Kalender. Eigene Abfrage neben `/api/services`, damit Offline-Vorrat, Liederheft und Navigation weiter nur Termine mit Ablauf sehen. Gefragt wird nur bei den passenden Veranstaltungen; „kein Ablauf" heißt ausschließlich 404.
- `GET  /api/ablauf-vorlagen` → `AblaufVorlage[]` (`GET /agendatemplates`, nach Namen sortiert)
- `GET  /api/ablauf-vorlagen/stand` → die Seite „Ablaufvorlagen“ (E10-V3b): `{ gruppen, kalender }` – Vorlagen samt Vorlauf-Anzahl und Tag der letzten Änderung, nach Kalender gruppiert, plus die Kalender (`vorlagenStandAusRohdaten`, `shared/ct/ablaufVorlagenListe.ts`). Frisch, ohne Zwischenspeicher
- `GET  /api/ablauf-vorlagen/:vorlageId` → eine Vorlage samt Punkten (`CtAblaufVorlage`), frisch
- `POST /api/ablauf-vorlagen` {name, kalenderId} → leere Vorlage anlegen, Antwort `{ id }`; der Kern liest nach (sonst 502). Namensregel (leer, > 100 Zeichen) → 400
- `PUT  /api/ablauf-vorlagen/:vorlageId` {name} → umbenennen; die Punkte bleiben. 423, wenn die Vorlage gesperrt ist
- `DELETE /api/ablauf-vorlagen/:vorlageId` → löschen (kein Papierkorb in ChurchTools; „schon weg“ ist kein Fehler)
- **Punkte einer Vorlage:** `PATCH …/ablauf-vorlagen/:vorlageId/agenda/order`, `POST …/agenda/items`, `POST …/agenda/items/wiederherstellen`, `PUT`/`DELETE …/agenda/items/:itemId`, `PUT …/agenda/items/:itemId/vor-beginn` – **derselbe Rumpf und dieselbe Antwort** wie unter `/api/services/:eventId/agenda/…` (derselbe Handler, der Pfad sagt das Ziel, `zielAus`). Das Auge (`…/weglassen`) und `…/abgeschlossen` gibt es nur am Termin. Rechte entscheidet ChurchTools: 403 (`VORLAGE_VERWEIGERT`), 423 (gesperrt), 412 („woanders geändert“) gehen unverändert durch
- `POST /api/services/:eventId/agenda/als-vorlage` {name, kalenderId} → den Ablauf des Termins als **neue Vorlage** speichern (E10-V5), Antwort `{ id }`: ein `POST /agendatemplates` mit allen Punkten (ohne Namen von Personen), der Kern liest nach und zählt nach – stimmt die Zahl nicht, wird die eigene unvollständige Vorlage gelöscht (502). Namensregel → 400, kein Recht → 403 (`VORLAGE_VERWEIGERT`)
- `PUT  /api/ablauf-vorlagen/:vorlageId/aus-termin/:eventId` {gesehen?} → eine **vorhandene Vorlage mit dem Ablauf des Termins ersetzen** (E10-V5): ein `PUT` mit Grenze und allen Punkten, Name und Kalender bleiben; `gesehen` = `meta.modifiedDate`, den der Aufrufer kannte – weicht er ab → 412, gesperrt → 423, nicht vollständig geschrieben → 502 (nichts wird gelöscht)
- `POST /api/services/:eventId/agenda` {kalenderId, quelle: {art:'vorlage', vorlageId} | {art:'kopie', eventId} | {art:'leer'}} → Ablauf anlegen (13.10.2026): `PUT /events/{id}/agenda` mit `?template_id=` bzw. `?event_id=`, Kalender im Rumpf. Liest **vorher** nach (gibt es schon einen → **409**, ohne zu schreiben) und **hinterher** (kein Ablauf da → **502**). Kopie aus sich selbst → 400.
- `GET  /api/services/:eventId/agenda/bestand` → `AblaufBestand` {punkte, geaendert, verbunden: [{id, name, beginn}]} (E6-5b, #691): was die Nachfrage „Neu aufsetzen“ zeigt – die Punkt-IDs, `meta.modifiedDate` und die Termine, die denselben Ablauf teilen (erkannt an den `startTimes`-Schlüsseln; ein leerer geteilter Ablauf ist nicht erkennbar). `beginn` ist Ortszeit der Gemeinde (`YYYY-MM-DDTHH:mm`, `ZEITZONE`). Ein verbundener Termin, der sich nicht lesen lässt, steht mit `name: null` da.
- `PUT  /api/services/:eventId/agenda/neu` {kalenderId (oder `null`), quelle, gesehen: {punkte, geaendert, verbunden}, nurDieser} → einen **bestehenden** Ablauf neu aufsetzen (E6-5b, #691; gemessen E6-5b-0): Vorlage/Kopie per `PUT …/agenda?template_id=`/`?event_id=`, leer per `items: []` – bei geteiltem Ablauf für **alle** Termine; `nurDieser` löst erst die Verbindung (`DELETE …/agenda`) und legt dann einen eigenen an – mit `kalenderId`, sonst dem Kalender des bisherigen Ablaufs (ohne beides → 400 vor dem Lösen); Ersetzen braucht keinen Kalender. Vorher verglichen mit `gesehen` (geändert/weg → **412**, nichts geschrieben), abgeschlossen → **423**, Kopie aus sich selbst oder einem verbundenen Termin → 400; hinterher nachgelesen (falsche Zahl oder alte Punkte übrig → **502**).
- `GET  /api/services/:eventId/setlist` → kompletter Ablauf (`AgendaItem[]`, Lieder mit `chordpro` + `versions[]` + documents[]; geänderte/entfernte Punkte markiert)
- `GET  /api/services/:eventId/setlist/version` → billiger Fingerabdruck (sha256) des Ablaufs für den Live-Abgleich (30-s-Poll, #557; Server-5-s-Memo je Termin und Konto)
- `POST /api/services/:eventId/seen` → aktuellen Ablauf-Stand als „gesehen"-Basislinie merken (steuert den „geändert"-Hinweis, #143/#161)
- `PATCH /api/services/:eventId/agenda/order` → Reihenfolge zurückschreiben (ganze Liste)
- `POST /api/services/:eventId/agenda/items` → Ablaufpunkt anlegen. Seit 30.10.2026 optional: `nachId` (dahinter einfügen, `null` = ganz vorne; fehlt = ans Ende), `vorBeginn`, `weggelassen`, `infos` (Gruppe → Text). Der Punkt wird hinten angelegt, im frisch gelesenen Ablauf gesucht (sonst 502), an die Stelle sortiert und der Vorlauf gerichtet (`anDieStelle` in `shared/ct/schreibKern.ts` – dieselbe Regel wie beim Zurückholen)
- `PUT  /api/services/:eventId/agenda/items/:itemId` → Punkt ändern (Felder gebündelt: `title`, `responsible`, `arrangementId`, `unlink`, `note`, `durationMin` → CT-Sekunden). Gegenüber ChurchTools geht seit #1239 ein **`PATCH …/items/{id}`** mit nur den geänderten Feldern raus (`agendaItemPatchPayload`; das `PUT …/items/{id}` ist dort veraltet und leerte ohne `serviceGroupNotes` die Gruppen-Infos). Gruppen-Infos, Lied und alles Weggelassene bleiben dabei stehen (gemessen 02.12.2026, Termin und Vorlage)
- `DELETE /api/services/:eventId/agenda/items/:itemId` → Punkt löschen; Antwort `{ ok, wiederherstellen }` = Merkzettel für „Rückgängig" (`GeloeschterPunkt`: Felder in CT-Einheiten, `nachId`, `vorBeginn`; `null`, wenn der Punkt schon weg war). War der Punkt Vorlauf, rückt die Grenze `eventStartPosition` um eins nach oben – ChurchTools zieht sie selbst nicht mit (gemessen 12.10.2026)
- `POST /api/services/:eventId/agenda/items/wiederherstellen` {Merkzettel} → „Rückgängig" nach dem Löschen (12.10.2026): legt den Punkt neu an (neue ID), schiebt ihn hinter `nachId` (fehlt der, ans Ende) und stellt den Vorlauf her. Nicht zurück kommt eine in ChurchTools ausgeblendete Uhrzeit (Feld nicht schreibbar)
- `PUT  /api/services/:eventId/agenda/abgeschlossen` {abgeschlossen} → Ablauf in ChurchTools abschließen/öffnen (09.10.2026): `POST /events/{id}/agenda/lock` bzw. `…/unlock` (gemessen; ein `PUT …/agenda` mit `isLocked` wird angenommen, aber nicht übernommen). Der Zustand steht am Termin (`Service.ablaufAbgeschlossen`). Verweigert ChurchTools ein Ändern, sieht der Schreib-Kern am Ablauf nach: abgeschlossen → **423** „Dieser Ablauf ist in ChurchTools abgeschlossen …" statt „Keine Berechtigung".
- `PUT  /api/services/:eventId/agenda/items/:itemId/vor-beginn` {vorBeginn} → Vorlauf vor dem Gottesdienstbeginn (#423): **nur dieser Punkt** wechselt die Seite (seit 30.10.2026) – an: er rückt direkt über „Beginn“, aus: direkt darunter; dafür wird umsortiert und die Grenze `eventStartPosition` um eins versetzt (`vorlaufUmschalten`). Steht er schon an der Grenze, wird nur sie geschrieben
- `GET  /api/services/:eventId/live` → Live weiterklicken im Liedblatt (LK1): `{ darf: false }` oder `{ darf: true, agendaId, tag, zeitzone, betriebsart, liste }`. Kern für Server und Erweiterung: `shared/live/mitschalten.ts`; das Recht folgt derselben Regel wie im Dienstplaner (`darfLiveSteuernMit`)
- `GET  /api/services/:eventId/live/stand?agenda=…` → der Live-Stand aus ChurchTools (`{ ok, stand }` oder `{ ok: false, grund }`); nur abgemeldet ist ein 401
- `POST /api/services/:eventId/live` {ziel, erwartet, offen} → auf den Ablaufpunkt `ziel` schalten (`null` = nicht gestartet). Prüft das Recht und liest den Stand vorher frisch; steht er nicht mehr auf `erwartet`, wird nichts geschrieben. Antwort 200 mit `art` (`geschaltet`, `schon-dort`, `inzwischen`, `zu-frueh`, `punkt-weg`, `darf-nicht`, `fehler`). Ein nicht gespeicherter Live-Verlauf ist kein Fehler, sondern steht in `verlauf`/`offen`: Ein fehlendes Recht an der Ablage meldet ChurchTools als 401 und darf niemanden abmelden
- `GET  /api/agenda-services` → ChurchTools-Dienste (für die Verantwortlich-Chips)

## Lieder

- `GET  /api/song-library` → alle Lieder (Ansicht „Alle Lieder" + Auswahl beim Hinzufügen/Verknüpfen).
  Liefert bewusst den **ChurchTools-Namen**, nicht `{title: …}` aus der Datei: Die Liste lädt keine
  ChordPro-Texte, und sie dafür zu laden hieße, bei jedem Öffnen jede Lieddatei einzeln zu holen
  (#236). Überall sonst gewinnt `{title}` – siehe unten.
- `GET  /api/song-categories` → `[{id, name}]` – die Lied-Kategorien, in denen der Nutzer anlegen
  bzw. ändern darf (#322). **Schon am Recht zugeschnitten:** `edit songcategory` nennt die erlaubten
  Kategorie-IDs, ein Administrator bekommt alle. Die Oberfläche filtert **nicht** noch einmal – zwei
  Filter über dieselbe Regel wären zwei Stellen, die auseinanderlaufen.
  Die **Namen** stammen aus `getMasterData` der alten Schnittstelle (`ctAjax.ts`); einen `/api`-Weg
  für Kategorien gibt es nicht (fünf Pfade geprüft, alle 404). Scheitert der Aufruf, werden sie aus
  den vorhandenen Liedern gebildet – dann fehlen Kategorien, die **kein** Lied benutzt, und eine
  erlaubte ID ohne Namen erscheint als „Kategorie N" (nicht weggelassen: sonst verschweigt die App
  ein Recht). Gemessen mit `server/scripts/probe-songmgmt.ts`.
- `POST /api/songs` `{name, categoryId, author?, ccli?, copyright?, key?, arrangementName?}`
  → **201** `{songId, arrangementId}` – ein neues Lied anlegen (#322).
  Legt **immer auch ein Arrangement** an (`isDefault: true`; ohne das Flag hätte das Lied kein
  Standard-Arrangement – gemessen). In einen Ablauf kommt es nicht mehr hier, sondern über „Neuer
  Eintrag" (`POST …/agenda/items`). Ein mitgeschicktes `eventId` (alte App bis 05.10.2026) wird mit
  **410** und der Bitte, die App neu zu laden, abgelehnt – bevor etwas angelegt wird.
- `GET  /api/song-text-search?q=…` → `SongTextTreffer[]` – **Suche in den Liedtexten** (#322). Baut beim
  ersten Aufruf einen Index über alle Lieder (ein Datei-Download je Lied), danach eine Stunde aus dem
  Speicher; gebündelt (fünf gleichzeitige Suchen = ein Aufbau) und bei einer Drosselung mit Sperrfrist.
  Unter `LIEDTEXT_SUCHE_MIN_ZEICHEN` (3) wird nicht gesucht – die Grenze steht in `@shared/types`, weil
  Client und Server sie beide prüfen. Gemessen: Weder `/api/songs?query=` noch CCLI können das.
  **Treffer nur aus Liedern, die die fragende Person in ChurchTools sieht** (#458): Der Index ist einer
  für alle, gefiltert wird mit ihrer eigenen Liederliste (je Sitzung 5 min gemerkt). Sieht sie Lieder,
  die der Index noch nicht kennt, werden **nur diese** nachgeladen. In einer Sperrfrist nach einer
  Drosselung wird weder gebaut noch nachgeladen – ein älterer Index wird weiter benutzt (#456).
- `GET  /api/songselect/songs/:songNumber/liedtext` → `SongSelectLiedtext` – **CCLIs Liedtext** zu einer
  Nummer (#381), Grundlage der Vorschau vor dem Anlegen. Gemessen am 14.08.2026: Der Aufruf heißt
  `getCCLILyrics` und nimmt `songNumber`; CCLI liefert den Text **strukturiert** (`lyricParts` mit
  „Vers 1", „Chorus 1") und dazu einen **`disclaimer`**, der **angezeigt werden muss**.
  ⚠️ **Nur beim bewussten Öffnen eines Treffers aufrufen, nie beim Durchsehen:** Aufs Download-Kontingent
  zählt er laut CCLI nicht (Liedtexte sind unbegrenzt); ob er in der Nutzungs-Historie erscheint, ist offen
  (siehe `docs/betrieb/songselect-kontingent.md`). Der Client
  speichert je Nummer zwischen (`staleTime: Infinity`).
- `GET  /api/songs/:songId/liedtext-vorschau` → `LiedtextVorschau` (`{chordpro: string | null}`) – das
  **rohe ChordPro des Original-Notenblatts** für die Vorschau (#379). Seit 04.09.2026 der ganze Text
  statt eines gekürzten Anfangs; die **Abschnitte baut der Client** (`shared/lieder/liedtextTeile.ts`) mit dem
  Parser des Blattes – kein zweiter Abschnitts-Parser auf dem Server. **Baut den Suchindex NICHT:** Steht
  er frisch, kommt die Antwort daraus (der Index hält das ChordPro; keine Anfrage an ChurchTools); sonst
  wird **genau dieses eine** Notenblatt geladen. `chordpro: null` heißt „hat keinen Text" – ein gültiger
  Fall, kein Fehler – und ebenso „dieses Lied siehst du in ChurchTools nicht" (#458).
- `GET  /api/songs/:songId/stammdaten` → `LiedStammdatenAnsicht` – Name, Kategorie, Autor, CCLI,
  Copyright eines Liedes (fürs Änderungsformular; die Bibliothek kennt diese Felder nicht).
- `PUT  /api/songs/:songId` `{name?, categoryId?, author?, ccli?, copyright?}` → `LiedStammdatenAnsicht`
  – Stammdaten ändern (#322, Schritt 11). **Nur die geänderten Felder schicken**; ein leerer Text heißt
  „löschen". Der Server macht daraus ein vollständiges `PUT` gegen ChurchTools (lesen–ändern–schreiben,
  `songWritePayload`), weil ChurchTools bei einem Teil-`PUT` die nicht gesendeten Felder leert
  (gemessen). Prüft das Recht an der **alten und der neuen** Kategorie und lehnt eine CCLI-Nummer ab,
  die ein anderes Lied hat (409). `note` wird nicht angenommen – ChurchTools speichert es nicht.
- `DELETE /api/songs/:songId` → `{name}` – Lied samt Arrangements und Dateien löschen. Prüft das Recht
  an seiner Kategorie; gibt den Namen zurück, weil es ihn danach nicht mehr gibt.

  **Zwei Regeln erzwingt der Server, nicht das Formular:** Die Kategorie muss im Recht des Nutzers
  vorkommen (403), und dieselbe **CCLI-Nummer** wird blockiert (409, die Meldung nennt das vorhandene
  Lied). Die Doppel-Erkennung läuft über `getAllSongs`, **nicht** über die Bibliothek – die wirft
  Lieder ohne Arrangement weg, also genau den Rest eines halb gescheiterten Versuchs.

  **Teilfehlschläge sind benannt, nicht verschwiegen:** Scheitert das Arrangement, liegt in
  ChurchTools ein Lied ohne eines – die Meldung sagt das und warnt vor einem zweiten Versuch (er
  legte ein Doppel an). Nichts wird automatisch wiederholt oder zurückgenommen.
  `note` geht bewusst nicht mit – ChurchTools ignoriert das Feld beim Anlegen (gemessen).

- `GET  /api/song-usage` → Nutzungsstatistik je Song als **`{ dates: string[] }`** (vergangene Spieltermine, absteigend, ohne Rückblick-Grenze; 10-min-Cache). Quelle seit v2.32 ist ChurchTools' eigene Statistik (`getSongStatistic` über die alte Schnittstelle, ein Aufruf, `@shared/ct/liedStatistik`) – braucht das Recht `view song statistics`: Der Server prüft es **vor** seinem org-weiten Zwischenspeicher (`capabilities.canViewSongStatistics`) und antwortet ohne mit **403** – so sieht die Statistik nur, wer sie in ChurchTools sehen darf (bei der ECG: die Musiker). Häufigkeit + „zuletzt gespielt" für den gewählten Zeitraum rechnet der **Client** daraus – ohne erneuten Server-Roundtrip; das Datum „zuletzt gesungen“, das seit 30.10.2026 in jeder Liedzeile und oben im Lied-Menü steht, über **alle** Termine (`songFilter.ts`, `zuletzt`). Bei Drosselung **503** (+ `Retry-After`), wenn kein früherer Stand im Speicher liegt; der Client zeigt dann „–" statt einer Null und lässt die Liederliste vollständig (#300).
- `GET  /api/songs/:songId/arrangements` → Arrangements eines Lieds (für „Zu Ablauf hinzufügen") –
  **schmal**: nur ID, Name und Tonart. Die vollständige Sicht liegt bewusst woanders (siehe unten)
- `PUT  /api/songs/:songId/arrangements/:arrangementId/tempo` {tempo} → `{tempo}`; das Tempo aus der
  Kopfzeile des Charts. Läuft seit #396 über `updateArrangement`, also lesen–ändern–schreiben: Ein
  Teil-`PUT` an ChurchTools würde Tonart und Dauer für das ganze Team löschen

**Arrangements verwalten (#396).** Alle Wege prüfen das Recht an der Kategorie **des Liedes** (über
`pruefeKategorie` aus der Liedverwaltung, nicht über eine zweite Fassung davon).

- `GET  /api/song-sources` → die **Liedquellen** (Liederbücher) der Gemeinde als `{id, name, shorty}`.
  Quelle ist die **alte** Schnittstelle (`getMasterData` → `songsource`), wie bei Lied-Kategorien und
  Abwesenheitsgründen; ein `/api/`-Endpunkt existiert nicht (gemessen 20.09.2026: 404). Sie kommt als
  **Objekt**, nach ID geschlüsselt – anders als `songcategory` am selben Endpunkt, das ein Array ist.
  Je Sitzung eine Minute gemerkt
- `GET  /api/songs/:songId/arrangements/verwaltung` → alle Arrangements mit **allen** Feldern
  (`ArrangementAnsicht`: Tonart, Tempo, Takt, Länge in Sekunden, Beschreibung, Quelle,
  Liednummer, `isDefault`, Anzahl Dateien). Eigener Pfad, damit die schmale Liste oben schmal bleibt
- `POST /api/songs/:songId/arrangements` {name, …} → weiteres Arrangement → `ArrangementAnsicht`.
  **Nie als Standard** – das ist ein eigener, sichtbarer Schritt
- `PUT  /api/songs/:songId/arrangements/:arrangementId` {…} → ändern → `ArrangementAnsicht`.
  **Nur die geänderten Felder schicken**; `null` heißt „leeren", ein fehlendes Feld „unverändert".
  Der Server macht daraus lesen–ändern–schreiben, weil ein Teil-`PUT` den Rest löscht.
  Längen und Bereiche kommen aus `ARRANGEMENT_GRENZEN`; **das Tempo ist auf 20–300 begrenzt** – seit
  v2.25.1 derselbe Bereich, den Metronom und Tipp-Tempo kennen (`@shared/tempo`). Vorher galten hier
  1–999, und ein so gespeichertes Tempo verwarf jeder Puls stillschweigend
- `PATCH /api/songs/:songId/arrangements/:arrangementId/default` → zum Standard machen → die **ganze**
  Liste (der Wechsel betrifft immer zwei Einträge). **Dieser Weg und kein anderer:**
  `PUT {isDefault: true}` antwortet 200 und ändert nichts, `POST …/default` und `PATCH` auf das
  Arrangement selbst antworten 405, `PUT /api/songs/:id {defaultArrangementId}` antwortet 400 (alles
  gemessen). Der Server sieht danach nach, ob es wirklich gewirkt hat
- `DELETE /api/songs/:songId/arrangements/:arrangementId` → `{name}`. **409** beim letzten Arrangement
  (ein Lied ohne wäre unbrauchbar) und beim Standard, solange es andere gibt

  **Quelle und Liednummer gehören zusammen:** ChurchTools speichert `sourceReference` nur mit
  gültiger `sourceId` und wirft sie sonst stillschweigend weg (200, danach `null`). Unbekannte
  Quellen-IDs verwirft es ebenso. Beides wird deshalb **400** mit einer Erklärung, und wer die
  Quelle entfernt, verliert die Nummer mit – die Regel steht einmal in `arrangementPayload.ts`.
  `note` ist ChurchTools' alter Name für `description`, **dasselbe Feld**; geschrieben wird nur
  `description`

- `GET  /api/songs/:songId/chart` → Chart eines einzelnen Lieds (aus „Alle Lieder")
- `POST /api/songs/:songId/versions` {arrangementId, name, text} → neue benannte Version → `SongVersion`.
  Seit #398 trägt jede `SongVersion` ein `writtenKey`: die Tonart aus ihrer eigenen `{key: …}`-Zeile,
  `null` ohne eine – dann gilt `originalKey`. Der Client rechnet den Anzeige-Versatz von dieser
  Tonart aus (`notierteTonart` in `songVersions.ts`, die eine Stelle dafür)
- `PUT  /api/songs/:songId/versions/:versionKey` {arrangementId, text?, name?} → Version aktualisieren/umbenennen
- `DELETE /api/songs/:songId/versions/:versionKey` {arrangementId} → Version löschen (Original bleibt)
- `GET  /api/songs/:songId/files/:fileId` → PDF/Bild aus ChurchTools durchreichen (Content-Type-Whitelist; Viewer)
- `GET  /api/songs/:songId/arrangements/:arrangementId/files` → **alle** Dateien des Arrangements als
  `ArrangementFileEntry[]` (flach: ChordPro, Versionen, PDF/Bild und alles andere; `size` kann `null`
  sein, wenn ChurchTools sie nicht mitliefert) (#321)
- `POST /api/songs/:songId/arrangements/:arrangementId/files?name=<Dateiname>` → Datei anhängen →
  frische Liste. **Roher Rumpf, kein Multipart:** die Datei unverändert als Body, Art über
  `Content-Type`, Name über `?name=`. Grenze `MAX_FILE_BYTES` (50 MB) wie beim Lesen. Ein leerer
  Rumpf ist **400**, nicht eine 0-Byte-Datei (#321)
- `GET  /api/songselect/search?title=…` → CCLI-SongSelect nach Titel durchsuchen → Treffer mit
  Titel, Autoren, Nummer, Tonart und je Format `hasLyrics`/`hasChordPro`/`hasChordSheet`
  (**vorhanden UND lizenziert**). Zusätzlich `gesamt` (= Zahl der geholten Treffer) und `vollstaendig`:
  Gegenüber ChurchTools geht seit #1239 `GET /api/ccli/songs?query=…&limit=100&page=n` raus, bis zu **3
  Seiten** (300 Treffer), solange eine Seite voll ist. „gemeinfrei" gibt es nicht mehr (#322, #1239)
- `GET  /api/songselect/songs/:songNumber` → ein Lied per CCLI-Nummer, zusätzlich mit `copyright`
  (fürs Anlegen-Formular); gegenüber ChurchTools `GET /api/ccli/songs/{nr}` (#322, #1239). Fehlt dort das
  Recht „use ccli", antwortet ChurchTools 401 – wir melden **403** (keine Abmeldung), 401 nur bei wirklich
  abgelaufener Sitzung, 503 bei unklarem Zustand
- `POST /api/songs/:songId/arrangements/:arrangementId/songselect/chordpro` {songNumber, art?} → holt das
  Notenblatt bei CCLI **in der Tonart des Arrangements** und legt es ab → frische Dateiliste.
  Ersetzt ein vorhandenes Original-ChordPro (erst hochladen, dann das alte löschen). Seit #1239 über
  `POST /api/songs/{id}/arrangements/{id}/files/ccli` bei ChurchTools: Das legt die Datei selbst an, die App liest nach,
  schreibt das Notenblatt und räumt bei einem Fehler nur diese eine Datei auf. Vorab (ohne Abruf): `songNumber` muss die am
  Lied gespeicherte CCLI-Nummer sein (sonst **409**), die Tonart eine, die SongSelect kennt (sonst **400**).
  `art` (`chordPro`, Standard, oder `liedtext`, #1262): `liedtext` holt über `files/ccli {type: 'lyrics'}` den Liedtext, wandelt ihn in ein
  Notenblatt ohne Akkorde um (mit Lizenzhinweis) und löscht danach die dabei angelegten `.txt`/`.sng`; keine Tonart nötig. Welche Art
  passt, entscheidet der Client an den Format-Flags von SongSelect (`hasChordPro`/`hasLyrics`), nie der Server. Nur der
  **Liedtext** läuft noch über die **alte** ChurchTools-Schnittstelle (`index.php?q=churchservice/ajax`), gekapselt in `ctAjax.ts`
  (die einzige Stelle, die sie kennt) – Einzelheiten in [`churchtools-songselect.md`](./churchtools-songselect.md)
- `POST /api/songs/:songId/arrangements/:arrangementId/songselect/chordsheet` {songNumber, key, columns} → holt das
  **Akkordblatt (PDF)** bei CCLI **zusätzlich** ins Arrangement (#1223) → frische Dateiliste. `key` nur eine Tonart aus der Liste
  von `files/ccli` (`B` = H), `columns` `1` oder `2`. Nichts wird ersetzt oder gelöscht. Vorab (ohne Abruf): CCLI-Nummer wie oben
  (**409**); gibt es die Datei mit dem Namen `<Titel> - <Tonart>.pdf` (zweispaltig `… (zweispaltig).pdf`) schon: **409**. Zweispaltig
  wird die neue Datei (bei ChurchTools gleich benannt wie die einspaltige) umbenannt. Fehler von ChurchTools tragen ihren Status
  (403 nicht lizenziert/Recht fehlt, 404, 409 „CCLI neu verbinden", 422 keine CCLI-Nummer, 502 SongSelect antwortet nicht)
- `PUT /api/songs/:songId/arrangements/:arrangementId/chordpro` {text} → schreibt das **Original**-
  Notenblatt aus eigenem Text (der Editor nach dem Anlegen, 04.09.2026) → frische Dateiliste. Dieselbe
  Stelle wie der SongSelect-Import (`originalNotenblattSchreiben`): pro Arrangement genau ein Original,
  erst hochladen, dann das alte löschen, die `(App)`-Versionen bleiben. `text` getrimmt, 1–200 000
  Zeichen; das Arrangement muss zu **diesem Lied** gehören (sonst 404).
- `DELETE /api/songs/:songId/files/:fileId` → Datei löschen. Die Datei muss zu **diesem Lied**
  gehören (sonst 404) – ohne diese Prüfung wäre der Weg ein „lösche beliebige Datei", denn
  ChurchTools prüft nur das Bearbeiten-Recht, nicht welche Datei gemeint war (#321, vgl. #199)

**Kopfangaben eines Lieds – die Datei hat das letzte Wort (#236).** Überall, wo ein Lied als
`SetlistSong` geliefert wird (`/setlist`, `/songs/:songId/chart`), gewinnen die ChordPro-Angaben der
Datei über das, was ChurchTools am Lied/Arrangement hinterlegt hat: `{title}` → `title`,
`{artist}` → `author`, `{key}` → `originalKey`, `{time}` → `timeSig`. Ein **leerer** Wert
(`{title: }`) gilt als nicht gesetzt und ersetzt den ChurchTools-Wert nicht. Abgeleitet wird aus dem
Original (bzw. der ersten Version, falls kein Original existiert); welche Überschrift auf dem
gerenderten Blatt steht, entscheidet zusätzlich der **angezeigte** Text – siehe `chartHead()` im
Client, damit eine Version mit eigener Überschrift auch ihre eigene trägt.

**Seit dem Lied-Editor L4 (23.10.2026)** wandern `{title}`, `{artist}`, `{ccli}`, `{copyright}`, `{tempo}`, `{time}`
beim Speichern im Editor und beim SongSelect-Import nach ChurchTools und verlassen die Datei (`shared/ct/liedinfo.ts`)
– danach gilt also ChurchTools. Die Regel oben bleibt für Lieder, die nie im neuen Editor gespeichert wurden.
`{key}` bleibt immer in der Datei (notierte Tonart, #398).

**Links am Arrangement.** `SetlistSong.links` (`{dienst, name, url}`, `dienst` = `spotify` | `appleMusic` |
`youtube` | `link`) sind die externen Links des benutzten Arrangements aus ChurchTools, Regel in
`shared/ct/arrangementLinks.ts`. Nur `http(s)`; das Feld fehlt, wenn es keine gibt.

## Anmerkungen / Einstellungen (pro Konto, in den Personen-Dateien in ChurchTools)

Seit der Ablage in ChurchTools (09.10.2026) liest und schreibt der Server diese Endpunkte über
`services/kontoAblage.ts` in die Personen-Dateien der Person (`@shared/ct/personenAblage`) – dieselben,
die die Erweiterung nutzt. Bis der Umzug eines Kontos fertig ist, ergänzt er Lesezugriffe um den
Altbestand vom Daten-Volume (ChurchTools gewinnt). Die früheren Konto-Obergrenzen (#139, 413) sind
mit den Volume-Schreibfunktionen entfallen (12.10.2026); je Anfrage begrenzt weiter das Zod-Schema.

- `GET  /api/annotations?songs=` / `PUT /api/annotations/:key` / `DELETE …/:key` → Anmerkungen+Zoom pro Konto (Feld-Merge strokes/texts/zoom; `zoom` = `{x, y, scale, fx?, fy?}` – `fx`/`fy` seit #420: die Stelle auf dem Blatt in der Mitte, Anteile 0–1; key `song<id>_v<ver>_<seite>[_lyr][_d<class>]`)
- `GET  /api/settings?songs=` / `PUT /api/settings` → Lied-Einstellungen pro Konto (Schlüssel-Wert, Merge)

## Team-Notizen (geteilte Anmerkungen, PCO-Modell)

Ob jemand teilt, steht in seiner eigenen Daten-Datei in ChurchTools. Gefunden wird man über das
Verzeichnis der Erweiterung (Modul `ERWEITERUNG_KUERZEL`, Kategorie `musikapp-teilen`) und die Liste
`sharing.json` auf dem Volume – gelesen als eines, geschrieben in beide (`services/ctTeilenServer.ts`).
Seit #554 nennt ein Eintrag im Verzeichnis auch die Lieder mit Anmerkungen (`lieder`, nachgeführt nach jedem
Speichern, `liederMelden`): `sharers` liest nur die Dateien derer, die zu den gefragten Liedern etwas haben
(und Einträge ohne `lieder` wie bisher).

- `GET/PUT /api/annotations/sharing` → eigenen Teilen-Schalter lesen/setzen
- `GET  /api/annotations/sharers?songs=` → wer teilt für die gefragten Lieder geteilte Anmerkungen: je Person `{id, name, songs}`. War eine Ablage vorübergehend nicht zu lesen: `{id, name: '', songs: [], unlesbar: [Lied-IDs]}` (leeres `songs`, damit ältere App-Stände den Eintrag übersehen)
- `GET  /api/annotations/of/:personId` → geteilte Anmerkungen einer Person (schreibgeschützt ansehen): je Seite `{strokes, texts}`, dazu `strichLage`, wenn die Striche eine haben (OSN N7d-2, optional – fehlt bei Daten von vor N7)
- `GET  /api/settings/of/:personId` → Ansicht-Einstellungen dieser Person (damit man in DEREN Darstellung schaut)

## Verfügbarkeit / Abwesenheiten (#177 – eigenes Konto, Nutzer-Cookie)

- `GET  /api/absences?from=&to=` → eigene Abwesenheiten (Standard: heute bis in einem Jahr); `vonApp: true` = Marker-Eintrag der App/des Syncs; `startTime`/`endTime` = Zeitfenster als ISO-Zeitpunkt, `null` = ganztägig (seit 22.09.2026)
- `POST /api/absences` `{startDate, endDate, startTime?, endTime?, comment?, reasonId?}` → legt eine ChurchTools-Abwesenheit mit Marker `[Musikteam] …` an; **201** neu, **200** wenn derselbe Zeitraum **samt Zeitfenster** schon stand (kein Doppel – zwei Termine am selben Tag mit verschiedenen Fenstern sind zwei Einträge); 400 bei Ende vor Anfang / > 1 Jahr / halbem Zeitfenster / Uhrzeit an einem anderen Tag (verglichen in der Zeitzone der Gemeinde, `ZEITZONE`). Zeiten als ISO-Zeitpunkt, `Z` oder Offset. Mit Zeitfenster ist der Endtag der Tag von `endTime` (ein Termin von 23 bis 1 Uhr endet am Folgetag), und an ChurchTools gehen die Tage als Zeitpunkte – seit dem 24.09.2026 lehnt ChurchTools reine Tage neben einer Uhrzeit ab
- `PUT  /api/absences/:id` `{startDate, endDate, startTime?, endTime?, comment?, reasonId?}` → ändert einen eigenen Eintrag; ohne `reasonId` bleibt der Grund, den er hatte, ohne Zeiten bleibt das Zeitfenster, **solange die Tage gleich bleiben** (wandern sie, wird der Eintrag ganztägig), und ein Eintrag ohne Marker bekommt auch keinen (sonst würde der Excel-Sync ihn für seinen halten). ChurchTools kann Abwesenheiten nicht ändern: Der Server legt **erst neu an, dann löscht er den alten** (andersherum wäre nach einem Fehlschlag alles weg). **404** bei unbekannter oder fremder ID, **409** wenn ein ANDERER eigener Eintrag denselben Zeitraum belegt, **502** wenn das Aufräumen scheiterte (der neue Eintrag steht dann schon)
- `DELETE /api/absences/:id` → jeden eigenen Eintrag, auch einen direkt in ChurchTools angelegten (seit 05.09.2026 – die Rückfrage stellt die Oberfläche); 404 unbekannt
- `GET  /api/absences/events?to=` → kommende Termine `{id, name, date, startDate, endDate}` von heute bis `to` (`YYYY-MM-DD`; Standard ein halbes Jahr, höchstens ein Jahr → sonst 400). `endDate` braucht die App für das Zeitfenster eines Hakens; fehlt es in ChurchTools, steht dort der Start. Bis 19.09.2026 zählte der Parameter Wochen (`weeks=`), passend zum Wochenstreifen; die Monatsansicht nennt jetzt einen Tag.

- `GET  /api/absences/reasons` → Abwesenheitsgründe der Gemeinde (`{id, name, standard}`), Namen schon lesbar. **Quelle ist die alte Schnittstelle** (`getMasterData` → `absent_reason`) – die `/api/`-Welt hat dafür keinen Endpunkt (gemessen 05.09.2026: 404). `standard` markiert `CHURCHTOOLS_ABSENCE_REASON_ID`; die Reihenfolge kommt von ChurchTools (`sortkey`), „der erste" ist also NICHT der Standard
- Die Personen-ID kommt **immer** aus der Sitzung; Grund = `CHURCHTOOLS_ABSENCE_REASON_ID` (Standard 1). Kein Excel-Bezug – der Sync ist ein eigener Dienst.

## Admin (nur mit Admin-Recht)

- `GET  /api/kalender` → ChurchTools-Kalender, die die Person sehen darf – Namen für den Filter der Terminliste (13.10.2026; seit 05.11.2026 für alle Angemeldeten, vorher nur Admin)
- `GET  /api/groups` → ChurchTools-Gruppen (Dropdown „Gruppen-Zuweisung" für Team-Notizen)
- `GET  /api/groups/:id/roles` → Rollen einer Gruppe (Rollen-Zuweisung)

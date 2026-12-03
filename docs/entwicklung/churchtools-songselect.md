# ChurchTools als Fernbedienung: CCLI SongSelect

> Stand: **11.08.2026**, gemessen an ChurchTools **3.135.2** (ecg-donrath.church.tools).
> Status: **umgesetzt** (#321/#322): `server/src/services/ctSongSelect.ts`, Routen `/api/songselect/*`
> (siehe `api-referenz.md`). Die Messwerte unten sind die Grundlage dafür.
>
> **Update 02.12.2026 (#1239, CT 3.139.1): Suche und Abfrage per Nummer laufen über die neue REST-API
> `GET /api/ccli/songs…`** – siehe [Die neue Schnittstelle](#die-neue-schnittstelle-apiccli-seit-02122026).
> Die Abschnitte „1. Abfragen" und „3. Suchen" darunter beschreiben die **alte** Schnittstelle (Stand
> 11.08.2026) und gelten nur noch als Vorgeschichte. **Notenblatt (ChordPro) und Akkordblatt (PDF) laufen seit
> P5 (#1239/#1223) über `POST …/files/ccli`** – siehe [Notenblatt und Akkordblatt: `files/ccli`](#notenblatt-und-akkordblatt-filesccli-seit-02122026).
> Der Abschnitt „2. Holen: `getCCLIChordPro`" ist damit nur noch Vorgeschichte. **Nur der Liedtext
> (`getCCLILyrics`) läuft weiter über die alte Schnittstelle** – die Vorschau vor dem Anlegen, bewusst (#1239).

## Warum diese Seite existiert

In #322 stand: „SongSelect-Import nicht machbar – CCLI gibt die Datenbank nur zertifizierten Partnern
frei." Das ist richtig, beantwortet aber die **falsche Frage**. Es sagt, dass _wir_ nicht direkt bei
CCLI anfragen dürfen.

Alwins Idee (11.08.2026) ist eine andere: **die App als Fernbedienung für ChurchTools.** ChurchTools
ist der zertifizierte Partner, die Gemeinde hat das SongSelect-Abo, und unsere App löst nur aus, was
in der ChurchTools-Oberfläche ohnehin vorhanden ist. Dafür brauchen wir keinen eigenen CCLI-Zugang.

**Die Idee trägt.** Das ist gemessen, nicht geschlossen.

## Was gemessen wurde

| Frage                                      | Antwort                                                        |
| ------------------------------------------ | -------------------------------------------------------------- |
| Hat ChurchTools eine SongSelect-Anbindung? | Ja – Suche nach Titel, Abfrage per Nummer, Download            |
| Gibt es dafür einen `/api/`-Endpunkt?      | **Nein.** Alle geratenen Pfade 404, keine OpenAPI-Beschreibung |
| Wo liegt sie dann?                         | Im **alten** Modul: `POST /index.php?q=churchservice/ajax`     |
| Kann unser Server das aufrufen?            | **Ja** – er hat Sitzungs-Cookie und CSRF-Token bereits         |
| Recht des Kontos                           | `use ccli: true` (aus `/api/permissions/global`)               |

## Die neue Schnittstelle: `/api/ccli` (seit 02.12.2026)

Gemessen am 02.12.2026 an der Test-Instanz (ChurchTools **3.139.1**, nur lesend). Die alten Aufrufe
`getCCLISongsMatchingTitle` / `getCCLISongData` fallen bei uns weg.

| Aufruf                                            | Antwort                                                                                  |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `GET /api/ccli/songs?query=Treu&limit=100&page=1` | `{ data: [Treffer…], meta: { count, pagination: { total, limit, current, lastPage } } }` |
| `GET /api/ccli/songs/4328979`                     | `{ data: Treffer }` – hier ist `copyrights` gefüllt                                      |

- **Blättern geht über `page`**, aber **`meta.pagination.total` zählt nur die EINE Seite und `lastPage` ist
  immer 1** – beides ist unbrauchbar. Gemessen: „Wo ich auch stehe" = 100 + 49 Treffer (Seite 1 + 2).
  `limit` höchstens **100**, sonst 400. Die App holt deshalb Seiten, **solange eine Seite voll ist, höchstens
  3** (300 Treffer); `vollstaendig` = die letzte Seite war nicht voll, `gesamt` = Zahl der geholten Treffer.
  Die echte Gesamtzahl kennt CCLI nicht mehr – der Hinweis lautet „Mehr als N Treffer zu …".
- **Ein Treffer:** `songNumber` als **Text** (`"4328979"`), `title`, `authors: string[]`, `copyrights: string[]`
  (in der Suche **leer**), `keys: string[]` (statt `defaultKey`, kann leer sein), `tempo: number | null`,
  `content: { lyrics | chordPro | chordSheet: { exists, isAuthorized } }`. **`isPublicDomain` fehlt ganz** –
  „gemeinfrei" in der Trefferliste entfällt.
- **Fehler:** leere oder fehlende `query` → 400 `validation.error`; unbekannte Nummer → **404**
  `ccli.songnumber.not.found` (bei uns weiter die Meldung „Zur CCLI-Nummer … wurde nichts gefunden.");
  Nummer aus Buchstaben → 400.
- **⚠️ Fehlt das Recht „use ccli", kommt 401** (`exception.unauthorized`, „Die Session ist abgelaufen …"),
  obwohl die Sitzung gültig ist (die alte Schnittstelle antwortete 403). Deshalb unterscheiden beide
  Auslieferungen per whoami: angemeldet → fehlendes Recht (Server **403** mit „Keine Berechtigung für CCLI
  SongSelect in ChurchTools.", Erweiterung `KeinSpeicherRecht`), niemand angemeldet → 401, unklar → 503.
  Ohne das hielte der Client jede Suche eines Nutzers ohne Recht für eine abgelaufene Sitzung und meldete
  ihn ab (#186).

Die Regeln stehen in `shared/ct/songselect.ts` (`SongSelectPort.lese`); Server: `ccliLesen` in
`server/src/services/ctSongSelect.ts`, Erweiterung: `ui/ct/lieder.ts`.

## Notenblatt und Akkordblatt: `files/ccli` (seit 02.12.2026)

Gemessen am 02.12.2026 an der Test-Instanz (ChurchTools **3.139.1**): `POST /api/songs/{songId}/arrangements/{arrangementId}/files/ccli`
an einem **Wegwerf-Arrangement** am Lied „Treu"; die Dateien wurden danach wieder gelöscht (`DELETE /files/{id}` → 204).

| Frage                                          | Antwort                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Antwort                                        | **201**, `data` = **Liste der angelegten Dateien** (`id`, `name`, `filename`, `fileUrl`, `size`, …). Dauer 1–2,3 s                                                                                                                                                                                                                                                                       |
| Legt ChurchTools die Datei an?                 | **Ja** – anders als `getCCLIChordPro`. Trotzdem wird nachgelesen (ein 201 ist kein Beleg, Lehre 11.08.2026)                                                                                                                                                                                                                                                                              |
| `{ type: 'chordSheet', key: 'E', columns: 1 }` | legt **`Treu - E.pdf`** an (PDF, ~32 KB)                                                                                                                                                                                                                                                                                                                                                 |
| `columns: 2`                                   | legt eine **zweite Datei mit GLEICHEM Namen** `Treu - E.pdf` an – es wird nie ersetzt, nur zusätzlich angelegt                                                                                                                                                                                                                                                                           |
| `{ type: 'chordPro', key: 'E' }`               | legt **`Treu.chordpro`** an (Name = Liedtitel, wird von `isOriginalChordpro` erkannt); ein zweiter Import legt eine zweite gleichnamige Datei an                                                                                                                                                                                                                                         |
| Inhalt der ChordPro-Datei                      | beginnt mit einem **BOM** (`U+FEFF`) vor `{title…}`; Direktiven wie beim alten Weg (title, artist, key, tempo, time, ccli_license, ccli, copyright, footer, comment)                                                                                                                                                                                                                     |
| Dateien im Lied (`GET /songs/{id}`)            | haben **kein `id`-Feld**, nur `fileUrl` – die ID kommt per `fileIdFromUrl`                                                                                                                                                                                                                                                                                                               |
| `{ type: 'lyrics' }` (#1262, 03.12.2026)       | **201** nach ~1,8 s, `data` = **2 Dateien**: `Treu.txt` (629 B, **ohne** BOM, LF) und `Treu.sng` (561 B, **mit** BOM, LF). Kein `key` nötig                                                                                                                                                                                                                                              |
| Aufbau der `.txt`                              | Zeile 1 Titel, `Authors: …`, eine dritte Zeile (29 Zeichen, **keine** „(c)“-Zeile – Inhalt nicht festgehalten, die App übergeht unbekannte Kopfzeilen), Leerzeile; dann je Abschnitt Name (`Verse 1`, `Chorus 1`) + Textzeilen + Leerzeile; nach zwei Leerzeilen der Fuß: `CCLI Song #…`, `(c) …`, Lizenzhinweis `For use solely with the SongSelect Terms of Use. …`, `CCLI License #…` |
| Aufbau der `.sng` (SongBeamer)                 | Kopf `#LangCount`, `#Title`, `#Editor`, `#Version`, `#Author`, `#CCLI`, `#(c)`, `#VerseOrder=Verse 1,Chorus 1`, dann Blöcke getrennt durch `---`; erste Zeile eines Blocks = Abschnittsname. **Enthält keinen Lizenzhinweis**                                                                                                                                                            |

**OpenAPI:**

- Rechte: „use ccli" **und** „edit songcategory".
- `key` ist **Pflicht** für `chordSheet` und `chordPro`. Erlaubt sind nur: A A# A#m Ab Abm Am B B# B#m Bb Bbm Bm C C# C#m Cb Cbm Cm D D# D#m Db Dbm
  Dm E E# E#m Eb Ebm Em F F# F#m Fb Fbm Fm G G# G#m Gb Gbm Gm (**„B" = deutsches H**). `columns` 1 oder 2 (Standard 1), `style`
  Standard | Number | DoReMiFixed | DoReMiMovable (wir schicken nichts, Standard reicht).
- Antworten: **403** `ccli.content.unavailable` (nicht lizenziert/vorhanden), **404** Lied/Arrangement/Nummer unbekannt, **409**
  `ccli.token.outdated.login.required` (CCLI in ChurchTools neu verbinden), **422** keine CCLI-Nummer am Lied, **502**
  `ccli.upstream.failed`; ein **401** kann – wie bei der Suche – „fehlendes Recht" bedeuten.
- **Der Aufruf nimmt die CCLI-Nummer, die AM LIED gespeichert ist**, nicht eine mitgeschickte. Live (nur gelesen) stehen an
  Arrangements nur Tonarten aus der Liste oben oder `null`.

**Wie die App es nutzt** (`shared/ct/songselect.ts`, für Server und Erweiterung gleich):

- **`ccliImport`** ist der eine Abruf (keine zweite Fassung): `POST`, danach die Arrangement-Dateien **frisch lesen** und jede gemeldete
  Datei per ID dort finden – fehlt eine, 502 „ChurchTools hat die Datei nicht angelegt", nichts wird angefasst.
- **Zwei Vorbedingungen, beide vor jedem Abruf:** (1) die gewünschte CCLI-Nummer muss die **am Lied gespeicherte** sein (als Zahl
  verglichen), sonst **409** – sonst käme still das Blatt eines anderen Liedes; (2) die Tonart muss in `CCLI_TONARTEN` stehen, sonst **400**.
- **Notenblatt (`notenblattAusSongSelect`):** Tonart des Arrangements, sonst Vorschlag von CCLI, sonst 400. `ccliImport(chordPro)` legt
  `<Titel>.chordpro` an (Datei X) → Text über die `fileUrl` laden, **BOM entfernen** (der Server liest Bytes; `Response.text()` im Browser
  entfernt es selbst) → `liedinfoBeimImport` → `notenblattSchreiben`, das **alle** Original-ChordPro ersetzt – auch X, weil es die Liste erst
  bei seinem Aufruf liest. **Scheitert ein Schritt nach dem Import, wird NUR X gelöscht** (über die ID, Fehler dabei geschluckt) und der
  ursprüngliche Fehler geworfen; andere Dateien bleiben.
- **Notenblatt nur aus dem Liedtext (`liedtextNotenblattAusSongSelect`, #1262):** für Lieder, zu denen CCLI **keine Akkorde, aber den Text**
  hat (`hasChordPro` falsch, `hasLyrics` wahr). Gleiche Vorbedingung CCLI-Nummer, **keine Tonart nötig** (es geht keine an CCLI; `{key}` im Blatt ist
  die des Arrangements, falls gesetzt). `ccliImport({ type: 'lyrics' })` legt `.txt` und `.sng` an → gelesen wird **nur die `.txt`**
  (`shared/lieder/liedtextBlatt.ts`: sie trägt den **Lizenzhinweis**, den das Blatt als `{footer: …}` tragen MUSS; ohne ihn oder ohne erkannten
  Text entsteht kein Blatt, 502) → ChordPro ohne Akkorde (Kopfzeilen wie beim CCLI-ChordPro, Abschnitte als `{comment: Vers 1}` – „Verse“ heißt
  „Vers“, der Rest bleibt) → `liedinfoBeimImport` → `notenblattSchreiben`. **Danach werden `.txt` und `.sng` per ID gelöscht** (Entscheidung
  Alwin: nur das Notenblatt bleibt; Fehler dabei geschluckt). Scheitert ein Schritt nach dem Import: nur diese beiden löschen, Originalfehler werfen.
  **Die Art (`NotenblattArt`: `chordPro` | `liedtext`) entscheidet der Aufrufer NUR an den Format-Flags** – nie aus einem `catch` (ein 502 beim ChordPro
  heißt „antwortet nicht“, nicht „hat keine Akkorde“). Neues Lied: `notenblattPlan` (`ui/lied/liedFormular.ts`); bei von Hand eingetippter Nummer fragt
  `useNeuesLied` die Flags über `songSelectLied` ab, scheitert das, bleibt es beim ChordPro-Versuch. „Dateien verwalten“: `DateiFenster` fragt die
  Flags (nur bei offenem Fenster, Lizenz, Nummer, ohne Notenblatt); „Liedtext aus SongSelect holen …“ statt „Notenblatt …“. Die Weiche für beide
  Auslieferungen ist `notenblattNachArt`; die Route ist dieselbe (`…/songselect/chordpro`, Körper `art`).
- **Akkordblatt (`akkordblattAusSongSelect`, #1223):** kommt **zusätzlich**, nichts wird ersetzt oder gelöscht. Vorab: Gibt es schon eine
  Datei mit dem Namen, den ChurchTools anlegen wird (`<Liedtitel> - <Tonart>.pdf`, zweispaltig `… (zweispaltig).pdf`), kommt 409 und es
  wird nicht geholt. Zweispaltig wird die neue Datei per `PATCH /files/{id}` (`dateiUmbenennen`, mit Nachlesen) umbenannt; scheitert das,
  bleibt sie unter dem Namen von ChurchTools liegen und die Meldung nennt beide Namen.
- **Fehlermeldungen je Status** (403 nicht lizenziert/Recht fehlt, 404, 409 „CCLI neu verbinden", 422 keine CCLI-Nummer, 502 „SongSelect
  antwortet nicht"): `SchreibAuftrag.statusMeldungen` – beide Schreiber (Server `schreibe`, Erweiterung `browserSchreiber`) werfen dann einen
  Fehler **mit diesem Status**, statt „… fehlgeschlagen (409)." als 502. 401 bei gültiger Sitzung heißt wie 403 „nicht erlaubt" – keine Abmeldung.
- Route: `POST /api/songs/:songId/arrangements/:arrangementId/songselect/chordsheet` {songNumber, key, columns} (siehe `api-referenz.md`).

## Die drei Aufrufe (alte Schnittstelle, Stand 11.08.2026)

Gemeinsam für beide:

```
POST /index.php?q=churchservice/ajax
Content-Type: application/x-www-form-urlencoded; charset=UTF-8
Csrf-Token:      <wie bei jedem Schreibvorgang – `getCsrfToken` in ctCsrf.ts>
X-Requested-With: XMLHttpRequest
Cookie:          <ChurchTools-Sitzung>
→ application/json
```

### 1. Abfragen: `getCCLISongData` (ersetzt durch `/api/ccli/songs/{nr}`, #1239)

```
func=getCCLISongData
songNumber=4328979
browsertabId=1964557953
```

Antwort (äußere Hülle `{"status":"success","data":"<JSON als Zeichenkette>"}`), innen die
SongSelect-Auskunft von CCLI:

```jsonc
{
  "data": {
    "songNumber": 4328979,
    "title": "Treu",
    "authors": ["Tobias Gerster"],
    "copyrights": ["1995 Gerth Medien"],
    "defaultKey": ["E"],
    "alsoKnownAs": ["Du bist Herr (German)", "Feiert Jesus (German)"],
    "themes": ["Acceptance", "Faithfulness", "Friendship"],
    "content": {
      "lyrics": { "exists": true, "isAuthorized": true },
      "chordSheet": { "exists": true, "isAuthorized": true },
      "vocalSheet": { "exists": true, "isAuthorized": true },
      "leadSheet": { "exists": true, "isAuthorized": true },
      "chordPro": { "exists": true, "isAuthorized": true },
    },
  },
}
```

**`isAuthorized` ist das wichtige Feld:** ChurchTools sagt vorher, was die Lizenz der Gemeinde
hergibt. Ein Angebot, das dann doch abgelehnt wird, muss es also nicht geben.

**Nebenwert für #322:** Titel, Autoren, Copyright und Tonart kommen hier mit. Ein neues Lied ließe
sich damit aus der CCLI-Nummer **vorausfüllen**, statt alles abzutippen.

### 2. Holen: `getCCLIChordPro` – **liefert TEXT, legt keine Datei an** (Vorgeschichte – ersetzt durch `files/ccli`, #1239)

```
func=getCCLIChordPro
songNumber=4328979
title=Treu
tonality=E            ← CCLI transponiert beim Herunterladen
arrangementID=27
browsertabId=1964557953
```

**Achtung, hier lag mein teuerster Irrtum (11.08.2026).** Der Aufruf sieht in der Oberfläche so aus,
als lege er die Datei an – **er tut es nicht.** Er gibt den ChordPro-**Text** zurück; die
ChurchTools-Oberfläche lädt ihn danach selbst hoch.

Die Antwort ist hier **anders verpackt** als bei Suche und Abfrage: `data` ist ein Objekt
`{ success, content }`, und erst `content` ist die Zeichenkette mit der CCLI-Antwort:

```jsonc
{
  "data": {
    "type": "songChordPro",
    "songNumber": 4328979,
    "title": "Treu",
    "copyright": ["1995 Gerth Medien"],
    "chordPro": "{title: Treu}\n{key: E}\n…",
  },
}
```

Der Text trägt die Tonart selbst (`{key: E}`) – CCLI transponiert ihn nach `tonality`.

**Was das für uns heißt (und warum es besser ist):** Wir laden die Datei **selbst** hoch, über
`uploadFile` – unsere eigene geprüfte Stelle. Damit liegt der Dateiname in unserer Hand, und die
Reihenfolge „erst die neue Datei, dann die alte weg" ist eine echte Zusage statt einer Hoffnung.

**Was passiert, wenn man es nicht weiß:** Genau das ist mir passiert. Der Aufruf meldete
`status: success`, es entstand nichts, und mein Ablauf löschte danach das vorhandene Notenblatt.
Bei der ECG standen daraufhin zwei Arrangements ohne Blatt da – während die App „Notenblatt aus
SongSelect geholt" meldete. **Ein Erfolgssignal ist kein Beleg dafür, dass etwas entstanden ist.**

**Nachgemessen am 13.08.2026** (`probe-songsuche.ts`, streng lesend) – der frühere Satz „das ist
geraten" gilt für zwei der drei Fragen nicht mehr:

| Funktion                      | Befund                                                                                                                                                                                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `getCCLILyrics`               | **existiert und ist am 14.08.2026 vollständig gemessen** – Parameter `songNumber`, Antwortform unten. (Am 13.08. ging der Aufruf nur bis `api.ccli.com/ss/v2/songs//lyrics` und scheiterte an der fehlenden ID.)                                       |
| Textsuche bei CCLI            | **gibt es nicht** – acht naheliegende Namen abgelehnt: `getCCLISongsMatchingLyrics`, `…MatchingText`, `…MatchingContent`, `…MatchingAuthor`, `…Matching`, `searchCCLISongs`, `getCCLISongs`. Antwort jeweils `Function … was not defined as Function!` |
| Akkord-PDF, Lead-/Vocal-Sheet | **seit 30.11.2026 nachgesehen**, siehe „Notenblätter aus SongSelect“ unten: Akkord-PDF ja (neuer REST-Aufruf), Lead-/Vocal-Sheet **nein**.                                                                                                             |

**Folge für die Suche im Liedtext:** Sie ist über CCLI nicht möglich. Auch ChurchTools kann es nicht –
`/api/songs?query=…` filtert nur Stammdaten (Wort aus dem Liedtext: 0 Treffer, dasselbe Wort aus dem
Titel: 1 Treffer, Gegenprobe). Deshalb baut unser Server einen eigenen Index über die ChordPro-Dateien
(`songTextIndex.ts`).

**Nebenbefund für künftige Erkundungen:** Die alte Schnittstelle braucht ein **Sitzungs-Cookie**, kein
Login-Token. Mit reinem Token antwortet ChurchTools mit einer Weiterleitung auf die Anmeldeseite – das
erste Erkundungsskript lief deshalb in „redirect count exceeded". Der Token lässt sich über
`GET /api/whoami?login_token=…` in eine Sitzung einlösen; die Antwort setzt das Cookie.

Blindes Ausprobieren gegen die Gemeinde-Instanz bleibt tabu: Ein Abruf legt dort eine Datei an, und die
Nutzung wird bei CCLI vermutlich vermerkt.

> ⚠️ **„wird bei CCLI vermerkt" ist eine ANNAHME, keine Messung** (nachgeprüft am 14.08.2026). Dieser Satz
> stand hier ohne Beleg. Er ist plausibel und die Vorsicht bleibt richtig – aber wer ihn zitiert, zitiert
> keine Messung. **Belastbar wäre nur:** die Nutzungs-/Download-Historie im SongSelect-Konto der Gemeinde
> oder eine Auskunft von CCLI bzw. dem ChurchTools-Support. Über die Schnittstelle ist die Frage
> grundsätzlich **nicht** beantwortbar: Eine Verbuchung passiert bei CCLI und müsste sich in der Antwort
> nicht spiegeln.

### 4b. Liedtext holen: `getCCLILyrics` — gemessen am 14.08.2026

`server/scripts/probe-ccli-lyrics.ts`, streng lesend, **ein** Abruf für **eine** Nummer.

```
func=getCCLILyrics
songNumber=4336851
```

Parameter ist **`songNumber`** (nicht die interne `songID`); `ccliNumber`, `songId` und `id` wurden nicht
gebraucht, weil der erste Name traf. Die Antwort trägt die drei bekannten Ebenen
(`{status,data}` → `{success,content}` → JSON-String) und darin:

| Feld         | Inhalt (gemessen an „All die Fülle ist in dir")                                      |
| ------------ | ------------------------------------------------------------------------------------ |
| `type`       | `songLyrics`                                                                         |
| `songID`     | interne CCLI-UUID                                                                    |
| `songNumber` | `4336851`                                                                            |
| `title`      | `All die Fülle ist in dir`                                                           |
| `cclid`      | `2395145`                                                                            |
| `authors`    | `["Norbert Jagode"]`                                                                 |
| `copyrights` | `["2001 Gerth Medien"]`                                                              |
| `disclaimer` | `For use solely with the SongSelect Terms of Use. All rights reserved. www.ccli.com` |
| `lyricParts` | Liste mit `partLabel` („Vers 1", „Chorus 1"), `partType`, `partTypeNumber`, `lyrics` |

🔴 **`disclaimer` MUSS angezeigt werden.** CCLI liefert ihn mit jedem Text mit – das ist eine
Lizenzbedingung, keine Beigabe. Er geht deshalb bis in die Oberfläche durch (`LiedVorschau`).

**Kein Feld deutet auf eine Verbuchung hin** – gesucht wurde nach `report`, `usage`, `logged`, `licence`,
`count`, `billing`, `track`, `quota`. Das ist **kein Beweis**, nur kein Indiz dafür (siehe den Kasten
oben). **Die Vorkehrung in der App ist deshalb strukturell:** Der Abruf passiert nur, wenn jemand einen
Treffer bewusst öffnet – nie beim Durchsehen einer Liste –, und das Ergebnis bleibt je Nummer
zwischengespeichert (`useSongSelectLiedtext`, `staleTime: Infinity`). Damit ist die Zahl der Abrufe die
Zahl der wirklich angesehenen Lieder.

### 3. Suchen: `getCCLISongsMatchingTitle` (ersetzt durch `/api/ccli/songs`, #1239)

```
func=getCCLISongsMatchingTitle
songTitle=Wo ich auch stehe
browsertabId=1964557953
```

Antwort wie oben verpackt; innen eine Trefferliste:

```jsonc
{
  "pagination": { "pageSize": 100, "pageNumber": 1, "totalItems": 147, "lastPage": 2 },
  "data": {
    "type": "searchResults",
    "results": [
      {
        "title": "Wo ich auch stehe",
        "songNumber": 4330228,
        "authors": ["Albert Frey"],
        "defaultKey": ["C"], // kann leer sein
        "transposeKeyList": "majorKeys",
        "isPublicDomain": false,
        "content": {
          /* wie oben: exists + isAuthorized je Format */
        },
      },
    ],
  },
}
```

**Die Suche ist unscharf und großzügig.** „Wo ich auch stehe" ergab **147** Treffer, darunter viel
Unverwandtes – gesucht wird offenbar über den ganzen CCLI-Katalog, nicht nur über den Titelanfang.
Die Trefferliste in unserer App muss deshalb **die Unterscheidungsmerkmale zeigen**, mit denen man
den richtigen findet: Titel, Autoren, Nummer und was verfügbar ist. Genau das macht ChurchTools auch
(Spalten „Texte" und „Akkorde" mit ✓/✗).

**Blättern war ungeklärt** (alte Schnittstelle: nur Seite 1 mit 100 Einträgen). Mit `/api/ccli/songs`
gibt es `page` – siehe oben.

**Suchen ändert nichts.** Anders als das Herunterladen ist dieser Aufruf gefahrlos wiederholbar.

## Notenblätter aus SongSelect – nachgesehen am 30.11.2026

Frage (Alwin): Lassen sich über ChurchTools auch **Notenblätter** (Lead Sheet, Vocal Sheet) aus SongSelect holen, nicht
nur Akkordblätter? **Antwort: nein.** Nachgesehen ohne einen einzigen Download, nur im ausgelieferten Code und in
der Schnittstellen-Beschreibung von ChurchTools (ecg-donrath.church.tools, OpenAPI `x-last-checked` 17.09.2026):

| Quelle                                                 | Befund                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /system/runtime/swagger/openapi.json`             | Neuer Aufruf **`POST /api/songs/{songId}/arrangements/{arrangementId}/files/ccli`** – „Imports SongSelect content using the song's stored CCLI number“. Rechte: `use ccli` UND `edit songcategory`. `type` nur **`lyrics`** (legt `.txt` und `.sng` an), **`chordSheet`** (legt ein PDF an; dazu `key`, `columns` 1/2, `style`) und **`chordPro`** (legt `.chordpro` an). Antworten 201/400/401/403/404/409/422/502. `leadSheet`/`vocalSheet` kommen in der ganzen Beschreibung nicht vor. |
| `system/churchservice/cs_ccli.js` (SongSelect-Fenster) | Knöpfe nur „Liedtext“, „Akkorde“, „ChordPro“, „Alles“ – alle über den Aufruf oben.                                                                                                                                                                                                                                                                                                                                                                                                         |
| `getCCLISongData` (siehe oben)                         | CCLI **meldet** `leadSheet`/`vocalSheet` samt `isAuthorized` – ein Weg zum Holen fehlt in ChurchTools.                                                                                                                                                                                                                                                                                                                                                                                     |
| Eigene Anbindung an CCLI                               | Nicht möglich: CCLI hat das SongSelect-API-Partnerprogramm eingestellt, keine neuen Partner.                                                                                                                                                                                                                                                                                                                                                                                               |

**Folgen:**

- Notenblätter bleiben Handarbeit: auf songselect.ccli.com laden, in der App über „Dateien verwalten“ hochladen.
- **Der neue Aufruf legt die Datei selbst an** – anders als `getCCLIChordPro` (Text ohne Datei, oben). Damit ist das
  „Akkordblatt aus SongSelect holen“ als PDF möglich (#1223, umgesetzt am 02.12.2026), auch für Gemeinden ohne Premium-Abo
  (ChordPro braucht Premium), und das Notenblatt läuft seit #1239 ebenfalls darüber. Wer ihn nutzt, prüft das Ergebnis
  trotzdem durch **Nachlesen der Dateien** des Arrangements – ein 201 ist kein Beleg (Lehre vom 11.08.2026). Was die App damit
  macht: [Notenblatt und Akkordblatt: `files/ccli`](#notenblatt-und-akkordblatt-filesccli-seit-02122026).

## Was beim Bauen zählt

**Der Aufruf ist NICHT idempotent.** Beim Erkunden entstanden drei gleichnamige `Treu.chordpro` im
selben Arrangement – jeder Klick legt eine weitere an, ChurchTools ersetzt nicht. Unsere Oberfläche
muss deshalb **vorher warnen**, wenn es die Datei schon gibt. Dieselbe Regel gilt bereits für unser
eigenes Hochladen (#321) – die Warnung dort kann übernommen werden.

**Die Tonart steckt IN der Datei – und pro Arrangement gehört genau EINE hin.** Gemessen am
11.08.2026: CCLI transponiert beim Herunterladen und schreibt `{key: …}` in das ChordPro. Dasselbe
Lied „Treu" liegt bei der ECG in zwei Arrangements –

| Arrangement          | Tonart | in der Datei | erste Akkorde |
| -------------------- | ------ | ------------ | ------------- |
| Standard-Arrangement | E      | `key=E`      | E F#m7 A B    |
| Test                 | D      | `key=D`      | D Em7 G A     |

– und der Download nimmt automatisch die Tonart **des jeweiligen Arrangements**. Verschiedene
Tonarten gehören also in verschiedene **Arrangements**, nicht nebeneinander in eines.

**Warum zwei ChordPro im selben Arrangement gefährlich sind:** Beide heißen `<Titel>.chordpro`, und
`setlistBuilder` sucht das Notenblatt mit `arr.files.find(isOriginalChordpro)` – **die erste
gewinnt**, welche das ist, entscheidet die Reihenfolge von ChurchTools. Weil die Datei ihre Tonart
selbst mitbringt und bei uns Vorrang vor den ChurchTools-Angaben hat (#236), könnte das Blatt still
auf eine andere Fassung **und eine andere Tonart** springen. Nichts kracht, es ist nur plötzlich
anders.

Deshalb beim Holen: Ist im Arrangement schon ein ChordPro, wird **gefragt und ersetzt** (altes
löschen, neues holen) – nicht danebengelegt.

**Es ist eine undokumentierte interne Schnittstelle.** Sie kann sich mit einem ChurchTools-Update
ohne Ankündigung ändern. Für eine Funktion, die im Gottesdienst gebraucht wird, ist das ein echtes
Risiko:

- der Aufruf gehört **hinter eine eigene Stelle** (`ctAjax.ts`), damit eine Änderung genau
  einen Ort betrifft – seit #322/Schritt 7 ein eigenes Modul, weil die Lied-Kategorien ein zweiter
  Nutzer derselben Schnittstelle sind; die CCLI-Aufrufe selbst liegen weiter in `ctSongSelect.ts`,
- schlägt er fehl, muss die App das **verständlich melden** und darf nicht so tun, als sei nichts
  gewesen,
- eine Anfrage beim ChurchTools-Support nach einem offiziellen Weg ist offen.

**`browsertabId`** ist eine Zahl, die das alte Frontend je Browser-Tab vergibt. Ob der Aufruf sie
zwingend braucht, ist **nicht geprüft** – beim Bauen zuerst ohne versuchen.

**Voraussetzung bei der Gemeinde:** SongSelect-Abo und einmalige Aktivierung in ChurchTools
(System-Einstellungen › Integrationen › CCLI). Bei der ECG Donrath **ist sie aktiv** (11.08.2026).

## Nebenfund: Auto-Reporting

ChurchTools kann eingeplante Lieder **automatisch 7 Tage nach dem Termin an CCLI melden**
(`ccli.auto.reporting`). Das ist unabhängig von unserer App und lohnt einen Blick, falls die Meldung
bisher von Hand läuft.

## Wie das gemessen wurde

- `server/scripts/probe-songselect.ts` – rein lesend, bricht bei 429 ab. Findet die Rechte und
  belegt, dass es unter `/api/` **keinen** SongSelect-Endpunkt gibt.
- Die beiden Aufrufe stammen aus der **Netzwerk-Aufzeichnung von Alwins Browser** in ChurchTools
  selbst; aus dem Code allein waren sie nicht zu finden (das Legacy-Bündel wird nicht ausgeliefert).

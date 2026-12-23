import { MAX_BPM, MIN_BPM } from '../tempo/index';

/**
 * Geteilte Typen zwischen Client und Server.
 * Diese Typen bilden die Daten ab, wie sie zwischen App und Backend ausgetauscht werden –
 * nicht zwingend 1:1 die ChurchTools-Rohdaten (die werden im Server gemappt).
 */

/** Ein Gottesdienst / Event in der Agenda. */
export interface Service {
  id: number;
  /** Tag (zweistellig), z.B. "08" */
  day: string;
  /** Monatskürzel, z.B. "Jun" */
  month: string;
  weekday: string;
  name: string;
  /** Untertitel des Termins (z.B. „Kennenlernabend"), falls gepflegt */
  subtitle: string | null;
  /** ISO-Datum (für Gruppierung/Logik), z.B. "2026-06-28" */
  date: string;
  /** Volles ISO-Startdatum inkl. Uhrzeit – Sortierschlüssel (Tie-Break bei gleichem Tag) */
  start: string;
  time: string;
  location: string;
  /** Anzahl Songs in der Setlist */
  songCount: number;
  /**
   * true, wenn sich die Setlist (Lieder/Reihenfolge/Tonart) geändert hat, seit dieses Konto den
   * Termin zuletzt geöffnet hat (#143). Konto-bezogen, serverseitig ermittelt. Nie geöffnete
   * Termine sind `false` (kein Fehlalarm bei Erstnutzung).
   */
  setlistChanged: boolean;
  /**
   * Der Ablauf ist in ChurchTools **abgeschlossen** (`isLocked`, Alwin 09.10.2026) – dann lässt ChurchTools
   * kein Ändern zu, bis ihn jemand wieder öffnet. Optional: Ältere Server und die Demo kennen es nicht.
   */
  ablaufAbgeschlossen?: boolean;
  /**
   * ChurchTools-Kalender des Termins – für „Ablauf anlegen" (13.10.2026): Ein neuer Ablauf braucht ihn,
   * und „Wie eine frühere" schlägt Termine aus demselben Kalender vor. Optional: Ältere Server kennen es
   * nicht.
   */
  kalenderId?: number;
  /**
   * Admins dieses Termins (Personen-IDs, `terminAdminIds`) – sie dürfen den Ablauf bearbeiten (#635). Eine
   * Tatsache über den Termin, nichts Persönliches: verglichen wird erst im Browser mit der eigenen Person.
   * Optional wie `kalenderId`.
   */
  terminAdminIds?: number[];
}

/**
 * Woraus ein neuer Ablauf entsteht (13.10.2026) – ChurchTools kann alle drei direkt
 * (`PUT /events/{id}/agenda`, mit `template_id` bzw. `event_id`).
 */
export type AblaufQuelle =
  | { art: 'vorlage'; vorlageId: number }
  | { art: 'kopie'; eventId: number }
  | { art: 'leer' };

/** Eine Ablauf-Vorlage aus ChurchTools (`GET /agendatemplates`). */
export interface AblaufVorlage {
  id: number;
  name: string;
  /** Kalender, für den die Vorlage gedacht ist – `null`, wenn ChurchTools keinen nennt. */
  kalenderId: number | null;
  /** Anzahl Punkte – zur Orientierung in der Auswahl. */
  punkte: number;
}

/** Ein ChurchTools-Kalender (für die Verwaltung). */
export interface Kalender {
  id: number;
  name: string;
}

/** Ein Song innerhalb einer Setlist (aufgelöstes Arrangement). */
export interface SetlistSong {
  /** Song-ID in ChurchTools */
  id: number;
  /** Arrangement-ID in ChurchTools */
  arrangementId: number;
  /** Name des geltenden Arrangements („Band", „Akustik" …) – Teil der Info-Zeile (#320). */
  arrangementName: string;
  /**
   * Wie viele Arrangements hat das Lied insgesamt?
   *
   * Damit entscheidet die Anzeige, ob überhaupt etwas zu zeigen ist: Bei genau einem Arrangement ist
   * der Name keine Auskunft, sondern Lärm auf einem Blatt, das im Gottesdienst gelesen wird. Die
   * Zahl kommt mit, damit dafür kein zweiter Abruf nötig ist.
   */
  arrangementCount: number;
  title: string;
  author: string;
  /** Standardtonart der .chordpro-Datei */
  originalKey: string;
  /** In ChurchTools hinterlegte Zieltonart */
  targetKey: string;
  bpm: number | null;
  timeSig: string | null;
  ccli: string | null;
  /** Roher ChordPro-Inhalt der Originaldatei (SongSelect-Dialekt oder Standard) */
  chordpro: string;
  /**
   * `true`, wenn mindestens eine Akkord-Datei dieses Lieds **nicht geladen werden konnte** (#274) –
   * Zeitüberschreitung, Serverfehler, Netzproblem. Dann ist `chordpro` bzw. ein Versionstext leer,
   * OHNE dass das Lied wirklich leer ist.
   *
   * Vorher wurde jeder Download-Fehler zu einem leeren Text: Das Blatt blieb leer und das Lied fiel
   * stillschweigend aus der Sammel-PDF. Ein echtes 404 (Datei in ChurchTools gelöscht) setzt dieses
   * Kennzeichen NICHT – da ist leer die Wahrheit.
   *
   * Ein Kennzeichen für das ganze Lied genügt bewusst: Die Handlung ist in jedem Fall dieselbe
   * („später erneut versuchen"), eine Aufschlüsselung je Version brächte dem Nutzer nichts.
   */
  chordproFailed?: boolean;
  /**
   * Zusätzliche benannte Versionen (eigene .chordpro-Dateien im Arrangement, vom Team gepflegt).
   * Das Original ist NICHT enthalten – es wird im Client als feste erste Auswahl „Original" geführt.
   */
  versions: SongVersion[];
  /** Anzeigbare Dokumente des Arrangements (PDF / Bild) */
  documents: SongDocument[];
  /**
   * Externe Links am Arrangement (Aufnahmen). Fehlt, wenn es keine gibt – und bei Daten aus dem
   * Offline-Vorrat oder von einem älteren Server. Verbraucher lesen deshalb `links ?? []`.
   */
  links?: ArrangementLink[];
}

/** Der Dienst hinter einem Link, erkannt am Hostnamen; `link` = alles Übrige. */
export type LinkDienst = 'spotify' | 'appleMusic' | 'youtube' | 'link';

/** Ein geprüfter Link am Arrangement – `url` ist immer `http(s)`. */
export interface ArrangementLink {
  dienst: LinkDienst;
  name: string;
  url: string;
}

/** Eine benannte ChordPro-Version eines Lieds (zusätzlich zum Original). */
export interface SongVersion {
  /** Stabiler Schlüssel (Slug des Namens) – für Speicherung von Einstellungen/Anmerkungen. */
  key: string;
  /** Anzeigename, z. B. „Akustik". */
  name: string;
  /** Roher ChordPro-Inhalt dieser Version. */
  text: string;
  /**
   * Die Tonart, in der **dieser Text notiert ist** – aus seiner eigenen `{key: …}`-Zeile (#398).
   *
   * `null`, wenn die Version keine trägt; dann gilt die Tonart des Originals (`originalKey`). Bis
   * #398 galt sie immer, für jede Version – eine in D geschriebene Fassung eines G-Liedes wurde
   * deshalb von G aus transponiert und stimmte nur, solange niemand die Tonart anfasste.
   */
  writtenKey: string | null;
  /**
   * Der Schlüssel, den diese Version **bis zum 07.10.2026** hatte – nur gesetzt, wenn er anders war.
   * Bei Liedern mit Bindestrich im Titel las die App den Versionsnamen falsch („2 — Akustik" statt
   * „Akustik", `versionNameBisher`); Tonart und Anmerkungen liegen dort noch unter dem alten Schlüssel.
   * Das Liedblatt kopiert sie beim Öffnen auf den neuen (`utils/versionMigration.ts`).
   */
  alterKey?: string;
}

/** Ein Arrangement zur Auswahl bei der Songsuche. */
export interface SongArrangementOption {
  arrangementId: number;
  arrangementName: string;
  key: string | null;
}

/** Ein Eintrag der „Alle Lieder"-Bibliothek (ein Song mit Standard-Arrangement). */
export interface SongLibraryEntry {
  songId: number;
  name: string;
  author: string | null;
  /**
   * CCLI-Nummer, wie ChurchTools sie am Lied führt – `null`, wenn keine eingetragen ist (#378).
   *
   * Seit dem 04.09.2026 Teil der Bibliothekssuche: Wer „5841527" tippt und das Lied liegt schon bei
   * uns, soll es in der Bibliothek finden – nicht erst über SongSelect. Bewusst **pflichtig**, nicht
   * optional: Ein optionales Feld, das der Server vergisst, fällt niemandem auf; ein fehlendes
   * Pflichtfeld zeigt der Compiler.
   */
  ccli: string | null;
  /** Tonart des Standard-Arrangements */
  key: string | null;
  arrangementId: number;
}

/**
 * Eine Lied-Kategorie, wie die App sie zur Auswahl anbietet (#322).
 *
 * **Immer schon zugeschnitten:** Der Server liefert nur die Kategorien, die das ChurchTools-Recht des
 * Nutzers zum Bearbeiten hergibt (`edit songcategory` nennt die erlaubten IDs). Eine Auswahl, die
 * Kategorien anbietet, die ChurchTools danach ablehnt, wäre ein Knopf ins Leere.
 *
 * `id` ist hier eine **Zahl** – die alte ChurchTools-Schnittstelle liefert sie als Zeichenkette
 * (`"0"`), das wird beim Einlesen umgewandelt. Ein Typ, der beides zulässt, hätte irgendwann einen
 * Vergleich `"0" === 0` in sich.
 */
export interface SongCategory {
  id: number;
  name: string;
}

/**
 * Die Stammdaten eines neuen Liedes (#322) – **die einzige Stelle, die diese Felder aufzählt.**
 *
 * Sie stehen hier und nicht im Server, weil das Formular sie füllt und ChurchTools sie annimmt: Eine
 * zweite Fassung im Client wäre die Regel-Dopplung, die dieses Projekt am häufigsten getroffen hat.
 * `server/services/ctWrite.ts` verwendet denselben Typ (`NeuesLied`).
 *
 * `note` fehlt mit Absicht: `POST /api/songs` ignoriert das Feld (gemessen 13.08.2026) – die Notiz
 * kommt über „Stammdaten ändern" (#322, Schritt 11).
 */
export interface LiedStammdaten {
  name: string;
  categoryId: number;
  author?: string;
  ccli?: string;
  copyright?: string;
}

/**
 * Die Feldgrenzen beim Anlegen eines Liedes (#322) – **eine Quelle für Formular und Zod-Schema.**
 *
 * Die Werte stammen von ChurchTools selbst (gemessen mit leerem Rumpf, 07.08.2026: Name 2–200
 * Zeichen). Sie stehen hier, weil beide Seiten sie brauchen: das Formular für `maxLength` und die
 * Freigabe des Knopfs, der Server zum Prüfen. Zweimal hingeschriebene Zahlen wären zwei Stellen, an
 * denen eine Korrektur landen muss – und die zweite wird vergessen.
 */
export const LIED_GRENZEN = {
  name: { min: 2, max: 200 },
  author: 200,
  ccli: 50,
  copyright: 500,
  key: 10,
  arrangementName: 50,
} as const;

/**
 * Die Feldgrenzen eines **Ablaufpunkts** (#671) – **eine Quelle für Punkt-Fenster und Zod-Schemas** des Servers.
 *
 * Gemessen an der Test-Instanz (22.10.2026, `POST`/`PUT …/agenda/items`): Titel bis 100, Zuständig bis 1000,
 * Bemerkung und Gruppen-Info je bis 4000 Zeichen (Umlaute zählen als ein Zeichen; eins mehr → 400). Vorher standen
 * die Zahlen von Hand im Server und wichen ab: Bemerkung 2000 (zu streng – die Erweiterung ohne Server konnte mehr),
 * Titel 255 (zu großzügig – ChurchTools lehnte dann ohne Grund ab), nur der Merkzettel für „Rückgängig“ hatte 100.
 */
export const ABLAUFPUNKT_GRENZEN = {
  titel: 100,
  zustaendig: 1000,
  bemerkung: 4000,
  gruppenInfo: 4000,
} as const;

/**
 * Die Feldgrenzen der **einstellbaren Listen** im Verwaltungs-Bereich – Links im „Mehr"-Tab und
 * Termin-Arten des Abwesenheiten-Filters (#400).
 *
 * Es sind Missbrauchs-Bremsen, keine Fachregeln. Sie stehen hier, weil sie an **zwei** Stellen
 * gebraucht werden: im Formular als `maxLength` und im Zod-Schema des Servers. Bis zum 21.09.2026
 * waren sie an beiden Stellen von Hand hingeschrieben (40/60/2000) – wer eine davon geändert
 * hätte, hätte ein Feld bekommen, das man ausfüllen kann und das der Server dann ablehnt. Direkt
 * daneben macht `ARRANGEMENT_GRENZEN` es seit #396 richtig vor (Code-Check).
 */
export const SITE_CONFIG_GRENZEN = {
  /** Erzeugte IDs sind UUIDs (36 Zeichen); der Rest ist Luft für Altbestände. */
  id: 64,
  /** Beschriftung eines Links („Button-Text"). */
  linkLabel: 60,
  linkUrl: 2000,
  /** Name der Termin-Art – das ist die Knopf-Beschriftung im Filter. */
  terminArtName: 40,
  /** Suchwort, das im Terminnamen vorkommen muss. */
  terminArtSuchwort: 60,
  /** Höchstzahl Einträge je Liste. */
  maxEintraege: 50,
} as const;

/**
 * Die Feldgrenzen eines Arrangements (#396) – **eine Quelle für Formular und Zod-Schema**, wie
 * `LIED_GRENZEN` es für das Lied ist.
 *
 * Die Zahlen stammen aus dem ChurchTools-Dialog selbst (abgelesen in `cs_songview.js`,
 * `editArrangement`): Name `maxlength:50`, Liednummer `maxlength:30`. Tempo und Länge begrenzt
 * ChurchTools nicht sichtbar; die Werte hier halten offensichtlichen Unsinn fern, ohne zu gängeln –
 * das Tempo kommt aus `@shared/tempo` (20–300, derselbe Bereich wie Metronom und Tipp-Tempo), und
 * ein Lied über zwei Stunden ist kein Arrangement.
 */
export const ARRANGEMENT_GRENZEN = {
  name: { min: 1, max: 50 },
  key: 10,
  beat: 20,
  /**
   * Schläge je Minute – **derselbe Bereich, den das Metronom kennt** (`@shared/tempo`).
   *
   * Vorher stand hier 1–999, während Puls, Tipp-Tempo und der Tempo-Endpunkt 20–300 prüften: Ein
   * über dieses Formular gespeichertes Tempo von 5 wurde angenommen und danach von jedem Puls
   * stillschweigend verworfen. Gefunden im Code-Check am 21.09.2026 – genau die Regel-Dopplung,
   * gegen die `@shared/tempo` gebaut wurde („die Zahlen stehen bewusst nur EINMAL").
   */
  tempo: { min: MIN_BPM, max: MAX_BPM },
  /** Länge in SEKUNDEN (so führt ChurchTools sie); 2 Stunden als obere Schranke. */
  duration: { min: 1, max: 7200 },
  description: 2000,
  /** Liednummer in der Quelle – Text, nicht Zahl (Liederbücher haben „A12"). */
  sourceReference: 30,
} as const;

/**
 * Eine **Liedquelle** (Liederbuch), wie ChurchTools sie führt (#396).
 *
 * Kommt aus der alten Schnittstelle (`getMasterData` → `songsource`) – wie die Lied-Kategorien und
 * die Abwesenheitsgründe hat die `/api/`-Welt dafür keinen Endpunkt (gemessen 20.09.2026).
 * `shorty` ist das Kürzel, das ChurchTools in Listen zeigt („ULB").
 */
export interface SongSource {
  id: number;
  name: string;
  shorty: string;
}

/**
 * Ein Arrangement, wie die App es anzeigt und zurückbekommt (#396).
 *
 * **Eine Form für Lesen und Schreiben** – dieselbe Absprache wie bei `LiedStammdatenAnsicht`.
 * Leere Felder sind `null`, nicht `''` oder `0`: Das ist der Zustand, den ChurchTools liefert.
 *
 * `duration` steht in **Sekunden** (gemessen: 245 kam als 245 zurück, also 4:05). Die Umrechnung in
 * Minuten:Sekunden macht die Oberfläche an einer Stelle – zwei Rechnungen nebeneinander wären zwei
 * Stellen, an denen ein Kapo-Abzug fehlen kann.
 */
export interface ArrangementAnsicht {
  id: number;
  name: string;
  isDefault: boolean;
  key: string | null;
  tempo: number | null;
  beat: string | null;
  duration: number | null;
  description: string | null;
  /** Die Quelle (Liederbuch) – `null`, wenn keine gesetzt ist. */
  source: SongSource | null;
  /** Die Liednummer in dieser Quelle. Ohne Quelle immer `null` (ChurchTools speichert sie nicht). */
  sourceReference: string | null;
  /** Wie viele Dateien am Arrangement hängen – ChurchTools löscht kein Arrangement mit Dateien. */
  dateien: number;
}

/**
 * Was sich an einem Arrangement ändern oder beim Anlegen mitgeben lässt (#396).
 *
 * **Jedes Feld ist optional, aber nicht beliebig leer:** Ein fehlendes Feld heißt „nicht geändert",
 * `null` heißt „löschen". Beim **Namen** gilt das nicht – er ist in ChurchTools Pflicht.
 *
 * `sourceId` und `sourceReference` gehören zusammen: ChurchTools speichert eine Liednummer **nur**
 * mit einer Quelle (gemessen: ohne `sourceId` antwortet es 200 und legt `null` ab). Der
 * ChurchTools-Dialog lehnt „Nummer ohne Quelle" deshalb schon im Formular ab; unser Server prüft es
 * ebenfalls – eine Prüfung, die nur in der Oberfläche steht, ist keine Prüfung.
 */
export interface ArrangementAuftrag {
  name?: string;
  key?: string | null;
  tempo?: number | null;
  beat?: string | null;
  duration?: number | null;
  description?: string | null;
  sourceId?: number | null;
  sourceReference?: string | null;
}

/** Der Auftrag aus dem Formular „Neues Lied" (#322): Stammdaten + erstes Arrangement. */
export interface LiedAnlegenAuftrag extends LiedStammdaten {
  /** Tonart des ersten Arrangements (aus SongSelect vorbelegt, änderbar). */
  key?: string | null;
  /** Name des ersten Arrangements; leer = „Standard". */
  arrangementName?: string;
}

/**
 * Die Stammdaten eines Liedes, wie die App sie anzeigt und zurückbekommt (#322, Schritt 11).
 *
 * **Eine Form für zwei Wege:** `GET /api/songs/:songId/stammdaten` liefert sie, und `PUT` antwortet mit
 * derselben Form – das, was danach wirklich in ChurchTools steht. Zwei verschiedene Formen für „so
 * sieht das Lied aus" wären zwei Stellen, die auseinanderlaufen.
 *
 * Leere Felder sind `null`, nicht `''`: Das ist der Zustand, den ChurchTools liefert, und die
 * Oberfläche macht daraus ein leeres Eingabefeld.
 */
export interface LiedStammdatenAnsicht {
  songId: number;
  name: string;
  author: string | null;
  ccli: string | null;
  copyright: string | null;
  /** `null`, wenn ChurchTools keine Kategorie mitliefert – dann lässt sich das Lied nicht speichern. */
  categoryId: number | null;
}

/**
 * Was beim Anlegen herauskam (#322): die IDs des neuen Liedes und seines ersten Arrangements.
 *
 * Bis zum 05.10.2026 konnte der Server das Lied zusätzlich in einen Ablauf eintragen (`imAblauf`).
 * Seit „Neuer Eintrag" im Bearbeiten-Dialog wählt der Ablauf das neue Lied wie jedes andere aus und
 * legt den Punkt selbst an – ein Weg statt zwei.
 */
export interface LiedAngelegt {
  songId: number;
  arrangementId: number;
}

/**
 * Die Art einer Arrangement-Datei (#321) – nur für das Symbol in der Liste.
 *
 * **Kein Sortier- oder Schutzmerkmal.** Die Liste ist bewusst flach und behandelt alle Dateien
 * gleich (Entscheidung Alwin, 11.08.2026); die Art sagt nur, was für ein Symbol davorsteht und
 * welche Folge die Rückfrage vor dem Löschen nennt.
 */
export type ArrangementFileKind =
  | 'chordpro-original'
  | 'chordpro-version'
  | 'pdf'
  | 'image'
  | 'other';

/** Eine Datei eines Arrangements, wie die Dateiverwaltung sie zeigt (#321). */
export interface ArrangementFileEntry {
  fileId: number;
  name: string;
  /**
   * Sprechende Bezeichnung für die Liste – **vom Server gebildet, nicht vom Client** (#321).
   *
   * Bei einer verwalteten Version ist es ihr Name („Version „Akustik""), beim Original „Notenblatt
   * (ChordPro)", sonst der Dateiname selbst.
   *
   * Warum der Server: Den Versionsnamen liest `versionNameOf` aus dem `(App)`-Marker im Dateinamen.
   * Diese Grammatik im Client ein zweites Mal auseinanderzunehmen wäre genau die Dopplung, die in
   * diesem Projekt am häufigsten schiefgegangen ist – sie steht bereits an mehreren Stellen und
   * kennt Altlasten (`(ECG)`, „Bearbeitet"), die man beim Abschreiben verliert.
   */
  label: string;
  /** Größe in Bytes – `null`, wenn ChurchTools sie nicht mitliefert. */
  size: number | null;
  kind: ArrangementFileKind;
}

/**
 * Ein Treffer aus CCLI SongSelect (#322) – über ChurchTools abgefragt.
 *
 * **Bewusst schmal:** Die Antwort von CCLI enthält auch die Konto-Nummer der Gemeinde, interne IDs
 * und Links zur CCLI-API. Nichts davon gehört in den Browser.
 */
export interface SongSelectTreffer {
  songNumber: number;
  title: string;
  authors: string[];
  /** Tonart laut CCLI – `null`, wenn dort keine hinterlegt ist (kommt vor). */
  defaultKey: string | null;
  /**
   * Verfügbar heißt: bei CCLI **vorhanden UND** von der Lizenz der Gemeinde **abgedeckt**.
   * Ein Knopf für etwas, das CCLI dann verweigert, führt ins Leere.
   */
  hasLyrics: boolean;
  hasChordPro: boolean;
  hasChordSheet: boolean;
}

/**
 * Das Ergebnis einer SongSelect-Suche (#322) – **Treffer PLUS die Auskunft über Vollständigkeit.**
 *
 * Der Typ steht hier und nicht nur im Server, und das ist die Lehre aus einem Absturz vom 13.08.2026:
 * Der Client behauptete `SongSelectTreffer[]`, der Server lieferte dieses Objekt. `apiFetch<T>` ist über
 * die HTTP-Grenze nur eine **Behauptung** – TypeScript prüft dort nichts nach. Die Trefferliste rief
 * dann `.map` auf einem Objekt auf und die App zeigte den Fehlerschirm.
 *
 * `vollstaendig` beantwortet, ob noch mehr Treffer da wären: Der Server holt bis zu 3 Seiten à 100 und
 * hört auf, sobald eine Seite nicht voll ist (#1239). **Diese Rechnung gehört nicht in die Oberfläche** –
 * dort stand vorher ein geratenes `treffer.length >= 100` daneben.
 */
export interface SongSelectSuchergebnis {
  treffer: SongSelectTreffer[];
  /** Wie viele Treffer geholt wurden. Die Gesamtzahl kennt CCLI seit #1239 nicht mehr (nur die der Seite). */
  gesamt: number;
  vollstaendig: boolean;
}

/** Ein per CCLI-Nummer abgefragtes Lied – wie ein Treffer, plus Copyright fürs Anlegen. */
export interface SongSelectSong extends SongSelectTreffer {
  copyright: string | null;
}

/**
 * Ein Treffer der **Suche im Liedtext** (#322).
 *
 * Der Ausschnitt zeigt die Fundstelle – ohne ihn müsste man jedes Lied öffnen, um zu sehen, warum es
 * gefunden wurde. Er kommt aus dem Suchtext (kleingeschrieben, ohne Akkorde) und ist damit ehrlich:
 * So wurde gesucht.
 */
export interface SongTextTreffer {
  songId: number;
  name: string;
  ausschnitt: string;
}

/**
 * Ab wie vielen Zeichen im Liedtext gesucht wird – **die Zahl steht hier, weil beide Seiten sie
 * brauchen** (#378).
 *
 * Kürzere Begriffe treffen fast jedes Lied und wären nur Rauschen. Der Server prüft es ebenfalls: Eine
 * Grenze, die nur der Client zieht, umgeht jeder, der den Endpunkt direkt aufruft.
 *
 * **Sie stand vorher an vier Stellen** (`useServices`, zweimal `AllSongs`, `songTextIndex`) – jede eine
 * eigene `3`. Beim Umbau auf den Quellen-Umschalter wäre eine fünfte dazugekommen; wer die Grenze
 * später anhebt, hätte vier davon gefunden und eine vergessen.
 */
export const LIEDTEXT_SUCHE_MIN_ZEICHEN = 3;

/**
 * Die Antwort auf `GET /api/songs/:songId/liedtext-vorschau` (#379).
 *
 * **Ein Objekt, keine nackte Zeichenkette** – und `vorschau: null` ist ein eigener, gültiger Fall: „Dieses
 * Lied hat keinen Text." Die Oberfläche zeigt dann gar keine Vorschau, statt eine leere.
 *
 * Der Typ steht hier und nicht im Client, weil er über die **HTTP-Grenze** geht: Dort prüft TypeScript
 * nichts nach – `apiFetch<T>` castet nur. Am 13.08.2026 hat genau das die App zum Absturz gebracht
 * (Client erwartete eine Liste, Server lieferte ein Objekt), und der Test war grün, weil sein Mock
 * dieselbe falsche Form hatte.
 */
export interface LiedtextVorschau {
  /**
   * Das **rohe ChordPro** des Original-Notenblatts – `null`, wenn das Lied keines hat (#379).
   *
   * Bis zum 04.09.2026 kam hier ein gekürzter Textanfang (220 Zeichen, eine Zeile). Alwin: „In der
   * Vorschau wäre es cool, wenn der ganze Text scrollbar sichtbar ist – manchmal braucht man genau den
   * Chorus, um auf das Lied zu kommen." Die Abschnitte (Vers, Chorus, Bridge) baut der **Client** mit
   * `parseChordPro` – demselben Parser, der auch das Blatt zerlegt. Ein zweiter Abschnitts-Parser auf
   * dem Server wäre dieselbe Regel zweimal.
   */
  chordpro: string | null;
}

/**
 * Ein Abschnitt eines Liedtexts von CCLI (#379) – `Vers 1`, `Chorus 1`, `Bridge`, …
 *
 * CCLI liefert den Text **strukturiert** (`lyricParts`), nicht als einen Block – gemessen am 14.08.2026.
 * Das wird durchgereicht, statt es plattzumachen: Mit den Beschriftungen liest man die Vorschau so, wie
 * das Lied aufgebaut ist, und erkennt zwei Fassungen desselben Titels schneller.
 */
export interface LiedtextTeil {
  /** Die Beschriftung von CCLI, z. B. „Vers 1" oder „Chorus 1". */
  label: string;
  text: string;
}

/**
 * Der Liedtext eines SongSelect-Liedes (#379) – die Entscheidungsgrundlage in der Vorschau.
 *
 * **`disclaimer` ist nicht schmückend, sondern Pflicht.** CCLI schickt ihn mit jedem Text mit („For use
 * solely with the SongSelect Terms of Use. All rights reserved. www.ccli.com", gemessen). Wer den Text
 * anzeigt, zeigt ihn mit – deshalb steht er im Typ und nicht als hübsche Beigabe im Client.
 */
export interface SongSelectLiedtext {
  songNumber: number;
  title: string;
  authors: string[];
  /** Erste Copyright-Zeile von CCLI, falls vorhanden. */
  copyright: string | null;
  teile: LiedtextTeil[];
  disclaimer: string | null;
}

/** Ein anzeigbares Dokument (PDF oder Bild) eines Arrangements. */
export interface SongDocument {
  fileId: number;
  name: string;
  type: 'pdf' | 'image';
}

/** Komplette Setlist eines Gottesdienstes. */
export interface Setlist {
  service: Service;
  songs: SetlistSong[];
}

/** Eine Info je Dienstgruppe an einem Ablaufpunkt (`serviceGroupNotes` in ChurchTools, E6-4). */
export interface GruppenInfo {
  gruppeId: number;
  text: string;
}

/** Eine Dienstgruppe, deren Infos man sieht – für Spalten und Felder (E6-4). */
export interface InfoGruppe {
  id: number;
  name: string;
}

/** Ein einzelner Punkt im Ablaufplan – Lied, Überschrift oder sonstiger Eintrag. */
export interface AgendaItem {
  /** ID des Agenda-Eintrags in ChurchTools */
  id: number;
  title: string;
  /** ChurchTools-Typ des Punkts (z.B. 'song', 'header', 'normal'); null wenn unbekannt */
  type: string | null;
  /** true, wenn es eine Überschrift / ein Abschnitt ist */
  isHeader: boolean;
  /** Zuständige: zugesagte Personen (besetzt) + Dienstnamen offener Plätze (open), dedupliziert. */
  responsible: ResponsibleEntry[];
  /** Roher responsible-Text (z.B. „[Musik], [Predigt]") – für die Bearbeitung im Editor. */
  responsibleText: string;
  /** Song-Daten, falls dieser Punkt ein Lied ist – sonst null */
  song: SetlistSong | null;
  /** Von ChurchTools berechnete Startuhrzeit in deutscher Ortszeit (z.B. „11:05"); null wenn keine. */
  time: string | null;
  /**
   * true, wenn der Punkt VOR dem Beginn der Veranstaltung läuft (Vorlauf, #423 – z. B. Soundcheck).
   * Solche Punkte stehen immer oben am Stück; ChurchTools rechnet ihre Zeiten rückwärts ab Beginn.
   */
  vorBeginn: boolean;
  /** Dauer des Punkts in Minuten (aus CT-Sekunden gerundet); null/0 wenn nicht gepflegt. */
  durationMin: number | null;
  /** Notiz/Beschreibung des Punkts (frei, kann leer sein). */
  note: string;
  /**
   * Infos je Dienstgruppe (E6-4) – nur die, die ChurchTools dem Lesenden zeigt (gefiltert nach seinen Rechten, gemessen
   * 22.10.2026). Fehlt, wenn der Punkt keine hat.
   */
  infos?: GruppenInfo[];
  /**
   * true, wenn der Punkt **an diesem Termin weggelassen** ist (Auge in ChurchTools, E6-3b): Er bleibt im Ablauf, hat
   * hier keine Uhrzeit und zählt nicht mit (gemessen E6-3-0). Gesetzt von `ablaufZeileAus`; fehlt = nicht weggelassen.
   */
  weggelassen?: boolean;
  /**
   * true, wenn dieser Punkt neu/geändert/verschoben ist gegenüber dem Stand, den das Konto zuletzt
   * gesehen hat (#161) – der Client zeigt dann ein Schildchen und zählt ihn in der Hinweisleiste.
   * `undefined`, wenn kein Vergleichsstand existiert (nie geöffnet) oder der Abruf ohne Diff lief.
   */
  changed?: boolean;
  /** true, wenn es den Punkt im zuletzt gesehenen Stand noch gar nicht gab (Schildchen „neu"). */
  neu?: boolean;
  /**
   * true bei einem PLATZHALTER für einen seit dem letzten Ansehen ENTFERNTEN Punkt (#161 Etappe B):
   * Der Client nennt ihn in der Hinweisleiste über dem Ablauf. Solche Einträge sind nicht mehr Teil
   * des echten Ablaufs (kein Lied, nicht anklickbar) und werden nicht als Zeile gezeigt.
   */
  removed?: boolean;
}

/** Ein Eintrag der Zuständigen-Anzeige: Personenname (besetzt) oder offener Dienst-Platz. */
export interface ResponsibleEntry {
  /** Anzeigename: Personenname oder Dienstname (z.B. „Musik"). */
  label: string;
  /** true = offener Dienst-Platz (noch niemand zugesagt) – wird hervorgehoben. */
  open: boolean;
  /**
   * Kürzel für den runden Kreis rechts in der Zeile (E6-O1) – `initials` von ChurchTools, sonst aus dem Namen. Nur bei
   * Personen (gemessen E6-O0: kommt mit dem Ablauf, keine eigene Abfrage).
   */
  kuerzel?: string;
  /** Foto der Person, wo ChurchTools eins hat (`imageUrl`; lädt ohne Anmeldung, ~4 KB – gemessen E6-O0). */
  bild?: string;
  /** Der Dienst, über den die Person eingetragen ist („Ton“) – fürs Fenster hinter den Kreisen (02.11.2026). */
  dienst?: string;
}

/** Ein ChurchTools-Dienst (z.B. „Musik", „Predigt") – als Chip im Verantwortlich-Editor. */
export interface AgendaServiceOption {
  id: number;
  name: string;
}

/** Eine geparste ChordPro-Sektion (Vers, Chorus, …). */
export interface ChordProSection {
  type: string;
  label: string;
  lines: string[];
  /**
   * Weiterschalt-Punkte (`----` allein in einer Zeile, #606): Zeilen-Indizes in `lines`, VOR denen
   * ein Trenner stand. Beim Weiterschalten mit dem Pedal verhält sich so eine Stelle wie ein neuer
   * Song-Teil; zu sehen ist der Trenner nicht.
   */
  umbrueche?: number[];
}

/** Was der angemeldete Nutzer laut ChurchTools darf (steuert die sichtbare UI). */
export interface UserCapabilities {
  canViewSongs: boolean;
  canViewAgendas: boolean;
  /**
   * Irgendein `edit agenda` (oder Admin). **Ob ein bestimmter Ablauf bearbeitet werden darf, sagt erst
   * `darfAblaufBearbeiten`** (`shared/ct/ablaufRecht.ts`, #635) – das Recht hängt am Kalender des Termins.
   */
  canEditAgendas: boolean;
  /**
   * Kalender, in denen man Abläufe bearbeiten darf (`edit agenda`); `null` = alle (#635). Optional: ältere
   * Server kennen es nicht – dann gilt `canEditAgendas` wie bisher.
   */
  ablaufKalender?: number[] | null;
  /**
   * Kalender, in denen man Ablaufvorlagen bearbeiten darf (`edit agenda templates`); `null` = alle (E10). Optional:
   * ältere Server kennen es nicht – dann gibt es keinen Knopf (`vorlagenRechteAus`), ChurchTools entscheidet ohnehin.
   */
  vorlagenKalender?: number[] | null;
  canEditSongs: boolean;
  /**
   * Darf das Tempo eines Arrangements in ChurchTools speichern (#335, Phase 3b) – dasselbe
   * ChurchTools-Recht wie `canEditSongs`, aber **eigens benannt**, weil der Tempo-Weg bewusst schmal
   * ist (er kann nur das Tempo, siehe `putArrangementTempo`). So kann die ChurchTools-Extension das
   * Tempo freigeben, während die Liedverwaltung dort noch fehlt.
   */
  canEditTempo: boolean;
  /** ChurchTools-Administrator? Steuert Zugriff auf die Branding-Einstellungen. */
  isAdmin: boolean;
  /**
   * Darf Team-Notizen nutzen (eigene Anmerkungen teilen + geteilte Anmerkungen anderer ansehen) –
   * aktives Mitglied einer freigegebenen Gruppe mit freigegebener Rolle.
   */
  canUseGlobalNotes: boolean;
  /**
   * Darf CCLI SongSelect nutzen (#322) – aus dem ChurchTools-Recht `use ccli`.
   *
   * Getrennt von `canEditSongs`: Lieder bearbeiten zu dürfen heißt nicht, dass die Gemeinde eine
   * SongSelect-Lizenz hat. Ohne dieses Recht erscheint der Einstieg gar nicht erst – ein Knopf, der
   * immer scheitert, ist schlimmer als keiner.
   */
  canUseCcli: boolean;
  /**
   * Darf die Lied-Statistik sehen („Häufigkeit", „Zuletzt") – aus dem ChurchTools-Recht `view song
   * statistics` („Song-Statistik sehen"). Die Gemeinde gibt es bewusst nur den Musikern (Alwin,
   * 08.10.2026). Ohne das Recht gibt es die Reiter nicht, und der Server gibt die Statistik nicht
   * heraus – auch nicht aus seinem Zwischenspeicher, den ein Musiker gefüllt hat.
   */
  canViewSongStatistics: boolean;
  /**
   * Darf den Bereich „Verfügbarkeit" nutzen (#177) – aktives Mitglied einer der unter „Anmerkungen →
   * Gruppen-Zuweisung" gewählten Gruppen (`musicianGroupIds`), **ohne** Rollen-Filter: Die Rollen aus
   * `noteRoles` regeln nur, wer fremde Notizen sieht. Eigene Abwesenheiten darf jedes Teammitglied
   * pflegen. Leere Gruppenauswahl = Bereich aus.
   */
  canUseAvailability: boolean;
  /**
   * Weder Lieder noch Abläufe – und die Antwort ist trotzdem ECHT (#444): Irgendein anderes Recht ist
   * gesetzt. ChurchTools schickt immer alle Module, auch leer (gemessen 08.10.2026); beim Aussetzer aus
   * #99 war die ganze Antwort leer. Nur dann zeigt die App „Dir fehlen die Rechte …" statt „konnten
   * nicht geladen werden". Fehlt das Feld (ältere Server), gilt `false`.
   */
  keineLiedRechte?: boolean;
  /**
   * Sieht man alle Dienstgruppen (`siehtAlleDienstgruppen`, `shared/ct/dienstRechte.ts`)? Wenn nicht, löscht das Ändern
   * oder Umsortieren eines Ablaufpunkts unbemerkt die Gruppen-Infos der übrigen (gemessen 22.10.2026) – die App zeigt
   * dann einen Hinweis. `undefined` = unbekannt (Dienstgruppen nicht lesbar, ältere Server): kein Hinweis.
   */
  siehtAlleDienstgruppen?: boolean;
  /**
   * Die Dienstgruppen, deren Infos man sieht – für „Spalten“ und die Felder im Punkt-Fenster (E6-4). Fehlt = unbekannt
   * (Dienstgruppen nicht lesbar, ältere Server): dann keine Infos.
   */
  infoGruppen?: InfoGruppe[];
}

// ── Verfügbarkeit / Abwesenheiten (#177) ──────────────────────────────────
// Der generische Kern: nur ChurchTools-Abwesenheiten, kein Excel-Bezug (siehe
// docs/entwicklung/plan-verfuegbarkeit-phase1.md §12). Marker-Konvention in @shared/absences.

/** Eine Abwesenheit des angemeldeten Kontos, wie die App sie zeigt. */
export interface Absence {
  id: number;
  /** `YYYY-MM-DD`, einschließlich. */
  startDate: string;
  endDate: string;
  /**
   * **Uhrzeit-Fenster** als ISO-Zeitpunkte, oder `null` für „ganztägig" (22.09.2026).
   *
   * Alwin: „Wenn an einem Tag mehrere Termine sind, müssen sie einzeln als abwesend markiert werden
   * können … manchmal hab ich morgens keine Zeit kann aber nachmittags." Tagesgenau ging das nicht.
   * ChurchTools kann beides – an der Test-Instanz gemessen: Ein Eintrag mit `startTime`/`endTime`
   * wird angenommen und unverändert zurückgeliefert, ohne sie bleibt es ganztägig.
   *
   * Ein Haken an einem Termin schreibt genau dessen Zeitfenster. Ganztägige Einträge (Urlaub, alles
   * von früher, alles über das Plus) haben hier `null` und decken weiterhin **jeden** Termin des
   * Tages ab.
   */
  startTime: string | null;
  endTime: string | null;
  /** Freitext ohne Marker – für die Anzeige. */
  comment: string;
  /** Grund in lesbarer Form („Abwesend", „Urlaub", …) – siehe `grundLesbar` in `@shared/absences`. */
  reason: string | null;
  /** Grund-ID aus ChurchTools. Beim Ändern muss sie erhalten bleiben, sonst wird aus Urlaub „Abwesend". */
  reasonId: number | null;
  /**
   * Von der App oder dem Sync angelegt (Kommentar trägt den Marker `[Musikteam]`)?
   *
   * **Kein Bearbeitungsrecht** – in der App darf jeder eigene Eintrag geändert werden (Entscheidung
   * Alwin, 05.09.2026: „können wir nicht in unserer App die Daten aus ChurchTools bearbeiten?"; die
   * Messung zeigte, dass praktisch alle Bestandseinträge keinen Marker tragen). Das Kennzeichen
   * steuert zwei andere Dinge: Der **Excel-Sync** fasst nur Marker-Einträge an, und beim **Löschen**
   * eines fremden Eintrags fragt die App vorher nach.
   */
  vonApp: boolean;
}

/** Ein Abwesenheitsgrund der Gemeinde, wie ChurchTools ihn führt (Name schon lesbar). */
export interface AbsenceReason {
  id: number;
  name: string;
  /**
   * Der Grund, den die App bei neuen Einträgen vorwählt (`CHURCHTOOLS_ABSENCE_REASON_ID`, bei der
   * ECG „Abwesend"). Muss der Server sagen: ChurchTools sortiert nach eigenem `sortkey` – bei der
   * ECG steht „Krank" vorn –, und „der erste Eintrag" wäre die falsche Vorauswahl.
   */
  standard: boolean;
}

/** Was die App zum Anlegen oder Ändern schickt. Der Marker kommt serverseitig dazu. */
export interface NeueAbsence {
  startDate: string;
  endDate: string;
  /**
   * Zeitfenster als ISO-Zeitpunkte. Beide oder keins – ein halbes Fenster weist der Server ab.
   * Fehlen sie, ist der Eintrag ganztägig (Plus-Knopf, Urlaub).
   */
  startTime?: string;
  endTime?: string;
  comment?: string;
  /**
   * Gewünschter Grund (aus `GET /api/absences/reasons`). Fehlt er, nimmt der Server beim Anlegen den
   * konfigurierten Standard und beim Ändern den Grund, den der Eintrag schon hatte.
   */
  reasonId?: number;
}

/** Ein kommender Termin als Schnellauswahl – Name und Tag reichen, um sich abzumelden. */
export interface AbsenceEvent {
  id: number;
  name: string;
  /** `YYYY-MM-DD` des Termintags. */
  date: string;
  /** ISO-Startzeitpunkt (für Uhrzeit und Sortierung). */
  startDate: string;
  /**
   * ISO-Endzeitpunkt. Braucht die App, seit ein Haken das **Zeitfenster des Termins** einträgt
   * (22.09.2026) – sonst wüsste sie nicht, bis wann man fehlt. Liefert ChurchTools kein Ende, steht
   * hier der Startzeitpunkt; der Eintrag wird dann ganztägig (siehe `zeitfensterFuer`).
   */
  endDate: string;
}

/** Antwort des Login-Endpunkts. */
export interface AuthStatus {
  authenticated: boolean;
  user?: {
    id: number;
    firstName: string;
    lastName: string;
  };
}

/** Frei konfigurierbarer externer Link (z. B. zu einem anderen Gemeinde-Angebot). */
export interface SiteLink {
  /** Stabile ID (für React-Keys und Umsortieren). */
  id: string;
  /** Sichtbarer Button-/Zeilentext. */
  label: string;
  /** Zieladresse – nur http(s). */
  url: string;
  /** Zusätzlich auf der Login-Seite anzeigen (sonst nur im „Mehr"-Tab). */
  showOnLogin: boolean;
}

/**
 * Feste ChurchTools-Version: Aussehen (Farben/Logo) ist fix. Veränderbar bleibt
 * nur der Name der Gemeinde (Admin, über die Einstellungen). Wird vom Server aus
 * `site.json` gelesen/geschrieben.
 */
export interface SiteConfig {
  /**
   * Zeitzone der Gemeinde (#847) – **nur gelesen**, nie gespeichert (das Schema lässt das Feld fallen). Server:
   * `ZEITZONE`; Erweiterung: `GET /api/config` → `timezone`. `getSiteConfig` merkt sie sich für die ganze App.
   */
  zeitzone?: string;
  /** Voller App-Name (fest). */
  appName: string;
  /** Beschreibung (fest). */
  description: string;
  /** Name der Gemeinde/Organisation – einziger anpassbarer Wert. */
  orgName: string;
  /** Frei konfigurierbare externe Links (Mehr-Tab; optional auch Login-Seite). */
  links: SiteLink[];
  /**
   * Ausgewählte ChurchTools-Gruppen für globale Anmerkungen (UI-Label „Gruppen-Zuweisung" unter
   * Verwaltung → Anmerkungen; Mehrfachauswahl aus `GET /api/groups`). Reine Gruppen-Auswahl macht
   * NOCH KEIN Recht auf – erst die je Gruppe angehakten Rollen in `noteRoles` gewähren Sehen/Verwalten.
   * Leeres Array = Funktion komplett aus (nur private Anmerkungen).
   */
  musicianGroupIds: number[];
  /**
   * Rollen-Freigabe JE Gruppe (aus `musicianGroupIds`): welche `groupTypeRoleId`s dürfen
   * Team-Notizen NUTZEN (eigene teilen + geteilte ansehen). WICHTIG: leere Liste bzw. kein
   * Eintrag = NIEMAND (kein „alle"); erst das Anhaken einer Rolle gewährt das Recht. Vom Admin
   * im Mehr-Tab unter „Anmerkungen → Rollen-Zuweisung" gepflegt.
   */
  noteRoles?: NoteRolePerm[];
  /**
   * Termin-Arten für den Filter im Tab „Abwesenheiten" (#400) – vom Admin unter Verwaltung →
   * „Abwesenheiten: Termin-Arten" gepflegt. Ein Termin gehört zur **ersten** Art, deren `suchwort`
   * in seinem Namen vorkommt (Groß-/Kleinschreibung egal); alle übrigen fallen unter „Sonstige".
   * Leer = kein Filter.
   *
   * Warum nicht der ChurchTools-Kalender: Bei der ECG liegen Gottesdienst und Gebetsabend im selben
   * Kalender, und eine eigene Kategorie kennt ChurchTools an Terminen nicht (gemessen 20.09.2026).
   */
  terminArten?: TerminArt[];
  /**
   * Was ein Lied beim ersten Öffnen zeigt (Anfrage einer Gemeinde ohne ChordPro-Dateien, 07.10.2026)
   * – vom Admin unter Verwaltung → „Liedblatt: Standard-Ansicht" gewählt. `'akkorde'` (Standard):
   * die Akkord-Ansicht; Lieder **ohne** ChordPro zeigen trotzdem ihr Dokument. `'dokument'`: hat ein
   * Lied ein PDF oder Bild, wird es gezeigt. Wer bei einem Lied selbst umstellt, behält seine Wahl.
   * Die Regel steht in `client/src/utils/standardAnsicht.ts`.
   */
  standardAnsicht?: StandardAnsicht;
  /**
   * Das App-Logo oben rechts auf dem Liedblatt zeigen? (Alwin, 19.10.2026) – vom Admin unter Verwaltung
   * → „Liedblatt: Logo zeigen“ für die ganze Gemeinde. Gilt überall, wo ein Liedblatt entsteht: Anzeige,
   * „Als PDF teilen“, Liederheft, Editor-Vorschau. Fehlt es (Bestand), wird das Logo gezeigt. Die Regel
   * steht in `client/src/utils/logoAsset.ts` (`logoZeigen`).
   */
  liedblattLogo?: boolean;
  /**
   * **Nur noch ein Startwert.** Vom 13.10. bis 05.11.2026 legte ein Admin hier für alle fest, welche Termine OHNE Ablauf
   * die Terminliste zeigt (Kalender + Suchwort). Seit dem 05.11.2026 wählt das jede Person im Filter der Terminliste
   * selbst (`client/src/utils/kalenderFilter.ts`); einstellen lässt es sich nicht mehr. Gelesen werden nur noch die
   * `kalenderIds` – als „auch ohne Ablauf“ für Geräte, die noch nichts gewählt haben (`startFilter`). Das Feld bleibt
   * im Schema, damit Speichern anderer Einstellungen den Wert nicht verwirft.
   */
  ablaufAnlegen?: AblaufAnlegenRegel;
}

/** Siehe `SiteConfig.ablaufAnlegen`. */
export interface AblaufAnlegenRegel {
  kalenderIds: number[];
  suchwort: string;
}

/** Siehe `SiteConfig.standardAnsicht`. */
export type StandardAnsicht = 'akkorde' | 'dokument';

/** Eine Termin-Art für den Filter (siehe `SiteConfig.terminArten`). */
export interface TerminArt {
  /** Stabile ID (für die gemerkte Auswahl auf dem Gerät). */
  id: string;
  /** Beschriftung des Knopfs, z. B. „Gottesdienst". */
  name: string;
  /** Kommt dieser Text im Terminnamen vor, gehört der Termin zu dieser Art. */
  suchwort: string;
}

/** Rollen-Freigabe einer Gruppe für Team-Notizen (siehe `SiteConfig.noteRoles`). */
export interface NoteRolePerm {
  /** ChurchTools-Gruppen-ID (muss in `musicianGroupIds` enthalten sein). */
  groupId: number;
  /** Erlaubte `groupTypeRoleId`s. Leer = NIEMAND (in dieser Gruppe). */
  roles: number[];
}

/** Info zur neuesten veröffentlichten Version – für den dezenten Update-Hinweis in der App. */
export interface UpdateInfo {
  /** Neueste Version als reine Nummer ohne „v" (z. B. „2.3.0"); null wenn unbekannt. */
  latest: string | null;
  /** Original-Tag-Name des Releases (z. B. „v2.3.0"); null wenn unbekannt. */
  tag: string | null;
  /** Link zur Release-Note auf GitHub; null wenn unbekannt. */
  url: string | null;
}

// ── Anmerkungen (Striche + Textfelder + Zoom) ─────────────────────────────────
// EINZIGE Quelle dieser Typen: Client (services/annotations.ts, teamNotes.ts) und
// Server (services/annotations.ts) importieren von hier. Das Zod-Schema in
// annotationsController.ts wird per Compile-Wächter gegen diese Typen geprüft, damit
// beim Speichern kein Feld stillschweigend weggeschnitten wird (s. #115).

/** Ein frei platziertes Textfeld einer Anmerkung auf dem Chart. */
export interface AnnotationText {
  id: number;
  fx: number;
  fy: number;
  text: string;
  color: string;
  sizeCqh: number;
  // Absatz-Format (optional; ältere Anmerkungen kennen es nicht). MUSS end-to-end mitlaufen,
  // sonst geht es beim Server-Roundtrip verloren → normaler Text würde wieder fett (#115).
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: 'left' | 'center' | 'right';
  /**
   * **Teil-Anker** (OSN, 21.12.2026): an welchem Liedteil die Notiz hängt. Optional – Notizen ohne Anker stehen wie
   * bisher nur an `fx`/`fy` ihrer Seite; `fx`/`fy` werden auch mit Anker weiter gepflegt (ältere App-Stände).
   */
  anker?: TeilAnker;
}

/**
 * **Wo eine Text-Notiz in ihrem Liedteil steht** (OSN). Damit bleibt sie am Teil, wenn sich der Satz ändert
 * (Schriftgröße, Spalten, Tonart, Ablauf). Gerechnet wird nur in `ui/lied/rollenAbbildung.ts`
 * (`textZuAnker`/`ankerZuText`). Die Werte sind ANTEILE und nicht auf 0–1 geklemmt: Was in einer Lücke unter
 * einem Teil steht, gehört zu dessen Ende (`dy` > 1), was in der Spaltenfuge steht, hat `dx` < 0 oder > 1.
 */
export interface TeilAnker {
  /** Teil im ORIGINAL (Stelle im Text, `FlowTeil.index`); −1 = Titelkopf. */
  teil: number;
  /** Das wievielte Vorkommen des Teils im angezeigten Ablauf (0 = erstes). */
  vorkommen: number;
  /** Höhe im Teil als Anteil der Teilhöhe (Bezugspunkt wie `fy`). */
  dy: number;
  /** Lage in der Spalte als Anteil der Spaltenbreite (beim Titelkopf: der Seitenbreite). */
  dx: number;
  /** Lage-Stempel beim Speichern (`lageStempel`); leer = immer über den Anker setzen. */
  lage: string;
  /** Bei jeder Wiederholung des Teils zeigen statt nur an `vorkommen` (Alwin, 18.12.2026; fehlt = nur hier). */
  jedeWiederholung?: boolean;
}

/**
 * Gespeicherter Zoom einer Seite – **die eine Form** für Client, Server und Konto-Sync.
 *
 * `x`/`y`/`scale` ist die Pixel-Form der Zoom-Bibliothek. Seit #420 (03.10.2026) kommen `fx`/`fy`
 * dazu: welche Stelle des BLATTS in der Mitte steht (Anteile 0–1). Nur damit übersteht ein Zoom eine
 * andere Flächengröße (Vollbild, Drehen); die Pixel allein verrutschten. Beide optional, damit
 * ältere Einträge und ältere App-Stände weiter passen – die bleiben bei `x`/`y`.
 */
export interface GespeicherterZoom {
  x: number;
  y: number;
  scale: number;
  fx?: number;
  fy?: number;
}

/**
 * „Zuletzt gesehener Setlist-Stand" eines Kontos für einen Termin (#143, #161). Der Server legt ihn in
 * `seenSetlists.ts` ab, die Extension in ihren Personen-Dateien (#334) – derselbe Typ, dieselbe
 * Altersgrenze.
 */
export interface GesehenerStand {
  /** Fingerabdruck der Setlist beim letzten Ansehen. */
  hash: string;
  /** Zeitpunkt des letzten Ansehens (ms) – für die Alters-Bereinigung. */
  seenAt: number;
  /** Signatur je Punkt beim letzten Ansehen (#161) – Basis für „was hat sich geändert". Optional
   *  (ältere Einträge haben es nicht → beim nächsten Ansehen ergänzt). */
  items?: { id: number; sig: string }[];
}

/** Einträge, die länger nicht mehr angesehen wurden, fliegen raus (Termine sind vergänglich). */
export const GESEHEN_MAX_ALTER_MS = 180 * 24 * 60 * 60 * 1000; // 180 Tage

/**
 * Ein zusammenhängender Lauf eines Liedteils in einer Spalte einer A4-Seite – ein Stück des **Satzplans**
 * (`ui/lied/rollenAbbildung.ts`, dort als `Stueck`). Hier, weil die Striche einer Seite ihn mitspeichern (`StrichLage`).
 * Alle Längen in mm.
 */
export interface SatzStueck {
  /** Stelle des Teils in der angezeigten Reihenfolge (Flow). */
  teil: number;
  /**
   * Derselbe Teil im ORIGINAL (Stelle im Text, `FlowTeil.index`) – bleibt beim Umschalten der Ablaufart gleich,
   * `teil` nicht. Daran hängt der Teil-Anker einer Notiz (OSN).
   */
  original: number;
  /** Das wievielte Vorkommen von `original` im angezeigten Ablauf (0 = erstes). */
  vorkommen: number;
  seite: number;
  spalte: number;
  /** Linker Rand der Spalte. */
  x: number;
  y0: number;
  y1: number;
  /** Wie weit der Teil vor diesem Stück schon gelaufen war (bei Umbruch mitten im Teil > 0). */
  imTeil: number;
}

/**
 * **Eine gesetzte Zeile mit ihrer Herkunft** (OSN N7b, Alwin 23.12.2026: Striche bleiben an Zeile und Wort). Woher die
 * Zeile kommt (Teil, Vorkommen, Zeile im Teil) und wo in der ungebrochenen Zeile sie beginnt – so findet ein Kringel um
 * einen Akkord in einem anderen Satz dieselbe Stelle, auch wenn die Zeile dort anders umbricht. Alles in mm.
 */
export interface StrichZeile {
  seite: number;
  spalte: number;
  y0: number;
  y1: number;
  /** Teil im Original und sein Vorkommen im angezeigten Ablauf (wie `SatzStueck`). */
  original: number;
  vorkommen: number;
  /** Zeile im Teil (Stelle in seinen Textzeilen); −1 = die Überschrift des Teils. */
  zeile: number;
  /** Wo diese gesetzte Zeile in der ungebrochenen Zeile beginnt (Breite der Umbruch-Zeilen davor). */
  ab: number;
  /** Schriftgröße der Liedzeilen (pt) – waagerecht wächst alles mit ihr. */
  schrift: number;
  /**
   * Wo der Text dieser gesetzten Zeile steht (OSN N7d): Paare [Stelle in der ungebrochenen Zeile, Stelle im reinen Text]
   * in mm, je eins, wo sich der Abstand ändert. Akkorde, Ausricht-Leerzeichen und Silbentrenner schieben die Wörter in
   * „Akkorde & Text“ auseinander (gemessen bis 10 mm gegenüber „Nur Text“) – nur über den reinen Text findet ein Strich
   * in der anderen Ansicht sein Wort. Fehlt bei Lagen vor N7d und bei Überschriften: dann wie bisher.
   */
  textStellen?: number[];
}

/** Was von einem A4-Satz nötig ist, um Striche aus ihm in einen anderen umzusetzen (OSN N7). */
export interface StrichSatz {
  /** Die gesetzten Zeilen (OSN N7b); fehlt bei Lagen aus N7a – dann wandert ein Strich anteilig im Teil. */
  strichZeilen?: StrichZeile[];
  stuecke: SatzStueck[];
  /** Wo unter dem Titelkopf die Teile beginnen (Seite 1). */
  kopfEnde: number;
  spalten: number;
  seiten: number;
}

/**
 * **In welchem Satz die Striche einer Seite gemalt wurden** (OSN N7 – „Striche am Teil“). Nur damit lassen sie sich
 * in einem anderen Satz (A−/A+, Spalten, Ablauf, OS4-Größen) an ihren Teil umsetzen. Gilt nur, solange `abdruck` zum
 * gespeicherten Bild passt (`strichAbdruck`): Bild und Lage gleichen getrennt ab, und ältere App-Stände schreiben das
 * Bild, ohne die Lage anzufassen. Passt er nicht, gilt die Seite als Altbestand – die Striche bleiben, wo sie sind.
 */
export interface StrichLage {
  /** Lage-Stempel des Satzes (`lageStempel`). */
  lage: string;
  satz: StrichSatz;
  /** Fingerabdruck des Bildes (`strichAbdruck` über `strokes`). */
  abdruck: string;
}

/** Anmerkungen einer Seite, pro Konto gespeichert: Striche (PNG-DataURL) + Texte + Zoom. */
export interface PageAnnotation {
  /** Striche als PNG-DataURL (oder null = keine). */
  strokes?: string | null;
  /** In welchem Satz die Striche gemalt wurden (OSN N7); fehlt/null = Altbestand. */
  strichLage?: StrichLage | null;
  texts?: AnnotationText[];
  /** Gespeicherter Zoom der Seite. */
  zoom?: GespeicherterZoom | null;
}

/**
 * Geteilte (fremde) Anmerkungsebene beim Ansehen – wie PageAnnotation, aber ohne Zoom. **`strichLage` ist optional**
 * (OSN N7d-2): ältere App-Stände und Daten von vor N7 kennen sie nicht; eine Seite ohne gilt als Altbestand.
 */
export interface SharedPage {
  strokes: string | null;
  texts: AnnotationText[];
  strichLage?: StrichLage;
}

/** Standardwerte. `appName`/`description` sind fest; `orgName`/`links` sind anpassbar. */
export const DEFAULT_SITE_CONFIG: SiteConfig = {
  appName: 'Churchtools Musik App',
  description: 'Chord Charts aus ChurchTools',
  orgName: 'Meine Gemeinde',
  links: [],
  musicianGroupIds: [],
  terminArten: [],
  standardAnsicht: 'akkorde',
  liedblattLogo: true,
  ablaufAnlegen: { kalenderIds: [], suchwort: '' },
};

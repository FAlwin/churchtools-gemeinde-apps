/**
 * CCLI SongSelect über ChurchTools – **die Regeln für beide Auslieferungen** (#322, Extension 3b-5 #335).
 *
 * Lag bis dahin in `server/src/services/ctSongSelect.ts` und `setlistBuilder.ts`. Die App ist dabei nur
 * **Fernbedienung**: Nicht wir fragen bei CCLI an, sondern ChurchTools – der zertifizierte Partner, mit
 * dem Abo der Gemeinde und der Sitzung des Nutzers. **Suche und Liedangaben** laufen seit #1239 über die
 * REST-API `GET /api/ccli/songs…` (`SongSelectPort.lese`); **Notenblatt (ChordPro) und Akkordblatt (PDF)** über
 * `POST /api/songs/{id}/arrangements/{id}/files/ccli` (`ccliImport`, #1239/#1223). Nur die **Liedtext-Vorschau**
 * bleibt bewusst auf der alten Schnittstelle (`index.php?q=churchservice/ajax`, `SongSelectPort.anfrage`, #1239).
 * Den Aufruf macht der Aufrufer (Server: `ctGet`/`ctAjax`/`schreibe`, Browser: `ctDaten`/`ctAltAnfrage`/
 * `browserSchreiber`), hier steht, was gefragt wird und wie die Antwort zu lesen ist.
 *
 * Gemessen und begründet in `docs/entwicklung/churchtools-songselect.md`.
 */
import type {
  SongSelectLiedtext,
  SongSelectSong,
  SongSelectSuchergebnis,
  SongSelectTreffer,
} from '../types/index';
import type { AjaxMeldungen, AltPort } from './altSchnittstelle';
import type { ArrangementFileEntry } from '../types/index';
import {
  arrangementFileEntries,
  fileIdFromUrl,
  isOriginalChordpro,
  safeFileName,
} from './arrangementFiles';
import {
  dateiLoeschen,
  dateiUmbenennen,
  notenblattSchreiben,
  type CtNotenSchreiber,
} from './notenblaetter';
import { arrangementAus, type CtSchreiber } from './schreibKern';
import type { CtVerwalter } from './liedVerwaltung';
import { liedinfoBeimImport } from './liedinfoImport';
import { liedtextZuChordPro } from '../lieder/liedtextBlatt';
import type { CtArrangementFile, CtSong } from './typen';

/**
 * Der Anschluss an ChurchTools: die alte Schnittstelle (`AltPort`, nur noch für den Liedtext) **plus** ein
 * REST-Lesezugriff (#1239). `lese` bekommt den Pfad **ohne** `/api` (z. B. `/ccli/songs/4328979`) und liefert
 * den ausgepackten `data`-Teil. Es wirft Fehler mit `status` (404 = unbekannte Nummer). **Ein 401 bei gültiger
 * Sitzung ist hier „kein Recht „use ccli"" und muss vom Aufrufer als 403 gemeldet werden, nicht als Abmeldung.**
 */
export type SongSelectPort = AltPort & {
  lese(pfad: string): Promise<unknown>;
};

/**
 * Die SongSelect-Wortlaute. Getrennt von denen der Lied-Kategorien, weil ein Fehler beim Liedersuchen
 * etwas anderes ist. Wichtig ist die Trennung der letzten beiden: „ChurchTools antwortete nicht
 * lesbar" heißt, unser Vermittler klemmt; „Die Antwort von CCLI war nicht lesbar" die Gegenstelle.
 */
export const SS_MELDUNGEN: Required<AjaxMeldungen> = {
  verweigert: 'Keine Berechtigung für CCLI SongSelect in ChurchTools.',
  abgelehnt: 'ChurchTools hat die SongSelect-Anfrage abgelehnt',
  unlesbar: 'ChurchTools lieferte keine lesbare Antwort für SongSelect.',
  fehlgeschlagen: 'SongSelect-Anfrage fehlgeschlagen.',
  innenUnlesbar: 'Die Antwort von CCLI war nicht lesbar.',
};

/**
 * Ein SongSelect-Aufruf über die **alte** Schnittstelle (nur noch der Liedtext) – **mit Blick auf den inneren
 * Status von CCLI.** Die REST-Wege (`lese`) brauchen das nicht: Dort meldet ChurchTools Fehler mit eigenem
 * HTTP-Status.
 *
 * ChurchTools packt die Antwort von CCLI in seine eigene Hülle; innen steht `statusCode` (gemessen
 * 08.10.2026: `200`, `message: "Success"`). Meldet CCLI dort einen Fehler, sagt die Hülle trotzdem
 * „success" – ohne diesen Blick läse die App eine leere Trefferliste und zeigte „Keine Treffer", wo in
 * Wahrheit CCLI nicht geantwortet hat (Durchklick 08.10.2026: „Treu" ergab einmal nichts, gleich danach
 * 100 Treffer). Ein Erfolgssignal ist kein Beleg.
 */
async function ss(p: AltPort, func: string, felder: Record<string, string>): Promise<unknown> {
  const antwort = await p.anfrage(func, felder, SS_MELDUNGEN);
  const innen = antwort as { statusCode?: unknown; message?: unknown } | null;
  if (typeof innen?.statusCode === 'number' && innen.statusCode >= 400) {
    const grund = typeof innen.message === 'string' && innen.message ? ` – ${innen.message}` : '';
    throw p.fehler(
      502,
      `SongSelect hat nicht geantwortet (CCLI ${innen.statusCode}${grund}). Bitte gleich noch einmal versuchen.`,
    );
  }
  return antwort;
}

/** Was CCLI je Format meldet: Gibt es das, und deckt die Lizenz der Gemeinde es ab? */
interface CtInhalt {
  exists?: boolean;
  isAuthorized?: boolean;
}

/**
 * **Verfügbar heißt: vorhanden UND lizenziert.** `exists` allein genügt nicht – ein Knopf für etwas,
 * das CCLI dann verweigert, führt ins Leere.
 */
function verfuegbar(i: CtInhalt | undefined): boolean {
  return i?.exists === true && i.isAuthorized === true;
}

/**
 * Ein Treffer/Lied von `GET /api/ccli/songs…` – nur die Felder, die wir wirklich lesen (gemessen 02.12.2026,
 * CT 3.139.1). `songNumber` kommt als **Text**, `keys` ersetzt `defaultKey`, `copyrights` ist in der Suche leer
 * und erst bei der Einzelabfrage gefüllt. `isPublicDomain` gibt es nicht mehr.
 */
interface CtSongSelectRoh {
  songNumber?: unknown;
  title?: string;
  authors?: string[];
  copyrights?: string[];
  keys?: string[];
  content?: Record<string, CtInhalt>;
}

/**
 * Aus CCLIs Rohform unsere. **Bewusst nicht alles durchreichen:** Die Antwort enthält auch die
 * Konto-Nummer der Gemeinde bei CCLI, interne IDs und Links zur CCLI-API.
 */
function treffer(r: CtSongSelectRoh): SongSelectTreffer | null {
  // Die Nummer ist Text („4328979"). Was keine Zahl > 0 ist, wird verworfen – ein Treffer ohne Nummer
  // ließe sich weder öffnen noch einfügen.
  const nummer = Number(r.songNumber);
  if (!Number.isInteger(nummer) || nummer <= 0) return null;
  return {
    songNumber: nummer,
    title: r.title ?? '',
    authors: r.authors ?? [],
    // `keys` ist eine Liste und kann LEER sein (Lieder ohne hinterlegte Tonart, gemessen).
    defaultKey: r.keys?.[0] ?? null,
    hasLyrics: verfuegbar(r.content?.lyrics),
    hasChordPro: verfuegbar(r.content?.chordPro),
    hasChordSheet: verfuegbar(r.content?.chordSheet),
  };
}

/** Treffer je Seite – mehr erlaubt ChurchTools nicht (`limit` über 100 → 400, gemessen 02.12.2026). */
const SEITE = 100;
/** Höchstens so viele Seiten (= 300 Treffer): Bei einer unscharfen Suche bringt Seite 4 niemandem etwas. */
const MAX_SEITEN = 3;

/**
 * Nach Titel suchen – ändert nichts. **Die Suche ist unscharf** („Wo ich auch stehe" ergab 149 Treffer).
 *
 * **Gemessen 02.12.2026 (CT 3.139.1, #1239):** `GET /api/ccli/songs?query=…&limit=100&page=n` liefert
 * `{ data, meta.pagination }` – aber `meta.pagination.total` zählt nur die EINE Seite und `lastPage` ist
 * immer 1. Beides ist unbrauchbar. Deshalb: Seiten holen, **solange eine Seite voll (100) ist, höchstens 3**.
 * `vollstaendig` heißt: die letzte Seite war nicht voll; `gesamt` ist die Zahl der **geholten** Treffer –
 * die echte Gesamtzahl kennt CCLI nicht mehr.
 */
export async function songSelectSuchen(
  p: SongSelectPort,
  songTitle: string,
): Promise<SongSelectSuchergebnis> {
  const titel = songTitle.trim();
  if (!titel) throw p.fehler(400, 'Bitte einen Titel eingeben.');
  const alle: SongSelectTreffer[] = [];
  let vollstaendig = false;
  for (let seite = 1; seite <= MAX_SEITEN; seite++) {
    const roh = await p.lese(
      `/ccli/songs?query=${encodeURIComponent(titel)}&limit=${SEITE}&page=${seite}`,
    );
    const liste = Array.isArray(roh) ? (roh as CtSongSelectRoh[]) : [];
    for (const r of liste) {
      const t = treffer(r);
      if (t) alle.push(t);
    }
    if (liste.length < SEITE) {
      vollstaendig = true;
      break;
    }
  }
  return { treffer: alle, gesamt: alle.length, vollstaendig };
}

/**
 * Ein Lied per CCLI-Nummer – samt **Copyright** (steht nur hier, nicht in der Trefferliste).
 * `GET /api/ccli/songs/{nr}`; eine unbekannte Nummer ist dort ein **404** (`ccli.songnumber.not.found`).
 */
export async function songSelectLied(
  p: SongSelectPort,
  songNumber: number,
): Promise<SongSelectSong> {
  let roh: CtSongSelectRoh | null;
  try {
    roh = (await p.lese(`/ccli/songs/${songNumber}`)) as CtSongSelectRoh | null;
  } catch (e) {
    if ((e as { status?: unknown } | null)?.status === 404) {
      throw p.fehler(404, `Zur CCLI-Nummer ${songNumber} wurde nichts gefunden.`);
    }
    throw e;
  }
  const t = roh ? treffer(roh) : null;
  if (!roh || !t) {
    throw p.fehler(404, `Zur CCLI-Nummer ${songNumber} wurde nichts gefunden.`);
  }
  return { ...t, copyright: roh.copyrights?.[0] ?? null };
}

/** So liefert CCLI den Liedtext – gemessen am 14.08.2026 (`probe-ccli-lyrics.ts`). */
interface CtLyricsRoh {
  songNumber?: number;
  title?: string;
  authors?: string[];
  copyrights?: string[];
  disclaimer?: string;
  lyricParts?: { partLabel?: string; lyrics?: string }[];
}

/**
 * Den **Liedtext** holen (#379) – für die Vorschau vor dem Anlegen. Der Text kommt strukturiert in
 * `lyricParts`. ⚠️ **`disclaimer` MUSS mit angezeigt werden** – eine Lizenzbedingung. Aufs Kontingent
 * zählt ein Textabruf laut CCLI nicht (Liedtexte sind unbegrenzt); ob er in der Nutzungs-Historie
 * erscheint, ist offen – deshalb ruft die Oberfläche ihn nur für bewusst geöffnete Treffer ab.
 */
export async function songSelectLiedtext(
  p: AltPort,
  songNumber: number,
): Promise<SongSelectLiedtext> {
  const antwort = (await ss(p, 'getCCLILyrics', { songNumber: String(songNumber) })) as {
    data?: CtLyricsRoh;
  };
  const roh = antwort.data;
  if (!roh?.lyricParts) {
    throw p.fehler(404, `Zur CCLI-Nummer ${songNumber} liefert SongSelect keinen Liedtext.`);
  }
  return {
    songNumber: roh.songNumber ?? songNumber,
    title: roh.title ?? '',
    authors: roh.authors ?? [],
    copyright: roh.copyrights?.[0] ?? null,
    // Abschnitte ohne Text fallen weg – eine leere Überschrift hilft niemandem.
    teile: roh.lyricParts
      .filter((t) => (t.lyrics ?? '').trim() !== '')
      .map((t) => ({ label: (t.partLabel ?? '').trim(), text: (t.lyrics ?? '').trim() })),
    disclaimer: roh.disclaimer?.trim() ?? null,
  };
}

// ── Notenblatt und Akkordblatt: `POST …/files/ccli` (#1239, #1223) ─────────────────────────────

/**
 * Die Tonarten, die `files/ccli` annimmt (OpenAPI, gemessen 02.12.2026, CT 3.139.1) – **`B` ist das deutsche H**.
 * Alles andere lehnt ChurchTools ab; wir prüfen **vor** dem Abruf, damit kein Abruf (und kein Eintrag in der
 * Nutzungs-Historie von CCLI) für eine Tonart entsteht, die ohnehin scheitert.
 */
export const CCLI_TONARTEN = [
  'A',
  'A#',
  'A#m',
  'Ab',
  'Abm',
  'Am',
  'B',
  'B#',
  'B#m',
  'Bb',
  'Bbm',
  'Bm',
  'C',
  'C#',
  'C#m',
  'Cb',
  'Cbm',
  'Cm',
  'D',
  'D#',
  'D#m',
  'Db',
  'Dbm',
  'Dm',
  'E',
  'E#',
  'E#m',
  'Eb',
  'Ebm',
  'Em',
  'F',
  'F#',
  'F#m',
  'Fb',
  'Fbm',
  'Fm',
  'G',
  'G#',
  'G#m',
  'Gb',
  'Gbm',
  'Gm',
] as const;

export type CcliTonart = (typeof CCLI_TONARTEN)[number];

/** Ist das eine Tonart, die `files/ccli` annimmt? */
export function istCcliTonart(tonart: unknown): tonart is CcliTonart {
  return typeof tonart === 'string' && (CCLI_TONARTEN as readonly string[]).includes(tonart);
}

/** Die gängigen Tonarten, in der Reihenfolge der Tonleiter – die Auswahl im Fenster „Akkordblatt aus SongSelect“. */
const GAENGIG_DUR: readonly CcliTonart[] = [
  'C',
  'Db',
  'D',
  'Eb',
  'E',
  'F',
  'F#',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
];
const GAENGIG_MOLL: readonly CcliTonart[] = [
  'Cm',
  'C#m',
  'Dm',
  'D#m',
  'Em',
  'Fm',
  'F#m',
  'Gm',
  'G#m',
  'Am',
  'Bbm',
  'Bm',
];

/** Ist es eine Moll-Tonart? (`Am`, `Bbm` … – in der Liste der erlaubten Tonarten endet Moll immer auf `m`.) */
function istMoll(tonart: string): boolean {
  return tonart.endsWith('m');
}

/**
 * Die Tonarten, die das Fenster zur Wahl anbietet: die gängigen **in derselben Dur/Moll-Art wie die Vorgabe**
 * (ohne Vorgabe: Dur). Die Vorgabe selbst steht immer dabei, auch wenn sie ungewöhnlich ist (`C#`, `Gb`) – sonst
 * ließe sich das Arrangement nicht in seiner eigenen Tonart holen.
 */
export function ccliTonartenAuswahl(vorgabe: string | null): CcliTonart[] {
  const moll = vorgabe !== null && istMoll(vorgabe);
  const liste = [...(moll ? GAENGIG_MOLL : GAENGIG_DUR)];
  if (istCcliTonart(vorgabe) && !liste.includes(vorgabe)) liste.push(vorgabe);
  return liste;
}

/**
 * Der Auftrag an `files/ccli`: ChordPro-Notenblatt, Akkordblatt (PDF, ein- oder zweispaltig) oder **Liedtext** (#1262, legt
 * `<Titel>.txt` und `<Titel>.sng` an – ohne Tonart).
 */
export type CcliImportAuftrag =
  | { type: 'chordPro'; key: CcliTonart }
  | { type: 'chordSheet'; key: CcliTonart; columns: 1 | 2 }
  | { type: 'lyrics' };

/**
 * Was für das Notenblatt aus SongSelect geholt wird: die Akkorde (`chordPro`) oder – wenn CCLI keine hat – nur der
 * Liedtext (`liedtext`, #1262). **Entschieden wird das nur an den Format-Flags von SongSelect (`hasChordPro`,
 * `hasLyrics`), nie aus einem `catch`:** Ein 502 oder eine Zeitüberschreitung beim ChordPro-Weg heißt „antwortet nicht“,
 * nicht „hat keine Akkorde“.
 */
export type NotenblattArt = 'chordPro' | 'liedtext';

const CCLI_VERWEIGERT =
  'SongSelect liefert dieses Blatt für die Lizenz der Gemeinde nicht, oder dir fehlt in ChurchTools ein Recht („CCLI nutzen“, „Liedkategorie bearbeiten“).';

/** Was ChurchTools bei `files/ccli` je Status meldet – gemessen und aus der OpenAPI (siehe `churchtools-songselect.md`). */
const CCLI_STATUS_MELDUNGEN: Record<number, string> = {
  403: CCLI_VERWEIGERT,
  404: 'ChurchTools kennt dieses Lied, dieses Arrangement oder diese CCLI-Nummer nicht.',
  409: 'Die CCLI-Anmeldung in ChurchTools ist abgelaufen. Bitte dort CCLI SongSelect neu verbinden und es dann noch einmal versuchen.',
  422: 'Am Lied ist in ChurchTools keine CCLI-Nummer hinterlegt.',
  502: 'SongSelect antwortet gerade nicht. Bitte gleich noch einmal versuchen.',
};

/**
 * **Vorbedingung 1:** `files/ccli` nimmt die CCLI-Nummer, die **am Lied gespeichert** ist – nicht die, die wir
 * mitschicken würden. Weicht die gewünschte Nummer ab (anderes Lied gewählt, Nummer inzwischen geändert), käme
 * sonst still das Blatt eines anderen Liedes ins Arrangement. Deshalb: abbrechen, bevor etwas abgerufen wird.
 */
function ccliNummerPruefen(s: CtSchreiber, song: CtSong, songNumber: number): void {
  const gespeichert = (song.ccli ?? '').trim();
  if (!gespeichert) {
    throw s.fehler(
      409,
      'Am Lied ist in ChurchTools keine CCLI-Nummer hinterlegt. Bitte erst die Nummer eintragen.',
    );
  }
  if (Number(gespeichert) !== songNumber) {
    throw s.fehler(
      409,
      `Am Lied steht in ChurchTools die CCLI-Nummer ${gespeichert}, nicht ${songNumber}. Bitte die Nummer am Lied angleichen und es dann noch einmal versuchen.`,
    );
  }
}

/** **Vorbedingung 2:** die Tonart muss eine sein, die `files/ccli` kennt. */
function tonartPruefen(s: CtSchreiber, tonart: string): CcliTonart {
  if (!istCcliTonart(tonart)) {
    throw s.fehler(
      400,
      `SongSelect kennt die Tonart „${tonart}“ nicht. Bitte am Arrangement eine gängige Tonart setzen (z. B. G, Em oder B für H).`,
    );
  }
  return tonart;
}

/**
 * **Der eine Abruf bei `files/ccli`** – für Notenblatt und Akkordblatt. Es gibt keine zweite Fassung.
 *
 * ChurchTools legt die Datei(en) **selbst** am Arrangement an und antwortet 201 mit der Liste der angelegten Dateien
 * (gemessen 02.12.2026: `{ data: [{ id, name, filename, fileUrl, size, … }] }`, 1–2,3 s). **Ein 201 ist kein Beleg**
 * (Lehre vom 11.08.2026): Danach werden die Arrangement-Dateien **frisch gelesen**, und jede gemeldete Datei muss dort
 * per ID stehen – sonst 502, und nichts wird weiter angefasst. Liefert die frisch gelesene Liste zurück.
 *
 * Es wird nie ersetzt: ein zweiter Abruf legt eine zweite, gleichnamige Datei an.
 */
export async function ccliImport(
  s: CtSchreiber,
  songId: number,
  arrangementId: number,
  auftrag: CcliImportAuftrag,
): Promise<{ angelegt: CtArrangementFile[]; dateien: CtArrangementFile[] }> {
  const antwort = await s.schreibe(`/songs/${songId}/arrangements/${arrangementId}/files/ccli`, {
    method: 'POST',
    json: auftrag,
    verweigert: CCLI_VERWEIGERT,
    fehler: 'Das Holen aus SongSelect in ChurchTools ist fehlgeschlagen',
    statusMeldungen: CCLI_STATUS_MELDUNGEN,
  });
  const liste = (antwort as { data?: unknown } | null)?.data;
  const ids = (Array.isArray(liste) ? liste : [])
    .map((d: { id?: unknown; fileUrl?: unknown } | null) =>
      typeof d?.id === 'number'
        ? d.id
        : typeof d?.fileUrl === 'string'
          ? fileIdFromUrl(d.fileUrl)
          : null,
    )
    .filter((id): id is number => id !== null);
  const nichtDa = 'ChurchTools hat die Datei nicht angelegt. Es wurde nichts gelöscht.';
  if (ids.length === 0) throw s.fehler(502, nichtDa);

  const arr = arrangementAus(await s.song(songId), arrangementId, (st, m) => s.fehler(st, m));
  const angelegt = ids.map((id) => arr.files.find((f) => fileIdFromUrl(f.fileUrl) === id));
  if (angelegt.some((f) => f === undefined)) throw s.fehler(502, nichtDa);
  return { angelegt: angelegt as CtArrangementFile[], dateien: arr.files };
}

/**
 * Das Original-Notenblatt eines Arrangements aus SongSelect holen und **ersetzen** (#322, Schritt 9; seit #1239 über
 * `files/ccli`).
 *
 * **Reihenfolge:** Erst die Vorbedingungen (CCLI-Nummer, Tonart) – ohne Abruf. Dann `ccliImport` (ChurchTools legt
 * `<Titel>.chordpro` an = Datei X), den Text von X laden, Kopfzeilen nach ChurchTools (`liedinfoBeimImport`), dann
 * `notenblattSchreiben`: Es legt das neue Blatt an und löscht **alle** Original-ChordPro – auch X, denn es liest die
 * Liste erst bei seinem Aufruf. **ERST das Neue in der Hand, DANN das Alte löschen.**
 *
 * **Scheitert ein Schritt nach dem Import, wird nur X gelöscht** (über seine ID, Fehler dabei geschluckt) und der
 * ursprüngliche Fehler geworfen: X haben wir selbst angelegt, es wäre sonst ein zweites Original, und ein zweites
 * Original entscheidet nach der Reihenfolge in ChurchTools, welche Tonart das Blatt zeigt. Andere Dateien bleiben.
 *
 * Die Tonart: die des ARRANGEMENTS, sonst die von CCLI vorgeschlagene. Ohne beides wird abgebrochen,
 * statt eine zu raten – ein Blatt in einer zufälligen Tonart merkt man erst beim Spielen.
 */
export async function notenblattAusSongSelect(
  s: CtNotenSchreiber & CtVerwalter,
  p: SongSelectPort,
  songId: number,
  arrangementId: number,
  songNumber: number,
) {
  const song = await s.song(songId);
  const arrangement = arrangementAus(song, arrangementId, (st, m) => s.fehler(st, m));
  ccliNummerPruefen(s, song, songNumber);
  const tonart = arrangement.keyOfArrangement ?? arrangement.key ?? null;
  const ausCcli = tonart ? null : await songSelectLied(p, songNumber);
  const tonality = tonart ?? ausCcli?.defaultKey ?? null;
  if (!tonality) {
    throw p.fehler(
      400,
      'Für dieses Arrangement ist keine Tonart hinterlegt, und CCLI schlägt keine vor. Bitte zuerst eine Tonart setzen.',
    );
  }
  const key = tonartPruefen(s, tonality);

  const { angelegt } = await ccliImport(s, songId, arrangementId, { type: 'chordPro', key });
  const xIds = angelegt
    .map((f) => fileIdFromUrl(f.fileUrl))
    .filter((id): id is number => id !== null);
  try {
    const x = angelegt.find(isOriginalChordpro) ?? angelegt[0];
    // ChurchTools beginnt die Datei mit einem BOM (`\uFEFF`) vor `{title …}` (gemessen 02.12.2026). `Response.text()`
    // im Browser entfernt es, der Server liest die Bytes selbst – ohne diese Zeile wäre die erste Kopfzeile dort nicht
    // erkennbar.
    const text = (await s.dateiText(x.fileUrl)).replace(/^\uFEFF/, '');
    // Leer heißt: nichts geholt. Dann darf hinterher auch nichts ersetzt werden.
    if (text.trim().length === 0) throw p.fehler(502, 'CCLI hat kein Notenblatt geliefert.');
    // L4-4: Kopfzeilen aus SongSelect in leere ChurchTools-Felder, danach verlassen sie das Notenblatt.
    const fertig = await liedinfoBeimImport(s, songId, arrangementId, text);
    return await notenblattSchreiben(s, songId, arrangementId, fertig);
  } catch (e) {
    for (const id of xIds) await dateiLoeschen(s, id).catch(() => undefined);
    throw e;
  }
}

/**
 * **Notenblatt nur aus dem Liedtext** (#1262) – für Lieder, zu denen CCLI keine Akkorde, aber den Text hat.
 *
 * Wie `notenblattAusSongSelect`, nur mit `files/ccli {type: 'lyrics'}`: Vorbedingung CCLI-Nummer (vor dem Abruf),
 * Import (ChurchTools legt `.txt` und `.sng` an, nachgelesen), `.txt` laden, in ChordPro ohne Akkorde umwandeln
 * (`liedtextZuChordPro`), Kopfzeilen nach ChurchTools (`liedinfoBeimImport`), `notenblattSchreiben`. Eine Tonart wird
 * nicht verlangt und nicht geprüft – es geht keine an CCLI; `{key}` im Blatt ist die des Arrangements, falls gesetzt.
 *
 * **Danach werden `.txt` und `.sng` gelöscht** (Entscheidung Alwin: nur das Notenblatt bleibt) – über die IDs, die der
 * Import gemeldet hat; Fehler dabei werden geschluckt, das Blatt liegt dann schon da. **Scheitert ein Schritt nach dem
 * Import**, werden nur diese beiden gelöscht (Fehler dabei geschluckt) und der ursprüngliche Fehler geworfen.
 *
 * **Ohne Lizenzhinweis von CCLI entsteht kein Blatt** (Lizenzbedingung), ebenso nicht ohne erkannten Liedtext.
 */
export async function liedtextNotenblattAusSongSelect(
  s: CtNotenSchreiber & CtVerwalter,
  songId: number,
  arrangementId: number,
  songNumber: number,
): Promise<ArrangementFileEntry[]> {
  const song = await s.song(songId);
  const arrangement = arrangementAus(song, arrangementId, (st, m) => s.fehler(st, m));
  ccliNummerPruefen(s, song, songNumber);
  const tonart = arrangement.keyOfArrangement ?? arrangement.key ?? null;

  const { angelegt } = await ccliImport(s, songId, arrangementId, { type: 'lyrics' });
  const xIds = angelegt
    .map((f) => fileIdFromUrl(f.fileUrl))
    .filter((id): id is number => id !== null);
  const aufraeumen = async (): Promise<Set<number>> => {
    const weg = new Set<number>();
    for (const id of xIds) {
      await dateiLoeschen(s, id).then(
        () => weg.add(id),
        () => undefined,
      );
    }
    return weg;
  };

  let blatt: ArrangementFileEntry[];
  try {
    const txt = angelegt.find((f) => /\.txt$/i.test(f.name));
    if (!txt) throw s.fehler(502, 'CCLI hat keinen Liedtext geliefert.');
    const roh = await s.dateiText(txt.fileUrl);
    const { chordpro, abschnitte, lizenzhinweis } = liedtextZuChordPro(roh, tonart);
    if (abschnitte === 0) throw s.fehler(502, 'CCLI hat keinen Liedtext geliefert.');
    if (!lizenzhinweis) {
      throw s.fehler(
        502,
        'CCLI hat den Liedtext ohne Lizenzhinweis geliefert – ohne ihn wird kein Blatt angelegt.',
      );
    }
    const fertig = await liedinfoBeimImport(s, songId, arrangementId, chordpro);
    blatt = await notenblattSchreiben(s, songId, arrangementId, fertig);
  } catch (e) {
    await aufraeumen();
    throw e;
  }
  const weg = await aufraeumen();
  return blatt.filter((f) => !weg.has(f.fileId));
}

/**
 * Das Notenblatt aus SongSelect holen – **die eine Weiche** für beide Auslieferungen: `chordPro` = mit Akkorden
 * (`notenblattAusSongSelect`), `liedtext` = nur der Text (`liedtextNotenblattAusSongSelect`, #1262). Die Art bestimmt der
 * Aufrufer aus den Format-Flags (`NotenblattArt`), hier wird nichts geraten.
 */
export function notenblattNachArt(
  s: CtNotenSchreiber & CtVerwalter,
  p: SongSelectPort,
  songId: number,
  arrangementId: number,
  songNumber: number,
  art: NotenblattArt = 'chordPro',
): Promise<ArrangementFileEntry[]> {
  return art === 'liedtext'
    ? liedtextNotenblattAusSongSelect(s, songId, arrangementId, songNumber)
    : notenblattAusSongSelect(s, p, songId, arrangementId, songNumber);
}

/** Die Eingabe für das Akkordblatt (PDF) aus SongSelect (#1223). */
export interface AkkordblattAuftrag {
  songId: number;
  arrangementId: number;
  songNumber: number;
  key: string;
  columns: 1 | 2;
}

/**
 * Der Dateiname des Akkordblatts, so wie er im Arrangement steht. ChurchTools nennt es `<Liedtitel> - <Tonart>.pdf`
 * (gemessen 02.12.2026) – bei zwei Spalten **ebenfalls**, also legt es eine zweite Datei GLEICHEN Namens an. Wir
 * benennen die zweispaltige deshalb gleich um, damit beide Blätter nebeneinander unterscheidbar bleiben.
 */
export function akkordblattName(liedTitel: string, key: string, columns: 1 | 2): string {
  const basis = `${safeFileName(liedTitel)} - ${key}`;
  return columns === 2 ? `${basis} (zweispaltig).pdf` : `${basis}.pdf`;
}

/**
 * Das **Akkordblatt (PDF)** aus SongSelect ins Arrangement holen (#1223) – **zusätzlich**, nichts wird ersetzt oder
 * gelöscht. Vorbedingungen wie beim Notenblatt (CCLI-Nummer, Tonart), beide vor dem Abruf.
 *
 * **Vorab:** Gibt es schon eine Datei mit dem Namen, den es danach hätte, wird nicht geholt – ChurchTools ersetzt
 * nicht, es läge zweimal da. Wer das Blatt neu holen will, löscht die vorhandene Datei zuerst.
 *
 * Zweispaltig: Die neue Datei heißt bei ChurchTools wie die einspaltige und wird per `dateiUmbenennen` (mit Nachlesen)
 * in „… (zweispaltig).pdf“ umbenannt. **Scheitert das, bleibt die Datei liegen** (unter dem Namen von ChurchTools) –
 * sie ist gültig und gehört dem Nutzer, gelöscht wird nichts – und die Meldung sagt, wie sie jetzt heißt.
 *
 * Liefert die frische Dateiliste.
 */
export async function akkordblattAusSongSelect(
  s: CtNotenSchreiber,
  auftrag: AkkordblattAuftrag,
): Promise<ArrangementFileEntry[]> {
  const { songId, arrangementId, songNumber, columns } = auftrag;
  const song = await s.song(songId);
  const arrangement = arrangementAus(song, arrangementId, (st, m) => s.fehler(st, m));
  ccliNummerPruefen(s, song, songNumber);
  const key = tonartPruefen(s, auftrag.key);

  const name = akkordblattName(song.name, key, columns);
  if (arrangement.files.some((f) => f.name === name)) {
    throw s.fehler(
      409,
      `Das Akkordblatt in ${key}${columns === 2 ? ' (zweispaltig)' : ''} gibt es hier schon – zum Neuholen erst die vorhandene Datei löschen.`,
    );
  }

  const { angelegt, dateien } = await ccliImport(s, songId, arrangementId, {
    type: 'chordSheet',
    key,
    columns,
  });
  if (columns === 1) return arrangementFileEntries(dateien);

  const id = fileIdFromUrl(angelegt[0].fileUrl);
  const heisstJetzt = angelegt[0].name;
  try {
    if (id === null) throw s.fehler(502, 'Die Datei hat keine erkennbare ID.');
    return await dateiUmbenennen(s, songId, arrangementId, id, name);
  } catch (e) {
    const grund = e instanceof Error ? e.message : 'Unbekannter Fehler.';
    const status = (e as { status?: unknown } | null)?.status;
    throw s.fehler(
      typeof status === 'number' ? status : 502,
      `Das zweispaltige Akkordblatt wurde geholt, konnte aber nicht in „${name}“ umbenannt werden und heißt jetzt „${heisstJetzt}“. ${grund}`,
    );
  }
}

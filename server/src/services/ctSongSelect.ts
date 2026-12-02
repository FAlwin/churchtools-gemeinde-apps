/**
 * CCLI SongSelect über ChurchTools (#322) – die App als **Fernbedienung**.
 *
 * **Warum das geht, obwohl SongSelect zertifizierten Partnern vorbehalten ist:** Nicht wir fragen bei
 * CCLI an, sondern ChurchTools. Es ist der zertifizierte Partner, die Gemeinde hat das Abo, und diese
 * Datei löst nur aus, was in der ChurchTools-Oberfläche ohnehin vorhanden ist – mit dem Cookie des
 * Nutzers und seinem CSRF-Token.
 *
 * **Suche und Liedangaben laufen seit #1239 über `GET /api/ccli/songs…`** (`ccliLesen`); Liedtext und ChordPro
 * noch über die alte Schnittstelle.
 *
 * **Die alte Schnittstelle wird hier nicht selbst angesprochen.** `POST /index.php?q=churchservice/ajax`
 * ist undokumentiert und intern; sie liegt hinter `ctAjax.ts` – der einzigen Stelle, die sie kennt.
 * Bis #322/Schritt 7 stand diese Funktion privat hier, weil SongSelect ihr erster Nutzer war; mit den
 * Lied-Kategorien kam ein zweiter, und eine zweite Fassung daneben ist die Fehlerklasse, die dieses
 * Projekt am häufigsten getroffen hat. Alles andere im Projekt geht über `/api/` – siehe
 * `ctRead`/`ctWrite`.
 *
 * Vollständig gemessen und begründet in `docs/entwicklung/churchtools-songselect.md`.
 *
 * Suche und Abfrage ändern nichts und dürfen beliebig wiederholt werden; `fetchChordProText` holt nur
 * Text und legt selbst keine Datei an.
 */
import { whoamiId } from '@shared/ct/whoami';
import { HttpError } from '../middleware/errorHandler.js';
import { altPortFuer } from './ctAjax.js';
import { ctGet } from './ctHttp.js';
import {
  SS_MELDUNGEN,
  type SongSelectPort,
  songSelectChordPro,
  songSelectLied,
  songSelectLiedtext,
  songSelectSuchen,
} from '@shared/ct/songselect';
import type {
  SongSelectLiedtext,
  SongSelectSong,
  SongSelectSuchergebnis,
} from '@shared/types/index';

// Seit Phase 3b-5 (#335) stehen Aufrufe, Auswertung und Meldungen in `@shared/ct/songselect` – die
// Erweiterung spricht SongSelect mit denselben Regeln aus dem Browser an. Hier bleibt nur der Anschluss
// (`altPortFuer`: alte Schnittstelle mit dem Cookie des Nutzers, Fehlerklasse des Servers).

/**
 * **Der REST-Lesezugriff auf `/api/ccli/songs…`** (#1239) – mit der Sitzung des Nutzers.
 *
 * ⚠️ **Ein 401 heißt hier meistens „Recht „use ccli" fehlt", nicht „Sitzung abgelaufen"** (gemessen 02.12.2026,
 * CT 3.139.1: gültige Sitzung, trotzdem 401 `exception.unauthorized`). `ctGet` macht aus jedem 401 „Session
 * abgelaufen", und der Client meldet daraufhin global ab (#186) – ein Nutzer ohne SongSelect-Recht flöge bei
 * jeder Suche aus der App. Deshalb wie in der Erweiterung (`fehlerAus`) per whoami unterscheiden:
 *  - angemeldet → **403** mit `SS_MELDUNGEN.verweigert` (keine Abmeldung)
 *  - niemand angemeldet → 401, die Sitzung ist wirklich weg
 *  - unklar (whoami scheitert) → **503**: vorübergehend ist nicht ungültig, nichts abmelden
 * Alle anderen Fehler (404 unbekannte Nummer, 503 Bremse, 504) gehen unverändert durch; ein 403 von
 * ChurchTools bekommt denselben Wortlaut wie bei den anderen Wegen.
 */
async function ccliLesen(cookie: string, pfad: string): Promise<unknown> {
  try {
    return await ctGet<unknown>(cookie, `/api${pfad}`);
  } catch (e) {
    if (!(e instanceof HttpError)) throw e;
    if (e.status === 403) throw new HttpError(403, SS_MELDUNGEN.verweigert);
    if (e.status !== 401) throw e;
    let person: number | null;
    try {
      person = whoamiId(await ctGet<unknown>(cookie, '/api/whoami'));
    } catch {
      person = null;
    }
    if (person === null) {
      throw new HttpError(
        503,
        'ChurchTools antwortet gerade nicht eindeutig. Bitte gleich noch einmal versuchen.',
      );
    }
    if (person === 0) throw e;
    throw new HttpError(403, SS_MELDUNGEN.verweigert);
  }
}

/** Der Anschluss für SongSelect: alte Schnittstelle (Liedtext, ChordPro) plus REST-Lesen (#1239). */
export function songSelectPortFuer(cookie: string): SongSelectPort {
  return { ...altPortFuer(cookie), lese: (pfad) => ccliLesen(cookie, pfad) };
}

/** Nach Titel suchen (#322) – siehe `songSelectSuchen`. */
export function searchSongSelect(
  cookie: string,
  songTitle: string,
): Promise<SongSelectSuchergebnis> {
  return songSelectSuchen(songSelectPortFuer(cookie), songTitle);
}

/** Ein Lied per CCLI-Nummer (#322) – siehe `songSelectLied`. */
export function getSongSelectSong(cookie: string, songNumber: number): Promise<SongSelectSong> {
  return songSelectLied(songSelectPortFuer(cookie), songNumber);
}

/** Den Liedtext (#379) – siehe `songSelectLiedtext`. */
export function getSongSelectLyrics(
  cookie: string,
  songNumber: number,
): Promise<SongSelectLiedtext> {
  return songSelectLiedtext(altPortFuer(cookie), songNumber);
}

/** Den ChordPro-Text holen, ohne Datei (#322, Schritt 9) – siehe `songSelectChordPro`. */
export function fetchChordProText(
  cookie: string,
  auftrag: { arrangementId: number; songNumber: number; title: string; tonality: string },
): Promise<string> {
  return songSelectChordPro(altPortFuer(cookie), auftrag);
}

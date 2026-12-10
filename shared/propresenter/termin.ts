/**
 * **Welcher Termin gilt für die Brücke?** (A17-1, aus dem Prototyp `bruecke.mjs`, `aktuellerTermin`). Gemessen in A17-0 §13
 * (f): Ein Termin gilt bis eine Stunde nach seinem Ende, dann wechselt die Brücke zum nächsten mit Ablauf.
 *
 * Reihenfolge: (1) ein Termin, dessen Live-Ansicht schon läuft; (2) sonst der laufende oder nächste mit Ablauf.
 */
import { plusTage, tagPunkt } from '../ct/datum';
import { tagAusIso, uhrText } from '../ct/zeit';
import type { CtEvent } from '../ct/typen';

/** So lange gilt ein Termin nach seinem Ende noch (ms) – für das Nachgespräch, Abbau, späte Klicks. */
export const TERMIN_NACHLAUF_MS = 60 * 60_000;

/** Höchstens so viele Abläufe fragt die Brücke je Runde ab – sparsam gegen 429. */
export const HOECHSTENS_ABLAEUFE = 3;

/** Wie weit die Brücke nach vorn schaut (Tage). */
export const VORAUS_TAGE = 14;

/**
 * **Das Zeitfenster für `GET /api/events?from=…&to=…`**: gestern bis in zwei Wochen – gestern, damit ein Termin kurz vor
 * Mitternacht samt Nachlauf drin bleibt. `heute` aus `heuteImKalender()` (Uhr der Gemeinde).
 */
export function terminZeitraum(heute: string): { von: string; bis: string } {
  return { von: plusTage(heute, -1), bis: plusTage(heute, VORAUS_TAGE) };
}

type TerminZeiten = Pick<CtEvent, 'id' | 'startDate' | 'endDate'>;

/**
 * **Die Termine, deren Ablauf die Brücke abfragt:** noch nicht länger als den Nachlauf vorbei, nach Beginn sortiert,
 * höchstens `HOECHSTENS_ABLAEUFE`. Mit `fest` (Einstellung „fester Termin“, nur zum Testen) nur dieser, egal wann.
 */
export function terminKandidaten<T extends TerminZeiten>(
  termine: readonly T[],
  jetzt: number,
  fest?: number | null,
): T[] {
  return termine
    .filter((t) => (fest ? t.id === fest : Date.parse(t.endDate) > jetzt - TERMIN_NACHLAUF_MS))
    .sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate))
    .slice(0, HOECHSTENS_ABLAEUFE);
}

/**
 * **Der Termin der Brücke** unter den Kandidaten: einer mit laufender Live-Ansicht geht vor, sonst der erste mit Ablauf.
 * `hatAblauf(id)` = der Ablauf hat Punkte. `null` = kein Termin mit Ablauf.
 */
export function terminWahl<T extends TerminZeiten>(
  kandidaten: readonly T[],
  hatAblauf: (id: number) => boolean,
  liveLaeuft: ReadonlySet<number> = new Set(),
): T | null {
  const mitAblauf = kandidaten.filter((t) => hatAblauf(t.id));
  return mitAblauf.find((t) => liveLaeuft.has(t.id)) ?? mitAblauf[0] ?? null;
}

/**
 * **Der Name der Playlist** (Entscheidung Alwin 09.12.2026): nur das Datum („13.12.2026“). Haben zwei Termine am selben Tag
 * einen Ablauf, kommt die Uhrzeit dazu („13.12.2026 10:00“ / „13.12.2026 19:00“) – ohne Terminnamen. Der Tag zählt in der
 * Uhr der Gemeinde.
 *
 * Zwei Bedingungen an den Aufrufer, sonst heißen zwei Playlists gleich:
 *  - `mitAblauf` enthält **alle** Termine dieses Tages mit Ablauf – auch die, die nach dem Nachlauf nicht mehr zu den
 *    Kandidaten zählen (die Terminliste reicht ab gestern). Sonst bekäme der Abend nach 12 Uhr nur das Datum wie der Vormittag.
 *  - Der Name wird **einmal beim Anlegen** festgelegt und mit der Merkliste gemerkt, nie umbenannt – kommt später ein zweiter
 *    Ablauf am selben Tag dazu, bleibt die erste Playlist, wie sie heißt.
 */
export function playlistName(
  termin: Pick<CtEvent, 'id' | 'startDate'>,
  mitAblauf: readonly Pick<CtEvent, 'id' | 'startDate'>[],
  zeitzone: string,
): string {
  const tag = tagAusIso(termin.startDate, zeitzone);
  const geteilt = mitAblauf.some(
    (t) => t.id !== termin.id && tagAusIso(t.startDate, zeitzone) === tag,
  );
  return geteilt ? `${tagPunkt(tag)} ${uhrText(termin.startDate, zeitzone)}` : tagPunkt(tag);
}

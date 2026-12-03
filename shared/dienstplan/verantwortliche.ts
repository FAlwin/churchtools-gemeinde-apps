/**
 * **Verantwortliche eines Termins** (Dienstplaner T3c, Messung `dienstplaner-planung/docs/messung-t3.md` §3 und §5) – die
 * Regeln ohne ChurchTools-Anschluss: wer sie ändern darf, wie der Stand beim Speichern auf das frisch Gelesene
 * zusammengeführt wird und wann ChurchTools sie übernommen hat. Geschrieben wird in `dienstplaner/src/verantwortliche.ts`.
 *
 * Gemessen (02.12.2026): Die Verantwortlichen sind `adminIds` am Event (`eventAdminIds` ist nur der veraltete zweite Name –
 * `terminAdminIds` liest beide). Geschrieben wird per `PATCH /events/{id}` mit `{ adminIds }`; Setzen und Entfernen
 * schickt keine Mail. Recht: zusätzlich zum Ändern des Termins **„Stammdaten bearbeiten“** (`churchservice` „edit
 * masterdata“) – ohne das antwortet ChurchTools mit **401**, obwohl die Sitzung gültig ist.
 */

/**
 * **Hat die Person das Stammdaten-Recht?** (`GET /permissions/global` → `churchservice["edit masterdata"]`). Nur ein
 * eindeutiges `true` zählt: Eine fehlende oder anders geformte Angabe heißt „nein“ – die Zeile wird dann gar nicht angeboten.
 */
export function darfStammdaten(globaleRechte: unknown): boolean {
  const modul = (globaleRechte as { churchservice?: Record<string, unknown> } | null | undefined)
    ?.churchservice;
  return modul?.['edit masterdata'] === true;
}

/** Dieselbe Menge von Personen (Reihenfolge und Doppelte egal)? */
export function gleicheMenge(a: readonly number[], b: readonly number[]): boolean {
  const x = new Set(a);
  const y = new Set(b);
  return x.size === y.size && [...x].every((id) => y.has(id));
}

/** Hat sich die Liste im Fenster gegenüber dem Stand beim Öffnen geändert? */
export const verantwortlicheGeaendert = (
  gesehen: readonly number[],
  gewollt: readonly number[],
): boolean => !gleicheMenge(gesehen, gewollt);

/**
 * **Nur schreiben, was man selbst geändert hat.** Wer beim Öffnen (`gesehen`) dabei war und im Fenster fehlt (`gewollt`),
 * kommt aus dem frisch gelesenen Stand (`frisch`) raus; wer im Fenster neu ist, kommt hinein. Was inzwischen jemand
 * anders geändert hat, bleibt – wie `zusammenfuehren` bei Titel und Zeit. Die Reihenfolge von `frisch` bleibt, Neue
 * kommen hinten dran.
 */
export function verantwortlicheZusammenfuehren(
  gesehen: readonly number[],
  frisch: readonly number[],
  gewollt: readonly number[],
): number[] {
  const entfernt = new Set(gesehen.filter((id) => !gewollt.includes(id)));
  const dabei = new Set(frisch.filter((id) => !entfernt.has(id)));
  for (const id of gewollt) if (!gesehen.includes(id)) dabei.add(id);
  return [...dabei];
}

/**
 * **Hat ChurchTools übernommen, was geschrieben wurde?** Am frisch gelesenen Event, Reihenfolge egal. Ein Erfolgssignal
 * ist kein Beleg (Lehre vom 11.08.2026).
 */
export const verantwortlicheUebernommen = (
  stand: readonly number[],
  soll: readonly number[],
): boolean => gleicheMenge(stand, soll);

/** Name für eine Person ohne gelesenen Namen – die Nummer bleibt erhalten (vorübergehend ist nicht ungültig). */
export const personOhneName = (id: number): string => `Person ${id}`;

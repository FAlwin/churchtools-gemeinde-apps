/**
 * **Was ProPresenter und die Brücke austauschen** (A17-1). Nur die Felder, die die Regeln lesen oder schreiben – gemessen an
 * PP 22 (Messung A17 §8, §11). Alles andere an einem Eintrag reichen die Regeln unverändert weiter.
 */

/** Kennung eines Eintrags, wie `GET /v1/playlist/{id}` sie liefert. Jedes `PUT` vergibt allen Einträgen neue UUIDs (§8). */
export interface PpId {
  uuid: string;
  name: string;
  index: number;
}

/** Angaben zu einem Lied-Eintrag. Nur vollständig erlaubt – halbe Angaben lehnt ProPresenter mit 400 ab (§8). */
export interface PpPresentationInfo {
  presentation_uuid: string;
  arrangement_name: string;
  arrangement_uuid: string;
}

/** Ein Eintrag einer Playlist (`header`, `placeholder`, `presentation`, `media` …). */
export interface PpEintrag {
  id: PpId;
  type: string;
  is_hidden: boolean;
  is_pco: boolean;
  header_color?: { red: number; green: number; blue: number; alpha: number };
  presentation_info?: PpPresentationInfo;
  /** Felder, die wir nicht kennen (Medien …), bleiben beim Zurückschreiben erhalten. */
  [feld: string]: unknown;
}

/** Ein Arrangement einer Präsentation, aus `GET /v1/presentation/{uuid}` → `presentation.arrangements`. */
export interface PpArrangement {
  id: { uuid: string; name: string };
}

/** Eine Bibliothek, wie `GET /v1/library/{uuid}` sie liefert. */
export interface PpBibliothek {
  items?: { uuid: string; name: string }[];
}

/**
 * **Woran ein Eintrag der Playlist hängt** – Datenvertrag der Merkliste in der Ablage, deshalb nie umbenennen:
 * `p:<ID des Ablaufpunkts>`, `h:vor` (Kopfzeile „Vor Beginn“), `h:beginn` (Kopfzeile „Beginn“).
 */
export type Schluessel = `p:${number}` | 'h:vor' | 'h:beginn';

export const KOPF_VOR: Schluessel = 'h:vor';
export const KOPF_BEGINN: Schluessel = 'h:beginn';

export const punktSchluessel = (id: number): Schluessel => `p:${id}`;

/** Ist das ein Schlüssel (für Werte, die von außen kommen – die Ablage)? */
export const istSchluessel = (s: string): s is Schluessel =>
  /^(p:[1-9]\d*|h:vor|h:beginn)$/.test(s);

/** Die ID des Ablaufpunkts hinter einem Schlüssel – `null` für Kopfzeilen und fremde Einträge. */
export function punktIdAus(schluessel: Schluessel | null | undefined): number | null {
  if (!schluessel || !schluessel.startsWith('p:')) return null;
  const id = Number(schluessel.slice(2));
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Ein Eintrag, wie er nach dem Ablauf in der Playlist stehen soll. */
export interface SollEintrag {
  key: Schluessel;
  eintrag: PpEintrag;
}

/**
 * Ein Eintrag der Merkliste: welche UUID ProPresenter nach unserem letzten Schreiben vergeben hat, zu welchem Schlüssel er
 * gehört (`null` = fremder Eintrag des Operators) und als welcher Typ er geschickt wurde (`placeholder` → „vorbereitet“, wenn
 * er jetzt etwas anderes ist).
 */
export interface MerkEintrag {
  uuid: string;
  key: Schluessel | null;
  gesendet: string | null;
}

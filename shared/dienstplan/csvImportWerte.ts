/**
 * **Was eine Zelle der Datei bedeutet** (Scheibe Z4): Antwortwort, Datum, Uhrzeit, Termin, Name. Jede Regel ist streng –
 * was nicht sicher passt, bleibt offen. Es gibt keine Ähnlichkeitssuche.
 */
import { CSV_ANTWORT } from './verfuegbarkeitCsv';

export type CsvWert = keyof typeof CSV_ANTWORT;

/** Vergleichsform: Unicode-Form, Groß/klein und Leerraum zählen nicht. */
export const vergleichsform = (s: string): string =>
  s.normalize('NFC').replace(/\s+/g, ' ').trim().toLocaleLowerCase('de');

const WOERTER: Record<CsvWert, readonly string[]> = {
  ja: [CSV_ANTWORT.ja, 'yes', 'available', 'verfügbar'],
  vielleicht: [CSV_ANTWORT.vielleicht, 'maybe', 'falls nötig', 'if needed'],
  nein: [CSV_ANTWORT.nein, 'nein', 'no', 'nicht verfügbar', 'unavailable'],
};
const WORT = new Map(
  (Object.keys(WOERTER) as CsvWert[]).flatMap((w) =>
    WOERTER[w].map((t) => [vergleichsform(t), w] as const),
  ),
);

/** Immer die ganze Zelle: „nicht verfügbar“ ist nie „verfügbar“. `null` = unbekanntes Wort. */
export const antwortWort = (zelle: string): CsvWert | null =>
  WORT.get(vergleichsform(zelle)) ?? null;

const TAGNAME =
  '(?:(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun)\\b\\.?,?\\s*)?';
const DATUM = '(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}\\.\\s?\\d{1,2}\\.\\s?(?:\\d{4}|\\d{2}))(?!\\d)';
const ZEIT = '(\\d{1,2})[:.](\\d{2})(?::\\d{2})?(?!\\d)(?:\\s*uhr\\b)?';
const NUR_DATUM = new RegExp(`^${TAGNAME}${DATUM}$`, 'i');
const NUR_ZEIT = new RegExp(`^${ZEIT}$`, 'i');
const KOPF = new RegExp(`^${TAGNAME}${DATUM},?(?:\\s+(?:um\\s+)?${ZEIT})?[\\s,–-]*(.*)$`, 'i');

/** „29.12.2026“, „29.12.26“, „2026-12-29“ → `YYYY-MM-DD`; `null`, wenn es den Tag nicht gibt. */
function tagAus(text: string): string | null {
  const teile = text.includes('-')
    ? text.split('-')
    : text
        .split('.')
        .map((t) => t.trim())
        .reverse();
  const [j, m, t] = teile.map(Number);
  const jahr = teile[0].length === 2 ? 2000 + j : j;
  const d = new Date(Date.UTC(jahr, m - 1, t));
  if (d.getUTCMonth() !== m - 1 || d.getUTCDate() !== t) return null;
  return d.toISOString().slice(0, 10);
}

/** `HH:MM` wie in `PlanSpalte.uhrzeit`; `null`, wenn es die Zeit nicht gibt. */
function zeitAus(stunde: string, minute: string): string | null {
  if (Number(stunde) > 23 || Number(minute) > 59) return null;
  return `${stunde.padStart(2, '0')}:${minute}`;
}

/** Was die Datei über einen Termin sagt. `null` bei Uhrzeit oder Name = nicht angegeben. */
export interface TerminAngabe {
  tag: string;
  uhrzeit: string | null;
  name: string | null;
}

/** Eine Überschrift wie „So, 18.10.2026 10:00 Gottesdienst“; `null` = keine Terminspalte. */
export function terminAusKopf(text: string): TerminAngabe | null {
  const m = KOPF.exec(text.normalize('NFC').trim());
  if (!m) return null;
  const [, datum, stunde, minute, rest] = m;
  const tag = tagAus(datum);
  const uhrzeit = stunde === undefined ? null : zeitAus(stunde, minute);
  if (tag === null || (stunde !== undefined && uhrzeit === null)) return null;
  return { tag, uhrzeit, name: rest.trim() || null };
}

/** Die drei Zellen aus „eine Zeile je Person und Termin“; `null` = Datum oder Uhrzeit nicht lesbar. */
export function terminAusZellen(datum: string, uhrzeit: string, name: string): TerminAngabe | null {
  const d = NUR_DATUM.exec(datum.trim());
  const tag = d ? tagAus(d[1]) : null;
  if (tag === null) return null;
  let zeit: string | null = null;
  if (uhrzeit.trim() !== '') {
    const z = NUR_ZEIT.exec(uhrzeit.trim());
    zeit = z ? zeitAus(z[1], z[2]) : null;
    if (zeit === null) return null;
  }
  return { tag, uhrzeit: zeit, name: name.trim() || null };
}

export interface ImportTermin {
  id: number;
  tag: string;
  uhrzeit: string;
  name: string;
  abgesagt: boolean;
}

export type TerminTreffer =
  | { art: 'da'; termin: ImportTermin }
  /** `kandidaten`: die Termine am genannten Tag – zum Aussuchen von Hand. */
  | { art: 'mehrdeutig' | 'nicht-gefunden'; kandidaten: number[] };

/** Jede genannte Angabe muss passen – eine falsche Uhrzeit fällt nie still auf „nur Datum“ zurück. */
export function terminFinden(
  angabe: TerminAngabe | null,
  termine: readonly ImportTermin[],
): TerminTreffer {
  if (!angabe) return { art: 'nicht-gefunden', kandidaten: [] };
  const amTag = termine.filter((t) => t.tag === angabe.tag);
  const passend = amTag.filter(
    (t) =>
      (angabe.uhrzeit === null || t.uhrzeit === angabe.uhrzeit) &&
      (angabe.name === null || vergleichsform(t.name) === vergleichsform(angabe.name)),
  );
  if (passend.length === 1) return { art: 'da', termin: passend[0] };
  return passend.length > 1
    ? { art: 'mehrdeutig', kandidaten: passend.map((t) => t.id) }
    : { art: 'nicht-gefunden', kandidaten: amTag.map((t) => t.id) };
}

export interface ImportPerson {
  personId: number;
  name: string;
}

export type NameTreffer =
  | { art: 'da'; person: ImportPerson }
  /** Keiner oder mehrere passen – nie raten. */
  | { art: 'unklar'; kandidaten: number[] };

/** „Nachname, Vorname“ → „Vorname Nachname“ (nur bei genau einem Komma). */
function umgedreht(name: string): string | null {
  const teile = name.split(',');
  return teile.length === 2 ? `${teile[1]} ${teile[0]}` : null;
}

/** Erst genau, dann in Vergleichsform und als „Nachname, Vorname“. */
export function nameFinden(text: string, mitglieder: readonly ImportPerson[]): NameTreffer {
  let treffer = mitglieder.filter((p) => p.name === text);
  if (treffer.length === 0) {
    const gesucht = new Set(
      [text, umgedreht(text)].flatMap((n) => (n && n.trim() ? [vergleichsform(n)] : [])),
    );
    treffer = mitglieder.filter((p) => gesucht.has(vergleichsform(p.name)));
  }
  return treffer.length === 1
    ? { art: 'da', person: treffer[0] }
    : { art: 'unklar', kandidaten: treffer.map((p) => p.personId) };
}

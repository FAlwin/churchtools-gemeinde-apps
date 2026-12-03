/**
 * **Kalendertermine ändern, auch Serien – die Regeln ohne ChurchTools-Anschluss.** Der gemeinsame Baustein von
 * „Sitzung bearbeiten“ (Protokolle, K2b/K2b-2) und „Termin bearbeiten“ (Dienstplaner, T3a). Bis T3a stand er in
 * `shared/protokolle/bearbeiten.ts`; eine zweite Fassung für den Dienstplaner hätte dieselben Regeln doppelt gepflegt.
 *
 * Was hier steht, hat mit Einladungen und Protokollen nichts zu tun – nur mit dem Kalendereintrag
 * (`GET/PUT/POST /calendars/{kalender}/appointments/{id}`):
 * - **Ein `PUT` ersetzt alle Grundfelder** – was fehlt, wird geleert (gemessen 29.10.2026). Darum geht der gelesene Termin
 *   unverändert zurück, nur Titel und Zeit sind neu (`terminRumpf`).
 * - **Serien:** „Nur diese“ und „ab dieser“ **teilen** den Termin (`POST …/appointments/{id}` mit `splitDate`, `teilRumpf`);
 *   „ab dieser“ am ersten Termin lehnt ChurchTools ab (422) – dort ist es die ganze Serie. Ob ein Tag noch zur Serie
 *   gehört (`nochInSerie`), wird vor jedem Teilen geprüft, damit ein zweiter Versuch nichts doppelt anlegt.
 * - Gemessen: `protokolle-planung/docs/messung-k2b2-2026-10-29.md` und `dienstplaner-planung/docs/messung-t3.md`.
 */
import { plusTage, tageBis } from './datum';
import { ortszeitAus, tagAusIso, utcAus } from './zeit';

/**
 * Die Grundfelder eines Termins, die ein `PUT` braucht. **Ein `PUT` ersetzt sie alle** – was fehlt, wird geleert
 * (gemessen 29.10.2026: Untertitel, Beschreibung, Ort, Link). Darum wird der gelesene Termin unverändert zurückgeschickt
 * (Rundreise gemessen: nur der Titel änderte sich) und nur Titel und Zeit ersetzt. Raumbuchungen bleiben ohne Feld
 * stehen; Einladungen nur, solange `meetingrequests` fehlt.
 */
export const TERMIN_FELDER = [
  'title',
  'subtitle',
  'description',
  'link',
  'address',
  'isInternal',
  'startDate',
  'endDate',
  'repeatId',
  'repeatFrequency',
  'repeatUntil',
  'repeatOption',
  'additionals',
  'exceptions',
  'onBehalfOfPid',
] as const;

/** Der gelesene Termin (`GET …/appointments/{id}` → `data.appointment`). */
export type TerminRoh = Partial<Record<(typeof TERMIN_FELDER)[number], unknown>> & {
  signup?: unknown;
  /** Das Bild des Termins (Feld „Bild“): Objekt mit `id`, `imageUrl`, `name`, sonst `null` – wird nie zurückgeschrieben. */
  image?: unknown;
};

/**
 * **Was am Termin besonders ist:** eine Anmeldung (die bleibt in ChurchTools – die Fenster ändern den Termin nicht) oder
 * eine Serie (die Fenster fragen „nur diese“ / „ab dieser“ / „ganze Serie“). Anmeldung geht vor.
 */
export function terminSperre(t: TerminRoh): 'serie' | 'anmeldung' | null {
  if (t.signup !== null && t.signup !== undefined) return 'anmeldung';
  if (typeof t.repeatId === 'number' && t.repeatId !== 0) return 'serie';
  return null;
}

/** Alle Grundfelder wie gelesen – die eine Stelle dafür (ändern, teilen, auslassen, beenden). */
function wieGelesen(t: TerminRoh): Record<string, unknown> {
  const rumpf: Record<string, unknown> = {};
  for (const k of TERMIN_FELDER) if (t[k] !== undefined) rumpf[k] = t[k];
  rumpf.isInternal ??= false;
  return rumpf;
}

/** Der Rumpf für den `PUT`: alles wie gelesen, nur Titel, Beginn und Ende neu. */
export function terminRumpf(
  t: TerminRoh,
  neu: { titel: string; beginn: string; ende: string },
): Record<string, unknown> {
  const rumpf = wieGelesen(t);
  rumpf.title = neu.titel.trim();
  rumpf.startDate = neu.beginn;
  rumpf.endDate = neu.ende;
  return rumpf;
}

// ── Serien (Bauplan K2b-2, entschieden 29.10.2026; gemessen `messung-k2b2-2026-10-29.md`) ──────────────────────────

/** Titel oder Zeit einer Serien-Sitzung ändern: nur diese oder ab dieser (beides teilt den Termin). */
export type Umfang = 'diese' | 'ab';
/** Wie eine Änderung bei einer Serie geschrieben wird: teilen (nur diese / ab dieser) oder die ganze Serie. */
export type SerienWeg = 'teilen-diese' | 'teilen-ab' | 'serie';

/** Der Tag der Sitzung in Ortszeit der Gemeinde – so meint ChurchTools `splitDate` und `exceptions`. */
export const serienTag = (beginn: string, zeitzone: string): string => tagAusIso(beginn, zeitzone);

/** **Ist das der erste Termin der Serie?** Dann geht „ab dieser“ nicht per Teilen (gemessen: 422). */
export function ersterDerSerie(t: TerminRoh, beginn: string, zeitzone: string): boolean {
  return (
    typeof t.startDate === 'string' &&
    serienTag(beginn, zeitzone) <= serienTag(t.startDate, zeitzone)
  );
}

/**
 * Welcher Weg – `null`, wenn sich weder Titel noch Zeit (noch Kalender, falls angegeben) ändern. `umfang` kennt „ab dieser“;
 * die **ganze Serie** ist ein eigener Umfang des Dienstplaners (`'serie'`), den Protokolle nicht anbieten.
 */
export function serienWeg(
  a: { titel: boolean; zeit: boolean; kalender?: boolean },
  umfang: Umfang | 'serie',
  erster: boolean,
): SerienWeg | null {
  if (!a.titel && !a.zeit && !a.kalender) return null;
  if (umfang === 'serie') return 'serie';
  if (umfang === 'diese') return 'teilen-diese';
  return erster ? 'serie' : 'teilen-ab';
}

const daten = (x: unknown): { date: string }[] =>
  Array.isArray(x)
    ? (x as unknown[]).filter(
        (d): d is { date: string } =>
          typeof d === 'object' && d !== null && typeof (d as { date?: unknown }).date === 'string',
      )
    : [];

/**
 * **Hat der Termin diesen Tag noch?** Vor dem Teilen und Absagen geprüft – ein zweiter Versuch legte sonst einen zweiten
 * Termin an. Bleibt von einer Serie nur ein Termin übrig, macht ChurchTools daraus selbst einen **Einzeltermin**
 * (`repeatId` 0, `repeatUntil` leer – gemessen 29.10.2026; beim Prüfen in der Test-Instanz gefunden: „Serie ab hier
 * beenden“ galt deshalb als „nicht übernommen“). Dann zählt nur sein eigener Tag.
 */
export function nochInSerie(t: TerminRoh, tag: string, zeitzone: string): boolean {
  if (typeof t.repeatId !== 'number' || t.repeatId === 0)
    return typeof t.startDate === 'string' && serienTag(t.startDate, zeitzone) === tag;
  if (daten(t.exceptions).some((d) => d.date === tag)) return false;
  return typeof t.repeatUntil !== 'string' || t.repeatUntil.slice(0, 10) >= tag;
}

/**
 * **Der Rumpf zum Teilen** – der gelesene Termin mit neuem Titel und neuer Zeit, ohne Einladungsliste. „Nur diese“ wird
 * ein Einzeltermin; „ab dieser“ behält die Wiederholung, Ausnahmen und Zusatztermine davor fallen weg.
 */
export function teilRumpf(
  t: TerminRoh,
  neu: { titel: string; beginn: string; ende: string },
  umfang: Umfang,
  tag: string,
): Record<string, unknown> {
  const rumpf = terminRumpf(t, neu);
  if (umfang === 'diese')
    return {
      ...rumpf,
      repeatId: 0,
      repeatFrequency: null,
      repeatUntil: null,
      exceptions: [],
      additionals: [],
      splitDate: tag,
      splitUntilEnd: false,
    };
  return {
    ...rumpf,
    exceptions: daten(t.exceptions).filter((d) => d.date >= tag),
    additionals: Array.isArray(t.additionals)
      ? (t.additionals as { date?: unknown }[]).filter(
          (d) => typeof d.date === 'string' && d.date >= tag,
        )
      : [],
    splitDate: tag,
    splitUntilEnd: true,
  };
}

/** „Nur diese“ absagen: der Tag als Ausnahme (gemessen: keine Mail). */
export function ausnahmeRumpf(t: TerminRoh, tag: string): Record<string, unknown> {
  return { ...wieGelesen(t), exceptions: [...daten(t.exceptions), { date: tag }] };
}

/** „Serie ab hier beenden“: Ende am Vortag (gemessen: keine Mail, Zusagen bleiben). */
export function endeRumpf(t: TerminRoh, tag: string): Record<string, unknown> {
  return { ...wieGelesen(t), repeatUntil: plusTage(tag, -1) };
}

/**
 * **Wohin ein späterer Termin der Serie rückt** („ab dieser“, „ganze Serie“): um so viele Tage wie diese Sitzung, auf die
 * neue Uhrzeit und Dauer – in Ortszeit gerechnet, damit eine Zeitumstellung dazwischen nichts verschiebt.
 */
export function verschoben(
  beginn: string,
  q: { alt: string; neu: { beginn: string; ende: string } },
  zeitzone: string,
): { beginn: string; ende: string } {
  const tage = tageBis(serienTag(q.alt, zeitzone), serienTag(q.neu.beginn, zeitzone));
  const tag = plusTage(serienTag(beginn, zeitzone), tage);
  const b = utcAus(`${tag}T${ortszeitAus(q.neu.beginn, zeitzone).slice(11, 16)}`, zeitzone);
  const dauer = Date.parse(q.neu.ende) - Date.parse(q.neu.beginn);
  return { beginn: b, ende: new Date(Date.parse(b) + dauer).toISOString().replace('.000Z', 'Z') };
}

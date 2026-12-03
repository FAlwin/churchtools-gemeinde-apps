/**
 * **Eine Sitzung bearbeiten** (Bauplan K2b, entschieden 29.10.2026) – die Regeln ohne ChurchTools: was sich geändert
 * hat, wer welche Mail bekommt, wie der Termin zurückgeschrieben wird und was beim Absagen aus dem Protokoll wird.
 * Geschrieben wird in `protokolle/src/bearbeiten.ts`. Gemessen: `protokolle-planung/docs/messung-k2b-2026-10-29.md`.
 *
 * Was ChurchTools mailt (gemessen 29.10.2026, je Eingeladenem außer dem, der ändert):
 * - Termin-`PUT` **ohne** Einladungsliste – nie; Zusagen bleiben.
 * - `PUT` **mit** Liste und neuer Zeit – „Termin geändert“, Zusagen gehen auf offen zurück („Alle neu einladen“).
 * - Einladen – „Neue Besprechungsanfrage“; Ausladen und Termin löschen – „Termin gelöscht“.
 */
import { ortszeitAus } from '../ct/zeit';
import { terminRumpf as terminBasisRumpf, type SerienWeg, type TerminRoh } from '../ct/terminSerie';
import { minute, type Sitzung } from './sitzungen';
import { mailsAnAndere } from './einladungsmail';
import { OHNE_VORBILD, type Planung } from './planen';
import type { ProtokollKopf } from './speicher';

// Die Regeln für Kalendertermine und Serien stehen seit Dienstplaner T3a in `@shared/ct/terminSerie` (gemeinsam mit dem
// Dienstplaner) – die Protokolle holen sie weiterhin von hier, die Aufrufer bleiben, wie sie sind.
export {
  TERMIN_FELDER,
  ausnahmeRumpf,
  endeRumpf,
  ersterDerSerie,
  nochInSerie,
  serienTag,
  serienWeg,
  teilRumpf,
  terminSperre,
  verschoben,
  type SerienWeg,
  type TerminRoh,
  type Umfang,
} from '../ct/terminSerie';

/** Was im Fenster steht, aus der Sitzung, wie sie ist (Dauer aus dem Termin, sonst zwei Stunden). */
export function planungVon(
  s: Pick<Sitzung, 'titel' | 'beginn' | 'ende'>,
  zeitzone: string,
): Planung {
  const lokal = ortszeitAus(s.beginn, zeitzone);
  const minuten = s.ende ? Math.round((Date.parse(s.ende) - Date.parse(s.beginn)) / 60_000) : 0;
  return {
    titel: s.titel,
    tag: lokal.slice(0, 10),
    uhrzeit: lokal.slice(11, 16),
    dauer: minuten > 0 ? minuten : OHNE_VORBILD.dauer,
  };
}

export interface Aenderung {
  titel: boolean;
  /** Beginn oder Ende (Dauer) – nur dann fragt das Fenster „Alle neu einladen?“. */
  zeit: boolean;
  dazu: number[];
  weg: number[];
}

/** **Was hat sich geändert?** Eingeladene als Personen-IDs, vorher (aus dem Termin) und nachher (im Fenster). */
export function aenderungVon(q: {
  alt: { titel: string; beginn: string; ende?: string };
  neu: { titel: string; beginn: string; ende: string };
  vorher: readonly number[];
  nachher: readonly number[];
}): Aenderung {
  const vorher = new Set(q.vorher);
  const nachher = new Set(q.nachher);
  return {
    titel: q.neu.titel.trim() !== q.alt.titel.trim(),
    zeit:
      minute(q.neu.beginn) !== minute(q.alt.beginn) ||
      (q.alt.ende !== undefined && minute(q.neu.ende) !== minute(q.alt.ende)),
    dazu: [...nachher].filter((p) => !vorher.has(p)),
    weg: [...vorher].filter((p) => !nachher.has(p)),
  };
}

export const istLeer = (a: Aenderung): boolean =>
  !a.titel && !a.zeit && !a.dazu.length && !a.weg.length;

/** Wie viele Mails ChurchTools verschickt – wer selbst ändert, bekommt keine (gemessen 28./29.10.2026). */
export function mailsVon(
  a: Aenderung,
  q: { nachher: readonly number[]; neuEinladen: boolean; ich: number },
): { geaendert: number; eingeladen: number; ausgeladen: number } {
  const andere = (liste: readonly number[]) => mailsAnAndere(liste, q.ich);
  const dazu = new Set(a.dazu);
  return {
    geaendert: a.zeit && q.neuEinladen ? andere(q.nachher.filter((p) => !dazu.has(p))) : 0,
    eingeladen: andere(a.dazu),
    ausgeladen: andere(a.weg),
  };
}

/**
 * **Beginn und Ende einer Sitzung aus dem gelesenen Termin.** Bei einer Serie ist der gelesene Beginn der des ersten
 * Termins – dann bleibt der Beginn dieser Sitzung, die Dauer kommt vom Termin. Die eine Stelle dafür: Fenster „Sitzung
 * bearbeiten“ und Sitzungen hinter dem Lesefenster der Liste (`lesen.ts`).
 */
export function zeitAusTermin(t: TerminRoh, beginn: string): { beginn: string; ende?: string } {
  const start = typeof t.startDate === 'string' ? t.startDate : null;
  const schluss = typeof t.endDate === 'string' ? t.endDate : null;
  if (typeof t.repeatId === 'number' && t.repeatId !== 0)
    return start && schluss
      ? {
          beginn,
          ende: new Date(Date.parse(beginn) + Date.parse(schluss) - Date.parse(start))
            .toISOString()
            .replace('.000Z', 'Z'),
        }
      : { beginn };
  return { beginn: start ?? beginn, ...(schluss ? { ende: schluss } : {}) };
}

/**
 * Der Rumpf für den `PUT`: alles wie gelesen, nur Titel, Beginn und Ende neu; Einladungsliste nur, wenn angegeben. Die
 * Grundregel steht in `@shared/ct/terminSerie` (`terminRumpf`) – hier kommt nur die Einladungsliste der Sitzung dazu.
 */
export function terminRumpf(
  t: TerminRoh,
  neu: { titel: string; beginn: string; ende: string },
  einladen?: readonly number[],
): Record<string, unknown> {
  const rumpf = terminBasisRumpf(t, neu);
  if (einladen) rumpf.meetingrequests = einladen.map((inviteeId) => ({ inviteeId }));
  return rumpf;
}

/**
 * **Was beim Absagen aus dem Protokoll wird** (entschieden 29.10.2026): Ein nur geplantes verschwindet mit dem Termin;
 * ein begonnenes bleibt als Entwurf ohne Termin und Treffen. Ein freigegebenes wird nicht angefasst (dort gibt es kein
 * Absagen).
 */
export function kopfNachAbsage(kopf: ProtokollKopf): 'loeschen' | ProtokollKopf | null {
  if (kopf.status === 'geplant') return 'loeschen';
  if (kopf.status === 'entwurf') return { ...kopf, termin: null, treffen: null };
  return null;
}

// ── Serien (Bauplan K2b-2, entschieden 29.10.2026; gemessen `messung-k2b2-2026-10-29.md`) ──────────────────────────
//
// Einladungen gelten in ChurchTools für die ganze Serie – Ein-/Ausladen bleibt deshalb immer bei der Serie. Titel oder
// Zeit einer Sitzung ändern: „Nur diese“ oder „Ab dieser“. Beides **teilt** den Termin (`POST …/appointments/{id}` mit
// `splitDate`). Geteilt wird **ohne** Einladungsliste – mit Liste mailt ChurchTools irreführend „Wöchentlicher Termin …
// bis <altes Ende> wurde geändert“. Der neue Termin hat dann keine Einladungen; jeder wird einzeln eingeladen (Mail
// „Neue Besprechungsanfrage … am <Datum>“) – Pflicht, sonst fiele die Sitzung aus der Liste. „Ab dieser“ am ersten
// Termin lehnt ChurchTools ab (422) – dort ist es eine Änderung der ganzen Serie wie in K2b-1.

/** Absagen bei einer Serie: nur diese (Ausnahme, still), ab hier beenden (still), ganze Serie löschen (Mail). */
export type SerienAbsage = 'diese' | 'ab' | 'serie';

/**
 * **Mails bei einer Serie.** Geteilt bekommt jeder Eingeladene (außer mir) „Neue Besprechungsanfrage“ für den neuen
 * Termin; bei „nur diese“ gehen Ein-/Ausladen zusätzlich an die Serie. Ohne Teilen wie beim Einzeltermin.
 */
export function mailsSerie(
  a: Aenderung,
  weg: SerienWeg | null,
  q: { nachher: readonly number[]; neuEinladen: boolean; ich: number },
): { geaendert: number; eingeladen: number; ausgeladen: number } {
  if (weg === null || weg === 'serie') return mailsVon(a, q);
  const andere = mailsAnAndere(q.nachher, q.ich);
  return {
    geaendert: 0,
    eingeladen: andere,
    ausgeladen: weg === 'teilen-diese' ? mailsAnAndere(a.weg, q.ich) : 0,
  };
}

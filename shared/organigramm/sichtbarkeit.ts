/**
 * **Was das Organigramm zeigt – für alle** (Bauplan O7b-7, Entwurf `o7b-6-7-v1.html`, entschieden 29.10.2026):
 * Gruppen-Admins blenden Gruppentypen und einzelne Gruppen für alle aus, im Reiter, in der Präsentation und in der PDF.
 * Eine ausgeblendete Gruppe (oder ein Typ) nimmt alles mit, was darunter hängt. Seit 30.10.2026 der einzige Weg – die
 * Typ-Schildchen je Gerät sind weg. In ChurchTools selbst ändert sich nichts.
 *
 * Gespeichert wird nur, WAS ausgeblendet ist (IDs); Gruppen und Typen, die es nicht mehr gibt, stören nicht.
 *
 * Seit #915 Scheibe C (12.11.2026) auch, wie viel **Personen ohne Leitung** von den Personen höchstens sehen
 * (`personen`). Ein Wert von vorher hat das Feld nicht – dann alle Namen, wie bisher.
 */
import { PERSONEN_STUFEN, type PersonenStufe } from './personen';

export const SICHT_ART = { art: 'organigramm-sichtbar', fassung: 1 };

export interface Sichtbarkeit {
  /** Für alle ausgeblendete Gruppentypen. */
  typen: number[];
  /** Für alle ausgeblendete Gruppen – samt ihren Untergruppen. */
  gruppen: number[];
  /** Was Personen ohne Leitung höchstens von den Personen sehen (außerhalb dessen, was sie leiten). */
  personen: PersonenStufe;
}

export const ALLES_SICHTBAR: Sichtbarkeit = { typen: [], gruppen: [], personen: 'alle' };

/**
 * Die Stufe aus dem Speicher: fehlt sie (Wert von vor Scheibe C), alle Namen; ist sie unbekannt (etwa von einer
 * späteren Fassung), vorsichtshalber keine Namen – eine Anzeige-Regel darf im Zweifel weniger zeigen, nie mehr.
 */
const stufeAus = (x: unknown): PersonenStufe =>
  x === undefined
    ? 'alle'
    : PERSONEN_STUFEN.includes(x as PersonenStufe)
      ? (x as PersonenStufe)
      : 'zahl';

export const ids = (x: unknown): number[] | null =>
  Array.isArray(x) && x.every((n) => Number.isInteger(n) && (n as number) > 0)
    ? [...new Set(x as number[])].sort((a, b) => a - b)
    : null;

/** Ein gespeicherter Wert – `null`, wenn er nicht dieses Format hat. */
export function sichtbarkeitAus(roh: unknown): Sichtbarkeit | null {
  if (!roh || typeof roh !== 'object') return null;
  const r = roh as Record<string, unknown>;
  const typen = ids(r.typen);
  const gruppen = ids(r.gruppen);
  return typen && gruppen ? { typen, gruppen, personen: stufeAus(r.personen) } : null;
}

/** Ist überhaupt etwas für alle ausgeblendet? */
export const etwasAusgeblendet = (s: Sichtbarkeit) => s.typen.length > 0 || s.gruppen.length > 0;

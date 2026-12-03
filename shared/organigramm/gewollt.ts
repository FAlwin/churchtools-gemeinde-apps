/**
 * **„Gewollt“ – abgehakte Mehrfach-Obergruppen** (O10-3, #1255): Eine Gruppe, die unter mehreren Obergruppen hängt, steht im
 * Reiter Hinweise (`hinweise.ts`), bis eine Leitung sie als gewollt abhakt – **für alle**. Gespeichert wird je Gruppe, unter
 * WELCHEN direkten Obergruppen sie gerade hängt (IDs, aus den ungefilterten Gruppendaten): Ein Haken gilt nur, solange die
 * Obergruppen dieselben sind. Hängt die Gruppe später anders, taucht sie wieder auf – dann wurde nicht das geprüft, was jetzt
 * dasteht.
 *
 * Mehrere Leitungen schreiben denselben Wert. `aendereGewollt` macht aus „ich hake diese eine Gruppe ab“ eine Änderung, die
 * sich auf JEDEN Stand anwenden lässt – bei einem Konflikt wird sie auf den frischen Stand gelegt und einmal erneut
 * gespeichert, statt den der anderen zu überschreiben.
 */
import type { SpeicherGrund, Versioniert } from '../ct/versionierterWert';
import { ids } from './sichtbarkeit';

export const GEWOLLT_ART = { art: 'organigramm-gewollt', fassung: 1 };

/** Eine abgehakte Gruppe, samt den direkten Obergruppen, unter denen sie beim Abhaken hing (aufsteigend). */
export interface Gewollt {
  gruppeId: number;
  obergruppen: number[];
}

/** Der ganze gespeicherte Wert. */
export interface Gewolltes {
  gruppen: Gewollt[];
}

export const NICHTS_GEWOLLT: Gewolltes = { gruppen: [] };

/**
 * Ein gespeicherter Wert – `null`, wenn er nicht dieses Format hat (auch bei doppelten Gruppen oder einer Gruppe ohne
 * Obergruppe: das schreiben wir nie). Wer `null` bekommt, darf den Wert nicht überschreiben.
 */
export function gewolltAus(roh: unknown): Gewolltes | null {
  if (!roh || typeof roh !== 'object' || !Array.isArray((roh as { gruppen?: unknown }).gruppen)) {
    return null;
  }
  const liste: Gewollt[] = [];
  for (const e of (roh as { gruppen: unknown[] }).gruppen) {
    if (!e || typeof e !== 'object') return null;
    const { gruppeId, obergruppen } = e as { gruppeId?: unknown; obergruppen?: unknown };
    const o = ids(obergruppen);
    if (!Number.isInteger(gruppeId) || (gruppeId as number) <= 0 || !o || o.length === 0) {
      return null;
    }
    if (liste.some((x) => x.gruppeId === gruppeId)) return null;
    liste.push({ gruppeId: gruppeId as number, obergruppen: o });
  }
  return { gruppen: liste.sort((a, b) => a.gruppeId - b.gruppeId) };
}

const sortiert = (x: readonly number[]) => [...new Set(x)].sort((a, b) => a - b);
const gleich = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((n, i) => n === b[i]);

/** Ist die Gruppe abgehakt – und hängt sie noch unter genau den Obergruppen von damals? EINE Regel für Karte und Zeile. */
export function istGewollt(
  g: Gewolltes | null,
  gruppeId: number,
  obergruppen: readonly number[],
): boolean {
  const e = g?.gruppen.find((x) => x.gruppeId === gruppeId);
  return !!e && gleich(e.obergruppen, sortiert(obergruppen));
}

/** Die Gruppe abhaken; ein älterer Eintrag derselben Gruppe (andere Obergruppen) wird ersetzt, nicht ergänzt. */
export function gewolltSetzen(
  g: Gewolltes | null,
  gruppeId: number,
  obergruppen: readonly number[],
): Gewolltes {
  const rest = (g?.gruppen ?? []).filter((x) => x.gruppeId !== gruppeId);
  return {
    gruppen: [...rest, { gruppeId, obergruppen: sortiert(obergruppen) }].sort(
      (a, b) => a.gruppeId - b.gruppeId,
    ),
  };
}

/** Den Haken zurücknehmen. */
export function gewolltEntfernen(g: Gewolltes | null, gruppeId: number): Gewolltes {
  return { gruppen: (g?.gruppen ?? []).filter((x) => x.gruppeId !== gruppeId) };
}

/** Was ein Speichern liefert – `jetzt` ist beim Konflikt das, was inzwischen dasteht (noch nicht geprüft). */
export type GewolltSpeichern = (
  inhalt: Gewolltes,
  erwartet: number | null,
) => Promise<
  | { ok: true; daten: Versioniert<Gewolltes> | null }
  | { ok: false; grund: SpeicherGrund; jetzt?: Versioniert<Gewolltes> | null }
>;

export type GewolltErgebnis =
  | { ok: true; daten: Versioniert<Gewolltes> }
  /**
   * `unlesbar`: Es steht etwas da, das wir nicht lesen – NICHT überschrieben. `jetzt`: der geprüfte Stand, der inzwischen
   * dasteht (nur wenn bekannt und lesbar).
   */
  | { ok: false; grund: SpeicherGrund | 'unlesbar'; jetzt?: Versioniert<Gewolltes> | null };

/**
 * **Eine Änderung speichern – mit einer Wiederholung bei Konflikt.** `stand` ist der gesehene Wert (`null` = es gab keinen),
 * `aendern` legt die EIGENE Änderung (ein Haken) auf einen beliebigen Stand. Steht inzwischen ein anderer Wert da, wird
 * dieser geprüft (`gewolltAus` – unlesbar = nichts schreiben), die Änderung darauf angewendet und genau einmal erneut
 * gespeichert. Ein zweiter Konflikt wird gemeldet, nicht weiter versucht.
 */
export async function aendereGewollt(
  stand: Versioniert<Gewolltes> | null,
  aendern: (g: Gewolltes | null) => Gewolltes,
  speichern: GewolltSpeichern,
): Promise<GewolltErgebnis> {
  let basis: Versioniert<Gewolltes> | null = stand;
  for (let versuch = 0; versuch < 2; versuch++) {
    const r = await speichern(aendern(basis?.inhalt ?? null), basis?.version ?? null);
    if (r.ok) {
      return r.daten ? { ok: true, daten: r.daten } : { ok: false, grund: 'nicht-angekommen' };
    }
    if (r.grund !== 'konflikt' || r.jetzt === undefined) return { ok: false, grund: r.grund };
    const jetzt = geprueft(r.jetzt);
    if (jetzt === 'unlesbar') return { ok: false, grund: 'unlesbar' };
    if (versuch === 1) return { ok: false, grund: 'konflikt', jetzt };
    basis = jetzt;
  }
  return { ok: false, grund: 'konflikt' };
}

/** Den Wert, der nach einem Konflikt dasteht, streng lesen: `inhalt` ist hier noch ungeprüft. */
function geprueft(v: Versioniert<Gewolltes> | null): Versioniert<Gewolltes> | null | 'unlesbar' {
  if (v === null) return null;
  const inhalt = gewolltAus(v.inhalt);
  return inhalt ? { ...v, inhalt } : 'unlesbar';
}

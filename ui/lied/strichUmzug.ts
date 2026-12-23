/**
 * **Umzug der Striche in einen anderen Satz – was auf welche Seite kommt** (OSN N7b). Reine Rechnung auf den
 * Verschiebungen von `stricheUmsetzen`; gezeichnet und geschrieben wird in der App (`utils/stricheImSatz.ts`,
 * `services/annotations.ts`).
 *
 * Regeln (Vorschlag „N7“):
 * - Eine Seite, deren Striche alle an ihrer Stelle bleiben und die nichts von anderen Seiten bekommt, wird nicht
 *   angefasst – auch keine neue Lage (Altbestand bleibt Altbestand, eine Seite außerhalb des Satzes behält ihre).
 * - Jede andere Seite des neuen Satzes bekommt genau das, was jetzt auf ihr steht, und die neue Lage; nichts = leeren.
 * - Eine Seite, die es im neuen Satz nicht gibt (das Lied ist geschrumpft), behält ihre **alte** Lage mit dem, was auf
 *   ihr stehen bleibt – sonst bekäme sie eine Lage, deren Seite es nicht gibt, und ihre Striche fänden nie zurück.
 */
import type { StrichLage } from '@shared/types/index';
import type { Verschiebung } from './strichGruppen';

/** Was eine Seite nach dem Umzug trägt. */
export interface SeitenUmzug {
  seite: number;
  /** Was auf ihr steht (Quelle, Bildpunkte, Versatz in mm) – leer = die Seite wird geleert. */
  teile: Verschiebung[];
  /** `neu` = die Lage des neuen Satzes; sonst die alte Lage der Seite (bzw. `null` ohne). */
  lage: 'neu' | StrichLage | null;
}

/** Bleibt diese Verschiebung, wo sie ist? */
function steht(v: Verschiebung): boolean {
  return v.nach === v.von && v.dx === 0 && v.dy === 0 && (v.skala ?? 1) === 1;
}

/**
 * **Welche Seiten der Umzug schreibt.** `quellen` = die gespeicherten Seiten mit ihrer (gültigen) Lage, `seitenNeu` =
 * Seitenzahl des neuen Satzes. Leer, wenn nichts wandert.
 */
export function umzugsPlan(
  verschiebungen: readonly Verschiebung[],
  quellen: readonly { seite: number; lage: StrichLage | null }[],
  seitenNeu: number,
): SeitenUmzug[] {
  const lageVon = new Map(quellen.map((q) => [q.seite, q.lage]));
  const seiten = new Set<number>([...lageVon.keys(), ...verschiebungen.map((v) => v.nach)]);
  const out: SeitenUmzug[] = [];
  for (const seite of [...seiten].sort((a, b) => a - b)) {
    const teile = verschiebungen.filter((v) => v.nach === seite);
    const eigene = verschiebungen.filter((v) => v.von === seite);
    const unveraendert =
      lageVon.has(seite) && eigene.every(steht) && teile.every((v) => v.von === seite);
    if (unveraendert) continue;
    out.push({ seite, teile, lage: seite < seitenNeu ? 'neu' : (lageVon.get(seite) ?? null) });
  }
  return out;
}

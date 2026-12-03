/**
 * **„Auch unter …“** (O10-2, #1250): Hängt eine Gruppe unter mehreren Obergruppen, steht sie im Baum an jeder Stelle
 * (Schlüssel = Pfad, siehe `ansichten.ts`). Hier steht die Rechnung dazu – ohne Oberfläche:
 *
 * - **Wie viele Obergruppen?** Gezählt werden die verschiedenen **direkten** Obergruppen im gezeigten Baum (ohne
 *   Ausgeblendetes). Eine Gruppe, die nur doppelt steht, weil eine ihrer Obergruppen zwei Eltern hat, hat EINE
 *   Obergruppe und bekommt kein Zeichen.
 * - **Welche Stellen?** Je direkter Obergruppe die erste Stelle im Baum, an der die Gruppe genau darunter steht.
 * - **Darf man hinspringen?** Nicht während einer Suche (der Baum ist dann gefiltert) und nicht außerhalb von „Bereich“.
 *
 * Pfade, Kinder und die Gemeinde kommen aus `ansichten.ts` (`pfadKind`, `GEMEINDE`) – hier wird nichts davon nachgebaut.
 */
import type { Knoten } from './gruppen';
import { GEMEINDE, pfadKind } from './ansichten';

/** Ab so vielen verschiedenen direkten Obergruppen bekommt die Gruppe das Zeichen „2×“. */
export const MEHRFACH_AB = 2;

/** Eine Stelle einer Gruppe im Baum, bestimmt durch ihre direkte Obergruppe. */
export interface Stelle {
  /** Die direkte Obergruppe dieser Stelle. */
  obergruppeId: number;
  /** Pfad der Gruppe an dieser Stelle (`10/7/12`) – der Schlüssel im Baum. */
  pfad: string;
  /** Namen der Obergruppen von oben bis zur direkten Obergruppe („Gottesdienst“, „Musik“). */
  weg: string[];
}

/** Warum man nicht hinspringen kann – `null`, wenn es geht. */
export type Sperre = 'suche' | 'bereich' | null;

/** Je Gruppe die Stellen, nach ihrer direkten Obergruppe getrennt (erste Stelle je Obergruppe), in Reihenfolge des Baums. */
function stellenJeGruppe(baum: readonly Knoten[]): Map<number, Stelle[]> {
  const je = new Map<number, Stelle[]>();
  const lauf = (k: Knoten, pfad: string, weg: string[]) => {
    for (const c of k.kinder) {
      const p = pfadKind(pfad, c.gruppe.id);
      // Ein Platzhalter (O10-4) ist keine Gruppe: Er bekommt kein „2×“ und keine Stellen – seine Untergruppen schon (mit
      // „Gruppe, die du nicht sehen kannst“ im Weg, wie der Baum sie zeigt).
      const stellen = je.get(c.gruppe.id) ?? [];
      if (!c.verborgen && !stellen.some((s) => s.obergruppeId === k.gruppe.id)) {
        stellen.push({ obergruppeId: k.gruppe.id, pfad: p, weg });
        je.set(c.gruppe.id, stellen);
      }
      lauf(c, p, [...weg, c.gruppe.name]);
    }
  };
  for (const b of baum) lauf(b, String(b.gruppe.id), [b.gruppe.name]);
  return je;
}

/** Gruppe → ihre Stellen – nur die Gruppen mit mindestens `MEHRFACH_AB` verschiedenen direkten Obergruppen. EINE Zählregel. */
export function mehrfachWege(baum: readonly Knoten[]): Map<number, Stelle[]> {
  const out = new Map<number, Stelle[]>();
  for (const [id, stellen] of stellenJeGruppe(baum)) {
    if (stellen.length >= MEHRFACH_AB) out.set(id, stellen);
  }
  return out;
}

/** Gruppe → Zahl der verschiedenen direkten Obergruppen – nur die Gruppen mit mindestens `MEHRFACH_AB`. */
export function mehrfachStellen(baum: readonly Knoten[]): Map<number, number> {
  return new Map([...mehrfachWege(baum)].map(([id, stellen]) => [id, stellen.length]));
}

/** Der Weg einer Stelle als Text: „Gottesdienst › Technik“ – für Gruppenfenster und Hinweis EINE Schreibweise. */
export const wegText = (weg: readonly string[]): string => weg.join(' › ');

/** Die Obergruppe, unter der der Pfad steht (vorletzter Teil) – `null` bei einem Bereich. */
export function obergruppeAmPfad(pfad: string): number | null {
  const teile = pfad.split('/');
  return teile.length < 2 ? null : Number(teile[teile.length - 2]);
}

/**
 * Die anderen Stellen einer Gruppe, die mehrere Obergruppen hat: alle außer der Stelle, von der aus man schaut
 * (`herkunft`, ein Pfad; `null` = nicht aus dem Baum geöffnet, dann stehen alle da). Hat die Gruppe nur eine Obergruppe,
 * gibt es nichts zu zeigen.
 */
export function andereStellen(
  baum: readonly Knoten[],
  id: number,
  herkunft: string | null,
): Stelle[] {
  const stellen = stellenJeGruppe(baum).get(id) ?? [];
  if (stellen.length < MEHRFACH_AB) return [];
  const eigene = herkunft === null ? null : obergruppeAmPfad(herkunft);
  return stellen.filter((s) => s.obergruppeId !== eigene);
}

/** Liegt der Pfad in „Bereich“ (die Spitze selbst eingeschlossen)? Ohne Spitze liegt alles darin. */
export function unterSpitze(pfad: string, spitze: string | null): boolean {
  return spitze === null || pfad === spitze || pfad.startsWith(spitze + '/');
}

/** Darf man zu dieser Stelle springen? Die Suche geht vor („Bereich“ gilt dann ohnehin). */
export function sprungSperre(pfad: string, spitze: string | null, sucheLaeuft: boolean): Sperre {
  if (sucheLaeuft) return 'suche';
  return unterSpitze(pfad, spitze) ? null : 'bereich';
}

/** Alles, was aufklappen muss, damit der Pfad zu sehen ist: seine Vorfahren und die Gemeinde. */
export function vorfahren(pfad: string): string[] {
  const teile = pfad.split('/');
  return [GEMEINDE, ...teile.slice(0, -1).map((_, i) => teile.slice(0, i + 1).join('/'))];
}

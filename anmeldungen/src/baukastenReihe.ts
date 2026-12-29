import type { Feld, Formular } from '@shared/anmeldung/formular';
import type { Bereich, Ziel } from '@shared/anmeldung/baukasten';
import { kastenStelle, reihe } from '@shared/anmeldung/teilnehmende';

/**
 * **Die Reihenfolge im Baukasten** – was zu sehen ist, wo beim Ziehen die Lücke steht und wohin die Pfeile führen.
 * Reine Funktionen, aus `Baukasten.tsx` herausgelöst (G2). Ob ein Ziel erlaubt ist, sagt `darf` in
 * `shared/anmeldung/baukasten.ts`.
 */

export const sichtbar = (f: Feld) => f.zustand !== 'aus';

/**
 * Die sichtbaren Felder eines Bereichs – in der Reihenfolge, in der das Formular sie zeigt (`reihe`: bei der
 * Anmeldung erst die über, dann die unter dem Kasten).
 */
export function sichtbareListe(formular: Formular, bereich: Bereich): Feld[] {
  const r = reihe(formular);
  return (bereich === 'anmeldung' ? [...r.oben, ...r.unten] : r.person).filter(sichtbar);
}

/**
 * Nach welchem Feld die Lücke steht, wenn sie ans Ende gehört (`vorId: null`) – dann unter dem letzten Feld. Beim Ziehen
 * eines Felds heißt die Stelle des Kastens „ans Ende der oberen Fragen“: Die Lücke steht dann unter dem letzten Feld
 * davor, nicht über dem ersten darunter (`null`: Die Lücke steht vor ihrem Ziel).
 */
export function lueckeNach(formular: Formular, z: Ziel, ziehtKasten: boolean): string | null {
  const alle = sichtbareListe(formular, z.bereich);
  if (z.vorId === null) return alle.at(-1)?.id ?? null;
  if (ziehtKasten || z.bereich !== 'anmeldung' || z.vorId !== kastenStelle(formular)) return null;
  const i = alle.findIndex((x) => x.id === z.vorId);
  return i > 0 ? alle[i - 1].id : null;
}

/** Steht die Lücke vor diesem Feld? Nicht an der Stelle des Kastens: Dort steht sie unter dem Feld davor (`lueckeNach`). */
export function lueckeVor(
  formular: Formular,
  z: Ziel,
  feldId: string,
  ziehtKasten: boolean,
): boolean {
  return z.vorId === feldId && (ziehtKasten || lueckeNach(formular, z, ziehtKasten) === null);
}

/** Wohin der Pfeil ein Feld bringt: vor welches (`null` = ans Ende). `undefined` = weiter geht es nicht. */
export function pfeilZiel(
  formular: Formular,
  feldId: string,
  bereich: Bereich,
  um: -1 | 1,
): string | null | undefined {
  const liste = sichtbareListe(formular, bereich);
  const i = liste.findIndex((x) => x.id === feldId);
  if (um === -1) return i > 0 ? liste[i - 1].id : undefined;
  // „Vor das übernächste Feld“ (`null` hieße wirklich ganz unten).
  return i >= 0 && i < liste.length - 1 ? (liste[i + 2]?.id ?? null) : undefined;
}

/** Wohin der Pfeil den Kasten bringt: vor welches Anmeldungsfeld (`null` = ans Ende). `undefined` = nicht weiter. */
export function kastenPfeilZiel(formular: Formular, um: -1 | 1): string | null | undefined {
  const { oben, unten } = reihe(formular);
  // Hoch: vor das letzte Feld darüber. Runter: hinter das erste Feld darunter, also vor das übernächste (oder ans Ende).
  if (um === -1) return oben.filter(sichtbar).at(-1)?.id;
  const darunter = unten.filter(sichtbar);
  return darunter.length ? (darunter[1]?.id ?? null) : undefined;
}

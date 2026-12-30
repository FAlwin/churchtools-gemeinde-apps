import type { Feld } from '@shared/anmeldung/formular';

/** Ein Formular (oder eine Seite davon) von oben nach unten. */
export interface Abschnitte {
  /** „Deine Angaben“ – leer, wenn die Seite mit dem Preis beginnt. */
  kopf: Feld[];
  /** Bis zum letzten Preis (er ist ein eigener Abschnitt). */
  vorher: Feld[];
  /** Nach dem letzten Preis: steht mit Summe und „Anmelden“ in einem Abschnitt. */
  schluss: Feld[];
}

/**
 * **Die Felder einer Seite in Abschnitte teilen** – in ihrer Reihenfolge, auch frei gemischt (G2).
 * `unten`: was das Formular abschließt – die Anmeldungsfragen hinter dem Kasten (`reihe`), gemischt nur Preis und
 * Datenschutz. Der Kopf reicht bis dorthin, wo nur noch solche kommen – oder bis zum Preis, wenn er weiter oben steht.
 */
export function aufteilen(felder: Feld[], unten: ReadonlySet<Feld>): Abschnitte {
  const ende = felder.map((f) => !unten.has(f)).lastIndexOf(true) + 1;
  const preis = felder.findIndex((f) => f.typ === 'price');
  const ab = preis < 0 ? ende : Math.min(ende, preis);
  const rest = felder.slice(ab);
  const letzterPreis = rest.map((f) => f.typ).lastIndexOf('price') + 1;
  return {
    kopf: felder.slice(0, ab),
    vorher: rest.slice(0, letzterPreis),
    schluss: rest.slice(letzterPreis),
  };
}

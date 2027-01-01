/**
 * **Offene Änderungen im Tab merken** (H4): Ein Neuladen oder ein Wechsel in ChurchTools darf keine Arbeit kosten. Im
 * Speicher stehen nur Nummern und Gruppennamen, keine Personennamen. Jeder Fehler des Speichers bleibt still – dann
 * ist es eben nicht gemerkt.
 */
import { offene, type Arbeit, type EinteilungsStand } from '@shared/anmeldung/einteilung';
import type { Anzeige } from '@shared/anmeldung/einteilungSicht';

export interface Merkstelle {
  ich: number;
  veranstaltung: number;
  feld: number;
}

const schluessel = (m: Merkstelle) =>
  `anmeldungen:einteilung:${m.ich}:${m.veranstaltung}:${m.feld}`;

type Roh = Record<string, unknown>;
const satz = (x: unknown): x is Roh => !!x && typeof x === 'object' && !Array.isArray(x);
const zahl = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;
const text = (x: unknown): x is string => typeof x === 'string';
const liste = (x: unknown, je: (e: unknown) => boolean): x is unknown[] =>
  Array.isArray(x) && x.every(je);
const jedes = (x: unknown, je: (e: unknown) => boolean) => satz(x) && Object.values(x).every(je);

function istStand(s: unknown): s is EinteilungsStand {
  if (!satz(s) || !satz(s.regeln) || !satz(s.personen)) return false;
  const m = s.personen.mitarbeiter;
  return (
    liste(
      s.gruppen,
      (g) =>
        satz(g) &&
        text(g.key) &&
        text(g.name) &&
        zahl(g.farbe) &&
        ['alle', 'w', 'm', 'ma'].includes(g.fuer as string),
    ) &&
    jedes(s.zu, text) &&
    liste(s.leiter, zahl) &&
    liste(s.zusammen, (b) => liste(b, zahl)) &&
    jedes(s.wuensche, zahl) &&
    ['tn', 'ma', 'beide'].includes(s.regeln.wer as string) &&
    ['stehen', 'alle', 'teilen'].includes(s.regeln.gross as string) &&
    (m === null || (satz(m) && zahl(m.feld) && liste(m.antworten, text))) &&
    liste(s.personen.wunschFelder, zahl) &&
    liste(s.personen.angaben, text)
  );
}

export function gemerktLesen(m: Merkstelle): Arbeit | null {
  try {
    const roh: unknown = JSON.parse(sessionStorage.getItem(schluessel(m)) ?? 'null');
    if (!satz(roh) || !istStand(roh.basis) || !istStand(roh.jetzt) || !Array.isArray(roh.verlauf))
      return null;
    return roh.verlauf.every(istStand)
      ? { basis: roh.basis, jetzt: roh.jetzt, verlauf: roh.verlauf }
      : null;
  } catch {
    return null;
  }
}

/** Nichts offen → Eintrag weg. */
export function gemerktSchreiben(m: Merkstelle, a: Arbeit): void {
  try {
    if (offene(a).anzahl === 0) sessionStorage.removeItem(schluessel(m));
    else sessionStorage.setItem(schluessel(m), JSON.stringify(a));
  } catch {
    // Voll oder gesperrt: Ein älterer Stand darf nicht stehen bleiben.
    try {
      sessionStorage.removeItem(schluessel(m));
    } catch {
      // Dann eben nicht.
    }
  }
}

/**
 * **Welche von mehreren Einteilungen offen ist** (PR 4b) – auch im Tab gemerkt: Lädt das iPad den Tab neu, steht man
 * wieder vor der, in der die offenen Änderungen liegen.
 */
const wahlSchluessel = (veranstaltung: number) => `anmeldungen:einteilung-offen:${veranstaltung}`;

export function wahlLesen(veranstaltung: number): number | null {
  try {
    const feld = Number(sessionStorage.getItem(wahlSchluessel(veranstaltung)));
    return zahl(feld) && feld > 0 ? feld : null;
  } catch {
    return null;
  }
}

export function wahlMerken(veranstaltung: number, feld: number): void {
  try {
    sessionStorage.setItem(wahlSchluessel(veranstaltung), String(feld));
  } catch {
    // Dann eben nicht.
  }
}

/** **Wen man ansieht** (PR 5a) – je Gerät, für alle Veranstaltungen. */
const ANZEIGE = 'anmeldungen:einteilung-anzeige';

export function anzeigeLesen(): Anzeige {
  try {
    const a = localStorage.getItem(ANZEIGE);
    return a === 'tn' || a === 'ma' ? a : 'alle';
  } catch {
    return 'alle';
  }
}

export function anzeigeMerken(a: Anzeige): void {
  try {
    localStorage.setItem(ANZEIGE, a);
  } catch {
    // Dann eben nicht.
  }
}

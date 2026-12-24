/**
 * **Was das Auge vom Klick sieht** (K3/K4): Schlag-Punkte, Punkt im Kopfknopf, Zählbild und Blitz hängen an EINER
 * Quelle – den Schlägen, die der Klick meldet. Ein kleiner Speicher statt Zustand in `ChordChart`, damit nicht bei
 * jedem Schlag das ganze Liederheft neu gezeichnet wird.
 *
 * Blitzen darf höchstens dreimal je Sekunde etwas (WCAG 2.3.1) – dieselbe Regel wie beim Puls, dazu ein
 * Mindestabstand, weil ein Neustart des Klicks sofort wieder auf der Eins beginnt.
 */
import { beatsPerFlash } from './bpmPulse';

export interface Schlag {
  /** Laufende Nummer in diesem Klick-Lauf. */
  nr: number;
  /** Stelle im Takt, 0 = Eins. */
  imTakt: number;
  schlaege: number;
  /** Gehört dieser Schlag zum Vorzähler? */
  vor: boolean;
  /** Darf bei diesem Schlag etwas aufleuchten? */
  blitz: boolean;
}

/** Etwas unter einem Drittel Sekunde: Die Anzeige kommt im 25-ms-Raster, bei 180 bpm liegen Schläge 333 ms auseinander. */
const MIN_ABSTAND_MS = 290;

let stand: Schlag | null = null;
let letzterBlitz = -Infinity;
const hoerer = new Set<() => void>();

export function schlagStand(): Schlag | null {
  return stand;
}

export function schlagAbonnieren(h: () => void): () => void {
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
  };
}

export function schlagMelden(
  s: Omit<Schlag, 'blitz'> | null,
  bpm = 0,
  jetztMs = performance.now(),
) {
  if (s === null) {
    if (stand === null) return;
    stand = null;
  } else {
    const blitz =
      (beatsPerFlash(bpm) === 1 || s.nr % 2 === 0) && jetztMs - letzterBlitz >= MIN_ABSTAND_MS;
    if (blitz) letzterBlitz = jetztMs;
    stand = { ...s, blitz };
  }
  for (const h of hoerer) h();
}

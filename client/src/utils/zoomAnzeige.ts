/**
 * **Die Zahl am Knopf „Zoom zurücksetzen“**: ein kleiner Speicher statt Zustand in `ChordChart` (Muster
 * `schlagAnzeige`), damit beim Zoomen nicht das ganze Liederheft neu gezeichnet wird – nur der Knopf hört hin.
 *
 * Gezeigt wird die Größe der **aktiven** Seite (Querformat: die angetippte Hälfte). Ist die bei 100 % und nur die andere
 * gezoomt, gilt deren Größe – der Knopf setzt beide zurück und soll nicht „100 %“ sagen.
 */
const skalen = [1, 1];
let aktiv = 0;
let anzahl = 1;
let stand = 100;
const hoerer = new Set<() => void>();

/** Ab hier gilt eine Seite als gezoomt – dieselbe Grenze wie für den Knopf selbst (`useZoomOrchestration`). */
export const GEZOOMT_AB = 1.01;

function rechnen() {
  const eigene = skalen[aktiv] > GEZOOMT_AB ? skalen[aktiv] : undefined;
  const s = eigene ?? skalen.slice(0, anzahl).find((x) => x > GEZOOMT_AB) ?? 1;
  const neu = Math.round(s * 100);
  if (neu === stand) return;
  stand = neu;
  for (const h of hoerer) h();
}

export function zoomSkalaMelden(slot: number, skala: number): void {
  skalen[slot] = skala;
  rechnen();
}

export function zoomSichtMelden(aktiverSlot: number, seiten: number): void {
  aktiv = aktiverSlot;
  anzahl = seiten;
  rechnen();
}

export function zoomProzent(): number {
  return stand;
}

export function zoomAbonnieren(h: () => void): () => void {
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
  };
}

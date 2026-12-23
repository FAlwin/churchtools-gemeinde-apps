/**
 * **Vorzähler des Metronoms** (K2) – persönlich, für alle Lieder und auf jedem Gerät des Kontos (`KONTO_ID`, wie
 * „Akkord ohne Kapo“). Gespeichert wird nur, was von der Vorgabe abweicht: „Aus“ als `0`, ein Takt als `1`.
 */
import { KONTO_ID } from '@shared/keys/index';
import { VORZAEHLER_TAKTE, VORZAEHLER_VORGABE } from './metronome';
import { lsSong, setLsSong } from './songVersions';

const hoerer = new Set<() => void>();

/** Takte des Vorzählers: 0 (aus), 1 oder 2. Unbekanntes gilt als Vorgabe. */
export function vorzaehlTakte(): number {
  const roh = lsSong('vorz', KONTO_ID);
  return VORZAEHLER_TAKTE.find((t) => String(t) === roh) ?? VORZAEHLER_VORGABE;
}

export function setVorzaehlTakte(takte: number): void {
  setLsSong('vorz', KONTO_ID, takte === VORZAEHLER_VORGABE ? null : String(takte));
  for (const h of hoerer) h();
}

/** Für `useSyncExternalStore` – Menü und Klick sehen dieselbe Wahl. */
export function vorzaehlerAbonnieren(h: () => void): () => void {
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
  };
}

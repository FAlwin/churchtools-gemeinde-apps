import { useSyncExternalStore } from 'react';
import { getTeilFuerTeil, teilFuerTeilAbonnieren, type TeilFuerTeil } from '../utils/devicePrefs';

/** Die drei Einstellungen „Teil für Teil“ (OS2) – live: Einstellungen und Menü „Aussehen“ stellen denselben Wert um. */
export function useTeilFuerTeil(): TeilFuerTeil {
  return useSyncExternalStore(teilFuerTeilAbonnieren, getTeilFuerTeil, getTeilFuerTeil);
}

/** Wie ein Tritt im Modus „Scrollen“ weiterschaltet (OS2) – dieselben Worte in den Einstellungen und im Menü „Aussehen“. */
export const WEITERSCHALTEN_OPTIONS: { value: TeilFuerTeil['weiterschalten']; label: string }[] = [
  { value: 'gleiten', label: 'Gleiten' },
  { value: 'sofort', label: 'Sofort' },
];

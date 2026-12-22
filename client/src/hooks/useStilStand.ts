import { useSyncExternalStore } from 'react';
import { stilAbonnieren, stilStand } from '../utils/blattStil';

/**
 * „Größen und Farben“ (OS4) als Zähler: ändert sich ein Wert (eines Lieds oder „Alle Lieder“) oder eine eigene Farbe,
 * rendern alle neu, die ihn lesen – vor allem `useChartStream`, das dann das Blatt neu baut, und das Fenster selbst.
 */
export function useStilStand(): number {
  return useSyncExternalStore(stilAbonnieren, stilStand);
}

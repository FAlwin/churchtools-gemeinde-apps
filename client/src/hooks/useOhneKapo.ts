import { useSyncExternalStore } from 'react';
import { ohneKapo, ohneKapoAbonnieren, type OhneKapo } from '../utils/ohneKapo';

/**
 * „Akkord ohne Kapo“ (OS5) als Zustand: ändert es sich auf der Kapo-Seite, rendern alle neu, die es lesen – vor allem
 * `useChartStream`, das dann das Blatt neu baut.
 */
export function useOhneKapo(): OhneKapo {
  return useSyncExternalStore(ohneKapoAbonnieren, ohneKapo);
}

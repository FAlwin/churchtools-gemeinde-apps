import { useSyncExternalStore } from 'react';
import { eigeneFarben, eigeneFarbenAbonnieren } from '../utils/eigeneFarben';
import type { EigeneFarbe } from '@ui/lied/blattFarben';

/** Die eigenen Farben des Kontos als Zustand – jede Farbauswahl des Blatts zeigt sie (Kasten Punkt 4). */
export function useEigeneFarben(): EigeneFarbe[] {
  return useSyncExternalStore(eigeneFarbenAbonnieren, eigeneFarben);
}

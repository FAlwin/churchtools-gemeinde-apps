import { useSyncExternalStore } from 'react';
import { schlagAbonnieren, schlagStand, type Schlag } from '../utils/schlagAnzeige';

/** Der zuletzt erklungene Schlag des Klicks, `null` wenn er nicht läuft. */
export function useSchlag(): Schlag | null {
  return useSyncExternalStore(schlagAbonnieren, schlagStand);
}

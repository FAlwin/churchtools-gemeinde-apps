import { useSyncExternalStore } from 'react';
import { eigenerAblaufAbonnieren, eigenerAblaufZeigen } from '../utils/eigenerAblauf';

/**
 * Der Schalter „Eigenen Ablauf zeigen“ als Zustand (#1216): ändert er sich (Einstellungen oder Ablauf-Fenster), rendern
 * alle, die ihn lesen, neu – vor allem `useChartStream`, das dann das Blatt neu baut.
 */
export function useEigenerAblauf(): boolean {
  return useSyncExternalStore(eigenerAblaufAbonnieren, eigenerAblaufZeigen);
}

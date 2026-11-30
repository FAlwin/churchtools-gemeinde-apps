import { useSyncExternalStore } from 'react';
import { ablaufAnzeige, eigenerAblaufAbonnieren, type AblaufAnzeige } from '../utils/eigenerAblauf';

/**
 * Die Auswahl „Eigener Ablauf“ (Wie im Text / Mit Ablaufhinweis / Wie gesungen, #1216) als Zustand: ändert sie sich
 * (Einstellungen oder Ablauf-Fenster), rendern alle, die sie lesen, neu – vor allem `useChartStream`, das dann das Blatt
 * neu baut.
 */
export function useEigenerAblauf(): AblaufAnzeige {
  return useSyncExternalStore(eigenerAblaufAbonnieren, ablaufAnzeige);
}

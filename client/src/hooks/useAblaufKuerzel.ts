import { useSyncExternalStore } from 'react';
import { ablaufKuerzel, eigenerAblaufAbonnieren } from '../utils/eigenerAblauf';

/** „Ablauf als Kürzel“ (#1221) als Zustand – nach dem Umschalten baut `useChartStream` das Blatt neu. */
export function useAblaufKuerzel(): boolean {
  return useSyncExternalStore(eigenerAblaufAbonnieren, ablaufKuerzel);
}

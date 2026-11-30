import { useSyncExternalStore } from 'react';
import { ablaufSchrift, eigenerAblaufAbonnieren, type AblaufSchrift } from '../utils/eigenerAblauf';

/** „Ablauf darstellen“ (Dezent / Kürzel / Groß, #1221) als Zustand – nach dem Umschalten baut `useChartStream` neu. */
export function useAblaufSchrift(): AblaufSchrift {
  return useSyncExternalStore(eigenerAblaufAbonnieren, ablaufSchrift);
}

import { useSyncExternalStore } from 'react';
import {
  ablaufAnzeige,
  ablaufJeLied,
  ablaufStand,
  eigeneImBlatt,
  eigenerAblaufAbonnieren,
  type AblaufAnzeige,
} from '../utils/eigenerAblauf';

/**
 * Die Auswahl „Eigener Ablauf“ (Wie im Text / Mit Ablaufhinweis / Wie gesungen, #1216) als Zustand: ändert sie sich
 * (Einstellungen oder Lied-Menü), rendern alle, die sie lesen, neu. Mit Lied: was das Blatt dieses Lieds zeigt (eigene
 * Wahl, sonst Vorgabe); ohne Lied: die Vorgabe.
 */
export function useEigenerAblauf(songId?: number): AblaufAnzeige {
  return useSyncExternalStore(eigenerAblaufAbonnieren, () => ablaufAnzeige(songId));
}

/** Die eigene Wahl für dieses Lied, `null` = es gilt die Vorgabe. */
export function useAblaufJeLied(songId: number): AblaufAnzeige | null {
  return useSyncExternalStore(eigenerAblaufAbonnieren, () => ablaufJeLied(songId));
}

/** „Eigene Einträge auch im Blatt“ (Konto-Einstellung) als Zustand. */
export function useEigeneImBlatt(): boolean {
  return useSyncExternalStore(eigenerAblaufAbonnieren, eigeneImBlatt);
}

/**
 * Ein Zähler, der bei JEDER Änderung steigt – Vorgabe, Wahl an irgendeinem Lied, Darstellung. Für `useChartStream`:
 * das Blatt enthält mehrere Lieder, gelesen wird je Lied in `pdfOptionsForSong`; hier nur das Signal zum Neubauen.
 */
export function useAblaufStand(): number {
  return useSyncExternalStore(eigenerAblaufAbonnieren, ablaufStand);
}

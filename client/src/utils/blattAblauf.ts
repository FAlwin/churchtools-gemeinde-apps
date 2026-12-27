/**
 * **Der Ablauf am Liedblatt ohne „Live“** (27.12.2026): welche Punkte im Menü und in der Fußleiste stehen – aus dem schon
 * geladenen Ablauf, ohne eigene Anfrage. Dieselbe Regel wie die Live-Liste (`liveListe` + Weggelassenes), dazu ohne die
 * Platzhalter für gelöschte Punkte; `blattAblauf.test.ts` hält beide gleich.
 */
import type { AgendaItem } from '@shared/types/index';
import { punktName } from './liveBlatt';

export interface AblaufPunkt {
  id: number;
  name: string;
}

export interface BlattAblauf {
  punkte: readonly AblaufPunkt[];
  /** Zu jedem Lied des Hefts die ID seines Ablaufpunkts, in derselben Reihenfolge. */
  lieder: readonly number[];
}

export function blattAblauf(items: readonly AgendaItem[]): BlattAblauf {
  return {
    punkte: items
      .filter((i) => i.type !== 'header' && !i.weggelassen && !i.removed)
      .map((i) => ({ id: i.id, name: punktName({ title: i.title, liedName: i.song?.title }) })),
    // Alle Lieder, auch weggelassene: Ihre Seiten stehen im Heft, die Stellen müssen dazu passen.
    lieder: items.flatMap((i) => (i.song ? [i.id] : [])),
  };
}

/**
 * **Wann die Brücke von selbst abgleicht und wann sie pausiert** (A17-1, aus dem Prototyp `bruecke.mjs`, `abgleich`).
 * Gemessen §9/§11: Schreiben während etwas live läuft, nimmt dem Operator die Auswahl. Deshalb pausiert der Abgleich, solange
 * die Live-Ansicht läuft oder unsere Playlist in ProPresenter live ist – dann nur Hinweis, geschrieben wird erst auf den Knopf.
 */
import { liveListe } from '../ct/liveAgenda';
import type { CtAgendaItem } from '../ct/typen';

/** Warum pausiert wird – so steht es auch im Lebenszeichen der Brücke (`live-ansicht`/`playlist-live`). */
export const PAUSE_GRUENDE = ['live-ansicht', 'playlist-live'] as const;
export type PauseGrund = (typeof PAUSE_GRUENDE)[number];

export interface AbgleichLage {
  /** Die Stelle, auf der die Live-Ansicht in ChurchTools steht (`pos_id`), `null` = unbekannt/nie gestartet. */
  ctStelle: number | null;
  items: readonly CtAgendaItem[];
  terminId: number;
  /** Ist gerade ein Eintrag unserer Playlist in ProPresenter live? */
  playlistLive: boolean;
  /** Hat unsere Playlist in ProPresenter schon Einträge? */
  playlistLeer: boolean;
  /** Wurde „In ProPresenter aktualisieren“ gedrückt? */
  knopf: boolean;
}

/** Läuft die Live-Ansicht? Nur auf einem Punkt (1…n) – „nicht gestartet“ (0) und „Ende“ (n + 1) zählen nicht. */
export function liveAnsichtLaeuft(
  ctStelle: number | null,
  items: readonly CtAgendaItem[],
  terminId: number,
): boolean {
  return ctStelle !== null && ctStelle >= 1 && ctStelle <= liveListe(items, terminId).length;
}

/**
 * **Darf jetzt geschrieben werden?** Leere Liste = schreiben. Sonst die Gründe der Pause. Eine **leere Playlist** stört
 * niemanden – das erste Befüllen geht immer (gemessen 07.12., §11: sonst blieb sie während der Live-Ansicht leer). Der
 * Knopf schreibt trotz Pause.
 */
export function abgleichPause(l: AbgleichLage): PauseGrund[] {
  if (l.playlistLeer || l.knopf) return [];
  const gruende: PauseGrund[] = [];
  if (l.playlistLive) gruende.push('playlist-live');
  if (liveAnsichtLaeuft(l.ctStelle, l.items, l.terminId)) gruende.push('live-ansicht');
  return gruende;
}

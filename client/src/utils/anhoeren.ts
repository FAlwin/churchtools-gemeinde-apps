import type { SetlistSong } from '@shared/types/index';
import { DIENST_NAME } from '@shared/ct/arrangementLinks';
import { sichererLink } from '@shared/ct/sichereAdresse';

/** Eine Zeile im Fenster „Anhören“. */
export interface Aufnahme {
  url: string;
  name: string;
  /** Wo der Link hinführt: der Dienst, sonst der Hostname. */
  ort: string;
}

/**
 * Die Aufnahmen eines Lieds – die EINE Regel für Knopf (nur mit Aufnahmen) und Fenster. Die Adresse wird hier noch einmal
 * geprüft: Das Lied kann aus dem Offline-Vorrat kommen.
 */
export function aufnahmenAus(song: Pick<SetlistSong, 'links'>): Aufnahme[] {
  return (song.links ?? []).flatMap(({ dienst, name, url: roh }) => {
    const url = sichererLink(roh);
    if (!url) return [];
    const ort =
      dienst === 'link' ? new URL(url).hostname.replace(/^www\./, '') : DIENST_NAME[dienst];
    return [{ url, name, ort }];
  });
}

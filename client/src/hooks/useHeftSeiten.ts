import type { SetlistSong } from '@shared/types/index';
import type { SongSettings } from '../utils/chartSettings';
import { geltendesHeft } from '../utils/heft';
import { useChartStream } from './useChartStream';
import { useSetlistPages } from './useSetlistPages';

interface Args {
  songs: SetlistSong[];
  songsSig: string;
  /** Zu jedem Lied die ID seines Ablaufpunkts; ohne Ablauf (einzelnes Lied) leer. */
  punkte: readonly number[] | undefined;
  settings: Record<number, SongSettings>;
  logo: HTMLImageElement | null;
  rolle: boolean;
  dunkel: boolean;
  onDocError: (songTitles: string[]) => void;
}

/**
 * **Die gezeichneten Seiten des Hefts samt den Ablaufpunkten, die zu IHNEN gehören** (`utils/heft`): erst das PDF aller
 * Lieder (`useChartStream`), dann mit den hochgeladenen Dokumenten der Strom (`useSetlistPages`). Beides läuft nach dem
 * Zeichnen; bis dahin bleiben die alten Seiten stehen – und mit ihnen Lieder und Punkte, aus denen sie entstanden sind.
 */
export function useHeftSeiten({
  songs,
  songsSig,
  punkte,
  settings,
  logo,
  rolle,
  dunkel,
  onDocError,
}: Args) {
  const jetzt = { sig: songsSig, songs, punkte, settings };
  const stream = useChartStream({ songs, songsSig, punkte, settings, logo, rolle, dunkel });
  const seitenHeft = geltendesHeft(stream?.heft, jetzt);
  const { heft, ...seiten } = useSetlistPages({
    chordPdfData: stream?.data ?? null,
    chordOwners: stream?.owners ?? [],
    chordDunkel: stream?.dunkel ?? false,
    heft: seitenHeft,
    // Es gelten die aktuellen; ein eben entferntes Lied behält seine (Notenblatt statt Akkorde), bis die Seiten neu sind.
    settings: { ...seitenHeft.settings, ...settings },
    onDocError,
  });
  return { ...seiten, punkteJeLied: geltendesHeft(heft, jetzt).punkte };
}

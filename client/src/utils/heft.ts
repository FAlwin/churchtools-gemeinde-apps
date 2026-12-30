import type { SetlistSong } from '@shared/types/index';
import type { SongSettings } from './chartSettings';

/**
 * **Das Liederheft, zu dem ein Satz Seiten gehört.** Ändert sich der Ablauf beim Spielen, sind Lieder und Punkte sofort neu,
 * die gezeichneten Seiten aber noch einen Moment die alten. Wer von einer Seite (`songIdx`) auf ihren Ablaufpunkt schließt,
 * braucht die Zuordnung der Seiten – mit der neuen träfe „Live hierher“ das Nachbarlied.
 */
export interface Heft {
  /** Fingerabdruck der Lieder in ihrer Reihenfolge (`blattSignatur`). */
  sig: string;
  songs: SetlistSong[];
  /** Zu jedem Lied die ID seines Ablaufpunkts, in derselben Reihenfolge. */
  punkte: readonly number[] | undefined;
  /** Einstellungen der Lieder von damals: Fällt eines weg, kennt die Ansicht seine nicht mehr, sein Blatt steht aber noch da. */
  settings: Record<number, SongSettings>;
}

/**
 * Welches Heft gilt für diese Seiten? Bei gleichem Fingerabdruck das jetzige: Ein Punkt kann neu angelegt worden sein
 * (andere ID), ohne dass sich ein Lied geändert hat – dann entstehen keine neuen Seiten, die neue ID gilt trotzdem.
 */
export const geltendesHeft = (seiten: Heft | undefined, jetzt: Heft): Heft =>
  seiten && seiten.sig !== jetzt.sig ? seiten : jetzt;

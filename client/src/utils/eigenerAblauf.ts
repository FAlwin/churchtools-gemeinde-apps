/**
 * **„Eigenen Ablauf zeigen“** (#1216, Alwin 28.11.2026) – persönlich, für das ganze Konto und damit auf jedem Gerät.
 *
 * Hat ein Lied einen eigenen Ablauf (`{flow: …}`), zeigt das Blatt ihn nur, wenn dieser Schalter an ist: Teile in dieser
 * Reihenfolge, Wiederholungen ausgeschrieben, oben „Ablauf: …“. Standard ist aus, also „wie im Text“ – nicht alle wollen
 * die Wiederholungen ausgeschrieben, das Blatt wird dadurch länger.
 *
 * Gespeichert wie „Lieder öffnen mit“ (`standardAnsicht.ts`): als `worship_ablauf_0` unter `KONTO_ID`, „aus“ ist die
 * Vorgabe und wird nicht gespeichert. Gelesen wird der Wert fürs Blatt NUR in `pdfOptionsForSong` – darüber laufen
 * Bildschirm, „Als PDF teilen“ und das Ablauf-PDF; eine zweite Abfrage gäbe es sonst an jeder dieser Stellen.
 */
import { KONTO_ID } from '@shared/keys/index';
import { lsSong, setLsSong } from './songVersions';

const hoerer = new Set<() => void>();

export function eigenerAblaufZeigen(): boolean {
  return lsSong('ablauf', KONTO_ID) === 'an';
}

export function setEigenerAblaufZeigen(an: boolean): void {
  setLsSong('ablauf', KONTO_ID, an ? 'an' : null);
  for (const h of hoerer) h();
}

/** Für `useSyncExternalStore`: Wer das Blatt baut, baut nach dem Umschalten neu (`useEigenerAblauf`). */
export function eigenerAblaufAbonnieren(h: () => void): () => void {
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
  };
}

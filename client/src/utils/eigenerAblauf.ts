/**
 * **Wie das eigene Blatt einen eigenen Ablauf zeigt** (#1216) – persönlich, für das ganze Konto und damit auf jedem Gerät.
 *
 * Hat ein Lied einen eigenen Ablauf (`{flow: …}`), wählt jede Person für sich eine von drei Stufen (Alwin, 30.11.2026):
 *  - **Wie im Text** (Vorgabe, wird nicht gespeichert): Teile wie im Text, keine Kopfzeile.
 *  - **Mit Ablaufhinweis**: oben „Ablauf: …“, die Teile einmal wie im Text.
 *  - **Wie gesungen**: oben „Ablauf: …“, Teile in Ablauf-Reihenfolge, Wiederholungen ausgeschrieben.
 *
 * Gespeichert wie „Lieder öffnen mit“ (`standardAnsicht.ts`): als `worship_ablauf_0` unter `KONTO_ID`. „Wie gesungen“
 * steht dort als `an` – so hieß der frühere Schalter „Eigenen Ablauf zeigen“, wer ihn eingeschaltet hatte, behält
 * genau sein Blatt. Gelesen wird der Wert fürs Blatt NUR in `pdfOptionsForSong` – darüber laufen Bildschirm, „Als PDF
 * teilen“ und das Ablauf-PDF.
 */
import { KONTO_ID } from '@shared/keys/index';
import type { AblaufAnzeige } from '@ui/lied/chordPdf';
import { lsSong, setLsSong } from './songVersions';

export type { AblaufAnzeige };

/** Gespeicherter Wert je Stufe – `null` = Vorgabe, nichts im Speicher. */
const GESPEICHERT: Record<AblaufAnzeige, string | null> = {
  text: null,
  hinweis: 'hinweis',
  gesungen: 'an',
};

const hoerer = new Set<() => void>();

export function ablaufAnzeige(): AblaufAnzeige {
  const wert = lsSong('ablauf', KONTO_ID);
  if (wert === GESPEICHERT.gesungen) return 'gesungen';
  if (wert === GESPEICHERT.hinweis) return 'hinweis';
  return 'text';
}

export function setAblaufAnzeige(anzeige: AblaufAnzeige): void {
  setLsSong('ablauf', KONTO_ID, GESPEICHERT[anzeige]);
  for (const h of hoerer) h();
}

/** Die Auswahl in Einstellungen und im Ablauf-Fenster – EINE Liste, gleiche Worte an beiden Stellen. */
export const ABLAUF_ANZEIGEN: { value: AblaufAnzeige; label: string }[] = [
  { value: 'text', label: 'Wie im Text' },
  { value: 'hinweis', label: 'Mit Ablaufhinweis' },
  { value: 'gesungen', label: 'Wie gesungen' },
];

/**
 * **Ablauf im Kopf als Kürzel** (#1221): „Ausgeschrieben“ (Vorgabe, nichts gespeichert) oder „Kürzel“ (V · C · C²).
 * Persönlich wie „Eigener Ablauf“, gespeichert als `worship_kuerzel_0`; gelesen fürs Blatt NUR in `pdfOptionsForSong`.
 */
export function ablaufKuerzel(): boolean {
  return lsSong('kuerzel', KONTO_ID) === 'an';
}

export function setAblaufKuerzel(an: boolean): void {
  setLsSong('kuerzel', KONTO_ID, an ? 'an' : null);
  for (const h of hoerer) h();
}

/** Die Auswahl in Einstellungen – Werte als Text, weil `Segment` Texte wählt. */
export const ABLAUF_SCHRIFTEN: { value: 'aus' | 'kuerzel'; label: string }[] = [
  { value: 'aus', label: 'Ausgeschrieben' },
  { value: 'kuerzel', label: 'Kürzel' },
];

/** Für `useSyncExternalStore`: Wer das Blatt baut, baut nach dem Umschalten neu (`useEigenerAblauf`). */
export function eigenerAblaufAbonnieren(h: () => void): () => void {
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
  };
}

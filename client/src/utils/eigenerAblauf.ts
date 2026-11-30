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
import type { AblaufAnzeige, AblaufSchrift } from '@ui/lied/chordPdf';
import { lsSong, setLsSong } from './songVersions';

export type { AblaufAnzeige, AblaufSchrift };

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
 * **Wie der Ablauf im Kopf geschrieben wird** (#1221, Alwin 30.11.2026): „Dezent“ (ausgeschrieben, Vorgabe, nichts
 * gespeichert), „Kürzel“ (V · C · C²) oder „Groß“ (dieselben Kürzel größer). Persönlich wie „Eigener Ablauf“,
 * gespeichert als `worship_kuerzel_0` – `an` stammt vom früheren Schalter „Kürzel“ und bleibt Kürzel. Gelesen fürs
 * Blatt NUR in `pdfOptionsForSong`.
 */
const SCHRIFT_GESPEICHERT: Record<AblaufSchrift, string | null> = {
  dezent: null,
  kuerzel: 'an',
  gross: 'gross',
};

export function ablaufSchrift(): AblaufSchrift {
  const wert = lsSong('kuerzel', KONTO_ID);
  if (wert === SCHRIFT_GESPEICHERT.gross) return 'gross';
  if (wert === SCHRIFT_GESPEICHERT.kuerzel) return 'kuerzel';
  return 'dezent';
}

export function setAblaufSchrift(schrift: AblaufSchrift): void {
  setLsSong('kuerzel', KONTO_ID, SCHRIFT_GESPEICHERT[schrift]);
  for (const h of hoerer) h();
}

/** Die Auswahl in Einstellungen „Ablauf darstellen“. */
export const ABLAUF_SCHRIFTEN: { value: AblaufSchrift; label: string }[] = [
  { value: 'dezent', label: 'Dezent' },
  { value: 'kuerzel', label: 'Kürzel' },
  { value: 'gross', label: 'Groß' },
];

/** Für `useSyncExternalStore`: Wer das Blatt baut, baut nach dem Umschalten neu (`useEigenerAblauf`). */
export function eigenerAblaufAbonnieren(h: () => void): () => void {
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
  };
}

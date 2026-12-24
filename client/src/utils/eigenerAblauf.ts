/**
 * **Wie das eigene Blatt einen eigenen Ablauf zeigt** (#1216) – persönlich, über das Konto auf jedem Gerät.
 *
 * Hat ein Lied einen eigenen Ablauf (`{flow: …}`), wählt jede Person für sich eine von drei Stufen (Alwin, 30.11.2026):
 *  - **Wie im Text** (Vorgabe, wird nicht gespeichert): Teile wie im Text, keine Kopfzeile.
 *  - **Mit Ablaufhinweis**: oben „Ablauf: …“, die Teile einmal wie im Text.
 *  - **Wie gesungen**: oben „Ablauf: …“, Teile in Ablauf-Reihenfolge, Wiederholungen ausgeschrieben.
 *
 * **Vorgabe und Wahl je Lied** (Alwin, 18.12.2026: „bei einem wie gesungen, beim anderen wie im Text“): Die Vorgabe
 * steht in Einstellungen und gilt für jedes Lied, für das nichts eigenes gewählt ist. Im Lied-Menü wählt man für DIESES
 * Lied (`worship_ablauf_<Lied>`, ein Wert für alle Versionen des Lieds); „Vorgabe“ nimmt die Wahl wieder heraus.
 *
 * Die Vorgabe ist gespeichert wie „Lieder öffnen mit“ (`standardAnsicht.ts`): als `worship_ablauf_0` unter `KONTO_ID`.
 * „Wie gesungen“ steht dort als `an` – so hieß der frühere Schalter „Eigenen Ablauf zeigen“, wer ihn eingeschaltet hatte,
 * behält genau sein Blatt. Je Lied steht auch „Wie im Text“ im Speicher (`text`) – sonst ließe es sich von einer anderen
 * Vorgabe nicht unterscheiden. Gelesen wird der Wert fürs Blatt NUR in `pdfOptionsForSong` – darüber laufen Bildschirm,
 * „Als PDF teilen“ und das Ablauf-PDF.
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

/** Gespeicherter Wert je Lied – hier hat auch „Wie im Text“ einen Wert; nichts im Speicher heißt „Vorgabe“. */
const GESPEICHERT_JE_LIED: Record<AblaufAnzeige, string> = {
  text: 'text',
  hinweis: 'hinweis',
  gesungen: 'an',
};

const hoerer = new Set<() => void>();
/** Zählt jede Änderung – für alle, die neu bauen müssen, egal an welchem Lied sich etwas geändert hat. */
let stand = 0;

function melden(): void {
  stand += 1;
  for (const h of hoerer) h();
}

/** Die eigene Wahl für dieses Lied, `null` = keine (dann gilt die Vorgabe). */
export function ablaufJeLied(songId: number): AblaufAnzeige | null {
  const wert = lsSong('ablauf', songId);
  if (wert === GESPEICHERT_JE_LIED.gesungen) return 'gesungen';
  if (wert === GESPEICHERT_JE_LIED.hinweis) return 'hinweis';
  if (wert === GESPEICHERT_JE_LIED.text) return 'text';
  return null;
}

/** Die Vorgabe aus Einstellungen (`worship_ablauf_0`). */
export function ablaufVorgabe(): AblaufAnzeige {
  const wert = lsSong('ablauf', KONTO_ID);
  if (wert === GESPEICHERT.gesungen) return 'gesungen';
  if (wert === GESPEICHERT.hinweis) return 'hinweis';
  return 'text';
}

/** Was das Blatt zeigt: die Wahl für das Lied, sonst die Vorgabe. Ohne Lied: die Vorgabe. */
export function ablaufAnzeige(songId?: number): AblaufAnzeige {
  if (songId !== undefined && songId !== KONTO_ID) {
    const eigene = ablaufJeLied(songId);
    if (eigene) return eigene;
  }
  return ablaufVorgabe();
}

/** Setzt die Vorgabe für alle Lieder ohne eigene Wahl (Einstellungen). */
export function setAblaufVorgabe(anzeige: AblaufAnzeige): void {
  setLsSong('ablauf', KONTO_ID, GESPEICHERT[anzeige]);
  melden();
}

/** Setzt die Wahl für EIN Lied (Lied-Menü); `null` nimmt sie heraus, dann gilt wieder die Vorgabe. */
export function setAblaufJeLied(songId: number, anzeige: AblaufAnzeige | null): void {
  setLsSong('ablauf', songId, anzeige ? GESPEICHERT_JE_LIED[anzeige] : null);
  melden();
}

/** Für `useSyncExternalStore`: steigt bei jeder Änderung von Vorgabe, Wahl je Lied oder Darstellung. */
export function ablaufStand(): number {
  return stand;
}

/** Die Auswahl in Einstellungen und im Lied-Menü – EINE Liste, gleiche Worte an beiden Stellen. */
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
  melden();
}

/** Die Auswahl in Einstellungen „Ablauf darstellen“. */
export const ABLAUF_SCHRIFTEN: { value: AblaufSchrift; label: string }[] = [
  { value: 'dezent', label: 'Dezent' },
  { value: 'kuerzel', label: 'Kürzel' },
  { value: 'gross', label: 'Groß' },
];

/**
 * **„Eigene Einträge auch im Blatt“** (Alwin, 24.12.2026): Einträge des Ablaufs ohne Teil im Text („Zwischenspiel“)
 * stehen als schmale Zeile im Blatt. Vorgabe aus (nichts gespeichert), persönlich fürs Konto wie „Ablauf darstellen“
 * (`worship_eigenimblatt_0`). Wirkt nur, wo ein Lied „Wie gesungen“ zeigt – das entscheidet `pdfOptionsForSong`, die
 * einzige Stelle, die den Wert fürs Blatt liest.
 */
export function eigeneImBlatt(): boolean {
  return lsSong('eigenimblatt', KONTO_ID) === 'an';
}

export function setEigeneImBlatt(an: boolean): void {
  setLsSong('eigenimblatt', KONTO_ID, an ? 'an' : null);
  melden();
}

/** Für `useSyncExternalStore`: Wer das Blatt baut, baut nach dem Umschalten neu (`useEigenerAblauf`, `useAblaufStand`). */
export function eigenerAblaufAbonnieren(h: () => void): () => void {
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
  };
}

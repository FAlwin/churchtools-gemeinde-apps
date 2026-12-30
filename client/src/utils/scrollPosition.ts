// Scroll-Modus (#551): Position und Pedal-Schritt – getrennt von `ScrollDeck`, damit die Datei nur
// Komponenten exportiert.

/** Ein Pedal-Tritt scrollt diesen Anteil der Bildschirmhöhe (Alwin, 14.10.2026: 85 % war zu weit). */
export const SCHRITT_ANTEIL = 2 / 3;

/**
 * Wo man im Scrollen steht: die Seite oben im Bild und wie weit sie schon hinausgescrollt ist (px) –
 * daraus lässt sich die Stelle genau wiederherstellen. `mitte` ist die gewählte Seite (Kopfzeile, Ablauf-Leiste,
 * Klick, Malen): beim freien Scrollen die in der Bildmitte – oben steht oft nur noch der Rest der Vorseite –, nach
 * einem Sprung die angesprungene (`fest` in `ScrollDeck`).
 */
export interface ScrollPosition {
  seite: number;
  versatz: number;
  mitte: number;
  /** Wie hoch die Seite oben war, als `versatz` gemessen wurde – für eine neue Breite (`versatzBei`). */
  hoehe?: number;
}

export const SCROLL_START: ScrollPosition = { seite: 0, versatz: 0, mitte: 0 };

/**
 * Hat nach einem Sprung (er endete bei `fest`) jemand weitergescrollt? Bis dahin gilt das angesprungene Lied – bei einem
 * kurzen steht in der Bildmitte schon das nächste. Ein paar Bildpunkte daneben (Rundung, weiche Bewegung) zählen nicht.
 */
export function weitergescrollt(y: number, fest: number | null): boolean {
  return fest !== null && Math.abs(y - fest) > 4;
}

/** Welche Seite bei `y` oben im Bild steht (`oben`: Oberkanten aller Seiten, aufsteigend). */
export function seiteOben(oben: readonly number[], y: number): number {
  return Math.max(0, oben.filter((o) => o <= y + 1).length - 1);
}

/**
 * Dieselbe Stelle der Seite, wenn sie jetzt `hoehe` hoch ist – nach dem Drehen oder mit und ohne Sprungleiste. In
 * Bildpunkten wäre die Stelle verrutscht, bei mehrseitigen Notenblättern sogar auf eine andere Seite.
 */
export function versatzBei(pos: ScrollPosition, hoehe: number): number {
  return pos.hoehe ? (pos.versatz * hoehe) / pos.hoehe : pos.versatz;
}

/**
 * Die Seiten wurden neu gebaut, und die gewählte hat eine andere Nummer (`jetzt` statt `pos.mitte`), weil ein Lied davor
 * mehr oder weniger Seiten hat: die gemerkte Stelle dort. `null`, wenn es nicht mehr dasselbe Blatt ist (andere Maße,
 * z. B. Akkorde statt Notenblatt) – dann beginnt das Lied oben.
 */
export function nachUmbau(
  pos: ScrollPosition,
  jetzt: number,
  vorher: Pick<HTMLCanvasElement, 'width' | 'height'> | undefined,
  nachher: Pick<HTMLCanvasElement, 'width' | 'height'> | undefined,
): ScrollPosition | null {
  if (!vorher || vorher.width !== nachher?.width || vorher.height !== nachher.height) return null;
  return { ...pos, seite: Math.max(0, pos.seite + jetzt - pos.mitte), mitte: jetzt };
}

/**
 * **Welche Seite gilt im Scroll-Modus** – die in der Bildmitte, am Rand aber die erste bzw. letzte (Scheibe B4,
 * 30.10.2026). Ein kurzes letztes Lied (kürzer als eine halbe Bildschirmhöhe) erreichte die Bildmitte sonst nie:
 * Ganz unten blieb das vorletzte gewählt, Kopf und Ablauf-Leiste zeigten das falsche Lied. Dasselbe ganz oben mit
 * einem kurzen ersten Lied.
 *
 * `oben` sind die Oberkanten der Seiten im Scroll-Inhalt (aufsteigend), `y` die Scroll-Position, `sicht` die Höhe
 * des sichtbaren Bereichs, `gesamt` die Höhe des ganzen Inhalts.
 */
export function seiteInDerMitte(oben: number[], y: number, sicht: number, gesamt: number): number {
  if (oben.length === 0) return 0;
  if (y <= 1) return 0;
  if (y + sicht >= gesamt - 1) return oben.length - 1;
  const mitte = y + sicht / 2;
  let m = 0;
  for (let i = 0; i < oben.length; i++) {
    if (oben[i] <= mitte) m = i;
    else break;
  }
  return m;
}

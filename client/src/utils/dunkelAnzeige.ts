import { PAPIER_DUNKEL_RGB } from '@ui/lied/papier';

/**
 * **Dunkles Blatt (OS3): Anmerkungen und hochgeladene Dokumente umkehren – nur in der Anzeige.**
 *
 * Eine Rechnung für alles, was nicht schon beim Setzen dunkel entsteht: Hell und Dunkel tauschen, die Farbtöne bleiben
 * (Umkehren, dann den Farbton um 180° drehen). Schwarz wird Weiß, Dunkelblau Hellblau, Weiß Schwarz.
 *
 * **Zwei Wege, dieselbe Rechnung:**
 *  - Leinwände, die gespeichert werden (die Mal-Ebene beim Blättern, `RollenMalen`), und die Texte bekommen den
 *    CSS-Filter {@link DUNKEL_FILTER} – der ändert nur, was man sieht, nie die Bildpunkte. Würde man die Bildpunkte
 *    umrechnen, schriebe das nächste Speichern die falschen Farben zurück.
 *  - Leinwände, die nur gezeigt werden (Rolle, Blätter-Streifen, Dokument-Seiten), rechnet {@link dunkelUmrechnen}
 *    in JavaScript um – mit genau der Matrix, die der Browser für `hue-rotate(180deg)` nimmt (Filter Effects,
 *    `feColorMatrix type="hueRotate"`). Sonst sprängen die Farben, wenn der Streifen beim Blättern auf der Seite landet.
 */
export const DUNKEL_FILTER = 'invert(1) hue-rotate(180deg)';

/** `hue-rotate(180deg)`: cos = −1, sin = 0 in der Matrix der Spezifikation. */
const M = [
  [0.213 - 0.787, 0.715 + 0.715, 0.072 + 0.072],
  [0.213 + 0.213, 0.715 - 0.285, 0.072 + 0.072],
  [0.213 + 0.213, 0.715 + 0.715, 0.072 - 0.928],
] as const;

/** Bildpunkte (RGBA, nicht vormultipliziert – wie `getImageData`) an Ort und Stelle umrechnen; Deckkraft bleibt. */
export function dunkelUmrechnen(px: Uint8ClampedArray): void {
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue; // durchsichtig – nichts zu sehen, nichts zu rechnen
    const r = 255 - px[i];
    const g = 255 - px[i + 1];
    const b = 255 - px[i + 2];
    // Uint8ClampedArray rundet und begrenzt auf 0…255 von selbst.
    px[i] = M[0][0] * r + M[0][1] * g + M[0][2] * b;
    px[i + 1] = M[1][0] * r + M[1][1] * g + M[1][2] * b;
    px[i + 2] = M[2][0] * r + M[2][1] * g + M[2][2] * b;
  }
}

/**
 * Umgekehrte Bildpunkte auf den Grund des dunklen Blatts heben (23.12.2026): Schwarz wird `grund`, Weiß bleibt Weiß,
 * dazwischen gleichmäßig. Sonst stünde ein hochgeladenes Dokument als schwarzer Kasten auf dem fast schwarzen Blatt.
 */
export function aufGrund(px: Uint8ClampedArray, grund: readonly [number, number, number]): void {
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    for (let k = 0; k < 3; k++) px[i + k] = grund[k] + (px[i + k] * (255 - grund[k])) / 255;
  }
}

/**
 * Eine Dokument-Seite umgerechnet in eine NEUE Leinwand – die Vorlage bleibt unberührt (sie wird woanders weiter
 * gebraucht). Danach auf den Grund des Blatts gehoben ({@link aufGrund}), wie die gesetzten Seiten.
 */
export function dunkleKopie(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx || c.width === 0 || c.height === 0) return c;
  ctx.drawImage(src, 0, 0);
  const bild = ctx.getImageData(0, 0, c.width, c.height);
  dunkelUmrechnen(bild.data);
  aufGrund(bild.data, PAPIER_DUNKEL_RGB);
  ctx.putImageData(bild, 0, 0);
  return c;
}

/**
 * Anmerkungen auf eine Leinwand zeichnen, die nur gezeigt wird (Rolle, Blätter-Streifen): hell wie gespeichert – oder
 * beim dunklen Blatt erst auf eine eigene Ebene, die umgerechnet und dann darübergelegt wird. Das Blatt darunter ist
 * schon dunkel gesetzt und darf nicht mit umgekehrt werden.
 */
export function anmerkungenZeichnen(
  ctx: CanvasRenderingContext2D,
  dunkel: boolean,
  zeichnen: (ziel: CanvasRenderingContext2D) => void,
): void {
  if (!dunkel) {
    zeichnen(ctx);
    return;
  }
  const { width, height } = ctx.canvas;
  const ebene = document.createElement('canvas');
  ebene.width = width;
  ebene.height = height;
  const ectx = ebene.getContext('2d', { willReadFrequently: true });
  if (!ectx || width === 0 || height === 0) return;
  zeichnen(ectx);
  const bild = ectx.getImageData(0, 0, width, height);
  dunkelUmrechnen(bild.data);
  ectx.putImageData(bild, 0, 0);
  ctx.drawImage(ebene, 0, 0);
}

/**
 * Weiß wird durchsichtig, Farben bleiben (wie „Farbe zu Transparenz“ in Bildprogrammen): Ein Bildpunkt gilt als seine
 * Farbe über Weiß gelegt – so viel Weiß, wie in ihm steckt, wird zur Durchsicht. Ränder bleiben dadurch sauber, ohne
 * hellen Saum. Fürs Logo auf dem dunklen Blatt: Die Datei hat einen weißen Grund, der auf Schwarz als Kasten stünde.
 */
export function weissZuDurchsichtig(px: Uint8ClampedArray): void {
  for (let i = 0; i < px.length; i += 4) {
    const weiss = Math.min(px[i], px[i + 1], px[i + 2]) / 255;
    const deck = 1 - weiss;
    if (deck <= 0) {
      px[i + 3] = 0;
      continue;
    }
    for (let k = 0; k < 3; k++) px[i + k] = ((px[i + k] / 255 - weiss) / deck) * 255;
    px[i + 3] = px[i + 3] * deck;
  }
}

/** Das Logo fürs dunkle Blatt: dieselbe Datei, nur ohne weißen Grund. */
export function logoFuerDunkel(logo: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = logo.naturalWidth;
  c.height = logo.naturalHeight;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx || c.width === 0 || c.height === 0) return c;
  ctx.drawImage(logo, 0, 0);
  const bild = ctx.getImageData(0, 0, c.width, c.height);
  weissZuDurchsichtig(bild.data);
  ctx.putImageData(bild, 0, 0);
  return c;
}

/**
 * **„So groß wie passt“** (A17-4, Messung §7: in „klein“ blieb mit festen `vmin` gut die Hälfte der Fläche leer): die größte
 * Grundschrift, bei der nichts überläuft – als Binärsuche über eine **eingereichte** Messung `passt(px)`. Die Suche selbst ist rein
 * (jsdom misst nichts); gemessen wird nur im Browser (`passtImBrowser`).
 */

export const SCHRIFT_MIN = 4;
export const SCHRIFT_MAX = 800;
/** Nach so vielen Halbierungen ist die Spanne kleiner als ein Zehntel Pixel (796 / 2^14 ≈ 0,05). */
export const SCHRIFT_SCHRITTE = 14;

/**
 * Die größte Schrift (px) zwischen `min` und `max`, für die `passt` gilt – auf ein Zehntel abgerundet. Passt nicht einmal `min`,
 * bleibt es bei `min` (lieber zu klein als nichts).
 */
export function groessteSchrift(
  passt: (px: number) => boolean,
  min = SCHRIFT_MIN,
  max = SCHRIFT_MAX,
  schritte = SCHRIFT_SCHRITTE,
): number {
  let unten = min;
  let oben = max;
  if (passt(oben)) return oben;
  for (let i = 0; i < schritte; i++) {
    const mitte = (unten + oben) / 2;
    if (passt(mitte)) unten = mitte;
    else oben = mitte;
  }
  return Math.floor(unten * 10) / 10;
}

/**
 * Die Messung im Browser: Die Fläche läuft weder nach unten noch zur Seite über, und **kein Element darin** ist breiter als sein
 * Platz – auch nicht ein einzelnes langes Wort im Titel („Countdown“ am Handy), das sonst still in den Rand liefe (die Fläche
 * merkt das erst jenseits ihres Polsters). Inline-Elemente haben keine eigene Breite (0/0) und zählen damit von selbst nicht.
 */
export function passtImBrowser(flaeche: HTMLElement): boolean {
  if (flaeche.scrollHeight > flaeche.clientHeight + 1) return false;
  if (flaeche.scrollWidth > flaeche.clientWidth + 1) return false;
  for (const k of Array.from(flaeche.querySelectorAll<HTMLElement>('*'))) {
    if (k.scrollWidth > k.clientWidth + 1) return false;
  }
  return true;
}

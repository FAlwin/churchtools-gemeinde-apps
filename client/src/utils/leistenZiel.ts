/** Wo ein Lied in der Leiste liegt (`offsetLeft` bis rechter Rand, in Leisten-Pixeln). */
export interface LeistenSpanne {
  links: number;
  rechts: number;
}

/** So weit blendet der Rand der Leiste aus – ein Lied darin gilt als nicht zu sehen. */
const RAND = 24;

/**
 * **Wohin die Leiste scrollt**, oder `null`, wenn sie bleiben darf. Zu sehen sein sollen das gewählte Lied UND alle
 * gerade sichtbaren (Querformat: das Lied der rechten Seite). Vorher zählte nur das gewählte – stand rechts schon das
 * letzte Lied, blieb es halb abgeschnitten (#1260, Alwin 03.12.2026: „4 In Wei…“). Passt nicht alles hinein, gewinnt das
 * gewählte: Es bleibt ganz zu sehen, der Rest so weit es geht. Ganz am Ende scrollt der Browser von selbst nur bis zum Anschlag.
 */
export function leistenZiel(
  gewaehlt: LeistenSpanne,
  sichtbar: readonly LeistenSpanne[],
  scrollLeft: number,
  breite: number,
): number | null {
  const alle = [gewaehlt, ...sichtbar];
  const links = Math.min(...alle.map((s) => s.links));
  const rechts = Math.max(...alle.map((s) => s.rechts));
  let ziel: number | null = null;
  if (rechts - links > breite - 2 * RAND) {
    // Passt nicht alles hinein: so weit nach rechts, dass vom sichtbaren Lied daneben möglichst viel zu sehen ist –
    // aber das gewählte bleibt ganz drin (sein Anfang höchstens am linken Rand). Im Demo-Querformat (760 px) stand
    // sonst „3 Tre…“ halb draußen, obwohl die Leiste noch 28 px weiter konnte.
    ziel = gewaehlt.links - RAND;
    if (rechts > gewaehlt.rechts)
      ziel = Math.min(Math.max(ziel, rechts + RAND - breite), gewaehlt.links);
  } else if (links < scrollLeft + RAND) {
    ziel = links - RAND;
  } else if (rechts > scrollLeft + breite - RAND) {
    ziel = rechts + RAND - breite;
  }
  if (ziel === null) return null;
  ziel = Math.max(0, ziel);
  // Steht die Leiste schon dort (etwa am linken Anschlag), nichts tun.
  return Math.abs(ziel - scrollLeft) < 1 ? null : ziel;
}

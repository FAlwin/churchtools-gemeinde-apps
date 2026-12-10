/**
 * **Ruhezustand erkennen** (A17-0 §12): Schläft der Rechner, friert der Prozess ein und läuft danach einfach weiter.
 * Eine Lücke im Takt zeigt das Aufwachen an – dann sind Verbindungen womöglich tot, ohne dass es jemand gemerkt hat.
 */
export const TAKT_MS = 5_000;
export const LUECKE_MS = 30_000;

export function aufwachen(
  beiAufwachen: (pauseMs: number) => void,
  jetzt: () => number = Date.now,
): () => void {
  let letzter = jetzt();
  const t = setInterval(() => {
    const luecke = jetzt() - letzter;
    letzter = jetzt();
    if (luecke >= LUECKE_MS) beiAufwachen(luecke);
  }, TAKT_MS);
  return () => clearInterval(t);
}

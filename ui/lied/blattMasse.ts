// Die Maße des Liedblatts (mm) – **eine Quelle** für den Satz (`chordPdf.ts`), das Teilen-PDF und die
// Umrechnung der Anmerkungen zwischen A4 und Rolle (`rollenAbbildung.ts`, #614). Stimmten sie nicht
// überein, lägen die Anmerkungen beim Scrollen still daneben.
/** Breite einer Seite (A4 und Rolle). */
export const PAGE_W = 210;
/** Höhe einer A4-Seite. */
export const PAGE_H = 297;
/** Rand links, rechts, oben, unten. */
export const MARGIN = 12;
/** Abstand zwischen zwei Spalten. */
export const COL_GAP = 8;
/** Abstand vom Titelkopf (oder Logo) bis zum ersten Teil. */
export const KOPF_ABSTAND = 4;

/**
 * **Bühnen-Luft auf der Rolle** („Teil für Teil“, OS2): Zwischen zwei Teilen – und an jedem `----` – steht auf der Rolle
 * immer dieselbe Luft, in der Mitte ein Trennbalken (wie OnSong, Entwurf 4). Erst die Luft unter dem Teil, dann der
 * Balken, dann die Luft über dem nächsten. Nur auf der Rolle: A4 (Blättern, Teilen, Drucken) bleibt, wie es ist, und
 * die Anmerkungen werden je Stück umgerechnet (`rollenAbbildung.ts`) – sie verrutschen dadurch nicht.
 */
export const TEIL_LUFT_UNTEN = 10;
/** Dicke des Trennbalkens (gezeichnet als Fläche über der Rolle, nicht im PDF – so kann OS3 ihn dunkel färben). */
export const TRENNBALKEN = 1.2;
/** Luft zwischen Trennbalken und dem nächsten Teil. */
export const TEIL_LUFT_OBEN = 8;

/** Breite einer Spalte bei `spalten` Spalten. */
export function spaltenBreite(spalten: number): number {
  return (PAGE_W - 2 * MARGIN - (spalten - 1) * COL_GAP) / spalten;
}

/** Linker Rand der Spalte `c`. */
export function spaltenX(c: number, spalten: number): number {
  return MARGIN + c * (spaltenBreite(spalten) + COL_GAP);
}

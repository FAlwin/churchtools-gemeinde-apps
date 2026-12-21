/**
 * **Wann „Personen“ am Handy schrumpft** (Alwin, 21.12.2026, Entwurf `planen-personen-handy.html` N2 + K1): waagerecht
 * gewischt → nur noch Vornamen (`schmal`), nach unten gescrollt → der Terminkopf nur noch als Kachel (`klein`). Ganz
 * links bzw. ganz oben ist wieder alles groß.
 *
 * Mit Abstand zwischen Ein und Aus (24 px rein, erst bei 0 wieder raus) – sonst flackert es an der Grenze. Und `klein` nur,
 * wenn darunter genug zu scrollen ist: Der flache Kopf macht die Tabelle kürzer; reicht der Rest nicht, setzt der Browser
 * die Scroll-Stelle auf 0, der Kopf würde wieder groß, die Tabelle länger – und das Spiel finge von vorn an.
 */
export interface Schrumpf {
  schmal: boolean;
  klein: boolean;
}

/** Ab wie viel Pixel Scrollen es schrumpft. */
export const SCHRUMPF_AB = 24;
/** So viel muss unter dem Kopf noch zu scrollen sein (der Kopf wird gut 100 px flacher). */
export const KLEIN_NUR_MIT_REST = 160;

export function schrumpfLage(
  alt: Schrumpf,
  m: { links: number; oben: number; scrollbarHoch: number },
): Schrumpf {
  const schmal = alt.schmal ? m.links > 0 : m.links > SCHRUMPF_AB;
  const klein = alt.klein
    ? m.oben > 0
    : m.oben > SCHRUMPF_AB && m.scrollbarHoch >= KLEIN_NUR_MIT_REST;
  return schmal === alt.schmal && klein === alt.klein ? alt : { schmal, klein };
}

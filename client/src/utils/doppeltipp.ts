/**
 * **Doppeltipp in die Mitte schließt das Liedblatt** (Wunsch Alwin, 20.12.2026; Entwurf `doppeltipp-schliessen-v1`,
 * entschieden 21.12.2026: Variante A, 300 ms).
 *
 * Ein einfacher Tipp in die Mitte blendet die Leisten aus und ein (#319). Ist die Einstellung an, wartet er dafür
 * `DOPPELTIPP_MS`: Kommt in der Zeit ein zweiter Tipp in der Nähe, schließt das Blatt – sonst schalten die Leisten.
 * Nur die Mitte wartet; ein Tipp an den Rand blättert weiter sofort.
 *
 * Die Zonen stehen hier EINMAL – Blättern (`usePageNavigation`) und Scrollen (`ScrollDeck`) teilen sie.
 */

/** So lange wartet ein einfacher Tipp in die Mitte auf einen zweiten (Alwin, 21.12.2026: 300 ms). */
export const DOPPELTIPP_MS = 300;
/** So weit darf der zweite Tipp vom ersten entfernt sein – weiter weg sind es zwei einzelne Tipps. */
export const DOPPELTIPP_ABSTAND_PX = 40;

/** Linker und rechter Rand (je 18 %) blättern, dazwischen liegt die Mitte. */
const RAND = 0.18;

export type TippZone = 'links' | 'mitte' | 'rechts';

/** In welche Zone fällt ein Tipp? `anteil` = waagerechte Stelle als Anteil der Breite (0 = links, 1 = rechts). */
export function tippZone(anteil: number): TippZone {
  if (anteil < RAND) return 'links';
  if (anteil > 1 - RAND) return 'rechts';
  return 'mitte';
}

export interface DoppeltippErkenner {
  /**
   * Ein Tipp in die Mitte, an dieser Stelle (Bildschirm-Pixel). `true`, wenn er den Doppeltipp vollendet hat – der
   * Aufrufer verhindert dann den Klick, den ein Touch nachreicht (er träfe sonst die Seite, die nach dem Schließen
   * darunter liegt).
   */
  tipp: (x: number, y: number) => boolean;
  /** Ein wartender Tipp verfällt ohne Wirkung – etwa wenn ein zweiter Finger zum Zoomen dazukommt. */
  abbrechen: () => void;
}

/**
 * Erkennt einfache und doppelte Tipps. `einzel` kommt erst nach `ms`, wenn kein zweiter Tipp folgt; `doppel` sofort
 * beim zweiten Tipp – der erste löst dann nichts aus. Liegt der zweite zu weit weg, zählt der erste sofort als
 * einfacher Tipp und der zweite wartet von vorn.
 */
export function doppeltippErkennen({
  einzel,
  doppel,
  ms = DOPPELTIPP_MS,
  abstand = DOPPELTIPP_ABSTAND_PX,
}: {
  einzel: () => void;
  doppel: () => void;
  ms?: number;
  abstand?: number;
}): DoppeltippErkenner {
  let wartend: { x: number; y: number; zeit: ReturnType<typeof setTimeout> } | null = null;

  function abbrechen() {
    if (wartend) clearTimeout(wartend.zeit);
    wartend = null;
  }

  return {
    tipp(x, y) {
      if (wartend) {
        const nah = Math.hypot(x - wartend.x, y - wartend.y) <= abstand;
        abbrechen();
        if (nah) {
          doppel();
          return true;
        }
        einzel(); // der erste war ein einfacher Tipp – er wartet nicht noch einmal
      }
      wartend = {
        x,
        y,
        zeit: setTimeout(() => {
          wartend = null;
          einzel();
        }, ms),
      };
      return false;
    },
    abbrechen,
  };
}

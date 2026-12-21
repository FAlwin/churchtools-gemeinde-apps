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

/**
 * So lange wartet ein einfacher Tipp in die Mitte auf einen zweiten (Alwin, 21.12.2026: 300 ms) – gemessen vom
 * Loslassen des ersten bis zum AUFSETZEN des zweiten Fingers, wie bei iOS. Bis zum 21.12. lief die Zeit bis zum
 * Loslassen des zweiten; die Zeit, die der Finger auf dem Glas liegt, ging davon ab, und am iPad gelang der Doppeltipp
 * nur selten (Alwins Test).
 */
export const DOPPELTIPP_MS = 300;
/**
 * So weit darf der zweite Tipp vom ersten entfernt sein – weiter weg sind es zwei einzelne Tipps. 40 px waren am iPad
 * zu eng (rund 7 mm, Alwins Test 21.12.2026).
 */
export const DOPPELTIPP_ABSTAND_PX = 80;
/** Liegt der zweite Finger länger, ist es kein Doppeltipp mehr: Der erste Tipp gilt dann als einfacher. */
export const DOPPELTIPP_HALTEN_MS = 500;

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
  /**
   * Ein Finger setzt auf (Bildschirm-Pixel). Wartet ein Tipp und ist der Finger nah genug, hält das Zeitfenster an,
   * bis er wieder loslässt (höchstens `DOPPELTIPP_HALTEN_MS`). Liegt er zu weit weg, zählt der wartende Tipp sofort.
   */
  runter: (x: number, y: number) => void;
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
  halten = DOPPELTIPP_HALTEN_MS,
}: {
  einzel: () => void;
  doppel: () => void;
  ms?: number;
  abstand?: number;
  halten?: number;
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
    runter(x, y) {
      if (!wartend) return;
      if (Math.hypot(x - wartend.x, y - wartend.y) > abstand) {
        abbrechen();
        einzel(); // ein anderer Tipp beginnt – der erste wartet nicht weiter
        return;
      }
      // Das Fenster ist eingehalten: Jetzt zählt nur noch, dass der Finger bald wieder loslässt.
      clearTimeout(wartend.zeit);
      wartend.zeit = setTimeout(() => {
        wartend = null;
        einzel();
      }, halten);
    },
    abbrechen,
  };
}

/** So lange schluckt die Seite nach dem Schließen per Doppeltipp jeden Klick. */
export const NACHKLICK_MS = 800;

/**
 * Nach dem Schließen per Doppeltipp schluckt die Seite eine Weile jeden Klick (Alwins Test am iPad, 21.12.2026: Der
 * zweite Tipp öffnete im Ablauf darunter sofort wieder ein Lied). Das `preventDefault` am `touchend` reicht dafür nicht
 * überall – beim Scrollen kommt der Tipp ohnehin erst über den Klick, und iOS reicht Klicks auch nach. Diese Sperre
 * hängt am Dokument, nicht am Blatt: Das ist beim Klick schon weg.
 */
export function nachklickSchlucken(ms = NACHKLICK_MS): void {
  const schlucken = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  document.addEventListener('click', schlucken, true);
  setTimeout(() => document.removeEventListener('click', schlucken, true), ms);
}

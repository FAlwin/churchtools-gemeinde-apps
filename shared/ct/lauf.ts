/**
 * **Ein Lauf, der warten kann** (Einrichtung, 28.12.2026): Bremst ChurchTools (429) oder antwortet es kurz nicht, geht es nach
 * einer Pause am selben Schritt weiter, statt mittendrin anzuhalten. Ohne Oberfläche und ohne Kenntnis der Fehlerklassen –
 * was ein Fehler bedeutet, sagt `einordnen` (für den Browser: `ui/einrichtung/useLauf.ts`).
 *
 * **Regeln:**
 *  - Wiederholt wird immer ein **ganzer Schritt**, und der liest zuerst nach, was noch fehlt. Nie wird ein Schreibaufruf blind
 *    wiederholt.
 *  - **Bremse:** warten, bis die Frist um ist; höchstens `MAX_BREMSEN` Mal hintereinander, nie länger als
 *    `LAENGSTE_PAUSE_MS` am Stück.
 *  - **Störung** (502/503/504, Netz): `STOERUNG_PAUSEN_MS`, dann weiterwerfen.
 *  - **Einmal aufgebraucht, bleibt aufgebraucht** (Bremse wie Störung, für den ganzen Lauf) – sonst wartete eine Prüfung mit
 *    100 Punkten bei einem Ausfall 100 Mal. Klappt es vorher, zählt es von vorn.
 *  - Alles andere (kein Recht, abgemeldet, nicht übernommen) wird sofort geworfen.
 *  - „Anhalten“ beendet auch das Warten (`Angehalten`). Ein laufender Aufruf wird nicht abgebrochen.
 */
import type { CtPort } from './gruppenart';

export const MAX_BREMSEN = 5;
export const LAENGSTE_PAUSE_MS = 15 * 60_000;
export const STOERUNG_PAUSEN_MS = [2_000, 5_000, 15_000] as const;
/** Auch wenn ChurchTools „sofort“ sagt – und etwas Luft, damit die Frist wirklich um ist. */
const MINDEST_PAUSE_MS = 2_000;
const LUFT_MS = 500;

export type Hindernis = { art: 'bremse'; restMs: number } | { art: 'stoerung' };

export interface Pause {
  art: Hindernis['art'];
  /** Zeitpunkt, an dem es weitergeht. */
  bis: number;
}

/** Der Mensch hat angehalten oder das Fenster geschlossen – kein Fehler. */
export class Angehalten extends Error {
  constructor() {
    super('Angehalten.');
    this.name = 'Angehalten';
  }
}

export interface Lauf {
  /** Führt einen Schritt aus und wiederholt ihn, wo Warten hilft. Der Schritt muss selbst nachsehen, was noch fehlt. */
  schritt<T>(tun: () => Promise<T>): Promise<T>;
  /**
   * Wie `schritt`, für reines Lesen: Bremst ChurchTools danach, zählt das Ergebnis nicht – Aufrufer verschlucken einzelne
   * Lesefehler („nicht lesbar“), das Ergebnis wäre dann nur halb.
   */
  lesen<T>(tun: () => Promise<T>): Promise<T>;
  fortschritt(fertig: number, von: number): void;
  /** Wirft `Angehalten`, wenn angehalten wurde. */
  pruefeHalt(): void;
}

/** Ohne Warten – so lief es bis 28.12.2026, und so laufen die Tests des Kerns. */
export const OHNE_WARTEN: Lauf = {
  schritt: (tun) => tun(),
  lesen: (tun) => tun(),
  fortschritt: () => {},
  pruefeHalt: () => {},
};

function warten(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((weiter, halt) => {
    const ende = () => {
      clearTimeout(uhr);
      halt(new Angehalten());
    };
    const uhr = setTimeout(() => {
      signal.removeEventListener('abort', ende);
      weiter();
    }, ms);
    signal.addEventListener('abort', ende, { once: true });
  });
}

export function laufMitWarten(o: {
  signal: AbortSignal;
  /** Hilft Warten bei diesem Fehler? `null` = nein. */
  einordnen: (e: unknown) => Hindernis | null;
  /** Wie lange ChurchTools gerade noch bremst (0 = gar nicht). */
  bremsRest: () => number;
  onPause: (p: Pause | null) => void;
  onFortschritt: (fertig: number, von: number) => void;
}): Lauf {
  let stoerungen = 0;
  let bremsen = 0;
  const pruefeHalt = () => {
    if (o.signal.aborted) throw new Angehalten();
  };

  async function mitWarten<T>(tun: () => Promise<T>, nurLesen: boolean): Promise<T> {
    /** Wartet und liefert `true` – oder `false`, wenn genug gewartet wurde. */
    const pausiert = async (h: Hindernis): Promise<boolean> => {
      let ms: number;
      if (h.art === 'bremse') {
        if (bremsen >= MAX_BREMSEN || h.restMs > LAENGSTE_PAUSE_MS) return false;
        bremsen++;
        ms = Math.max(h.restMs + LUFT_MS, MINDEST_PAUSE_MS);
      } else {
        if (stoerungen >= STOERUNG_PAUSEN_MS.length) return false;
        ms = STOERUNG_PAUSEN_MS[stoerungen++];
      }
      pruefeHalt();
      o.onPause({ art: h.art, bis: Date.now() + ms });
      try {
        await warten(ms, o.signal);
      } finally {
        o.onPause(null);
      }
      return true;
    };
    for (;;) {
      pruefeHalt();
      let wert: T;
      try {
        wert = await tun();
      } catch (e) {
        const h = e instanceof Angehalten ? null : o.einordnen(e);
        if (h && (await pausiert(h))) continue;
        throw e;
      }
      const restMs = nurLesen ? o.bremsRest() : 0;
      if (restMs > 0) {
        if (await pausiert({ art: 'bremse', restMs })) continue;
        // Nicht das halbe Ergebnis weitergeben. Die Meldung dazu macht `einordnen` aus der Restzeit.
        throw new Error('ChurchTools nimmt gerade keine Anfragen an.');
      }
      // Geschafft: Das nächste Hindernis ist ein neues. Aufgebraucht bleibt aufgebraucht.
      if (stoerungen < STOERUNG_PAUSEN_MS.length) stoerungen = 0;
      if (bremsen < MAX_BREMSEN) bremsen = 0;
      return wert;
    }
  }

  return {
    schritt: (tun) => mitWarten(tun, false),
    lesen: (tun) => mitWarten(tun, true),
    fortschritt: o.onFortschritt,
    pruefeHalt,
  };
}

/**
 * **Der Anschluss für einen Lauf** – liest jeden Pfad nur einmal: Viele Rollen teilen sich Gruppe und Gruppentyp. Wird an einen Pfad
 * geschrieben, gilt das Gemerkte dort nicht mehr (auch wenn der Aufruf scheitert); so bleibt das Nachlesen echt.
 * `vergiss` vor jedem neuen Versuch: Dann wird alles frisch gelesen.
 */
export function laufPort(
  ct: CtPort,
  pruefeHalt: () => void = () => {},
): CtPort & { vergiss(): void } {
  const gelesen = new Map<string, Promise<unknown>>();
  return {
    holen: <T>(pfad: string) => {
      const da = gelesen.get(pfad);
      if (da) return da as Promise<T>;
      const neu = (async () => {
        pruefeHalt();
        return ct.holen<T>(pfad);
      })();
      gelesen.set(pfad, neu);
      // Ein Fehlschlag wird nicht gemerkt.
      neu.catch(() => {
        if (gelesen.get(pfad) === neu) gelesen.delete(pfad);
      });
      return neu;
    },
    async schicken(pfad, methode, json) {
      pruefeHalt();
      try {
        return await ct.schicken(pfad, methode, json);
      } finally {
        gelesen.delete(pfad);
      }
    },
    vergiss: () => gelesen.clear(),
  };
}

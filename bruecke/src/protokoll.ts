/**
 * **Protokoll der Brücke** (A17-5): jede Zeile geht in die Konsole und in einen Ringpuffer, den die Einrichtungsseite
 * zeigt. **Geheimnisse kommen nie hinein:** Wer eines hat (Anmelde-Schlüssel, während der Anmeldung das Passwort), meldet
 * es mit `geheim()` an – jede Zeile wird vor dem Schreiben geschwärzt, auch in der URL-kodierten Form (der Schlüssel steht
 * in der Anmelde-Adresse) und so, wie JSON es schreibt (`geheimFormen`). Das ist die zweite Linie: Die erste ist, dass niemand ein Geheimnis in eine Meldung schreibt.
 */

/** So viele Zeilen hält die Seite vor. */
export const PROTOKOLL_ZEILEN = 200;

/**
 * So kann ein Geheimnis in einer Meldung stehen: roh, URL-kodiert, in JSON – und in JSON, wie ChurchTools (PHP) es schreibt
 * (`\\/` statt `/`, Umlaute als `\\u00e4`).
 */
export function geheimFormen(wert: string): string[] {
  const json = JSON.stringify(wert).slice(1, -1);
  const php = json
    .replaceAll('/', '\\/')
    .replace(/[\u0080-\uffff]/g, (z) => `\\u${z.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return [...new Set([wert, encodeURIComponent(wert), json, php])];
}

export interface ProtokollUmgebung {
  /** Macht aus dem (schon geschwärzten) Text die fertige Zeile, z. B. mit Uhrzeit davor. */
  zeile: (text: string) => string;
  /** Wohin die Zeile außerdem geht (Konsole). */
  ausgabe?: (zeile: string) => void;
  /** Bekommt den schon geschwärzten Text ohne `zeile` davor – für `protokoll.txt` (A17-6b), die ihr eigenes Datum setzt. */
  datei?: (text: string) => void;
  max?: number;
}

export function protokoll(u: ProtokollUmgebung) {
  const max = u.max ?? PROTOKOLL_ZEILEN;
  const geheimnisse = new Map<number, string[]>();
  let naechste = 0;
  const zeilen: string[] = [];

  function schwaerzen(text: string): string {
    let t = text;
    for (const formen of geheimnisse.values()) {
      for (const g of formen) t = t.split(g).join('***');
    }
    return t;
  }

  return {
    log: (text: string): void => {
      const geschwaerzt = schwaerzen(text);
      const z = u.zeile(geschwaerzt);
      zeilen.push(z);
      if (zeilen.length > max) zeilen.splice(0, zeilen.length - max);
      u.ausgabe?.(z);
      u.datei?.(geschwaerzt);
    },
    /** Ein Geheimnis anmelden; die Rückgabe meldet es wieder ab (z. B. das Passwort nach der Anmeldung). */
    geheim: (wert: string): (() => void) => {
      const id = naechste++;
      if (wert) geheimnisse.set(id, geheimFormen(wert));
      return () => {
        geheimnisse.delete(id);
      };
    },
    schwaerzen,
    /** Die letzten Zeilen, älteste zuerst. */
    zeilen: (): string[] => [...zeilen],
  };
}

export type Protokoll = ReturnType<typeof protokoll>;

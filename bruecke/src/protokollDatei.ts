/**
 * **Das Protokoll als Datei** `protokoll.txt` (A17-6b) – damit man nach einem Gottesdienst oder einem Absturz nachlesen
 * kann, was die Brücke getan hat. Die Zeilen kommen aus `protokoll()` und sind dort schon geschwärzt (Schlüssel,
 * Passwort); hier wird nichts mehr geprüft.
 *
 * - UTF-8, nur für den eigenen Benutzer (0600), eine Zeile je Meldung.
 * - Höchstens `PROTOKOLL_MAX` Bytes; wird es mehr, wird die Datei zu `protokoll.alt.txt` (eine ältere, nie mehr).
 * - **Schreiben scheitert nie laut:** Ein Fehler (Platte voll, unter Windows kurz gesperrt) geht einmal in `ersatz`
 *   (die Konsole) und die Brücke läuft weiter. Ein Protokoll darf den Betrieb nicht anhalten.
 * - **Erst nach `freigeben()` wird geschrieben.** Bis dahin hält die Datei die Zeilen zurück: Eine zweite Brücke, die
 *   gleich wieder endet, weil im Ordner schon eine läuft, soll die Datei der ersten nicht anfassen (auch nicht drehen).
 *   `verwerfen()` lässt die zurückgehaltenen Zeilen fallen.
 */
import { appendFileSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const PROTOKOLL_DATEI = 'protokoll.txt';
export const PROTOKOLL_ALT = 'protokoll.alt.txt';
/** 1 MB je Datei. */
export const PROTOKOLL_MAX = 1_000_000;
/** So viele Zeilen hält die Datei vor `freigeben()` zurück. */
export const PUFFER_MAX = 500;

export interface ProtokollDateiUmgebung {
  ordner: string;
  /** Wohin ein Fehler beim Schreiben gemeldet wird (Konsole) – einmal, bis es wieder geht. */
  ersatz: (text: string) => void;
  max?: number;
}

export function protokollDatei(u: ProtokollDateiUmgebung) {
  const datei = join(u.ordner, PROTOKOLL_DATEI);
  const alt = join(u.ordner, PROTOKOLL_ALT);
  const max = u.max ?? PROTOKOLL_MAX;
  let frei = false;
  let groesse: number | null = null;
  let gemeldet = false;
  const puffer: string[] = [];

  function anhaengen(zeile: string): void {
    const text = zeile + '\n';
    const bytes = Buffer.byteLength(text, 'utf8');
    try {
      if (groesse === null) {
        try {
          groesse = statSync(datei).size;
        } catch {
          groesse = 0;
        }
      }
      if (groesse > 0 && groesse + bytes > max) {
        renameSync(datei, alt);
        groesse = 0;
      }
      appendFileSync(datei, text, { encoding: 'utf8', mode: 0o600 });
      groesse += bytes;
      gemeldet = false;
    } catch (f) {
      // Größe neu messen, sobald es wieder geht – nach einem halben Fehlschlag stimmt sie nicht mehr sicher.
      groesse = null;
      if (!gemeldet) {
        gemeldet = true;
        u.ersatz(`protokoll.txt lässt sich nicht schreiben: ${(f as Error).message}`);
      }
    }
  }

  return {
    schreiben(zeile: string): void {
      if (frei) {
        anhaengen(zeile);
        return;
      }
      puffer.push(zeile);
      if (puffer.length > PUFFER_MAX) puffer.splice(0, puffer.length - PUFFER_MAX);
    },
    /** Ab jetzt schreiben – erst die zurückgehaltenen Zeilen. */
    freigeben(): void {
      if (frei) return;
      frei = true;
      for (const z of puffer.splice(0)) anhaengen(z);
    },
    /** Die zurückgehaltenen Zeilen fallen lassen (die Brücke endet, ohne geschrieben zu haben). */
    verwerfen(): void {
      puffer.length = 0;
    },
  };
}

export type ProtokollDatei = ReturnType<typeof protokollDatei>;

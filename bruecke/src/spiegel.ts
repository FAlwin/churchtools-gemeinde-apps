/**
 * **Der Spiegel der Merkliste als Datei** (A17-6a): `merkliste.json` im Ordner der Brücke, atomar geschrieben (nie halb),
 * nur für den eigenen Benutzer lesbar. Format und Regel stehen in `shared/propresenter/spiegel.ts`.
 *
 * Fehlt die Datei oder ist sie unlesbar, gilt allein die Ablage (gemeldet, nie ein Absturz). Schreiben wirft – die Runde
 * schreibt dann nicht nach ProPresenter.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spiegelAus, spiegelText, type Spiegel } from '@shared/propresenter/spiegel';
import { atomarSchreiben } from './einstellungen';

export const SPIEGEL_DATEI = 'merkliste.json';

export function dateiSpiegel(ordner: string, log: (t: string) => void) {
  const datei = join(ordner, SPIEGEL_DATEI);
  return {
    lesen(): Spiegel | null {
      let text: string;
      try {
        text = readFileSync(datei, 'utf8');
      } catch (f) {
        if ((f as { code?: unknown }).code !== 'ENOENT') {
          log(`${SPIEGEL_DATEI} nicht lesbar (${(f as Error).message}) – es gilt die Ablage`);
        }
        return null;
      }
      const s = spiegelAus(text);
      if (!s) log(`${SPIEGEL_DATEI} ist nicht in unserer Form – es gilt die Ablage`);
      return s;
    },
    schreiben(s: Spiegel): void {
      atomarSchreiben(datei, spiegelText(s), 0o600);
    },
  };
}

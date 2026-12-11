import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * **Wächter: der Bau-Kern bleibt browserfrei und rein** (W5-1). `shared/website/bau/` läuft später im Bau-Dienst auf dem NAS –
 * ohne Browser, ohne Vite, ohne Oberfläche. Geprüft wird am Quelltext (ohne Kommentare) jeder Nicht-Test-Datei des Ordners:
 *  - Importe nur aus `shared/` (relativ, nie `ui/`, `website/src/`, `@ui`, `@shared`, React, Vite) und aus Node nichts;
 *  - kein DOM (`window`, `document`, `localStorage`), kein Vite (`import.meta`, `?raw`), keine Uhr und kein Zufall
 *    (`Date.now`, `new Date`, `Math.random`) – gleiche Eingabe, gleiche Ausgabe.
 */
const ordner = __dirname;
const dateien = readdirSync(ordner).filter(
  (d) => d.endsWith('.ts') && !/\.(test|testutil)\.ts$/.test(d),
);

const ohneKommentare = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('Bau-Kern (Wächter)', () => {
  it('es gibt Dateien zu prüfen', () => {
    expect(dateien).toEqual(expect.arrayContaining(['bauStand.ts', 'websiteBauen.ts']));
  });

  it.each(dateien)(
    '%s importiert nur aus shared/ (relativ) – nichts aus ui/, website/src/, Node, React, Vite',
    (datei) => {
      const code = ohneKommentare(readFileSync(join(ordner, datei), 'utf8'));
      const importe = [...code.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
      expect(importe.length).toBeGreaterThan(0);
      for (const i of importe) {
        expect(i, `${datei}: ${i}`).toMatch(/^\.\.?\//);
        expect(i, `${datei}: ${i}`).not.toMatch(/\/(ui|website\/src)\//);
        expect(i, `${datei}: ${i}`).not.toMatch(/\?/);
      }
    },
  );

  it.each(dateien)('%s nutzt weder DOM noch Vite noch Uhr noch Zufall', (datei) => {
    const code = ohneKommentare(readFileSync(join(ordner, datei), 'utf8'));
    for (const verboten of [
      /\bwindow\b/,
      /\bdocument\b/,
      /\blocalStorage\b/,
      /import\.meta/,
      /\?raw/,
      /Date\.now/,
      /new Date\(/,
      /Math\.random/,
      /\bprocess\b/,
    ])
      expect(code, `${datei}: ${verboten}`).not.toMatch(verboten);
  });
});

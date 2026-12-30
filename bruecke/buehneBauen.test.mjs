import { describe, expect, it } from 'vitest';
import { buehneBauen } from './buehneBauen.mjs';
import { BUEHNEN_DATEIEN } from './src/seite/wege';

describe('Bühnenseite bauen', () => {
  it('erzeugt genau die Dateien, die der Server ausliefert – ohne fremde Quellen', async () => {
    const dateien = await buehneBauen();
    expect(Object.keys(dateien).sort()).toEqual([...BUEHNEN_DATEIEN].sort());
    const text = (n) => Buffer.from(dateien[n], 'base64').toString('utf8');
    expect(text('seite.css')).toMatch(/url\("?\.\/lato-latin-400-normal\.woff2/);
    expect(text('seite.css')).not.toMatch(/url\("?(https?:|data:)/);
    // Der Entwicklungs-Bau von React wäre ein Vielfaches so groß.
    expect(text('seite.js').length).toBeLessThan(300_000);
  }, 60_000);
});

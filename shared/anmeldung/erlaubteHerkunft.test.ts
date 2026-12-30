import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WEG_ZUR_ERLAUBTEN_HERKUNFT } from './erlaubteHerkunft';

describe('Klickweg zur erlaubten Herkunft', () => {
  it('die Anleitung nennt denselben Weg wie die App', () => {
    const text = readFileSync(
      new URL('../../docs/betrieb/ANMELDUNGEN.md', import.meta.url),
      'utf8',
    ).replace(/\s+/g, ' ');
    const weg = WEG_ZUR_ERLAUBTEN_HERKUNFT.split(' → „')[0];
    expect(weg).toMatch(/Cross-Origin Resource Sharing$/);
    expect(text).toContain(`**${weg}**`);
  });
});

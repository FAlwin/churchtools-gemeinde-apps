// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { AnmeldeFormular } from './AnmeldeFormular';

/** Der Veranstalter im Formular (Rückmeldung einer Freizeit, 29.12.2026): Name im Datenschutz-Haken und in der Fußzeile. */
const zeigen = (gemeinde: string | null) => {
  const { container } = render(
    <AnmeldeFormular
      ansicht={{
        basis: 'https://test.church.tools',
        name: 'Sommerlager',
        gemeinde,
        einstellungen: neueEinstellungen('einfach'),
      }}
      heute="2026-12-29"
    />,
  );
  return {
    text: container.textContent ?? '',
    fuss: container.querySelector('footer')!.textContent,
  };
};

describe('Veranstalter im Formular', () => {
  it('der Name aus ChurchTools steht im Haken und in der Fußzeile', () => {
    const { text, fuss } = zeigen('Lager e.V.');
    expect(text).toContain(
      'dass der Veranstalter (Lager e.V.) die Angaben für diese Veranstaltung',
    );
    expect(fuss).toContain('Lager e.V.');
  });

  it('ohne Namen: „der Veranstalter“ – nirgends „Gemeinde“', () => {
    const { text, fuss } = zeigen(null);
    expect(text).toContain('dass der Veranstalter die Angaben für diese Veranstaltung');
    expect(fuss).toBe('Veranstalter');
    expect(text).not.toContain('Gemeinde');
  });
});

/**
 * Wächter: In Texten für Gäste steht nicht „die/der Gemeinde“. Gelesen wird der Quelltext ohne Kommentare – die Ordner,
 * die nur Gäste sehen, und die Dateien in `shared/anmeldung`, aus denen ihre Meldungen kommen.
 */
describe('Texte für Gäste sagen „Veranstalter“', () => {
  const wurzel = resolve(process.cwd(), '..');
  const ordner = ['ui/anmeldeformular', 'formular/src'].flatMap((o) =>
    readdirSync(resolve(wurzel, o))
      .filter((n) => /\.tsx?$/.test(n) && !/\.test\.|testutil|testdaten/.test(n))
      .map((n) => `${o}/${n}`),
  );
  const dateien = [
    ...ordner,
    'shared/anmeldung/einwilligung.ts',
    'shared/anmeldung/einladung.ts',
    'shared/anmeldung/oeffentlich.ts',
    'shared/anmeldung/sendeSchleife.ts',
  ];

  it.each(dateien)('%s', (datei) => {
    const code = readFileSync(resolve(wurzel, datei), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|\s)\/\/.*$/gm, '');
    expect(code.match(/.*\b(die|der|zur|diese) Gemeinde\b.*/gi) ?? []).toEqual([]);
  });
});

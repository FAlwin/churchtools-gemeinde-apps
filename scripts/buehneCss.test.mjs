import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { imBereich } from '../ui/erweiterung/cssBereich.ts';
import { istGlobal, selektorTeile } from './globaleCss.mjs';

/**
 * **Die Bühne blendet ChurchTools aus – und nur sie** (A17-4). Die Regeln in `dienstplaner/src/main.scss` treffen `html`/`body`;
 * damit sie im Bau der Erweiterung **wörtlich** ankommen und die Pack-Prüfung sie nicht als globale Regel abweist, beginnt
 * jeder Selektor mit `html.ct-extension[data-buehne]` (Klasse → `imBereich` lässt ihn stehen, `istGlobal` meldet ihn nicht).
 * Ohne das Attribut gälten sie für jede Seite der Erweiterung.
 */
const scss = readFileSync(new URL('../dienstplaner/src/main.scss', import.meta.url), 'utf8');
const selektoren = [...scss.matchAll(/^([^\n{}/]*data-buehne[^\n{]*?)\s*(?:,\s*$|\{)/gm)].flatMap(
  (m) => selektorTeile(m[1]),
);

describe('Bühne: Regeln gegen den ChurchTools-Rahmen', () => {
  it('es gibt sie (drei Selektoren)', () => {
    expect(selektoren).toHaveLength(3);
  });
  it.each(selektoren)(
    '%s – nur mit dem Attribut der Bühne, im Bau unverändert, nicht global',
    (s) => {
      expect(s.startsWith('html.ct-extension[data-buehne]')).toBe(true);
      expect(imBereich(s)).toBe(s);
      expect(istGlobal(s)).toBe(false);
    },
  );
});

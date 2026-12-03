import { describe, expect, it } from 'vitest';
import { liedinfoAusDatei } from '../ct/liedinfo';
import { parseChordPro } from './chordpro';
import { chordproZuTeile } from './liedtextTeile';
import { liedtextZuChordPro } from './liedtextBlatt';

/**
 * `liedtextZuChordPro` (#1262) – die `.txt` von `files/ccli {type: 'lyrics'}` (Aufbau gemessen am 03.12.2026) wird ein
 * ChordPro ohne Akkorde. **Alle Zeilen sind ausgedacht** (Urheberrecht). Das Ergebnis wird nicht als Literal verglichen,
 * sondern durch dieselben Leser geschickt, die das Blatt später benutzen: `parseChordPro` (Abschnitte), `chordproZuTeile`
 * (Vorschau) und `liedinfoAusDatei` (Kopfzeilen für ChurchTools).
 */

const LIZENZ =
  'For use solely with the SongSelect Terms of Use. All rights reserved. www.ccli.com Beispielhinweis.';

/** Der Export, wie ChurchTools ihn liefert – als Erzeuger, damit Tests Abwandlungen (CRLF, BOM, …) ableiten können. */
function exportTxt(
  opt: {
    abschnitte?: [string, string[]][];
    kopf?: string[];
    fuss?: string[];
  } = {},
): string {
  const kopf = opt.kopf ?? ['Beispiellied', 'Authors: Erika Muster', '(c) 2001 Beispielverlag'];
  const abschnitte: [string, string[]][] = opt.abschnitte ?? [
    ['Verse 1', ['Erste Zeile eins', 'Erste Zeile zwei']],
    ['Chorus 1', ['Refrain eins', 'Refrain zwei']],
    ['Verse 2', ['Zweite Zeile eins']],
  ];
  const fuss = opt.fuss ?? [
    'CCLI Song #1234567',
    '(c) 2001 Beispielverlag',
    LIZENZ,
    'CCLI License #7654321',
  ];
  return [
    kopf.join('\n'),
    '',
    ...abschnitte.map(([n, z]) => `${n}\n${z.join('\n')}\n`),
    '',
    fuss.join('\n'),
    '',
  ].join('\n');
}

describe('liedtextZuChordPro', () => {
  it('Abschnitte: Namen und Zeilen kommen so heraus, wie der Parser des Blatts sie liest („Verse“ → „Vers“)', () => {
    const r = liedtextZuChordPro(exportTxt());
    expect(r.abschnitte).toBe(3);
    const teile = parseChordPro(r.chordpro).map((s) => ({ label: s.label, zeilen: s.lines }));
    expect(teile).toEqual([
      { label: 'Vers 1', zeilen: ['Erste Zeile eins', 'Erste Zeile zwei'] },
      { label: 'Chorus 1', zeilen: ['Refrain eins', 'Refrain zwei'] },
      { label: 'Vers 2', zeilen: ['Zweite Zeile eins'] },
    ]);
    // Die Vorschau (Liedtext-Teile) liest dasselbe.
    expect(chordproZuTeile(r.chordpro).map((t) => t.label)).toEqual([
      'Vers 1',
      'Chorus 1',
      'Vers 2',
    ]);
  });

  it('Kopfzeilen: genau die, die ChurchTools als Felder führt – plus Tonart, Lizenznummer und Fuß', () => {
    const r = liedtextZuChordPro(exportTxt(), 'E');
    expect(liedinfoAusDatei(r.chordpro)).toEqual({
      name: 'Beispiellied',
      author: 'Erika Muster',
      ccli: '1234567',
      copyright: '2001 Beispielverlag',
    });
    expect(r.chordpro).toContain('{key: E}');
    expect(r.chordpro).toContain('{ccli_license: 7654321}');
  });

  it('eine unbekannte Kopfzeile wird nicht zum Copyright – der Fuß geht vor (Messung 03.12.2026: Zeile 3 ist keine „(c)“-Zeile)', () => {
    const { chordpro } = liedtextZuChordPro(
      exportTxt({
        kopf: ['Beispiellied', 'Authors: Erika Muster', 'Irgendeine andere Angabe hier'],
      }),
    );
    expect(chordpro).toContain('{copyright: 2001 Beispielverlag}');
    expect(chordpro).not.toContain('Irgendeine');
    // „Copyrights:“ im Kopf wird erkannt, aber der Fuß entscheidet.
    const zwei = liedtextZuChordPro(
      exportTxt({ kopf: ['Beispiellied', 'Copyrights: 1999 Alter Verlag'] }),
    ).chordpro;
    expect(zwei).toContain('{copyright: 2001 Beispielverlag}');
    // Ohne Fuß-Copyright bleibt das aus dem Kopf.
    const kopfAllein = liedtextZuChordPro(
      exportTxt({
        kopf: ['Beispiellied', 'Copyrights: 1999 Alter Verlag'],
        fuss: ['CCLI Song #1234567', LIZENZ, 'CCLI License #7654321'],
      }),
    ).chordpro;
    expect(kopfAllein).toContain('{copyright: 1999 Alter Verlag}');
  });

  it('ohne Tonart steht keine {key}-Zeile im Blatt', () => {
    expect(liedtextZuChordPro(exportTxt()).chordpro).not.toContain('{key');
    expect(liedtextZuChordPro(exportTxt(), null).chordpro).not.toContain('{key');
  });

  it('der Lizenzhinweis von CCLI steht als {footer} im Blatt – und wird gemeldet', () => {
    const r = liedtextZuChordPro(exportTxt());
    expect(r.lizenzhinweis).toBe(true);
    expect(r.chordpro).toContain(`{footer: ${LIZENZ}}`);
  });

  it('ohne Lizenzhinweis im Export: lizenzhinweis = false (der Aufrufer legt dann kein Blatt an)', () => {
    const r = liedtextZuChordPro(
      exportTxt({
        fuss: ['CCLI Song #1234567', '(c) 2001 Beispielverlag', 'CCLI License #7654321'],
      }),
    );
    expect(r.lizenzhinweis).toBe(false);
    expect(r.chordpro).not.toContain('{footer');
  });

  it('Fuß und Lizenz gehören nicht in die Abschnitte', () => {
    const r = liedtextZuChordPro(exportTxt());
    for (const s of parseChordPro(r.chordpro)) {
      expect(s.lines.join('\n')).not.toMatch(/CCLI|For use solely/);
    }
  });

  it('BOM und CRLF stören nicht', () => {
    const roh = '﻿' + exportTxt().replace(/\n/g, '\r\n');
    expect(liedtextZuChordPro(roh, 'E')).toEqual(liedtextZuChordPro(exportTxt(), 'E'));
  });

  it('mehrere Abschnitte gleichen Namens bleiben alle erhalten, in der Reihenfolge', () => {
    const r = liedtextZuChordPro(
      exportTxt({
        abschnitte: [
          ['Chorus 1', ['Eins']],
          ['Verse 1', ['Zwei']],
          ['Chorus 1', ['Drei']],
        ],
      }),
    );
    expect(r.abschnitte).toBe(3);
    expect(parseChordPro(r.chordpro).map((s) => s.lines[0])).toEqual(['Eins', 'Zwei', 'Drei']);
  });

  it('leere Abschnitte (nur ein Name) und mehrere Leerzeilen dazwischen fallen weg bzw. stören nicht', () => {
    const roh = exportTxt().replace('Chorus 1\n', 'Bridge\n\n\n\nChorus 1\n');
    const r = liedtextZuChordPro(roh);
    expect(r.abschnitte).toBe(3);
    expect(chordproZuTeile(r.chordpro).map((t) => t.label)).not.toContain('Bridge');
  });

  it('Klammern im Text werden nicht zu Akkord oder Anweisung', () => {
    const r = liedtextZuChordPro(
      exportTxt({ abschnitte: [['Verse 1', ['Er [sagt] {laut} etwas', '{comment: Falle}']]] }),
    );
    const s = parseChordPro(r.chordpro);
    expect(s).toHaveLength(1);
    expect(s[0].lines).toEqual(['Er (sagt) (laut) etwas', '(comment: Falle)']);
  });

  it('ohne erkennbaren Liedtext: abschnitte = 0', () => {
    expect(liedtextZuChordPro('').abschnitte).toBe(0);
    expect(liedtextZuChordPro(exportTxt({ abschnitte: [] })).abschnitte).toBe(0);
    expect(liedtextZuChordPro(exportTxt({ abschnitte: [['Verse 1', []]] })).abschnitte).toBe(0);
  });

  it('Export ohne Fuß-Block: kein Lizenzhinweis, kein Absturz', () => {
    const r = liedtextZuChordPro('Beispiellied\nAuthors: Erika Muster\n\nVerse 1\nZeile\n');
    expect(r.lizenzhinweis).toBe(false);
    expect(r.abschnitte).toBe(1);
  });
});

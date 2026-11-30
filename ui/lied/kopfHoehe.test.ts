import { describe, expect, it } from 'vitest';
import type { SetlistSong } from '@shared/types/index';
import { satzplaene, type ChordPdfOptions } from './chordPdf';

/**
 * **Der Liedtext beginnt dort, wo er immer begann** (#1221, Alwin 30.11.2026: Kopfband „gleiche Höhe wie heute“).
 *
 * Anmerkungen (Striche, Notizen) liegen als Bild über der Seite. Rutscht der Text nur einen Millimeter, sitzen sie auf
 * ALLEN Blättern daneben. Deshalb steht hier eine Momentaufnahme, aufgenommen mit dem Kopf VOR dem Kopfband: wo jedes
 * Stück jedes Teils auf A4 und auf der Rolle liegt, wo der Kopf endet, wie hoch die Rolle ist. Ändert sich das, ist es
 * kein Schönheitsfehler, sondern verschobene Anmerkungen – die Momentaufnahme NICHT einfach neu schreiben.
 */
const LOGO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function lied(over: Partial<SetlistSong> & { chordpro: string }): SetlistSong {
  return {
    id: 1,
    arrangementId: 1,
    arrangementName: 'Standard',
    arrangementCount: 1,
    title: 'Treu',
    author: '',
    originalKey: 'E',
    targetKey: 'E',
    bpm: null,
    timeSig: null,
    ccli: null,
    versions: [],
    documents: [],
    ...over,
  } as SetlistSong;
}

const TEXT = [
  '{flow: Vers, Chorus, Vers, Chorus, Chorus}',
  ...Array.from({ length: 5 }, (_, n) =>
    [
      `{comment: ${n % 2 ? 'Chorus' : 'Vers'}${n > 1 ? ' ' + n : ''}}`,
      ...Array(7).fill('[E]Zeile mit [A]Text'),
    ].join('\n'),
  ),
].join('\n');

const LIEDER: Record<string, SetlistSong> = {
  nackt: lied({ chordpro: TEXT }),
  voll: lied({ chordpro: TEXT, author: 'Demo Autor', bpm: 72, timeSig: '4/4' }),
  langerTitel: lied({
    chordpro: TEXT,
    title: 'Ein sehr langer Liedtitel, der fast über die ganze Breite der Seite reicht',
    author: 'A',
    bpm: 140,
  }),
};

const OPTIONEN: Record<string, ChordPdfOptions> = {
  standard: {},
  logo: { logo: LOGO },
  zweiSpaltenKlein: { cols: 2, fontPt: 9, logo: LOGO },
  gross: { fontPt: 16 },
  hinweis: { eigenerAblauf: 'hinweis', logo: LOGO },
  gesungen: { eigenerAblauf: 'gesungen' },
  hinweisGross: { eigenerAblauf: 'hinweis', fontPt: 18, cols: 2 },
};

const r = (n: number) => Math.round(n * 1000) / 1000;

describe('Liedblatt: Text beginnt an derselben Stelle (Kopfband #1221)', () => {
  for (const [ln, song] of Object.entries(LIEDER)) {
    for (const [on, opts] of Object.entries(OPTIONEN)) {
      it(`${ln} · ${on}`, () => {
        const { a4, rolle } = satzplaene(song, opts);
        expect({
          kopfEnde: r(a4.kopfEnde),
          seiten: a4.seiten,
          a4: a4.stuecke.map((s) => [s.teil, s.seite, s.spalte, r(s.x), r(s.y0), r(s.y1)]),
          rolleKopf: r(rolle.kopfEnde),
          rolleHoehe: r(rolle.hoehe),
        }).toMatchSnapshot();
      });
    }
  }
});

import { describe, expect, it, vi } from 'vitest';
import { jsPDF } from 'jspdf';
import type { SetlistSong } from '@shared/types/index';
import { generateChordPdf, satzplaene, type ChordPdfOptions } from './chordPdf';

/**
 * **Der Liedtext beginnt dort, wo er immer begann** (#1221, Alwin 30.11.2026: Kopfband „gleiche Höhe wie heute“).
 *
 * Anmerkungen (Striche, Notizen) liegen als Bild über der Seite. Rutscht der Text nur einen Millimeter, sitzen sie auf
 * ALLEN Blättern daneben. Deshalb steht hier eine Momentaufnahme, aufgenommen mit dem Kopf VOR dem Kopfband: wo jedes
 * Stück jedes Teils auf A4 und auf der Rolle liegt, wo der Kopf endet, wie hoch die Rolle ist. Ändert sich das, ist es
 * kein Schönheitsfehler, sondern verschobene Anmerkungen – die Momentaufnahme NICHT einfach neu schreiben.
 *
 * Einmal bewusst neu geschrieben (OS2 „Teil für Teil“, 18.12.2026): NUR `rolleKopf` und `rolleHoehe` – die Rolle hat
 * jetzt Bühnen-Luft zwischen den Teilen. Alle A4-Lagen sind unverändert; die Rolle zeigt die Anmerkungen je Stück
 * umgerechnet (`rollenAbbildung.ts`), sie verrutschen dadurch nicht.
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
  };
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

describe('Kopfband (#1221): Band und Schreibweise verschieben den Text nicht', () => {
  for (const [ln, song] of Object.entries(LIEDER)) {
    for (const [on, opts] of Object.entries(OPTIONEN)) {
      it(`${ln} · ${on}: Kürzel und Groß liegen genau wie Dezent`, () => {
        expect(satzplaene(song, { ...opts, ablaufSchrift: 'kuerzel' })).toEqual(
          satzplaene(song, opts),
        );
        expect(satzplaene(song, { ...opts, ablaufSchrift: 'gross' })).toEqual(
          satzplaene(song, opts),
        );
      });
    }
  }

  it('langer Ablauf (ausgeschrieben zwei Zeilen, als Kürzel eine): der Text beginnt trotzdem gleich tief', () => {
    const namen = [
      'Intro',
      'Vers 1',
      'Pre-Chorus',
      'Chorus',
      'Vers 2',
      'Pre-Chorus',
      'Chorus',
      'Bridge',
    ];
    const lang = lied({
      chordpro: [
        `{flow: ${[...namen, 'Chorus', 'Chorus', 'Bridge', 'Chorus', 'Outro'].join(', ')}}`,
        ...[...new Set([...namen, 'Outro'])].map((n) => `{comment: ${n}}\n[E]Zeile`),
      ].join('\n'),
    });
    const ausgeschrieben = satzplaene(lang, { eigenerAblauf: 'hinweis', logo: LOGO });
    // Sonst prüft der Test nichts: ausgeschrieben muss wirklich umbrechen (Kopf tiefer als mit einer Zeile).
    const kurzerAblauf = satzplaene(
      lied({ chordpro: '{flow: Intro, Outro}\n{comment: Intro}\na\n{comment: Outro}\nb' }),
      { eigenerAblauf: 'hinweis', logo: LOGO },
    );
    expect(ausgeschrieben.a4.kopfEnde).toBeGreaterThan(kurzerAblauf.a4.kopfEnde);
    expect(
      satzplaene(lang, { eigenerAblauf: 'hinweis', logo: LOGO, ablaufSchrift: 'gross' }),
    ).toEqual(ausgeschrieben);
  });

  it('„Groß“: die Kürzel stehen mit Luft IM Band, nicht auf seiner Kante (Abnahme 30.11.2026)', () => {
    for (const song of Object.values(LIEDER)) {
      for (const opts of [OPTIONEN.hinweis, OPTIONEN.hinweisGross, OPTIONEN.gesungen]) {
        const d = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
        const baender: number[][] = [];
        const grundlinien: number[] = [];
        const echtR = d.roundedRect.bind(d);
        vi.spyOn(d, 'roundedRect').mockImplementation((x, y, w, h, rx, ry, stil) => {
          baender.push([x, y, w, h]);
          return echtR(x, y, w, h, rx, ry, stil);
        });
        const echtT = d.text.bind(d);
        vi.spyOn(d, 'text').mockImplementation(((
          t: string | string[],
          x: number,
          y: number,
          ...rest: unknown[]
        ) => {
          if (t === 'V') grundlinien.push(y);
          return (echtT as (...a: unknown[]) => jsPDF)(t, x, y, ...rest);
        }) as typeof d.text);
        generateChordPdf(song, { ...opts, rolle: false, ablaufSchrift: 'gross' }, d);
        const [, by, , bh] = baender[0];
        expect(grundlinien.length).toBeGreaterThan(0);
        expect(by + bh - grundlinien[0]).toBeGreaterThanOrEqual(1.5);
        // … und der Liedtext beginnt trotzdem, wo er immer begann.
        expect(by + bh).toBeLessThan(satzplaene(song, opts).a4.kopfEnde);
      }
    }
  });

  it('das Band liegt im Rand und endet vor dem ersten Teil', () => {
    for (const song of Object.values(LIEDER)) {
      for (const opts of Object.values(OPTIONEN)) {
        const d = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
        const baender: number[][] = [];
        const echt = d.roundedRect.bind(d);
        vi.spyOn(d, 'roundedRect').mockImplementation((x, y, w, h, rx, ry, stil) => {
          baender.push([x, y, w, h]);
          return echt(x, y, w, h, rx, ry, stil);
        });
        generateChordPdf(song, { ...opts, rolle: false, ablaufSchrift: 'gross' }, d);
        const [bx, by, bw, bh] = baender[0];
        const { a4 } = satzplaene(song, opts);
        expect(bx).toBeGreaterThanOrEqual(0);
        expect(by).toBeGreaterThanOrEqual(0);
        expect(bx + bw).toBeLessThanOrEqual(210);
        // Unten bleibt Luft bis zum ersten Teil.
        expect(by + bh).toBeLessThan(a4.kopfEnde);
      }
    }
  });
});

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

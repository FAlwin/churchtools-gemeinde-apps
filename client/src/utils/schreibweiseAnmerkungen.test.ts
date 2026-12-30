// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { AnnotationText, SetlistSong } from '@shared/types/index';
import { lageStempel, satzplaene, type ChordPdfOptions } from '@ui/lied/chordPdf';
import { PAGE_H, PAGE_W, spaltenX } from '@ui/lied/blattMasse';
import { textZuAnker, type Satzplan } from '@ui/lied/rollenAbbildung';
import { stricheUmsetzen, type StrichBild } from '@ui/lied/strichGruppen';
import { strichLageAus } from '@ui/lied/strichLage';
import { DEFAULT_SETTINGS } from './chartSettings';
import { pdfOptionsForSong } from './chartPdfOptions';
import { verteilen } from './teilNotizen';

/**
 * **Anmerkungen und die Schreibweise mit b** (30.12.2026): „Gb“ ist breiter als „F#“. Eine Zeile, die gerade noch passte,
 * bricht dann um, und alles darunter rückt. Geprüft wird ein ECHTES Blatt vor und nach der Umstellung („vorher“ = dieselben
 * Optionen ohne `mitB`, so setzte die App bis dahin): Was seinen Teil bzw. seine Zeile kennt, geht mit; Altbestand bleibt
 * auf dem Papier stehen.
 */
const LIED = {
  id: 1,
  title: 'T',
  author: '',
  originalKey: 'G',
  targetKey: 'Db',
  versions: [],
  documents: [],
  chordpro:
    '{comment: Vers 1}\n[D]Herr [C]du [G]bist [D]gut zu [C]uns [C]und [G]treu [C]heute\nZweite\n{comment: Chorus}\n[G]Halleluja',
} as unknown as SetlistSong;

const neuOpts: ChordPdfOptions = pdfOptionsForSong(LIED, {
  ...DEFAULT_SETTINGS,
  fontSize: 25,
  cols: 2,
});
const { mitB: _neu, ...ohneB } = neuOpts;
const altOpts: ChordPdfOptions = { ...ohneB, fontPt: 15 };
const jetztOpts: ChordPdfOptions = { ...neuOpts, fontPt: 15 };
const alt = satzplaene(LIED, altOpts).a4;
const neu = satzplaene(LIED, jetztOpts).a4;
const ALT = lageStempel(altOpts, 'x');
const NEU = lageStempel(jetztOpts, 'x');

const zeile = (satz: Satzplan, original: number) =>
  satz.strichZeilen!.find((z) => z.original === original && z.zeile === 0 && z.ab === 0)!;
const mitte = (z: { y0: number; y1: number }) => (z.y0 + z.y1) / 2;
const LINKS = spaltenX(0, 2);
const chorusAlt = zeile(alt, 1);
const chorusNeu = zeile(neu, 1);

describe('Schreibweise mit b – Anmerkungen bei anderem Umbruch', () => {
  it('Vorbedingung: die erste Zeile bricht jetzt um, der Chorus rückt eine Zeile (12 mm) tiefer', () => {
    expect(neu.strichZeilen!.length).toBe(alt.strichZeilen!.length + 1);
    expect(chorusNeu.y0 - chorusAlt.y0).toBeGreaterThan(10);
    expect(NEU).not.toBe(ALT);
  });

  const stelle = { fx: (LINKS + 15) / PAGE_W, fy: mitte(chorusAlt) / PAGE_H };
  const notiz = (mitAnker: boolean): AnnotationText => ({
    id: 1,
    ...stelle,
    text: 'leise',
    color: '#f00',
    sizeCqh: 2,
    ...(mitAnker ? { anker: textZuAnker(alt, 0, stelle.fx, stelle.fy, ALT)! } : {}),
  });
  const zeige = (t: AnnotationText) =>
    verteilen(
      [{ key: 'song1_0', seite: 0, eigeneEbene: true, texte: [t] }],
      { satz: neu, lage: NEU, seite: 0 },
      null,
    );

  it('eine Notiz am Chorus bleibt am Chorus', () => {
    const [t] = zeige(notiz(true));
    const y = t.fy * PAGE_H;
    expect(y).toBeGreaterThan(chorusNeu.y0);
    expect(y).toBeLessThan(chorusNeu.y1);
  });

  it('eine ältere Notiz ohne Teil bleibt auf dem Papier, wo sie war – bitgleich, nicht verloren', () => {
    const [t] = zeige(notiz(false));
    expect([t.fx, t.fy]).toEqual([stelle.fx, stelle.fy]);
  });

  const MM = 4;
  const kringel = (): StrichBild => {
    const b = {
      width: PAGE_W * MM,
      height: PAGE_H * MM,
      data: new Uint8ClampedArray(PAGE_W * MM * PAGE_H * MM * 4),
    };
    const x0 = Math.round((LINKS + 10) * MM);
    const y0 = Math.round((mitte(chorusAlt) - 2) * MM);
    for (let y = y0; y < y0 + 4 * MM; y++)
      for (let x = x0; x < x0 + 6 * MM; x++) b.data[(y * b.width + x) * 4 + 3] = 255;
    return b;
  };

  it('ein Strich mit Lage geht mit seiner Zeile mit', () => {
    const lage = strichLageAus(alt, ALT, 'data:image/png;base64,QUJD');
    const [v] = stricheUmsetzen([{ seite: 0, bild: kringel(), lage }], neu, NEU);
    expect(v.nach).toBe(0);
    // auf einen Bildpunkt (¼ mm) genau
    expect(Math.abs(v.dy - (chorusNeu.y0 - chorusAlt.y0))).toBeLessThan(0.25);
    expect(v.dx).toBeCloseTo(0, 1);
  });

  it('ein älterer Strich ohne Lage bleibt, wo er ist', () => {
    const [v] = stricheUmsetzen([{ seite: 0, bild: kringel(), lage: null }], neu, NEU);
    expect(v).toMatchObject({ von: 0, nach: 0, dx: 0, dy: 0 });
  });

  it('bricht nichts anders um, steht alles auf derselben Stelle – trotz neuem Stempel', () => {
    const kurz = { ...LIED, chordpro: '{comment: A}\n[G]Halle[C]luja\n{comment: B}\n[D]Amen' };
    const a = satzplaene(kurz, altOpts).a4;
    const n = satzplaene(kurz, jetztOpts).a4;
    const z = zeile(a, 1);
    const [fx, fy] = [(LINKS + 5) / PAGE_W, mitte(z) / PAGE_H];
    const t = { ...notiz(false), fx, fy, anker: textZuAnker(a, 0, fx, fy, ALT)! };
    const [g] = verteilen(
      [{ key: 'song1_0', seite: 0, eigeneEbene: true, texte: [t] }],
      { satz: n, lage: NEU, seite: 0 },
      null,
    );
    expect(g.fx).toBeCloseTo(fx, 6);
    expect(g.fy).toBeCloseTo(fy, 6);
  });
});

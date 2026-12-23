// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { lageStempel, satzplaene, type ChordPdfOptions } from './chordPdf';
import type { Satzplan } from './rollenAbbildung';
import { PAGE_H, PAGE_W } from './blattMasse';
import {
  stricheUmsetzen,
  type StrichBild,
  type StrichQuelle,
  type Verschiebung,
} from './strichGruppen';
import { strichLageAus } from './strichLage';
import { umzugsPlan } from './strichUmzug';
import type { SetlistSong, StrichLage } from '@shared/types/index';

/**
 * Umzug der Striche (OSN N7b): welche Seiten der erste Strich in einem anderen Satz schreibt. Gerechnet gegen echte
 * Sätze – sechs Verse zu acht Zeilen: bei 11 pt zwei Seiten (Vers 3 unten auf Seite 1), bei 12 pt drei (Vers 3 oben auf
 * Seite 2, Vers 6 auf Seite 3). Gemessen am 23.12.2026; ändert sich der Satz, zeigen es die Vorbedingungen unten.
 */
function lied(chordpro: string): SetlistSong {
  return {
    id: 1,
    arrangementId: 1,
    arrangementName: 'Standard',
    arrangementCount: 1,
    title: 'T',
    author: '',
    originalKey: 'C',
    targetKey: 'C',
    bpm: null,
    timeSig: null,
    ccli: null,
    versions: [],
    documents: [],
    chordpro,
  };
}
const teil = (name: string, zeilen: number) =>
  `{comment: ${name}}\n${Array.from({ length: zeilen }, (_, i) => `[C]Zeile ${i + 1} mit [G]etwas Text dazu`).join('\n')}`;
const SECHS = lied(Array.from({ length: 6 }, (_, n) => teil(`Vers ${n + 1}`, 8)).join('\n'));

const KLEIN: ChordPdfOptions = { fontPt: 11, cols: 1 };
const GROSS: ChordPdfOptions = { fontPt: 12, cols: 1 };
const satz = (opts: ChordPdfOptions) => satzplaene(SECHS, opts).a4;
const stempel = (opts: ChordPdfOptions) => lageStempel(opts, 'inhalt');
const lageIn = (s: Satzplan, opts: ChordPdfOptions): StrichLage =>
  strichLageAus(s, stempel(opts), 'data:image/png;base64,QUJD');

const MM = 2;
function bild(...kringel: [number, number][]): StrichBild {
  const b: StrichBild = {
    width: PAGE_W * MM,
    height: PAGE_H * MM,
    data: new Uint8ClampedArray(PAGE_W * MM * PAGE_H * MM * 4),
  };
  for (const [x, y] of kringel)
    for (let py = y * MM; py < (y + 4) * MM; py++)
      for (let px = x * MM; px < (x + 6) * MM; px++) b.data[(py * b.width + px) * 4 + 3] = 255;
  return b;
}
/** Umsetzen und planen, wie der Leser es tut. */
function planFuer(quellen: StrichQuelle[], nach: ChordPdfOptions) {
  const neu = satz(nach);
  return umzugsPlan(
    stricheUmsetzen(quellen, neu, stempel(nach)),
    quellen.map((q) => ({ seite: q.seite, lage: q.lage })),
    neu.seiten,
  );
}

describe('umzugsPlan', () => {
  const klein = satz(KLEIN);
  const lageKlein = lageIn(klein, KLEIN);

  it('Vorbedingung: Vers 3 wechselt bei 12 pt auf Seite 2, Vers 6 auf Seite 3', () => {
    const stueck = (s: Satzplan, original: number) =>
      s.stuecke.find((x) => x.original === original)!;
    expect([klein.seiten, stueck(klein, 2).seite, stueck(klein, 5).seite]).toEqual([2, 0, 1]);
    const gross = satz(GROSS);
    expect([gross.seiten, stueck(gross, 2).seite, stueck(gross, 5).seite]).toEqual([3, 1, 2]);
  });

  it('gleicher Satz: nichts wird geschrieben', () => {
    const q = [{ seite: 0, bild: bild([40, 220]), lage: lageKlein }];
    expect(planFuer(q, KLEIN)).toEqual([]);
  });

  it('ein Kringel in Vers 3 wandert auf Seite 2: Seite 1 wird geleert, Seite 2 bekommt ihn – beide mit der neuen Lage', () => {
    const plan = planFuer([{ seite: 0, bild: bild([40, 220]), lage: lageKlein }], GROSS);
    expect(plan.map((p) => [p.seite, p.lage, p.teile.map((t) => t.von)])).toEqual([
      [0, 'neu', []],
      [1, 'neu', [0]],
    ]);
  });

  it('was auf einer Seite bleibt, bleibt auf ihr – auch wenn Fremdes dazukommt', () => {
    // Seite 1: Vers 1 bleibt (oben), Vers 3 wandert; Seite 2: Vers 4 rutscht nach oben auf Seite 2, Vers 6 auf Seite 3.
    const plan = planFuer(
      [
        { seite: 0, bild: bild([40, 50], [40, 220]), lage: lageKlein },
        { seite: 1, bild: bild([40, 30], [40, 200]), lage: lageKlein },
      ],
      GROSS,
    );
    const auf = (s: number) =>
      plan
        .find((p) => p.seite === s)!
        .teile.map((t) => t.von)
        .sort();
    expect(plan.map((p) => p.seite)).toEqual([0, 1, 2]);
    expect(auf(0)).toEqual([0]);
    expect(auf(1)).toEqual([0, 1]);
    expect(auf(2)).toEqual([1]);
  });

  it('Altbestand ohne Lage bleibt unangetastet, solange nichts zu ihm wandert', () => {
    const plan = planFuer(
      [
        { seite: 0, bild: bild([40, 50]), lage: lageKlein },
        { seite: 1, bild: bild([40, 30]), lage: null },
      ],
      GROSS,
    );
    expect(plan.some((p) => p.seite === 1)).toBe(false);
  });

  it('bekommt Altbestand etwas dazu, wird er mit der neuen Lage geschrieben (er ist jetzt angefasst)', () => {
    const plan = planFuer(
      [
        { seite: 0, bild: bild([40, 220]), lage: lageKlein },
        { seite: 1, bild: bild([40, 150]), lage: null },
      ],
      GROSS,
    );
    const s1 = plan.find((p) => p.seite === 1)!;
    expect(s1.lage).toBe('neu');
    expect(s1.teile.map((t) => t.von).sort()).toEqual([0, 1]);
  });

  it('eine Seite, die es im neuen Satz nicht gibt, behält ihre alte Lage – und wird nur geleert, wenn nichts bleibt', () => {
    const gross = satz(GROSS);
    const lageGross = lageIn(gross, GROSS);
    // 12 → 11 pt: Seite 3 gibt es nicht mehr. Vers 6 wandert auf Seite 2.
    const weg = planFuer([{ seite: 2, bild: bild([40, 50]), lage: lageGross }], KLEIN);
    expect(weg.find((p) => p.seite === 2)).toEqual({ seite: 2, teile: [], lage: lageGross });
    // Was nicht wandern kann (rein gerechnet: es bleibt), schreibt die Seite mit ihrer alten Lage.
    const bleibt: Verschiebung = { von: 2, rechtecke: [], nach: 2, dx: 0, dy: 0 };
    const geht: Verschiebung = { von: 2, rechtecke: [], nach: 1, dx: 0, dy: -100 };
    const plan = umzugsPlan([bleibt, geht], [{ seite: 2, lage: lageGross }], 2);
    expect(plan.find((p) => p.seite === 2)).toEqual({ seite: 2, teile: [bleibt], lage: lageGross });
  });

  it('eine Gruppe, die an Ort und Stelle nur wächst, ist eine Änderung (die Seite wird neu gezeichnet)', () => {
    const gross = satz(GROSS);
    const lageGross = lageIn(gross, GROSS);
    const waechst: Verschiebung = {
      von: 0,
      rechtecke: [{ x: 10, y: 10, w: 5, h: 5 }],
      nach: 0,
      dx: 0,
      dy: 0,
      skala: 1.4,
      um: { x: 12, y: 12 },
    };
    const plan = umzugsPlan([waechst], [{ seite: 0, lage: lageGross }], 3);
    expect(plan).toEqual([{ seite: 0, teile: [waechst], lage: 'neu' }]);
  });
});

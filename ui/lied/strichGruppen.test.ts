// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { lageStempel, satzplaene, type ChordPdfOptions } from './chordPdf';
import { ankerZuText, textZuAnker, type Satzplan } from './rollenAbbildung';
import { PAGE_H, PAGE_W } from './blattMasse';
import {
  strichGruppen,
  stricheUmsetzen,
  type StrichBild,
  type Verschiebung,
} from './strichGruppen';
import { lageFuerBild, strichAbdruck, strichLageAus } from './strichLage';
import type { SetlistSong, StrichLage } from '@shared/types/index';

/**
 * Striche am Teil (OSN N7): gerechnet gegen ECHTE Sätze (`satzplaene`), nicht gegen ausgedachte Zahlen. Wo eine Gruppe
 * am Teil bleiben soll, prüft eine Gegenprobe, dass sie ohne Umsetzen woanders stünde – sonst bewiese der Fall nichts.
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
const MIT_ABLAUF = lied(
  [
    '{flow: Vers 1, Chorus, Vers 2, Chorus}',
    teil('Vers 1', 4),
    teil('Chorus', 4),
    teil('Vers 2', 4),
  ].join('\n'),
);

const a4 = (song: SetlistSong, opts: ChordPdfOptions = {}) => satzplaene(song, opts).a4;
const stempel = (opts: ChordPdfOptions) => lageStempel(opts, 'inhalt');

const MM = 4; // Bildpunkte je mm
const leer = (): StrichBild => ({
  width: PAGE_W * MM,
  height: PAGE_H * MM,
  data: new Uint8ClampedArray(PAGE_W * MM * PAGE_H * MM * 4),
});
/** Ein gefülltes Rechteck (mm) ins Bild malen – steht für einen Kringel. */
function malen(b: StrichBild, x: number, y: number, w: number, h: number): void {
  for (let py = Math.round(y * MM); py < Math.round((y + h) * MM); py++)
    for (let px = Math.round(x * MM); px < Math.round((x + w) * MM); px++)
      b.data[(py * b.width + px) * 4 + 3] = 255;
}
const lageFuer = (satz: Satzplan, opts: ChordPdfOptions): StrichLage =>
  strichLageAus(satz, stempel(opts), 'data:image/png;base64,QUJD');
/** Mitte einer Verschiebung im neuen Satz (mm). */
function mitteNach(v: Verschiebung): { x: number; y: number } {
  const x0 = Math.min(...v.rechtecke.map((r) => r.x)) / MM;
  const x1 = Math.max(...v.rechtecke.map((r) => r.x + r.w)) / MM;
  const y0 = Math.min(...v.rechtecke.map((r) => r.y)) / MM;
  const y1 = Math.max(...v.rechtecke.map((r) => r.y + r.h)) / MM;
  return { x: (x0 + x1) / 2 + v.dx, y: (y0 + y1) / 2 + v.dy };
}

describe('strichGruppen', () => {
  it('zwei weit getrennte Kringel sind zwei Gruppen, ein Wort aus nahen Strichen eine', () => {
    const b = leer();
    malen(b, 20, 50, 6, 4);
    malen(b, 120, 200, 6, 4);
    expect(strichGruppen(b, MM)).toHaveLength(2);
    // Buchstaben mit 1 mm Abstand bleiben zusammen.
    malen(b, 27, 50, 2, 4);
    expect(strichGruppen(b, MM)).toHaveLength(2);
  });

  it('jeder farbige Bildpunkt liegt in genau einem Rechteck einer Gruppe', () => {
    const b = leer();
    malen(b, 20, 50, 6, 4);
    malen(b, 22, 53, 30, 1);
    malen(b, 150, 10, 3, 3);
    const gruppen = strichGruppen(b, MM);
    const zaehler = new Uint8Array(b.width * b.height);
    for (const g of gruppen)
      for (const r of g.rechtecke)
        for (let y = r.y; y < r.y + r.h; y++)
          for (let x = r.x; x < r.x + r.w; x++) zaehler[y * b.width + x]++;
    let fehlt = 0;
    let doppelt = 0;
    for (let i = 0; i < zaehler.length; i++) {
      if (b.data[i * 4 + 3] > 0 && zaehler[i] === 0) fehlt++;
      if (zaehler[i] > 1) doppelt++;
    }
    expect({ fehlt, doppelt }).toEqual({ fehlt: 0, doppelt: 0 });
  });
});

describe('stricheUmsetzen', () => {
  const vorher: ChordPdfOptions = {};
  const nachher: ChordPdfOptions = { fontPt: 14 };
  const altSatz = a4(SECHS, vorher);
  const neuSatz = a4(SECHS, nachher);

  /** Ein Kringel unten in einem Teil (80 % seiner Höhe) – dort wirkt A+ am stärksten. */
  function kringelIn(teilNr: number) {
    const st = altSatz.stuecke.filter((s) => s.teil === teilNr).at(-1)!;
    const y = st.y0 + 0.8 * (st.y1 - st.y0);
    return { seite: st.seite, x: st.x + 30, y };
  }

  it('A+: der Kringel bleibt an seiner Stelle im Teil (Gegenprobe: ohne Umsetzen stünde er woanders)', () => {
    const k = kringelIn(1);
    const b = leer();
    malen(b, k.x - 3, k.y - 2, 6, 4);
    const [v] = stricheUmsetzen(
      [{ seite: k.seite, bild: b, lage: lageFuer(altSatz, vorher) }],
      neuSatz,
      stempel(nachher),
    );
    const anker = textZuAnker(altSatz, k.seite, k.x / PAGE_W, k.y / PAGE_H, 'x')!;
    const soll = ankerZuText(neuSatz, anker)[0];
    const ist = mitteNach(v);
    expect(v.nach).toBe(soll.seite);
    expect(Math.abs(ist.x - soll.fx * PAGE_W)).toBeLessThan(0.5);
    expect(Math.abs(ist.y - soll.fy * PAGE_H)).toBeLessThan(0.5);
    // Gegenprobe: Dieselbe Stelle ohne Umsetzen liegt im neuen Satz deutlich anders im Teil.
    const ohne = textZuAnker(neuSatz, k.seite, k.x / PAGE_W, k.y / PAGE_H, 'x')!;
    expect(ohne.teil !== anker.teil || Math.abs(ohne.dy - anker.dy) > 0.05).toBe(true);
  });

  it('nur verschoben, nie vergrößert: die Rechtecke bleiben dieselben', () => {
    const k = kringelIn(2);
    const b = leer();
    malen(b, k.x - 3, k.y - 2, 6, 4);
    const gruppe = strichGruppen(b, MM)[0];
    const [v] = stricheUmsetzen(
      [{ seite: k.seite, bild: b, lage: lageFuer(altSatz, vorher) }],
      neuSatz,
      stempel(nachher),
    );
    expect(v.rechtecke).toEqual(gruppe.rechtecke);
    // Ganze Bildpunkte – sonst würden Striche beim Umsetzen unscharf.
    expect(Number.isInteger(v.dx * MM)).toBe(true);
    expect(Number.isInteger(v.dy * MM)).toBe(true);
  });

  it('gleiche Lage: das ganze Bild bleibt unverändert (wer nichts umstellt, merkt nichts)', () => {
    const b = leer();
    malen(b, 20, 50, 6, 4);
    const out = stricheUmsetzen(
      [{ seite: 0, bild: b, lage: lageFuer(altSatz, vorher) }],
      altSatz,
      stempel(vorher),
    );
    expect(out).toEqual([
      { von: 0, rechtecke: [{ x: 0, y: 0, w: b.width, h: b.height }], nach: 0, dx: 0, dy: 0 },
    ]);
  });

  it('Altbestand (keine Lage): das ganze Bild bleibt, wo es ist', () => {
    const b = leer();
    malen(b, 20, 50, 6, 4);
    const out = stricheUmsetzen([{ seite: 1, bild: b, lage: null }], neuSatz, stempel(nachher));
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ von: 1, nach: 1, dx: 0, dy: 0 });
  });

  it('Vorkommen fehlt („wie im Text“): die Gruppe bleibt an ihrer Stelle, statt auf das erste Vorkommen zu rutschen', () => {
    const gesungen: ChordPdfOptions = { eigenerAblauf: 'gesungen' };
    const imText: ChordPdfOptions = { eigenerAblauf: 'text' };
    const alt = a4(MIT_ABLAUF, gesungen);
    const neu = a4(MIT_ABLAUF, imText);
    // Zweites Vorkommen des Chorus (Original 1).
    const st = alt.stuecke.find((s) => s.original === 1 && s.vorkommen === 1)!;
    expect(neu.stuecke.some((s) => s.original === 1 && s.vorkommen === 1)).toBe(false);
    const b = leer();
    malen(b, st.x + 20, (st.y0 + st.y1) / 2, 6, 4);
    const [v] = stricheUmsetzen(
      [{ seite: st.seite, bild: b, lage: lageFuer(alt, gesungen) }],
      neu,
      stempel(imText),
    );
    expect(v).toMatchObject({ von: st.seite, nach: st.seite, dx: 0, dy: 0 });
    // Gegenprobe: Das erste Vorkommen wird sehr wohl umgesetzt.
    const erstes = alt.stuecke.find((s) => s.original === 1 && s.vorkommen === 0)!;
    const b2 = leer();
    malen(b2, erstes.x + 20, (erstes.y0 + erstes.y1) / 2, 6, 4);
    const anker = textZuAnker(
      alt,
      erstes.seite,
      (erstes.x + 23) / PAGE_W,
      ((erstes.y0 + erstes.y1) / 2 + 2) / PAGE_H,
      'x',
    )!;
    const [v2] = stricheUmsetzen(
      [{ seite: erstes.seite, bild: b2, lage: lageFuer(alt, gesungen) }],
      neu,
      stempel(imText),
    );
    const soll = ankerZuText(neu, anker)[0];
    expect(Math.abs(mitteNach(v2).y - soll.fy * PAGE_H)).toBeLessThan(0.5);
  });

  it('am Seitenende: eine Gruppe ragt nie über den Rand hinaus', () => {
    // Ein hoher Strich ganz unten in der Lücke der letzten Seite: Im größeren Satz ist dort weniger Platz, seine Mitte
    // landet am Seitenende – ungeklemmt ragte die untere Hälfte über die Seite (und ginge beim Umzug verloren).
    const letzte = altSatz.seiten - 1;
    const b = leer();
    malen(b, 20, PAGE_H - 32, 40, 30);
    const mitte = { x: 40, y: PAGE_H - 17 };
    const anker = textZuAnker(altSatz, letzte, mitte.x / PAGE_W, mitte.y / PAGE_H, 'x')!;
    const groesser = [13, 14, 15, 16, 17, 18]
      .map((fontPt) => ({ fontPt }))
      .find((o) => ankerZuText(a4(SECHS, o), anker)[0].fy * PAGE_H + 15 > PAGE_H);
    // Voraussetzung: Der Fall tritt wirklich ein – sonst prüfte der Test nichts.
    expect(groesser).toBeDefined();
    const out = stricheUmsetzen(
      [{ seite: letzte, bild: b, lage: lageFuer(altSatz, vorher) }],
      a4(SECHS, groesser),
      stempel(groesser!),
    );
    for (const v of out) {
      for (const r of v.rechtecke) {
        expect(r.y / MM + v.dy).toBeGreaterThanOrEqual(-1e-9);
        expect((r.y + r.h) / MM + v.dy).toBeLessThanOrEqual(PAGE_H + 1e-9);
        expect(r.x / MM + v.dx).toBeGreaterThanOrEqual(-1e-9);
        expect((r.x + r.w) / MM + v.dx).toBeLessThanOrEqual(PAGE_W + 1e-9);
      }
    }
  });
});

describe('strichLage', () => {
  it('gilt nur für das Bild, zu dem sie gespeichert wurde', () => {
    const bild = 'data:image/png;base64,AAAA';
    const l = strichLageAus(a4(SECHS), 'L1', bild);
    expect(lageFuerBild(l, bild)).toBe(l);
    // Ein älterer App-Stand hat das Bild neu geschrieben, die Lage blieb stehen → Altbestand.
    expect(lageFuerBild(l, 'data:image/png;base64,AAAB')).toBeNull();
    expect(lageFuerBild(l, null)).toBeNull();
    expect(lageFuerBild(null, bild)).toBeNull();
  });

  it('der Abdruck hängt nur am Bildinhalt, nicht am Kopf der Adresse', () => {
    expect(strichAbdruck('data:image/png;base64,QUJD')).toBe(
      strichAbdruck('data:image/x-png;base64,QUJD'),
    );
    expect(strichAbdruck('data:image/png;base64,QUJD')).not.toBe(
      strichAbdruck('data:image/png;base64,QUJE'),
    );
  });
});

// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { jsPDF } from 'jspdf';
import { a4Setzen, lageStempel, satzplaene, type ChordPdfOptions } from './chordPdf';
import { ankerZuText, textZuAnker, type Satzplan } from './rollenAbbildung';
import { PAGE_H, PAGE_W, spaltenX } from './blattMasse';
import {
  ausText,
  strichGruppen,
  stricheUmsetzen,
  zumText,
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

  /** Die gesetzte Zeile, in der ein Punkt steht (Seite, mm). */
  function zeileBei(satz: Satzplan, seite: number, x: number, y: number) {
    return satz.strichZeilen!.find(
      (z) => z.seite === seite && y >= z.y0 && y <= z.y1 && x >= spaltenX(z.spalte, satz.spalten),
    )!;
  }

  it('A+: der Kringel bleibt an Zeile und Wort (Gegenprobe: anteilig im Teil stünde er woanders)', () => {
    const k = kringelIn(1);
    const b = leer();
    malen(b, k.x - 3, k.y - 2, 6, 4);
    const [v] = stricheUmsetzen(
      [{ seite: k.seite, bild: b, lage: lageFuer(altSatz, vorher) }],
      neuSatz,
      stempel(nachher),
    );
    const ist = mitteNach(v);
    const alt = zeileBei(altSatz, k.seite, k.x, k.y);
    const neu = zeileBei(neuSatz, v.nach, ist.x, ist.y);
    // Dieselbe Zeile desselben Teils …
    expect([neu.original, neu.vorkommen, neu.zeile]).toEqual([
      alt.original,
      alt.vorkommen,
      alt.zeile,
    ]);
    // … gleich hoch in ihr …
    const ry = (y: number, z: typeof alt) => (y - z.y0) / (z.y1 - z.y0);
    expect(Math.abs(ry(ist.y, neu) - ry(k.y, alt))).toBeLessThan(0.05);
    // … und waagerecht so viel weiter, wie die Schrift größer ist (Pixel gerundet).
    const start = (z: typeof alt, satz: Satzplan) => spaltenX(z.spalte, satz.spalten) - z.ab;
    const faktor = neu.schrift / alt.schrift;
    expect(faktor).toBeGreaterThan(1.1);
    expect(
      Math.abs(ist.x - start(neu, neuSatz) - (k.x - start(alt, altSatz)) * faktor),
    ).toBeLessThan(0.6);
    // Gegenprobe: Anteilig im Teil (die Regel aus N7a) stünde er waagerecht deutlich daneben.
    const anker = textZuAnker(altSatz, k.seite, k.x / PAGE_W, k.y / PAGE_H, 'x')!;
    const anteilig = ankerZuText(neuSatz, anker)[0];
    expect(Math.abs(anteilig.fx * PAGE_W - ist.x)).toBeGreaterThan(3);
  });

  it('bricht die Zeile im neuen Satz um, kommt ein Kringel am Zeilenende in die Umbruch-Zeile', () => {
    const lang = lied(
      `{comment: Vers 1}\n[C]Eine sehr lange Zeile mit vielen Worten die [G]irgendwann bei großer Schrift [D]umbricht ganz am Ende`,
    );
    const klein = a4(lang, { fontPt: 9 });
    const gross = a4(lang, { fontPt: 18 });
    const zeilenVon = (satz: Satzplan) => satz.strichZeilen!.filter((z) => z.zeile === 0);
    // Vorbedingung: klein eine Zeile, groß mehrere.
    expect(zeilenVon(klein)).toHaveLength(1);
    expect(zeilenVon(gross).length).toBeGreaterThan(1);
    const z0 = zeilenVon(klein)[0];
    const x = spaltenX(0, 1) + 140; // weit rechts in der Zeile
    const y = (z0.y0 + z0.y1) / 2;
    const b = leer();
    malen(b, x - 3, y - 2, 6, 4);
    const [v] = stricheUmsetzen(
      [{ seite: 0, bild: b, lage: lageFuer(klein, { fontPt: 9 }) }],
      gross,
      stempel({ fontPt: 18 }),
    );
    const ist = mitteNach(v);
    const ziel = zeileBei(gross, v.nach, ist.x, ist.y);
    expect(ziel.zeile).toBe(0);
    expect(ziel.ab).toBeGreaterThan(0); // nicht die erste Umbruch-Zeile
    expect(ist.x).toBeLessThan(PAGE_W - 10); // auf dem Blatt
  });

  it('wächst mit der Schrift: Faktor wie die Schrift, um die Mitte der Gruppe, nie verzerrt', () => {
    const k = kringelIn(1);
    const b = leer();
    malen(b, k.x - 3, k.y - 2, 6, 4);
    const [v] = stricheUmsetzen(
      [{ seite: k.seite, bild: b, lage: lageFuer(altSatz, vorher) }],
      neuSatz,
      stempel(nachher),
    );
    const schrift = (satz: Satzplan) => satz.strichZeilen![0].schrift;
    expect(v.skala).toBeCloseTo(schrift(neuSatz) / schrift(altSatz), 5);
    expect(v.skala!).toBeGreaterThan(1.1);
    // Die Mitte ist die der Gruppe (auf ganze Bildpunkte).
    expect(Math.abs(v.um!.x - k.x * MM)).toBeLessThanOrEqual(1);
    expect(Math.abs(v.um!.y - k.y * MM)).toBeLessThanOrEqual(1);
  });

  it('gleiche Schrift (nur Spalten anders): die Gruppe bleibt gleich groß', () => {
    const k = kringelIn(1);
    const b = leer();
    malen(b, k.x - 3, k.y - 2, 6, 4);
    const [v] = stricheUmsetzen(
      [{ seite: k.seite, bild: b, lage: lageFuer(altSatz, vorher) }],
      a4(SECHS, { cols: 2 }),
      stempel({ cols: 2 }),
    );
    expect(v.skala).toBeUndefined();
  });

  it('nur verschoben, nie anders gezeichnet: die Rechtecke bleiben dieselben', () => {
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

/**
 * „Anmerkungen übernehmen“ zwischen „Akkorde & Text“ und „Nur Text“ (OSN N7d, Entscheidung 3): Akkorde schieben Luft in
 * die Zeile – gemessen bis 10 mm. Ein Kringel um ein Wort muss in der anderen Ansicht um DASSELBE Wort liegen.
 * Gemessen wird am gezeichneten Text (wo jsPDF das Wort hinschreibt), nicht an der Rechnung selbst.
 */
describe('Nur Text ↔ Akkorde & Text', () => {
  const DICHT = lied(
    [
      '{comment: Vers 1}',
      '[Gsus4]Herr, [D/F#]dein [Em7]Wort [Cmaj7]ist [Am7]mein [D]Licht Amen Halleluja',
      // SongSelect richtet mit Leerzeichen aus, und Silbentrenner fasst „Nur Text“ zusammen.
      '[C]Gott    [G]   ist gut und treu',
      'Hal - le - [D]lu - ja ewig [G]da',
      // Bricht in beiden Ansichten um, an verschiedenen Stellen – das Leerzeichen am Umbruch fehlt im Satz.
      '[C]Eine sehr lange Zeile mit [G]vielen Worten die irgendwann [D]umbricht und [Em]dann noch weiter [C]geht bis zum Schluss',
      '[C]Noch eine Zeile',
    ].join('\n'),
  );

  /** Setzt das Lied und merkt, wo jsPDF jedes Wort hinschreibt (Mitte, mm). */
  function setzen(opts: ChordPdfOptions) {
    const d = new jsPDF();
    const worte = new Map<string, { x: number; y: number }>();
    const text = d.text.bind(d) as (t: unknown, x: number, y: number, ...r: unknown[]) => jsPDF;
    (d as unknown as { text: typeof text }).text = (t, x, y, ...r) => {
      if (typeof t === 'string') {
        // Jedes Wort des gezeichneten Stücks an seiner Stelle (gleiche Schrift wie beim Zeichnen).
        let ab = 0;
        for (const w of t.split(' ')) {
          if (w && !worte.has(w)) worte.set(w, { x: x + ab + d.getTextWidth(w) / 2, y: y - 1.5 });
          ab += d.getTextWidth(w + ' ');
        }
      }
      return text(t, x, y, ...r);
    };
    const satz = a4Setzen({ ...DICHT, chordpro: DICHT.chordpro }, opts, d);
    return { satz, worte };
  }

  // Schrift 16: Die lange Zeile bricht so in beiden Ansichten um, an verschiedenen Stellen.
  for (const [von, nach] of [
    [{ fontPt: 16 }, { lyricsOnly: true, fontPt: 16 }],
    [{ lyricsOnly: true, fontPt: 16 }, { fontPt: 16 }],
  ] as [ChordPdfOptions, ChordPdfOptions][]) {
    it(`${von.lyricsOnly ? 'Nur Text → Akkorde' : 'Akkorde → Nur Text'}: der Kringel liegt um dasselbe Wort`, () => {
      const a = setzen(von);
      const n = setzen(nach);
      // Vorbedingung: Die lange Zeile bricht um.
      expect(a.satz.strichZeilen!.filter((z) => z.zeile === 3).length).toBeGreaterThan(1);
      for (const wort of ['Amen', 'Halleluja', 'Licht', 'treu', 'ewig', 'Schluss']) {
        const w = a.worte.get(wort)!;
        const ziel = n.worte.get(wort)!;
        const b = leer();
        malen(b, w.x - 3, w.y - 2, 6, 4);
        const [v] = stricheUmsetzen(
          [{ seite: 0, bild: b, lage: lageFuer(a.satz, von) }],
          n.satz,
          stempel(nach),
        );
        const ist = mitteNach(v);
        expect(Math.abs(ist.x - ziel.x), wort).toBeLessThan(1);
        expect(Math.abs(ist.y - ziel.y), wort).toBeLessThan(2);
      }
      // Vorbedingung: Ohne über den Text zu rechnen stünde er daneben – die Ansichten sind dort wirklich verschieden.
      for (const wort of ['Amen', 'treu', 'ewig'])
        expect(Math.abs(a.worte.get(wort)!.x - n.worte.get(wort)!.x), wort).toBeGreaterThan(2);
    });
  }

  it('zumText/ausText: was eine Zeile breiter ist als ihr Text, zählt zum Anfang des nächsten Stücks', () => {
    // Bis 20 mm in der Zeile = bis 15 mm im Text; danach 5 mm Platz für einen Akkord.
    const stellen: [number, number][] = [
      [0, 0],
      [20, 15],
    ];
    expect(zumText(10, stellen)).toBe(10);
    expect(zumText(18, stellen)).toBe(15);
    expect(zumText(25, stellen)).toBe(20);
    expect(ausText(10, stellen)).toBe(10);
    expect(ausText(15, stellen)).toBe(20);
    expect(ausText(20, stellen)).toBe(25);
  });

  it('ein Kringel um einen Akkord bleibt in „Nur Text“ in seiner Zeile (nicht in der darüber)', () => {
    const a = setzen({});
    const n = setzen({ lyricsOnly: true });
    // Die Akkordzeile über „Amen“-Zeile: oben in der gesetzten Zeile von „Akkorde & Text“.
    const w = a.worte.get('Wort')!;
    const zeile = a.satz.strichZeilen!.find((z) => z.zeile === 0)!;
    const b = leer();
    malen(b, w.x - 3, zeile.y0 + 0.5, 6, 2);
    const [v] = stricheUmsetzen(
      [{ seite: 0, bild: b, lage: lageFuer(a.satz, {}) }],
      n.satz,
      stempel({ lyricsOnly: true }),
    );
    const ziel = n.satz.strichZeilen!.find((z) => z.zeile === 0)!;
    const ist = mitteNach(v);
    expect(ist.y).toBeGreaterThanOrEqual(ziel.y0 - 0.5);
    expect(ist.y).toBeLessThanOrEqual(ziel.y1 + 0.5);
  });

  it('Lagen ohne Textstellen (vor N7d) rechnen wie bisher – kein Versatz für alte Striche', () => {
    const vorher = setzen({ fontPt: 11 });
    const nachher = setzen({ fontPt: 14 });
    const ohne = (satz: Satzplan): Satzplan => ({
      ...satz,
      strichZeilen: satz.strichZeilen!.map(({ textStellen: _t, ...z }) => z),
    });
    const w = vorher.worte.get('Amen')!;
    const b = leer();
    malen(b, w.x - 3, w.y - 2, 6, 4);
    const um = (alt: Satzplan, neu: Satzplan) =>
      mitteNach(
        stricheUmsetzen(
          [{ seite: 0, bild: b, lage: lageFuer(alt, { fontPt: 11 }) }],
          neu,
          stempel({ fontPt: 14 }),
        )[0],
      );
    // Alt ohne Textstellen, neu mit: genau wie beide ohne (N7b).
    const altOhne = um(ohne(vorher.satz), nachher.satz);
    const beideOhne = um(ohne(vorher.satz), ohne(nachher.satz));
    expect(Math.abs(altOhne.x - beideOhne.x)).toBeLessThan(0.01);
    // Mit Textstellen auf beiden Seiten an seinem Wort.
    const mit = um(vorher.satz, nachher.satz);
    expect(Math.abs(mit.x - nachher.worte.get('Amen')!.x)).toBeLessThan(1);
  });
});

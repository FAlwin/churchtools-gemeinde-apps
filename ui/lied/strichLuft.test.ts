// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { satzplaene } from './chordPdf';
import { streifen } from './rollenAbbildung';
import { PAGE_W } from './blattMasse';
import {
  bloecke,
  lassoAblegbar,
  nebenBloecken,
  stricheAusDerLuft,
  type Block,
  type Umzug,
} from './strichLuft';
import type { StrichBild } from './strichGruppen';
import type { SetlistSong } from '@shared/types/index';

/** Gerechnet gegen ECHTE Sätze (`satzplaene`): Ändert sich die Luft der Rolle, fällt es hier auf. */
const zeilen = (n: number) => Array(n).fill('[C]Zeile mit [G]Text').join('\n');
const TEXT = [
  `{comment: Vers 1}\n${zeilen(6)}`,
  `{comment: Vers 2}\n${zeilen(4)}\n----\n${zeilen(4)}`,
  `{comment: Vers 3}\n${zeilen(6)}`,
].join('\n');
const LIED = { id: 1, title: 'T', author: '', originalKey: 'C', targetKey: 'C', chordpro: TEXT };

const MM = 4; // Bildpunkte je mm
function rolle(cols: 1 | 2 = 1) {
  const abb = satzplaene(LIED as SetlistSong, { cols });
  const hoehe = Math.ceil(abb.rolle.hoehe);
  const liste = streifen(abb);
  return { hoehe, mm: bloecke(liste, hoehe), px: bloecke(liste, hoehe * MM, MM), abb };
}
const leer = (hoehe: number): StrichBild => ({
  width: PAGE_W * MM,
  height: hoehe * MM,
  data: new Uint8ClampedArray(PAGE_W * MM * hoehe * MM * 4),
});
type R = [x: number, y: number, w: number, h: number];
function malen(b: StrichBild, ...formen: R[]) {
  for (const [x, y, w, h] of formen)
    for (let py = Math.round(y * MM); py < Math.round((y + h) * MM); py++)
      for (let px = Math.round(x * MM); px < Math.round((x + w) * MM); px++)
        b.data[(py * b.width + px) * 4 + 3] = 255;
  return b;
}
/** So steht das Bild nach dem Speichern: umgezogen, und neben den Blöcken bleibt nichts. */
function gespeichert(b: StrichBild, umzuege: Umzug[], bl: Block[]): StrichBild {
  const n = { ...b, data: b.data.slice() };
  const jede = (u: Umzug, f: (x: number, y: number) => void) => {
    for (const r of u.rechtecke)
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) f(x, y);
  };
  const an = (x: number, y: number) => (y * b.width + x) * 4 + 3;
  for (const u of umzuege) jede(u, (x, y) => (n.data[an(x, y)] = 0));
  for (const u of umzuege)
    jede(u, (x, y) => {
      if (b.data[an(x, y)]) n.data[an(x + u.dx, y + u.dy)] = 255;
    });
  for (let y = 0; y < b.height; y++)
    for (let x = 0; x < b.width; x++)
      if (!bl.some((k) => x >= k.x0 && x < k.x1 && y >= k.y0 && y < k.y1)) n.data[an(x, y)] = 0;
  return n;
}
const flaeche = (b: StrichBild) => b.data.reduce((s, v, i) => (i % 4 === 3 && v ? s + 1 : s), 0);
/** Wo zwischen `x0` und `x1` (mm) Farbe steht: oben und unten, in mm. */
function hoehen(b: StrichBild, x0 = 0, x1 = PAGE_W): [number, number] | null {
  let [o, u] = [Infinity, -1];
  for (let y = 0; y < b.height; y++)
    for (let x = x0 * MM; x < x1 * MM; x++)
      if (b.data[(y * b.width + x) * 4 + 3]) {
        o = Math.min(o, y);
        u = y + 1;
      }
  return u < 0 ? null : [o / MM, u / MM];
}
function speichern(r: ReturnType<typeof rolle>, ...formen: R[]) {
  const vorher = malen(leer(r.hoehe), ...formen);
  const umzuege = stricheAusDerLuft(vorher, r.px, MM);
  return { vorher, umzuege, nachher: gespeichert(vorher, umzuege, r.px) };
}

const eine = rolle();
// Kopf · Vers 1 · Vers 2 bis zum ---- · danach · Vers 3
const [KOPF, V1, V2, V2B, V3] = eine.mm;

describe('bloecke', () => {
  it('Titelkopf, jeder Teil und das Stück nach dem ---- sind je EIN Block, dazwischen Luft', () => {
    expect(eine.mm).toHaveLength(5);
    for (let i = 1; i < 5; i++) expect(eine.mm[i].y0 - eine.mm[i - 1].y1).toBeGreaterThan(9);
    // Der Abstand hinter dem Teil gehört dazu – sonst wäre er der „nächste Block“, in den nichts passt.
    expect(V1.y1).toBeGreaterThan(eine.abb.rolle.stuecke[0].y1 + 1);
  });

  it('die Rolle endet, wo sie endet – der Platz darunter auf A4 zählt nicht', () => {
    expect(V3.y1).toBeLessThanOrEqual(eine.hoehe);
  });
});

describe('stricheAusDerLuft', () => {
  it('alles in Blöcken: nichts rückt', () => {
    const { umzuege } = speichern(eine, [20, V1.y0 + 5, 40, 2], [60, V3.y0 + 1, 3, 20]);
    expect(umzuege).toEqual([]);
  });

  it.each([
    ['unter dem Titelkopf', KOPF, V1],
    ['zwischen zwei Teilen', V1, V2],
    ['am ----', V2, V2B],
  ])('nur in der Luft %s: rückt an den näheren Nachbarn, vollständig', (_n, oben, unten) => {
    for (const [y, ziel] of [
      [oben.y1 + 1, oben],
      [unten.y0 - 4, unten],
    ] as const) {
      const { vorher, nachher } = speichern(eine, [80, y, 20, 3]);
      const [y0, y1] = hoehen(nachher)!;
      expect(y0).toBeGreaterThanOrEqual(ziel.y0);
      expect(y1).toBeLessThanOrEqual(ziel.y1);
      expect(Math.abs(y0 - y)).toBeLessThan(5);
      expect(flaeche(nachher)).toBe(flaeche(vorher));
    }
  });

  it('noch einmal speichern verschiebt nichts – auch wenn das Umrechnen den Rand um 1 px verwischt', () => {
    const { nachher } = speichern(eine, [80, V1.y1 + 1.13, 20, 3.1], [30, V2B.y0 - 3.3, 9.6, 2.2]);
    expect(flaeche(nachher)).toBeGreaterThan(0);
    expect(stricheAusDerLuft(nachher, eine.px, MM)).toEqual([]);
    const verwischt = { ...nachher, data: nachher.data.slice() };
    for (let i = 3; i < nachher.data.length; i += 4)
      if (nachher.data[i])
        for (const d of [-1, 1, -nachher.width, nachher.width]) verwischt.data[i + d * 4] = 255;
    expect(stricheAusDerLuft(verwischt, eine.px, MM)).toEqual([]);
  });

  it('am Rand eines Blocks, wo schon die Verwischung in die Luft ragt: bleibt', () => {
    expect(speichern(eine, [80, V1.y1 - 3, 20, 3.25]).umzuege).toEqual([]);
  });

  it('was in den Teil hineinragt, rückt als Ganzes dorthin; ein anderer Strich im Teil bleibt', () => {
    const { vorher, nachher } = speichern(eine, [80, V2.y0 - 5, 20, 7], [140, V2.y0 + 2, 20, 2]);
    const [y0, y1] = hoehen(nachher, 80, 100)!;
    expect(y0).toBeGreaterThanOrEqual(V2.y0);
    expect(y1 - y0).toBeCloseTo(7, 0);
    expect(hoehen(nachher, 140, 160)).toEqual(hoehen(vorher, 140, 160));
  });

  it('„2x“ und ein Pfeil daneben in derselben Luft rücken gemeinsam', () => {
    const { umzuege } = speichern(eine, [80, V1.y1 + 5, 5, 6], [100, V1.y1 + 8.5, 12, 2]);
    expect(umzuege).toHaveLength(1);
  });

  it('quer von Vers 1 in Vers 2: Beide Enden bleiben stehen, nur das Stück in der Luft entfällt', () => {
    const { vorher, umzuege, nachher } = speichern(eine, [50, V1.y1 - 25, 1, V2.y0 - V1.y1 + 50]);
    expect(umzuege).toEqual([]);
    expect(hoehen(nachher)).toEqual(hoehen(vorher));
  });

  it('größtenteils in der Luft, berührt beide Teile: rückt als Ganzes, nichts entfällt', () => {
    const { vorher, nachher } = speichern(eine, [50, V1.y1 - 2, 30, V2.y0 - V1.y1 + 4]);
    expect(flaeche(nachher)).toBe(flaeche(vorher));
  });

  it('ein Wort in der Luft NAHE an Strichen in beiden Teilen ist nicht „quer“ – es bleibt erhalten', () => {
    // Je 1 mm Abstand zu den hohen Strichen darüber und darunter: nah genug für eine Gruppe, aber nicht verbunden.
    const wort: R = [50, V1.y1 + 1.5, 10, V2.y0 - V1.y1 - 3];
    const nah: R[] = [
      [50, V1.y1 - 30, 10, 29.9],
      [50, V2.y0 + 0.1, 10, 30],
    ];
    const allein = speichern(eine, ...nah);
    const { umzuege } = speichern(eine, wort, ...nah);
    expect(allein.umzuege).toEqual([]);
    const hoehe = umzuege.flatMap((u) => u.rechtecke).reduce((s, r) => s + r.w * r.h, 0);
    expect(hoehe).toBeGreaterThanOrEqual(wort[2] * wort[3] * MM * MM);
    // Die beiden im Teil rühren sich nicht.
    for (const u of umzuege)
      for (const r of u.rechtecke) {
        expect(r.y).toBeGreaterThanOrEqual((V1.y1 - 0.5) * MM);
        expect(r.y + r.h).toBeLessThanOrEqual((V2.y0 + 0.5) * MM);
      }
  });

  it('ein Kringel um den ganzen Teil: Die Seiten bleiben, oben und unten rücken an den Rand', () => {
    const [y0, h] = [V2B.y0 - 6, V2B.y1 - V2B.y0 + 12];
    const { vorher, umzuege, nachher } = speichern(
      eine,
      [20, y0, 100, 1],
      [20, y0 + h - 1, 100, 1],
      [20, y0, 1, h],
      [119, y0, 1, h],
    );
    expect(umzuege).toHaveLength(2);
    // Der obere und der untere Bogen sind noch da (in der Mitte, wo keine Seiten stehen).
    const [o, u] = hoehen(nachher, 60, 80)!;
    expect(o).toBeCloseTo(V2B.y0 + 0.5, 0);
    expect(u).toBeCloseTo(V2B.y1 - 0.5, 0);
    expect(hoehen(vorher, 60, 80)![0]).toBeLessThan(V2B.y0 - 5);
  });

  it('unter dem letzten Teil bleibt alles, solange A4 dort Platz hat; darunter rückt es hinauf', () => {
    const tief = { ...eine.px[4], y1: eine.px[4].y1 - 5 * MM };
    const knapp = { ...eine, px: [...eine.px.slice(0, 4), tief] };
    const y = eine.hoehe - 4;
    expect(speichern(eine, [60, y - 1, 20, 2]).umzuege).toEqual([]);
    const { vorher, nachher } = speichern(knapp, [60, y, 20, 2]);
    expect(flaeche(nachher)).toBe(flaeche(vorher));
    expect(hoehen(nachher)![1]).toBeLessThanOrEqual(tief.y1 / MM);
  });

  it('zwei Spalten: in der Luft und rechts neben dem schmalen Streifen – beides bleibt erhalten', () => {
    const zwei = rolle(2);
    const [, v1, v2] = zwei.mm;
    expect(v1.x1).toBeLessThan(PAGE_W - 50);
    const luft = speichern(zwei, [40, v1.y1 + 3, 20, 3]);
    expect(flaeche(luft.nachher)).toBe(flaeche(luft.vorher));
    expect(luft.umzuege[0].dx).toBe(0);
    const daneben = speichern(zwei, [150, v2.y0 + 10, 20, 3]);
    expect(flaeche(daneben.nachher)).toBe(flaeche(daneben.vorher));
    // Auf derselben Höhe, nur nach links.
    expect(daneben.umzuege).toHaveLength(1);
    expect(daneben.umzuege[0].dy).toBe(0);
  });

  it('zwei Spalten: breiter als der Streifen – bleibt an den Nachbarteilen, springt nie quer durchs Lied', () => {
    const zwei = rolle(2);
    const [vor, letzter] = zwei.mm.slice(-2);
    const luft = letzter.y0 - vor.y1;
    for (const form of [
      [5, vor.y1 + 3, 200, 1],
      [5, letzter.y0 - 4, 200, 3],
      // Rechts daneben, den ganzen Teil entlang.
      [150, vor.y0 - 2, 1, vor.y1 - vor.y0 + 4],
    ] as R[]) {
      const { umzuege, nachher } = speichern(zwei, form);
      expect(umzuege.length).toBeGreaterThan(0);
      for (const u of umzuege) expect(Math.abs(u.dy) / MM).toBeLessThan(luft + 5);
      const [y0, y1] = hoehen(nachher)!;
      expect(y1 - y0).toBeGreaterThan(form[3] - 6);
    }
  });

  it('ein dünner Strich haarscharf neben dem Teil verschwindet nicht im Spiel', () => {
    for (const y of [V1.y1 + 0.05, V2.y0 - 0.5]) {
      const { vorher, nachher } = speichern(eine, [80, y, 20, 0.5]);
      expect(flaeche(vorher)).toBeGreaterThan(0);
      expect(flaeche(nachher)).toBe(flaeche(vorher));
    }
  });
});

describe('nebenBloecken', () => {
  it('deckt genau das ab, was nicht in einem Block liegt', () => {
    const { px, hoehe } = rolle(2);
    const felder = nebenBloecken(px, PAGE_W * MM, hoehe * MM);
    for (let y = 2; y < hoehe * MM; y++)
      for (let x = 2; x < PAGE_W * MM; x += 13) {
        const tief = px.some((k) => x >= k.x0 && x < k.x1 && y >= k.y0 && y < k.y1);
        const n = felder.filter(
          (r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h,
        ).length;
        if (tief) expect(n).toBe(0);
        else {
          const nah = px.some(
            (k) => x >= k.x0 - 1 && x < k.x1 + 1 && y >= k.y0 - 1 && y < k.y1 + 1,
          );
          if (!nah) expect(n).toBe(1);
        }
      }
  });
});

describe('lassoAblegbar – dieselben Blöcke wie beim Speichern (#615)', () => {
  it('im Teil und in der Luft darüber ja, über den Rand der Rolle hinaus nein', () => {
    const ok = (y: number, h = 10) => lassoAblegbar(eine.mm, { x: 20, y, w: 60, h }, eine.hoehe);
    expect(ok(V1.y0 + 2)).toBe(true);
    expect(ok(V1.y1 + 2)).toBe(true);
    expect(ok(V1.y1 - 5, 30)).toBe(true);
    expect(ok(-1)).toBe(false);
    expect(ok(eine.hoehe - 9)).toBe(false);
  });

  it('zwei Spalten: rechts neben dem schmalen Streifen nein – auch nicht auf Höhe der Luft', () => {
    const { mm, hoehe } = rolle(2);
    const v1 = mm[1];
    const bei = (x: number, y: number) => lassoAblegbar(mm, { x, y, w: 20, h: 1 }, hoehe);
    expect(bei(v1.x0 + 1, v1.y0 + 1)).toBe(true);
    expect(bei(v1.x1 + 5, v1.y0 + 1)).toBe(false);
    expect(bei(v1.x1 + 5, v1.y1 + 2)).toBe(false);
  });
});

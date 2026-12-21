import { describe, expect, it } from 'vitest';
import { bereichAn, bereicheInPx, sprungKnoepfe } from './teilFuerTeil';

/** Zwei Lieder untereinander: das erste mit Vers 1 (am ---- geteilt) und Chorus, das zweite nur mit einem Vers. */
const BEREICHE = bereicheInPx([
  {
    oben: 0,
    pxProMm: 2,
    teile: [
      { teil: -1, name: '', fort: false, y0: 0, y1: 40 },
      { teil: 0, name: 'Vers 1', fort: false, y0: 40, y1: 100 },
      { teil: 0, name: 'Vers 1', fort: true, y0: 100, y1: 150 },
      { teil: 1, name: 'Chorus', fort: false, y0: 150, y1: 220 },
    ],
  },
  { oben: 500, pxProMm: 2, teile: null },
  {
    oben: 1000,
    pxProMm: 2,
    teile: [
      { teil: -1, name: '', fort: false, y0: 0, y1: 30 },
      { teil: 0, name: '', fort: false, y0: 30, y1: 90 },
    ],
  },
]);

describe('bereicheInPx / bereichAn', () => {
  it('mm in Bildpunkte, über alle Seiten; Dokumente ohne Teile fallen weg', () => {
    expect(BEREICHE.map((b) => [b.seite, b.y0, b.y1])).toEqual([
      [0, 0, 80],
      [0, 80, 200],
      [0, 200, 300],
      [0, 300, 440],
      [2, 1000, 1060],
      [2, 1060, 1180],
    ]);
  });

  it('der letzte Teil eines Lieds reicht bis zur Unterkante der Rolle – über CCLI und Notizen bis zum nächsten Lied', () => {
    const teile = [
      { teil: -1, name: '', fort: false, y0: 0, y1: 40 },
      { teil: 0, name: 'Vers 1', fort: false, y0: 40, y1: 100 },
      { teil: 1, name: 'Chorus', fort: false, y0: 100, y1: 160 },
    ];
    const mit = bereicheInPx([{ oben: 0, pxProMm: 2, teile, unten: 400 }]);
    expect(mit.map((b) => b.y1)).toEqual([80, 200, 400]);
    // Unter dem Text, aber über dem Hinweis: noch der Chorus, nicht „kein Teil“.
    expect(bereichAn(mit, 380)).toBe(2);
    // Ohne gemessene Unterkante bleibt es beim Satzplan; kürzer als der Satzplan wird der Teil nie.
    expect(bereicheInPx([{ oben: 0, pxProMm: 2, teile }]).map((b) => b.y1)).toEqual([80, 200, 320]);
    expect(bereicheInPx([{ oben: 0, pxProMm: 2, teile, unten: 250 }]).map((b) => b.y1)).toEqual([
      80, 200, 320,
    ]);
  });

  it('Trennbalken: über jedem Teil und jedem Abschnitt nach ----, nie über dem Titel', () => {
    // 1,2 mm × 2 px/mm, gerundet – nie dünner als ein Bildpunkt.
    expect(BEREICHE.map((b) => b.balken)).toEqual([0, 2, 2, 2, 0, 2]);
  });

  it('oben am Bildschirm: der Bereich, in dem die Oberkante liegt (Rundung zählt mit)', () => {
    expect(bereichAn(BEREICHE, 0)).toBe(0);
    expect(bereichAn(BEREICHE, 79)).toBe(1);
    expect(bereichAn(BEREICHE, 250)).toBe(2);
    // Zwischen den Liedern (CCLI, Dokument): keiner.
    expect(bereichAn(BEREICHE, 700)).toBe(-1);
  });
});

describe('sprungKnoepfe – die Sprungleiste am rechten Rand', () => {
  it('↑ und je Teil ein Kürzel; der Teil nach ---- gehört zum Knopf davor', () => {
    const k = sprungKnoepfe(BEREICHE, 210);
    expect(k.map((x) => [x.text, x.y, x.aktiv])).toEqual([
      ['', 0, false],
      ['V1', 80, true],
      ['C', 300, false],
    ]);
    expect(k[0]).toMatchObject({ titel: true, name: 'Liedanfang' });
    expect(k[1].name).toBe('Vers 1');
  });

  it('zeigt die Teile des Lieds, das gerade oben steht; ohne Überschrift die Nummer', () => {
    const k = sprungKnoepfe(BEREICHE, 1070);
    expect(k.map((x) => [x.text, x.name, x.aktiv])).toEqual([
      ['', 'Liedanfang', false],
      ['1', 'Teil 1', true],
    ]);
  });

  it('auf einem Dokument oder zwischen den Liedern: keine Knöpfe', () => {
    expect(sprungKnoepfe(BEREICHE, 700)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import {
  EIGENE_FARBEN_MAX,
  FESTE_FARBEN,
  LESBAR_KONTRAST,
  eigeneFarbeAendern,
  eigeneFarbeEntfernen,
  eigeneFarbeHinzu,
  eigeneFarbenLesen,
  farbeAus,
  farbeHex,
  farbeRgb,
  gleicheFarbe,
  istFesteFarbe,
  kontrast,
  lesbarMachen,
  type EigeneFarbe,
  type Rgb,
} from './blattFarben';

/** Farben des Liedblatts (Bühne/OnSong Kasten Punkt 4): fest + eigene, lesbar auf dem anderen Blatt. */
const WEISS: Rgb = [255, 255, 255];
const SCHWARZ: Rgb = [0, 0, 0];
const gelb = (dunkel: boolean): EigeneFarbe => ({ id: 'e1', hex: '#ffd21e', dunkel });

describe('farbeRgb', () => {
  it('feste Farben: je Blatt der eigene Ton', () => {
    expect(farbeRgb('Blau', false)).toEqual(FESTE_FARBEN.Blau.hell);
    expect(farbeRgb('Blau', true)).toEqual(FESTE_FARBEN.Blau.dunkel);
  });

  it('eigene Farbe: auf dem Blatt, auf dem sie gewählt wurde, genau so', () => {
    expect(farbeRgb(gelb(true), true)).toEqual([255, 210, 30]);
    expect(farbeRgb({ ...gelb(false), hex: '#123456' }, false)).toEqual([0x12, 0x34, 0x56]);
  });

  it('eigene Farbe auf dem anderen Blatt: so weit angepasst, dass sie lesbar ist – auch im (hellen) Teilen-PDF', () => {
    // Gelb auf Weiß ist kaum lesbar: auf dem dunklen Blatt gewählt, wird es für das helle dunkler.
    const hell = farbeRgb(gelb(true), false);
    expect(kontrast(hell, WEISS)).toBeGreaterThanOrEqual(LESBAR_KONTRAST);
    expect(hell).not.toEqual([255, 210, 30]);
    // Dunkelblau auf Schwarz: auf dem hellen gewählt, wird es für das dunkle heller.
    const dunkel = farbeRgb({ id: 'e2', hex: '#1a237e', dunkel: false }, true);
    expect(kontrast(dunkel, SCHWARZ)).toBeGreaterThanOrEqual(LESBAR_KONTRAST);
  });

  it('nur so weit wie nötig: eine schon lesbare Farbe bleibt, wie sie ist', () => {
    expect(lesbarMachen([200, 0, 0], false)).toEqual([200, 0, 0]);
    // Gelb wird in 5-%-Schritten zu Schwarz geschoben; der Schritt davor wäre noch nicht lesbar.
    const c: Rgb = [255, 210, 30];
    const neu = lesbarMachen(c, false);
    const schritt = Math.round((1 - neu[0] / 255) * 20);
    const davor = c.map((v) => Math.round(v * (1 - (schritt - 1) / 20))) as Rgb;
    expect(kontrast(neu, WEISS)).toBeGreaterThanOrEqual(LESBAR_KONTRAST);
    expect(kontrast(davor, WEISS)).toBeLessThan(LESBAR_KONTRAST);
  });

  it('farbeHex: der Ton als #rrggbb', () => {
    expect(farbeHex('Blau', false)).toBe('#155dfc');
  });
});

describe('Kennung auflösen', () => {
  const eigene = [gelb(false)];
  it('feste Farbe per Name, eigene per id, Unbekanntes → null (der Aufrufer nimmt seine Vorgabe)', () => {
    expect(farbeAus('Rot', eigene)).toBe('Rot');
    expect(farbeAus('e1', eigene)).toEqual(gelb(false));
    expect(farbeAus('e9', eigene)).toBeNull();
    expect(farbeAus(null, eigene)).toBeNull();
  });

  it('„toString“ ist keine Farbe (kein `in` über die Prototypkette)', () => {
    expect(istFesteFarbe('toString')).toBe(false);
    expect(farbeAus('constructor', [])).toBeNull();
  });

  it('gleicheFarbe vergleicht bei eigenen auch Ton und Blatt', () => {
    expect(gleicheFarbe(gelb(false), gelb(false))).toBe(true);
    expect(gleicheFarbe(gelb(false), { ...gelb(false), hex: '#000000' })).toBe(false);
    expect(gleicheFarbe(gelb(false), gelb(true))).toBe(false);
    expect(gleicheFarbe('Rot', 'Rot')).toBe(true);
  });
});

describe('die Liste der eigenen Farben', () => {
  it('lesen: Kaputtes, Doppeltes und Überzähliges fällt weg', () => {
    const roh = [
      { id: 'e1', hex: '#FFD21E', dunkel: true },
      { id: 'e1', hex: '#000000', dunkel: false },
      { id: 'e2', hex: 'rot', dunkel: false },
      { id: 'Rot', hex: '#ff0000', dunkel: false },
      'x',
      null,
      ...Array.from({ length: 10 }, (_, i) => ({ id: `e${i + 10}`, hex: '#010203' })),
    ];
    const l = eigeneFarbenLesen(roh);
    expect(l[0]).toEqual({ id: 'e1', hex: '#ffd21e', dunkel: true });
    expect(l).toHaveLength(EIGENE_FARBEN_MAX);
    expect(new Set(l.map((e) => e.id)).size).toBe(l.length);
    expect(eigeneFarbenLesen({})).toEqual([]);
  });

  it('hinzufügen höchstens sieben', () => {
    let l: EigeneFarbe[] = [];
    for (let i = 0; i < 9; i++)
      l = eigeneFarbeHinzu(l, { id: `e${i}`, hex: '#010203', dunkel: false });
    expect(l).toHaveLength(EIGENE_FARBEN_MAX);
  });

  it('ändern setzt Ton und Blatt, entfernen nimmt sie heraus', () => {
    const l = eigeneFarbeAendern([gelb(false)], 'e1', '#00AA00', true);
    expect(l).toEqual([{ id: 'e1', hex: '#00aa00', dunkel: true }]);
    expect(eigeneFarbeEntfernen(l, 'e1')).toEqual([]);
  });
});

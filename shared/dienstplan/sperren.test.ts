import { describe, expect, it } from 'vitest';
import type { PlatzOrt } from './einteilen';
import { VORRANG_AUFBEWAHREN_TAGE } from './vorrang';
import {
  aendereSperren,
  bewirkt,
  istGesperrt,
  platzNr,
  sperrenAus,
  type SperrAenderung,
} from './sperren';
import { sperren, sperrenWert, sperrenWertAndereFassung } from './sperren.testutil';

const HEUTE = '2026-12-16';
const ort = (eventId: number, serviceId: number, index: number | null): PlatzOrt => ({
  eventId,
  serviceId,
  index,
});
const tage = (...e: [number, string][]) => new Map(e);
const a = (x: Partial<SperrAenderung>): SperrAenderung => ({
  sperren: [],
  oeffnen: [],
  tage: new Map(),
  ...x,
});

describe('sperrenAus – lesen', () => {
  it('Roundtrip: was der Schreiber baut, liest der Leser (und umgekehrt über istGesperrt)', () => {
    const s = sperren({ termine: { '20': ['2026-12-20', { '7': [1, 3] }] } });
    expect(s.termine['20']).toEqual(['2026-12-20', { '7': [1, 3] }]);
    expect(istGesperrt(s, ort(20, 7, 1))).toBe(true);
    expect(istGesperrt(s, ort(20, 7, 3))).toBe(true);
    expect(istGesperrt(s, ort(20, 7, 2))).toBe(false);
    expect(istGesperrt(s, ort(20, 8, 1))).toBe(false);
    expect(istGesperrt(s, ort(21, 7, 1))).toBe(false);
    expect(istGesperrt(null, ort(20, 7, 1))).toBe(false);
  });

  it('ein einziger Platz (index null) und Platz 1 von zweien sind derselbe Platz – die Sperre bleibt beim Wechsel 1 ↔ 2', () => {
    expect(platzNr(null)).toBe(1);
    expect(platzNr(1)).toBe(1);
    expect(platzNr(2)).toBe(2);
    const s = sperren({ termine: { '20': ['2026-12-20', { '7': [1] }] } });
    expect(istGesperrt(s, ort(20, 7, null))).toBe(true);
    expect(istGesperrt(s, ort(20, 7, 1))).toBe(true);
    expect(istGesperrt(s, ort(20, 7, 2))).toBe(false);
  });

  it('fremde Art oder kein JSON → null (geht uns nichts an)', () => {
    expect(
      sperrenAus({ id: 1, dataCategoryId: 30, value: JSON.stringify({ art: 'x' }) }),
    ).toBeNull();
    expect(sperrenAus({ id: 1, dataCategoryId: 30, value: 'kein json' })).toBeNull();
    expect(sperrenAus({ id: 1, dataCategoryId: 30, value: '5' })).toBeNull();
  });

  it('unsere Art, aber andere Fassung oder kaputte Form → „unlesbar“, nie „keine Sperren“', () => {
    expect(sperrenAus(sperrenWertAndereFassung())).toBe('unlesbar');
    const kaputt = (zusatz: object) => ({
      id: 1,
      dataCategoryId: 30,
      value: JSON.stringify({
        art: 'dienstplaner-sperren',
        fassung: 1,
        version: 1,
        zeit: 'z',
        termine: {},
        ...zusatz,
      }),
    });
    expect(sperrenAus(kaputt({ termine: { '20': ['20.12.2026', { '7': [1] }] } }))).toBe(
      'unlesbar',
    );
    expect(sperrenAus(kaputt({ termine: { x: ['2026-12-20', { '7': [1] }] } }))).toBe('unlesbar');
    expect(sperrenAus(kaputt({ termine: { '20': ['2026-12-20', { '7': [0] }] } }))).toBe(
      'unlesbar',
    );
    expect(sperrenAus(kaputt({ termine: { '20': ['2026-12-20', { '7': [1.5] }] } }))).toBe(
      'unlesbar',
    );
    expect(sperrenAus(kaputt({ unbekannt: 1 }))).toBe('unlesbar');
    expect(sperrenAus(kaputt({ version: 'eins' }))).toBe('unlesbar');
  });

  it('ein leeres Dokument ist lesbar', () => {
    expect(sperrenAus(sperrenWert({ termine: {} }))).toMatchObject({ termine: {} });
  });
});

describe('aendereSperren', () => {
  it('sperrt neue Plätze: Nummern sortiert und ohne Doppelte, Tag aus `tage`', () => {
    const t = aendereSperren(
      null,
      a({
        sperren: [ort(20, 7, 3), ort(20, 7, 1), ort(20, 7, 3), ort(20, 8, null)],
        tage: tage([20, '2026-12-20']),
      }),
      HEUTE,
    );
    expect(t).toEqual({ '20': ['2026-12-20', { '7': [1, 3], '8': [1] }] });
  });

  it('öffnet Plätze; leere Dienste und Termine fallen raus', () => {
    const alt = sperren({
      termine: {
        '20': ['2026-12-20', { '7': [1, 2], '8': [1] }],
        '21': ['2026-12-27', { '7': [1] }],
      },
    });
    const t = aendereSperren(alt, a({ oeffnen: [ort(20, 8, null), ort(21, 7, 1)] }), HEUTE);
    expect(t).toEqual({ '20': ['2026-12-20', { '7': [1, 2] }] });
  });

  it('ist idempotent: dieselbe Änderung noch einmal auf das Ergebnis ändert nichts', () => {
    const x = a({
      sperren: [ort(20, 7, 2)],
      oeffnen: [ort(20, 7, 1)],
      tage: tage([20, '2026-12-20']),
    });
    const alt = sperren({ termine: { '20': ['2026-12-20', { '7': [1] }] } });
    const eins = aendereSperren(alt, x, HEUTE);
    const zwei = aendereSperren(sperren({ termine: eins }), x, HEUTE);
    expect(zwei).toEqual(eins);
    expect(eins).toEqual({ '20': ['2026-12-20', { '7': [2] }] });
  });

  it('verschobener Termin: der Tag vorhandener Einträge wird aufgefrischt', () => {
    const alt = sperren({ termine: { '20': ['2026-12-20', { '7': [1] }] } });
    const t = aendereSperren(
      alt,
      a({ sperren: [ort(20, 7, 2)], tage: tage([20, '2026-12-23']) }),
      HEUTE,
    );
    expect(t['20'][0]).toBe('2026-12-23');
  });

  it('der Tag eines unveränderten, nicht geladenen Termins bleibt', () => {
    const alt = sperren({ termine: { '99': ['2026-12-30', { '7': [1] }] } });
    const t = aendereSperren(
      alt,
      a({ sperren: [ort(20, 7, 1)], tage: tage([20, '2026-12-20']) }),
      HEUTE,
    );
    expect(t['99']).toEqual(['2026-12-30', { '7': [1] }]);
  });

  it('räumt Termine auf, die mehr als 60 Tage zurückliegen – dieselbe Konstante wie der Vorrang', () => {
    expect(VORRANG_AUFBEWAHREN_TAGE).toBe(60);
    const alt = sperren({
      termine: {
        '1': ['2026-10-17', { '7': [1] }], // 60 Tage her: bleibt
        '2': ['2026-10-16', { '7': [1] }], // 61 Tage her: weg
        '3': ['2026-12-30', { '7': [1] }],
      },
    });
    const t = aendereSperren(alt, a({}), HEUTE);
    expect(Object.keys(t)).toEqual(['1', '3']);
  });

  it('ein Ort ohne bekannten Tag und ohne Eintrag wird nicht still verschluckt, sondern geworfen', () => {
    expect(() => aendereSperren(null, a({ sperren: [ort(20, 7, 1)] }), HEUTE)).toThrow(RangeError);
    // Mit vorhandenem Eintrag reicht dessen Tag.
    const alt = sperren({ termine: { '20': ['2026-12-20', { '8': [1] }] } });
    expect(aendereSperren(alt, a({ sperren: [ort(20, 7, 1)] }), HEUTE)['20']).toEqual([
      '2026-12-20',
      { '7': [1], '8': [1] },
    ]);
  });

  it('verändert den übergebenen Stand nicht', () => {
    const alt = sperren({ termine: { '20': ['2026-12-20', { '7': [1] }] } });
    const vorher = JSON.stringify(alt);
    aendereSperren(alt, a({ sperren: [ort(20, 7, 2)], oeffnen: [ort(20, 7, 1)] }), HEUTE);
    expect(JSON.stringify(alt)).toBe(vorher);
  });

  it('Ort in beiden Listen: sperren gilt', () => {
    const t = aendereSperren(
      null,
      a({ sperren: [ort(20, 7, 1)], oeffnen: [ort(20, 7, 1)], tage: tage([20, '2026-12-20']) }),
      HEUTE,
    );
    expect(t).toEqual({ '20': ['2026-12-20', { '7': [1] }] });
  });
});

describe('bewirkt', () => {
  const alt = sperren({ termine: { '20': ['2026-12-20', { '7': [1] }] } });
  it('nur was sich wirklich ändert – je einmal', () => {
    const b = bewirkt(
      alt,
      a({
        sperren: [ort(20, 7, 1), ort(20, 7, 2), ort(20, 7, 2)],
        oeffnen: [ort(20, 7, 1), ort(20, 8, 1)],
      }),
    );
    expect(b.sperren).toEqual([ort(20, 7, 2)]);
    expect(b.oeffnen).toEqual([]);
    expect(bewirkt(alt, a({ oeffnen: [ort(20, 7, null)] })).oeffnen).toEqual([ort(20, 7, null)]);
  });
  it('ohne Stand: Öffnen bewirkt nichts, Sperren alles', () => {
    expect(bewirkt(null, a({ oeffnen: [ort(1, 1, 1)], sperren: [ort(1, 1, 1)] }))).toEqual({
      sperren: [ort(1, 1, 1)],
      oeffnen: [],
    });
  });
});

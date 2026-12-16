import { describe, expect, it } from 'vitest';
import {
  FEHLER_WORT_DOPPELT,
  FEHLER_WORT_KURZ,
  FEHLER_WORT_LANG,
  FEHLER_WORT_ZU_VIELE,
  stichwortTrifft,
  VORRANG_AUFBEWAHREN_TAGE,
  vorrangOhneWahl,
  vorrangSetzen,
  vorrangStufe,
  wortHinzufuegen,
} from './vorrang';
import { plusTage } from '../ct/datum';
import {
  MAX_WOERTER,
  standardRegeln,
  WORT_MAX,
  zauberRegelnAus,
  type VorrangRegel,
} from './zauberRegeln';
import { entwurfVon, FEHLER_WOERTER, regelnAusEntwurf, regelnGleich } from './zauberRegelnFormular';

const AN = (woerter: string[] = [], termine: VorrangRegel['termine'] = {}): VorrangRegel => ({
  an: true,
  woerter,
  termine,
});
const HEUTE = '2026-12-16';

describe('Stufe eines Termins (Z1-3)', () => {
  const t = { id: 7, name: 'Weihnachtsgottesdienst' };

  it('Standard: aus, ohne Wörter und Wahlen', () => {
    expect(standardRegeln().vorrang).toEqual({ an: false, woerter: [], termine: {} });
    expect(vorrangStufe(standardRegeln().vorrang, t)).toBe('normal');
  });

  it('ohne Wahl und Treffer: normal; mit Stichwort im Namen: zuerst (Groß/Klein egal, Teilwort)', () => {
    expect(vorrangStufe(AN(), t)).toBe('normal');
    expect(vorrangStufe(AN(['weihnacht']), t)).toBe('zuerst');
    expect(vorrangStufe(AN(['WEIHNACHT']), t)).toBe('zuerst');
    expect(vorrangStufe(AN(['Ostern', 'Weihnacht']), t)).toBe('zuerst');
    expect(vorrangStufe(AN(['Ostern']), t)).toBe('normal');
  });

  it('die ausdrückliche Wahl geht vor dem Stichwort – auch „normal“', () => {
    const r = AN(['Weihnacht'], { '7': ['2026-12-24', 'spaeter'] });
    expect(vorrangStufe(r, t)).toBe('spaeter');
    expect(vorrangStufe(AN(['Weihnacht'], { '7': ['2026-12-24', 'normal'] }), t)).toBe('normal');
    expect(
      vorrangStufe(AN([], { '7': ['2026-12-24', 'zuerst'] }), { id: 7, name: 'Irgendwas' }),
    ).toBe('zuerst');
    // Eine Wahl gilt nur für ihren Termin.
    expect(vorrangStufe(r, { id: 8, name: 'Weihnachtsgottesdienst' })).toBe('zuerst');
  });

  it('ausgeschaltet ist jeder Termin „normal“ – trotz Wörtern und Wahlen', () => {
    const aus: VorrangRegel = {
      ...AN(['Weihnacht'], { '7': ['2026-12-24', 'spaeter'] }),
      an: false,
    };
    expect(vorrangStufe(aus, t)).toBe('normal');
  });

  it('Stichwort-Vergleich ist EINE Regel (suchText/enthaelt): ohne Rand, Groß/Klein deutsch', () => {
    expect(stichwortTrifft([' Gebets '], 'Gebetsabend')).toBe(true);
    expect(stichwortTrifft(['ÄRZTE'], 'Ärztetag')).toBe(true);
    expect(stichwortTrifft([], 'x')).toBe(false);
    expect(vorrangOhneWahl(AN(['Gebet']), 'Gebetsabend')).toBe('zuerst');
  });
});

describe('Eine Wahl speichern: vorrangSetzen', () => {
  const t = { id: 7, name: 'Gottesdienst', tag: '2026-12-24' };

  it('setzt nur diesen Termin und lässt den Rest unberührt (auch die Eingabe bleibt unverändert)', () => {
    const vor = AN(['Ostern'], { '3': ['2026-12-20', 'zuerst'] });
    const kopie = structuredClone(vor);
    const neu = vorrangSetzen(vor, t, 'spaeter', HEUTE);
    expect(neu).toEqual({
      ...vor,
      termine: { '3': ['2026-12-20', 'zuerst'], '7': ['2026-12-24', 'spaeter'] },
    });
    expect(vor).toEqual(kopie);
  });

  it('entspricht die Wahl dem, was ohne sie gälte, wird der Eintrag entfernt', () => {
    const mit = AN([], { '7': ['2026-12-24', 'zuerst'] });
    // Ohne Stichwort gälte „normal“.
    expect(vorrangSetzen(mit, t, 'normal', HEUTE).termine).toEqual({});
    // Mit Stichwort gälte „zuerst“.
    const treffer = AN(['Gottes'], { '7': ['2026-12-24', 'spaeter'] });
    expect(vorrangSetzen(treffer, t, 'zuerst', HEUTE).termine).toEqual({});
  });

  it('„normal“ bei einem Stichwort-Treffer bleibt ausdrücklich stehen (sonst käme „zuerst“ wieder)', () => {
    const r = vorrangSetzen(AN(['Gottes']), t, 'normal', HEUTE);
    expect(r.termine).toEqual({ '7': ['2026-12-24', 'normal'] });
    expect(vorrangStufe(r, t)).toBe('normal');
  });

  it('„zuerst“ ohne Stichwort wird gemerkt', () => {
    expect(vorrangSetzen(AN(), t, 'zuerst', HEUTE).termine).toEqual({
      '7': ['2026-12-24', 'zuerst'],
    });
  });

  it('räumt auf: Einträge mit einem Tag mehr als 60 Tage vor heute fallen weg, die Grenze selbst bleibt', () => {
    const grenze = plusTage(HEUTE, -VORRANG_AUFBEWAHREN_TAGE);
    const zuAlt = plusTage(HEUTE, -(VORRANG_AUFBEWAHREN_TAGE + 1));
    const vor = AN([], {
      '1': [zuAlt, 'zuerst'],
      '2': [grenze, 'spaeter'],
      '3': ['2027-01-10', 'zuerst'],
    });
    const neu = vorrangSetzen(vor, t, 'spaeter', HEUTE);
    expect(Object.keys(neu.termine).sort()).toEqual(['2', '3', '7']);
  });

  it('das Ergebnis liest `zauberRegelnAus` wieder (nur Erzeuger, kein Literal)', () => {
    const neu = vorrangSetzen(AN(['Ostern']), t, 'spaeter', HEUTE);
    const regeln = { ...standardRegeln(), vorrang: neu };
    expect(zauberRegelnAus(regeln)).toEqual(regeln);
  });
});

describe('Stichwörter: wortHinzufuegen', () => {
  it('nimmt ein getrimmtes Wort auf und behält die Reihenfolge', () => {
    expect(wortHinzufuegen(['Ostern'], '  Weihnachten ')).toEqual({
      woerter: ['Ostern', 'Weihnachten'],
    });
  });
  it('zu kurz, zu lang, doppelt (Groß/Klein egal), zu viele – je mit Fehlertext', () => {
    expect(wortHinzufuegen([], ' a ')).toEqual({ fehler: FEHLER_WORT_KURZ });
    expect(wortHinzufuegen([], '')).toEqual({ fehler: FEHLER_WORT_KURZ });
    expect(wortHinzufuegen([], 'x'.repeat(WORT_MAX + 1))).toEqual({ fehler: FEHLER_WORT_LANG });
    expect(wortHinzufuegen([], 'x'.repeat(WORT_MAX))).toEqual({ woerter: ['x'.repeat(WORT_MAX)] });
    expect(wortHinzufuegen(['Ostern'], 'OSTERN')).toEqual({ fehler: FEHLER_WORT_DOPPELT });
    const voll = Array.from({ length: MAX_WOERTER }, (_, i) => `wort${i}`);
    expect(wortHinzufuegen(voll, 'noch eins')).toEqual({ fehler: FEHLER_WORT_ZU_VIELE });
  });
  it('was `wortHinzufuegen` annimmt, liest auch das Format (und umgekehrt: Doppelte und Ränder nicht)', () => {
    const w = wortHinzufuegen([], 'Weihnachten');
    expect('woerter' in w && zauberRegelnAus({ vorrang: AN(w.woerter) })).toBeTruthy();
    expect(zauberRegelnAus({ vorrang: AN(['Ostern', 'ostern']) })).toBeNull();
    expect(zauberRegelnAus({ vorrang: AN([' Ostern']) })).toBeNull();
    expect(zauberRegelnAus({ vorrang: AN(['x']) })).toBeNull();
    expect(zauberRegelnAus({ vorrang: AN(['x'.repeat(WORT_MAX + 1)]) })).toBeNull();
    expect(
      zauberRegelnAus({
        vorrang: AN(Array.from({ length: MAX_WOERTER + 1 }, (_, i) => `wort${i}`)),
      }),
    ).toBeNull();
  });
});

describe('Format: Lesen', () => {
  it('ein Dokument aus Z1-1/Z1-2 (ohne `vorrang`) gilt als Standard – nicht als unlesbar', () => {
    const alt = { ziel: standardRegeln().ziel, folge: standardRegeln().folge };
    expect(zauberRegelnAus(alt)?.vorrang).toEqual(standardRegeln().vorrang);
  });
  it.each([
    ['Stufe unbekannt', { an: true, woerter: [], termine: { '7': ['2026-12-24', 'frueh'] } }],
    ['Tag kein Datum', { an: true, woerter: [], termine: { '7': ['morgen', 'zuerst'] } }],
    ['Schlüssel keine Nummer', { an: true, woerter: [], termine: { x: ['2026-12-24', 'zuerst'] } }],
    ['unbekanntes Feld', { an: true, woerter: [], termine: {}, x: 1 }],
    ['an fehlt', { woerter: [], termine: {} }],
  ])('unlesbar: %s', (_n, vorrang) => {
    expect(zauberRegelnAus({ vorrang })).toBeNull();
  });
});

describe('Formular: Vorrang geht unverändert durch (Z1-3)', () => {
  const mitVorrang = {
    ...standardRegeln(),
    vorrang: AN(['Weihnachten'], { '7': ['2026-12-24', 'spaeter'], '9': ['2026-12-27', 'zuerst'] }),
  };

  it('Regeln → Entwurf → Regeln erhält Schalter, Wörter UND die Wahlen der Termine', () => {
    const { regeln, fehler } = regelnAusEntwurf(entwurfVon(mitVorrang));
    expect(fehler).toEqual({});
    expect(regeln).toEqual(mitVorrang);
  });

  it('das Formular ändert die Wahlen nie – auch nicht beim Ein- und Ausschalten und bei neuen Wörtern', () => {
    const e = entwurfVon(mitVorrang);
    const { regeln } = regelnAusEntwurf({
      ...e,
      vorrangAn: false,
      woerter: [...e.woerter, 'Ostern'],
    });
    expect(regeln.vorrang).toEqual({
      an: false,
      woerter: ['Weihnachten', 'Ostern'],
      termine: mitVorrang.vorrang.termine,
    });
  });

  it('regelnGleich merkt jede Änderung am Vorrang – sonst würde sie nie gespeichert', () => {
    const b = { ...mitVorrang, vorrang: { ...mitVorrang.vorrang, an: false } };
    expect(regelnGleich(mitVorrang, b)).toBe(false);
    expect(
      regelnGleich(mitVorrang, {
        ...mitVorrang,
        vorrang: { ...mitVorrang.vorrang, woerter: ['Ostern'] },
      }),
    ).toBe(false);
    expect(
      regelnGleich(mitVorrang, {
        ...mitVorrang,
        vorrang: { ...mitVorrang.vorrang, termine: { '7': ['2026-12-24', 'zuerst'] } },
      }),
    ).toBe(false);
    // Gleich bleibt gleich – unabhängig von der Reihenfolge der Termine.
    const umgekehrt = {
      ...mitVorrang,
      vorrang: {
        ...mitVorrang.vorrang,
        termine: {
          '9': ['2026-12-27', 'zuerst'],
          '7': ['2026-12-24', 'spaeter'],
        } as VorrangRegel['termine'],
      },
    };
    expect(regelnGleich(mitVorrang, umgekehrt)).toBe(true);
  });

  it('ungültige Wörter im Entwurf sperren das Speichern (Fehler `woerter`)', () => {
    const e = entwurfVon(mitVorrang);
    expect(regelnAusEntwurf({ ...e, woerter: ['a'] }).fehler).toEqual({ woerter: FEHLER_WOERTER });
    expect(regelnAusEntwurf({ ...e, woerter: ['Ostern', 'ostern'] }).fehler.woerter).toBe(
      FEHLER_WOERTER,
    );
    expect(regelnAusEntwurf({ ...e, woerter: [' Ostern'] }).fehler.woerter).toBe(FEHLER_WOERTER);
  });
});

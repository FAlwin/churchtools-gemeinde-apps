import { describe, expect, it } from 'vitest';
import { GRENZE_FOLGE, standardRegeln, zauberRegelnAus, type ZauberRegeln } from './zauberRegeln';
import { entwurfVon, FEHLER_FOLGE, regelnAusEntwurf, regelnGleich } from './zauberRegelnFormular';

/** „Nicht zu oft hintereinander“ (Z1-2): Format, Lesen, Formular. */
const mit = (folge: Partial<ZauberRegeln['folge']>): ZauberRegeln => ({
  ...standardRegeln(),
  folge: { ...standardRegeln().folge, ...folge },
});

describe('Folge-Regel im Format', () => {
  it('Standard: aus, höchstens 2 – und lesbar wie geschrieben', () => {
    expect(standardRegeln().folge).toEqual({ an: false, max: 2 });
    expect(zauberRegelnAus(standardRegeln())).toEqual(standardRegeln());
    expect(zauberRegelnAus(mit({ an: true, max: 5 }))).toEqual(mit({ an: true, max: 5 }));
  });

  it('ein Wert aus Z1-1 (nur `ziel`) und ein leerer Wert: der Teil fehlt = Standard, `ziel` bleibt', () => {
    const alt = { ziel: { ...standardRegeln().ziel, an: true, min: 1 } };
    expect(zauberRegelnAus(alt)).toEqual({
      ziel: alt.ziel,
      folge: { an: false, max: 2 },
      vorrang: standardRegeln().vorrang,
      sperren: standardRegeln().sperren,
    });
    expect(zauberRegelnAus({})).toEqual(standardRegeln());
    // Nur `folge` gespeichert: das Ziel gilt als Standard.
    expect(zauberRegelnAus({ folge: { an: true, max: 3 } })?.ziel).toEqual(standardRegeln().ziel);
  });

  it.each([
    ['max 0', { an: true, max: 0 }],
    [`max ${GRENZE_FOLGE + 1}`, { an: true, max: GRENZE_FOLGE + 1 }],
    ['max Kommazahl', { an: true, max: 1.5 }],
    ['max Text', { an: true, max: '2' }],
    ['an fehlt', { max: 2 }],
    ['unbekanntes Feld', { an: true, max: 2, x: 1 }],
  ])('unlesbar: %s', (_n, folge) => {
    expect(zauberRegelnAus({ folge })).toBeNull();
  });
});

describe('Formular: Folge', () => {
  it('Regeln → Entwurf → Regeln erhält beide Teile (Erzeuger, kein Literal)', () => {
    const r: ZauberRegeln = {
      ziel: { ...standardRegeln().ziel, an: true, min: 1, max: 3 },
      folge: { an: true, max: 4 },
      vorrang: standardRegeln().vorrang,
      sperren: standardRegeln().sperren,
    };
    const { regeln, fehler } = regelnAusEntwurf(entwurfVon(r));
    expect(fehler).toEqual({});
    expect(regeln).toEqual(r);
    expect(zauberRegelnAus(regeln)).toEqual(r);
  });

  it('regelnGleich merkt eine Änderung allein an der Folge – sonst würde sie nie gespeichert', () => {
    expect(regelnGleich(mit({ an: false }), mit({ an: true }))).toBe(false);
    expect(regelnGleich(mit({ max: 2 }), mit({ max: 3 }))).toBe(false);
    expect(regelnGleich(mit({ an: true, max: 3 }), mit({ an: true, max: 3 }))).toBe(true);
  });

  it('1 bis 12, ganze Zahl: sonst Fehler am Feld – nur bei eingeschalteter Regel', () => {
    for (const t of ['0', '13', '', 'abc', '1,5', '-1', '100']) {
      const an = regelnAusEntwurf({ ...entwurfVon(mit({ an: true })), folgeMax: t });
      expect(an.fehler.folgeMax, t).toBe(FEHLER_FOLGE);
      // Ausgeschaltet: ein halb getipptes Feld hat keine Folgen, es gilt der Standard.
      const aus = regelnAusEntwurf({ ...entwurfVon(mit({ an: false })), folgeMax: t });
      expect(aus.fehler, t).toEqual({});
      expect(aus.regeln.folge).toEqual({ an: false, max: 2 });
    }
    for (const t of ['1', '2', '12', ' 7 ']) {
      const e = regelnAusEntwurf({ ...entwurfVon(mit({ an: true })), folgeMax: t });
      expect(e.fehler).toEqual({});
      expect(e.regeln.folge.max).toBe(Number(t.trim()));
    }
  });

  it('der Fehlerschlüssel hält die Tabelle der Personen nicht für betroffen (nie `p` + Ziffer)', () => {
    const { fehler } = regelnAusEntwurf({ ...entwurfVon(mit({ an: true })), folgeMax: 'x' });
    expect(Object.keys(fehler)).toEqual(['folgeMax']);
    expect(/^p(\d+)/.test('folgeMax')).toBe(false);
  });
});

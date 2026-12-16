import { describe, expect, it } from 'vitest';
import { standardRegeln, zauberRegelnAus, type ZauberRegeln } from './zauberRegeln';
import { entwurfVon, regelnAusEntwurf, regelnGleich } from './zauberRegelnFormular';

/** Z2: der Teil „Gesperrte Plätze“ der Regeln – Standard „Sperre bleibt“. */
describe('Regel-Teil „Sperre bleibt“', () => {
  it('Standard: die Sperre bleibt', () => {
    expect(standardRegeln().sperren).toEqual({ bleibt: true });
  });

  it('ein alter Wert ohne `sperren` ist lesbar und bekommt den Standard (auch ein Wert, der nur `ziel` kennt)', () => {
    const alt = { ...standardRegeln() } as Partial<ZauberRegeln>;
    delete alt.sperren;
    expect(zauberRegelnAus(alt)?.sperren).toEqual({ bleibt: true });
    expect(zauberRegelnAus({ ziel: standardRegeln().ziel })?.sperren).toEqual({ bleibt: true });
    expect(zauberRegelnAus({})?.sperren).toEqual({ bleibt: true });
  });

  it('gespeichert wird `bleibt: false` und kommt so wieder heraus; streng: unbekanntes Feld oder falsche Art = unlesbar', () => {
    const r: ZauberRegeln = { ...standardRegeln(), sperren: { bleibt: false } };
    expect(zauberRegelnAus(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(zauberRegelnAus({ sperren: { bleibt: false, mehr: 1 } })).toBeNull();
    expect(zauberRegelnAus({ sperren: { bleibt: 'nein' } })).toBeNull();
    expect(zauberRegelnAus({ sperren: {} })).toBeNull();
  });

  it('Formular: Regeln -> Entwurf -> Regeln ergibt dasselbe, in beiden Stellungen', () => {
    for (const bleibt of [true, false]) {
      const r: ZauberRegeln = { ...standardRegeln(), sperren: { bleibt } };
      const e = entwurfVon(r);
      expect(e.sperreBleibt).toBe(bleibt);
      const { regeln, fehler } = regelnAusEntwurf(e);
      expect(fehler).toEqual({});
      expect(regeln.sperren).toEqual({ bleibt });
      expect(regelnGleich(regeln, r)).toBe(true);
      expect(zauberRegelnAus(regeln)).not.toBeNull();
    }
  });

  it('Formular: der Unterschied wird erkannt (nicht gleich) und ändert die anderen Teile nicht', () => {
    const a = standardRegeln();
    const b: ZauberRegeln = { ...a, sperren: { bleibt: false } };
    expect(regelnGleich(a, b)).toBe(false);
    expect(regelnAusEntwurf({ ...entwurfVon(a), sperreBleibt: false }).regeln).toEqual(b);
  });
});

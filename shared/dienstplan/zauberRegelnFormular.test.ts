import { describe, expect, it } from 'vitest';
import {
  entwurfVon,
  FEHLER_MIN_UEBER_MAX,
  FEHLER_ZAHL,
  regelnAusEntwurf,
  regelnGleich,
} from './zauberRegelnFormular';
import { standardRegeln, zauberRegelnAus, type ZauberRegeln } from './zauberRegeln';

const mit = (teil: Partial<ZauberRegeln['ziel']>): ZauberRegeln => ({
  ...standardRegeln(),
  ziel: { ...standardRegeln().ziel, an: true, ...teil },
});

describe('Formular der Zauberstab-Regeln', () => {
  it('Regeln -> Entwurf -> Regeln ergibt dasselbe (der Erzeuger, kein Literal)', () => {
    const r = mit({
      monate: 6,
      zaehlen: 'dienst',
      min: 1,
      max: 3,
      personen: { '7': [null, 5], '9': [2, null] },
    });
    const { regeln, fehler } = regelnAusEntwurf(entwurfVon(r));
    expect(fehler).toEqual({});
    expect(regelnGleich(regeln, r)).toBe(true);
    expect(zauberRegelnAus(regeln)).not.toBeNull();
  });

  it('leere Felder: Standard 0 und keine Obergrenze, eine Person ohne Werte fällt weg', () => {
    const e = { ...entwurfVon(mit({})), personen: { '4': ['', ''] as [string, string] } };
    const { regeln } = regelnAusEntwurf(e);
    expect(regeln.ziel.min).toBe(0);
    expect(regeln.ziel.max).toBeNull();
    expect(regeln.ziel.personen).toEqual({});
  });

  it('keine Zahl, zu groß, negativ oder Komma: Fehler am Feld', () => {
    for (const t of ['abc', '100', '-1', '1,5', '1.5']) {
      const e = { ...entwurfVon(mit({})), min: t };
      expect(regelnAusEntwurf(e).fehler.min).toBe(FEHLER_ZAHL);
    }
    const p = { ...entwurfVon(mit({})), personen: { '4': ['x', ''] as [string, string] } };
    expect(regelnAusEntwurf(p).fehler.p4min).toBe(FEHLER_ZAHL);
  });

  it('Mindestwert über Höchstwert: Standard und Person', () => {
    expect(regelnAusEntwurf({ ...entwurfVon(mit({})), min: '3', max: '2' }).fehler.standard).toBe(
      FEHLER_MIN_UEBER_MAX,
    );
    const p = {
      ...entwurfVon(mit({ min: 0, max: 2 })),
      personen: { '4': ['3', ''] as [string, string] },
    };
    expect(regelnAusEntwurf(p).fehler.p4).toBe(FEHLER_MIN_UEBER_MAX);
  });

  it('wirksam: Person erbt den Höchstwert des Standards – 3 gegen Standard-Höchstwert 2 ist ein Fehler', () => {
    const p = {
      ...entwurfVon(mit({ min: 0, max: 2 })),
      personen: { '4': ['3', ''] as [string, string] },
    };
    expect(Object.keys(regelnAusEntwurf(p).fehler)).toEqual(['p4']);
    // … und eine Person mit eigenem höheren Höchstwert geht.
    const ok = { ...p, personen: { '4': ['3', '4'] as [string, string] } };
    expect(regelnAusEntwurf(ok).fehler).toEqual({});
  });

  it('gleich: unabhängig von der Reihenfolge der Personen', () => {
    const a = mit({ personen: { '2': [1, null], '10': [null, 2] } });
    const b = mit({ personen: { '10': [null, 2], '2': [1, null] } });
    expect(regelnGleich(a, b)).toBe(true);
    expect(regelnGleich(a, mit({ personen: { '2': [1, null] } }))).toBe(false);
  });
});

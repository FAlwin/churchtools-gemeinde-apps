import { describe, expect, it } from 'vitest';
import {
  entwurfVon,
  FEHLER_MIN_UEBER_MAX,
  FEHLER_ZEITRAUM,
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
      FEHLER_ZEITRAUM,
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

  describe('Zeitraum (EO-2b)', () => {
    it.each([
      ['3 ab Januar (alt)', { monate: 3 }],
      ['6 ab Januar (alt)', { monate: 6 }],
      ['4 ab September', { monate: 4, start: 9 }],
      ['5 ab Januar 2026', { monate: 5, jahr: 2026 }],
      ['7 ab Oktober 2026', { monate: 7, start: 10, jahr: 2026 }],
      ['12 ab Juli', { monate: 12, start: 7 }],
    ])('%s: Regeln -> Entwurf -> Regeln gleich, kanonisch', (_n, teil) => {
      const r = mit(teil);
      const { regeln, fehler } = regelnAusEntwurf(entwurfVon(r));
      expect(fehler).toEqual({});
      expect(regeln).toEqual(r);
      expect(Object.keys(regeln.ziel).sort()).toEqual(Object.keys(r.ziel).sort());
      expect(zauberRegelnAus(JSON.parse(JSON.stringify(regeln)))).toEqual(regeln);
    });

    it('3 Monate ab Januar ergibt exakt das alte JSON – auch mit Entwurfswerten start 1 und Jahr', () => {
      const e = { ...entwurfVon(mit({ monate: 3 }), 2031), start: 1 };
      expect(e.jahr).toBe(2031);
      const z = regelnAusEntwurf(e).regeln.ziel;
      expect(Object.keys(z)).toEqual(['an', 'monate', 'zaehlen', 'min', 'max', 'personen']);
    });

    it('Vorbelegung: Startmonat 1, Jahr aus der Regel, sonst das übergebene', () => {
      expect(entwurfVon(mit({ monate: 5, jahr: 2027 }), 2031)).toMatchObject({
        start: 1,
        jahr: 2027,
      });
      expect(entwurfVon(mit({ monate: 3 }), 2031)).toMatchObject({ start: 1, jahr: 2031 });
    });

    it('regelnGleich: „start fehlt“ = „start 1“, überflüssiges Jahr zählt nicht', () => {
      const a = mit({ monate: 3 });
      const b = zauberRegelnAus({ ziel: { ...a.ziel, start: 1, jahr: 2026 } })!;
      expect(regelnGleich(a, b)).toBe(true);
      expect(regelnGleich(a, mit({ monate: 3, start: 2 }))).toBe(false);
      expect(regelnGleich(mit({ monate: 5, jahr: 2026 }), mit({ monate: 5, jahr: 2027 }))).toBe(
        false,
      );
    });

    it('ungültige Felder: Fehler „zeitraum“; ein Jahr zählt nur bei wandernden Blöcken', () => {
      const e = entwurfVon(mit({}));
      for (const teil of [
        { monate: 0 },
        { monate: 13 },
        { start: 0 },
        { start: 13 },
        { monate: 5, jahr: 1999 },
      ]) {
        expect(regelnAusEntwurf({ ...e, ...teil }).fehler.zeitraum, JSON.stringify(teil)).toBe(
          FEHLER_ZEITRAUM,
        );
      }
      expect(regelnAusEntwurf({ ...e, monate: 4, jahr: 1999 }).fehler.zeitraum).toBeUndefined();
    });
  });
});

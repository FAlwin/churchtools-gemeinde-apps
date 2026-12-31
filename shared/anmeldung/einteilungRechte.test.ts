import { describe, expect, it } from 'vitest';
import { einteilungsRechteAus } from './einteilungRechte';

const ALLE = {
  '+see persons': 3,
  '+see group member fields': 3,
  '+edit group member fields': 3,
  '+admin group member fields': true,
};

/** Wörtlich, was ChurchTools meldet (`messung-h4-2026-12-30.md`, Abschnitt 4) – ohne die Schlüssel, die hier nicht zählen. */
const GEMESSEN = {
  mitarbeiter: {
    '+see group': 3,
    '+edit group infos': false,
    '+admin group member fields': false,
    '+see persons': 3,
    '+see group member fields': 3,
    '+edit group member fields': 3,
    '+see own group member fields': 0,
    '+edit own group member fields': 0,
    '+edit basic group memberships': true,
  },
  ohneRechte: {
    '+see group': 0,
    '+admin group member fields': false,
    '+see persons': 0,
    '+see group member fields': 0,
    '+edit group member fields': 0,
  },
};

describe('einteilungsRechteAus', () => {
  it('gemessene Antworten: Mitarbeiter teilt ein, legt aber keine Gruppen an; ohne Rechte nichts', () => {
    expect(einteilungsRechteAus(GEMESSEN.mitarbeiter, {})).toEqual({
      einteilen: true,
      gruppen: false,
      stufe: 3,
    });
    expect(einteilungsRechteAus(GEMESSEN.ohneRechte, {})).toEqual({
      einteilen: false,
      gruppen: false,
      stufe: 0,
    });
  });

  it('alle Rechte → beides', () => {
    expect(einteilungsRechteAus(ALLE, {})).toEqual({ einteilen: true, gruppen: true, stufe: 3 });
  });

  it('Stufe: die niedrigere aus Sehen und Ändern', () => {
    for (const s of ['+see group member fields', '+edit group member fields'])
      expect(einteilungsRechteAus({ ...ALLE, [s]: 4 }, {}).stufe).toBe(3);
  });

  it.each([
    ['+see persons', 0],
    ['+see group member fields', 2],
    ['+edit group member fields', 2],
  ])('%s zu niedrig oder fehlend → nichts', (schluessel, zuNiedrig) => {
    const fehlt: Record<string, unknown> = { ...ALLE };
    delete fehlt[schluessel];
    for (const rechte of [fehlt, { ...ALLE, [schluessel]: zuNiedrig }])
      expect(einteilungsRechteAus(rechte, {})).toMatchObject({ einteilen: false, gruppen: false });
  });

  it('ohne „Felder verwalten“ → einteilen ja, Gruppen nein', () => {
    expect(einteilungsRechteAus({ ...ALLE, '+admin group member fields': false }, {})).toEqual({
      einteilen: true,
      gruppen: false,
      stufe: 3,
    });
  });

  it('Gruppen-Admin darf alles; keine Rechte → nichts', () => {
    expect(einteilungsRechteAus({}, { 'administer groups': true })).toEqual({
      einteilen: true,
      gruppen: true,
      stufe: 4,
    });
    expect(einteilungsRechteAus(null, null)).toEqual({
      einteilen: false,
      gruppen: false,
      stufe: 0,
    });
  });
});

import { describe, expect, it } from 'vitest';
import { einteilungsRechteAus } from './einteilungRechte';

const ALLE = {
  '+see persons': 3,
  '+see group member fields': 3,
  '+edit group member fields': 3,
  '+admin group member fields': true,
};

describe('einteilungsRechteAus', () => {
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

import { describe, expect, it } from 'vitest';
import {
  antwortWort,
  nameFinden,
  terminAusKopf,
  terminAusZellen,
  terminFinden,
  type ImportTermin,
} from './csvImportWerte';

describe('antwortWort', () => {
  it.each([
    ['ja', ['Ja', 'yes', 'Available', ' verfügbar ', 'VERFÜGBAR']],
    ['vielleicht', ['Vielleicht', 'maybe', 'Falls  nötig', 'if needed']],
    [
      'nein',
      ['Nein', 'no', 'Kann nicht', 'nicht verfügbar', 'Nicht\u00a0Verfügbar', 'unavailable'],
    ],
  ])('%s', (wert, woerter) => {
    for (const w of woerter) expect(antwortWort(w), w).toBe(wert);
  });
  it('rät nie', () => {
    for (const w of ['', 'ja!', 'jaein', 'nicht', 'not available', 'x', 'kann']) {
      expect(antwortWort(w), w).toBeNull();
    }
  });
});

describe('Termin aus der Datei', () => {
  it.each([
    'So, 29.12.2026 10:00 Gottesdienst',
    'Sonntag, 29.12.26 um 10.00 Uhr – Gottesdienst',
    '2026-12-29 10:00:00 Gottesdienst',
    'Sun 29. 12. 2026, 10:00 Gottesdienst',
  ])('Überschrift %s', (text) => {
    expect(terminAusKopf(text)).toEqual({
      tag: '2026-12-29',
      uhrzeit: '10:00',
      name: 'Gottesdienst',
    });
  });
  it('Uhrzeit und Name dürfen fehlen, ein Name darf wie ein Wochentag beginnen', () => {
    expect(terminAusKopf('29.12.2026')).toEqual({ tag: '2026-12-29', uhrzeit: null, name: null });
    expect(terminAusKopf('29.12.2026 Sonntagsschule')?.name).toBe('Sonntagsschule');
  });
  it('keine Terminspalte: kein Datum, falscher Tag, falsche Zeit', () => {
    for (const t of [
      'Name',
      'Stand 29.12.2026',
      '31.02.2026 X',
      '29.12.2026 25:00 X',
      '29.12.202',
    ]) {
      expect(terminAusKopf(t), t).toBeNull();
    }
  });
  it('Zellen', () => {
    expect(terminAusZellen('Di, 29.12.26', '9:00', '')).toEqual({
      tag: '2026-12-29',
      uhrzeit: '09:00',
      name: null,
    });
    expect(terminAusZellen('29.12.2026 abends', '', '')).toBeNull();
    expect(terminAusZellen('29.12.2026', '9 Uhr abends', '')).toBeNull();
    expect(terminAusZellen('12/29/2026', '', '')).toBeNull();
  });
});

const termin = (id: number, uhrzeit: string, name: string): ImportTermin => ({
  id,
  tag: '2026-12-29',
  uhrzeit,
  name,
  abgesagt: false,
});
const TERMINE = [termin(1, '10:00', 'Gottesdienst'), termin(2, '18:00', 'Gottesdienst')];
const finde = (uhrzeit: string | null, name: string | null) =>
  terminFinden({ tag: '2026-12-29', uhrzeit, name }, TERMINE);

describe('terminFinden', () => {
  it('eindeutig, mehrdeutig, nicht gefunden', () => {
    expect(finde('18:00', 'gottesdienst ')).toMatchObject({ art: 'da', termin: { id: 2 } });
    expect(finde(null, 'Gottesdienst')).toEqual({ art: 'mehrdeutig', kandidaten: [1, 2] });
    expect(finde(null, null)).toEqual({ art: 'mehrdeutig', kandidaten: [1, 2] });
    expect(terminFinden({ tag: '2026-12-30', uhrzeit: null, name: null }, TERMINE)).toEqual({
      art: 'nicht-gefunden',
      kandidaten: [],
    });
  });
  it('eine falsche Uhrzeit oder ein falscher Name fällt nie still auf das Datum zurück', () => {
    const eins = [TERMINE[0]];
    for (const [uhrzeit, name] of [
      ['11:00', 'Gottesdienst'],
      ['10:00', 'Gebet'],
    ]) {
      expect(terminFinden({ tag: '2026-12-29', uhrzeit, name }, eins)).toEqual({
        art: 'nicht-gefunden',
        kandidaten: [1],
      });
    }
  });
});

describe('nameFinden', () => {
  const leute = [
    { personId: 1, name: 'Anna Beispiel' },
    { personId: 2, name: 'Jörg Muster' },
    { personId: 3, name: 'Ben Doppelt' },
    { personId: 4, name: 'Ben Doppelt' },
    { personId: 5, name: 'ben klein' },
    { personId: 6, name: 'Ben Klein' },
  ];
  const id = (t: string) => {
    const r = nameFinden(t, leute);
    return r.art === 'da' ? r.person.personId : r.kandidaten;
  };
  it('genau, ohne Groß/klein, Leerraum, Unicode-Form, „Nachname, Vorname“', () => {
    expect(id('Anna Beispiel')).toBe(1);
    expect(id('  anna   BEISPIEL ')).toBe(1);
    expect(id('Jo\u0308rg Muster')).toBe(2);
    expect(id('Muster, Jörg')).toBe(2);
    expect(id('Ben Klein')).toBe(6);
  });
  it('zwei passende oder keiner: unklar, nie raten', () => {
    expect(id('Ben Doppelt')).toEqual([3, 4]);
    expect(id('BEN KLEIN')).toEqual([5, 6]);
    for (const t of ['Anna', 'Anna Beispie', 'AnnaBeispiel', 'Beispiel Anna', '', ',']) {
      expect(id(t), t).toEqual([]);
    }
  });
});

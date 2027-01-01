import { describe, expect, it } from 'vitest';
import {
  antwortNummern,
  istMitarbeiter,
  mitarbeiterFragen,
  mitarbeiterVorgabe,
  vorgeschlagen,
  type MitarbeiterFrage,
} from './einteilungMitarbeiter';
import type { Feld, OeffentlicheEinstellungen } from './formular';
import type { CtGruppenfeld } from './mitgliederstand';
import { neueEinstellungen } from './vorlagen';

const frage = (id: string, typ: Feld['typ'], rest: Partial<Feld> = {}): Feld => ({
  id,
  art: 'eigen',
  typ,
  frage: `Frage ${id}`,
  hilfe: '',
  zustand: 'freiwillig',
  antworten: [],
  ...rest,
});
const ct = (id: number, fieldTypeCode: string, ...namen: string[]): CtGruppenfeld => ({
  id,
  name: `Feld ${id}`,
  fieldTypeCode,
  options: namen.map((name, i) => ({ id: id * 10 + i, name })),
});
function lage(
  person: Feld[],
  felder: CtGruppenfeld[],
  rest: Partial<OeffentlicheEinstellungen> & { anmeldung?: Feld[] } = {},
) {
  const { anmeldung = [], ...e } = rest;
  const basis = neueEinstellungen('einfach');
  return {
    e: {
      ...basis,
      wer: 'familie' as const,
      ...e,
      formular: { ...basis.formular, person, anmeldung },
    },
    felder: new Map(felder.map((f) => [f.id, f])),
  };
}
const fragen = (
  l: ReturnType<typeof lage>,
  o: { benutzt?: number[]; ohne?: number[]; gewaehlt?: number } = {},
) => mitarbeiterFragen(l.e, l.felder, new Set(o.benutzt), o.ohne ?? [], o.gewaehlt ?? null);

describe('Welche Fragen zur Wahl stehen', () => {
  it('nur mit festen Antworten, in der Reihenfolge des Formulars, mit Nummern aus ChurchTools', () => {
    const l = lage(
      [frage('a', 'radio'), frage('b', 'text'), frage('c', 'check'), frage('d', 'multi')],
      [
        ct(1, 'radioselect', 'Ja', 'Nein'),
        ct(2, 'text', 'übriggeblieben'),
        ct(3, 'checkbox'),
        ct(4, 'multiselect', 'X'),
      ],
      { ctFelder: { a: 1, b: 2, c: 3, d: 4 } },
    );
    expect(fragen(l)).toEqual([
      {
        feld: 1,
        frage: 'Frage a',
        antworten: [
          { id: '10', name: 'Ja' },
          { id: '11', name: 'Nein' },
        ],
      },
      { feld: 3, frage: 'Frage c', antworten: [{ id: '1', name: 'angekreuzt' }] },
      { feld: 4, frage: 'Frage d', antworten: [{ id: '40', name: 'X' }] },
    ]);
  });

  it('was nur bei der ersten Person steht, fehlt – außer, jede Person meldet sich selbst an', () => {
    const teile = [
      [frage('p', 'select', { nurErste: true })],
      [ct(1, 'select', 'A'), ct(2, 'select', 'B')],
    ] as const;
    const mit = (wer: OeffentlicheEinstellungen['wer']) =>
      fragen(
        lage([...teile[0]], [...teile[1]], {
          wer,
          anmeldung: [frage('q', 'select')],
          ctFelder: { p: 1, q: 2 },
        }),
      ).map((f) => f.feld);
    expect(mit('familie')).toEqual([]);
    expect(mit('kinder')).toEqual([]);
    expect(mit('einzeln')).toEqual([2, 1]);
  });

  it('Auswahlfelder der Gemeinde ja, Felder einer Einteilung nein', () => {
    const l = lage([], [ct(5, 'select', 'Rot'), ct(6, 'select', 'Team')]);
    expect(fragen(l, { ohne: [5] }).map((f) => [f.feld, f.frage])).toEqual([[6, 'Feld 6']]);
  });

  it('ausgeblendet fehlt sie, es sei denn, sie ist gewählt', () => {
    const l = lage([frage('a', 'radio', { zustand: 'aus' })], [ct(1, 'radioselect', 'X')], {
      ctFelder: { a: 1 },
    });
    expect(fragen(l)).toEqual([]);
    expect(fragen(l, { gewaehlt: 1 }).map((f) => f.feld)).toEqual([1]);
    expect(fragen(l, { gewaehlt: 99 })).toEqual([]);
  });
});

describe('Vorgeschlagene Antwort', () => {
  const mit = (...namen: string[]): MitarbeiterFrage => ({
    feld: 1,
    frage: 'F',
    antworten: namen.map((name) => ({ id: name, name })),
  });

  it.each([
    'Mitarbeiter',
    'Mitarbeiterin',
    'Mitarbeiter:in',
    'Mitarbeiter/in',
    'Mitarbeiter*innen',
    'ich bin MITARBEITER (Küche)',
    'Teilnehmer und Mitarbeiter',
  ])('%s: ja', (name) => expect(vorgeschlagen(mit(name, 'X'))).toEqual([name]));

  it.each([
    'Kein Mitarbeiter',
    'nicht Mitarbeiter',
    'Mitarbeiterkind',
    'Mitarbeiter-Kind',
    'Küche',
  ])('%s: nein', (name) => expect(vorgeschlagen(mit(name, 'X'))).toEqual([]));

  it('beim Kästchen zählt der Text daneben', () => {
    const k = (text: string) =>
      vorgeschlagen({ feld: 1, frage: text, antworten: [{ id: '1', name: 'angekreuzt' }] });
    expect(k('Ich bin Mitarbeiter')).toEqual(['1']);
    expect(k('Ich esse mit')).toEqual([]);
  });

  it('nur wenn genau eine Frage passt; bei keiner und bei mehreren nur die Leitung', () => {
    expect(mitarbeiterVorgabe([mit('A'), { ...mit('Mitarbeiter'), feld: 2 }])).toEqual({
      feld: 2,
      antworten: ['Mitarbeiter'],
    });
    expect(mitarbeiterVorgabe([mit('A')])).toBeNull();
    expect(
      mitarbeiterVorgabe([mit('Mitarbeiter'), { ...mit('Mitarbeiterin'), feld: 2 }]),
    ).toBeNull();
  });
});

describe('Wer Mitarbeiter ist', () => {
  const m = (value: unknown) => ({ personId: 1, fields: [{ id: 7, value }] });
  const wahl = { feld: 7, antworten: ['70', '72'] };
  const ist = (value: unknown, inLeitung = false) =>
    istMitarbeiter({ inLeitung, antworten: { 7: antwortNummern(m(value), 7) } }, wahl);

  it('die Leitung immer, sonst nur mit einer der Antworten', () => {
    expect(ist(null, true)).toBe(true);
    expect(istMitarbeiter({ inLeitung: true, antworten: {} }, null)).toBe(true);
    expect(istMitarbeiter({ inLeitung: false, antworten: { 7: ['70'] } }, null)).toBe(false);
    expect([ist('70'), ist(72), ist('71'), ist(null), ist('')]).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
  });

  it('mehrere Antworten: eine davon genügt', () => {
    expect([ist(['71', '72']), ist(['71']), ist([])]).toEqual([true, false, false]);
  });

  it('Kästchen: angekreuzt als 1 oder true', () => {
    expect([m('1'), m('true'), m('0')].map((x) => antwortNummern(x, 7))).toEqual([
      ['1'],
      ['1'],
      ['0'],
    ]);
  });
});

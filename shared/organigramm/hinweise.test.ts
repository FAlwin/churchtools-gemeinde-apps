import { describe, expect, it } from 'vitest';
import { diensteAus } from '../ct/dienste';
import { hinweiseAus, mehrfachZeilen, type HinweisDaten } from './hinweise';
import type { Stelle } from './stellen';
import { rollenAus } from './mitglieder';
import type { PersonEinsatz } from './einsaetze';

const ROLLEN = rollenAus([
  { id: 15, name: 'Mitarbeiter', isLeader: false, sortKey: 0 },
  { id: 16, name: 'Leiter', isLeader: true, sortKey: 1 },
]);
const e = (vergangen: number, kommend = 0): PersonEinsatz => ({
  vergangen,
  kommend,
  letzter: null,
  jeDienst: new Map(),
});
const BASIS: HinweisDaten = {
  // 7: mit Leitung; 52: ohne Leitung; 60: leer; 70: Dienst-Team
  mitglieder: new Map([
    [
      7,
      [
        { personId: 1, rolleId: 16 },
        { personId: 2, rolleId: 15 },
      ],
    ],
    [52, [{ personId: 3, rolleId: 15 }]],
    [60, []],
    [
      70,
      [
        { personId: 4, rolleId: 16 },
        { personId: 5, rolleId: 15 },
      ],
    ],
  ]),
  angefragt: new Map([[7, [{ personId: 9, rolleId: 15 }]]]),
  rollen: ROLLEN,
  einsaetze: {
    jePerson: new Map([
      [1, e(30)],
      [2, e(24)],
      [4, e(3)],
      [5, e(0, 1)],
    ]),
    offenJeDienst: new Map(),
  },
  dienste: diensteAus([{ id: 6, name: 'Ton', serviceGroupId: 3, groupIds: [70, 52] }]),
  bereich: null,
  mehrfach: new Map(),
  abgehakt: new Set(),
};
const stelle = (obergruppeId: number, weg: string[]): Stelle => ({
  obergruppeId,
  pfad: `1/${obergruppeId}/9`,
  weg,
});
// 9 und 10 hängen unter zwei Obergruppen, 11 auch (nicht im Bereich der Tests mit Sichtbereich)
const MEHRFACH = new Map<number, Stelle[]>([
  [9, [stelle(2, ['Gottesdienst', 'Technik']), stelle(3, ['Gemeinsam werden'])]],
  [10, [stelle(2, ['Gottesdienst', 'Technik']), stelle(4, ['Café'])]],
  [11, [stelle(2, ['Gottesdienst', 'Technik']), stelle(4, ['Café'])]],
]);
const titel = (d: HinweisDaten) => hinweiseAus(d).map((h) => h.titel);
const finde = (d: HinweisDaten, start: string) =>
  hinweiseAus(d).find((h) => h.titel.includes(start));

describe('hinweiseAus (O3)', () => {
  it('alle vier Arten, wenn alles da ist', () => {
    expect(titel(BASIS)).toEqual([
      '1 Team ohne Leitung',
      '2 Personen dienen fast jede Woche',
      '1 Person in einem Dienst-Team ohne Einsatz',
      '1 offene Mitgliedsanfrage',
    ]);
  });

  it('Team ohne Leitung: nur Gruppen MIT Mitgliedern (leere Gruppe zählt nicht)', () => {
    expect(finde(BASIS, 'ohne Leitung')!.gruppen).toEqual([52]);
  });

  it('fast jede Woche: ab 24, die meisten zuerst', () => {
    expect(finde(BASIS, 'fast jede Woche')!.personen).toEqual([1, 2]);
  });

  it('ohne Einsatz: nur in Dienst-Teams und weder vergangen noch kommend (5 ist kommend eingeteilt)', () => {
    expect(finde(BASIS, 'ohne Einsatz')!.personen).toEqual([3]);
  });

  it('Einsätze nicht geladen → kein „fast jede Woche“ und kein „ohne Einsatz“ (sonst wäre jeder „ohne Einsatz“)', () => {
    expect(titel({ ...BASIS, einsaetze: null })).toEqual([
      '1 Team ohne Leitung',
      '1 offene Mitgliedsanfrage',
    ]);
  });

  it('nur im Sichtbereich', () => {
    const d = { ...BASIS, bereich: new Set([70]) };
    expect(titel(d)).toEqual([]);
    const d2 = { ...BASIS, bereich: new Set([7]) };
    expect(titel(d2)).toEqual(['2 Personen dienen fast jede Woche', '1 offene Mitgliedsanfrage']);
  });

  it('jede Karte hat einen festen Schlüssel – unabhängig von der Zahl im Titel', () => {
    const ids = hinweiseAus({ ...BASIS, mehrfach: MEHRFACH }).map((h) => h.id);
    expect(ids).toEqual([
      'ohne-leitung',
      'fast-jede-woche',
      'ohne-einsatz',
      'anfragen',
      'mehrfach',
    ]);
    const mit = hinweiseAus({ ...BASIS, mehrfach: MEHRFACH, abgehakt: new Set([9]) });
    expect(mit.find((h) => h.id === 'mehrfach')!.titel).toBe(
      '2 Gruppen unter mehreren Obergruppen',
    );
  });
});

describe('Hinweis „mehrere Obergruppen“ (O10-3)', () => {
  const d: HinweisDaten = { ...BASIS, mehrfach: MEHRFACH };
  const karte = (x: HinweisDaten) => hinweiseAus(x).find((h) => h.id === 'mehrfach');

  it('eine Zeile je Gruppe mit allen Wegen, Einzahl/Mehrzahl, Art info', () => {
    const k = karte(d)!;
    expect(k.art).toBe('info');
    expect(k.titel).toBe('3 Gruppen unter mehreren Obergruppen');
    expect(k.zeilen).toEqual([
      { gruppeId: 9, wege: ['Gottesdienst › Technik', 'Gemeinsam werden'] },
      { gruppeId: 10, wege: ['Gottesdienst › Technik', 'Café'] },
      { gruppeId: 11, wege: ['Gottesdienst › Technik', 'Café'] },
    ]);
    expect(karte({ ...d, abgehakt: new Set([9, 10]) })!.titel).toBe(
      '1 Gruppe unter mehreren Obergruppen',
    );
  });

  it('abgehakte stehen nicht in der Karte; sind alle abgehakt, gibt es keine Karte', () => {
    expect(karte({ ...d, abgehakt: new Set([9]) })!.zeilen!.map((z) => z.gruppeId)).toEqual([
      10, 11,
    ]);
    expect(karte({ ...d, abgehakt: new Set([9, 10, 11]) })).toBeUndefined();
  });

  it('nur Gruppen im Sichtbereich', () => {
    expect(karte({ ...d, bereich: new Set([10]) })!.zeilen!.map((z) => z.gruppeId)).toEqual([10]);
    expect(karte({ ...d, bereich: new Set([99]) })).toBeUndefined();
  });

  it('mehrfachZeilen trennt offen und gewollt – ebenfalls nur im Bereich', () => {
    const z = mehrfachZeilen({
      mehrfach: MEHRFACH,
      abgehakt: new Set([9, 11]),
      bereich: new Set([9, 10]),
    });
    expect(z.offen.map((x) => x.gruppeId)).toEqual([10]);
    expect(z.gewollt.map((x) => x.gruppeId)).toEqual([9]);
  });
});

import { describe, expect, it } from 'vitest';
import { diensteAus } from '../ct/dienste';
import { planAus } from './plan';
import { abwesenheitenAus, type GruppenStand } from './personenDaten';
import type { PersonenAntworten } from './personenAntworten';
import type { RohTermin } from './termine';
import { antwortBereinigt, type Antworten } from './verfuegbarkeit';
import {
  abwesenheitenFehlen,
  antwortTabelle,
  csvDateiname,
  csvSperre,
  verfuegbarkeitCsv,
} from './verfuegbarkeitCsv';

const DIENSTE = diensteAus([
  { id: 9, name: 'Gesang', serviceGroupId: 4, groupIds: [9], sortKey: 1 },
  { id: 10, name: 'Gitarre', serviceGroupId: 4, groupIds: [9], sortKey: 2 },
]);
const frei = (serviceId: number) => ({ serviceId, personId: null, name: null, index: null });
const termin = (id: number, name: string, von: string, bis: string, extra = {}) => ({
  id,
  name,
  startDate: von,
  endDate: bis,
  eventServices:
    id === 20
      ? [{ serviceId: 9, personId: 99, name: 'Gast Test', index: null }, frei(10)]
      : [frei(9), frei(10)],
  ...extra,
});
// 21: beginnt 23:30 Uhr in Berlin und endet am nächsten Tag. 22: abgesagt.
const PLAN = planAus(
  [
    termin(20, 'Gottesdienst', '2026-10-18T08:00:00Z', '2026-10-18T09:30:00Z'),
    termin(21, 'Gebetsnacht', '2026-10-24T21:30:00Z', '2026-10-24T23:30:00Z'),
    termin(22, 'Fällt aus', '2026-10-28T17:00:00Z', '2026-10-28T18:00:00Z', { isCanceled: true }),
  ] as RohTermin[],
  {
    ichId: 1,
    dienste: DIENSTE,
    dienstgruppen: [{ id: 4, name: 'Musik', fuerAlle: false }],
    zeitzone: 'Europe/Berlin',
    planbar: () => true,
    ganzSichtbar: () => true,
  },
);
const GRUPPE = PLAN.gruppen[0];
const person = (id: number, name: string) => ({ id, name, bild: null, initialen: 'XX' });
const urlaub = abwesenheitenAus([
  {
    id: 1,
    person: { domainIdentifier: '11' },
    startDate: '2026-10-18',
    endDate: '2026-10-18',
  },
]);
const daten = (abwesenheiten: typeof urlaub | 'nichtSichtbar' = urlaub) =>
  new Map<number, GruppenStand>([
    [
      9,
      {
        art: 'da',
        mitglieder: [person(11, 'Jörg Übel'), person(5, '=Anna "A" Test')],
        abwesenheiten,
      },
    ],
  ]);
const ja = (a: 'ja' | 'vielleicht', tag: string, dienste?: number[]) =>
  antwortBereinigt({ a, tag, ...(dienste ? { dienste } : {}), notiz: 'geheim' });
const ANTWORTEN: PersonenAntworten = {
  sichtbar: new Set([4]),
  jePerson: new Map<number, Antworten>([
    // Jörg: Ja am 18. (aber abwesend), Ja nur für Gitarre am 24.
    [11, { '20': ja('ja', '2026-10-18'), '21': ja('ja', '2026-10-24', [10]) }],
    [5, { '21': ja('vielleicht', '2026-10-24') }],
  ]),
};
const tabelle = (antworten = ANTWORTEN, d = daten()) =>
  antwortTabelle({ plan: PLAN, spalten: [0, 1, 2], gruppe: GRUPPE, daten: d, antworten });

describe('antwortTabelle', () => {
  it('jede Person einmal, ohne Gäste, Abwesenheit vor Ja, abgesagte Termine fehlen', () => {
    const t = tabelle();
    expect(t.termine.map((s) => s.id)).toEqual([20, 21]);
    expect(t.personen.map((p) => [p.name, p.werte])).toEqual([
      ['=Anna "A" Test', ['', 'Vielleicht']],
      ['Jörg Übel', ['Kann nicht', 'Ja']],
    ]);
  });
  it('„nur bestimmte Dienste“: zählt, wenn einer davon ihrer ist – sonst leer und gemerkt', () => {
    const t = tabelle();
    expect(t.personen[1].andereDienste).toEqual(new Set()); // Jörg: nur Gitarre, und die spielt er
    const fremd = new Map(ANTWORTEN.jePerson).set(11, {
      '20': ja('ja', '2026-10-18', [77]),
      '21': ja('ja', '2026-10-24', [77]),
    });
    const [, joerg] = tabelle({ ...ANTWORTEN, jePerson: fremd }).personen;
    expect([joerg.werte, joerg.andereDienste]).toEqual([['Kann nicht', ''], new Set([21])]);
  });
  it('„Nur abwesend“: nur „Kann nicht“ oder leer', () => {
    const t = tabelle({ ...ANTWORTEN, nurAbwesend: new Set([4]) });
    expect(t.personen.map((p) => p.werte)).toEqual([
      ['', ''],
      ['Kann nicht', ''],
    ]);
  });
  it('nicht sichtbare Abwesenheiten: die Antwort bleibt, das Fehlen wird gemeldet', () => {
    const d = daten('nichtSichtbar');
    expect(tabelle(ANTWORTEN, d).personen[1].werte).toEqual(['Ja', 'Ja']);
    expect(abwesenheitenFehlen(d, [9])).toBe(true);
    expect(abwesenheitenFehlen(daten(), [9])).toBe(false);
  });
});

describe('zwei Dienste mit verschiedenen CT-Gruppen', () => {
  const dienste = diensteAus([
    { id: 9, name: 'Gesang', serviceGroupId: 4, groupIds: [9], sortKey: 1 },
    { id: 10, name: 'Gitarre', serviceGroupId: 4, groupIds: [8], sortKey: 2 },
  ]);
  const plan = planAus(
    [termin(20, 'Gottesdienst', '2026-10-18T08:00:00Z', '2026-10-18T09:30:00Z')] as RohTermin[],
    {
      ichId: 1,
      dienste,
      dienstgruppen: [{ id: 4, name: 'Musik', fuerAlle: false }],
      zeitzone: 'Europe/Berlin',
      planbar: () => true,
      ganzSichtbar: () => true,
    },
  );
  const stand = (abwesenheiten: typeof urlaub | 'nichtSichtbar'): GruppenStand => ({
    art: 'da',
    mitglieder: [person(11, 'Jörg Übel')],
    abwesenheiten,
  });

  it.each([
    ['ersten', 9, 8],
    ['zweiten', 8, 9],
  ])('Abwesenheit nur in der %s Gruppe sichtbar: trotzdem „Kann nicht“', (_, mit, ohne) => {
    const t = antwortTabelle({
      plan,
      spalten: [0],
      gruppe: plan.gruppen[0],
      daten: new Map([
        [mit, stand(urlaub)],
        [ohne, stand('nichtSichtbar')],
      ]),
      antworten: ANTWORTEN,
    });
    expect(t.personen.map((p) => p.werte)).toEqual([['Kann nicht']]);
  });
});

describe('verfuegbarkeitCsv', () => {
  it('eine Spalte je Termin – Termin über Mitternacht steht am Tag des Beginns, ohne Notiz', () => {
    expect(verfuegbarkeitCsv(tabelle(), 'jeTermin')).toBe(
      '\uFEFFName;So, 18.10.2026 10:00 Gottesdienst;Sa, 24.10.2026 23:30 Gebetsnacht\r\n' +
        '"\'=Anna ""A"" Test";;Vielleicht\r\n' +
        'Jörg Übel;Kann nicht;Ja\r\n',
    );
  });
  it('eine Zeile je Person und Termin', () => {
    expect(verfuegbarkeitCsv(tabelle(), 'jeZeile').split('\r\n')).toEqual([
      '\uFEFFName;Datum;Uhrzeit;Termin;Antwort',
      '"\'=Anna ""A"" Test";18.10.2026;10:00;Gottesdienst;',
      '"\'=Anna ""A"" Test";24.10.2026;23:30;Gebetsnacht;Vielleicht',
      'Jörg Übel;18.10.2026;10:00;Gottesdienst;Kann nicht',
      'Jörg Übel;24.10.2026;23:30;Gebetsnacht;Ja',
      '',
    ]);
  });
  it('Dateiname mit Gruppe und Zeitraum, bereinigt', () => {
    expect(csvDateiname(GRUPPE, tabelle().termine)).toBe(
      'Verfügbarkeit Musik 18.10.-24.10.2026.csv',
    );
    const boese = { ...GRUPPE, gruppe: { ...GRUPPE.gruppe!, name: 'Ton/Licht: "A"?' } };
    expect(csvDateiname(boese, tabelle().termine)).toBe(
      'Verfügbarkeit Ton Licht A 18.10.-24.10.2026.csv',
    );
  });
});

describe('csvSperre – lieber keine Datei als eine halbe', () => {
  const sperre = (d: Map<number, GruppenStand>, a: PersonenAntworten = ANTWORTEN) =>
    csvSperre({ ctGruppen: [9], daten: d, antworten: a, gruppeId: 4 });
  it('alles gelesen: keine Sperre, auch ohne sichtbare Abwesenheiten', () => {
    expect(sperre(daten())).toBeNull();
    expect(sperre(daten('nichtSichtbar'))).toBeNull();
  });
  it('gescheiterte oder fehlende Gruppe und verborgene Mitglieder sperren', () => {
    expect(sperre(new Map([[9, { art: 'fehler', text: 'weg', nochmal: true }]]))?.text).toBe('weg');
    expect(sperre(new Map())?.nochmal).toBe(true);
    expect(
      sperre(new Map([[9, { art: 'da', mitglieder: 'verborgen', abwesenheiten: [] }]]))?.nochmal,
    ).toBe(false);
  });
  it('nicht sichtbare Antworten sperren – außer bei „Nur abwesend“', () => {
    const nichts: PersonenAntworten = { jePerson: new Map(), sichtbar: new Set() };
    expect(sperre(daten(), nichts)).not.toBeNull();
    expect(sperre(daten(), { ...nichts, nurAbwesend: new Set([4]) })).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import type { Plan, PlanPlatz } from './plan';
import {
  standardRegeln,
  zauberRegelnAus,
  zielBlock,
  zielEinsaetzeAus,
  zielFuer,
  zielStand,
  zielText,
  zielZahl,
  type ZielEntwurf,
  type ZielRegel,
} from './zauberRegeln';

describe('zielBlock – Kalender ab Januar', () => {
  it.each([
    ['2026-01-01', 3, '2026-01-01', '2026-03-31', 'Jan–Mär', 'Januar bis März 2026'],
    ['2026-03-31', 3, '2026-01-01', '2026-03-31', 'Jan–Mär', 'Januar bis März 2026'],
    ['2026-04-01', 3, '2026-04-01', '2026-06-30', 'Apr–Jun', 'April bis Juni 2026'],
    ['2026-10-04', 3, '2026-10-01', '2026-12-31', 'Okt–Dez', 'Oktober bis Dezember 2026'],
    ['2026-11-15', 1, '2026-11-01', '2026-11-30', 'Nov', 'November 2026'],
    ['2028-02-10', 1, '2028-02-01', '2028-02-29', 'Feb', 'Februar 2028'],
    ['2026-02-10', 2, '2026-01-01', '2026-02-28', 'Jan–Feb', 'Januar bis Februar 2026'],
    ['2026-09-30', 2, '2026-09-01', '2026-10-31', 'Sep–Okt', 'September bis Oktober 2026'],
    ['2026-06-30', 6, '2026-01-01', '2026-06-30', 'Jan–Jun', 'Januar bis Juni 2026'],
    ['2026-07-01', 6, '2026-07-01', '2026-12-31', 'Jul–Dez', 'Juli bis Dezember 2026'],
    ['2026-03-05', 3, '2026-01-01', '2026-03-31', 'Jan–Mär', 'Januar bis März 2026'],
  ] as const)('%s, %s Monate', (tag, monate, von, bis, name, titel) => {
    expect(zielBlock(tag, monate)).toEqual({ von, bis, name, titel });
  });
});

describe('zielZahl', () => {
  const e = (personId: number, tag: string, ort: string) => ({ personId, tag, ort });
  const block = { von: '2026-10-01', bis: '2026-12-31' };
  const liste = [
    e(1, '2026-10-04', 'a'),
    e(1, '2026-10-04', 'b'), // zweiter Dienst am selben Tag
    e(1, '2026-10-04', 'b'), // doppelt eingetragen
    e(1, '2026-12-31', 'c'),
    e(1, '2027-01-01', 'd'), // anderer Block
    e(1, '2026-09-30', 'f'), // anderer Block
    e(2, '2026-11-01', 'g'), // andere Person
  ];
  it('je Tag: verschiedene Tage; je Dienst: verschiedene Plätze, Doppelte einmal', () => {
    expect(zielZahl(liste, 1, block, 'tag')).toBe(2);
    expect(zielZahl(liste, 1, block, 'dienst')).toBe(3);
    expect(zielZahl(liste, 2, block, 'dienst')).toBe(1);
    expect(zielZahl(liste, 9, block, 'tag')).toBe(0);
  });
});

describe('zielFuer, zielStand, zielText', () => {
  const r: ZielRegel = {
    ...standardRegeln().ziel,
    an: true,
    min: 1,
    max: 3,
    personen: { '7': [0, null], '8': [null, 1], '9': [2, 2] },
  };
  it('Abweichung vor Standard, je Wert einzeln', () => {
    expect(zielFuer(r, 5)).toEqual({ min: 1, max: 3 });
    expect(zielFuer(r, 7)).toEqual({ min: 0, max: 3 });
    expect(zielFuer(r, 8)).toEqual({ min: 1, max: 1 });
    expect(zielFuer(r, 9)).toEqual({ min: 2, max: 2 });
    // „keine Obergrenze“ im Standard, Person setzt nur das Minimum
    expect(zielFuer({ ...r, max: null, personen: { '7': [2, null] } }, 7)).toEqual({
      min: 2,
      max: null,
    });
  });
  it('Stand: genau der Höchstwert ist noch ok', () => {
    expect(zielStand(0, { min: 1, max: 3 })).toBe('unter');
    expect(zielStand(1, { min: 1, max: 3 })).toBe('ok');
    expect(zielStand(3, { min: 1, max: 3 })).toBe('ok');
    expect(zielStand(4, { min: 1, max: 3 })).toBe('ueber');
    expect(zielStand(9, { min: 0, max: null })).toBe('ok');
    expect(zielStand(1, { min: 0, max: 0 })).toBe('ueber');
  });
  it('Text: Nenner = Mindestwert unterhalb, sonst Höchstwert, sonst Mindestwert; null = „?“', () => {
    expect(zielText(0, { min: 2, max: 3 })).toBe('0/2');
    expect(zielText(2, { min: 2, max: 3 })).toBe('2/3');
    expect(zielText(3, { min: 2, max: 3 })).toBe('3/3');
    expect(zielText(2, { min: 1, max: null })).toBe('2/1');
    expect(zielText(null, { min: 2, max: 3 })).toBe('?');
  });
});

describe('zauberRegelnAus', () => {
  const gut = {
    ziel: {
      an: true,
      monate: 6,
      zaehlen: 'dienst',
      min: 1,
      max: null,
      personen: { '5': [null, 2] },
    },
    folge: { an: true, max: 3 },
    vorrang: standardRegeln().vorrang,
    sperren: standardRegeln().sperren,
  };
  it('liest, was es geben darf – der Standard lesbar wie geschrieben', () => {
    expect(zauberRegelnAus(gut)).toEqual(gut);
    expect(zauberRegelnAus(standardRegeln())).toEqual(standardRegeln());
  });
  it('ein fehlender Teil gilt als Standard', () => {
    expect(zauberRegelnAus({})).toEqual(standardRegeln());
  });
  it.each([
    ['kein Objekt', 5],
    ['null', null],
    ['unbekanntes Feld oben', { ...gut, folge: {} }],
    ['unbekanntes Feld im Ziel', { ziel: { ...gut.ziel, x: 1 } }],
    ['Blocklänge 4', { ziel: { ...gut.ziel, monate: 4 } }],
    ['Zählart unbekannt', { ziel: { ...gut.ziel, zaehlen: 'woche' } }],
    ['min 100', { ziel: { ...gut.ziel, min: 100 } }],
    ['min negativ', { ziel: { ...gut.ziel, min: -1 } }],
    ['min Kommazahl', { ziel: { ...gut.ziel, min: 1.5 } }],
    ['max 100', { ziel: { ...gut.ziel, max: 100 } }],
    ['min über max', { ziel: { ...gut.ziel, min: 3, max: 2 } }],
    ['Person: Wert 100', { ziel: { ...gut.ziel, personen: { '5': [null, 100] } } }],
    ['Person: min über max', { ziel: { ...gut.ziel, personen: { '5': [3, 2] } } }],
    ['Person: kein Paar', { ziel: { ...gut.ziel, personen: { '5': [1] } } }],
    ['Person: Schlüssel kein Id', { ziel: { ...gut.ziel, personen: { anna: [1, 2] } } }],
    ['an kein Boolean', { ziel: { ...gut.ziel, an: 1 } }],
  ])('unlesbar: %s', (_n, roh) => {
    expect(zauberRegelnAus(roh)).toBeNull();
  });
});

describe('zielEinsaetzeAus', () => {
  const HEUTE = '2026-10-04'; // der Termin ist heute – er gilt noch
  const platz = (o: Partial<PlanPlatz>): PlanPlatz =>
    ({
      art: 'zugesagt',
      belegung: null,
      name: 'X',
      gast: false,
      verborgen: false,
      ich: false,
      personId: 1,
      index: null,
      ...o,
    }) as unknown as PlanPlatz;
  const dienst = (id: number, dienstgruppeId: number) => ({ id, name: `D${id}`, dienstgruppeId });
  const plan = {
    spalten: [
      { id: 10, tag: '2026-10-04', abgesagt: false },
      { id: 11, tag: '2026-10-11', abgesagt: true },
    ],
    gruppen: [
      {
        gruppe: null,
        zeilen: [
          {
            dienst: dienst(6, 4),
            zellen: [
              [
                platz({ personId: 1 }),
                platz({ personId: null, name: 'Gast', gast: true }),
                platz({ art: 'frei', personId: null, name: null, index: 1 }),
                platz({ personId: 3, verborgen: true }),
              ],
              [platz({ personId: 2 })], // abgesagter Termin
            ],
          },
          { dienst: dienst(7, 5), zellen: [[platz({ personId: 9 })], null] }, // andere Dienstgruppe
        ],
      },
    ],
  } as unknown as Plan;

  it('nur die Dienstgruppe, nur nicht abgesagte Termine, ohne Gäste/Verborgene/Freie', () => {
    expect(zielEinsaetzeAus(plan, 4, () => null, HEUTE)).toEqual([
      { personId: 1, tag: '2026-10-04', ort: '10|6|-' },
    ]);
  });

  it('ein gültiger Entwurf zählt als der Platz, der er wird; ein veralteter nicht', () => {
    const entwurfFuer =
      (veraltet: boolean) =>
      (_s: unknown, _z: unknown, p: PlanPlatz): ZielEntwurf =>
        p.art === 'frei'
          ? { entwurf: { ziel: { art: 'person', personId: 5, name: 'Eva' } }, veraltet }
          : null;
    const gueltig = zielEinsaetzeAus(plan, 4, entwurfFuer(false), HEUTE);
    expect(gueltig.map((x) => [x.personId, x.ort])).toEqual([
      [1, '10|6|-'],
      [5, '10|6|1'],
    ]);
    expect(zielEinsaetzeAus(plan, 4, entwurfFuer(true), HEUTE).map((x) => x.personId)).toEqual([1]);
  });

  it('ein Entwurf an einem vergangenen Termin zählt nicht – dort gilt, wer in ChurchTools steht', () => {
    const ueberall = (): ZielEntwurf => ({
      entwurf: { ziel: { art: 'person', personId: 5, name: 'Eva' } },
      veraltet: false,
    });
    const wer = (heute: string) =>
      zielEinsaetzeAus(plan, 4, ueberall, heute).map((x) => x.personId);
    expect(wer('2026-10-05')).toEqual([1]);
    expect(wer('2026-10-04')).toEqual([5, 5, 5, 5]);
  });
});

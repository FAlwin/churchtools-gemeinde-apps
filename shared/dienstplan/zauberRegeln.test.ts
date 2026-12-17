import { describe, expect, it } from 'vitest';
import { letzterTag, MONATE, MONATE_KURZ } from '../ct/datum';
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

/** Die Rechnung VOR EO-2b (Blöcke nur ab Januar, Länge 1/2/3/6) – die Referenz für „Bestehendes bleibt gleich“. */
function zielBlockAlt(tag: string, monate: 1 | 2 | 3 | 6) {
  const jahr = tag.slice(0, 4);
  const erster = Math.floor((Number(tag.slice(5, 7)) - 1) / monate) * monate;
  const letzter = erster + monate - 1;
  const mm = (i: number) => String(i + 1).padStart(2, '0');
  return {
    von: `${jahr}-${mm(erster)}-01`,
    bis: letzterTag(`${jahr}-${mm(letzter)}`),
    name: monate === 1 ? MONATE_KURZ[erster] : `${MONATE_KURZ[erster]}–${MONATE_KURZ[letzter]}`,
    titel:
      monate === 1
        ? `${MONATE[erster]} ${jahr}`
        : `${MONATE[erster]} bis ${MONATE[letzter]} ${jahr}`,
  };
}

describe('zielBlock – frei: je N Monate ab Startmonat (EO-2b)', () => {
  it('Länge 1, 2, 3, 6 ab Januar: jeder Tag 2025–2027 wie vor dem Umbau', () => {
    let n = 0;
    for (let t = Date.UTC(2025, 0, 1); t <= Date.UTC(2027, 11, 31); t += 86_400_000) {
      const tag = new Date(t).toISOString().slice(0, 10);
      for (const monate of [1, 2, 3, 6] as const) {
        expect(zielBlock(tag, { monate }), `${tag} ${monate}`).toEqual(zielBlockAlt(tag, monate));
        // „start 1“ ist dasselbe wie fehlend, ein überflüssiges Jahr stört nicht.
        expect(zielBlock(tag, { monate, start: 1, jahr: 2031 })).toEqual(zielBlockAlt(tag, monate));
        n++;
      }
    }
    expect(n).toBeGreaterThan(4000);
  });

  it.each([
    // 4 Monate ab September: Sep–Dez, Jan–Apr, Mai–Aug
    ['2026-09-01', '2026-09-01', '2026-12-31', 'Sep–Dez', 'September bis Dezember 2026'],
    ['2026-12-31', '2026-09-01', '2026-12-31', 'Sep–Dez', 'September bis Dezember 2026'],
    ['2026-03-10', '2026-01-01', '2026-04-30', 'Jan–Apr', 'Januar bis April 2026'],
    ['2026-08-31', '2026-05-01', '2026-08-31', 'Mai–Aug', 'Mai bis August 2026'],
  ] as const)('4 Monate ab September: %s', (tag, von, bis, name, titel) => {
    expect(zielBlock(tag, { monate: 4, start: 9 })).toEqual({ von, bis, name, titel });
  });

  it('5 Monate ab Januar 2026 wandern über die Jahre (mit Jahr im Titel)', () => {
    const r = { monate: 5, jahr: 2026 };
    expect(zielBlock('2026-01-01', r)).toMatchObject({
      von: '2026-01-01',
      bis: '2026-05-31',
      name: 'Jan–Mai',
    });
    expect(zielBlock('2026-06-20', r)).toMatchObject({
      von: '2026-06-01',
      bis: '2026-10-31',
      name: 'Jun–Okt',
    });
    expect(zielBlock('2026-12-24', r)).toEqual({
      von: '2026-11-01',
      bis: '2027-03-31',
      name: 'Nov–Mär',
      titel: 'November 2026 bis März 2027',
    });
    expect(zielBlock('2027-04-02', r)).toMatchObject({ von: '2027-04-01', bis: '2027-08-31' });
    expect(zielBlock('2027-09-01', r)).toMatchObject({ von: '2027-09-01', bis: '2028-01-31' });
  });

  it('Tag VOR dem Anker: Länge 5, Anker Januar 2026 → 15.10.2025 liegt in Aug–Dez 2025', () => {
    expect(zielBlock('2025-10-15', { monate: 5, jahr: 2026 })).toEqual({
      von: '2025-08-01',
      bis: '2025-12-31',
      name: 'Aug–Dez',
      titel: 'August bis Dezember 2025',
    });
    // genau ein Tag davor: der letzte Tag des Blocks davor
    expect(zielBlock('2025-12-31', { monate: 5, jahr: 2026 }).bis).toBe('2025-12-31');
    expect(zielBlock('2026-01-01', { monate: 5, jahr: 2026 }).von).toBe('2026-01-01');
  });

  it('Länge 12 ab Juli: ein Jahr, das im Juli beginnt', () => {
    expect(zielBlock('2026-06-30', { monate: 12, start: 7 })).toEqual({
      von: '2025-07-01',
      bis: '2026-06-30',
      name: 'Jul–Jun',
      titel: 'Juli 2025 bis Juni 2026',
    });
    expect(zielBlock('2026-07-01', { monate: 12, start: 7 })).toMatchObject({
      von: '2026-07-01',
      bis: '2027-06-30',
    });
  });

  it('Länge 7 ab Oktober 2026', () => {
    const r = { monate: 7, start: 10, jahr: 2026 };
    expect(zielBlock('2026-10-01', r)).toMatchObject({
      von: '2026-10-01',
      bis: '2027-04-30',
      name: 'Okt–Apr',
    });
    expect(zielBlock('2027-05-01', r)).toMatchObject({ von: '2027-05-01', bis: '2027-11-30' });
    expect(zielBlock('2026-09-30', r)).toMatchObject({ von: '2026-03-01', bis: '2026-09-30' });
  });

  it('Teilt die Länge die 12, ist das Jahr egal', () => {
    expect(zielBlock('2026-10-04', { monate: 4, start: 9, jahr: 2010 })).toEqual(
      zielBlock('2026-10-04', { monate: 4, start: 9 }),
    );
  });
});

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
    expect(zielBlock(tag, { monate })).toEqual({ von, bis, name, titel });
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

describe('zauberRegelnAus – Zeitraum (EO-2b)', () => {
  const zielRoh = (teil: Record<string, unknown>) => ({
    ziel: { an: true, monate: 3, zaehlen: 'tag', min: 1, max: 2, personen: {}, ...teil },
  });
  const lies = (teil: Record<string, unknown>) => zauberRegelnAus(zielRoh(teil))?.ziel;

  it('altes JSON ohne start/jahr: unverändert, auch in der Schlüsselmenge', () => {
    for (const monate of [1, 2, 3, 6]) {
      expect(lies({ monate })).toEqual(zielRoh({ monate }).ziel);
      expect(Object.keys(lies({ monate })!)).toEqual(Object.keys(zielRoh({ monate }).ziel));
    }
  });
  it('start 1 wird normalisiert (fehlt), andere Startmonate bleiben', () => {
    expect(lies({ monate: 4, start: 1 })).not.toHaveProperty('start');
    expect(lies({ monate: 4, start: 9 })).toMatchObject({ start: 9 });
  });
  it('Länge ohne Teiler braucht ein Jahr – sonst null (nie halb gelesen)', () => {
    expect(zauberRegelnAus(zielRoh({ monate: 5 }))).toBeNull();
    expect(lies({ monate: 5, jahr: 2026 })).toMatchObject({ monate: 5, jahr: 2026 });
  });
  it('überflüssiges Jahr bei teilender Länge fällt weg', () => {
    expect(lies({ monate: 3, jahr: 2026 })).not.toHaveProperty('jahr');
    expect(lies({ monate: 12, start: 7, jahr: 2026 })).toEqual({
      ...zielRoh({ monate: 12 }).ziel,
      start: 7,
    });
  });
  it('Länge 0, 13, 2.5, Startmonat 0/13 und Jahr außerhalb: null', () => {
    for (const teil of [
      { monate: 0 },
      { monate: 13 },
      { monate: 2.5 },
      { monate: 4, start: 0 },
      { monate: 4, start: 13 },
      { monate: 5, jahr: 1999 },
      { monate: 5, jahr: 2101 },
    ]) {
      expect(zauberRegelnAus(zielRoh(teil)), JSON.stringify(teil)).toBeNull();
    }
  });
  it('3 Monate ab Januar ist exakt das alte JSON (Schlüsselmenge ohne start/jahr)', () => {
    expect(Object.keys(standardRegeln().ziel)).toEqual([
      'an',
      'monate',
      'zaehlen',
      'min',
      'max',
      'personen',
    ]);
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
    ['Blocklänge 13', { ziel: { ...gut.ziel, monate: 13 } }],
    ['Blocklänge 5 ohne Startjahr', { ziel: { ...gut.ziel, monate: 5 } }],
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

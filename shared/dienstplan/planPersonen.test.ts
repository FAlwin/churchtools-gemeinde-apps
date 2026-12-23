import { describe, expect, it } from 'vitest';
import { diensteAus } from '../ct/dienste';
import type { PersonenDaten, GruppenStand } from './personenDaten';
import { liste } from './personenliste.testutil';
import { planAus } from './plan';
import {
  PLAN_BLATT_STANDARD,
  planBlatt,
  planBlattWahlAus,
  type PlanBlattQuelle,
  type PlanBlattWahl,
} from './planBlatt';
import { gleichTeilen, PERSONEN_TERMINE_JE_SEITE } from './planPersonen';
import type { RohTermin } from './termine';

/** „Personen“ auf Papier (E8-5) – aus echten Plänen (`planAus`), alle Namen erfunden. */
const DIENSTE = diensteAus([
  { id: 1, name: 'Predigt', serviceGroupId: 1, groupIds: [6] },
  { id: 6, name: 'Ton', serviceGroupId: 3, groupIds: [7] },
  { id: 7, name: 'Licht', serviceGroupId: 3, groupIds: [8] },
]);
const GRUPPEN = [
  { id: 1, name: 'Programm', fuerAlle: true },
  { id: 3, name: 'Technik', fuerAlle: true },
];
const NAMEN: Record<number, string> = {
  11: 'Berta Beispiel',
  12: 'Carl Muster',
  13: 'Dora Probe',
  14: 'Emil Extern',
};

type Platz = [serviceId: number, person: number | string | null, angefragt?: 'angefragt'];
const termin = (tag: string, plaetze: Platz[], x: Partial<RohTermin> = {}) =>
  ({
    id: Number(tag.replaceAll('-', '')),
    name: 'Gottesdienst',
    startDate: `${tag}T09:00:00Z`,
    endDate: `${tag}T10:30:00Z`,
    eventServices: plaetze.map(([serviceId, wer, art], i) => ({
      id: i + 1,
      serviceId,
      // Zahl = Person, Text = Gast, '?' = verborgen (ChurchTools: personId -2), null = frei
      personId: wer === '?' ? -2 : typeof wer === 'number' ? wer : null,
      name: typeof wer === 'number' ? NAMEN[wer] : wer === '?' ? 'Geheimer Name' : wer,
      isAccepted: art !== 'angefragt',
      index: null,
    })),
    ...x,
  }) as unknown as RohTermin;

const quelle = (
  roh: RohTermin[],
  x: Partial<PlanBlattQuelle> = {},
  planbar = false,
): PlanBlattQuelle => {
  const plan = planAus(roh, {
    ichId: 0,
    dienste: DIENSTE,
    dienstgruppen: GRUPPEN,
    zeitzone: 'Europe/Berlin',
    planbar: () => planbar,
    ganzSichtbar: () => true,
  });
  return {
    plan,
    spalten: plan.spalten.map((_, i) => i),
    gruppen: plan.gruppen,
    gemeinde: 'Beispielgemeinde',
    app: 'Dienstplaner',
    stand: 'Stand 23.12.2026, 10:00',
    ...x,
  };
};

type Abw = [person: number, von: string, bis: string];
const stand = (mitglieder: number[], abwesend: Abw[] = []): GruppenStand => ({
  art: 'da',
  mitglieder: mitglieder.map((id) => ({ id, name: NAMEN[id], initialen: 'XX', bild: null })),
  abwesenheiten: abwesend.map(([personId, von, bis], i) => ({
    id: 100 + i,
    personId,
    grund: 'GEHEIMGRUND Kur',
    startDate: von,
    endDate: bis,
    startTime: null,
    endTime: null,
  })),
});
const daten = (ton: GruppenStand, licht: GruppenStand = stand([])): PersonenDaten =>
  new Map([
    [6, stand([])],
    [7, ton],
    [8, licht],
  ]);

const WAHL: PlanBlattWahl = {
  was: 'plan',
  ansicht: 'personen',
  seiten: 'seite',
  abwesenheiten: true,
  liste: 'dienst',
};
const seiten = (q: PlanBlattQuelle, wahl: PlanBlattWahl = WAHL) => planBlatt(q, wahl).personen!;
const block = (q: PlanBlattQuelle, dienst = 'Ton', seite = 0, wahl: PlanBlattWahl = WAHL) =>
  seiten(q, wahl)[seite].bloecke.find((b) => b.dienst === dienst)!;
const namen = (q: PlanBlattQuelle, dienst = 'Ton', seite = 0, wahl: PlanBlattWahl = WAHL) =>
  block(q, dienst, seite, wahl).zeilen.map((z) => z.name);

const JAN = ['2027-01-03', '2027-01-10', '2027-01-17'];
const tonAn = (tage: string[], wer: number) => tage.map((t) => termin(t, [[6, wer]]));

describe('„Personen“: Seiten je Monat', () => {
  it('jeder Kalendermonat hat eigene Seiten mit seinen Terminen; quer, eigener Dateiname', () => {
    const b = planBlatt(quelle(tonAn(['2027-01-31', '2027-02-07', '2027-02-14'], 11)), WAHL);
    expect(b.personen!.map((s) => [s.monat, s.teil, s.termine.map((t) => t.datum)])).toEqual([
      ['Januar 2027', null, ['So, 31.01.']],
      ['Februar 2027', null, ['So, 07.02.', 'So, 14.02.']],
    ]);
    expect(b.personen![0].termine[0]).toEqual({
      datum: 'So, 31.01.',
      uhrzeit: '10:00',
      titel: 'Gottesdienst',
    });
    expect(b.quer).toBe(true);
    expect(b.abschnitte).toEqual([]);
    expect(b.dateiname).toBe('Dienstplan Personen 31.01.-14.02.2027');
    // Die Einsätze zählen je Monat.
    expect(b.personen!.map((s) => s.bloecke[0].zeilen[0].einsaetze)).toEqual([1, 2]);
  });

  const tage = (n: number) =>
    Array.from({ length: n }, (_, i) => `2027-01-${String(i + 1).padStart(2, '0')}`);

  it('12 Termine passen auf eine Seite, 13 werden gleichmäßig auf zwei mit denselben Personen verteilt', () => {
    expect(PERSONEN_TERMINE_JE_SEITE).toBe(12);
    expect(seiten(quelle(tonAn(tage(12), 11)))).toHaveLength(1);

    // Carl (Mitglied) ist in der zweiten Hälfte durchgehend abwesend – steht trotzdem auf beiden Seiten, „dieselben Personen“.
    const q = quelle(tonAn(tage(13), 11), {
      personenDaten: daten(stand([11, 12], [[12, '2027-01-08', '2027-01-13']])),
    });
    const s = seiten(q);
    expect(s.map((x) => [x.teil, x.termine.length])).toEqual([
      ['1 von 2', 7],
      ['2 von 2', 6],
    ]);
    expect(namen(q, 'Ton', 0)).toEqual(['Berta Beispiel', 'Carl Muster']);
    expect(namen(q, 'Ton', 1)).toEqual(['Berta Beispiel', 'Carl Muster']);
    expect(s.map((x) => x.bloecke[0].zeilen[0].einsaetze)).toEqual([13, 13]);
    expect(s.map((x) => x.bloecke[0].zeilen[0].zellen.length)).toEqual([7, 6]);
  });

  it('gleichTeilen: keine Restseite mit einem Termin', () => {
    expect(gleichTeilen([...Array(25).keys()], 12).map((x) => x.length)).toEqual([9, 8, 8]);
    expect(gleichTeilen([], 12)).toEqual([]);
  });

  it('abgesagte Termine und Termine ohne Dienst der gewählten Gruppe haben keine Spalte', () => {
    const q = quelle([
      termin('2027-01-03', [[6, 11]]),
      termin('2027-01-10', [[6, 11]], { isCanceled: true }),
      termin('2027-01-13', [[1, 14]]),
    ]);
    const technik = seiten(q, { ...WAHL, was: 'gruppe', gruppe: 3 });
    expect(technik[0].termine.map((t) => t.datum)).toEqual(['So, 03.01.']);
    expect(technik[0].bloecke.map((b) => b.dienst)).toEqual(['Ton']);
    expect(seiten(q)[0].termine.map((t) => t.datum)).toEqual(['So, 03.01.', 'Mi, 13.01.']);
  });
});

describe('„Personen“: wer auf dem Blatt steht', () => {
  const basis = tonAn(JAN, 11);
  const ganzerJanuar: Abw = [12, '2027-01-01', '2027-01-31'];

  it('alle Mitglieder des Dienstes, auch ohne Einsatz', () => {
    const q = quelle(basis, { personenDaten: daten(stand([11, 12, 13])) });
    expect(namen(q)).toEqual(['Berta Beispiel', 'Carl Muster', 'Dora Probe']);
    expect(block(q).personen).toBe(3);
  });

  it('an allen Terminen abwesend und nicht eingeteilt: weg – an einem Termin da: bleibt', () => {
    const weg = quelle(basis, { personenDaten: daten(stand([11, 12], [ganzerJanuar])) });
    expect(namen(weg)).toEqual(['Berta Beispiel']);
    const teils = quelle(basis, {
      personenDaten: daten(stand([11, 12], [[12, '2027-01-01', '2027-01-10']])),
    });
    expect(namen(teils)).toEqual(['Berta Beispiel', 'Carl Muster']);
    expect(block(teils).zeilen[1].zellen.map((z) => z.abwesend)).toEqual([true, true, false]);
  });

  it('komplett abwesend, aber eingeteilt: bleibt stehen', () => {
    const q = quelle(basis, {
      personenDaten: daten(stand([11], [[11, '2027-01-01', '2027-01-31']])),
    });
    expect(namen(q)).toEqual(['Berta Beispiel']);
    expect(
      block(q).zeilen[0].zellen.every((z) => z.abwesend && z.schilder[0]?.zustand === 'zugesagt'),
    ).toBe(true);
  });

  it('komplett je Monat: im Januar weg, im Februar wieder da', () => {
    const q = quelle(tonAn(['2027-01-31', '2027-02-07'], 11), {
      personenDaten: daten(stand([11, 12], [ganzerJanuar])),
    });
    expect(namen(q, 'Ton', 0)).toEqual(['Berta Beispiel']);
    expect(namen(q, 'Ton', 1)).toEqual(['Berta Beispiel', 'Carl Muster']);
  });

  const pausiert = new Map([[3, liste({ pause: { '12': {} } })]]);

  it('an allen Terminen pausiert: weg, außer die Person ist eingeteilt', () => {
    const q = quelle(basis, {
      personenDaten: daten(stand([11, 12])),
      personenlisten: pausiert,
    });
    expect(namen(q)).toEqual(['Berta Beispiel']);
    const eingeteilt = quelle([...basis.slice(1), termin(JAN[0], [[6, 12]])], {
      personenDaten: daten(stand([11, 12])),
      personenlisten: pausiert,
    });
    expect(namen(eingeteilt)).toContain('Carl Muster');
  });

  it('der Schalter ändert nur die Schraffur – wer komplett abwesend ist, fehlt trotzdem', () => {
    const q = quelle(basis, {
      personenDaten: daten(stand([11, 12, 13], [ganzerJanuar, [13, '2027-01-01', '2027-01-03']])),
    });
    const an = planBlatt(q, WAHL);
    const aus = planBlatt(q, { ...WAHL, abwesenheiten: false });
    expect([an.mitAbwesenheiten, aus.mitAbwesenheiten]).toEqual([true, false]);
    for (const b of [an, aus])
      expect(b.personen![0].bloecke[0].zeilen.map((z) => z.name)).toEqual([
        'Berta Beispiel',
        'Dora Probe',
      ]);
    expect(an.personen![0].bloecke[0].zeilen[1].zellen[0].abwesend).toBe(true);
    expect(JSON.stringify(aus)).not.toContain('"abwesend":true');
  });

  it('der Grund einer Abwesenheit verlässt die Rechnung nie', () => {
    const q = quelle(basis, {
      personenDaten: daten(stand([11, 12], [[12, '2027-01-01', '2027-01-03']])),
    });
    expect(JSON.stringify(planBlatt(q, WAHL))).not.toContain('GEHEIMGRUND');
  });

  it('Gäste stehen als eigene Zeile (auch angefragt), Eingeteilte ohne Mitgliedschaft bleiben, Verborgene fehlen', () => {
    const q = quelle(
      [
        termin('2027-01-03', [
          [6, 14],
          [6, 'Gina Gast'],
          [6, '?'],
        ]),
        termin('2027-01-10', [[6, 'Gina Gast', 'angefragt']]),
      ],
      { personenDaten: daten(stand([11])) },
    );
    const b = block(q);
    expect(b.zeilen.map((z) => [z.name, z.tags, z.einsaetze])).toEqual([
      ['Berta Beispiel', '', 0],
      ['Emil Extern', '', 1],
      ['Gina Gast', 'Gast', 2],
    ]);
    expect(b.personen).toBe(2);
    expect(b.zeilen[2].zellen.map((z) => z.schilder[0]?.zustand)).toEqual([
      'zugesagt',
      'angefragt',
    ]);
    expect(JSON.stringify(planBlatt(q, WAHL))).not.toContain('Geheim');
  });

  it('zugesagt und angefragt je Zelle', () => {
    const q = quelle([
      termin('2027-01-03', [[6, 11]]),
      termin('2027-01-10', [[6, 11, 'angefragt']]),
    ]);
    expect(block(q).zeilen[0].zellen.map((z) => z.schilder[0]?.zustand)).toEqual([
      'zugesagt',
      'angefragt',
    ]);
  });
});

describe('„Personen“: Blöcke', () => {
  const roh = [
    termin('2027-01-03', [
      [1, 14],
      [6, 11],
      [7, 12],
    ]),
  ];

  it('je Dienst ein Block mit seiner Farbe; Tags je Dienst hinter dem Namen', () => {
    const q = quelle(roh, {
      farbe: (id) => id + 1,
      personenlisten: new Map([
        [
          3,
          liste({
            tags: [{ id: 'b', name: 'Begleitung', kuerzel: 'B' }],
            tagsVon: { '6|11': ['b'] },
          }),
        ],
      ]),
    });
    expect(seiten(q)[0].bloecke.map((b) => [b.dienst, b.farbe, b.zeilen[0].tags])).toEqual([
      ['Predigt', 2, ''],
      ['Licht', 8, ''],
      ['Ton', 7, 'Begleitung'],
    ]);
  });

  it('die Zeilen stehen wie am Bildschirm in der Reihenfolge der Personenliste', () => {
    const q = quelle(roh, {
      personenDaten: daten(stand([11, 12, 13])),
      personenlisten: new Map([[3, liste({ reihe: [13, 11, 12] })]]),
    });
    expect(namen(q)).toEqual(['Dora Probe', 'Berta Beispiel', 'Carl Muster']);
  });

  it('ein Dienst, der im Monat nicht vorgesehen ist, hat dort keinen Block', () => {
    // Auch wer planen darf: Am Bildschirm hat jeder planbare Dienst einen Block, auf dem Blatt nur ein vorgesehener.
    const q = quelle([...roh, termin('2027-02-07', [[6, 11]])], {}, true);
    expect(seiten(q)[1].bloecke.map((b) => b.dienst)).toEqual(['Ton']);
  });

  it('nicht sichtbare Mitglieder und Abwesenheiten stehen am Block – letztere nur bei „an“', () => {
    const q = quelle(roh, {
      gruppen: undefined,
      personenDaten: daten({ art: 'da', mitglieder: 'verborgen', abwesenheiten: 'nichtSichtbar' }),
    });
    const zwei = { ...q, gruppen: q.plan.gruppen };
    expect(block(zwei).hinweis).toBe('Mitglieder nicht sichtbar · Abwesenheiten nicht sichtbar');
    expect(block(zwei, 'Ton', 0, { ...WAHL, abwesenheiten: false }).hinweis).toBe(
      'Mitglieder nicht sichtbar',
    );
  });

  it('nichts vorgesehen → Hinweis statt Seiten', () => {
    const b = planBlatt(quelle(roh, { spalten: [] }), WAHL);
    expect(b.personen).toEqual([]);
    expect(b.leer).toBe('In diesem Zeitraum sind keine Dienste vorgesehen.');
  });
});

describe('„Personen“: alle zusammen', () => {
  const ALLE: PlanBlattWahl = { ...WAHL, liste: 'alle' };
  const zeilen = (q: PlanBlattQuelle, wahl: PlanBlattWahl = ALLE) => {
    const [seite] = seiten(q, wahl);
    expect(seite.bloecke.map((b) => b.dienst)).toEqual([null]);
    return seite.bloecke[0].zeilen;
  };
  const alleNamen = (q: PlanBlattQuelle, wahl: PlanBlattWahl = ALLE) =>
    zeilen(q, wahl).map((z) => z.name);
  /** Predigt (Programm): 11, 13 · Ton und Licht (Technik): 11, 12. */
  const beide = (predigt = stand([11, 13]), ton = stand([11, 12]), licht = stand([11, 12])) =>
    new Map([
      [6, predigt],
      [7, ton],
      [8, licht],
    ]);
  const roh = [
    termin('2027-01-03', [
      [1, 13],
      [6, 11],
      [7, 11, 'angefragt'],
    ]),
    termin('2027-01-10', [
      [6, 12],
      [7, 11],
    ]),
  ];
  const farbe = (id: number) => id;

  it('Vorgabe: jede Person einmal, Einsätze über alle Dienste, zwei Dienste am selben Termin', () => {
    expect(PLAN_BLATT_STANDARD.liste).toBe('alle');
    const q = quelle(roh, { personenDaten: beide(), farbe });
    const z = zeilen(q);
    expect(z.map((x) => [x.name, x.einsaetze])).toEqual([
      ['Berta Beispiel', 3],
      ['Carl Muster', 1],
      ['Dora Probe', 1],
    ]);
    // Die Dienste stehen wie in „Planen“: Licht vor Ton.
    expect(z[0].zellen.map((c) => c.schilder.map((s) => [s.dienst, s.farbe, s.zustand]))).toEqual([
      [
        ['Licht', 7, 'angefragt'],
        ['Ton', 6, 'zugesagt'],
      ],
      [['Licht', 7, 'zugesagt']],
    ]);
  });

  it('ganzer Plan alphabetisch, „Eine Gruppe“ in der Reihenfolge ihrer Personenliste', () => {
    const q = quelle(roh, {
      personenDaten: beide(),
      personenlisten: new Map([[3, liste({ reihe: [12, 11] })]]),
    });
    expect(alleNamen(q)).toEqual(['Berta Beispiel', 'Carl Muster', 'Dora Probe']);
    expect(alleNamen(q, { ...ALLE, was: 'gruppe', gruppe: 3 })).toEqual([
      'Carl Muster',
      'Berta Beispiel',
    ]);
  });

  it('weg nur, wer in allen Diensten ruht: Pause in Technik, aber auch in Programm Mitglied – bleibt', () => {
    const personenlisten = new Map([[3, liste({ pause: { '11': {}, '12': {} } })]]);
    const frei = [termin('2027-01-03', [[1, 13]]), termin('2027-01-10', [[6, 13]])];
    const q = quelle(frei, {
      personenDaten: beide(stand([11, 13]), stand([11, 12, 13]), stand([])),
      personenlisten,
    });
    expect(alleNamen(q)).toEqual(['Berta Beispiel', 'Dora Probe']);
  });

  it('abwesend den ganzen Monat und nirgends eingeteilt: weg; eingeteilt: bleibt, schraffiert', () => {
    const abw: Abw[] = [
      [11, '2027-01-01', '2027-01-31'],
      [12, '2027-01-01', '2027-01-31'],
    ];
    const zweiDienste = [
      termin('2027-01-03', [
        [6, 12],
        [7, null],
      ]),
    ];
    const q = quelle(zweiDienste, {
      personenDaten: beide(stand([]), stand([11, 12, 13], abw), stand([])),
    });
    expect(alleNamen(q)).toEqual(['Carl Muster', 'Dora Probe']);
    expect(zeilen(q)[0].zellen[0].abwesend).toBe(true);
    expect(zeilen(q, { ...ALLE, abwesenheiten: false })[0].zellen[0].abwesend).toBe(false);
    expect(JSON.stringify(planBlatt(q, ALLE))).not.toContain('GEHEIMGRUND');
  });

  it('Gäste: je Name eine Zeile über alle Dienste, nie mit einem gleichnamigen Mitglied zusammen', () => {
    const q = quelle(
      [
        termin('2027-01-03', [
          [1, 'Berta Beispiel'],
          [6, 'Berta Beispiel'],
          [7, 11],
        ]),
      ],
      { personenDaten: beide() },
    );
    expect(
      zeilen(q)
        .filter((z) => z.name === 'Berta Beispiel')
        .map((z) => [z.gast, z.einsaetze, z.zellen[0].schilder.map((s) => s.dienst)]),
    ).toEqual([
      [false, 1, ['Licht']],
      [true, 2, ['Predigt', 'Ton']],
    ]);
  });

  it('Tags: gilt eines nur in einem Teil der Dienste der Person, steht der Dienst dahinter', () => {
    const q = quelle(roh, {
      personenDaten: beide(stand([]), stand([11, 12]), stand([11])),
      personenlisten: new Map([
        [
          3,
          liste({
            tags: [
              { id: 'b', name: 'Begleitung', kuerzel: 'B' },
              { id: 'l', name: 'Leitung', kuerzel: 'L' },
            ],
            tagsVon: { '6|11': ['b', 'l'], '7|11': ['l'] },
          }),
        ],
      ]),
    });
    const technik = { ...ALLE, was: 'gruppe', gruppe: 3 } as PlanBlattWahl;
    expect(zeilen(q, technik)[0].tags).toBe('Leitung, Begleitung (Ton)');
  });

  it('was man nicht sehen darf, steht einmal mit den Diensten davor', () => {
    const verborgen: GruppenStand = {
      art: 'da',
      mitglieder: [],
      abwesenheiten: 'nichtSichtbar',
    };
    const q = quelle(roh, { personenDaten: beide(stand([]), verborgen, verborgen) });
    expect(seiten(q, ALLE)[0].bloecke[0].hinweis).toBe('Abwesenheiten nicht sichtbar: Licht, Ton');
  });

  it('bei nur einem Dienst immer der Block mit Kopf – egal, was für „Liste“ gemerkt ist', () => {
    const q = quelle([termin('2027-01-03', [[6, 11]])], { personenDaten: beide() });
    expect(planBlatt(q, ALLE).personen).toEqual(planBlatt(q, WAHL).personen);
    expect(seiten(q, ALLE)[0].bloecke.map((b) => b.dienst)).toEqual(['Ton']);
  });

  it('die Liste wird gemerkt; fehlt sie (ältere Wahl), ist es „alle zusammen“', () => {
    expect(planBlattWahlAus({ was: 'plan', ansicht: 'personen' }).liste).toBe('alle');
    expect(planBlattWahlAus({ was: 'plan', liste: 'dienst' }).liste).toBe('dienst');
    expect(planBlattWahlAus({ was: 'gruppe', gruppe: 3, liste: 'dienst' }).liste).toBe('dienst');
  });
});

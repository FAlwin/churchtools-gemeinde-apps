import { describe, expect, it } from 'vitest';
import { diensteAus } from '../ct/dienste';
import { eigeneDienstgruppen } from '../ct/liveAgenda';
import { dateienAus } from '../ct/terminDateien';
import { planAus, planAusschnitt, platzAus, terminStand } from './plan';
import type { RohTermin } from './termine';

const ICH = 1;
// Wie an der Test-Instanz gemessen: Technik (3) mit Licht/Ton, Musik (4) mit Gesang, Programm (1) mit Predigt.
const DIENSTE = diensteAus([
  { id: 6, name: 'Ton', serviceGroupId: 3, sortKey: 0 },
  { id: 7, name: 'Licht', serviceGroupId: 3, sortKey: 0 },
  { id: 9, name: 'Gesang', serviceGroupId: 4, sortKey: 100 },
  { id: 1, name: 'Predigt', serviceGroupId: 1, sortKey: 0 },
  { id: 20, name: 'Ohne Gruppe', serviceGroupId: null },
]);
const GRUPPEN = [
  { id: 1, name: 'Programm', fuerAlle: false },
  { id: 3, name: 'Technik', fuerAlle: false },
  { id: 4, name: 'Musik', fuerAlle: false },
];

const termin = (
  id: number,
  startDate: string,
  plaetze: object[],
  extra: object = {},
): RohTermin => ({
  id,
  name: `T${id}`,
  startDate,
  endDate: startDate,
  eventServices: plaetze,
  ...extra,
});

const plan = (roh: RohTermin[], planbarGruppen: number[] = [3]) =>
  planAus(roh, {
    ichId: ICH,
    dienste: DIENSTE,
    dienstgruppen: GRUPPEN,
    zeitzone: 'Europe/Berlin',
    planbar: (d) => d.dienstgruppeId !== null && planbarGruppen.includes(d.dienstgruppeId),
    ganzSichtbar: () => true,
  });

describe('platzAus', () => {
  it('frei, zugesagt, angefragt, Gast, ich', () => {
    expect(platzAus({ personId: null, name: null }, ICH)).toMatchObject({
      art: 'frei',
      name: null,
    });
    expect(platzAus({ personId: 5, name: 'Anna', isAccepted: true }, ICH)).toMatchObject({
      art: 'zugesagt',
      name: 'Anna',
      gast: false,
      ich: false,
    });
    expect(platzAus({ personId: ICH, name: 'Alwin', isAccepted: false }, ICH)).toMatchObject({
      art: 'angefragt',
      ich: true,
    });
    expect(platzAus({ personId: null, name: 'Gastprediger' }, ICH)).toMatchObject({ gast: true });
  });

  it('„Namen verbergen“: besetzt, aber ohne Namen – der mitgeschickte echte Name fällt weg', () => {
    const p = platzAus({ personId: -2, name: 'Echter Name', isAccepted: true }, ICH);
    expect(p).toEqual({
      // Die Belegung (für „Entwurf veraltet“) kennt nur die verborgene ID, nie den Namen.
      belegung: { art: 'zusage', personId: -2 },
      art: 'zugesagt',
      name: null,
      gast: false,
      verborgen: true,
      ich: false,
      personId: null,
      index: null,
    });
    expect(JSON.stringify(p)).not.toContain('Echter Name');
  });

  it('jeder Platz trägt seine Belegung – dieselbe Regel wie beim Einteilen (`belegungAus`)', () => {
    expect(platzAus({ personId: null, name: null }, ICH).belegung).toEqual({ art: 'frei' });
    expect(platzAus({ personId: 5, name: 'Anna', isAccepted: false }, ICH).belegung).toEqual({
      art: 'anfrage',
      personId: 5,
    });
    expect(platzAus({ personId: null, name: ' Max ', isAccepted: true }, ICH).belegung).toEqual({
      art: 'gast',
      name: 'Max',
    });
  });

  it('index von ChurchTools wird mitgegeben – damit findet der Schreibkern den Platz (E4-2)', () => {
    expect(platzAus({ personId: null, name: null, index: 2 }, ICH).index).toBe(2);
    expect(platzAus({ personId: 5, name: 'Anna', index: 1 }, ICH).index).toBe(1);
    expect(platzAus({ personId: -2, name: 'X', index: 3 }, ICH).index).toBe(3);
    expect(platzAus({ personId: 5, name: 'Anna' }, ICH).index).toBeNull();
  });
});

describe('planAus – planbar je Zeile (E4-2)', () => {
  it('jede Zeile weiß, ob man diesen Dienst planen darf', () => {
    const p = planAus(
      [
        {
          id: 1,
          name: 'GD',
          startDate: '2026-10-18T08:00:00Z',
          endDate: '2026-10-18T09:00:00Z',
          eventServices: [
            { serviceId: 6, personId: null, name: null },
            { serviceId: 7, personId: null, name: null },
          ],
        },
      ],
      {
        ichId: ICH,
        dienste: DIENSTE,
        dienstgruppen: GRUPPEN,
        zeitzone: 'Europe/Berlin',
        planbar: (d) => d.id === 6,
        ganzSichtbar: () => true,
      },
    );
    expect(p.gruppen[0].zeilen.map((z) => [z.dienst.name, z.planbar])).toEqual([
      ['Licht', false],
      ['Ton', true],
    ]);
  });
});

describe('planAus', () => {
  const roh = [
    termin(11, '2026-10-25T09:00:00Z', [
      { serviceId: 6, personId: 5, name: 'Anna', isAccepted: true },
      { serviceId: 9, personId: null, name: null },
    ]),
    termin(10, '2026-10-18T08:00:00Z', [
      { serviceId: 7, personId: null, name: null },
      { serviceId: 6, personId: ICH, name: 'Alwin', isAccepted: false },
      { serviceId: 1, personId: 3, name: 'Ben', isAccepted: true },
    ]),
  ];

  it('Spalten nach Zeit, mit Ortszeit', () => {
    expect(plan(roh).spalten).toEqual([
      {
        id: 10,
        name: 'T10',
        tag: '2026-10-18',
        uhrzeit: '10:00',
        abgesagt: false,
        admin: false,
        beginn: '2026-10-18T08:00:00Z',
        ende: '2026-10-18T08:00:00Z',
        ablaufTermin: { kalenderId: null, terminAdminIds: [] },
        liveSteuern: false,
        liveLeitung: false,
        eigeneGruppen: [3],
        infos: '',
        dateien: [],
        kalender: null,
        // Ohne `appointmentId` am Termin: kein Kalendereintrag (T3a).
        eintrag: null,
      },
      {
        id: 11,
        name: 'T11',
        tag: '2026-10-25',
        uhrzeit: '10:00',
        abgesagt: false,
        admin: false,
        beginn: '2026-10-25T09:00:00Z',
        ende: '2026-10-25T09:00:00Z',
        ablaufTermin: { kalenderId: null, terminAdminIds: [] },
        liveSteuern: false,
        liveLeitung: false,
        eigeneGruppen: [],
        infos: '',
        dateien: [],
        kalender: null,
        // Ohne `appointmentId` am Termin: kein Kalendereintrag (T3a).
        eintrag: null,
      },
    ]);
  });

  it('der Kalendereintrag des Termins (`appointmentId`, T3a) steht an der Spalte – ohne: null', () => {
    const mit = { ...termin(12, '2026-11-01T09:00:00Z', []), appointmentId: 77 };
    expect(plan([mit, ...roh]).spalten.map((s) => [s.id, s.eintrag])).toEqual([
      [10, null],
      [11, null],
      [12, 77],
    ]);
  });

  it('Live-Agenda steuern (E6b-2 L3): nur wo ich in einem Dienst mit dem Recht eingeteilt bin – Regel `darfLiveSteuern`', () => {
    const mitRecht = diensteAus([
      { id: 6, name: 'Ton', serviceGroupId: 3, allowControlLiveAgenda: true },
      { id: 7, name: 'Licht', serviceGroupId: 3 },
      { id: 9, name: 'Gesang', serviceGroupId: 4 },
      { id: 1, name: 'Predigt', serviceGroupId: 1 },
    ]);
    const p = planAus(roh, {
      ichId: ICH,
      dienste: mitRecht,
      dienstgruppen: GRUPPEN,
      zeitzone: 'Europe/Berlin',
      planbar: () => true,
      ganzSichtbar: () => true,
    });
    // An 10 bin ich „Ton“ (Recht), an 11 ist „Ton“ Anna – dort nicht.
    expect(p.spalten.map((s) => [s.id, s.liveSteuern])).toEqual([
      [10, true],
      [11, false],
    ]);
  });

  it('Steuern als Leitung (21.12.2026): Verantwortliche oder wer einen steuernden Dienst des Termins planen darf – Regel `darfLiveLeiten`', () => {
    const mitRecht = diensteAus([
      { id: 6, name: 'Ton', serviceGroupId: 3, allowControlLiveAgenda: true },
      { id: 7, name: 'Licht', serviceGroupId: 3 },
      { id: 9, name: 'Gesang', serviceGroupId: 4 },
      { id: 1, name: 'Predigt', serviceGroupId: 1 },
    ]);
    const termine = [
      termin(30, '2026-11-01T09:00:00Z', [{ serviceId: 6, personId: 5, name: 'Anna' }]),
      termin(31, '2026-11-08T09:00:00Z', [{ serviceId: 7, personId: 5, name: 'Anna' }]),
      termin(32, '2026-11-15T09:00:00Z', [{ serviceId: 9, personId: 5, name: 'Anna' }], {
        adminIds: [ICH],
      }),
    ];
    const leitung = (planbar: (d: { id: number }) => boolean) =>
      planAus(termine, {
        ichId: ICH,
        dienste: mitRecht,
        dienstgruppen: GRUPPEN,
        zeitzone: 'Europe/Berlin',
        planbar,
        ganzSichtbar: () => true,
      }).spalten.map((s) => [s.id, s.liveSteuern, s.liveLeitung]);
    // Ton planbar: 30 (Ton am Termin) ja, 31 (nur Licht) nein, 32 als Verantwortlicher ja. Eingeteilt bin ich nirgends.
    expect(leitung((d) => d.id === 6)).toEqual([
      [30, false, true],
      [31, false, false],
      [32, false, true],
    ]);
    // Nur Licht planbar (ohne Recht): nur noch der Verantwortliche.
    expect(leitung((d) => d.id === 7)).toEqual([
      [30, false, false],
      [31, false, false],
      [32, false, true],
    ]);
  });

  it('Infos in „Live“ (L4-1, A16): die Dienstgruppen, in denen ich an diesem Termin eingeteilt bin – Regel `eigeneDienstgruppen`', () => {
    const dienste = diensteAus([
      { id: 6, name: 'Ton', serviceGroupId: 3 },
      { id: 7, name: 'Licht', serviceGroupId: 3 },
      { id: 9, name: 'Gesang', serviceGroupId: 4 },
      { id: 1, name: 'Predigt', serviceGroupId: 1 },
    ]);
    const p = planAus(roh, {
      ichId: ICH,
      dienste,
      dienstgruppen: GRUPPEN,
      zeitzone: 'Europe/Berlin',
      planbar: () => true,
      ganzSichtbar: () => true,
    });
    // Je Spalte das, was die Regel für denselben Roh-Termin sagt – nicht nachgerechnet.
    expect(p.spalten.map((s) => s.eigeneGruppen)).toEqual(
      [...roh]
        .sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate) || a.id - b.id)
        .map((t) => eigeneDienstgruppen(t, dienste, ICH)),
    );
    // An 10 bin ich „Ton“ (Technik), an 11 in keinem Dienst.
    expect(p.spalten.map((s) => [s.id, s.eigeneGruppen.length > 0])).toEqual([
      [10, true],
      [11, false],
    ]);
  });

  it('„Weitere Infos“ (T1) stehen an der Spalte – Regel `infosAus`', () => {
    const p = plan([termin(12, '2026-11-08T09:00:00Z', [], { description: 'Abendmahl\nGäste' })]);
    expect(p.spalten[0].infos).toBe('Abendmahl\nGäste');
  });

  it('die Dateien (T2a) stehen an der Spalte – Regel `dateienAus`', () => {
    const eventFiles = [
      {
        title: 'Folien.pdf',
        domainType: 'file',
        domainIdentifier: '1554',
        frontendUrl: 'https://x.church.tools/?q=public/filedownload&id=1554',
      },
    ];
    const p = plan([termin(12, '2026-11-08T09:00:00Z', [], { eventFiles })]);
    expect(p.spalten[0].dateien).toEqual(dateienAus({ eventFiles }));
    expect(p.spalten[0].dateien).toHaveLength(1);
  });

  it('Stand eines Termins (L2): alle Gruppen zusammen – Plätze aus den Zellen, frei = ohne Namen', () => {
    const p = plan(roh);
    // T10: Licht frei, Ton angefragt (zählt als besetzt), Predigt Ben; T11: Ton Anna, Gesang frei.
    expect(terminStand(p.gruppen, 0)).toEqual({ plaetze: 3, frei: 1 });
    expect(terminStand(p.gruppen, 1)).toEqual({ plaetze: 2, frei: 1 });
  });

  it('Stand eines Termins (L2): nur die übergebenen Gruppen; `null`, wo keine davon einen Dienst hat', () => {
    const p = plan(roh);
    const nur = (...ids: number[]) => p.gruppen.filter((g) => ids.includes(g.gruppe?.id ?? -1));
    expect(terminStand(nur(1), 0)).toEqual({ plaetze: 1, frei: 0 });
    expect(terminStand(nur(3), 0)).toEqual({ plaetze: 2, frei: 1 });
    expect(terminStand(nur(4), 1)).toEqual({ plaetze: 1, frei: 1 });
    expect(terminStand(nur(1), 1)).toBeNull();
    expect(terminStand(nur(4), 0)).toBeNull();
    expect(terminStand([], 0)).toBeNull();
  });

  it('Stand eines Termins zählt dasselbe wie die Gruppenzeile (`frei` je Gruppe)', () => {
    const p = plan(roh);
    for (const g of p.gruppen)
      p.spalten.forEach((_, i) => expect(terminStand([g], i)?.frei ?? null).toBe(g.frei[i]));
  });

  it('Gruppen und Dienste in der Reihenfolge der Gemeinde; nur Dienste, die vorkommen', () => {
    const p = plan(roh);
    expect(p.gruppen.map((g) => [g.gruppe?.name, g.zeilen.map((z) => z.dienst.name)])).toEqual([
      ['Programm', ['Predigt']],
      ['Technik', ['Licht', 'Ton']],
      ['Musik', ['Gesang']],
    ]);
  });

  it('Zellen: null, wo der Dienst am Termin nicht vorgesehen ist; sonst die Plätze', () => {
    const technik = plan(roh).gruppen.find((g) => g.gruppe?.id === 3)!;
    const licht = technik.zeilen.find((z) => z.dienst.name === 'Licht')!;
    expect(licht.zellen.map((c) => c?.map((x) => x.art) ?? null)).toEqual([['frei'], null]);
    const ton = technik.zeilen.find((z) => z.dienst.name === 'Ton')!;
    expect(ton.zellen.map((c) => c?.map((x) => x.name) ?? null)).toEqual([['Alwin'], ['Anna']]);
  });

  it('Plätze in der Reihenfolge der Platznummer – ChurchTools liefert sie nicht immer so (gemessen 16.10.2026)', () => {
    // Wie an Termin 148: Gesang index 2 (frei) vor index 1 (Ella).
    const p = plan([
      termin(148, '2026-10-25T09:00:00Z', [
        { serviceId: 9, personId: null, name: null, index: 2 },
        { serviceId: 9, personId: 70, name: 'Ella Test', isAccepted: true, index: 1 },
      ]),
    ]);
    const gesang = p.gruppen.flatMap((g) => g.zeilen).find((z) => z.dienst.name === 'Gesang')!;
    expect(gesang.zellen[0]!.map((x) => [x.index, x.name])).toEqual([
      [1, 'Ella Test'],
      [2, null],
    ]);
  });

  it('freie Plätze je Gruppe und Spalte; null, wo die Gruppe nichts hat', () => {
    const p = plan(roh);
    expect(p.gruppen.map((g) => [g.gruppe?.name, g.frei])).toEqual([
      ['Programm', [0, null]],
      ['Technik', [1, 0]],
      ['Musik', [null, 1]],
    ]);
  });

  it('planbar je Gruppe aus der Regel; Termin-Admin steht an der Spalte', () => {
    const p = plan([...roh, termin(12, '2026-11-01T09:00:00Z', [], { eventAdminIds: [ICH] })]);
    expect(p.gruppen.map((g) => [g.gruppe?.name, g.planbar])).toEqual([
      ['Programm', false],
      ['Technik', true],
      ['Musik', false],
    ]);
    expect(p.spalten.map((s) => s.admin)).toEqual([false, false, true]);
  });

  it('Dienste ohne bekannte Dienstgruppe stehen am Ende in einer Gruppe ohne Namen', () => {
    const p = plan([
      termin(1, '2026-10-18T08:00:00Z', [{ serviceId: 20, personId: null, name: null }]),
    ]);
    expect(p.gruppen.map((g) => [g.gruppe, g.zeilen.map((z) => z.dienst.name)])).toEqual([
      [null, ['Ohne Gruppe']],
    ]);
  });

  it('abgesagte Termine bleiben als Spalte stehen (markiert)', () => {
    const p = plan([termin(1, '2026-10-18T08:00:00Z', [], { isCanceled: true })]);
    expect(p.spalten[0].abgesagt).toBe(true);
  });
});

describe('planAus – nur Dienste, die ChurchTools ganz liefert', () => {
  // Ein Mitglied, das Technik leitet: Musik kommt nur mit dem eigenen Eintrag (gemessen 13.10.2026).
  const roh = [
    termin(11, '2026-10-25T09:00:00Z', [
      { serviceId: 6, personId: 5, name: 'Anna', isAccepted: true },
      { serviceId: 7, personId: null, name: null },
      { serviceId: 9, personId: ICH, name: 'Alwin', isAccepted: true },
    ]),
  ];
  const p = planAus(roh, {
    ichId: ICH,
    dienste: DIENSTE,
    dienstgruppen: GRUPPEN,
    zeitzone: 'Europe/Berlin',
    planbar: (d) => d.dienstgruppeId === 3,
    ganzSichtbar: (d) => d.dienstgruppeId === 3,
  });

  it('ein nur teilweise gelieferter Dienst bekommt keine Zeile – auch die Gruppe fällt weg', () => {
    expect(p.gruppen.map((g) => [g.gruppe?.name, g.zeilen.map((z) => z.dienst.name)])).toEqual([
      ['Technik', ['Licht', 'Ton']],
    ]);
  });

  it('der Kopf zählt dieselben Plätze wie die Zeilen', () => {
    expect(terminStand(p.gruppen, 0)).toEqual({ plaetze: 2, frei: 1 });
  });
});

describe('planAus – immerZeigen (Fund 20.11.2026: „Abendmahl“ war nirgends vorgesehen)', () => {
  // Nur Ton hat einen Platz. Licht (Technik), Gesang (Musik) und Predigt (Programm) kommen nirgends vor.
  const roh = [termin(11, '2026-10-25T09:00:00Z', [{ serviceId: 6, personId: null, name: null }])];
  const mit = (immerZeigen?: (d: { id: number; dienstgruppeId: number | null }) => boolean) =>
    planAus(roh, {
      ichId: ICH,
      dienste: DIENSTE,
      dienstgruppen: GRUPPEN,
      zeitzone: 'Europe/Berlin',
      planbar: (d) => d.dienstgruppeId === 3 || d.dienstgruppeId === 1,
      ganzSichtbar: () => true,
      immerZeigen,
    });
  const namen = (p: ReturnType<typeof mit>) =>
    p.gruppen.map((g) => [g.gruppe?.name, g.zeilen.map((z) => z.dienst.name)]);

  it('ohne die Option stehen nur Dienste da, die irgendwo vorkommen (wie bisher)', () => {
    expect(namen(mit())).toEqual([['Technik', ['Ton']]]);
  });

  it('ein Dienst ohne Platz bekommt eine Zeile aus lauter „aus“ – und seine Gruppe entsteht', () => {
    const p = mit((d) => d.dienstgruppeId === 3 || d.dienstgruppeId === 1);
    // Reihenfolge der Gemeinde: Programm (1), Technik (3); darin sortKey, dann Name (Licht vor Ton).
    expect(namen(p)).toEqual([
      ['Programm', ['Predigt']],
      ['Technik', ['Licht', 'Ton']],
    ]);
    const predigt = p.gruppen[0];
    expect(predigt.zeilen[0].zellen).toEqual([null]);
    expect(predigt.zeilen[0].planbar).toBe(true);
    expect(predigt.planbar).toBe(true);
    expect(predigt.frei).toEqual([null]);
    // Licht: leer, Ton: ein freier Platz – die Gruppe zählt nur den echten Platz.
    expect(p.gruppen[1].zeilen[0].zellen).toEqual([null]);
    expect(p.gruppen[1].frei).toEqual([1]);
    expect(terminStand(p.gruppen, 0)).toEqual({ plaetze: 1, frei: 1 });
  });

  it('nur wo die Option „ja“ sagt – Gesang (nicht freigegeben) bleibt draußen', () => {
    const p = mit((d) => d.dienstgruppeId === 1);
    expect(namen(p)).toEqual([
      ['Programm', ['Predigt']],
      ['Technik', ['Ton']],
    ]);
  });

  it('ein nur teilweise gelieferter Dienst wird auch mit der Option nicht gezeigt', () => {
    const p = planAus(roh, {
      ichId: ICH,
      dienste: DIENSTE,
      dienstgruppen: GRUPPEN,
      zeitzone: 'Europe/Berlin',
      planbar: () => true,
      ganzSichtbar: (d) => d.dienstgruppeId === 3,
      immerZeigen: () => true,
    });
    expect(namen(p)).toEqual([['Technik', ['Licht', 'Ton']]]);
  });
});

describe('planAus – was der Ablauf je Spalte braucht (E6-6a)', () => {
  it('Beginn wie von ChurchTools, Kalender und Admins mit derselben Regel wie die Termin-Ansicht (`ablaufTerminVon`)', () => {
    const p = plan([
      termin(10, '2026-10-18T08:00:00Z', [], {
        calendar: { domainIdentifier: '2' },
        adminIds: [7],
        eventAdminIds: ['8'],
      }),
      termin(11, '2026-10-25T09:00:00Z', []),
    ]);
    expect(p.spalten.map((s) => [s.beginn, s.ablaufTermin])).toEqual([
      ['2026-10-18T08:00:00Z', { kalenderId: 2, terminAdminIds: [7, 8] }],
      ['2026-10-25T09:00:00Z', { kalenderId: null, terminAdminIds: [] }],
    ]);
  });
});

describe('planAusschnitt (E9-3: was ＋ vorlud, aber nicht dazunahm)', () => {
  const ton = (personId: number | null) => ({
    serviceId: 6,
    personId,
    name: personId ? 'Anna' : null,
    isAccepted: true,
  });
  const p = plan([
    termin(1, '2026-11-29T09:00:00Z', [ton(null)]),
    termin(2, '2026-12-06T09:00:00Z', [ton(5)]),
    termin(3, '2027-01-03T09:00:00Z', [ton(null), ton(null)]),
  ]);

  it('behält nur die Termine im Zeitraum – Spalten, Plätze und „frei“ bleiben zueinander passend', () => {
    const a = planAusschnitt(p, '2026-12-01', '2026-12-31');
    expect(a.spalten.map((s) => s.id)).toEqual([2]);
    const technik = a.gruppen.find((g) => g.gruppe?.id === 3)!;
    expect(technik.frei).toEqual([0]);
    expect(technik.zeilen.find((z) => z.dienst.id === 6)!.zellen[0]!.map((pl) => pl.art)).toEqual([
      'zugesagt',
    ]);
    const mitJanuar = planAusschnitt(p, '2026-12-01', '2027-01-03');
    expect(mitJanuar.gruppen.find((g) => g.gruppe?.id === 3)!.frei).toEqual([0, 2]);
  });

  it('bleibt alles, ist es derselbe Plan', () => {
    expect(planAusschnitt(p, '2026-01-01', '2027-12-31')).toBe(p);
  });
});

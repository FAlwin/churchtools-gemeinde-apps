import { describe, expect, it } from 'vitest';
import { diensteAus } from '../ct/dienste';
import { auswertung } from './auswertung';
import type { PersonenAntworten } from './personenAntworten';
import { abwesenheitenAus, type GruppenStand, type PersonenDaten } from './personenDaten';
import type { Personenliste } from './personenliste';
import { gruppenFrei, planAus, terminStand } from './plan';
import { entwurfSucheAbHeute, type EntwurfSuche } from './platzNachEntwurf';
import { stufenBreite, stufenFuer, statistik, type Statistik } from './statistik';
import type { Koennen } from './statistikTermine';
import type { RohTermin } from './termine';
import type { Antworten } from './verfuegbarkeit';
import { VERBORGENE_PERSON } from './termine';

/**
 * Musik: Gesang (9, 2 Plätze), Gitarre (10) – Technik: Ton (6). Heute ist der 15.11.2026:
 * 25.10. und 08.11. sind vorbei, 15.11. ist heute, 22.11. kommt, 29.11. ist abgesagt, 06.12. und 03.01.2027 kommen.
 */
const HEUTE = '2026-11-15';
const DIENSTE = diensteAus([
  { id: 9, name: 'Gesang', serviceGroupId: 4, groupIds: [90], sortKey: 1 },
  { id: 10, name: 'Gitarre', serviceGroupId: 4, groupIds: [100], sortKey: 2 },
  { id: 6, name: 'Ton', serviceGroupId: 3, groupIds: [60], sortKey: 3 },
]);
const GRUPPEN = [
  { id: 4, name: 'Musik', fuerAlle: false },
  { id: 3, name: 'Technik', fuerAlle: false },
];
const platz = (serviceId: number, personId: number | null, name: string | null) => ({
  serviceId,
  personId,
  name,
  isAccepted: true,
});
const frei = (serviceId: number) => platz(serviceId, null, null);
const t = (id: number, tag: string, eventServices: object[], mehr: object = {}): RohTermin => ({
  id,
  name: 'GD',
  startDate: `${tag}T09:00:00Z`,
  endDate: `${tag}T10:30:00Z`,
  eventServices,
  ...mehr,
});
const TERMINE: RohTermin[] = [
  // 0: vorbei – Gitarre Anna, Gesang: 1 besetzt, 1 leer geblieben
  t(1, '2026-10-25', [platz(10, 5, 'Anna'), platz(9, 8, 'Ben'), frei(9), platz(6, 5, 'Anna')]),
  // 1: vorbei – alles besetzt
  t(2, '2026-11-08', [platz(10, 5, 'Anna'), platz(9, 8, 'Ben'), platz(9, 11, 'Carla')]),
  // 2: heute – Gitarre frei, Gesang ein Gast und ein freier Platz
  t(3, '2026-11-15', [frei(10), platz(9, null, 'Gastsängerin'), frei(9), frei(6)]),
  // 3: kommt – Gitarre Anna, Gesang zweimal frei
  t(4, '2026-11-22', [platz(10, 5, 'Anna'), frei(9), frei(9), platz(6, 8, 'Ben')]),
  // 4: abgesagt – darf nirgends mitzählen
  t(5, '2026-11-29', [frei(10), frei(9), frei(9), frei(6)], { isCanceled: true }),
  // 5: kommt – Gitarre „Namen verbergen“ (besetzt, aber keine Person), Gesang Ben + frei
  t(6, '2026-12-06', [platz(10, VERBORGENE_PERSON, 'Verborgen'), platz(9, 8, 'Ben'), frei(9)]),
  // 6: Jahreswechsel
  t(7, '2027-01-03', [frei(10), frei(9), frei(9), frei(6)]),
];
const PLAN = planAus(TERMINE, {
  ichId: 1,
  dienste: DIENSTE,
  dienstgruppen: GRUPPEN,
  zeitzone: 'Europe/Berlin',
  planbar: () => true,
  ganzSichtbar: () => true,
});
const MUSIK = PLAN.gruppen.filter((g) => g.gruppe?.id === 4);
const ALLE_SPALTEN = PLAN.spalten.map((_, i) => i);

const person = (id: number, name: string) => ({
  id,
  name,
  bild: null,
  initialen: name.slice(0, 2),
});
const da = (
  mitglieder: ReturnType<typeof person>[],
  abwesenheiten: Extract<GruppenStand, { art: 'da' }>['abwesenheiten'] = [],
): GruppenStand => ({ art: 'da', mitglieder, abwesenheiten });
const ANNA = person(5, 'Anna');
const BEN = person(8, 'Ben');
const CARLA = person(11, 'Carla');
const DANA = person(12, 'Dana');
const DATEN: PersonenDaten = new Map<number, GruppenStand>([
  [90, da([BEN, CARLA, DANA], abwesenheitenAus([]))],
  [100, da([ANNA, DANA])],
  [60, da([ANNA, BEN])],
]);

const auswerten = (mehr: Partial<Parameters<typeof auswertung>[0]> = {}) =>
  auswertung({
    plan: PLAN,
    spalten: ALLE_SPALTEN,
    gruppen: MUSIK,
    alle: false,
    heute: HEUTE,
    daten: DATEN,
    ...mehr,
  });
/** Statistik mit demselben Satz Eingaben wie die Auswertung – so ruft die Ansicht beide auf. */
const rechne = (
  mehr: Partial<Parameters<typeof auswertung>[0]> & {
    grenzen?: { von: string; bis: string } | null;
    personenVollstaendig?: boolean;
    koennen?: Koennen | null;
    rueckmeldungenOk?: boolean;
  } = {},
): Statistik => {
  const { grenzen, personenVollstaendig = true, koennen, rueckmeldungenOk, ...rest } = mehr;
  const spalten = rest.spalten ?? ALLE_SPALTEN;
  const gruppen = rest.gruppen ?? MUSIK;
  const heute = rest.heute ?? HEUTE;
  return statistik({
    plan: PLAN,
    spalten,
    gruppen,
    alle: rest.alle ?? false,
    heute,
    auswertung: auswerten({ ...rest, spalten, gruppen, heute }),
    entwurf: rest.entwurf,
    grenzen,
    personenVollstaendig,
    koennen,
    rueckmeldungenOk,
  });
};
const monat = (s: Statistik, m: string) => s.monate.find((x) => x.monat === m)!;
const dienst = (s: Statistik, name: string) => s.dienste.zeilen.find((d) => d.name === name);

const person5 = (name: string, id: number) => ({
  entwurf: { ziel: { art: 'person' as const, personId: id, name } },
  veraltet: false,
});

describe('statistik – Plätze je Monat', () => {
  it('besetzt und frei je Monat, abgesagte Termine zählen nicht, Jahreswechsel bleibt getrennt', () => {
    const s = rechne();
    expect(s.monate.map((m) => m.monat)).toEqual(['2026-10', '2026-11', '2026-12', '2027-01']);
    // Oktober: Gitarre 1 + Gesang 2 – davon 1 frei. November ohne den abgesagten 29.: 08.11. (3 Plätze), 15.11. (3), 22.11. (3).
    expect(monat(s, '2026-10')).toMatchObject({ besetzt: 2, frei: 1 });
    expect(monat(s, '2026-11')).toMatchObject({ besetzt: 3 + 1 + 1, frei: 0 + 2 + 2 });
    expect(monat(s, '2026-12')).toMatchObject({ besetzt: 2, frei: 1 });
    expect(monat(s, '2027-01')).toMatchObject({ besetzt: 0, frei: 3 });
    expect(s.plaetze).toEqual({ besetzt: 2 + 5 + 2, frei: 1 + 4 + 1 + 3 });
  });

  it('dieselbe Zahl wie „N frei“ in der Matrix: terminStand und gruppenFrei, mit und ohne Entwürfe', () => {
    const entwurf: EntwurfSuche = (i, z) =>
      PLAN.spalten[i].id === 4 && z.dienst.id === 9 ? person5('Dana', 12) : null;
    for (const e of [undefined, entwurf]) {
      const s = rechne({ entwurf: e });
      const such = entwurfSucheAbHeute(e, PLAN.spalten, HEUTE);
      const soll = ALLE_SPALTEN.filter((i) => !PLAN.spalten[i].abgesagt).reduce(
        (n, i) => n + (terminStand(MUSIK, i, such)?.frei ?? 0),
        0,
      );
      expect(s.plaetze.frei).toBe(soll);
      const sollGruppe = ALLE_SPALTEN.filter((i) => !PLAN.spalten[i].abgesagt).reduce(
        (n, i) => n + (gruppenFrei(MUSIK[0], i, such) ?? 0),
        0,
      );
      expect(s.plaetze.frei).toBe(sollGruppe);
    }
  });

  it('ein Entwurf an einem kommenden Termin besetzt einen Platz, ein Entwurf an einem vergangenen zählt nicht', () => {
    // Dana als Entwurf auf jedem Gesangs-Platz – auch am 25.10. (vorbei) und am 22.11. (kommt).
    const entwurf: EntwurfSuche = (_i, z) => (z.dienst.id === 9 ? person5('Dana', 12) : null);
    const mit = rechne({ entwurf });
    const ohne = rechne();
    // Vorbei: unverändert – der freie Gesangs-Platz am 25.10. bleibt „leer geblieben“.
    expect(monat(mit, '2026-10')).toEqual(monat(ohne, '2026-10'));
    expect(monat(mit, '2026-10').entwuerfeBesetzt).toBe(0);
    // Heute und später: die freien Gesangs-Plätze sind durch den Entwurf besetzt (15.11. 1, 22.11. 2, 06.12. 1, 03.01. 2).
    // November: nur die Gitarre am 15.11. bleibt frei; der Gast am 15.11. wird ersetzt, bleibt also besetzt.
    expect(monat(mit, '2026-11')).toMatchObject({ frei: 1, entwuerfeBesetzt: 1 + 2 });
    expect(monat(mit, '2026-12')).toMatchObject({ frei: 0, entwuerfeBesetzt: 1 });
    expect(monat(mit, '2027-01')).toMatchObject({ frei: 1, entwuerfeBesetzt: 2 });
  });

  it('ein veralteter Entwurf zählt nicht – am Platz gilt ChurchTools', () => {
    const veraltet: EntwurfSuche = (_i, z) =>
      z.dienst.id === 9 ? { ...person5('Dana', 12), veraltet: true } : null;
    expect(rechne({ entwurf: veraltet }).monate).toEqual(rechne().monate);
  });

  it('ein Entwurf „Zurückziehen“ macht einen belegten Platz frei und steht als Entwurf da', () => {
    const zurueck: EntwurfSuche = (i, z) =>
      PLAN.spalten[i].id === 4 && z.dienst.id === 10
        ? { entwurf: { ziel: { art: 'frei' } }, veraltet: false }
        : null;
    const s = rechne({ entwurf: zurueck });
    expect(monat(s, '2026-11')).toMatchObject({ besetzt: 4, frei: 5, entwuerfeFrei: 1 });
  });

  it('Entwürfe aus: nur ChurchTools', () => {
    const entwurf: EntwurfSuche = () => person5('Dana', 12);
    const s = rechne({ entwurf: undefined });
    expect(s.monate.every((m) => m.entwuerfeBesetzt === 0 && m.entwuerfeFrei === 0)).toBe(true);
    expect(rechne({ entwurf }).plaetze.besetzt).toBeGreaterThan(s.plaetze.besetzt);
  });

  it('„Namen verbergen“: besetzt, aber kein Einsatz in der Auswertung', () => {
    const s = rechne();
    const a = auswerten();
    // 06.12.: Gitarre verborgen + Gesang Ben besetzt – in der Liste steht nur Ben.
    expect(monat(s, '2026-12').besetzt).toBe(2);
    const einsaetze = a.personen
      .flatMap((p) => p.einsaetze)
      .filter((e) => e.spalte.tag === '2026-12-06');
    expect(einsaetze.map((e) => e.dienst)).toEqual(['Gesang']);
  });

  it('Ränder: „Dezember ab 16.“, „März bis 16.“, Jahreswechsel; ein ganzer Monat hat keinen', () => {
    const s = rechne({ grenzen: { von: '2026-10-25', bis: '2027-01-03' } });
    expect(monat(s, '2026-10').abTag).toBe(25);
    expect(monat(s, '2027-01').bisTag).toBe(3);
    expect(monat(s, '2026-11').abTag).toBeUndefined();
    expect(monat(s, '2026-11').bisTag).toBeUndefined();
    const ganz = rechne({ grenzen: { von: '2026-10-01', bis: '2027-01-31' } });
    expect(ganz.monate.every((m) => m.abTag === undefined && m.bisTag === undefined)).toBe(true);
    // Ohne Grenzen (oder wenn ein Termin außerhalb liegt, weil ＋ Veranstaltungen dazunahm): keine Randhinweise.
    expect(rechne().monate.every((m) => m.abTag === undefined)).toBe(true);
    // Termine außerhalb des Zeitraums (＋ nahm Veranstaltungen dazu): die Ränder würden Falsches sagen – also keine.
    const zuEng = rechne({ grenzen: { von: '2026-11-10', bis: '2026-11-20' } });
    expect(zuEng.monate.every((m) => m.abTag === undefined && m.bisTag === undefined)).toBe(true);
  });

  it('ein Monat im Schaltjahr endet am 29. – „bis 29.“ ist dort der ganze Monat', () => {
    const plan = planAus([t(1, '2028-02-27', [frei(9)])], {
      ichId: 1,
      dienste: DIENSTE,
      dienstgruppen: GRUPPEN,
      zeitzone: 'Europe/Berlin',
      planbar: () => true,
      ganzSichtbar: () => true,
    });
    const gruppen = plan.gruppen.filter((g) => g.gruppe?.id === 4);
    const rechneFeb = (bis: string) =>
      statistik({
        plan,
        spalten: [0],
        gruppen,
        alle: false,
        heute: '2028-02-01',
        auswertung: auswertung({
          plan,
          spalten: [0],
          gruppen,
          alle: false,
          heute: '2028-02-01',
          daten: DATEN,
        }),
        grenzen: { von: '2028-02-01', bis },
        personenVollstaendig: true,
      });
    expect(rechneFeb('2028-02-29').monate[0].bisTag).toBeUndefined();
    expect(rechneFeb('2028-02-28').monate[0].bisTag).toBe(28);
  });
});

describe('statistik – offene Plätze je Dienst', () => {
  it('nur kommende Termine (heute mit), sortiert nach freien Plätzen', () => {
    const s = rechne();
    expect(s.rueckblick).toBe(false);
    expect(s.dienste).toMatchObject({ je: 'dienst', nurKommende: true });
    // Ab 15.11.: Gesang 1 (heute) + 2 (22.11.) + 1 (06.12.) + 2 (03.01.), Gitarre 15.11. und 03.01.
    expect(s.dienste.zeilen.map((d) => [d.name, d.frei])).toEqual([
      ['Gesang', 1 + 2 + 1 + 2],
      ['Gitarre', 2],
    ]);
    // Gegenprobe gegen die Matrix: ab dem 15.11. ohne den abgesagten Termin.
    const such = entwurfSucheAbHeute(undefined, PLAN.spalten, HEUTE);
    const kommend = ALLE_SPALTEN.filter(
      (i) => !PLAN.spalten[i].abgesagt && PLAN.spalten[i].tag >= HEUTE,
    );
    expect(s.dienste.frei).toBe(
      kommend.reduce((n, i) => n + (terminStand(MUSIK, i, such)?.frei ?? 0), 0),
    );
  });

  it('Reihenfolge nach freien Plätzen, nicht nach der Matrix – und ein Dienst ohne Platz im Zeitraum fehlt', () => {
    const umgekehrt = MUSIK.map((g) => ({ ...g, zeilen: [...g.zeilen].reverse() }));
    expect(umgekehrt[0].zeilen[0].dienst.name).toBe('Gitarre');
    expect(rechne({ gruppen: umgekehrt }).dienste.zeilen.map((d) => d.name)).toEqual([
      'Gesang',
      'Gitarre',
    ]);
    // Ein Dienst, der an den gezeigten Terminen 0 Plätze hat (Regler auf 0), steht nicht als „0 von 0“ da.
    const ohnePlaetze = MUSIK.map((g) => ({
      ...g,
      zeilen: g.zeilen.map((z) =>
        z.dienst.id === 10 ? { ...z, zellen: z.zellen.map((c) => (c ? [] : c)) } : z,
      ),
    }));
    expect(rechne({ gruppen: ohnePlaetze }).dienste.zeilen.map((d) => d.name)).toEqual(['Gesang']);
  });

  it('Rückblick: alle Termine, „leer geblieben“', () => {
    const s = rechne({ spalten: [0, 1] });
    expect(s.rueckblick).toBe(true);
    expect(s.dienste.nurKommende).toBe(false);
    expect(dienst(s, 'Gesang')).toMatchObject({ besetzt: 3, frei: 1 });
    expect(dienst(s, 'Gitarre')).toMatchObject({ besetzt: 2, frei: 0 });
    expect(s.gemischt).toBe(false);
  });

  it('ein Zeitraum, der heute endet, ist ein Rückblick – auch wenn heute ein Termin ist', () => {
    const s = rechne({ spalten: [0, 1, 2] });
    expect(s.rueckblick).toBe(true);
    expect(dienst(s, 'Gitarre')).toMatchObject({ besetzt: 2, frei: 1 });
  });

  it('laufender Monat (Vergangenes und Kommendes): die Säule zeigt alles, die Dienste nur Kommendes', () => {
    const s = rechne({ spalten: [1, 2, 3, 4] });
    expect(s.gemischt).toBe(true);
    // 08.11. ist vorbei und alles besetzt: Es darf die offenen Plätze nicht verändern, die Säule zählt es mit.
    expect(monat(s, '2026-11').besetzt).toBe(3 + 1 + 1);
    // Heute: Gitarre 1 + Gesang 1; 22.11.: Gesang 2.
    expect(s.dienste.frei).toBe(1 + 1 + 2);
  });

  it('Alle Gruppen zusammen: je Gruppe statt je Dienst', () => {
    const s = rechne({ gruppen: PLAN.gruppen, alle: true });
    expect(s.dienste.je).toBe('gruppe');
    expect(s.dienste.zeilen.map((d) => d.name).sort()).toEqual(['Musik', 'Technik']);
    const musik = rechne();
    expect(dienst(s, 'Musik')?.frei).toBe(musik.dienste.frei);
    // Technik (Ton): frei am 15.11. und am 03.01. – der abgesagte 29.11. zählt nicht.
    expect(s.plaetze.frei).toBe(rechne().plaetze.frei + 2);
  });

  it('abgesagter Termin zählt nirgends, auch nicht, wenn er in den Spalten steht', () => {
    const ohne = rechne({ spalten: ALLE_SPALTEN.filter((i) => !PLAN.spalten[i].abgesagt) });
    expect(rechne()).toEqual(ohne);
    expect(rechne({ spalten: [4] }).monate).toEqual([]);
  });

  it('Entwürfe: ein Entwurf an einem kommenden Termin senkt die offenen Plätze, ein alter nicht', () => {
    const entwurf: EntwurfSuche = (_i, z) => (z.dienst.id === 10 ? person5('Dana', 12) : null);
    expect(dienst(rechne({ entwurf }), 'Gitarre')?.frei).toBe(0);
    const rueck = rechne({ spalten: [0, 1], entwurf });
    expect(rueck.dienste.frei).toBe(rechne({ spalten: [0, 1] }).dienste.frei);
  });

  it('leerer Plan: nichts', () => {
    const s = rechne({ spalten: [] });
    expect(s.monate).toEqual([]);
    expect(s.dienste.zeilen).toEqual([]);
    expect(s.plaetze).toEqual({ besetzt: 0, frei: 0 });
  });
});

describe('statistik – Verteilung', () => {
  it('wie viele Personen wie oft dran sind – 0× für sich, nur aus den Zahlen der Auswertung', () => {
    const s = rechne();
    const a = auswerten();
    const v = s.verteilung!;
    expect(v.stufen[0]).toMatchObject({ von: 0, bis: 0 });
    // Jede Person steht in genau einer Stufe, und die Stufe passt zu `anzahl` aus der Auswertung.
    for (const p of a.personen) {
      const stufe = v.stufen.filter((x) => x.personen.some((q) => q.schluessel === p.schluessel));
      expect(stufe).toHaveLength(1);
      expect(p.anzahl >= stufe[0].von && p.anzahl <= stufe[0].bis).toBe(true);
    }
    expect(v.personen).toBe(a.personen.length);
    expect(v.summe).toBe(a.summe);
  });

  it('ruhende Pausierte zählen nicht mit', () => {
    const pausen: Personenliste = {
      version: 1,
      zeit: '2026-11-01T00:00:00Z',
      reihe: [],
      tags: [],
      tagsVon: {},
      pause: { '12': {} },
    };
    const ohnePause = auswerten();
    const mit = auswerten({ personenlisten: new Map([[4, pausen]]) });
    const sMit = statistik({
      plan: PLAN,
      spalten: ALLE_SPALTEN,
      gruppen: MUSIK,
      alle: false,
      heute: HEUTE,
      auswertung: mit,
      personenVollstaendig: true,
    });
    const aktiv = mit.personen.filter((p) => !p.ruht).length;
    expect(sMit.verteilung?.personen).toBe(aktiv);
    expect(aktiv).toBeLessThan(ohnePause.personen.length);
  });

  it('„Je Tag nur einmal zählen“ wirkt hier, aber nicht auf die Plätze', () => {
    const tage = rechne({ alsTage: true });
    const normal = rechne();
    expect(tage.plaetze).toEqual(normal.plaetze);
    expect(tage.verteilung?.summe).toBeLessThanOrEqual(normal.verteilung!.summe);
  });

  it('die Stufen: bis 8 je eine Säule, ab 9 in Stufen von 2, 3, 5, 10 …', () => {
    expect(stufenBreite(8)).toBe(1);
    expect(stufenBreite(9)).toBe(2);
    expect(stufenBreite(18)).toBe(3);
    expect(stufenBreite(30)).toBe(5);
    expect(stufenBreite(60)).toBe(10);
    expect(stufenFuer(3).map((x) => [x.von, x.bis])).toEqual([
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3],
    ]);
    expect(stufenFuer(9).map((x) => [x.von, x.bis])).toEqual([
      [0, 0],
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
      [9, 9],
    ]);
    // Die Stufen decken jede Zahl von 0 bis zur größten lückenlos und genau einmal ab.
    for (const meiste of [0, 1, 8, 9, 12, 25, 37, 60, 130]) {
      const stufen = stufenFuer(meiste);
      for (let n = 0; n <= meiste; n++)
        expect(stufen.filter((x) => n >= x.von && n <= x.bis)).toHaveLength(1);
    }
  });

  it('das meist eingeteilte Drittel und sein Anteil', () => {
    // Rückblick 25.10.–15.11.: Anna 2, Ben 2, Carla 1, Gast 1 – das obere Drittel (2 von 4 Personen) trägt 4 von 6 = 67 %.
    const v = rechne({ spalten: [0, 1, 2] }).verteilung!;
    const a = auswerten({ spalten: [0, 1, 2] });
    const aktiv = a.personen.filter((p) => !p.ruht);
    const gerundet = Math.max(1, Math.round(aktiv.length / 3));
    const oben = [...aktiv].sort((x, y) => y.anzahl - x.anzahl).slice(0, gerundet);
    expect(v.drittel).toEqual({ personen: gerundet, prozent: 67 });
    expect(v.drittel?.personen).toBe(gerundet);
    expect(v.drittel?.prozent).toBe(
      Math.round((oben.reduce((n, p) => n + p.anzahl, 0) / a.summe) * 100),
    );
  });

  it('eine einzige Person: das Drittel sind mindestens eine Person – nie 0 von 1', () => {
    const daten: PersonenDaten = new Map<number, GruppenStand>([
      [90, da([])],
      [100, da([ANNA])],
    ]);
    const nurAnna = MUSIK.map((g) => ({
      ...g,
      zeilen: g.zeilen.filter((z) => z.dienst.id === 10),
    }));
    const v = statistik({
      plan: PLAN,
      spalten: [0],
      gruppen: nurAnna,
      alle: false,
      heute: HEUTE,
      auswertung: auswertung({
        plan: PLAN,
        spalten: [0],
        gruppen: nurAnna,
        alle: false,
        heute: HEUTE,
        daten,
      }),
      personenVollstaendig: true,
    }).verteilung!;
    expect(v.personen).toBe(1);
    expect(v.drittel).toEqual({ personen: 1, prozent: 100 });
  });

  it('weniger Eingeteilte als ein Drittel: die wirkliche Zahl – nie „an 3 von 9“, wenn nur eine Person dran ist', () => {
    // Drei Mitglieder, nur Anna hat einen Einsatz: das Drittel wären 1 – mit sieben Mitgliedern mehr 3, eingeteilt ist trotzdem nur Anna.
    const MEHR = [
      ANNA,
      BEN,
      CARLA,
      person(20, 'Dora'),
      person(21, 'Emil'),
      person(22, 'Frieda'),
      person(23, 'Gero'),
      person(24, 'Hans'),
    ];
    const daten: PersonenDaten = new Map<number, GruppenStand>([
      [90, da([])],
      [100, da(MEHR)],
    ]);
    const nurAnna = MUSIK.map((g) => ({
      ...g,
      zeilen: g.zeilen.filter((z) => z.dienst.id === 10),
    }));
    const eingabe = {
      plan: PLAN,
      spalten: [0],
      gruppen: nurAnna,
      alle: false,
      heute: HEUTE,
    };
    const a = auswertung({ ...eingabe, daten });
    const v = statistik({ ...eingabe, auswertung: a, personenVollstaendig: true }).verteilung!;
    const dran = a.personen.filter((p) => !p.ruht && p.anzahl > 0).length;
    expect(v.personen).toBe(MEHR.length);
    expect(dran).toBe(1);
    expect(Math.round(v.personen / 3)).toBeGreaterThan(dran); // sonst prüft der Test nichts
    expect(v.drittel).toEqual({ personen: dran, prozent: 100 });
  });

  it('ohne Einsätze kein Drittel – nie „0 %“ aus einer Division durch null', () => {
    const v = rechne({
      spalten: [2, 3],
      gruppen: MUSIK.map((g) => ({ ...g, zeilen: [] })),
    }).verteilung!;
    expect(v.summe).toBe(0);
    expect(v.drittel).toBeNull();
  });

  it('sind die Mitglieder nicht geladen, gibt es keine Verteilung – nie eine falsche 0×', () => {
    expect(rechne({ personenVollstaendig: false }).verteilung).toBeNull();
    // Plätze sind davon unabhängig.
    expect(rechne({ personenVollstaendig: false }).monate).toEqual(rechne().monate);
  });

  it('Entwürfe: ein Entwurf an einem kommenden Termin zählt als Einsatz in der Verteilung', () => {
    const entwurf: EntwurfSuche = (_i, z) => (z.dienst.id === 10 ? person5('Dana', 12) : null);
    const mit = rechne({ entwurf }).verteilung!;
    const ohne = rechne().verteilung!;
    expect(mit.summe).toBeGreaterThan(ohne.summe);
  });
});

// ── Enge Termine und Rückmeldungen (Z6-2c) ──────────────────────────────────────────────────────────────────────────
const abw = (personId: number, von: string, bis: string) => ({
  id: personId,
  person: { domainIdentifier: String(personId) },
  absenceReason: { nameTranslated: 'Urlaub' },
  startDate: von,
  endDate: bis,
});
/** Wie `DATEN`, aber mit Abwesenheiten (alle drei Gruppen lesen sie – sie sind je Person, nicht je Gruppe). */
const datenMit = (abwesend: unknown[]): PersonenDaten =>
  new Map<number, GruppenStand>([
    [90, da([BEN, CARLA, DANA], abwesenheitenAus(abwesend))],
    [100, da([ANNA, DANA])],
    [60, da([ANNA, BEN])],
  ]);
const antworten = (je: Record<number, Antworten>): PersonenAntworten => ({
  jePerson: new Map(Object.entries(je).map(([k, v]) => [Number(k), v])),
  sichtbar: new Set([4]),
});
const ja = { a: 'ja' as const, tag: '2026-11-15' } as Antworten[string];
const tageDer = (s: Statistik) => s.enge?.zeilen.map((z) => z.tag);
const am = (s: Statistik, tag: string) => s.enge!.zeilen.find((z) => z.tag === tag)!;

describe('statistik – Enge Termine', () => {
  it('nur kommende Termine (heute mit), ohne abgesagte; zuerst die mit den meisten freien Plätzen, dann nach Datum', () => {
    const s = rechne();
    // 15.11. (heute): Gitarre 1 + Gesang 1 · 22.11.: Gesang 2 · 06.12.: Gesang 1 · 03.01.: Gitarre 1 + Gesang 2. Der 29.11. ist abgesagt.
    expect(tageDer(s)).toEqual(['2027-01-03', '2026-11-15', '2026-11-22', '2026-12-06']);
    expect(s.enge!.zeilen.map((z) => z.frei)).toEqual([3, 2, 2, 1]);
    expect(s.enge!.weitere).toBe(0);
    // Die Dienste in der Reihenfolge der Matrix, mit ihren freien Plätzen.
    expect(am(s, '2027-01-03').dienste).toEqual([
      { name: 'Gesang', frei: 2 },
      { name: 'Gitarre', frei: 1 },
    ]);
  });

  it('dieselbe Zahl wie „N frei“ in der Matrix, auch mit einem Entwurf', () => {
    const entwurf: EntwurfSuche = (i, z) =>
      PLAN.spalten[i].id === 4 && z.dienst.id === 9 ? person5('Dana', 12) : null;
    const s = rechne({ entwurf });
    const such = entwurfSucheAbHeute(entwurf, PLAN.spalten, HEUTE);
    for (const z of s.enge!.zeilen) expect(z.frei).toBe(terminStand(MUSIK, z.spalte, such)?.frei);
    // Am 22.11. besetzt der Entwurf beide freien Plätze: der Termin ist nicht mehr eng.
    expect(tageDer(s)).not.toContain('2026-11-22');
  });

  it('Rückblick: gibt es nicht – ChurchTools behält alte Antworten nicht', () => {
    expect(rechne({ spalten: [0, 1] }).enge).toBeNull();
    // Ein Zeitraum, der heute endet, ist auch einer.
    expect(rechne({ spalten: [0, 1, 2] }).enge).toBeNull();
  });

  it('nur die fünf engsten stehen da, der Rest als Zahl', () => {
    const viele = planAus(
      [
        '2026-11-22',
        '2026-11-29',
        '2026-12-06',
        '2026-12-13',
        '2026-12-20',
        '2026-12-27',
        '2027-01-03',
      ].map((tag, n) => t(20 + n, tag, [frei(9)])),
      {
        ichId: 1,
        dienste: DIENSTE,
        dienstgruppen: GRUPPEN,
        zeitzone: 'Europe/Berlin',
        planbar: () => true,
        ganzSichtbar: () => true,
      },
    );
    const gruppen = viele.gruppen.filter((g) => g.gruppe?.id === 4);
    const spalten = viele.spalten.map((_, i) => i);
    const s = statistik({
      plan: viele,
      spalten,
      gruppen,
      alle: false,
      heute: HEUTE,
      auswertung: auswertung({
        plan: viele,
        spalten,
        gruppen,
        alle: false,
        heute: HEUTE,
        daten: DATEN,
      }),
      personenVollstaendig: true,
    });
    expect(s.enge!.zeilen).toHaveLength(5);
    expect(s.enge!.weitere).toBe(2);
    // Gleich viele freie Plätze: nach Datum.
    expect(tageDer(s)).toEqual([
      '2026-11-22',
      '2026-11-29',
      '2026-12-06',
      '2026-12-13',
      '2026-12-20',
    ]);
  });

  it('ohne verlässliche Abwesenheiten und Mitglieder (`koennen` fehlt): kein „könnten“, kein „Zu wenig Leute“ – nie eine falsche 0', () => {
    const s = rechne();
    expect(s.enge!.zeilen.every((z) => z.koennten === null && z.zuWenig.length === 0)).toBe(true);
  });

  it('„könnten“: Mitglieder der Dienste mit freiem Platz, nicht abwesend – und wer an dem Termin schon eingeteilt ist, fällt weg', () => {
    const s = rechne({ koennen: { daten: datenMit([]) } });
    // 15.11.: Gitarre (Anna, Dana) + Gesang (Ben, Carla, Dana) – der Gast ist keine Person aus der Gruppe.
    expect(am(s, '2026-11-15').koennten).toBe(4);
    // 22.11.: Anna ist an der Gitarre eingeteilt – für Gesang bleiben Ben, Carla, Dana (Gitarre ist dort nicht frei).
    expect(am(s, '2026-11-22').koennten).toBe(3);
    // 06.12.: Ben singt schon – für den freien Gesangs-Platz bleiben Carla und Dana.
    expect(am(s, '2026-12-06').koennten).toBe(2);
  });

  it('Abwesende könnten nicht; reicht es für einen Dienst nicht, steht er unter „Zu wenig Leute“ – und der Termin rückt nach vorn', () => {
    const urlaub = datenMit([
      abw(8, '2027-01-03', '2027-01-03'),
      abw(11, '2027-01-02', '2027-01-04'),
    ]);
    const s = rechne({ koennen: { daten: urlaub } });
    // 03.01.: Gesang braucht 2, es bleibt nur Dana – Gitarre (Anna, Dana) reicht.
    expect(am(s, '2027-01-03')).toMatchObject({ koennten: 2, zuWenig: ['Gesang'] });
    expect(am(s, '2026-11-15').zuWenig).toEqual([]);
    // Der Termin mit zu wenig Leuten steht vor denen mit gleich vielen freien Plätzen.
    expect(tageDer(s)![0]).toBe('2027-01-03');
    const knapper = rechne({
      koennen: {
        daten: datenMit([
          abw(8, '2026-11-22', '2026-11-22'),
          abw(11, '2026-11-22', '2026-11-22'),
          abw(12, '2026-11-22', '2026-11-22'),
        ]),
      },
    });
    expect(tageDer(knapper)![0]).toBe('2026-11-22');
    expect(am(knapper, '2026-11-22')).toMatchObject({ koennten: 0, zuWenig: ['Gesang'] });
  });

  it('Pausierte könnten nicht', () => {
    const liste = { version: 1, zeit: '', reihe: [], tags: [], tagsVon: {}, pause: { '12': {} } };
    const s = rechne({
      koennen: { daten: datenMit([]), personenlisten: new Map([[4, liste]]) },
      personenlisten: new Map([[4, liste]]),
    });
    // 15.11.: ohne Dana bleiben Anna, Ben und Carla.
    expect(am(s, '2026-11-15').koennten).toBe(3);
  });

  it('wo Ja/Vielleicht gefragt wird, zählt nur das – und „nur für Gitarre“ gilt nicht für den Gesang (je Dienst, nicht die beste Antwort)', () => {
    // Dana hat für den 15.11. „Ja – nur für Gitarre“ gesagt, sonst hat niemand geantwortet.
    const a = antworten({ 12: { '3': { ...ja, dienste: [10] } } });
    const s = rechne({ antworten: a, koennen: { daten: datenMit([]), antworten: a } });
    // Gitarre: Dana. Gesang: niemand – obwohl Dana in `auswertung` als „Ja“ zählt (beste Antwort über beide Dienste).
    expect(am(s, '2026-11-15')).toMatchObject({ koennten: 1, zuWenig: ['Gesang'] });
    // Und wer nicht geantwortet hat, könnte hier nicht: 22.11. hat keine einzige Antwort.
    expect(am(s, '2026-11-22')).toMatchObject({ koennten: 0, zuWenig: ['Gesang'] });
  });

  it('Vielleicht zählt wie Ja', () => {
    const a = antworten({ 8: { '4': { ...ja, a: 'vielleicht' } }, 11: { '4': ja } });
    const s = rechne({ antworten: a, koennen: { daten: datenMit([]), antworten: a } });
    expect(am(s, '2026-11-22')).toMatchObject({ koennten: 2, zuWenig: [] });
  });
});

describe('statistik – Rückmeldungen', () => {
  const a = antworten({
    // Carla: alles beantwortet (Gesang an allen vier kommenden Terminen) · Ben: nur den 15.11.
    11: { '3': ja, '4': ja, '6': ja, '7': ja },
    8: { '3': ja },
  });

  it('Ja, Vielleicht, Nein, keine Antwort – über alle Personen und kommenden Termine; wer nichts und wer teilweise beantwortet hat', () => {
    const s = rechne({ antworten: a, rueckmeldungenOk: true });
    expect(s.rueckmeldungen).toMatchObject({
      art: 'zusagen',
      zahlen: { ja: 5, vielleicht: 0, nein: 0, offen: 3 + 4 + 4 },
      personen: 4,
      voll: 1,
      keine: ['Anna', 'Dana'],
      teilweise: [{ name: 'Ben', offen: 3 }],
    });
  });

  it('dieselben Zahlen wie in der Liste der Auswertung (`zahlen` je Person)', () => {
    const s = rechne({ antworten: a, rueckmeldungenOk: true });
    const liste = auswertung({
      plan: PLAN,
      spalten: ALLE_SPALTEN,
      gruppen: MUSIK,
      alle: false,
      heute: HEUTE,
      daten: DATEN,
      antworten: a,
    });
    const summe = liste.personen.reduce((n, p) => n + (p.zahlen?.ja ?? 0), 0);
    expect(s.rueckmeldungen!.zahlen.ja).toBe(summe);
    expect(s.rueckmeldungen!.voll).toBe(liste.beantwortet!.voll);
  });

  it('nicht verlässlich (geladen, sichtbar, ohne Fehler): keine Karte', () => {
    expect(rechne({ antworten: a }).rueckmeldungen).toBeNull();
    expect(rechne({ antworten: a, rueckmeldungenOk: false }).rueckmeldungen).toBeNull();
  });

  it('Rückblick: keine Karte', () => {
    expect(
      rechne({ antworten: a, rueckmeldungenOk: true, spalten: [0, 1] }).rueckmeldungen,
    ).toBeNull();
  });

  it('eine Gruppe, die keine Zusagen fragt: nur „abwesend“ und „nicht abwesend“', () => {
    const nur = { ...a, nurAbwesend: new Set([4]) };
    const s = rechne({
      antworten: nur,
      daten: datenMit([abw(8, '2026-11-22', '2026-11-22')]),
      rueckmeldungenOk: true,
    });
    expect(s.rueckmeldungen).toMatchObject({
      art: 'abwesend',
      zahlen: { ja: 0, vielleicht: 0, nein: 1, offen: 15 },
      // Bei „Nur abwesend“ ist „offen“ nur „nicht abwesend“ – niemand hat „nichts“ oder „teilweise“ beantwortet.
      keine: [],
      teilweise: [],
    });
  });
});

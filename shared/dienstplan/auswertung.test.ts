import { describe, expect, it } from 'vitest';
import { diensteAus } from '../ct/dienste';
import { auswertung, type Auswertung } from './auswertung';
import { abwesenheitenAus, type GruppenStand, type PersonenDaten } from './personenDaten';
import type { PersonenAntworten } from './personenAntworten';
import type { Personenliste } from './personenliste';
import { planAus } from './plan';
import type { EntwurfSuche } from './platzNachEntwurf';
import type { RohTermin } from './termine';
import type { Antworten } from './verfuegbarkeit';
import { werWieOft } from './werWieOft';

/** Musik: Gitarre (10), Gesang (9) – Technik: Ton (6). Heute ist der 01.11.: Termin 1 ist vorbei, 2–5 kommen, 6 ist abgesagt. */
const HEUTE = '2026-11-01';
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
const t = (id: number, tag: string, eventServices: object[], mehr: object = {}): RohTermin => ({
  id,
  name: 'GD',
  startDate: `${tag}T09:00:00Z`,
  endDate: `${tag}T10:30:00Z`,
  eventServices,
  ...mehr,
});
const PLAN = planAus(
  [
    t(1, '2026-10-25', [platz(10, 5, 'Anna'), platz(9, 5, 'Anna'), platz(6, 5, 'Anna')]),
    t(2, '2026-11-08', [platz(10, 5, 'Anna'), platz(9, null, null), platz(6, 5, 'Anna')]),
    t(3, '2026-11-15', [platz(10, 5, 'Anna'), platz(9, null, 'Gastsängerin')]),
    t(4, '2026-11-22', [platz(10, 5, 'Anna'), platz(9, null, null)]),
    t(5, '2026-11-29', [platz(10, null, null), platz(6, 8, 'Ben')]),
    t(6, '2026-12-06', [platz(10, 5, 'Anna'), platz(9, 8, 'Ben')], { isCanceled: true }),
  ],
  {
    ichId: 1,
    dienste: DIENSTE,
    dienstgruppen: GRUPPEN,
    zeitzone: 'Europe/Berlin',
    planbar: () => true,
    ganzSichtbar: () => true,
  },
);
const MUSIK = PLAN.gruppen.filter((g) => g.gruppe?.id === 4);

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
const abw = (personId: number, startDate: string, endDate: string) => ({
  id: personId,
  person: { domainIdentifier: String(personId) },
  absenceReason: { nameTranslated: 'Urlaub' },
  startDate,
  endDate,
});
const ANNA = person(5, 'Anna');
const BEN = person(8, 'Ben');
const CARLA = person(11, 'Carla');
const DATEN: PersonenDaten = new Map<number, GruppenStand>([
  [90, da([BEN, CARLA], abwesenheitenAus([abw(11, '2026-11-14', '2026-11-16')]))],
  [100, da([ANNA, CARLA])],
  [60, da([ANNA, BEN])],
]);
const antworten = (
  je: Record<number, Antworten>,
  mehr: Partial<PersonenAntworten> = {},
): PersonenAntworten => ({
  jePerson: new Map(Object.entries(je).map(([k, v]) => [Number(k), v])),
  sichtbar: new Set([4]),
  ...mehr,
});
const ja = { a: 'ja' as const, tag: '2026-11-08' } as Antworten[string];

const rechne = (mehr: Partial<Parameters<typeof auswertung>[0]> = {}) =>
  auswertung({
    plan: PLAN,
    spalten: PLAN.spalten.map((_, i) => i),
    gruppen: MUSIK,
    alle: false,
    heute: HEUTE,
    daten: DATEN,
    antworten: antworten({}),
    ...mehr,
  });
const von = (a: Auswertung, name: string) => a.personen.find((p) => p.name === name)!;

describe('auswertung – Einsätze', () => {
  it('Mitglieder auch ohne Einsatz, Eingeteilte auch ohne Mitgliedschaft, alphabetisch; Schnitt über alle', () => {
    const a = rechne();
    expect(a.personen.map((p) => [p.name, p.anzahl, p.gast])).toEqual([
      ['Anna', 5, false],
      ['Ben', 0, false],
      ['Carla', 0, false],
      ['Gastsängerin', 1, true],
    ]);
    expect(a.summe).toBe(6);
    expect(a.schnitt).toBeCloseTo(6 / 4);
  });

  it('ein nie gesendeter Entwurf an einem vergangenen Termin ist kein Einsatz – heute und später zählt er', () => {
    // Carla als Entwurf auf jedem Platz von Dienst 9 (Gesang): Termine 25.10., 08.11., 15.11., 22.11. (06.12. ist abgesagt).
    const entwurf: EntwurfSuche = (_i, z) =>
      z.dienst.id === 9
        ? {
            entwurf: { ziel: { art: 'person', personId: 11, name: 'Carla' } },
            veraltet: false,
          }
        : null;
    const tage = (heute: string) =>
      von(rechne({ entwurf, heute }), 'Carla').einsaetze.map((e) => e.spalte.tag);
    expect(tage('2026-10-01')).toEqual(['2026-10-25', '2026-11-08', '2026-11-15', '2026-11-22']);
    expect(tage('2026-11-15')).toEqual(['2026-11-15', '2026-11-22']);
    // Am vergangenen Termin gilt wieder ChurchTools: Anna singt am 25.10. selbst.
    const anna = von(rechne({ entwurf, heute: '2026-11-15' }), 'Anna');
    expect(anna.einsaetze.filter((e) => e.dienstId === 9).map((e) => e.spalte.tag)).toEqual([
      '2026-10-25',
    ]);
  });

  it('abgesagte Termine zählen nicht – sonst dieselbe Zählung wie `werWieOft`', () => {
    const spalten = PLAN.spalten.flatMap((s, i) => (s.abgesagt ? [] : [i]));
    expect(PLAN.spalten).toHaveLength(spalten.length + 1);
    const erwartet = werWieOft(PLAN, { spalten, gruppen: MUSIK }).personen;
    for (const p of erwartet) expect(von(rechne(), p.name).anzahl).toBe(p.einsaetze.length);
  });

  it('„woanders“ nennt Einsätze in nicht gezeigten Diensten – auch aus derselben Gruppe', () => {
    expect(von(rechne(), 'Anna').woanders).toEqual([{ gruppe: 'Technik', anzahl: 2 }]);
    const nurGesang = MUSIK.map((g) => ({
      ...g,
      zeilen: g.zeilen.filter((z) => z.dienst.id === 9),
    }));
    expect(von(rechne({ gruppen: nurGesang }), 'Anna').woanders).toEqual([
      { gruppe: 'Musik', anzahl: 4 },
      { gruppe: 'Technik', anzahl: 2 },
    ]);
  });

  it('Diensttage: zwei Dienste am selben Tag zählen einmal, auch im Schnitt', () => {
    const a = rechne({ alsTage: true });
    expect(von(a, 'Anna').anzahl).toBe(4);
    expect(a.summe).toBe(5);
  });

  it('Entwürfe zählen nur auf Wunsch: eingetragen, weggenommen, Gast; ein veralteter zählt nicht', () => {
    const entwurf: EntwurfSuche = (i, z) => {
      const id = PLAN.spalten[i].id;
      if (id === 4 && z.dienst.id === 9)
        return {
          entwurf: { ziel: { art: 'person', personId: 11, name: 'Carla' } },
          veraltet: false,
        };
      if (id === 4 && z.dienst.id === 10)
        return { entwurf: { ziel: { art: 'frei' } }, veraltet: false };
      if (id === 5 && z.dienst.id === 10)
        return { entwurf: { ziel: { art: 'gast', name: 'Gitarrengast' } }, veraltet: false };
      if (id === 2 && z.dienst.id === 9)
        return { entwurf: { ziel: { art: 'person', personId: 8, name: 'Ben' } }, veraltet: true };
      if (id === 2 && z.dienst.id === 6)
        return { entwurf: { ziel: { art: 'gast', name: 'Alter Gast' } }, veraltet: true };
      return null;
    };
    const a = rechne({ entwurf });
    expect(a.personen.map((p) => [p.name, p.anzahl, p.entwuerfe])).toEqual([
      ['Anna', 4, 0],
      ['Ben', 0, 0],
      ['Carla', 1, 1],
      ['Gastsängerin', 1, 0],
      ['Gitarrengast', 1, 1],
    ]);
    expect(von(rechne(), 'Carla').anzahl).toBe(0);
    // Der veraltete Gast in der Technik: Anna bleibt dort stehen.
    const alle = rechne({ entwurf, gruppen: PLAN.gruppen, alle: true });
    expect(von(alle, 'Alter Gast')).toBeUndefined();
    expect(von(alle, 'Anna').jeGruppe).toContainEqual({ gruppe: 'Technik', anzahl: 2 });
  });

  it('alle zusammen: jede Person einmal, Aufteilung je Gruppe, nur Abwesenheiten', () => {
    const a = rechne({
      gruppen: PLAN.gruppen,
      alle: true,
      antworten: antworten({ 11: { '2': ja } }),
    });
    expect(von(a, 'Anna').jeGruppe).toEqual([
      { gruppe: 'Musik', anzahl: 5 },
      { gruppe: 'Technik', anzahl: 2 },
    ]);
    expect(a.personen.filter((p) => p.name === 'Anna')).toHaveLength(1);
    expect(von(a, 'Anna').woanders).toEqual([]);
    expect(a.art).toBe('nurAbwesend');
    expect(a.beantwortet).toBeNull();
    expect(von(a, 'Carla').zahlen).toMatchObject({ ja: 0, nein: 1 });
  });
});

describe('auswertung – Verfügbarkeit', () => {
  it('zählt nur kommende, nicht abgesagte Termine; Abwesenheit schlägt ein Ja', () => {
    const a = rechne({
      antworten: antworten({ 11: { '1': ja, '2': ja, '3': ja, '4': { ...ja, a: 'vielleicht' } } }),
    });
    expect(a.kommende).toBe(4);
    expect(von(a, 'Carla').zahlen).toEqual({ ja: 1, vielleicht: 1, nein: 1, offen: 1 });
    const [vorbei, , weg] = von(a, 'Carla').termine;
    expect(vorbei.stufe).toBeNull();
    expect(weg).toMatchObject({ stufe: 'kannNicht', grund: 'Urlaub' });
  });

  it('nur vergangene Termine: keine Verfügbarkeit', () => {
    const a = rechne({ spalten: [0] });
    expect(a.kommende).toBe(0);
    expect(a.personen.every((p) => p.zahlen === null)).toBe(true);
    expect(a.beantwortet).toEqual({ voll: 0, von: 0 });
  });

  it('heute zählt als kommend – aber nicht, wenn der Zeitraum heute endet (Rückblick am Sonntag)', () => {
    const heute = '2026-11-08';
    expect(rechne({ heute }).kommende).toBe(4);
    const rueckblick = rechne({ heute, spalten: [0, 1] });
    expect(rueckblick.kommende).toBe(0);
    expect(rueckblick.personen.every((p) => p.zahlen === null)).toBe(true);
  });

  it('„nur für Gesang“: Ja für Gitarre + Gesang, Nein für nur Gitarre', () => {
    const nur = { ...ja, dienste: [9] };
    // Ohne Termin 1: Dort singt Anna selbst mit, und Gesang wäre auch ihr Dienst.
    const a = rechne({
      spalten: [1, 2, 3, 4],
      antworten: antworten({ 5: { '2': nur }, 11: { '2': nur } }),
    });
    expect(von(a, 'Carla').zahlen).toMatchObject({ ja: 1, nein: 1 });
    expect(von(a, 'Anna').zahlen).toMatchObject({ ja: 0, nein: 1 });
  });

  it('gefragt ist man nur, wo ein eigener Dienst vorgesehen ist (Termin 5 hat keinen Gesang)', () => {
    expect(von(rechne(), 'Ben').zahlen).toEqual({ ja: 0, vielleicht: 0, nein: 0, offen: 3 });
    expect(von(rechne(), 'Anna').zahlen?.offen).toBe(4);
  });

  it('nicht sichtbar und „nur abwesend“ sind etwas anderes als „keine Antwort“', () => {
    const werte = { 5: { '2': ja } };
    const verborgen = rechne({ antworten: antworten(werte, { sichtbar: new Set() }) });
    expect(verborgen.art).toBe('nichtSichtbar');
    expect(verborgen.beantwortet).toBeNull();
    const nurAbwesend = rechne({ antworten: antworten(werte, { nurAbwesend: new Set([4]) }) });
    expect(nurAbwesend.art).toBe('nurAbwesend');
    expect(von(nurAbwesend, 'Anna').zahlen?.ja).toBe(0);
  });

  it('alles beantwortet: ein Nein zählt als Antwort, Gäste zählen nicht mit', () => {
    const a = rechne({ antworten: antworten({ 11: { '2': ja, '4': ja, '5': ja } }) });
    expect(a.beantwortet).toEqual({ voll: 1, von: 3 });
  });
});

describe('auswertung – Pause und „selten dran“', () => {
  const liste = (pause: Personenliste['pause']): ReadonlyMap<number, Personenliste> =>
    new Map([
      [4, { version: 1, zeit: '2026-11-01T00:00:00Z', reihe: [], tags: [], tagsVon: {}, pause }],
    ]);

  it('ganz pausiert: ruht, zählt weder im Schnitt noch bei den Antworten', () => {
    const a = rechne({ personenlisten: liste({ '11': {} }) });
    expect(von(a, 'Carla')).toMatchObject({ ruht: true, zahlen: null, pause: {} });
    expect(a.schnitt).toBeCloseTo(6 / 3);
    expect(a.beantwortet?.von).toBe(2);
  });

  it('wer trotz Pause eingeteilt ist, bleibt; eine Pause „bis“ nimmt nur ihre Termine heraus', () => {
    expect(von(rechne({ personenlisten: liste({ '5': {} }) }), 'Anna').ruht).toBe(false);
    const a = rechne({ personenlisten: liste({ '11': { bis: '2026-11-15' } }) });
    expect(von(a, 'Carla')).toMatchObject({ ruht: false, zahlen: { offen: 2, nein: 0 } });
  });

  it('alle zusammen: eine Pause steht nur da, wenn sie in allen Gruppen der Person gilt – dann die kürzeste', () => {
    const musik = liste({ '5': {} });
    const beide = new Map([
      ...musik,
      [3, { ...musik.get(4)!, pause: { '5': { bis: '2026-12-01' } } }],
    ]);
    const anna = (personenlisten: ReadonlyMap<number, Personenliste>) =>
      von(rechne({ gruppen: PLAN.gruppen, alle: true, personenlisten }), 'Anna').pause;
    expect(anna(musik)).toBeNull();
    expect(anna(beide)).toEqual({ bis: '2026-12-01' });
  });

  it('selten dran: kann oft, ist weniger als halb so oft dran wie der Schnitt', () => {
    const alle4 = { '2': ja, '4': ja, '5': ja, '3': ja };
    const a = rechne({ antworten: antworten({ 5: alle4, 11: alle4 }) });
    expect(a.personen.filter((p) => p.seltenDran).map((p) => p.name)).toEqual(['Carla']);
  });

  it('zwei mögliche Termine sind zu wenig, und ohne Einteilungen ist niemand „selten dran“', () => {
    const zwei = rechne({
      antworten: antworten({ 5: { '2': ja, '3': ja, '4': ja }, 11: { '2': ja, '4': ja } }),
    });
    expect(zwei.personen.some((p) => p.seltenDran)).toBe(false);
    const alle4 = { '2': ja, '3': ja, '4': ja, '5': ja };
    const leer = {
      ...PLAN,
      gruppen: PLAN.gruppen.map((g) => ({
        ...g,
        zeilen: g.zeilen.map((z) => ({ ...z, zellen: z.zellen.map((c) => (c ? [] : null)) })),
      })),
    };
    const a = rechne({
      plan: leer,
      gruppen: leer.gruppen.filter((g) => g.gruppe?.id === 4),
      antworten: antworten({ 5: alle4, 11: alle4 }),
    });
    expect(a.personen.some((p) => p.seltenDran)).toBe(false);
  });

  it('am Anfang der Planung trägt nicht jeder das Schild: erst, wenn ein Einsatz zu erwarten wäre', () => {
    const nurTermin2 = {
      ...PLAN,
      gruppen: PLAN.gruppen.map((g) => ({
        ...g,
        zeilen: g.zeilen.map((z) => ({
          ...z,
          zellen: z.zellen.map((c, i) => (i === 1 ? c : c ? [] : null)),
        })),
      })),
    };
    const alle4 = { '2': ja, '3': ja, '4': ja, '5': ja };
    const a = rechne({
      plan: nurTermin2,
      gruppen: nurTermin2.gruppen.filter((g) => g.gruppe?.id === 4),
      antworten: antworten({ 5: alle4, 8: alle4, 11: alle4 }),
    });
    expect(a.personen.some((p) => p.seltenDran)).toBe(false);
  });
});

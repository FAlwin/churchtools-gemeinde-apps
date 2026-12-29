import { describe, expect, it } from 'vitest';
import { NACHWEIS_ART, NACHWEIS_LEITER_RECHTE, istNachweisArt } from '../anmeldung/nachweise';
import { LEITER_RECHTE } from '../organigramm/gruppenwechsel';
import {
  fehlendeRechte,
  GruppenartFehler,
  gruppenartAnlegen,
  gruppenartRollen,
  gruppenartSuchen,
  modulRechtAus,
  modulRechtHolen,
  rechteErgaenzen,
  jedesZiel,
  rechteErgaenzenAn,
  rechteLage,
  rechtTraegerAus,
  rechtTraegerLesen,
} from './gruppenart';
import {
  NACHWEIS_LEITER,
  TEAM_MITARBEITER,
  TYP_LEITER,
  TYP_MITARBEITER,
} from './rechteZeilen.testutil';
import { FalschesCt } from './gruppenart.testutil';

const POST_TYP = (ct: FalschesCt) => ct.aufrufe.filter((a) => a.pfad === '/group/grouptypes');

describe('gruppenartSuchen', () => {
  it('nimmt bei mehreren gleichen die kleinste Nummer und nennt den größten sortKey', async () => {
    const ct = new FalschesCt();
    ct.typen = [
      { id: 30, name: 'Nachweis', sortKey: 5 },
      { id: 12, name: ' nachweis ', sortKey: 100 },
      { id: 2, name: 'Dienst', sortKey: 7 },
    ];
    expect(await gruppenartSuchen(ct.port, istNachweisArt)).toEqual({ id: 12, sortKeyMax: 100 });
  });

  it('gibt es sie nicht: id null; keine Liste: wirft „unlesbar“ statt „gibt es nicht“', async () => {
    const ct = new FalschesCt();
    expect(await gruppenartSuchen(ct.port, istNachweisArt)).toEqual({ id: null, sortKeyMax: 0 });
    const kaputt = {
      holen: () => Promise.resolve({ fehler: true }),
      schicken: () => Promise.resolve({}),
    } as never;
    await expect(gruppenartSuchen(kaputt, istNachweisArt)).rejects.toMatchObject({
      art: 'unlesbar',
      was: 'Die Liste der Gruppentypen',
    });
  });
});

describe('gruppenartRollen', () => {
  it('Leiter und Teilnehmer des Typs; versteckte zählen nicht, Standard zuerst', async () => {
    const ct = new FalschesCt();
    ct.rollen = [
      { id: 1, groupTypeId: 9, isLeader: true },
      { id: 2, groupTypeId: 9, isLeader: true, isDefault: true },
      { id: 3, groupTypeId: 9, isLeader: false },
      { id: 4, groupTypeId: 8, isLeader: false },
    ];
    expect(await gruppenartRollen(ct.port, 9)).toEqual({ leiter: 2, teilnehmer: 3 });
    expect(await gruppenartRollen(ct.port, 7)).toEqual({ leiter: null, teilnehmer: null });
  });
});

describe('gruppenartAnlegen', () => {
  it('legt nur an, wenn es sie nicht gibt – mit dem Körper aus der Vorgabe', async () => {
    const ct = new FalschesCt();
    ct.typen = [{ id: 2, name: 'Dienst', sortKey: 7 }];
    const r = await gruppenartAnlegen(ct.port, NACHWEIS_ART, istNachweisArt);
    expect(r.typId).toBe(11);
    expect(POST_TYP(ct)).toHaveLength(1);
    expect(POST_TYP(ct)[0].json).toEqual({
      ...NACHWEIS_ART,
      postsEnabled: false,
      isLeaderNecessary: false,
      availableForNewPerson: false,
      permissionDepth: 0,
      sortKey: 8,
    });
    // Zweiter Lauf: nichts mehr geschrieben, dieselbe Art.
    const nochmal = await gruppenartAnlegen(ct.port, NACHWEIS_ART, istNachweisArt);
    expect(nochmal).toEqual(r);
    expect(POST_TYP(ct)).toHaveLength(1);
  });

  it('gibt es sie schon: kein POST, die vorhandene Nummer', async () => {
    const ct = new FalschesCt();
    ct.typen = [{ id: 11, name: 'Nachweis', sortKey: 100 }];
    ct.rollen = [
      { id: 53, groupTypeId: 11, isLeader: false, isDefault: true },
      { id: 56, groupTypeId: 11, isLeader: true },
    ];
    expect(await gruppenartAnlegen(ct.port, NACHWEIS_ART, istNachweisArt)).toEqual({
      typId: 11,
      leiter: 56,
      teilnehmer: 53,
    });
    expect(ct.aufrufe).toEqual([]);
  });

  it('fehlen die Rollen, ist das ein verständlicher Fehler', async () => {
    const ct = new FalschesCt();
    ct.typen = [{ id: 11, name: 'Nachweis', sortKey: 1 }];
    ct.rollen = [{ id: 53, groupTypeId: 11, isLeader: false }];
    const e = await gruppenartAnlegen(ct.port, NACHWEIS_ART, istNachweisArt).catch(
      (x: unknown) => x,
    );
    expect(e).toBeInstanceOf(GruppenartFehler);
    expect((e as Error).message).toBe(
      'Der Gruppentyp „Nachweis“ steht in ChurchTools, hat aber nicht beide Rollen (Leiter und Teilnehmer).',
    );
  });

  it('wird die Art nach dem POST nicht gefunden (200, aber nichts übernommen), wirft es', async () => {
    const ct = new FalschesCt();
    ct.ignoriere = ['POST /group/grouptypes'];
    await expect(gruppenartAnlegen(ct.port, NACHWEIS_ART, istNachweisArt)).rejects.toThrow(
      'Den Gruppentyp „Nachweis“ gibt es nicht.',
    );
  });
});

describe('fehlendeRechte', () => {
  it('Schlüssel ist authId + dataId; Zeilen ohne authId fallen weg', () => {
    const soll = [
      { authId: 1, dataId: 3, name: 'a' },
      { authId: 2, dataId: null, name: 'b' },
    ];
    expect(fehlendeRechte([], soll)).toEqual(soll);
    expect(fehlendeRechte([{ authId: 1, dataId: 4 }, { dataId: null }], soll)).toEqual(soll);
    expect(
      fehlendeRechte(
        [
          { authId: 1, dataId: 3 },
          { authId: 2, dataId: null, isInherited: false, type: 'grant' },
        ],
        soll,
      ),
    ).toEqual([]);
  });

  it('gegen die Erzeuger: Nachweis- und Wechsel-Rechte, nichts abgeschrieben', () => {
    const alle = (s: readonly { authId: number; dataId: number | null }[]) =>
      s.map(({ authId, dataId }) => ({ authId, dataId }));
    expect(fehlendeRechte(alle(NACHWEIS_LEITER_RECHTE), NACHWEIS_LEITER_RECHTE)).toEqual([]);
    expect(fehlendeRechte(alle(LEITER_RECHTE), LEITER_RECHTE)).toEqual([]);
    // Gruppeninfos/Mitglieder sehen (Stufe 1) haben beide; es fehlen die Feld-Rechte, die Folgeaufgaben, „Gruppenmitglieder
    // hinzufügen“ und – seit N5b (E71) – „Gruppenmitglieder entfernen“.
    expect(
      fehlendeRechte(alle(LEITER_RECHTE), NACHWEIS_LEITER_RECHTE).map((r) => r.authId),
    ).toEqual([10126, 10133, 10110, 10107, 10118]);
  });
});

/**
 * Der Baustein wird mit **einem** Recht geprüft – unabhängig davon, welche Rechte eine App verlangt (die Nachweis-Leiter
 * haben seit N5b sieben; das prüfen die Tests der Anmeldungen gegen `NACHWEIS_LEITER_RECHTE`).
 */
const EIN_RECHT = [{ authId: 10110, name: 'Follow-ups durchführen', dataId: null }] as const;

describe('rechteLage an echten Zeilen (Test-Instanz, 28.12.2026)', () => {
  const s = (authId: number, dataId: number | null = null, stufe?: true) => ({
    authId,
    dataId,
    stufe,
    name: `${authId}`,
  });
  const ANLEGEN = s(10115, 5);

  it('ein Recht nur für Untergruppen fehlt im Team selbst: Ein Leiter darf dort keine Anmeldung anlegen', () => {
    expect(TYP_LEITER).toContainEqual({
      authId: 10115,
      dataId: -1,
      isInherited: true,
      type: 'grant',
    });
    expect(rechteLage(TYP_LEITER, [ANLEGEN])).toEqual({ fehlt: [ANLEGEN], entzogen: [] });
    // Dieselbe Zeile für das Team selbst (so hat es die Rolle „Coach“): Dann ist es da.
    expect(rechteLage([{ authId: 10115, dataId: -1 }], [ANLEGEN]).fehlt).toEqual([]);
  });

  it('eine höhere Stufe für Untergruppen erfüllt keine im Team', () => {
    // An der Rolle stehen 10101 mit Stufe 2 (Team) und 3 (Untergruppen).
    expect(rechteLage(TYP_LEITER, [s(10101, 2, true)]).fehlt).toEqual([]);
    expect(rechteLage(TYP_LEITER, [s(10101, 3, true)]).fehlt).toHaveLength(1);
    expect(rechteLage(TEAM_MITARBEITER, [s(10107), s(10102, 1, true)]).fehlt).toHaveLength(2);
  });

  it('kein Fehlalarm: Was die Apps heute brauchen und im Team steht, bleibt „da“', () => {
    // Dienstplaner „Mitmachen“ über den Gruppentyp: Dienste sehen, Abwesenheiten sehen, Gruppeninfos ab Stufe 1.
    const team = [s(10301), s(10321), s(10102, 1, true)];
    expect(rechteLage(TYP_LEITER, team).fehlt).toEqual([]);
    expect(rechteLage(TYP_MITARBEITER, [team[0], team[2], s(10302)]).fehlt).toEqual([]);
    expect(rechteLage(NACHWEIS_LEITER, NACHWEIS_LEITER_RECHTE)).toEqual({
      fehlt: [],
      entzogen: [],
    });
  });

  it('entzogen ist nicht da – und etwas anderes als „fehlt“', () => {
    const zeilen = [
      { authId: 10301, dataId: null, type: 'revoke' },
      { authId: 10115, dataId: 5, type: 'revoke' },
    ];
    const soll = [s(10301), ANLEGEN, s(10115, 7)];
    expect(rechteLage(zeilen, soll)).toEqual({ fehlt: [soll[2]], entzogen: [soll[0], soll[1]] });
    expect(fehlendeRechte(zeilen, soll)).toEqual(soll);
    // Ein Entzug nur für die Untergruppen sagt nichts über das Team.
    const unten = [{ authId: 10301, dataId: null, isInherited: true, type: 'revoke' }];
    expect(rechteLage(unten, [soll[0]])).toEqual({ fehlt: [soll[0]], entzogen: [] });
  });

  it('die genaueste Zeile gilt: eine Auswahl vor „-- Alle --“, in beide Richtungen', () => {
    const z = (dataId: number, type: string) => ({ authId: 10115, dataId, type });
    expect(rechteLage([z(-1, 'grant'), z(5, 'revoke')], [ANLEGEN]).entzogen).toEqual([ANLEGEN]);
    expect(rechteLage([z(-1, 'revoke')], [ANLEGEN]).entzogen).toEqual([ANLEGEN]);
    expect(rechteLage([z(-1, 'revoke'), z(5, 'grant')], [ANLEGEN])).toEqual({
      fehlt: [],
      entzogen: [],
    });
  });

  it('Stufen: Ein Entzug auf irgendeiner Stufe zählt, außer eine genügende ist erteilt', () => {
    const soll = s(10101, 1, true);
    const zwei = { authId: 10101, dataId: 2, type: 'revoke' };
    expect(rechteLage([zwei], [soll]).entzogen).toEqual([soll]);
    expect(rechteLage([zwei, { authId: 10101, dataId: 3 }], [soll])).toEqual({
      fehlt: [],
      entzogen: [],
    });
  });
});

describe('Rechte für die Untergruppen (ER-6b)', () => {
  const unten = (authId: number, dataId: number | null = null, stufe?: true) => ({
    authId,
    dataId,
    stufe,
    untergruppen: true,
    name: `${authId}`,
  });

  it('nur Zeilen für Untergruppen zählen – was im Team selbst steht, wirkt dort nicht', () => {
    expect(rechteLage(TEAM_MITARBEITER, [unten(10107), unten(10102, 3, true)]).fehlt).toEqual([]);
    // Der Mitarbeiter vom Typ „Dienst“ sieht Gruppeninfos nur im Team.
    expect(rechteLage(TYP_MITARBEITER, [unten(10102, 1, true)]).fehlt).toHaveLength(1);
    expect(rechteLage(TEAM_MITARBEITER, [unten(10102, 4, true)]).fehlt).toHaveLength(1);
  });

  it('ein Entzug zählt nur auf seiner Seite', () => {
    const zeilen = [{ authId: 10107, dataId: null, isInherited: true, type: 'revoke' }];
    const team = { ...unten(10107), untergruppen: undefined };
    expect(rechteLage(zeilen, [unten(10107)]).entzogen).toHaveLength(1);
    expect(rechteLage(zeilen, [team])).toEqual({ fehlt: [team], entzogen: [] });
  });

  it('geschrieben mit `isInherited`, getrennt vom selben Recht im Team; ein Entzug bleibt stehen', async () => {
    const ct = new FalschesCt();
    ct.rechteAn.set('group_role:5', [
      { authId: 7, dataId: null, isInherited: true, type: 'revoke' },
      { authId: 8, dataId: null },
    ]);
    const soll = [
      { authId: 9, dataId: 3, name: 'a' },
      unten(9, 3),
      unten(9, 4),
      unten(8),
      unten(7),
    ];
    await expect(
      rechteErgaenzenAn(ct.port, { art: 'group_role', id: 5 }, soll, 'x'),
    ).rejects.toMatchObject({ art: 'entzogen' });
    expect(ct.aufrufe.map((x) => x.json)).toEqual([
      { authId: 9, dataId: [3] },
      { authId: 9, dataId: [3, 4], isInherited: true },
      { authId: 8, isInherited: true },
    ]);
    expect(ct.rechteAn.get('group_role:5')![0].type).toBe('revoke');
  });
});

describe('rechteErgaenzenAn und ein Entzug', () => {
  const soll = [
    { authId: 1, dataId: 3, name: 'a' },
    { authId: 2, dataId: null, name: 'b' },
  ];

  it('setzt das Übrige, überschreibt den Entzug nicht und meldet ihn mit Namen', async () => {
    const ct = new FalschesCt();
    ct.rechteAn.set('group_role:5', [{ authId: 1, dataId: 3, type: 'revoke' }]);
    const e = await rechteErgaenzenAn(
      ct.port,
      { art: 'group_role', id: 5 },
      soll,
      'der Rolle „Team“',
    ).catch((x: unknown) => x);
    expect(e).toMatchObject({
      art: 'entzogen',
      message:
        'Die Rechte der Rolle „Team“: In ChurchTools steht „a“ als entzogen. Die App überschreibt das nicht. Soll es doch gelten, ändere es in ChurchTools in der Rechteverwaltung.',
    });
    expect(ct.rechteAn.get('group_role:5')).toEqual([
      { authId: 1, dataId: 3, type: 'revoke' },
      { authId: 2, dataId: null },
    ]);
  });

  it('steht es nur für die Untergruppen da, kommt die Zeile für das Team dazu; die andere bleibt', async () => {
    const ct = new FalschesCt();
    ct.rechte.set(5, [{ authId: 2, dataId: null, isInherited: true }]);
    await rechteErgaenzen(ct.port, 5, [soll[1]]);
    expect(ct.rechte.get(5)).toEqual([
      { authId: 2, dataId: null, isInherited: true },
      { authId: 2, dataId: null },
    ]);
  });

  it('jedesZiel: Ein Entzug hält die übrigen nicht auf, ein anderer Fehler schon', async () => {
    const getan: number[] = [];
    const lauf = (fehler: Error) =>
      jedesZiel([1, 2, 3], (z) => {
        if (z === 2) return Promise.reject(fehler);
        getan.push(z);
        return Promise.resolve();
      });
    await expect(lauf(new GruppenartFehler('entzogen', 'E', 'x'))).rejects.toThrow('E');
    expect(getan).toEqual([1, 3]);
    await expect(lauf(new Error('503'))).rejects.toThrow('503');
    expect(getan).toEqual([1, 3, 1]);
  });
});

describe('rechteErgaenzen', () => {
  it('fehlt das Recht: PUT mit authId (ohne dataId bei null), danach nachgelesen', async () => {
    const ct = new FalschesCt();
    await rechteErgaenzen(ct.port, 56, EIN_RECHT);
    expect(ct.schreibende('PUT')).toEqual([
      { methode: 'PUT', pfad: '/permissions/group_type_role/56', json: { authId: 10110 } },
    ]);
    expect(fehlendeRechte(ct.rechte.get(56) ?? [], EIN_RECHT)).toEqual([]);
  });

  it('mit dataId: als Liste geschickt', async () => {
    const ct = new FalschesCt();
    await rechteErgaenzen(ct.port, 5, [{ authId: 1, dataId: 3, name: 'a' }]);
    expect(ct.schreibende('PUT')[0].json).toEqual({ authId: 1, dataId: [3] });
  });

  it.each([
    ['status', 1],
    ['group_role', 1],
    // Dort ist nicht gemessen, dass eine Liste ergänzt.
    ['group_type_role', 2],
    ['person', 2],
  ] as const)(
    'dasselbe Recht für zwei Ablagen an %s: %i Aufruf(e), beide da',
    async (art, zahl) => {
      const ct = new FalschesCt();
      const soll = [
        { authId: 1, dataId: 3, name: 'a' },
        { authId: 2, dataId: null, name: 'b' },
        { authId: 1, dataId: 4, name: 'c' },
      ];
      await rechteErgaenzenAn(ct.port, { art, id: 5 }, soll, 'x');
      expect(ct.schreibende('PUT')).toHaveLength(zahl + 1);
      const da = art === 'group_type_role' ? ct.rechte.get(5) : ct.rechteAn.get(`${art}:5`);
      expect(fehlendeRechte(da ?? [], soll)).toEqual([]);
    },
  );

  it('ist alles da: kein PUT; fremde Rechte bleiben, nichts wird entzogen', async () => {
    const ct = new FalschesCt();
    ct.rechte.set(56, [
      { authId: 10110, dataId: null },
      { authId: 777, dataId: 2 },
    ]);
    await rechteErgaenzen(ct.port, 56, EIN_RECHT);
    expect(ct.aufrufe).toEqual([]);
    expect(ct.rechte.get(56)).toHaveLength(2);
    // Auch beim Ergänzen: das Fremde steht danach noch da, es gibt nur PUT.
    ct.rechte.set(57, [{ authId: 777, dataId: 2 }]);
    await rechteErgaenzen(ct.port, 57, EIN_RECHT);
    expect(ct.rechte.get(57)).toEqual([
      { authId: 777, dataId: 2 },
      { authId: 10110, dataId: null },
    ]);
    expect(ct.aufrufe.every((a) => a.methode === 'PUT')).toBe(true);
  });

  it('PUT wird geschluckt (200, nichts übernommen): Fehler mit dem Namen des Rechts', async () => {
    const ct = new FalschesCt();
    ct.ignoriere = ['PUT /permissions'];
    const e = await rechteErgaenzen(ct.port, 56, EIN_RECHT).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(GruppenartFehler);
    expect(e).toMatchObject({ art: 'nichtUebernommen', was: '„Follow-ups durchführen“' });
    expect((e as Error).message).toBe(
      'ChurchTools hat „Follow-ups durchführen“ nicht übernommen. Bitte noch einmal versuchen.',
    );
  });
});

describe('modulRechtAus / modulRechtHolen', () => {
  const def = (authId: number) => ({
    modules: [
      { key: 'churchcore', permissions: [{ authId: 1, key: 'view' }] },
      { key: 'anmeldungen', permissions: [{ authId, key: 'view' }] },
    ],
  });

  it('sucht per Modul- und Recht-Schlüssel – die Nummer ist je Instanz anders', () => {
    expect(modulRechtAus(def(2020), 'anmeldungen', 'view')).toBe(2020);
    expect(modulRechtAus(def(77), 'anmeldungen', 'view')).toBe(77);
  });

  it('Modul fehlt, Recht fehlt, Antwort ohne Gestalt: null', () => {
    expect(modulRechtAus(def(2020), 'dienstplan', 'view')).toBeNull();
    expect(modulRechtAus(def(2020), 'anmeldungen', 'edit')).toBeNull();
    expect(modulRechtAus(null, 'anmeldungen', 'view')).toBeNull();
    expect(modulRechtAus({ modules: 'x' }, 'anmeldungen', 'view')).toBeNull();
  });

  it('modulRechtHolen: liefert ein SollRecht ohne Einschränkung; nicht gefunden = klarer Fehler „anders“', async () => {
    const ct = new FalschesCt();
    ct.definitionen = def(2020);
    expect(await modulRechtHolen(ct.port, 'anmeldungen', 'view', 'Anmeldungen sehen')).toEqual({
      authId: 2020,
      name: 'Anmeldungen sehen',
      dataId: null,
    });
    ct.definitionen = { modules: [] };
    await expect(
      modulRechtHolen(ct.port, 'anmeldungen', 'view', 'Anmeldungen sehen'),
    ).rejects.toMatchObject({
      art: 'anders',
      message: expect.stringContaining('Anmeldungen sehen'),
    });
  });

  it('modulRechtHolen: Antwort keine Gestalt = „unlesbar“ (vorübergehend), nicht „gibt es nicht“', async () => {
    const kaputt = {
      holen: () => Promise.resolve(null),
      schicken: () => Promise.resolve({}),
    } as never;
    await expect(modulRechtHolen(kaputt, 'anmeldungen', 'view', 'x')).rejects.toMatchObject({
      art: 'unlesbar',
    });
  });
});

describe('rechteErgaenzenAn (N3a): dieselbe Mechanik für Status, Gruppenrolle und Person', () => {
  it('schreibt und liest am Pfad des Ziels nach – je Art', async () => {
    for (const art of ['status', 'group_role', 'person'] as const) {
      const ct = new FalschesCt();
      await rechteErgaenzenAn(
        ct.port,
        { art, id: 4 },
        [{ authId: 2021, dataId: 9, name: 'x' }],
        'y',
      );
      expect(ct.schreibende('PUT')).toEqual([
        { methode: 'PUT', pfad: `/permissions/${art}/4`, json: { authId: 2021, dataId: [9] } },
      ]);
      expect(ct.rechteAn.get(`${art}:4`)).toEqual([{ authId: 2021, dataId: 9 }]);
    }
  });

  it('geschluckt: nichtUebernommen; vorhandenes am Ziel: kein PUT', async () => {
    const ct = new FalschesCt();
    ct.ignoriere = ['PUT /permissions'];
    const e = await rechteErgaenzenAn(
      ct.port,
      { art: 'person', id: 1 },
      [{ authId: 2025, dataId: 9, name: 'Daten sehen' }],
      'der Person 1',
    ).catch((x: unknown) => x);
    expect(e).toMatchObject({ art: 'nichtUebernommen', was: '„Daten sehen“' });
    const ct2 = new FalschesCt();
    ct2.rechteAn.set('person:1', [{ authId: 2025, dataId: 9 }]);
    await rechteErgaenzenAn(
      ct2.port,
      { art: 'person', id: 1 },
      [{ authId: 2025, dataId: 9, name: 'a' }],
      'b',
    );
    expect(ct2.aufrufe).toEqual([]);
  });
});

describe('rechtTraegerAus / rechtTraegerLesen (assignment-summary)', () => {
  const summary = (assignments: Record<string, unknown>) => ({
    authId: 2020,
    dataId: null,
    effectivePersonCount: 3,
    assignments: { statuses: [], groupTypes: [], groups: [], persons: [], ...assignments },
  });

  it('alle vier Quellen als Ziel – je Rolle eines, doppelte einmal', () => {
    expect(
      rechtTraegerAus(
        summary({
          statuses: [{ statusId: 2, personCount: 5 }],
          groupTypes: [{ groupTypeId: 11, groupTypeRoleIds: [56, 57], personCount: 2 }],
          groups: [
            { groupId: 17, groupRoleIds: [91], personCount: 1 },
            { groupId: 18, groupRoleIds: [91], personCount: 1 },
          ],
          persons: [{ personId: 1 }],
        }),
      ),
    ).toEqual([
      { art: 'status', id: 2 },
      { art: 'group_type_role', id: 56 },
      { art: 'group_type_role', id: 57 },
      { art: 'group_role', id: 91 },
      { art: 'person', id: 1 },
    ]);
  });

  it('niemand: leere Liste; unbekannte Gestalt: null (nicht „niemand“)', () => {
    expect(rechtTraegerAus(summary({}))).toEqual([]);
    expect(rechtTraegerAus({ authId: 2020 })).toBeNull();
    expect(rechtTraegerAus(summary({ persons: null }))).toBeNull();
    expect(rechtTraegerAus(null)).toBeNull();
  });

  it('Lesen: unbekannte Gestalt wirft „unlesbar“', async () => {
    const ct = new FalschesCt();
    ct.summaryKaputt = true;
    await expect(rechtTraegerLesen(ct.port, 2020)).rejects.toMatchObject({ art: 'unlesbar' });
    ct.summaryKaputt = false;
    ct.rechteAn.set('person:1', [{ authId: 2020, dataId: null }]);
    expect(await rechtTraegerLesen(ct.port, 2020)).toEqual([{ art: 'person', id: 1 }]);
  });
});

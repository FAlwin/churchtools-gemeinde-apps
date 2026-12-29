import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bleibtFuerMenschen,
  einrichtungAusfuehren,
  einrichtungPruefen,
  gesamtStand,
  istBehebbar,
  punktZeilen,
  weitereTraeger,
  type EigenerPunkt,
  type FremdesRecht,
  type Punkt,
  type RechtePunkt,
} from './einrichtung';
import { GruppenartFehler } from './gruppenart';
import { ANMELDUNGEN_RECHTE, FalschesCt } from './gruppenart.testutil';

/** Der Kern gegen das nachgebaute ChurchTools (Modul 13 „anmeldungen“, Rechte 2020–2028). */
const MODUL = 13;
const ABLAGE = { kuerzel: 'daten', name: 'App: Daten', beschreibung: 'Was die App speichert.' };
const ZWEITE = { kuerzel: 'mehr', name: 'App: Mehr', beschreibung: 'Noch etwas.' };
const VERWEIGERT = 'Anlegen darf nur die Verwaltung.';

const ablagePunkt = (k: typeof ABLAGE): Punkt => ({
  art: 'ablage',
  id: `ablage:${k.kuerzel}`,
  titel: `Ablage „${k.name}“`,
  kategorie: k,
});
const rechtePunkt: Punkt = {
  art: 'rechte',
  id: 'status:3',
  titel: 'Rechte für Status „Mitglied“',
  ziel: { art: 'status', id: 3 },
  rechte: [
    { recht: 'modulSehen', kategorie: null },
    { recht: 'kategorieSehen', kategorie: 'daten' },
    { recht: 'datenSehen', kategorie: 'daten' },
  ],
};
const PUNKTE = [ablagePunkt(ABLAGE), rechtePunkt];

let ct: FalschesCt;
const pruefen = (punkte = PUNKTE, weggelassen: string[] = []) =>
  einrichtungPruefen(ct.port, ct.modulPort, MODUL, punkte, weggelassen);
const los = (punkte = PUNKTE, a: Partial<Parameters<typeof einrichtungAusfuehren>[4]> = {}) =>
  einrichtungAusfuehren(ct.port, ct.modulPort, MODUL, punkte, { verweigert: VERWEIGERT, ...a });
const staende = async (punkte = PUNKTE) => (await pruefen(punkte)).map((b) => b.stand.art);
/** ChurchTools nennt bei den Rechten eine Ablage, die in der Liste nicht steht. */
const versteckeEine = () => {
  ct.definitionen = {
    modules: [
      {
        key: 'anmeldungen',
        permissions: ANMELDUNGEN_RECHTE.map((r) => ({
          ...r,
          selections: [
            { dataId: -1, kind: 'all' },
            { dataId: 777, kind: 'value', name: 'Fremd-Ablage' },
          ],
        })),
      },
    ],
  };
};
/** Lesen von `pfad` scheitert wie bei einem Aussetzer. */
const stoere = (pfad: string) => {
  const echt = ct.holen;
  ct.holen = <T>(q: string) =>
    q === pfad ? Promise.reject(Object.assign(new Error('503'), { status: 503 })) : echt<T>(q);
};

beforeEach(() => {
  ct = new FalschesCt();
});

describe('einrichtungAusfuehren', () => {
  it('erst die Ablage, dann die Rechte mit IHRER Nummer – danach stimmt alles, nachgelesen', async () => {
    expect(await staende()).toEqual(['fehlt', 'fehlt']);
    const fertig: string[] = [];
    // Absichtlich verkehrt herum gereicht: Die Reihenfolge ist Sache des Kerns.
    await los([rechtePunkt, ablagePunkt(ABLAGE)], { onFertig: (id) => fertig.push(id) });
    expect(fertig).toEqual(['ablage:daten', 'status:3']);
    const id = ct.kategorien[0].id;
    expect(ct.rechteAn.get('status:3')).toEqual([
      { authId: 2020, dataId: null },
      { authId: 2021, dataId: id },
      { authId: 2025, dataId: id },
    ]);
    expect(await staende()).toEqual(['ok', 'ok']);
  });

  it('ein zweiter Lauf schreibt nichts', async () => {
    await los();
    ct.aufrufe = [];
    await los();
    expect(ct.aufrufe).toEqual([]);
  });

  it('ergänzt nur und entzieht nie; „-- Alle --“ zählt als vorhanden', async () => {
    ct.rechteAn.set('status:3', [
      { authId: 2025, dataId: -1 },
      { authId: 2027, dataId: 55 },
    ]);
    await los();
    expect(ct.schreibende('PUT').map((a) => (a.json as { authId: number }).authId)).toEqual([
      2020, 2021,
    ]);
    expect(ct.schreibende('DELETE')).toEqual([]);
    expect(ct.rechteAn.get('status:3')).toContainEqual({ authId: 2027, dataId: 55 });
  });

  it('Ablage nicht dabei und nicht da: keine Rechte – ChurchTools nähme sie sogar an', async () => {
    await expect(los([rechtePunkt])).rejects.toThrow('nicht zu finden');
    expect(ct.aufrufe).toEqual([]);
  });

  it('204 ohne Wirkung ist kein Erfolg', async () => {
    ct.ignoriere = ['PUT /permissions/status'];
    const fertig: string[] = [];
    await expect(los(PUNKTE, { onFertig: (id) => fertig.push(id) })).rejects.toMatchObject({
      art: 'nichtUebernommen',
    });
    expect(fertig).toEqual(['ablage:daten']);
  });

  it('Abbruch mittendrin: Wiederholen macht am offenen Punkt weiter, ohne etwas doppelt anzulegen', async () => {
    ct.ignoriere = ['PUT /permissions/status'];
    await expect(los()).rejects.toThrow();
    ct.ignoriere = [];
    await los();
    expect(ct.kategorien).toHaveLength(1);
    expect(await staende()).toEqual(['ok', 'ok']);
  });

  it('Lesefehler: nichts geschrieben', async () => {
    stoere(`/custommodules/${MODUL}/customdatacategories`);
    await expect(los()).rejects.toThrow('503');
    expect(ct.aufrufe).toEqual([]);
  });

  it('versteckte Ablage: keine zweite anlegen, nichts geschrieben', async () => {
    versteckeEine();
    await expect(los()).rejects.toThrow('nicht prüfen');
    expect(ct.aufrufe).toEqual([]);
  });

  it('eine versteckte Ablage, die nicht zu dieser Einrichtung gehört (`fremd`), hält nichts auf', async () => {
    versteckeEine();
    const fremd = (name: string) => name.startsWith('Fremd-');
    const befunde = await einrichtungPruefen(ct.port, ct.modulPort, MODUL, PUNKTE, [], fremd);
    expect(befunde.map((b) => b.stand.art)).toEqual(['fehlt', 'fehlt']);
    await los(PUNKTE, { fremd });
    expect(ct.kategorien).toHaveLength(1);
  });

  it('`vonHand`: zählt als offen, wird beim Durchführen aber nie angefasst', async () => {
    let getan = false;
    const hand: Punkt = {
      art: 'eigen',
      id: 'hand',
      titel: 'Beim Anbieter eintragen',
      zeilen: [],
      vonHand: true,
      stimmt: () => Promise.resolve(false),
      tun: () => {
        getan = true;
        return Promise.resolve();
      },
    };
    expect(gesamtStand(await pruefen([hand]))).toEqual({ art: 'offen', zahl: 1 });
    await los([hand]);
    expect(getan).toBe(false);
  });

  it('`nachAblagen` läuft nach den Ablagen und vor den Rechten; scheitert es, gibt es keine Rechte', async () => {
    const gesehen: number[] = [];
    await los(PUNKTE, {
      nachAblagen: () => {
        gesehen.push(ct.kategorien.length, ct.schreibende('PUT').length);
        return Promise.resolve();
      },
    });
    expect(gesehen).toEqual([1, 0]);
    ct = new FalschesCt();
    await expect(
      los(PUNKTE, { nachAblagen: () => Promise.reject(new Error('voll')) }),
    ).rejects.toThrow('voll');
    expect(ct.schreibende('PUT')).toEqual([]);
  });

  it('eigener Punkt: nur tun, wenn es nicht stimmt – und danach nachsehen', async () => {
    let wert = 0;
    let taten = 0;
    const eigen = (wirkt: boolean): Punkt => ({
      art: 'eigen',
      id: 'kalender',
      titel: 'Kalender „Gottesdienste“',
      zeilen: ['Steht danach in den Einstellungen'],
      stimmt: () => Promise.resolve(wert === 1),
      tun: () => {
        taten++;
        if (wirkt) wert = 1;
        return Promise.resolve();
      },
    });
    await expect(los([eigen(false)])).rejects.toThrow('nicht übernommen');
    await los([eigen(true)]);
    await los([eigen(true)]);
    expect(taten).toBe(2);
  });
});

describe('einrichtungPruefen', () => {
  it('nennt genau das Recht, das fehlt, und schreibt nichts', async () => {
    await los();
    const l = ct.rechteAn.get('status:3')!;
    ct.rechteAn.set(
      'status:3',
      l.filter((r) => r.authId !== 2025),
    );
    ct.aufrufe = [];
    const [, b] = await pruefen();
    expect(b.stand).toEqual({
      art: 'fehlt',
      rechte: [{ recht: 'datenSehen', kategorie: 'daten' }],
    });
    expect(ct.aufrufe).toEqual([]);
  });

  it('ein Ziel nicht lesbar: nur dieser Punkt ist „nicht prüfbar“, nie „fehlt“', async () => {
    await los();
    stoere('/permissions/status/3');
    expect(await staende()).toEqual(['ok', 'nichtPruefbar']);
  });

  it('Lage nicht lesbar: wirft, statt alles als fehlend zu melden', async () => {
    stoere('/permissions/definitions');
    await expect(pruefen()).rejects.toThrow('503');
    ct = new FalschesCt();
    ct.definitionen = { modules: [] };
    await expect(pruefen()).rejects.toMatchObject({ art: 'unlesbar' });
  });

  it('versteckte Ablage: „nicht prüfbar“ – was nachweislich fehlt, wird trotzdem gemeldet', async () => {
    versteckeEine();
    ct.rechteAn.set('status:3', [{ authId: 2020, dataId: null }]);
    expect((await pruefen()).map((b) => b.stand)).toEqual([
      { art: 'nichtPruefbar', versteckt: true },
      { art: 'nichtPruefbar', versteckt: true },
    ]);
    ct.rechteAn.set('status:3', []);
    const [, b] = await pruefen();
    expect(b.stand).toEqual({
      art: 'fehlt',
      rechte: [{ recht: 'modulSehen', kategorie: null }],
    });
  });

  it('bewusst weggelassen zählt nicht als offen – aber nur, solange es fehlt', async () => {
    await los([ablagePunkt(ABLAGE)]);
    let b = await pruefen(PUNKTE, ['status:3']);
    expect(b.map((x) => x.stand.art)).toEqual(['ok', 'weggelassen']);
    expect(gesamtStand(b)).toEqual({ art: 'ok' });
    await los();
    b = await pruefen(PUNKTE, ['status:3']);
    expect(b[1].stand.art).toBe('ok');
  });
});

describe('Rechte, die am Gruppentyp stehen', () => {
  const GRUPPE = 7;
  const TYP_ROLLE = 15;
  const rolle: Punkt = {
    ...rechtePunkt,
    ziel: { art: 'group_role', id: 71 },
    gruppe: GRUPPE,
  };
  const punkte = [ablagePunkt(ABLAGE), rolle];
  /** Ablage da; am Gruppentyp stehen die ersten `zahl` der drei Rechte, an der Gruppenrolle nichts. */
  const amTyp = async (zahl: number) => {
    await los([ablagePunkt(ABLAGE)]);
    const id = ct.kategorien[0].id;
    ct.rechte.set(
      TYP_ROLLE,
      [
        { authId: 2020, dataId: null },
        { authId: 2021, dataId: id },
        { authId: 2025, dataId: -1 },
      ].slice(0, zahl),
    );
    ct.aufrufe = [];
  };
  beforeEach(() => {
    ct.gruppenRollen.set(GRUPPE, [
      { id: 70, groupTypeRoleId: 99 },
      { id: 71, groupTypeRoleId: TYP_ROLLE },
    ]);
  });

  it('zählen als vorhanden: nichts fehlt, und ein Lauf schreibt nichts', async () => {
    await amTyp(3);
    expect(await staende(punkte)).toEqual(['ok', 'ok']);
    await los(punkte);
    expect(ct.aufrufe).toEqual([]);
  });

  it('teils dort: gemeldet und gesetzt wird nur der Rest, und nur an der Gruppenrolle', async () => {
    await amTyp(2);
    const [, b] = await pruefen(punkte);
    expect(b.stand).toEqual({
      art: 'fehlt',
      rechte: [{ recht: 'datenSehen', kategorie: 'daten' }],
    });
    await los(punkte);
    expect(ct.aufrufe.map((a) => [a.pfad, (a.json as { authId: number }).authId])).toEqual([
      ['/permissions/group_role/71', 2025],
    ]);
    expect(await staende(punkte)).toEqual(['ok', 'ok']);
  });

  it('am Gruppentyp nur für die Untergruppen: fehlt im Team und wird gesetzt', async () => {
    await amTyp(3);
    ct.rechte.get(TYP_ROLLE)![2].isInherited = true;
    const [, b] = await pruefen(punkte);
    expect(b.stand).toEqual({
      art: 'fehlt',
      rechte: [{ recht: 'datenSehen', kategorie: 'daten' }],
    });
    await los(punkte);
    expect(ct.aufrufe.map((a) => a.pfad)).toEqual(['/permissions/group_role/71']);
    expect(await staende(punkte)).toEqual(['ok', 'ok']);
  });

  it('an der Gruppenrolle entzogen: gemeldet, auch wenn der Typ es gibt – der Lauf setzt den Rest und lässt es stehen', async () => {
    await amTyp(1);
    ct.rechteAn.set('group_role:71', [{ authId: 2020, dataId: null, type: 'revoke' }]);
    const entzogen = [{ recht: 'modulSehen', kategorie: null }];
    let [, b] = await pruefen(punkte);
    expect(b.stand).toMatchObject({ art: 'fehlt', entzogen });
    expect(b.stand.art === 'fehlt' && b.stand.rechte).toHaveLength(2);
    expect(istBehebbar(b)).toBe(true);
    await los(punkte);
    expect(ct.rechteAn.get('group_role:71')).toContainEqual({
      authId: 2020,
      dataId: null,
      type: 'revoke',
    });
    [, b] = await pruefen(punkte, ['status:3']);
    // Jetzt ist nur noch Entzogenes offen: zählt, lässt sich aber nicht beheben.
    expect(b.stand).toEqual({ art: 'fehlt', rechte: [], entzogen });
    expect(istBehebbar(b)).toBe(false);
    expect(gesamtStand([b])).toEqual({ art: 'offen', zahl: 1 });
    ct.aufrufe = [];
    await los(punkte);
    expect(ct.aufrufe).toEqual([]);
  });

  it.each([
    ['die Gruppenrolle', '/permissions/group_role/71'],
    ['die Rolle am Gruppentyp', `/permissions/group_type_role/${TYP_ROLLE}`],
    ['die Rollen der Gruppe', `/groups/${GRUPPE}/roles`],
  ])('%s nicht lesbar: „nicht prüfbar“, nichts geschrieben', async (_was, pfad) => {
    await amTyp(0);
    stoere(pfad);
    expect(await staende(punkte)).toEqual(['ok', 'nichtPruefbar']);
    await expect(los(punkte)).rejects.toThrow('503');
    expect(ct.aufrufe).toEqual([]);
  });

  it('Gruppe unbekannt oder Rolle nicht in ihr: „nicht prüfbar“, nie „fehlt“', async () => {
    await amTyp(0);
    expect(await staende([{ ...rolle, gruppe: undefined }])).toEqual(['nichtPruefbar']);
    expect(await staende([{ ...rolle, gruppe: 8 }])).toEqual(['nichtPruefbar']);
    await expect(los([{ ...rolle, gruppe: 8 }])).rejects.toMatchObject({
      art: 'unlesbar',
    });
    expect(ct.aufrufe).toEqual([]);
  });

  it('ein Prüflauf liest Gruppe und Gruppentyp nur einmal, der nächste wieder frisch', async () => {
    await amTyp(0);
    const gelesen: string[] = [];
    const echt = ct.holen;
    ct.holen = <T>(q: string) => {
      gelesen.push(q);
      return echt<T>(q);
    };
    await pruefen([rolle, { ...rolle, id: 'zweiter' }]);
    const typ = () => gelesen.filter((q) => q.includes('group_type_role') || q.includes('/roles'));
    expect(typ()).toHaveLength(2);
    await pruefen([rolle]);
    expect(typ()).toHaveLength(4);
  });
});

describe('Rechte für Untergruppen, über den Gruppentyp', () => {
  const unten: FremdesRecht = {
    modul: 'churchdb',
    schluessel: '+add person',
    text: 'Gruppenmitglieder hinzufügen',
    dataId: null,
    gruppenrecht: true,
    untergruppen: true,
  };
  const rolle: RechtePunkt = {
    art: 'rechte',
    id: 'r',
    titel: 'Rolle',
    ziel: { art: 'group_role', id: 71 },
    gruppe: 7,
    rechte: [unten],
  };
  beforeEach(() => {
    ct.gruppenrechte = {
      modules: [{ key: 'churchdb', permissions: [{ authId: 10107, key: '+add person' }] }],
    };
    ct.gruppenRollen.set(7, [{ id: 71, groupTypeRoleId: 16 }]);
    ct.rollen = [{ id: 16, groupTypeId: 2, isLeader: true }];
    ct.rechte.set(16, [{ authId: 10107, dataId: null, isInherited: true }]);
  });
  const typ = (permissionDepth?: number) => {
    ct.typen = [{ id: 2, name: 'Dienst', sortKey: 1, permissionDepth }];
  };

  it.each([
    [1, 'ok'],
    [999, 'ok'],
    [0, 'fehlt'],
    [undefined, 'nichtPruefbar'],
  ])('reicht der Typ %s Ebenen weit: %s', async (tiefe, stand) => {
    typ(tiefe);
    expect(await staende([rolle])).toEqual([stand]);
  });

  it('steht es am Typ nur für das Team, fehlt es; gesetzt wird an der Gruppenrolle für Untergruppen', async () => {
    typ(1);
    ct.rechte.set(16, [{ authId: 10107, dataId: null }]);
    expect(await staende([rolle])).toEqual(['fehlt']);
    await los([rolle]);
    expect(ct.aufrufe).toEqual([
      {
        methode: 'PUT',
        pfad: '/permissions/group_role/71',
        json: { authId: 10107, isInherited: true },
      },
    ]);
    expect(await staende([rolle])).toEqual(['ok']);
  });

  it('was ein eigener Punkt im Lauf ändert, sehen die Punkte danach frisch', async () => {
    typ(0);
    const zweite: Punkt = {
      ...rolle,
      id: 'r2',
      ziel: { art: 'group_role', id: 72 },
      zuletzt: true,
    };
    ct.gruppenRollen.get(7)!.push({ id: 72, groupTypeRoleId: 16 });
    const eigen: Punkt = {
      art: 'eigen',
      id: 'e',
      titel: 'E',
      zeilen: [],
      stimmt: () => Promise.resolve(ct.typen[0].permissionDepth === 1),
      tun: () => {
        typ(1);
        return Promise.resolve();
      },
    };
    await los([rolle, eigen, zweite]);
    // Für die zweite Rolle reicht jetzt der Gruppentyp.
    expect(ct.aufrufe.map((a) => a.pfad)).toEqual(['/permissions/group_role/71']);
  });

  it('`untenVomTyp` sagt einem eigenen Punkt, ob der Typ schon alles gibt', async () => {
    const eigen: Punkt = {
      art: 'eigen',
      id: 'e',
      titel: 'E',
      zeilen: [],
      stimmt: () => Promise.resolve(false),
      entfaellt: (b) => b.untenVomTyp(rolle),
      tun: () => Promise.resolve(),
    };
    typ(1);
    expect(await staende([eigen])).toEqual(['ok']);
    typ(0);
    expect(await staende([eigen])).toEqual(['fehlt']);
  });
});

describe('Auswahl, die es erst im Lauf gibt', () => {
  let typId: number | null;
  const recht: FremdesRecht = {
    modul: 'anmeldungen',
    schluessel: 'edit custom category',
    text: 'Für den neuen Typ',
    dataId: null,
    auswahl: { lesen: () => Promise.resolve(typId), fehlt: 'Den Typ gibt es nicht.' },
  };
  const spaet: Punkt = { ...rechtePunkt, id: 'spaet', rechte: [recht], zuletzt: true };
  const typAnlegen: Punkt = {
    art: 'eigen',
    id: 'typ',
    titel: 'Typ',
    zeilen: [],
    stimmt: () => Promise.resolve(typId !== null),
    tun: () => {
      typId = 5;
      return Promise.resolve();
    },
  };
  beforeEach(() => {
    typId = null;
  });

  it('fehlt sie, fehlt das Recht (auch bei versteckten Ablagen); im Lauf kommt der Punkt zuletzt', async () => {
    versteckeEine();
    expect((await pruefen([spaet]))[0].stand).toEqual({ art: 'fehlt', rechte: [recht] });
    const fertig: string[] = [];
    await los([spaet, typAnlegen], { onFertig: (id) => fertig.push(id) });
    expect(fertig).toEqual(['typ', 'spaet']);
    expect(ct.rechteAn.get('status:3')).toEqual([{ authId: 2023, dataId: 5 }]);
    expect(await staende([spaet, typAnlegen])).toEqual(['ok', 'ok']);
  });

  it('gibt es sie im Lauf immer noch nicht: klarer Fehler, nie ein Recht ohne Auswahl', async () => {
    await expect(los([spaet])).rejects.toThrow('Den Typ gibt es nicht.');
    expect(ct.aufrufe).toEqual([]);
  });
});

describe('Folgen und was für Menschen bleibt', () => {
  const eigen = (a: Partial<EigenerPunkt>): Punkt => ({
    art: 'eigen',
    id: 'e',
    titel: 'E',
    zeilen: [],
    stimmt: () => Promise.resolve(false),
    tun: () => Promise.resolve(),
    ...a,
  });
  it('Folgen stehen am Befund, auch wenn der Punkt weggelassen war – nicht, wenn alles stimmt', async () => {
    const folgen = vi.fn(() => Promise.resolve(['Weckt etwas']));
    expect((await pruefen([eigen({ folgen })]))[0].stand).toMatchObject({
      art: 'fehlt',
      folgen: ['Weckt etwas'],
    });
    expect((await pruefen([eigen({ folgen })], ['e']))[0].stand).toEqual({
      art: 'weggelassen',
      folgen: ['Weckt etwas'],
    });
    folgen.mockClear();
    await pruefen([eigen({ folgen, stimmt: () => Promise.resolve(true) })]);
    expect(folgen).not.toHaveBeenCalled();
  });
  it('Folgen nicht lesbar: Der Punkt ist „nicht prüfbar“ und wird nicht angeboten', async () => {
    const folgen = () => Promise.reject(new Error('503'));
    expect(await staende([eigen({ folgen })])).toEqual(['nichtPruefbar']);
  });
  it('`unklarVonHand` scheitert im Lauf: Der Rest läuft weiter – bei einer Störung aber nicht', async () => {
    const lauf = async (fehler: Error | null, unklarVonHand?: true) => {
      const fertig: string[] = [];
      const tun = () => (fehler ? Promise.reject(fehler) : Promise.resolve());
      const danach = eigen({ id: 'danach', stimmt: () => Promise.resolve(true) });
      const e: unknown = await los([eigen({ unklarVonHand, tun }), danach], {
        onFertig: (id) => fertig.push(id),
      }).catch((x: unknown) => x);
      return { fertig, gescheitert: e instanceof Error };
    };
    const absage = new GruppenartFehler('unlesbar', 'nein', '');
    const weiter = { fertig: ['danach'], gescheitert: false };
    const halt = { fertig: [], gescheitert: true };
    expect(await lauf(absage, true)).toEqual(weiter);
    // „Ja“ gesagt, aber nichts geändert.
    expect(await lauf(null, true)).toEqual(weiter);
    expect(await lauf(new Error('503'), true)).toEqual(halt);
    expect(await lauf(absage)).toEqual(halt);
  });
  it('`unklarVonHand`: nur unprüfbar bleibt es für Menschen, sonst macht es die App', () => {
    const p = eigen({ unklarVonHand: true });
    expect(bleibtFuerMenschen({ punkt: p, stand: { art: 'nichtPruefbar' } })).toBe(true);
    expect(bleibtFuerMenschen({ punkt: p, stand: { art: 'fehlt', rechte: [] } })).toBe(false);
    expect(bleibtFuerMenschen({ punkt: eigen({}), stand: { art: 'nichtPruefbar' } })).toBe(false);
  });
});

describe('gesamtStand', () => {
  const b = (...arten: ('ok' | 'fehlt' | 'nichtPruefbar')[]) =>
    arten.map((art) => ({
      punkt: rechtePunkt,
      stand: art === 'fehlt' ? { art, rechte: [] } : { art },
    }));
  it('Fehlendes geht vor „nicht prüfbar“, sonst nie „ok“ bei Ungeprüftem', () => {
    expect(gesamtStand(b('ok', 'fehlt', 'nichtPruefbar', 'fehlt'))).toEqual({
      art: 'offen',
      zahl: 2,
    });
    expect(gesamtStand(b('ok', 'nichtPruefbar'))).toEqual({ art: 'nichtPruefbar' });
    expect(gesamtStand(b('ok'))).toEqual({ art: 'ok' });
  });
});

describe('Anzeige', () => {
  it('Zeilen nennen Ablage und Recht', () => {
    expect(punktZeilen(rechtePunkt, [ABLAGE, ZWEITE])).toEqual([
      'Erweiterung sehen',
      'App: Daten – Ablage sehen',
      'App: Daten – Daten sehen',
    ]);
    expect(punktZeilen(ablagePunkt(ABLAGE), [])).toEqual([ABLAGE.beschreibung]);
  });

  it('weitere Träger: Status und Rollen, die in keinem Punkt stehen – ohne einzelne Personen', async () => {
    for (const k of ['status:3', 'status:1', 'group_role:44', 'person:1'])
      ct.rechteAn.set(k, [{ authId: 2020, dataId: null }]);
    expect(await weitereTraeger(ct.port, 2020, PUNKTE)).toEqual([
      { art: 'status', id: 1 },
      { art: 'group_role', id: 44 },
    ]);
  });
});

describe('Rechte außerhalb der Erweiterung', () => {
  const fremd = (schluessel: string, dataId: number | null, gruppenrecht?: true): Punkt => ({
    art: 'rechte',
    id: schluessel,
    titel: schluessel,
    ziel: { art: 'status', id: 3 },
    rechte: [
      { modul: 'churchservice', schluessel, text: `Recht ${schluessel}`, dataId, gruppenrecht },
    ],
  });
  const gelesen: string[] = [];
  beforeEach(() => {
    const d = ct.definitionen as { modules: unknown[] };
    d.modules.push({
      key: 'churchservice',
      permissions: [{ authId: 305, key: 'edit servicegroup' }],
    });
    ct.gruppenrechte = {
      modules: [{ key: 'churchservice', permissions: [{ authId: 10301, key: '+view service' }] }],
    };
    gelesen.length = 0;
    const echt = ct.holen;
    ct.holen = <T>(q: string) => {
      gelesen.push(q);
      return echt<T>(q);
    };
  });

  it('gesetzt mit eigener Nummer und Auswahl, nachgelesen, beim zweiten Mal nichts', async () => {
    const punkte = [fremd('edit servicegroup', 4), fremd('+view service', null, true)];
    expect(await staende(punkte)).toEqual(['fehlt', 'fehlt']);
    await los(punkte);
    expect(ct.aufrufe.map((a) => a.json)).toEqual([
      { authId: 305, dataId: [4] },
      { authId: 10301 },
    ]);
    expect(await staende(punkte)).toEqual(['ok', 'ok']);
    ct.aufrufe = [];
    await los(punkte);
    expect(ct.aufrufe).toEqual([]);
  });

  it('für eine andere Auswahl vorhanden: fehlt trotzdem; „Alle“ zählt', async () => {
    ct.rechteAn.set('status:3', [{ authId: 305, dataId: 9 }]);
    expect(await staende([fremd('edit servicegroup', 4)])).toEqual(['fehlt']);
    ct.rechteAn.set('status:3', [{ authId: 305, dataId: -1 }]);
    expect(await staende([fremd('edit servicegroup', 4)])).toEqual(['ok']);
  });

  it('Recht mit Stufen: Eine höhere zählt und bleibt unberührt, eine niedrigere nicht', async () => {
    const punkt = fremd('edit servicegroup', 2);
    if (punkt.art !== 'rechte') throw new Error('kein Rechte-Punkt');
    const stufe: Punkt = {
      ...punkt,
      rechte: punkt.rechte.map((r) => ('modul' in r ? { ...r, stufe: true as const } : r)),
    };
    ct.rechteAn.set('status:3', [{ authId: 305, dataId: 3 }]);
    expect(await staende([stufe, punkt])).toEqual(['ok', 'fehlt']);
    await los([stufe]);
    expect(ct.aufrufe).toEqual([]);
    ct.rechteAn.set('status:3', [{ authId: 305, dataId: 1 }]);
    expect(await staende([stufe])).toEqual(['fehlt']);
  });

  it('unbekanntes Recht: nur dieser Punkt „nicht prüfbar“', async () => {
    expect(await staende([fremd('gibt es nicht', 4), rechtePunkt])).toEqual([
      'nichtPruefbar',
      'fehlt',
    ]);
  });

  it('die Gruppenrechte werden nur gelesen, wenn ein Punkt sie braucht – und dann einmal', async () => {
    const intern = () => gelesen.filter((q) => q.includes('scope=internal')).length;
    await pruefen([fremd('edit servicegroup', 4)]);
    expect(intern()).toBe(0);
    await pruefen([
      fremd('+view service', null, true),
      { ...fremd('+view service', null, true), id: 'zweiter' },
    ]);
    expect(intern()).toBe(1);
  });
});

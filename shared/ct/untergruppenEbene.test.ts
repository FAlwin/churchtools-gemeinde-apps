import { beforeEach, describe, expect, it } from 'vitest';
import { einrichtungAusfuehren, einrichtungPruefen, type RechtePunkt } from './einrichtung';
import { GruppenartFehler } from './gruppenart';
import { FalschesCt } from './gruppenart.testutil';
import { ebenePunkt, ebenenAus, ebeneVon, tieferFolge, type EbenenPort } from './untergruppenEbene';

const recht = (authId: number, name: string) => ({
  authId,
  key: `+${authId}`,
  name,
  selections: [{ dataId: 3, name: 'Stufe 3 (Hoch)' }],
});
let ct: FalschesCt;
let zahl: number | Error;
let gesetzt: number;
const port: EbenenPort = {
  lesen: () => (zahl instanceof Error ? Promise.reject(zahl) : Promise.resolve(zahl)),
  aufEins: () => {
    gesetzt++;
    zahl = 1;
    return Promise.resolve();
  },
  vergiss: () => {},
};
const rolle: RechtePunkt = {
  art: 'rechte',
  id: 'r',
  titel: 'Rolle',
  ziel: { art: 'group_role', id: 71 },
  gruppe: 7,
  rechte: [
    {
      modul: 'churchdb',
      schluessel: '+1',
      text: 'Eins',
      dataId: 3,
      stufe: true,
      gruppenrecht: true,
      untergruppen: true,
    },
  ],
};
const punkt = (p: EbenenPort = port) =>
  ebenePunkt(p, 7, [rolle], { id: 'e', titel: 'Ebene', zeilen: [] });
const pruefen = async () =>
  (await einrichtungPruefen(ct.port, ct.modulPort, 13, [punkt()]))[0].stand;
const los = () =>
  einrichtungAusfuehren(ct.port, ct.modulPort, 13, [punkt()], { verweigert: 'nein' });

beforeEach(() => {
  ct = new FalschesCt();
  zahl = 0;
  gesetzt = 0;
  ct.gruppenrechte = {
    modules: [{ key: 'churchdb', permissions: [recht(1, 'Eins'), recht(2, 'Zwei')] }],
  };
  ct.gruppenRollen.set(7, [
    { id: 71, groupTypeRoleId: 16 },
    { id: 72, groupTypeRoleId: 15 },
  ]);
  ct.rollen = [{ id: 16, groupTypeId: 2, isLeader: true }];
  ct.typen = [{ id: 2, name: 'Dienst', sortKey: 1, permissionDepth: 1 }];
});

describe('ebenenAus', () => {
  it('Zahlen kommen als Text; Unlesbares fehlt und ist nie 0', () => {
    const e = ebenenAus({
      churchauth: {
        group: {
          7: { permission_deep_no: '1' },
          8: { permission_deep_no: null },
          9: { permission_deep_no: '0' },
          10: {},
        },
      },
    });
    expect([...e]).toEqual([
      [7, 1],
      [9, 0],
    ]);
    expect(() => ebeneVon(e, 8)).toThrow(GruppenartFehler);
    expect(() => ebeneVon(e, 77)).toThrow(GruppenartFehler);
  });
  it.each([null, {}, { churchauth: {} }, 'x'])('andere Gestalt %#: unlesbar', (roh) => {
    expect(() => ebenenAus(roh)).toThrow(GruppenartFehler);
  });
});

describe('der Punkt „Eine Ebene“', () => {
  it('0 wird 1, nachgelesen; der zweite Lauf tut nichts', async () => {
    expect(await pruefen()).toEqual({ art: 'fehlt', rechte: [] });
    await los();
    expect(zahl).toBe(1);
    await los();
    expect(gesetzt).toBe(1);
  });

  it.each([1, 2, 3, 999])('%s bleibt, wie es ist', async (n) => {
    zahl = n;
    expect(await pruefen()).toEqual({ art: 'ok' });
    await los();
    expect([gesetzt, zahl]).toEqual([0, n]);
  });

  it('hat jemand die Zahl inzwischen selbst gesetzt, wird sie nicht gesenkt', async () => {
    const frisch: EbenenPort = { ...port, vergiss: () => (zahl = 3) };
    await punkt(frisch).tun();
    expect([gesetzt, zahl]).toEqual([0, 3]);
  });

  it('nicht lesbar: „nicht prüfbar“, nie „fehlt“', async () => {
    zahl = new GruppenartFehler('unlesbar', 'weg', '');
    expect(await pruefen()).toEqual({ art: 'nichtPruefbar' });
  });

  it('ChurchTools sagt Ja, aber die Zahl bleibt 0: nie als erledigt gemeldet', async () => {
    const taub = punkt({ ...port, aufEins: () => Promise.resolve() });
    const fertig: string[] = [];
    const onFertig = (id: string) => fertig.push(id);
    const lauf = (p: ReturnType<typeof punkt>) =>
      einrichtungAusfuehren(ct.port, ct.modulPort, 13, [p], { verweigert: 'nein', onFertig });
    await lauf(taub);
    expect(fertig).toEqual([]);
    await lauf(punkt());
    expect(fertig).toEqual(['e']);
  });

  it('gibt der Gruppentyp schon alles, ist er nicht nötig', async () => {
    ct.rechte.set(16, [{ authId: 1, dataId: 3, isInherited: true }]);
    expect(await pruefen()).toEqual({ art: 'ok' });
    // Reicht der Typ keine Ebene weit, doch.
    ct.typen[0].permissionDepth = 0;
    expect((await pruefen()).art).toBe('fehlt');
  });

  it('nennt ruhende Rechte, die er weckt – ohne die eigenen, ohne Entzogenes und ohne das, was im Team gilt', async () => {
    ct.rechteAn.set('group_role:71', [
      { authId: 1, dataId: 3, isInherited: true },
      { authId: 1, dataId: 1, isInherited: true },
    ]);
    expect(await pruefen()).toEqual({ art: 'fehlt', rechte: [] });
    ct.rechteAn.set('group_role:72', [
      { authId: 1, dataId: 3, isInherited: true },
      { authId: 2, dataId: null, isInherited: true },
      { authId: 5, dataId: null, isInherited: true, type: 'revoke' },
      { authId: 6, dataId: null },
    ]);
    const stand = await pruefen();
    expect('folgen' in stand && stand.folgen).toEqual([
      'Damit gelten auch Rechte, die hier schon für Untergruppen eingetragen sind. „Rolle 72“: Eins (Stufe 3 (Hoch)), Zwei.',
    ]);
  });

  it('lassen sich die ruhenden Rechte nicht lesen, wird nichts angeboten', async () => {
    const echt = ct.holen;
    ct.holen = <T>(q: string) =>
      q === '/permissions/group_role/72' ? Promise.reject(new Error('503')) : echt<T>(q);
    expect((await pruefen()).art).toBe('nichtPruefbar');
  });
});

describe('tieferFolge', () => {
  it.each([
    [0, []],
    [1, []],
    [2, ['Reicht hier 2 Ebenen tief']],
    [999, ['Reicht hier in alle Ebenen']],
  ])('Ebene %s', async (n, anfang) => {
    zahl = n;
    const saetze = await tieferFolge(port, 7);
    expect(saetze).toHaveLength(anfang.length);
    anfang.forEach((a, i) => expect(saetze[i]).toContain(a));
  });
  it('nicht lesbar hält das Recht nicht auf; ein Aussetzer geht durch', async () => {
    zahl = new GruppenartFehler('unlesbar', 'weg', '');
    expect(await tieferFolge(port, 7)).toHaveLength(1);
    zahl = new Error('503');
    await expect(tieferFolge(port, 7)).rejects.toThrow('503');
  });
});

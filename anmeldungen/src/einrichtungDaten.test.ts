// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ctPortMit } from '@ui/ct/ctPort';
import { _vergissModul } from '@ui/ct/modulPort';
import { _bremseLoesen, _vergissCsrf, verbindungEinrichten } from '@ui/ct/verbindung';
import { bleibtFuerMenschen, istBehebbar, type Punkt } from '@shared/ct/einrichtung';
import type { Auswahl } from '@shared/anmeldung/einrichtungSoll';
import {
  allePunkte,
  auswahlLesen,
  einrichten,
  formularPunkte,
  ladeLage,
  ladePruefung,
  ladeStand,
  pruefen,
} from './einrichtungDaten';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { istNachweisPunkt } from '@shared/anmeldung/nachweisSoll';
import { ladeOffene } from './anmeldenDaten';
import { ansichtenMerken } from './ansichtenAblage';
import { gemeindeWert } from './gemeinde';
import { ladeNachweise } from './nachweisDaten';
import { alsVorlageSpeichern } from './vorlagenAblage';

/**
 * Gegen das nachgespielte ChurchTools der Demo, mit den echten Wegen. Die Demo hält ihren Datenbereich im Modul – jeder
 * Test lädt sie deshalb frisch.
 */
let schreibend: string[];
const echt = window.fetch;
async function demo(fall: string, stoere?: (pfad: string, methode: string) => Response | null) {
  vi.resetModules();
  const { demoStarten } = await import('./demo');
  demoStarten(fall);
  const innen = window.fetch;
  window.fetch = (ziel, init) => {
    const pfad = new URL(typeof ziel === 'string' ? ziel : (ziel as Request).url, 'https://ct.test')
      .pathname;
    const m = init?.method ?? 'GET';
    if (m !== 'GET' && pfad.startsWith('/api/')) schreibend.push(`${m} ${pfad}`);
    // Die alte Schnittstelle (Ebenen der Untergruppen) spielt die Demo auch.
    if (pfad.endsWith('/index.php')) {
      const func = (init?.body as URLSearchParams).get('func');
      if (func !== 'getMasterData') schreibend.push(`alt ${func}`);
      return innen(ziel, init);
    }
    // Die Formular-Seite selbst (fremde Adresse) antwortet.
    if (!pfad.startsWith('/api/')) return Promise.resolve(new Response(''));
    const s = stoere?.(pfad, m);
    return s ? Promise.resolve(s) : innen(ziel, init);
  };
}
beforeEach(() => {
  schreibend = [];
  _vergissCsrf();
  _bremseLoesen();
  _vergissModul();
  verbindungEinrichten({});
  vi.stubEnv('BASE_URL', '/ccm/anmeldungen/');
  vi.stubGlobal('location', new URL('https://ct.test/ccm/anmeldungen/'));
  window.settings = { base_url: 'https://ct.test/' };
});
afterEach(() => {
  window.fetch = echt;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const VORGABEN = { statusId: 2, campusId: 0, departmentId: 1 };
const WAHL: Partial<Auswahl> = { status: [3], gruppen: [{ id: 7, rollen: [71] }] };

/** Ein Lauf wie im Assistenten: laden, Punkte bilden, prüfen, nur Fehlendes einrichten. */
async function lauf(teil: Partial<Auswahl> = {}, a: { merken?: boolean; ohne?: string[] } = {}) {
  const s = await ladeStand();
  const auswahl = { ...s.auswahl, ...teil };
  const alle = allePunkte(s, auswahl, s.vorgaben);
  const befunde = await pruefen(alle, auswahl.weggelassen);
  const offen = befunde.filter(istBehebbar).map((b) => b.punkt);
  await einrichten({
    auswahl,
    punkte: offen.filter((p) => !a.ohne?.includes(p.id)),
    abgewaehlt: a.ohne ?? [],
    bekannt: alle.map((p) => p.id),
    merken: a.merken ?? true,
    vollstaendig: true,
    onFertig: () => {},
  });
  return offen;
}
/** Was in einer neuen Gemeinde nur ein Mensch tun kann. */
const VON_HAND = ['anmelden:altersgruppe', 'formular:adresse'];
const offeneIds = async () =>
  (await ladePruefung()).befunde.filter((b) => b.stand.art !== 'ok').map((b) => b.punkt.id);

describe('Grundeinrichtung gegen das nachgespielte ChurchTools', () => {
  it('ganz neu: Laden und Prüfen schreiben nichts; danach fehlt nur, was ein Mensch tun muss', async () => {
    await demo('einrichten');
    expect(await ladeLage(() => Promise.resolve(true))).toEqual({
      einstellungen: false,
      alleAblagen: false,
      darfAnlegen: true,
      verwalten: true,
      angefangen: false,
    });
    const vorher = await ladePruefung();
    expect(vorher).toMatchObject({ ohneAuswahl: true, neu: true });
    expect(schreibend).toEqual([]);

    await lauf(WAHL);
    expect(await offeneIds()).toEqual(VON_HAND);
    expect((await gemeindeWert())?.neuePersonen).toEqual(VORGABEN);
    expect((await auswahlLesen()).auswahl).toEqual({
      ...WAHL,
      teams: [],
      einladung: false,
      weggelassen: [],
      fertig: true,
    });
    expect(await ladeLage(() => Promise.resolve(true))).toMatchObject({
      alleAblagen: true,
      angefangen: false,
    });
  });

  it('zweiter Durchlauf mit derselben Auswahl: kein Schreibaufruf', async () => {
    await demo('einrichten');
    await lauf(WAHL);
    schreibend = [];
    expect(await lauf(WAHL)).toEqual([]);
    expect(schreibend).toEqual([]);
  });

  it('Bestand ohne gespeicherte Auswahl: geprüft werden die heutigen Träger, „Beheben“ merkt sich nichts', async () => {
    await demo('');
    const p = await ladePruefung();
    expect(p).toMatchObject({ ohneAuswahl: true, neu: false });
    const leitung = p.befunde.find((b) => b.punkt.id === 'group_type_role:56')!;
    expect(leitung.punkt.titel).toContain('„Nachweis“');
    expect(leitung.stand.art).toBe('fehlt');
    expect(schreibend).toEqual([]);
    await lauf({}, { merken: false });
    expect(schreibend.length).toBeGreaterThan(0);
    // Nur Rechte – kein Wert in „Einstellungen“ (wer dort nicht schreiben darf, kann trotzdem beheben).
    expect(schreibend.filter((x) => !x.includes('/permissions/'))).toEqual([]);
    expect(await offeneIds()).toEqual(['formular:speichern']);
  });

  it('Abbruch: Gespeichertes bleibt, die Auswahl steht auf „angefangen“, der nächste Lauf bringt es zu Ende', async () => {
    await demo('stoerung');
    await expect(lauf(WAHL)).rejects.toThrow();
    expect((await ladeLage(() => Promise.resolve(true))).angefangen).toBe(true);
    expect((await ladePruefung()).neu).toBe(true);
    await lauf();
    expect((await auswahlLesen()).auswahl?.fertig).toBe(true);
    expect(await offeneIds()).toEqual(VON_HAND);
  });

  it('Träger nicht lesbar: „nicht prüfbar“, nie „Eingerichtet“ und nie „fehlt“', async () => {
    await demo('unlesbar');
    const p = await ladePruefung();
    expect(p.befunde.find((b) => b.punkt.id === 'traeger')?.stand).toEqual({
      art: 'nichtPruefbar',
    });
    expect(schreibend).toEqual([]);
  });

  it('abgewählt: bleibt gemerkt (auch ein heutiger Träger) und zählt nicht als offen', async () => {
    await demo('nachweise');
    const ohne = ['group_type_role:56', 'nachweise:vertrauen'];
    await lauf(WAHL, { ohne });
    expect((await auswahlLesen()).auswahl?.weggelassen).toEqual(ohne);
    const arten = (await ladePruefung()).befunde
      .filter((b) => ohne.includes(b.punkt.id))
      .map((b) => b.stand.art);
    expect(arten).toEqual(['weggelassen', 'weggelassen']);
  });

  it('ein Aussetzer bei einem Ziel: nur das ist „nicht prüfbar“, geschrieben wird dort nichts', async () => {
    let weg = false;
    await demo('einrichten', (pfad) =>
      weg && pfad.endsWith('/permissions/status/3') ? new Response('{}', { status: 503 }) : null,
    );
    await lauf(WAHL);
    weg = true;
    schreibend = [];
    const p = await ladePruefung();
    expect(p.befunde.find((b) => b.punkt.id === 'status:3')?.stand.art).toBe('nichtPruefbar');
    expect(schreibend).toEqual([]);
  });
});

describe('Nachweise (ER-6d)', () => {
  const nachweise = (ids: readonly string[]) => ids.filter(istNachweisPunkt);

  it('ohne den Gruppentyp „Nachweis“ steht nichts davon in der Prüfliste', async () => {
    await demo('einrichten');
    expect((await ladePruefung()).befunde.filter((b) => istNachweisPunkt(b.punkt.id))).toEqual([]);
  });

  it('alles da: keine Lücke; Prüfen schreibt nichts', async () => {
    await demo('admin');
    const p = await ladePruefung();
    const eigene = p.befunde.filter((b) => istNachweisPunkt(b.punkt.id));
    expect(eigene.length).toBeGreaterThan(5);
    expect(eigene.filter((b) => b.stand.art !== 'ok')).toEqual([]);
    expect(schreibend).toEqual([]);
  });

  it('mit Lücken: Die Prüfliste nennt sie, ein Lauf schließt sie, der zweite schreibt nichts', async () => {
    await demo('nachweise');
    expect(nachweise(await offeneIds())).toEqual([
      'nachweise:ablage:nachweis-stand',
      'nachweise:ablage:nachweis-angaben-62',
      'nachweise:vertrauen',
      'nachweise:stand:schreiben',
      'nachweise:art:62',
    ]);
    expect(schreibend).toEqual([]);
    await lauf();
    expect(nachweise(await offeneIds())).toEqual([]);
    expect(schreibend.some((x) => x.startsWith('DELETE'))).toBe(false);
    schreibend = [];
    await lauf();
    expect(schreibend).toEqual([]);
  });

  it('wer durch den Lauf neu mitarbeitet, darf danach auch den Stand lesen – es bleibt keine neue Lücke', async () => {
    await demo('admin');
    await lauf({ status: [3], gruppen: [{ id: 7, rollen: [71] }] });
    expect(nachweise(await offeneIds())).toEqual([]);
  });

  it('Vertrauenspersonen, die „Anmeldungen sehen“ erst durch den Lauf bekommen, haben gleich auch die übrigen Rechte dabei', async () => {
    await demo('admin');
    const s = await ladeStand();
    expect(
      allePunkte({ ...s, traeger: [] }, { ...s.auswahl, status: [], gruppen: [] }, VORGABEN).map(
        (p) => p.id,
      ),
    ).toContain('group_type_role:56');
  });

  /** Nennt eine Ablage bei den Rechten, die man selbst nicht sieht. */
  const mitVersteckter = (name: string, fall = 'nachweise') =>
    demo(fall, (pfad, m) =>
      m === 'GET' && pfad.endsWith('/permissions/definitions')
        ? new Response(
            JSON.stringify({
              data: {
                modules: [
                  {
                    key: 'anmeldungen',
                    permissions: [
                      ['view', 2020],
                      ['view custom data', 2025],
                      ['create custom data', 2026],
                      ['edit custom data', 2027],
                      ['delete custom data', 2028],
                    ]
                      .map(([key, authId]) => ({ key, authId, selections: [] as unknown[] }))
                      .concat({
                        key: 'view custom category',
                        authId: 2021,
                        selections: [{ dataId: 777, kind: 'value', name }],
                      }),
                  },
                ],
              },
            }),
            { headers: { 'Content-Type': 'application/json' } },
          )
        : null,
    );
  const ablagen = async () =>
    Object.fromEntries(
      (await ladePruefung()).befunde
        .filter((b) => b.punkt.art === 'ablage')
        .map((b) => [b.punkt.id, b]),
    );

  it('unsichtbare Ablage der Nachweise: „nicht prüfbar“ statt „fehlt“, und die Einrichtung gilt trotzdem als fertig', async () => {
    await mitVersteckter('Nachweis-Stand');
    const b = (await ablagen())['nachweise:ablage:nachweis-stand'];
    expect(b.stand).toEqual({ art: 'nichtPruefbar', versteckt: true });
    expect(bleibtFuerMenschen(b)).toBe(true);
  });

  it('unsichtbare Ablage der Grundeinrichtung: Die Nachweise bleiben prüfbar', async () => {
    await mitVersteckter('Vorlagen für Veranstaltungen');
    expect((await ablagen())['nachweise:ablage:nachweis-stand'].stand.art).toBe('fehlt');
  });

  it('… und umgekehrt: Eine unsichtbare Ablage der Nachweise hält die Grundeinrichtung nicht auf', async () => {
    await mitVersteckter('Nachweis-Stand', 'einrichten');
    expect(Object.values(await ablagen()).map((b) => b.stand.art)).toEqual(Array(3).fill('fehlt'));
  });

  it('nicht lesbar: ein Punkt „nicht prüfbar“ – nie „gibt es nicht“', async () => {
    await demo('admin', (pfad) =>
      pfad.endsWith('/group/grouptypes') ? new Response('{}', { status: 503 }) : null,
    );
    expect(await ladeNachweise(ctPortMit(''))).toEqual({ art: 'unklar' });
  });

  it('die Einladung bleibt ganz am Schluss – scheitert sie, sind auch die Nachweise schon da', async () => {
    await demo('nachweise');
    const s = await ladeStand();
    const alle = allePunkte(s, { ...s.auswahl, einladung: true }, VORGABEN);
    const letzte = alle.find((p) => p.zuletzt)!;
    const folge: string[] = [];
    await einrichten({
      auswahl: s.auswahl,
      punkte: [{ ...letzte, stimmt: () => Promise.resolve(true) } as Punkt].concat(
        alle.filter((p) => istNachweisPunkt(p.id)),
      ),
      abgewaehlt: [],
      bekannt: null,
      merken: false,
      vollstaendig: true,
      onFertig: (id) => folge.push(id),
    });
    expect(folge.at(-1)).toBe(letzte.id);
    expect(folge.length).toBeGreaterThan(5);
  });
});

describe('Kein stilles Setzen: Speichern schreibt nur den Wert', () => {
  const ansicht = { id: 'a1', name: 'Küche', filter: [] };
  const vorlage = () =>
    alsVorlageSpeichern({
      name: 'Freizeit',
      gruppe: 'Team',
      einstellungen: neueEinstellungen('freizeit'),
      plaetze: { max: 30, warteliste: true },
    });
  it('Vorlage und Ansicht mit Ablage (als Admin): kein Recht, keine Ablage', async () => {
    await demo('admin');
    await vorlage();
    await ansichtenMerken(91, [ansicht]);
    expect(schreibend.length).toBeGreaterThan(1);
    expect(schreibend.filter((x) => !x.includes('/customdatavalues'))).toEqual([]);
  });
  it('ohne Ablage (als Admin mit allen Rechten): Meldung mit dem Weg, nichts geschrieben', async () => {
    await demo('einrichten');
    const weg = {
      status: 403,
      message: expect.stringContaining('„Einrichtung“') as string,
    };
    await expect(vorlage()).rejects.toMatchObject(weg);
    await expect(ansichtenMerken(91, [ansicht])).rejects.toMatchObject(weg);
    expect(schreibend).toEqual([]);
  });
});

describe('Formular: nur prüfen', () => {
  const stand = async (p: Punkt[]) =>
    (await pruefen(p, [])).map((b) => [b.punkt.id, b.stand.art] as const);
  it('Seite antwortet, Herkunft erlaubt', async () => {
    await demo('');
    expect(await stand(formularPunkte('https://anmeldung.beispiel.de/'))).toEqual([
      ['formular:adresse', 'ok'],
      ['formular:seite', 'ok'],
      ['formular:herkunft', 'ok'],
    ]);
  });
  it('Herkunft fehlt = „fehlt“; `/config` nicht lesbar = „nicht prüfbar“', async () => {
    await demo('');
    expect((await stand(formularPunkte('https://andere.de/')))[2][1]).toBe('fehlt');
    await demo('', (pfad) =>
      pfad.endsWith('/config') ? new Response('{}', { status: 403 }) : null,
    );
    expect((await stand(formularPunkte('https://anmeldung.beispiel.de/')))[2][1]).toBe(
      'nichtPruefbar',
    );
  });
});

describe('Teams (ER-6b)', () => {
  const TEAMS = [{ id: 9, einrichten: [91], bearbeiten: [92], kalender: [2] }];
  const MIT_TEAM = { ...WAHL, teams: TEAMS };
  const PUNKTE = [
    'team:einrichten:91',
    'team:bearbeiten:92',
    'team:termine:91',
    'team:ebene:9',
    'team:anlegen:91',
  ];
  const befund = async (id: string) =>
    (await ladePruefung()).befunde.find((b) => b.punkt.id === id)!;

  it('neue Gemeinde ohne Gruppentyp: ein Lauf richtet alles ein, der zweite schreibt nichts', async () => {
    await demo('einrichten');
    const offen = (await lauf(MIT_TEAM)).map((p) => p.id);
    expect(offen).toEqual(expect.arrayContaining([...PUNKTE, 'gruppenart']));
    expect(await offeneIds()).toEqual(VON_HAND);
    expect((await auswahlLesen()).auswahl).toMatchObject({ teams: TEAMS, fertig: true });
    schreibend = [];
    expect(await lauf()).toEqual([]);
    expect(schreibend).toEqual([]);
  });

  it('die Vorschau sagt, welche ruhenden Rechte geweckt werden; danach steht dort nichts mehr', async () => {
    await demo('einrichten');
    const s = await ladeStand();
    const b = await pruefen(allePunkte(s, { ...s.auswahl, teams: TEAMS }, s.vorgaben), []);
    const stand = b.find((x) => x.punkt.id === 'team:ebene:9')!.stand;
    expect('folgen' in stand && stand.folgen?.join()).toContain(
      '„Mitarbeiter“: Routinen verwalten',
    );
    expect(schreibend).toEqual([]);
    await lauf(MIT_TEAM);
    expect((await befund('team:ebene:9')).stand).toEqual({ art: 'ok' });
  });

  it('gibt es die alte Schnittstelle nicht mehr, läuft alles andere durch und nur die Ebene bleibt für Menschen', async () => {
    await demo('ohneebenen');
    await lauf(MIT_TEAM);
    const offen = (await ladePruefung()).befunde.filter((b) => b.stand.art !== 'ok');
    const team = offen.filter((b) => b.punkt.id.startsWith('team:'));
    expect(team.map((b) => [b.punkt.id, b.stand.art])).toEqual([['team:ebene:9', 'nichtPruefbar']]);
    expect(bleibtFuerMenschen(team[0])).toBe(true);
  });

  it('lässt sich die Ebene lesen, aber nicht setzen: Vorgaben, Gruppentyp und „Anlegen“ kommen trotzdem', async () => {
    await demo('ebenenlesen');
    const s = await ladeStand();
    const auswahl = { ...s.auswahl, ...MIT_TEAM };
    const punkte = allePunkte(s, auswahl, s.vorgaben);
    const fertig: string[] = [];
    await einrichten({
      auswahl,
      punkte,
      abgewaehlt: [],
      bekannt: punkte.map((p) => p.id),
      merken: true,
      vollstaendig: true,
      onFertig: (id) => fertig.push(id),
    });
    expect(schreibend).toContain('alt updateDeepNo');
    expect(punkte.map((p) => p.id).filter((id) => !fertig.includes(id))).toEqual([
      'team:ebene:9',
      'anmelden:altersgruppe',
    ]);
    expect(fertig).toEqual(expect.arrayContaining(['vorgaben', 'gruppenart', 'team:anlegen:91']));
    expect((await auswahlLesen()).auswahl?.fertig).toBe(true);
    expect((await befund('team:ebene:9')).stand.art).toBe('fehlt');
  });

  it('dieselbe Rolle auch bei „Wer arbeitet mit …“: zwei Punkte, keiner verdrängt den anderen', async () => {
    await demo('einrichten');
    await lauf({ ...MIT_TEAM, gruppen: [{ id: 9, rollen: [91] }] });
    expect((await befund('group_role:91')).stand).toEqual({ art: 'ok' });
    expect((await befund('team:einrichten:91')).stand).toEqual({ art: 'ok' });
  });
});

describe('„Anmelden“, Einladung und offene Veranstaltungen (ER-6c)', () => {
  const befunde = async () => (await ladePruefung()).befunde;
  const stand = async (id: string) => (await befunde()).find((b) => b.punkt.id === id)?.stand;
  const ids = async () => (await befunde()).map((b) => b.punkt.id);
  const MIT = { ...WAHL, anmelden: [2, 3], einladung: true };

  it('nie gefragt: Die Prüfliste nennt nichts als fehlend, und der Vorschlag wird nicht gesetzt', async () => {
    await demo('einrichten');
    await lauf(WAHL);
    expect((await ids()).filter((id) => id.startsWith('anmelden:status'))).toEqual([]);
    expect((await auswahlLesen()).auswahl?.anmelden).toBeUndefined();
    // Kein Mangel, aber die Prüfliste muss es sagen können.
    expect((await ladePruefung()).anmeldenNiemand).toBe(true);
    await lauf({ ...WAHL, anmelden: [3] });
    expect((await ladePruefung()).anmeldenNiemand).toBe(false);
  });

  it('ein Lauf: „Anmelden“ sehen und die Einladung mit Gruppe, Ablauf und Recht; der zweite schreibt nichts', async () => {
    await demo('einrichten');
    const offen = (await lauf(MIT)).map((p) => p.id);
    expect(offen).toEqual(
      expect.arrayContaining(['anmelden:status:2', 'anmelden:status:3', 'anmelden:einladung']),
    );
    expect(await offeneIds()).toEqual(VON_HAND);
    expect((await gemeindeWert())?.einladungGruppe).toBeGreaterThan(0);
    // Der Gruppentyp entsteht im selben Lauf – die Einladung kommt deshalb ganz am Schluss.
    expect(schreibend.indexOf('POST /api/group/grouptypes')).toBeLessThan(
      schreibend.indexOf('POST /api/groups'),
    );
    expect((await auswahlLesen()).auswahl).toMatchObject({
      anmelden: [2, 3],
      einladung: true,
      fertig: true,
    });
    schreibend = [];
    expect(await lauf()).toEqual([]);
    expect(schreibend).toEqual([]);
  });

  it('die Vorschau sagt bei der Einladung offen, was sie auslöst – und schreibt nichts', async () => {
    await demo('einrichten');
    const s = await ladeStand();
    const b = await pruefen(allePunkte(s, { ...s.auswahl, ...MIT }, s.vorgaben), []);
    const st = b.find((x) => x.punkt.id === 'anmelden:einladung')!.stand;
    const text = 'folgen' in st ? st.folgen!.join(' ') : '';
    expect(text).toMatch(/öffentliche Gruppe.*Du wirst dort Leitung.*Einladung per E-Mail/);
    expect(text).toContain('Leitungen von Veranstaltungen dürfen danach');
    expect(schreibend).toEqual([]);
  });

  it('eine eingerichtete Einladung wird immer geprüft; neue Angaben für neue Personen ziehen sie mit', async () => {
    await demo('einrichten');
    await lauf(MIT);
    const s = await ladeStand();
    const auswahl = { ...s.auswahl, einladung: false };
    const punkte = allePunkte(s, auswahl, { ...s.vorgaben, statusId: 3 });
    const offen = (await pruefen(punkte, [])).filter(istBehebbar);
    expect(offen.map((b) => b.punkt.id)).toEqual(['vorgaben', 'anmelden:einladung']);
    expect('folgen' in offen[1].stand && offen[1].stand.folgen).toEqual([
      'Wird nachgezogen: die Vorgaben für neue Personen',
    ]);
    // Die Angaben abgewählt, die Einladung nicht: Es gilt, was gespeichert ist – der Lauf scheitert nicht daran.
    const fertig: string[] = [];
    await einrichten({
      auswahl,
      punkte: [offen[1].punkt],
      abgewaehlt: ['vorgaben'],
      bekannt: null,
      merken: false,
      vollstaendig: true,
      onFertig: (id) => fertig.push(id),
    });
    expect(fertig).toEqual(['anmelden:einladung']);
  });

  it('„Anmelden“ nicht installiert: keine Punkte dazu, auch wenn Status gespeichert sind', async () => {
    await demo('ohneanmelden');
    await lauf(MIT);
    expect((await ladePruefung()).ohneAnmelden).toBe(true);
    // Die Einladung geht auch ohne.
    expect((await ids()).filter((id) => id.startsWith('anmelden:'))).toEqual([
      'anmelden:einladung',
    ]);
    expect(await offeneIds()).toEqual(['formular:adresse']);
  });

  it('wer „Anmelden“ sieht, ist nicht lesbar: „nicht prüfbar“ – nie „nicht installiert“, und der Rest läuft durch', async () => {
    await demo('einrichten', (pfad) =>
      pfad.endsWith('/auths/2100/assignment-summary') ? new Response('{}', { status: 502 }) : null,
    );
    await lauf(MIT);
    const p = await ladePruefung();
    expect([p.ohneAnmelden, p.anmeldenNiemand]).toEqual([false, false]);
    const unklar = p.befunde.find((b) => b.punkt.id === 'anmelden:lage')!;
    expect(unklar.stand.art).toBe('nichtPruefbar');
    expect(bleibtFuerMenschen(unklar)).toBe(true);
    expect(await stand('anmelden:status:3')).toEqual({ art: 'ok' });
  });

  it('scheitert die Einladung, ist alles andere schon da – auch die Teams', async () => {
    let methode = '';
    await demo('einrichten', (pfad) =>
      pfad.endsWith('/api/groups') && methode === 'POST'
        ? new Response('{}', { status: 422 })
        : null,
    );
    const innen = window.fetch;
    window.fetch = (ziel, init) => {
      methode = init?.method ?? 'GET';
      return innen(ziel, init);
    };
    const s = await ladeStand();
    const teams = [{ id: 9, einrichten: [91], bearbeiten: [92], kalender: [2] }];
    const auswahl = { ...s.auswahl, ...MIT, teams };
    const punkte = allePunkte(s, auswahl, s.vorgaben);
    const fertig: string[] = [];
    await einrichten({
      auswahl,
      punkte: punkte.filter((p) => !(p.art === 'eigen' && p.vonHand)),
      abgewaehlt: [],
      bekannt: punkte.map((p) => p.id),
      merken: true,
      vollstaendig: true,
      onFertig: (id) => fertig.push(id),
    }).catch(() => {});
    const offen = punkte.map((p) => p.id).filter((id) => !fertig.includes(id));
    expect(offen).toEqual(['anmelden:einladung', 'anmelden:altersgruppe']);
  });

  it('abgemeldet bleibt abgemeldet – nicht „nicht prüfbar“', async () => {
    await demo('', (pfad) =>
      pfad.endsWith('/api/groups')
        ? new Response('{}', { status: 401 })
        : pfad.endsWith('/whoami')
          ? new Response(JSON.stringify({ data: { id: -1 } }), { status: 200 })
          : null,
    );
    await expect(ladeOffene()).rejects.toMatchObject({ status: 401 });
  });

  it('Altersgruppen nicht lesbar: „nicht prüfbar“, nicht „fehlt“', async () => {
    await demo('einrichten', (pfad) =>
      pfad.endsWith('/group/agegroups') ? new Response('{}', { status: 403 }) : null,
    );
    expect((await stand('anmelden:altersgruppe'))?.art).toBe('nichtPruefbar');
  });

  it('offene Veranstaltungen: genannt wird, wer die Adresse noch nicht kennt; nicht lesbar ist nicht „keine“', async () => {
    await demo('');
    const b = (await befunde()).find((x) => x.punkt.id === 'formular:speichern')!;
    expect(b.stand.art).toBe('fehlt');
    expect(b.punkt.art === 'eigen' && b.punkt.offenText).toMatch(/^einmal speichern: \S/);
    // Verglichen wird auch mit den Links der Gemeinde (Fußzeile).
    expect((await ladeStand()).links?.impressum).toBe('https://www.beispiel.de/impressum');
    const mitStatus = (status: number) =>
      demo('', (pfad) => (pfad.endsWith('/api/groups') ? new Response('{}', { status }) : null));
    await mitStatus(503);
    expect(await ladeOffene()).toBeNull();
  });
});

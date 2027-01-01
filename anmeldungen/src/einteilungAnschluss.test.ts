import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as V from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { arbeitBeginnen } from '@shared/anmeldung/einteilung';
import { standAus } from '@shared/anmeldung/einteilungAblage';
import { einteilungSpeichern } from '@shared/anmeldung/einteilungSpeichern';
import { OHNE_WARTEN } from '@shared/ct/lauf';
import { einteilungNeu } from './einteilungAnlegen';
import { EinteilungFehlt, einteilungPort, einteilungenVon } from './einteilungAnschluss';
import { ladeEinteilung } from './einteilungLaden';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { VERANSTALTUNG, mitglied, nachbau } from './einteilungCt.testutil';

const WO = { id: VERANSTALTUNG, e: neueEinstellungen('einfach'), schon: [] };

vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof V>()),
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
}));
vi.mock('@ui/ct/modulPort', async () =>
  (await import('./nachweisArten.testutil')).modulPortImTest(),
);

let n: ReturnType<typeof nachbau>;
const ct = () => n.ct;
const port = () => einteilungPort(VERANSTALTUNG, 50);

beforeEach(() => {
  n = nachbau();
  n.anschliessen(vi.mocked(V));
  ct().feld(50, 'Stamm', 'select', ['Rot', 'Blau']);
  ct().mitglieder = [
    mitglied(1, { 50: '800' }),
    mitglied(2),
    mitglied(3, {}, { groupMemberStatus: 'waiting' }),
  ];
});

const gespeichert = (einteilungen: unknown, version = 1) => ({
  id: 500,
  dataCategoryId: 90,
  value: JSON.stringify({
    art: `anmeldungen-einteilung-${VERANSTALTUNG}`,
    fassung: 1,
    version,
    zeit: 'x',
    von: { personId: 9, name: '' },
    inhalt: { einteilungen },
  }),
});

describe('lesen', () => {
  it('Mitglieder, Antworten und gespeicherter Wert', async () => {
    ct().werte = [gespeichert([{ feld: 50, gruppen: {} }], 4)];
    const f = await port().lesen();
    expect(f.optionen.map((o) => o.name)).toEqual(['Rot', 'Blau']);
    expect(f.personen.map((p) => p.id)).toEqual([1, 2]);
    expect(f.zu).toEqual({ 1: '800' });
    expect(f.version).toBe(4);
    expect(f.wert?.feld).toBe(50);
  });

  it('ohne Recht: 403 statt einer leeren Liste', async () => {
    ct().rechte['+see persons'] = 0;
    ct().mitglieder = [];
    await expect(port().lesen()).rejects.toMatchObject({ status: 403 });
  });

  it('Feld mit höherer Sicherheitsstufe → 403 statt „alle ohne Gruppe“', async () => {
    ct().felder.get(50)!.securityLevel = 4;
    await expect(port().lesen()).rejects.toMatchObject({ status: 403 });
    ct().felder.get(50)!.securityLevel = 3;
    expect((await port().lesen()).zu).toEqual({ 1: '800' });
  });

  it.each([['weg'], ['text']])('Feld %s → EinteilungFehlt', async (fall) => {
    if (fall === 'weg') ct().felder.clear();
    else ct().feld(50, 'Stamm', 'text');
    await expect(port().lesen()).rejects.toBeInstanceOf(EinteilungFehlt);
  });

  it('unlesbarer Wert → 422, und er wird nicht überschrieben', async () => {
    ct().werte = [gespeichert('kaputt')];
    const vorher = ct().werte[0].value;
    expect(await einteilungenVon(VERANSTALTUNG)).toEqual({ art: 'unlesbar' });
    await expect(port().lesen()).rejects.toMatchObject({ status: 422 });
    await expect(port().wertAendern((w) => w!)).rejects.toMatchObject({ status: 422 });
    expect(ct().werte[0].value).toBe(vorher);
    expect(ct().geschrieben).toEqual([]);
  });
});

describe('schreiben', () => {
  it('Gruppen: nur die Antworten, mit allen Nummern', async () => {
    await port().gruppenSchreiben([
      { id: '800', name: 'Rot' },
      { id: '801', name: 'Blau' },
      { name: 'Gelb' },
    ]);
    expect(ct().geschrieben).toEqual([
      {
        aufruf: `PATCH /groups/165/memberfields/group/50`,
        body: {
          options: [{ id: '800', name: 'Rot' }, { id: '801', name: 'Blau' }, { name: 'Gelb' }],
        },
      },
    ]);
  });

  it('Person: nur das Feld, ohne Mail an die Leitung', async () => {
    await port().personSchreiben({
      personId: 2,
      veranstaltung: VERANSTALTUNG,
      von: null,
      nach: '801',
    });
    expect(ct().geschrieben[0]).toEqual({
      aufruf: 'PATCH /groups/165/members/2',
      body: { fields: { 50: '801' }, informLeader: false },
    });
  });

  it('personLesen: Nummer, leer oder nicht mehr dabei', async () => {
    const lies = (personId: number) =>
      port().personLesen({ personId, veranstaltung: VERANSTALTUNG, von: null, nach: null });
    expect(await lies(1)).toBe('800');
    expect(await lies(2)).toBeNull();
    expect(await lies(3)).toBeUndefined();
    expect(await lies(99)).toBeUndefined();
  });

  it('fehlerArt', () => {
    const art = (s: number) => port().fehlerArt(new ApiError(s, 'x'));
    expect([404, 400, 422, 403, 503].map(art)).toEqual([
      'weg',
      'einzeln',
      'einzeln',
      'abbruch',
      'abbruch',
    ]);
    expect(port().fehlerArt(new Error('Netz'))).toBe('abbruch');
  });
});

describe('wertAendern', () => {
  const andere = { feld: 77, gruppen: {} };
  /** Zwischen Lesen und Schreiben ändert ein anderer. */
  const stoeren = (nr: number) => {
    ct().werte = [gespeichert([andere, { feld: 50, gruppen: {}, leiter: [nr] }], 1 + nr)];
  };

  beforeEach(() => {
    ct().werte = [gespeichert([andere, { feld: 50, gruppen: {} }])];
  });

  it('andere Einteilungen bleiben; Verfasser ist die angemeldete Person', async () => {
    await port().wertAendern((w) => ({ ...w!, leiter: [2] }));
    expect(ct().wert()).toMatchObject([{ feld: 77 }, { feld: 50, leiter: [2] }]);
    expect(ct().werte[0].value).toContain('"personId":1');
  });

  it('Konflikt: einmal frisch gelesen und neu gerechnet', async () => {
    const gesehen: number[][] = [];
    await port().wertAendern((w) => {
      gesehen.push(w!.leiter);
      if (gesehen.length === 1) stoeren(1);
      return { ...w!, leiter: [...w!.leiter, 2] };
    });
    expect(gesehen).toEqual([[], [1]]);
    expect(ct().wert()).toMatchObject([{ feld: 77 }, { feld: 50, leiter: [1, 2] }]);
  });

  it('beim zweiten Konflikt geworfen', async () => {
    let male = 0;
    const aendern = port().wertAendern((w) => {
      stoeren(++male);
      return { ...w!, leiter: [9] };
    });
    await expect(aendern).rejects.toMatchObject({ status: 409 });
    expect(male).toBe(2);
    expect(ct().geschrieben).toEqual([]);
  });

  it('ohne Ablage → 403', async () => {
    ct().kategorien = [];
    await expect(port().wertAendern((w) => w!)).rejects.toMatchObject({ status: 403 });
  });
});

it('durchgehend: neu anlegen, zuordnen, speichern, danach ein Zusammenstoß', async () => {
  const feld = await einteilungNeu(WO, 'Zelte', ['Eins', 'Zwei']);
  const p = einteilungPort(VERANSTALTUNG, feld);
  const [eins, zwei] = (await p.lesen()).optionen.map((o) => o.id);
  const beginnen = async () => {
    const f = await p.lesen();
    return arbeitBeginnen(standAus(f.optionen, f.wert, f.zu));
  };
  const a = await beginnen();
  const neu = { key: 'neu-1', name: 'Drei', farbe: 5, fuer: 'alle' as const };
  const ausgang = await einteilungSpeichern(
    {
      ...a,
      jetzt: { ...a.jetzt, gruppen: [...a.jetzt.gruppen, neu], zu: { 1: 'neu-1', 2: eins } },
    },
    p,
    OHNE_WARTEN,
  );
  expect(ausgang.fehler).toBeNull();
  const drei = ct()
    .felder.get(feld)!
    .options!.find((o) => o.name === 'Drei')!.id;
  expect([ct().value(1, feld), ct().value(2, feld)]).toEqual([drei, eins]);
  expect(ct().wert()).toMatchObject([{ feld, gruppen: { [drei]: { farbe: 5 } } }]);

  const b = await beginnen();
  await p.personSchreiben({ personId: 2, veranstaltung: VERANSTALTUNG, von: eins, nach: zwei });
  const stoss = await einteilungSpeichern(
    { ...b, jetzt: { ...b.jetzt, zu: { ...b.jetzt.zu, 2: drei } } },
    p,
    OHNE_WARTEN,
  );
  expect(stoss.personenStoesse).toEqual([{ personId: 2, gesehen: eins, ihre: zwei, meine: drei }]);
  expect(ct().value(2, feld)).toBe(zwei);
});

describe('ladeEinteilung', () => {
  beforeEach(() => {
    ct().mitglieder = [
      mitglied(1, {}, { nach: 'Zimmer', vor: 'Anna' }),
      mitglied(2, {}, { nach: 'Äpfel', vor: 'Ben', groupTypeRoleId: 35 }),
      mitglied(3, {}, { groupMemberStatus: 'waiting' }),
    ];
    ct().personen = [{ id: 1, birthday: '2015-03-02', sexId: 2, imageUrl: ' /bild ' }];
  });

  it('nur wer dabei ist, nach Nachname, mit Angaben und Leitung', async () => {
    const g = await ladeEinteilung(VERANSTALTUNG, 50);
    expect(g.name).toBe('Stamm');
    expect(g.rechte).toEqual({ einteilen: true, gruppen: true, stufe: 3 });
    expect(g.personen).toEqual([
      {
        id: 2,
        vor: 'Ben',
        nach: 'Äpfel',
        inLeitung: true,
        // Das Feld der Einteilung selbst ist auch eine Auswahl.
        antworten: { 50: [] },
        geburtstag: null,
        sexId: null,
        bild: null,
      },
      {
        id: 1,
        vor: 'Anna',
        nach: 'Zimmer',
        inLeitung: false,
        antworten: { 50: [] },
        geburtstag: '2015-03-02',
        sexId: 2,
        bild: '/bild',
      },
    ]);
  });

  it('Personen nicht lesbar (403) → ohne Angaben; alles andere wirft', async () => {
    let status = 403;
    ct().vor = (a) => {
      if (a.startsWith('GET /persons?')) throw new ApiError(status, 'x');
    };
    const g = await ladeEinteilung(VERANSTALTUNG, 50);
    expect(g.personen.map((p) => p.geburtstag)).toEqual([null, null]);
    status = 503;
    await expect(ladeEinteilung(VERANSTALTUNG, 50)).rejects.toMatchObject({ status: 503 });
  });
});

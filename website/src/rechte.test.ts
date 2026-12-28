import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { _vergissModul } from '@ui/ct/modulPort';
import { ctAnfrage, ctDaten } from '@ui/ct/verbindung';
import { leitungAusWerten } from '@shared/website/mailWerte';
import type { Wert } from '@shared/ct/modulDaten';
import { sollRechte, wikiNummernAus, type Kategorien } from '@shared/website/rechte';
import { datenRechteNummernAus, type Recht } from '@shared/ct/rollenRechte';
import { LeitungNichtFestgehalten, WebsiteNichtNachgezogen } from './leitungFehler';
import {
  ladeRollen,
  ladeWerDarfWas,
  pruefeRechte,
  rechteSetzen,
  untergruppeRechteSetzen,
} from './rechte';

vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof import('@ui/ct/verbindung')>()),
  ctDaten: vi.fn(),
  ctAnfrage: vi.fn(),
}));

/** Ein nachgestelltes ChurchTools: Definitionen, Rollen und die Rechte je Rolle; jeder Schreibaufruf wird mitgeschrieben. */
const DEFINITIONEN = {
  modules: [
    {
      key: 'website',
      permissions: [
        { authId: 2080, key: 'view' },
        { authId: 2081, key: 'view custom category' },
        { authId: 2085, key: 'view custom data' },
        { authId: 2086, key: 'create custom data' },
        { authId: 2087, key: 'edit custom data' },
        { authId: 2088, key: 'delete custom data' },
      ],
    },
    {
      // Wiki-Rechte je Kategorie (Messung W4: 502/503); „view“ (501) wird nicht gebraucht.
      key: 'churchwiki',
      permissions: [
        { authId: 501, key: 'view' },
        { authId: 502, key: 'view category' },
        { authId: 503, key: 'edit category' },
      ],
    },
  ],
};
const N = { ...datenRechteNummernAus(DEFINITIONEN, 'website')!, ...wikiNummernAus(DEFINITIONEN)! };
const KAT: Kategorien = { entwuerfe: 104, veroeffentlicht: 107 };
/** Die Bildablage, wie der Nachbau sie anlegt: die erste Wiki-Kategorie bekommt 301 – darauf rechnet das Soll in den Tests. */
const BILDER = 301;
/** Die Status-Kategorie des Bau-Dienstes (W5-4a): in den Tests schon da (der Nachbau legt sie sonst mit 200 + Anzahl an). */
const BAUDIENST = 250;
const BAUDIENST_KAT = {
  id: BAUDIENST,
  shorty: 'baudienst-g344',
  name: 'Website: Bau-Dienst · Website',
};
const KAT_B: Kategorien = { ...KAT, bilder: BILDER, baudienst: BAUDIENST };
const GRUPPE = 344;
const ROLLEN = [
  { id: 3290, name: 'Leiter', isLeader: true, isActive: true },
  { id: 3287, name: 'Mitarbeiter', isLeader: false, isActive: true },
  { id: 3296, name: 'Coach', isLeader: false, isActive: true },
  { id: 3299, name: 'Alt', isLeader: false, isActive: false },
];

let rechte: Recht[];
/** Was in ChurchTools bewusst entzogen ist. */
let entzogen: Recht[];
let aufrufe: string[];
/** Optionen des Nachbaus: Aufrufnummer, die scheitern soll; Methode, die ChurchTools „übernimmt“, ohne etwas zu tun. */
let scheitereBei: number | null;
let ignoriere: 'PUT' | 'DELETE' | null;
let leseFehler: boolean;
let schreibAufrufe: number;
/** Die Werte der Kategorie „Entwürfe“ (dort liegt `website-leitung`) und die Schreibaufrufe darauf – getrennt von den Rechten. */
let werte: Wert[];
let wertAufrufe: string[];
/** Optionen: Der Schreibaufruf auf die Werte scheitert (503) / gilt als abgemeldet (401). */
let wertFehler: 503 | 401 | null;
/** Was von den Rechten gesetzt war, als der Leitungs-Wert geschrieben wurde. */
let rechteBeimWertSchreiben: Recht[] | null;
const MODUL = 7;
const WERTE_PFAD = `/custommodules/${MODUL}/customdatacategories/${KAT.entwuerfe}/customdatavalues`;
/**
 * **Untergruppen (W3b-4a)** – wie auf der Test-Instanz: 347 „Website – Jugend“ mit eigenen `group_role`-IDs (3323 Leiter,
 * 3320 Mitarbeiter; an den Mitgliedern 16/15 – bewusst andere Zahlen). Hierarchie und Kategorien sind je Test einstellbar;
 * ohne Hierarchie (leer) gibt es keine Untergruppen – so laufen die Tests von W3b-1/W3b-3 unverändert.
 */
const KAT_PFAD = `/custommodules/${MODUL}/customdatacategories`;
const JUGEND = 347;
const ROLLEN_JUGEND = [
  { id: 3323, groupTypeRoleId: 16, name: 'Leiter', isLeader: true, isActive: true },
  { id: 3320, groupTypeRoleId: 15, name: 'Mitarbeiter', isLeader: false, isActive: true },
];
let hierarchie: { groupId: number; parents?: number[]; children?: number[] }[];
let kategorien: { id: number; shorty: string; name: string }[];
let kategorieAufrufe: string[];
/** Option: Schreibaufrufe an diese Rolle scheitern (503) – z. B. eine Website-Rolle beim Nachziehen. */
let scheitereAnRolle: number | null;
/** Das Wiki: Kategorien und ihre Seiten; je Schreibaufruf mitgeschrieben. Optionen: ChurchTools „nimmt an“, legt aber nichts an. */
let wikiKategorien: { id: number; name: string }[];
let wikiSeiten: Map<number, { identifier: string; title: string }[]>;
let wikiAufrufe: string[];
let wikiIgnoriert: 'kategorie' | 'seite' | null;
let wikiVerweigert: boolean;
let ohneWikiRechte: boolean;

const r = (rolle: number, authId: number, dataId: number | null = null): Recht => ({
  rolle,
  authId,
  dataId,
});

beforeEach(() => {
  vi.stubEnv('BASE_URL', '/ccm/website/');
  _vergissModul();
  werte = [];
  wertAufrufe = [];
  wertFehler = null;
  rechteBeimWertSchreiben = null;
  rechte = [];
  entzogen = [];
  aufrufe = [];
  hierarchie = [];
  kategorien = [{ ...BAUDIENST_KAT }];
  kategorieAufrufe = [];
  scheitereAnRolle = null;
  wikiKategorien = [];
  wikiSeiten = new Map();
  wikiAufrufe = [];
  wikiIgnoriert = null;
  wikiVerweigert = false;
  ohneWikiRechte = false;
  scheitereBei = null;
  ignoriere = null;
  leseFehler = false;
  schreibAufrufe = 0;
  vi.mocked(ctDaten).mockImplementation((pfad: string) => {
    aufrufe.push(`GET ${pfad}`);
    if (leseFehler) return Promise.reject(new ApiError(504, 'weg'));
    if (pfad === '/permissions/definitions')
      return Promise.resolve(
        (ohneWikiRechte
          ? { modules: DEFINITIONEN.modules.filter((m) => m.key !== 'churchwiki') }
          : DEFINITIONEN) as never,
      );
    if (pfad === '/custommodules')
      return Promise.resolve([{ id: MODUL, shorty: 'website' }] as never);
    if (pfad === WERTE_PFAD) return Promise.resolve(werte.map((w) => ({ ...w })) as never);
    if (pfad === `/groups/${GRUPPE}/roles`) return Promise.resolve(ROLLEN as never);
    if (pfad === `/groups/${JUGEND}/roles`) return Promise.resolve(ROLLEN_JUGEND as never);
    if (pfad === `/groups/${GRUPPE}`)
      return Promise.resolve({ id: GRUPPE, name: 'Website' } as never);
    if (pfad === `/groups/${JUGEND}`)
      return Promise.resolve({ id: JUGEND, name: 'Website – Jugend' } as never);
    if (pfad === '/groups/hierarchies') return Promise.resolve(hierarchie as never);
    if (pfad === KAT_PFAD) return Promise.resolve(kategorien.map((k) => ({ ...k })) as never);
    if (pfad === '/wiki/categories')
      return Promise.resolve(wikiKategorien.map((k) => ({ ...k })) as never);
    const wikiSeitenPfad = /^\/wiki\/categories\/(\d+)\/pages$/.exec(pfad);
    if (wikiSeitenPfad)
      return Promise.resolve((wikiSeiten.get(Number(wikiSeitenPfad[1])) ?? []) as never);
    const rolle = Number(/group_role\/(\d+)$/.exec(pfad)?.[1]);
    return Promise.resolve(
      [rechte, entzogen].flatMap((liste, i) =>
        liste
          .filter((x) => x.rolle === rolle)
          .map((x) => ({ authId: x.authId, dataId: x.dataId, type: i === 0 ? 'grant' : 'revoke' })),
      ) as never,
    );
  });
  vi.mocked(ctAnfrage).mockImplementation((pfad: string, init) => {
    if (pfad.startsWith('/wiki/')) {
      wikiAufrufe.push(`${init?.method ?? 'GET'} ${pfad}`);
      if (wikiVerweigert) return Promise.reject(new ApiError(403, 'Nur Admin.'));
      const j = JSON.parse(String(init?.body)) as { name?: string; title?: string };
      if (pfad === '/wiki/categories') {
        const id = 301 + wikiKategorien.length;
        if (wikiIgnoriert !== 'kategorie') wikiKategorien.push({ id, name: j.name ?? '' });
        return Promise.resolve({ data: { id } } as never);
      }
      const k = Number(/categories\/(\d+)\/pages/.exec(pfad)?.[1]);
      const identifier = `seite-${k}-${(wikiSeiten.get(k) ?? []).length}`;
      if (wikiIgnoriert !== 'seite')
        wikiSeiten.set(k, [...(wikiSeiten.get(k) ?? []), { identifier, title: j.title ?? '' }]);
      return Promise.resolve({ data: { identifier } } as never);
    }
    if (pfad.startsWith(WERTE_PFAD)) {
      const methode = init?.method ?? 'GET';
      wertAufrufe.push(methode);
      const j = JSON.parse(String(init?.body)) as { id?: number; value: string };
      // Der Fehler gilt dem Leitungs-Wert; der Wert der Bildablage kommt vorher und geht durch (eigene Tests unten).
      const leitung = j.value.includes('website-leitung');
      if (leitung && wertFehler === 503) return Promise.reject(new ApiError(503, 'kurz weg'));
      if (leitung && wertFehler === 401) return Promise.reject(new ApiError(401, 'abgemeldet'));
      if (leitung) rechteBeimWertSchreiben = rechte.map((x) => ({ ...x }));
      if (methode === 'POST')
        werte.push({ id: 900 + werte.length, dataCategoryId: KAT.entwuerfe, value: j.value });
      else werte = werte.map((w) => (w.id === j.id ? { ...w, value: j.value } : w));
      return Promise.resolve(null as never);
    }
    if (pfad === KAT_PFAD) {
      const k = JSON.parse(String(init?.body)) as { shorty: string; name: string };
      kategorieAufrufe.push(`${init?.method ?? 'GET'} ${k.shorty}`);
      kategorien.push({ id: 200 + kategorien.length, shorty: k.shorty, name: k.name });
      return Promise.resolve(null as never);
    }
    schreibAufrufe += 1;
    if (scheitereBei === schreibAufrufe) return Promise.reject(new ApiError(503, 'kurz weg'));
    const rolle = Number(/group_role\/(\d+)$/.exec(pfad)?.[1]);
    if (rolle === scheitereAnRolle) return Promise.reject(new ApiError(503, 'kurz weg'));
    const j = JSON.parse(String(init?.body)) as { authId: number; dataId?: number[] };
    const methode = init?.method as 'PUT' | 'DELETE';
    aufrufe.push(`${methode} ${rolle} ${j.authId}:${j.dataId?.[0] ?? '-'}`);
    if (methode !== ignoriere) {
      const dataId = j.dataId?.[0] ?? null;
      const i = rechte.findIndex(
        (x) => x.rolle === rolle && x.authId === j.authId && x.dataId === dataId,
      );
      if (methode === 'PUT' && i < 0) rechte.push({ rolle, authId: j.authId, dataId });
      if (methode === 'DELETE' && i >= 0) rechte.splice(i, 1);
    }
    return Promise.resolve(null as never);
  });
});

const soll = (...p: [number, 'keine' | 'redakteur' | 'leitung'][]) =>
  sollRechte(
    p.map(([rolle, stufe]) => ({ rolle, stufe })),
    KAT_B,
    N,
  );
const schl = (x: Recht) => `${x.rolle}:${x.authId}:${x.dataId ?? '-'}`;
const sortiert = (l: Recht[]) => l.map(schl).sort();

describe('rechteSetzen', () => {
  it('setzt je Stufe genau das Soll an den zwei Kategorien – Leiter-Rolle Leitung, Mitarbeiter Redakteur', async () => {
    await rechteSetzen(GRUPPE, KAT, [
      { rolle: 3290, stufe: 'leitung' },
      { rolle: 3287, stufe: 'redakteur' },
      { rolle: 3296, stufe: 'keine' },
    ]);
    expect(sortiert(rechte)).toEqual(sortiert(soll([3290, 'leitung'], [3287, 'redakteur'])));
    // Der Redakteur darf in „Veröffentlicht“ nur lesen.
    const red = rechte.filter((x) => x.rolle === 3287 && x.dataId === KAT.veroeffentlicht);
    expect(red.map((x) => x.authId).sort()).toEqual([N.kategorieSehen, N.datenSehen].sort());
  });

  it('erneut setzen ändert nichts (Soll gegen Ist): keine Schreibaufrufe', async () => {
    const wahl = [
      { rolle: 3290, stufe: 'leitung' as const },
      { rolle: 3287, stufe: 'redakteur' as const },
    ];
    await rechteSetzen(GRUPPE, KAT, wahl);
    schreibAufrufe = 0;
    aufrufe = [];
    await rechteSetzen(GRUPPE, KAT, wahl);
    expect(aufrufe.filter((a) => !a.startsWith('GET'))).toEqual([]);
  });

  it('Herabstufen entzieht nur UNSERE Kategorien; Fremdes und Zusatzrechte bleiben; danach folgt ein PUT', async () => {
    rechte = [
      ...soll([3290, 'leitung']),
      r(3290, N.datenAnlegen, 999), // fremde Kategorie von Hand
      r(3290, 10119), // Zusatzrecht von Hand
    ];
    await rechteSetzen(GRUPPE, KAT, [{ rolle: 3290, stufe: 'redakteur' }]);
    expect(rechte.some((x) => x.dataId === 999)).toBe(true);
    expect(rechte.some((x) => x.authId === 10119)).toBe(true);
    expect(
      rechte.some((x) => x.dataId === KAT.veroeffentlicht && x.authId === N.datenAnlegen),
    ).toBe(false);
    const schreib = aufrufe.filter((a) => !a.startsWith('GET'));
    const letzteDelete = schreib.map((a) => a.split(' ')[0]).lastIndexOf('DELETE');
    expect(schreib[schreib.length - 1].startsWith('PUT')).toBe(true);
    expect(letzteDelete).toBeGreaterThanOrEqual(0);
    expect(letzteDelete).toBeLessThan(schreib.length - 1);
  });

  it('Rollen, die nicht zu dieser Gruppe gehören (oder nicht genannt sind), bleiben unberührt', async () => {
    rechte = [...soll([4711, 'leitung']), ...soll([3296, 'redakteur'])];
    await rechteSetzen(GRUPPE, KAT, [
      { rolle: 3290, stufe: 'redakteur' },
      { rolle: 4711, stufe: 'keine' }, // fremde Rolle – wird ignoriert
    ]);
    expect(sortiert(rechte.filter((x) => x.rolle === 4711))).toEqual(
      sortiert(soll([4711, 'leitung'])),
    );
    // Coach wird nicht genannt → bleibt, wie er ist.
    expect(sortiert(rechte.filter((x) => x.rolle === 3296))).toEqual(
      sortiert(soll([3296, 'redakteur'])),
    );
  });

  it('übernimmt ChurchTools ein PUT nicht (204 ohne Wirkung): NichtUebernommen – ein 204 ist kein Beleg', async () => {
    ignoriere = 'PUT';
    await expect(rechteSetzen(GRUPPE, KAT, [{ rolle: 3290, stufe: 'leitung' }])).rejects.toThrow(
      NichtUebernommen,
    );
  });

  it('in ChurchTools entzogen: bleibt so, das Übrige samt Leitung steht – und zuletzt sagt es, bei welcher Rolle', async () => {
    entzogen = [r(3290, N.modulSehen)];
    await expect(
      rechteSetzen(GRUPPE, KAT, [{ rolle: 3290, stufe: 'leitung' }]),
    ).rejects.toMatchObject({
      name: 'Entzogen',
      message: expect.stringMatching(/steht ein Recht von „Leiter“ als entzogen/),
    });
    expect(rechte).not.toContainEqual(r(3290, N.modulSehen));
    expect(rechte.length).toBeGreaterThan(0);
    expect(leitungAusWerten(werte)).toEqual([3290]);
  });

  it('übernimmt ChurchTools ein DELETE nicht: NichtUebernommen', async () => {
    rechte = soll([3290, 'leitung']);
    ignoriere = 'DELETE';
    await expect(rechteSetzen(GRUPPE, KAT, [{ rolle: 3290, stufe: 'keine' }])).rejects.toThrow(
      NichtUebernommen,
    );
  });

  it('vorübergehender Fehler beim Setzen: wird geworfen, nichts wird entzogen oder zurückgenommen; der nächste Versuch macht den Rest', async () => {
    rechte = [r(3290, N.datenAnlegen, KAT.veroeffentlicht)]; // soll weg (Redakteur)
    scheitereBei = 2;
    await expect(
      rechteSetzen(GRUPPE, KAT, [{ rolle: 3290, stufe: 'redakteur' }]),
    ).rejects.toMatchObject({ status: 503 });
    expect(aufrufe.some((a) => a.startsWith('DELETE'))).toBe(false);
    expect(rechte).toContainEqual(r(3290, N.datenAnlegen, KAT.veroeffentlicht));
    expect(rechte.length).toBeGreaterThan(1); // das erste PUT blieb stehen
    scheitereBei = null;
    await rechteSetzen(GRUPPE, KAT, [{ rolle: 3290, stufe: 'redakteur' }]);
    expect(sortiert(rechte)).toEqual(sortiert(soll([3290, 'redakteur'])));
  });

  it('Lesefehler: wird geworfen, es wird nichts geschrieben (kein „keine Rechte“)', async () => {
    leseFehler = true;
    await expect(rechteSetzen(GRUPPE, KAT, [{ rolle: 3290, stufe: 'leitung' }])).rejects.toThrow();
    expect(schreibAufrufe).toBe(0);
  });

  it('fehlen die Rechte des Moduls in ChurchTools: klare Meldung, nichts geschrieben', async () => {
    vi.mocked(ctDaten).mockImplementationOnce(() => Promise.resolve({ modules: [] } as never));
    await expect(rechteSetzen(GRUPPE, KAT, [{ rolle: 3290, stufe: 'leitung' }])).rejects.toThrow(
      /Die Rechte der Erweiterung „Website“ fehlen/,
    );
    expect(schreibAufrufe).toBe(0);
  });

  it('Schreiben ohne Recht: Meldung nennt „Personen administrieren“', async () => {
    await rechteSetzen(GRUPPE, KAT, [{ rolle: 3290, stufe: 'leitung' }]);
    const init = vi.mocked(ctAnfrage).mock.calls.find(([pfad]) => pfad.includes('group_role'))![1];
    expect(init?.verweigert).toMatch(/Personen administrieren/);
  });
});

/** Die Bildablage ist schon eingerichtet: Wiki-Kategorie 301 mit ihrer Seite, dazu der Wert in „Entwürfe“. */
const BILDER_SEITE = 'seite-301-0';
const bildablageVorhanden = () => {
  wikiKategorien = [{ id: BILDER, name: 'Website: Bilder · Website' }];
  wikiSeiten = new Map([[BILDER, [{ identifier: BILDER_SEITE, title: 'Bilder' }]]]);
  werte.push({
    id: 800,
    dataCategoryId: KAT.entwuerfe,
    value: JSON.stringify({
      art: 'website-bilder',
      fassung: 1,
      kategorie: BILDER,
      seite: BILDER_SEITE,
    }),
  });
};

/** Die Werte der Leitung – daneben liegt seit W4-1 der Wert der Bildablage in „Entwürfe“. */
const leitungWerte = () => werte.filter((w) => w.value.includes('"website-leitung"'));

describe('rechteSetzen – wer die Leitung ist, wird festgehalten (W3b-3)', () => {
  const WAHL = [
    { rolle: 3290, stufe: 'leitung' as const },
    { rolle: 3287, stufe: 'redakteur' as const },
    { rolle: 3296, stufe: 'keine' as const },
  ];

  it('schreibt `website-leitung` in „Entwürfe“: genau die Rollen mit Stufe Leitung', async () => {
    await rechteSetzen(GRUPPE, KAT, [...WAHL, { rolle: 3296, stufe: 'leitung' }]);
    expect(leitungAusWerten(werte)).toEqual([3290, 3296]);
    expect(leitungWerte()).toHaveLength(1);
  });

  it('erst NACH dem Setzen der Rechte – zu dem Zeitpunkt stehen sie schon so da', async () => {
    await rechteSetzen(GRUPPE, KAT, WAHL);
    expect(sortiert(rechteBeimWertSchreiben ?? [])).toEqual(
      sortiert(soll([3290, 'leitung'], [3287, 'redakteur'])),
    );
  });

  it('übernimmt ChurchTools die Rechte nicht (NichtUebernommen), wird die Leitung NICHT festgehalten', async () => {
    ignoriere = 'PUT';
    await expect(rechteSetzen(GRUPPE, KAT, WAHL)).rejects.toThrow(NichtUebernommen);
    expect(leitungWerte()).toEqual([]);
  });

  it('Rollen fremder Gruppen kommen nicht in die Leitung', async () => {
    await rechteSetzen(GRUPPE, KAT, [...WAHL, { rolle: 4711, stufe: 'leitung' }]);
    expect(leitungAusWerten(werte)).toEqual([3290]);
  });

  it('erneut mit derselben Wahl: nichts wird noch einmal geschrieben', async () => {
    await rechteSetzen(GRUPPE, KAT, WAHL);
    wertAufrufe = [];
    await rechteSetzen(GRUPPE, KAT, WAHL);
    expect(wertAufrufe).toEqual([]);
  });

  it('ändert sich die Leitung, wird der vorhandene Wert geändert – kein zweiter angelegt', async () => {
    await rechteSetzen(GRUPPE, KAT, WAHL);
    await rechteSetzen(GRUPPE, KAT, [{ rolle: 3287, stufe: 'leitung' }]);
    expect(leitungAusWerten(werte)).toEqual([3287]);
    expect(leitungWerte()).toHaveLength(1);
    // Bildablage (einmal angelegt, danach unverändert), Leitung angelegt, Leitung geändert.
    expect(wertAufrufe).toEqual(['POST', 'POST', 'PUT']);
  });

  it('scheitert das Festhalten (503): eigene Meldung – die Rechte STEHEN –, der nächste Versuch holt es nach', async () => {
    wertFehler = 503;
    const e = await rechteSetzen(GRUPPE, KAT, WAHL).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(LeitungNichtFestgehalten);
    expect((e as Error).message).toMatch(/Die Rechte sind gesetzt/);
    expect(sortiert(rechte)).toEqual(sortiert(soll([3290, 'leitung'], [3287, 'redakteur'])));
    expect(leitungWerte()).toEqual([]);
    wertFehler = null;
    await rechteSetzen(GRUPPE, KAT, WAHL);
    expect(leitungAusWerten(werte)).toEqual([3290]);
  });

  it('abgemeldet (401) beim Festhalten kommt unverändert an – nicht als „Leitung nicht festgehalten“', async () => {
    wertFehler = 401;
    await expect(rechteSetzen(GRUPPE, KAT, WAHL)).rejects.toMatchObject({ status: 401 });
  });
});

describe('ladeWerDarfWas – die Stufe kommt aus den Rechten', () => {
  it('liest die aktiven Rollen und leitet je Rolle die Stufe ab; Mischzustand als „abweicht“', async () => {
    rechte = [
      ...soll([3290, 'leitung']),
      ...soll([3287, 'redakteur']),
      r(3296, N.datenSehen, KAT.entwuerfe), // nur ein einzelnes Recht – weicht ab
    ];
    const w = await ladeWerDarfWas(GRUPPE, KAT);
    expect(w.rollen.map((x) => x.name)).toEqual(['Leiter', 'Mitarbeiter', 'Coach']); // „Alt“ ist inaktiv
    expect(w.ist).toEqual([
      { rolle: 3290, stufe: 'leitung' },
      { rolle: 3287, stufe: 'redakteur' },
      { rolle: 3296, stufe: 'abweicht' },
    ]);
  });

  it('es wird nichts geschrieben', async () => {
    await ladeWerDarfWas(GRUPPE, KAT);
    expect(schreibAufrufe).toBe(0);
  });

  it('Lesefehler wird geworfen', async () => {
    leseFehler = true;
    await expect(ladeWerDarfWas(GRUPPE, KAT)).rejects.toThrow();
  });
});

describe('ladeRollen / pruefeRechte', () => {
  it('ladeRollen: aktive Rollen mit Leiter-Kennzeichen', async () => {
    expect(await ladeRollen(GRUPPE)).toEqual([
      { id: 3290, name: 'Leiter', leitung: true },
      { id: 3287, name: 'Mitarbeiter', leitung: false },
      { id: 3296, name: 'Coach', leitung: false },
    ]);
  });

  it('pruefeRechte: nichts gesetzt → „nichts“; Soll gesetzt → null; abweichend → mit Namen', async () => {
    bildablageVorhanden();
    expect(await pruefeRechte(GRUPPE, KAT)).toEqual({ art: 'nichts' });
    rechte = [...soll([3290, 'leitung']), ...soll([3287, 'redakteur'])];
    expect(await pruefeRechte(GRUPPE, KAT)).toBeNull();
    rechte.push(r(3287, N.datenAnlegen, KAT.veroeffentlicht));
    expect(await pruefeRechte(GRUPPE, KAT)).toEqual({ art: 'abweicht', rollen: ['Mitarbeiter'] });
  });

  it('pruefeRechte: ein Lesefehler macht keinen Hinweis (und keinen Fehler)', async () => {
    leseFehler = true;
    expect(await pruefeRechte(GRUPPE, KAT)).toBeNull();
  });
});

describe('Untergruppen (W3b-4a): einrichten, nachziehen, nichts entziehen', () => {
  const UG = { id: JUGEND, name: 'Website – Jugend' };
  const WAHL_UG = [
    { rolle: 3323, stufe: 'leitung' as const },
    { rolle: 3320, stufe: 'redakteur' as const },
  ];
  /** Die Kategorie der Untergruppe, wie sie auf der Test-Instanz seit der Messung steht (117). */
  const JUGEND_DA = {
    id: 117,
    shorty: 'veroeffentlicht-g347',
    name: 'Website: Veröffentlicht · Website – Jugend',
  };
  const VOLL = (kategorie = 117): Kategorien => ({
    ...KAT_B,
    untergruppen: [{ gruppe: JUGEND, kategorie }],
  });
  const sollUG = (kategorie = 117) =>
    sollRechte(WAHL_UG, VOLL(kategorie), N, { gruppe: JUGEND, kategorie });
  const sollOber = (
    kategorie: number | null,
    ...p: [number, 'keine' | 'redakteur' | 'leitung'][]
  ) =>
    sollRechte(
      p.map(([rolle, stufe]) => ({ rolle, stufe })),
      kategorie === null ? KAT_B : VOLL(kategorie),
      N,
    );

  beforeEach(() => {
    hierarchie = [
      { groupId: GRUPPE, children: [JUGEND] },
      { groupId: JUGEND, parents: [GRUPPE], children: [360] },
    ];
    // Die Website ist eingerichtet, ihre Rollen haben ihre Stufen (Leiter = Leitung, Mitarbeiter = Redakteur).
    rechte = sollOber(null, [3290, 'leitung'], [3287, 'redakteur']);
  });

  it('noch nicht eingerichtet: legt die Kategorie an, setzt die Rechte der Untergruppe und zieht DANACH die Website-Rollen mit ihren heutigen Stufen nach', async () => {
    await untergruppeRechteSetzen(GRUPPE, KAT, UG, WAHL_UG);
    expect(kategorieAufrufe).toEqual(['POST veroeffentlicht-g347']);
    const neu = kategorien.find((k) => k.shorty === 'veroeffentlicht-g347')!.id;
    expect(sortiert(rechte)).toEqual(
      sortiert([...sollOber(neu, [3290, 'leitung'], [3287, 'redakteur']), ...sollUG(neu)]),
    );
    // Reihenfolge: erst die Rollen der Untergruppe, dann die der Website.
    const schreib = aufrufe.filter((a) => !a.startsWith('GET')).map((a) => Number(a.split(' ')[1]));
    const ersteOber = schreib.findIndex((x) => x === 3290 || x === 3287);
    const letzteUG = schreib.map((x) => x === 3323 || x === 3320).lastIndexOf(true);
    expect(ersteOber).toBeGreaterThan(letzteUG);
  });

  it('die Kategorie aus der Messung (117) wird wiederverwendet – nichts wird angelegt', async () => {
    kategorien = [BAUDIENST_KAT, JUGEND_DA];
    await untergruppeRechteSetzen(GRUPPE, KAT, UG, WAHL_UG);
    expect(kategorieAufrufe).toEqual([]);
    expect(rechte.filter((x) => x.dataId === 117).length).toBeGreaterThan(0);
  });

  it('alte Stufen der Website bleiben: eine Leiter-Rolle, die heute Redakteur ist, wird beim Nachziehen nicht zur Leitung', async () => {
    kategorien = [BAUDIENST_KAT, JUGEND_DA];
    rechte = sollOber(null, [3290, 'redakteur'], [3287, 'redakteur']);
    await untergruppeRechteSetzen(GRUPPE, KAT, UG, WAHL_UG);
    const leiter = rechte.filter((x) => x.rolle === 3290 && x.dataId === 117).map((x) => x.authId);
    expect(leiter.sort()).toEqual([N.kategorieSehen, N.datenSehen].sort());
    expect(
      rechte.some(
        (x) => x.rolle === 3290 && x.dataId === KAT.veroeffentlicht && x.authId === N.datenAnlegen,
      ),
    ).toBe(false);
  });

  it('Stufen der Website setzen entzieht keine Untergruppen-Rechte – im Gegenteil, sie gehören zum Soll', async () => {
    kategorien = [BAUDIENST_KAT, JUGEND_DA];
    rechte = [...sollOber(117, [3290, 'leitung'], [3287, 'redakteur']), ...sollUG()];
    await rechteSetzen(GRUPPE, KAT, [
      { rolle: 3290, stufe: 'leitung' },
      { rolle: 3287, stufe: 'redakteur' },
    ]);
    expect(aufrufe.filter((a) => a.startsWith('DELETE'))).toEqual([]);
    expect(sortiert(rechte)).toEqual(
      sortiert([...sollOber(117, [3290, 'leitung'], [3287, 'redakteur']), ...sollUG()]),
    );
  });

  it('Herabstufen einer Website-Rolle entzieht auch ihre Rechte an der Untergruppen-Kategorie (sie gehört uns)', async () => {
    kategorien = [BAUDIENST_KAT, JUGEND_DA];
    rechte = [...sollOber(117, [3290, 'leitung'], [3287, 'redakteur']), ...sollUG()];
    await rechteSetzen(GRUPPE, KAT, [{ rolle: 3287, stufe: 'keine' }]);
    expect(rechte.some((x) => x.rolle === 3287 && x.dataId === 117)).toBe(false);
    // Die Rollen der Untergruppe bleiben unberührt.
    expect(sortiert(rechte.filter((x) => x.rolle === 3323 || x.rolle === 3320))).toEqual(
      sortiert(sollUG()),
    );
  });

  it('erneut setzen ändert nichts (Soll gegen Ist)', async () => {
    kategorien = [BAUDIENST_KAT, JUGEND_DA];
    await untergruppeRechteSetzen(GRUPPE, KAT, UG, WAHL_UG);
    aufrufe = [];
    await untergruppeRechteSetzen(GRUPPE, KAT, UG, WAHL_UG);
    expect(aufrufe.filter((a) => !a.startsWith('GET'))).toEqual([]);
  });

  it('die Leitung der Untergruppe wird je Gruppe festgehalten – der Wert der Website bleibt unberührt', async () => {
    kategorien = [BAUDIENST_KAT, JUGEND_DA];
    await rechteSetzen(GRUPPE, KAT, [{ rolle: 3290, stufe: 'leitung' }]);
    await untergruppeRechteSetzen(GRUPPE, KAT, UG, WAHL_UG);
    expect(leitungAusWerten(werte)).toEqual([3290]);
    expect(leitungAusWerten(werte, JUGEND)).toEqual([3323]);
  });

  it('Website-Rollen nachziehen scheitert: eigene Meldung – die Untergruppe IST eingerichtet; der nächste Versuch holt den Rest nach', async () => {
    kategorien = [BAUDIENST_KAT, JUGEND_DA];
    scheitereAnRolle = 3290;
    const e = await untergruppeRechteSetzen(GRUPPE, KAT, UG, WAHL_UG).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(WebsiteNichtNachgezogen);
    expect((e as Error).message).toMatch(/„Website – Jugend“ ist eingerichtet/);
    expect(sortiert(rechte.filter((x) => x.rolle === 3323 || x.rolle === 3320))).toEqual(
      sortiert(sollUG()),
    );
    expect(leitungAusWerten(werte, JUGEND)).toBeNull(); // erst nach dem Nachziehen
    scheitereAnRolle = null;
    await untergruppeRechteSetzen(GRUPPE, KAT, UG, WAHL_UG);
    expect(sortiert(rechte)).toEqual(
      sortiert([...sollOber(117, [3290, 'leitung'], [3287, 'redakteur']), ...sollUG()]),
    );
  });

  it('in ChurchTools entzogen, bei Untergruppe und Website: alle Schritte laufen, die Leitung steht, beide Rollen werden genannt', async () => {
    kategorien = [BAUDIENST_KAT, JUGEND_DA];
    entzogen = [r(3323, N.modulSehen), r(3290, N.kategorieSehen, 117)];
    const e = await untergruppeRechteSetzen(GRUPPE, KAT, UG, WAHL_UG).catch((x: unknown) => x);
    expect(e).toMatchObject({ name: 'Entzogen' });
    expect((e as Error).message).toMatch(/2 Rechte von „Leiter \(Website – Jugend\)“ und „Leiter“/);
    const ohneEntzug = [
      ...sollOber(117, [3290, 'leitung'], [3287, 'redakteur']),
      ...sollUG(),
    ].filter(
      (x) => !entzogen.some((y) => JSON.stringify(sortiert([x])) === JSON.stringify(sortiert([y]))),
    );
    expect(sortiert(rechte)).toEqual(sortiert(ohneEntzug));
    expect(leitungAusWerten(werte, JUGEND)).not.toBeNull();
  });

  it('Rechte der Untergruppe scheitern: NICHT als „eingerichtet“ gemeldet, die Website-Rollen werden nicht angefasst', async () => {
    kategorien = [BAUDIENST_KAT, JUGEND_DA];
    scheitereAnRolle = 3323;
    await expect(untergruppeRechteSetzen(GRUPPE, KAT, UG, WAHL_UG)).rejects.toMatchObject({
      status: 503,
    });
    expect(aufrufe.some((a) => / (3290|3287) /.test(a) && !a.startsWith('GET'))).toBe(false);
  });

  it('keine direkte Untergruppe (mehr): nichts wird angelegt oder gesetzt', async () => {
    hierarchie = [];
    await expect(untergruppeRechteSetzen(GRUPPE, KAT, UG, WAHL_UG)).rejects.toMatchObject({
      status: 409,
    });
    expect(kategorieAufrufe).toEqual([]);
    expect(schreibAufrufe).toBe(0);
  });

  it('ladeWerDarfWas: die Untergruppe mit Name, Rollen und Stufen; nicht eingerichtet = ohne Kategorie, Enkel nicht', async () => {
    let w = await ladeWerDarfWas(GRUPPE, KAT);
    expect(w.untergruppen).toEqual([
      {
        gruppe: JUGEND,
        name: 'Website – Jugend',
        kategorie: null,
        rollen: [
          { id: 3323, name: 'Leiter', leitung: true },
          { id: 3320, name: 'Mitarbeiter', leitung: false },
        ],
        ist: [],
      },
    ]);
    kategorien = [BAUDIENST_KAT, JUGEND_DA];
    rechte = [...sollOber(117, [3290, 'leitung'], [3287, 'redakteur']), ...sollUG()];
    w = await ladeWerDarfWas(GRUPPE, KAT);
    expect(w.ist.map((x) => x.stufe)).toEqual(['leitung', 'redakteur', 'keine']);
    expect(w.untergruppen[0].ist).toEqual([
      { rolle: 3323, stufe: 'leitung' },
      { rolle: 3320, stufe: 'redakteur' },
    ]);
  });

  it('pruefeRechte: nicht eingerichtete Untergruppe → Hinweis; eingerichtet → keiner; fehlt den Website-Rollen das Recht an ihr → „weicht ab“', async () => {
    bildablageVorhanden();
    expect(await pruefeRechte(GRUPPE, KAT)).toEqual({
      art: 'untergruppen',
      untergruppen: [{ name: 'Website – Jugend', art: 'nicht-eingerichtet' }],
    });
    kategorien = [BAUDIENST_KAT, JUGEND_DA];
    rechte = [...sollOber(117, [3290, 'leitung'], [3287, 'redakteur']), ...sollUG()];
    expect(await pruefeRechte(GRUPPE, KAT)).toBeNull();
    rechte = [...sollOber(null, [3290, 'leitung'], [3287, 'redakteur']), ...sollUG()];
    expect(await pruefeRechte(GRUPPE, KAT)).toEqual({
      art: 'abweicht',
      rollen: ['Leiter', 'Mitarbeiter'],
    });
  });

  it('pruefeRechte: Lesefehler der Hierarchie → kein Hinweis (vorübergehend ist nicht ungültig)', async () => {
    // Alles andere wie sonst – nur die Hierarchie antwortet nicht. Ohne sie: Hinweis „nicht eingerichtet“ (Gegenstück oben).
    const sonst = vi.mocked(ctDaten).getMockImplementation()!;
    vi.mocked(ctDaten).mockImplementation((pfad: string) =>
      pfad === '/groups/hierarchies' ? Promise.reject(new ApiError(504, 'weg')) : sonst(pfad),
    );
    expect(await pruefeRechte(GRUPPE, KAT)).toBeNull();
    expect(aufrufe).toContain('GET /permissions/definitions');
  });
});

describe('Bildablage (W4-1, E-W33): sicherstellen, Rechte daran, Startprüfung', () => {
  const WAHL = [
    { rolle: 3290, stufe: 'leitung' as const },
    { rolle: 3287, stufe: 'redakteur' as const },
    { rolle: 3296, stufe: 'keine' as const },
  ];
  const wikiRechte = (rolle: number) =>
    rechte.filter(
      (x) => x.rolle === rolle && (x.authId === N.wikiSehen || x.authId === N.wikiBearbeiten),
    );
  const bilderWerte = () => werte.filter((w) => w.value.includes('"website-bilder"'));

  it('„Rechte setzen“ legt zuerst die Bildablage an (Kategorie, Seite „Bilder“, Wert) und setzt DANN die Rechte – Redakteur wie Leitung bekommen beide Wiki-Rechte', async () => {
    await rechteSetzen(GRUPPE, KAT, WAHL);
    expect(wikiKategorien).toEqual([{ id: BILDER, name: 'Website: Bilder · Website' }]);
    expect(wikiSeiten.get(BILDER)).toHaveLength(1);
    expect(bilderWerte()).toHaveLength(1);
    // Das allererste Schreiben ist das Anlegen der Wiki-Kategorie – vor jedem Recht.
    expect(vi.mocked(ctAnfrage).mock.calls[0][0]).toBe('/wiki/categories');
    expect(sortiert(wikiRechte(3290))).toEqual(
      sortiert([r(3290, N.wikiSehen, BILDER), r(3290, N.wikiBearbeiten, BILDER)]),
    );
    expect(wikiRechte(3287)).toHaveLength(2);
    expect(wikiRechte(3296)).toEqual([]); // „Kein Zugriff“
    expect(sortiert(rechte)).toEqual(sortiert(soll([3290, 'leitung'], [3287, 'redakteur'])));
  });

  it('erneut: die Bildablage wird wiederverwendet – nichts Neues im Wiki, kein neuer Wert', async () => {
    await rechteSetzen(GRUPPE, KAT, WAHL);
    wikiAufrufe = [];
    await rechteSetzen(GRUPPE, KAT, WAHL);
    expect(wikiAufrufe).toEqual([]);
    expect(wikiKategorien).toHaveLength(1);
    expect(bilderWerte()).toHaveLength(1);
  });

  it('Herabstufen auf „Kein Zugriff“ entzieht die Wiki-Rechte; Wiki-Rechte an einer FREMDEN Kategorie bleiben', async () => {
    rechte = [r(3287, N.wikiSehen, 555), r(3287, N.wikiBearbeiten, 555)];
    await rechteSetzen(GRUPPE, KAT, [{ rolle: 3287, stufe: 'redakteur' }]);
    expect(wikiRechte(3287)).toHaveLength(4);
    await rechteSetzen(GRUPPE, KAT, [{ rolle: 3287, stufe: 'keine' }]);
    expect(wikiRechte(3287).map((x) => x.dataId)).toEqual([555, 555]);
  });

  it('mit eingerichteter Untergruppe: „Rechte setzen“ der Website entzieht die Wiki-Rechte nicht wieder (`bilder` geht beim Zusammenbauen nicht verloren)', async () => {
    hierarchie = [
      { groupId: GRUPPE, children: [JUGEND] },
      { groupId: JUGEND, parents: [GRUPPE] },
    ];
    kategorien = [
      {
        id: 117,
        shorty: 'veroeffentlicht-g347',
        name: 'Website: Veröffentlicht · Website – Jugend',
      },
    ];
    await rechteSetzen(GRUPPE, KAT, WAHL);
    expect(aufrufe.filter((a) => a.startsWith('DELETE'))).toEqual([]);
    await rechteSetzen(GRUPPE, KAT, WAHL);
    expect(aufrufe.filter((a) => a.startsWith('DELETE'))).toEqual([]);
    expect(wikiRechte(3290)).toHaveLength(2);
  });

  it('Untergruppe einrichten: auch ihre Rollen bekommen die Wiki-Rechte; die Bildablage entsteht, wenn sie fehlt', async () => {
    hierarchie = [
      { groupId: GRUPPE, children: [JUGEND] },
      { groupId: JUGEND, parents: [GRUPPE] },
    ];
    rechte = [];
    await untergruppeRechteSetzen(GRUPPE, KAT, { id: JUGEND, name: 'Website – Jugend' }, [
      { rolle: 3323, stufe: 'leitung' },
      { rolle: 3320, stufe: 'redakteur' },
    ]);
    expect(wikiKategorien).toHaveLength(1);
    expect(wikiRechte(3323)).toHaveLength(2);
    expect(wikiRechte(3320)).toHaveLength(2);
    // Die Website-Rollen (hier ohne Rechte = „Kein Zugriff“) bekommen nichts.
    expect(wikiRechte(3290)).toEqual([]);
  });

  it('403 beim Anlegen im Wiki: verständliche Meldung (nur Admin), und es wird KEIN Recht gesetzt', async () => {
    wikiVerweigert = true;
    await expect(rechteSetzen(GRUPPE, KAT, WAHL)).rejects.toMatchObject({ status: 403 });
    expect(vi.mocked(ctAnfrage).mock.calls[0][1]?.verweigert).toMatch(
      /nur, wer in ChurchTools Wiki-Kategorien anlegen darf/,
    );
    expect(schreibAufrufe).toBe(0);
    expect(bilderWerte()).toEqual([]);
  });

  it('ChurchTools meldet „angelegt“, die Kategorie fehlt aber in der Liste: wirft, kein Wert, kein Recht', async () => {
    wikiIgnoriert = 'kategorie';
    await expect(rechteSetzen(GRUPPE, KAT, WAHL)).rejects.toMatchObject({ status: 502 });
    expect(bilderWerte()).toEqual([]);
    expect(schreibAufrufe).toBe(0);
  });

  it('fehlen die Wiki-Rechte in den Definitionen: klare Meldung, nichts wird angelegt oder gesetzt', async () => {
    ohneWikiRechte = true;
    await expect(rechteSetzen(GRUPPE, KAT, WAHL)).rejects.toThrow(/Wiki-Rechte/);
    expect(wikiAufrufe).toEqual([]);
    expect(schreibAufrufe).toBe(0);
  });

  it('Lesen legt nichts an: ladeWerDarfWas/pruefeRechte ohne Wert melden „nicht eingerichtet“ und schreiben nie', async () => {
    rechte = soll([3290, 'leitung'], [3287, 'redakteur']).filter(
      (x) => x.authId !== N.wikiSehen && x.authId !== N.wikiBearbeiten,
    );
    const w = await ladeWerDarfWas(GRUPPE, KAT);
    expect(w.bildablage).toBe(false);
    expect(await pruefeRechte(GRUPPE, KAT)).toEqual({ art: 'bildablage' });
    expect(wikiAufrufe).toEqual([]);
    expect(schreibAufrufe).toBe(0);
    expect(werte).toEqual([]);
  });

  it('Bildablage da, aber den Rollen fehlen die Wiki-Rechte: der gewöhnliche Hinweis „Rechte weichen ab“ (gewollt), kein Bildablage-Hinweis', async () => {
    await rechteSetzen(GRUPPE, KAT, WAHL);
    rechte = rechte.filter((x) => !(x.rolle === 3287 && x.authId === N.wikiBearbeiten));
    expect(await pruefeRechte(GRUPPE, KAT)).toEqual({ art: 'abweicht', rollen: ['Mitarbeiter'] });
    expect((await ladeWerDarfWas(GRUPPE, KAT)).bildablage).toBe(true);
  });

  it('Lesefehler: kein Hinweis (wie bisher)', async () => {
    leseFehler = true;
    expect(await pruefeRechte(GRUPPE, KAT)).toBeNull();
  });
});

describe('Status des Bau-Dienstes (W5-4a): nachrüsten über „Rechte setzen“, Hinweis beim Start', () => {
  const WAHL = [
    { rolle: 3290, stufe: 'leitung' as const },
    { rolle: 3287, stufe: 'redakteur' as const },
    { rolle: 3296, stufe: 'keine' as const },
  ];
  const neueId = () => kategorien.find((k) => k.shorty === 'baudienst-g344')!.id;
  const baudienstRechte = (rolle: number) =>
    rechte.filter((x) => x.rolle === rolle && x.dataId === neueId());
  const POST_BAUDIENST = 'POST baudienst-g344';

  /** Eine schon eingerichtete Website von VOR W5-4a: Entwürfe und Veröffentlicht da, die Status-Kategorie nicht. */
  beforeEach(() => {
    kategorien = [];
    // Die Bildablage ist (wie bei jeder Website von vor W5-4a) schon da – hier geht es nur um die Status-Kategorie.
    wikiKategorien = [{ id: BILDER, name: 'Website: Bilder · Website' }];
    wikiSeiten.set(BILDER, [{ identifier: 'seite-1', title: 'Bilder' }]);
    werte = [
      {
        id: 700,
        dataCategoryId: KAT.entwuerfe,
        value: JSON.stringify({
          art: 'website-bilder',
          fassung: 1,
          kategorie: BILDER,
          seite: 'seite-1',
        }),
      },
    ];
  });

  it('„Rechte setzen“ legt die fehlende Kategorie an – und DANN lesen alle Rollen mit Zugriff sie (nur lesen), „Kein Zugriff“ nichts', async () => {
    await rechteSetzen(GRUPPE, KAT, WAHL);
    expect(kategorieAufrufe).toEqual([POST_BAUDIENST]);
    const neu = kategorien.find((k) => k.shorty === 'baudienst-g344')!;
    expect(neu.name).toBe('Website: Bau-Dienst · Website');
    // Der Redakteur liest nur; die Leitung schreibt zusätzlich ihren Wunsch an den Bau-Dienst (anlegen + ändern, W5-4b-2).
    expect(
      baudienstRechte(3287)
        .map((x) => x.authId)
        .sort(),
    ).toEqual([N.kategorieSehen, N.datenSehen].sort());
    expect(
      baudienstRechte(3290)
        .map((x) => x.authId)
        .sort(),
    ).toEqual([N.kategorieSehen, N.datenSehen, N.datenAnlegen, N.datenAendern].sort());
    expect(baudienstRechte(3296)).toEqual([]);
    // Niemand bekommt Löschen an der Status-Kategorie, und kein Redakteur Anlegen/Ändern.
    expect(rechte.some((x) => x.dataId === neu.id && x.authId === N.datenLoeschen)).toBe(false);
    expect(
      rechte.some(
        (x) =>
          x.rolle === 3287 &&
          x.dataId === neu.id &&
          (x.authId === N.datenAnlegen || x.authId === N.datenAendern),
      ),
    ).toBe(false);
  });

  it('die Kategorie entsteht VOR den Rechten (sonst gäbe es nichts, woran man sie vergibt)', async () => {
    await rechteSetzen(GRUPPE, KAT, WAHL);
    const ersteRechtZeile = aufrufe.findIndex((a) => /^(PUT|DELETE) /.test(a));
    expect(ersteRechtZeile).toBeGreaterThan(-1);
    expect(kategorieAufrufe).toEqual([POST_BAUDIENST]);
    expect(rechte.some((x) => x.dataId === kategorien[0].id)).toBe(true);
  });

  it('erneut setzen legt nichts doppelt an und ändert keine Rechte', async () => {
    await rechteSetzen(GRUPPE, KAT, WAHL);
    kategorieAufrufe.length = 0;
    aufrufe = [];
    await rechteSetzen(GRUPPE, KAT, WAHL);
    expect(kategorieAufrufe).toEqual([]);
    expect(aufrufe.filter((a) => /^(PUT|DELETE) /.test(a))).toEqual([]);
  });

  it('eine schon vorhandene Kategorie (kleinste ID bei Doppelanlage) wird wiederverwendet, nichts angelegt', async () => {
    kategorien = [
      { id: 270, shorty: 'baudienst-g344', name: 'doppelt' },
      { ...BAUDIENST_KAT, id: 260 },
    ];
    await rechteSetzen(GRUPPE, KAT, WAHL);
    expect(kategorieAufrufe).toEqual([]);
    expect(rechte.some((x) => x.dataId === 260)).toBe(true);
    expect(rechte.some((x) => x.dataId === 270)).toBe(false);
  });

  it('Untergruppe einrichten: auch ihre Rollen lesen die Status-Kategorie (die Rollen aller Bereiche sehen den Reiter)', async () => {
    hierarchie = [
      { groupId: GRUPPE, children: [JUGEND] },
      { groupId: JUGEND, parents: [GRUPPE] },
    ];
    await untergruppeRechteSetzen(GRUPPE, KAT, { id: JUGEND, name: 'Website – Jugend' }, [
      { rolle: 3323, stufe: 'leitung' },
      { rolle: 3320, stufe: 'redakteur' },
    ]);
    expect(kategorieAufrufe).toContain(POST_BAUDIENST);
    for (const rolle of [3323, 3320])
      expect(
        baudienstRechte(rolle)
          .map((x) => x.authId)
          .sort(),
      ).toEqual([N.kategorieSehen, N.datenSehen].sort());
  });

  it('Lesen legt nichts an: ladeWerDarfWas meldet `baudienst: false`, pruefeRechte den Hinweis – kein Schreibaufruf', async () => {
    rechte = soll([3290, 'leitung'], [3287, 'redakteur']).filter((x) => x.dataId !== BAUDIENST);
    kategorien = [];
    const w = await ladeWerDarfWas(GRUPPE, KAT);
    expect(w.baudienst).toBe(false);
    expect(await pruefeRechte(GRUPPE, KAT)).toEqual({ art: 'baudienst' });
    expect(kategorieAufrufe).toEqual([]);
    expect(schreibAufrufe).toBe(0);
  });

  it('Kategorie da, aber einer Rolle fehlt das Lesen: der gewöhnliche Hinweis „Rechte weichen ab“, kein Hinweis auf eine fehlende Kategorie', async () => {
    kategorien = [{ ...BAUDIENST_KAT }];
    rechte = soll([3290, 'leitung'], [3287, 'redakteur']).filter(
      (x) => !(x.rolle === 3287 && x.dataId === BAUDIENST),
    );
    expect(await pruefeRechte(GRUPPE, KAT)).toEqual({ art: 'abweicht', rollen: ['Mitarbeiter'] });
    expect((await ladeWerDarfWas(GRUPPE, KAT)).baudienst).toBe(true);
  });

  it('W5-4b-2: die Abweichungs-Erkennung kennt das neue Soll – eine Leitung von VOR dem Knopf (nur Lesen) weicht ab, mit dem Soll gibt es keinen Hinweis', async () => {
    kategorien = [{ ...BAUDIENST_KAT }];
    rechte = soll([3290, 'leitung'], [3287, 'redakteur']);
    expect(await pruefeRechte(GRUPPE, KAT)).toBeNull();
    rechte = rechte.filter(
      (x) =>
        !(
          x.rolle === 3290 &&
          x.dataId === BAUDIENST &&
          (x.authId === N.datenAnlegen || x.authId === N.datenAendern)
        ),
    );
    expect(await pruefeRechte(GRUPPE, KAT)).toEqual({ art: 'abweicht', rollen: ['Leiter'] });
    // „Rechte setzen“ zieht sie nach – danach stimmt es wieder.
    await rechteSetzen(GRUPPE, KAT, [
      { rolle: 3290, stufe: 'leitung' },
      { rolle: 3287, stufe: 'redakteur' },
    ]);
    expect(await pruefeRechte(GRUPPE, KAT)).toBeNull();
    expect(
      baudienstRechte(3290)
        .map((x) => x.authId)
        .sort(),
    ).toEqual([N.kategorieSehen, N.datenSehen, N.datenAnlegen, N.datenAendern].sort());
  });

  it('ein Fehler beim Anlegen der Kategorie (403 / 503) wirft und setzt keine Rechte', async () => {
    vi.mocked(ctAnfrage).mockImplementationOnce(() =>
      Promise.reject(new ApiError(403, 'Nur Admin.')),
    );
    await expect(rechteSetzen(GRUPPE, KAT, WAHL)).rejects.toMatchObject({ status: 403 });
    expect(schreibAufrufe).toBe(0);
  });
});

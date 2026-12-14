import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  kategorieNamenNachziehen,
  kategorieSuchen,
  modulSuchen,
  nachleseUrteil,
  type KategorieAngabe,
  type KategorieEintrag,
  type ModulPort,
} from './modulDaten';

function port(antworten: Record<string, unknown>): ModulPort {
  return {
    kuerzel: () => 'dienstplaner',
    daten: <T>(pfad: string) => Promise.resolve(antworten[pfad] as T),
    schreibe: () => Promise.resolve(),
    fehler: (status, meldung) => Object.assign(new Error(meldung), { status }),
    istKeinRecht: () => false,
    istNichtGefunden: () => false,
  };
}

describe('kategorieSuchen', () => {
  it('dasselbe Kürzel zweimal (ChurchTools nimmt das an, gemessen 14.10.2026) → immer die kleinste ID', async () => {
    const liste = [
      { id: 27, shorty: 'dienstplaner-entwuerfe-3' },
      { id: 5, shorty: 'anderes' },
      { id: 24, shorty: 'dienstplaner-entwuerfe-3' },
    ];
    const p = port({ '/custommodules/16/customdatacategories': liste });
    expect(await kategorieSuchen(p, 16, 'dienstplaner-entwuerfe-3')).toBe(24);
    // Reihenfolge der Antwort spielt keine Rolle – jedes Gerät nimmt dieselbe.
    const p2 = port({ '/custommodules/16/customdatacategories': [...liste].reverse() });
    expect(await kategorieSuchen(p2, 16, 'dienstplaner-entwuerfe-3')).toBe(24);
  });

  it('nicht da oder nicht zu sehen (leere Liste) → null', async () => {
    const p = port({ '/custommodules/16/customdatacategories': [] });
    expect(await kategorieSuchen(p, 16, 'dienstplaner-entwuerfe-3')).toBeNull();
    expect(await kategorieSuchen(port({}), 16, 'x')).toBeNull();
  });
});

describe('modulSuchen', () => {
  it('kein Modul mit dem Kürzel → 404 mit dem Namen des Aufrufers, nicht fest „Musik App“', async () => {
    const p = port({ '/custommodules': [{ id: 10, shorty: 'musik-app' }] });
    await expect(modulSuchen(p, 'Der Dienstplaner')).rejects.toMatchObject({
      status: 404,
      message: 'Der Dienstplaner ist in ChurchTools nicht zu finden.',
    });
    const q = port({ '/custommodules': [{ id: 16, shorty: 'dienstplaner' }] });
    expect(await modulSuchen(q, 'Der Dienstplaner')).toBe(16);
  });
});

describe('nachleseUrteil – das Urteil nach dem Nachlesen (eine Regel für alle versionierten Werte)', () => {
  const neu = { version: 3, zeit: '2026-11-20T10:00:00.000Z' };

  it('genau unser Stand (Version UND Zeit) → angekommen', () => {
    expect(nachleseUrteil({ ...neu }, neu, true, 'nicht-angekommen')).toBe('ok');
  });

  it('die Sonderbedingung der Art entscheidet mit: gleicher Stand, aber nicht „gleich“ → Konflikt, nicht angekommen', () => {
    expect(nachleseUrteil({ ...neu }, neu, false, 'nicht-angekommen')).toBe('konflikt');
  });

  it('gleiche Version, andere Zeit (ein anderer war gleichzeitig dran) → Konflikt', () => {
    expect(nachleseUrteil({ version: 3, zeit: '2026-11-20T11:00:00.000Z' }, neu, true, 'x')).toBe(
      'konflikt',
    );
  });

  it('höhere Version → Konflikt', () => {
    expect(nachleseUrteil({ version: 4, zeit: neu.zeit }, neu, true, 'x')).toBe('konflikt');
  });

  it('niedrigere Version oder nichts → der Grund, den der Aufrufer für „nicht da“ nennt', () => {
    expect(nachleseUrteil({ version: 2, zeit: neu.zeit }, neu, true, 'nicht-angekommen')).toBe(
      'nicht-angekommen',
    );
    expect(nachleseUrteil(null, neu, true, 'voruebergehend')).toBe('voruebergehend');
  });
});

/**
 * **Den Namen vorhandener Kategorien nachziehen** (Bauplan Z-K). Ein Anschluss, der sich wie ChurchTools verhält: Die Liste hält
 * den Stand, ein `PUT` ändert dort den Namen (gemessen 14.12.2026: nur der Name, alles andere bleibt) – und schreibt jeden
 * Aufruf mit, damit die Tests sehen, **ob** und **was** geschrieben wurde.
 */
describe('kategorieNamenNachziehen', () => {
  afterEach(() => vi.restoreAllMocks());

  type Aufruf = { methode: string; pfad: string; json?: unknown };
  const LISTE = '/custommodules/16/customdatacategories';
  const alt = (): KategorieEintrag[] => [
    {
      id: 33,
      shorty: 'dienstplaner-entwuerfe-3',
      name: 'Entwürfe Technik',
      description: 'Entwürfe.',
    },
    { id: 114, shorty: 'dienstplaner-einstellungen', name: 'Einstellungen', description: 'Einst.' },
    { id: 148, shorty: 'dienstplaner-propresenter', name: 'ProPresenter', description: null },
  ];
  const SOLL: KategorieAngabe[] = [
    {
      kuerzel: 'dienstplaner-entwuerfe-3',
      name: 'Dienstplaner: Entwürfe Technik',
      beschreibung: 'neu!',
    },
    {
      kuerzel: 'dienstplaner-einstellungen',
      name: 'Dienstplaner: Einstellungen',
      beschreibung: 'neu!',
    },
    {
      kuerzel: 'dienstplaner-propresenter',
      name: 'Dienstplaner: ProPresenter',
      beschreibung: 'neu!',
    },
  ];

  function chur(
    start: KategorieEintrag[] = alt(),
    wie: {
      leseFehlerBeim?: number; // das n-te Lesen wirft (1 = das erste)
      schreibFehler?: (n: number) => boolean; // der n-te PUT wirft
      ignoriert?: boolean; // 200, aber nichts ändert sich
    } = {},
  ) {
    const aufrufe: Aufruf[] = [];
    let lesen = 0;
    let schreiben = 0;
    const p: ModulPort = {
      kuerzel: () => 'dienstplaner',
      daten: <T>(pfad: string) => {
        aufrufe.push({ methode: 'GET', pfad });
        lesen++;
        if (wie.leseFehlerBeim === lesen) return Promise.reject(new Error('Netz weg'));
        return Promise.resolve(structuredClone(start) as T);
      },
      schreibe: (pfad, auftrag) => {
        aufrufe.push({ methode: auftrag.method, pfad, json: auftrag.json });
        schreiben++;
        if (wie.schreibFehler?.(schreiben)) return Promise.reject(new Error('503'));
        if (!wie.ignoriert) {
          const j = auftrag.json as { id: number; name: string };
          const k = start.find((x) => x.id === j.id);
          if (k) k.name = j.name;
        }
        return Promise.resolve();
      },
      fehler: (status, meldung) => Object.assign(new Error(meldung), { status }),
      istKeinRecht: () => false,
      istNichtGefunden: () => false,
    };
    const puts = () => aufrufe.filter((a) => a.methode === 'PUT');
    return { p, start, aufrufe, puts };
  }

  it('Name weicht ab + Recht auf diese ID → PUT mit vollem Rumpf, danach Nachlesen; ID, Kürzel und Beschreibung bleiben', async () => {
    const c = chur();
    const n = await kategorieNamenNachziehen(c.p, 16, SOLL, [33, 114, 148]);
    expect(n).toBe(3);
    expect(c.puts()).toHaveLength(3);
    expect(c.puts()[0]).toEqual({
      methode: 'PUT',
      pfad: `${LISTE}/33`,
      // Beschreibung und Kürzel kommen aus dem, was ChurchTools hat – nicht aus der Angabe der App (nur der Name ist neu).
      json: {
        id: 33,
        customModuleId: 16,
        shorty: 'dienstplaner-entwuerfe-3',
        name: 'Dienstplaner: Entwürfe Technik',
        description: 'Entwürfe.',
      },
    });
    // Eine leere Beschreibung bleibt leer (null), wird nicht zu „undefined“ (der PUT ersetzt den ganzen Datensatz).
    expect(c.puts()[2].json).toMatchObject({ id: 148, description: null });
    // Zuerst gelesen, dann geschrieben, danach nachgelesen.
    expect(c.aufrufe.map((a) => a.methode)).toEqual(['GET', 'PUT', 'PUT', 'PUT', 'GET']);
    expect(c.start.map((k) => k.name)).toEqual([
      'Dienstplaner: Entwürfe Technik',
      'Dienstplaner: Einstellungen',
      'Dienstplaner: ProPresenter',
    ]);
    expect(c.start.map((k) => k.shorty)).toEqual([
      'dienstplaner-entwuerfe-3',
      'dienstplaner-einstellungen',
      'dienstplaner-propresenter',
    ]);
  });

  it('ohne das Recht für genau diese ID: kein PUT – andere IDs im Recht helfen nicht', async () => {
    const c = chur();
    expect(await kategorieNamenNachziehen(c.p, 16, SOLL, [114])).toBe(1);
    expect(c.puts().map((a) => a.pfad)).toEqual([`${LISTE}/114`]);
    expect(c.start.find((k) => k.id === 33)?.name).toBe('Entwürfe Technik');
  });

  it('gar kein Recht: keine einzige Anfrage, nicht einmal das Lesen', async () => {
    const c = chur();
    expect(await kategorieNamenNachziehen(c.p, 16, SOLL, [])).toBe(0);
    expect(c.aufrufe).toEqual([]);
  });

  it('Name schon richtig → kein PUT, kein Nachlesen', async () => {
    const c = chur(alt().map((k, i) => ({ ...k, name: SOLL[i].name })));
    expect(await kategorieNamenNachziehen(c.p, 16, SOLL, [33, 114, 148])).toBe(0);
    expect(c.aufrufe.map((a) => a.methode)).toEqual(['GET']);
  });

  it('Lesefehler → nie ein Schreiben, kein Wurf, eine Warnung ohne Namen', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const c = chur(alt(), { leseFehlerBeim: 1 });
    await expect(kategorieNamenNachziehen(c.p, 16, SOLL, [33, 114, 148])).resolves.toBe(0);
    expect(c.puts()).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).not.toMatch(/Technik|Entwürfe/);
  });

  it('PUT scheitert → kein Wurf, KEIN zweiter Versuch und auch keine weitere Kategorie (der Lauf endet)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const c = chur(alt(), { schreibFehler: () => true });
    await expect(kategorieNamenNachziehen(c.p, 16, SOLL, [33, 114, 148])).resolves.toBe(0);
    expect(c.puts()).toHaveLength(1);
    // Nichts geschrieben → auch nichts nachzulesen.
    expect(c.aufrufe.filter((a) => a.methode === 'GET')).toHaveLength(1);
  });

  it('der zweite PUT scheitert → der erste gilt (nachgelesen), der dritte wird nicht versucht', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const c = chur(alt(), { schreibFehler: (n) => n === 2 });
    expect(await kategorieNamenNachziehen(c.p, 16, SOLL, [33, 114, 148])).toBe(1);
    expect(c.puts()).toHaveLength(2);
    expect(c.start.map((k) => k.name)).toEqual([
      'Dienstplaner: Entwürfe Technik',
      'Einstellungen',
      'ProPresenter',
    ]);
  });

  it('ChurchTools antwortet 200, der Name ist beim Nachlesen aber alt → nicht als geschafft gezählt, Warnung', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const c = chur(alt(), { ignoriert: true });
    expect(await kategorieNamenNachziehen(c.p, 16, SOLL, [33, 114, 148])).toBe(0);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('das Nachlesen scheitert → kein Wurf (die Namen sind geschrieben, nur nicht belegt)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const c = chur(alt(), { leseFehlerBeim: 2 });
    await expect(kategorieNamenNachziehen(c.p, 16, SOLL, [33, 114, 148])).resolves.toBe(0);
    expect(c.puts()).toHaveLength(3);
  });

  it('dasselbe Kürzel zweimal → nur die Kategorie, die auch alle anderen nehmen (kleinste ID)', async () => {
    const c = chur([
      { id: 40, shorty: 'dienstplaner-einstellungen', name: 'Einstellungen', description: 'b' },
      { id: 27, shorty: 'dienstplaner-einstellungen', name: 'Einstellungen', description: 'a' },
    ]);
    await kategorieNamenNachziehen(c.p, 16, SOLL, [27, 40]);
    expect(c.puts().map((a) => a.pfad)).toEqual([`${LISTE}/27`]);
  });

  it('Kategorien, die nicht zu den Angaben gehören (anderes Kürzel), bleiben unberührt', async () => {
    const c = chur([
      ...alt(),
      { id: 200, shorty: 'fremde-kategorie', name: 'Fremd', description: '' },
    ]);
    await kategorieNamenNachziehen(c.p, 16, SOLL, [33, 114, 148, 200]);
    expect(c.start.find((k) => k.id === 200)?.name).toBe('Fremd');
    expect(c.puts().map((a) => (a.json as { id: number }).id)).not.toContain(200);
  });

  it('eine Angabe ohne vorhandene Kategorie (noch nicht eingerichtet) legt nichts an', async () => {
    const c = chur([]);
    expect(await kategorieNamenNachziehen(c.p, 16, SOLL, [33])).toBe(0);
    expect(c.aufrufe.map((a) => a.methode)).toEqual(['GET']);
  });
});

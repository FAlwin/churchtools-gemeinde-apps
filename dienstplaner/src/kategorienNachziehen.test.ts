import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _bremseLoesen, _vergissCsrf } from '@ui/ct/verbindung';
import { _vergissModul } from './ladeEntwuerfe';
import { _vergissNachziehen, kategorienNachziehen, sollKategorien } from './kategorienNachziehen';
import { startFuer } from './start.testutil';

/**
 * Bauplan Z-K: Der Start zieht die Namen der vorhandenen Kategorien nach („Dienstplaner: …“) – aber nur mit dem Recht
 * `edit custom category`, nur einmal je Seite und ohne je einen Fehler zu zeigen. Die Regeln im Einzelnen:
 * `shared/ct/modulDaten.test.ts`; hier: **welche** Kategorien gemeint sind und wann überhaupt etwas passiert.
 */
function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const LISTE = '/api/custommodules/16/customdatacategories';
const alt = () => [
  { id: 33, shorty: 'dienstplaner-entwuerfe-3', name: 'Entwürfe Technik', description: 'E' },
  { id: 39, shorty: 'dienstplaner-entwuerfe-4', name: 'Entwürfe Musik', description: 'E' },
  { id: 93, shorty: 'dienstplaner-antworten-3', name: 'Antworten Technik', description: 'A' },
  { id: 96, shorty: 'dienstplaner-antworten-4', name: 'Antworten Musik', description: 'A' },
  { id: 111, shorty: 'dienstplaner-live-verlauf', name: 'Live-Verlauf', description: 'L' },
  { id: 114, shorty: 'dienstplaner-einstellungen', name: 'Einstellungen', description: 'S' },
  { id: 148, shorty: 'dienstplaner-propresenter', name: 'ProPresenter', description: 'P' },
];
const ALLE_IDS = [33, 39, 93, 96, 111, 114, 148];

let stand: ReturnType<typeof alt>;
let anfragen: { methode: string; pfad: string; rumpf?: Record<string, unknown> }[];

function ct(opts: { putFehler?: boolean; leseFehler?: boolean } = {}) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input));
    const methode = init?.method ?? 'GET';
    const rumpf =
      typeof init?.body === 'string'
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : undefined;
    anfragen.push({ methode, pfad: url.pathname, rumpf });
    if (url.pathname === '/api/csrftoken') return Promise.resolve(json(200, { data: 'token' }));
    if (url.pathname === '/api/custommodules')
      return Promise.resolve(json(200, { data: [{ id: 16, shorty: 'dienstplaner' }] }));
    if (url.pathname === LISTE && methode === 'GET')
      return Promise.resolve(opts.leseFehler ? json(500, {}) : json(200, { data: stand }));
    const m = new RegExp(`^${LISTE}/(\\d+)$`).exec(url.pathname);
    if (m && methode === 'PUT') {
      if (opts.putFehler) return Promise.resolve(json(500, {}));
      const k = stand.find((x) => x.id === Number(m[1]));
      if (k && rumpf) k.name = String(rumpf.name);
      return Promise.resolve(json(200, { data: k }));
    }
    return Promise.resolve(json(404, {}));
  });
}
const puts = () => anfragen.filter((a) => a.methode === 'PUT');

beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  _vergissModul();
  _vergissNachziehen();
  stand = alt();
  anfragen = [];
  vi.stubGlobal('window', {
    settings: { base_url: 'https://ct.test/' },
    location: { origin: 'https://ct.test' },
  });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('sollKategorien', () => {
  it('die drei festen und je Dienstgruppe „Entwürfe“ und „Antworten“ – aus den Erzeugern, mit den neuen Namen', () => {
    const namen = sollKategorien(startFuer()).map((k) => k.name);
    expect(namen).toEqual([
      'Dienstplaner: Einstellungen',
      'Dienstplaner: Live-Verlauf',
      'Dienstplaner: ProPresenter',
      'Dienstplaner: Entwürfe Programm',
      'Dienstplaner: Antworten Programm',
      'Dienstplaner: Entwürfe Technik',
      'Dienstplaner: Antworten Technik',
      'Dienstplaner: Entwürfe Musik',
      'Dienstplaner: Antworten Musik',
    ]);
  });
});

describe('kategorienNachziehen', () => {
  it('mit dem Recht: alle sieben vorhandenen Kategorien heißen danach „Dienstplaner: …“ – Kürzel und IDs unverändert', async () => {
    ct();
    await kategorienNachziehen(startFuer({ kategorienUmbenennen: ALLE_IDS }));
    expect(puts()).toHaveLength(7);
    expect(stand.map((k) => [k.id, k.shorty, k.name])).toEqual([
      [33, 'dienstplaner-entwuerfe-3', 'Dienstplaner: Entwürfe Technik'],
      [39, 'dienstplaner-entwuerfe-4', 'Dienstplaner: Entwürfe Musik'],
      [93, 'dienstplaner-antworten-3', 'Dienstplaner: Antworten Technik'],
      [96, 'dienstplaner-antworten-4', 'Dienstplaner: Antworten Musik'],
      [111, 'dienstplaner-live-verlauf', 'Dienstplaner: Live-Verlauf'],
      [114, 'dienstplaner-einstellungen', 'Dienstplaner: Einstellungen'],
      [148, 'dienstplaner-propresenter', 'Dienstplaner: ProPresenter'],
    ]);
    // Der Rumpf trägt alles mit, was ChurchTools sonst ersetzen würde.
    expect(puts().find((a) => a.pfad.endsWith('/33'))?.rumpf).toEqual({
      id: 33,
      customModuleId: 16,
      shorty: 'dienstplaner-entwuerfe-3',
      name: 'Dienstplaner: Entwürfe Technik',
      description: 'E',
    });
  });

  it('nur für die Kategorien mit Recht', async () => {
    ct();
    await kategorienNachziehen(startFuer({ kategorienUmbenennen: [114] }));
    expect(puts().map((a) => a.pfad)).toEqual([`${LISTE}/114`]);
  });

  it('ohne Recht (oder ohne Angabe, wie in Tests) geschieht nichts – nicht einmal eine Anfrage', async () => {
    ct();
    await kategorienNachziehen(startFuer({ kategorienUmbenennen: [] }));
    await kategorienNachziehen(startFuer());
    expect(anfragen).toEqual([]);
  });

  it('einmal je Seite: ein erneut geladener Start versucht es nicht noch einmal', async () => {
    ct();
    await kategorienNachziehen(startFuer({ kategorienUmbenennen: ALLE_IDS }));
    const bisher = anfragen.length;
    await kategorienNachziehen(startFuer({ kategorienUmbenennen: ALLE_IDS }));
    expect(anfragen).toHaveLength(bisher);
  });

  it('ein Fehler beim Schreiben bleibt still und wird nicht wiederholt', async () => {
    ct({ putFehler: true });
    await expect(
      kategorienNachziehen(startFuer({ kategorienUmbenennen: ALLE_IDS })),
    ).resolves.toBeUndefined();
    expect(puts()).toHaveLength(1);
    await kategorienNachziehen(startFuer({ kategorienUmbenennen: ALLE_IDS }));
    expect(puts()).toHaveLength(1);
  });

  it('ein Lesefehler führt nie zu einem Schreibvorgang', async () => {
    ct({ leseFehler: true });
    await expect(
      kategorienNachziehen(startFuer({ kategorienUmbenennen: ALLE_IDS })),
    ).resolves.toBeUndefined();
    expect(puts()).toHaveLength(0);
  });

  it('das Modul gibt es nicht → still, nichts geschrieben', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(json(404, {})));
    await expect(
      kategorienNachziehen(startFuer({ kategorienUmbenennen: ALLE_IDS })),
    ).resolves.toBeUndefined();
  });
});

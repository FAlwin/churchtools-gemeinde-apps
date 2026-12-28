// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _vergissModul } from '@ui/ct/modulPort';
import { _bremseLoesen, _vergissCsrf, verbindungEinrichten } from '@ui/ct/verbindung';
import type { ZugangWahl } from '@shared/organigramm/zugangSoll';
import {
  ladeZugangLage,
  ladeZugangPruefung,
  ladeZugangStand,
  zugangEinrichten,
  zugangPruefen,
  zugangPunkte,
} from './zugangDaten';

/** Gegen das nachgespielte ChurchTools der Demo, mit den echten Wegen. Jeder Test lädt es frisch. */
let schreibend: { was: string; rumpf: unknown }[];
const echt = window.fetch;
async function demo(fall: string, stoere?: (pfad: string, methode: string) => number | null) {
  vi.resetModules();
  const { demoStarten } = await import('./demo');
  demoStarten(fall);
  const innen = window.fetch;
  window.fetch = (ziel, init) => {
    const pfad = new URL(typeof ziel === 'string' ? ziel : (ziel as Request).url, 'https://ct.test')
      .pathname;
    const m = init?.method ?? 'GET';
    if (m !== 'GET')
      schreibend.push({
        was: `${m} ${pfad}`,
        rumpf: typeof init?.body === 'string' ? JSON.parse(init.body) : null,
      });
    const s = stoere?.(pfad, m);
    return s ? Promise.resolve(new Response('{}', { status: s })) : innen(ziel, init);
  };
}
beforeEach(() => {
  schreibend = [];
  _vergissCsrf();
  _bremseLoesen();
  _vergissModul();
  verbindungEinrichten({});
  vi.stubEnv('BASE_URL', '/ccm/organigramm/');
  vi.stubGlobal('location', new URL('https://ct.test/ccm/organigramm/'));
  window.settings = { base_url: 'https://ct.test/' };
});
afterEach(() => {
  window.fetch = echt;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** Was ein Weg liefert, vor dem Ausliefern gefiltert – z. B. eine Ablage, die ChurchTools dieser Person nicht zeigt. */
function ohne(pfadEnde: string, weg: (x: Record<string, unknown>) => boolean) {
  const innen = window.fetch;
  window.fetch = async (ziel, init) => {
    const r = await innen(ziel, init);
    const pfad = new URL(typeof ziel === 'string' ? ziel : (ziel as Request).url, 'https://ct.test')
      .pathname;
    if ((init?.method ?? 'GET') !== 'GET' || !pfad.endsWith(pfadEnde)) return r;
    const { data } = (await r.json()) as { data: Record<string, unknown>[] };
    return new Response(JSON.stringify({ data: data.filter((x) => !weg(x)) }));
  };
}

const BEIDE = { darfAnlegen: true, verwalten: true };
/** Die Rolle „Co-Leiter“ am Gruppentyp „Dienst“ in der Demo; in einer Gruppe heißt sie 3000 + diese Nummer. */
const CO_LEITER = 17;
/** Status „Mitglied“, „Leiter“ am Gruppentyp „Dienst“, „Co-Leiter“ in „Technik“. */
const WAHL: Partial<ZugangWahl> = {
  status: [3],
  typen: [{ id: 2, rollen: [16] }],
  gruppen: [{ id: 7, rollen: [3000 + CO_LEITER] }],
};

/** Ein Lauf wie im Assistenten: laden, Punkte bilden, prüfen, nur Fehlendes einrichten. */
async function lauf(teil: Partial<ZugangWahl> = {}) {
  const s = await ladeZugangStand();
  const befunde = await zugangPruefen(zugangPunkte(s, { ...s.wahl, ...teil }));
  const offen = befunde.filter((b) => b.stand.art === 'fehlt').map((b) => b.punkt);
  await zugangEinrichten(offen, () => {});
  return offen;
}
const staende = async () =>
  (await ladeZugangPruefung()).befunde.map((b) => `${b.punkt.titel}: ${b.stand.art}`);

describe('Lage: gibt es die Ablage?', () => {
  it.each([
    ['zugangneu', BEIDE, 'fehlt'],
    ['zugangfertig', BEIDE, 'da'],
    // Versteckt (nur in den Definitionen genannt) und ohne „Berechtigungen verwalten“: nie „fehlt“.
    ['zugangunklar', BEIDE, 'unklar'],
    ['zugangnurkat', { darfAnlegen: true, verwalten: false }, 'unklar'],
  ])('%s %o → %s', async (fall, darf, ablage) => {
    await demo(fall);
    expect(await ladeZugangLage(darf)).toEqual({ ...darf, ablage });
    expect(schreibend).toEqual([]);
  });

  it('Lesefehler werfen – sie heißen nie „fehlt“', async () => {
    await demo('zugangneu', (p) => (p.endsWith('/customdatacategories') ? 500 : null));
    await expect(ladeZugangLage(BEIDE)).rejects.toThrow();
  });
});

describe('Einrichten gegen das nachgespielte ChurchTools', () => {
  it('ganz neu: nichts gewählt, Prüfen schreibt nichts; danach ist alles in Ordnung', async () => {
    await demo('zugangneu');
    const s = await ladeZugangStand();
    expect(s.wahl).toMatchObject({ status: [], typen: [], gruppen: [] });
    expect((await ladeZugangPruefung()).neu).toBe(true);
    expect(schreibend).toEqual([]);

    await lauf(WAHL);
    const danach = await staende();
    expect(danach).toHaveLength(5);
    expect(danach.filter((x) => !x.endsWith(': ok'))).toEqual([]);
    expect(danach.join()).toContain('„Leiter“ in jeder Gruppe vom Typ „Dienst“');
    // Was gewählt war, steht beim nächsten Mal da – gelesen aus ChurchTools, nirgends gespeichert.
    expect((await ladeZugangStand()).wahl).toMatchObject(WAHL);
    expect(schreibend.some((x) => x.was.includes('customdatavalues'))).toBe(false);
  });

  it('nie „-- Alle --“, nie entziehen: jedes Recht an der Ablage nennt genau sie', async () => {
    await demo('zugangneu');
    await lauf(WAHL);
    expect(schreibend.filter((x) => x.was.startsWith('DELETE'))).toEqual([]);
    const daten = schreibend
      .filter((x) => x.was.startsWith('PUT') && x.was.includes('/permissions/'))
      .map((x) => (x.rumpf as { dataId?: unknown }).dataId)
      .filter((d) => d !== undefined && d !== null);
    expect(daten.length).toBeGreaterThan(0);
    expect(new Set(daten.flat()).has(-1)).toBe(false);
    expect(new Set(daten.flat()).size).toBe(1);
  });

  it('was schon die Rolle am Gruppentyp gibt, wird in der Gruppe nicht noch einmal gesetzt', async () => {
    await demo('zugangneu');
    await lauf({ ...WAHL, gruppen: [{ id: 7, rollen: [3016] }] });
    expect(schreibend.some((x) => x.was.includes('/group_type_role/16'))).toBe(true);
    expect(schreibend.some((x) => x.was.includes('/group_role/'))).toBe(false);
  });

  it('zweiter Durchlauf: kein Schreibaufruf', async () => {
    await demo('zugangneu');
    await lauf(WAHL);
    schreibend = [];
    expect(await lauf(WAHL)).toEqual([]);
    expect(schreibend).toEqual([]);
  });

  it('fehlendes Leserecht: genannt werden genau die Rollen und Rechte', async () => {
    await demo('zugangoffen');
    const { befunde, neu } = await ladeZugangPruefung();
    expect(neu).toBe(false);
    const fehlt = befunde.filter((b) => b.stand.art === 'fehlt');
    expect(fehlt.map((b) => b.punkt.titel)).toEqual([
      'Rechte für „Leiter“ in jeder Gruppe vom Typ „Dienst“',
      'Rechte für „Leiter“ in „Technik“',
    ]);
    expect(JSON.stringify(fehlt[0].stand)).toContain('"datenSehen"');
  });
});

describe('Aussetzer: „nicht prüfbar“, nie „fehlt“, nichts geschrieben', () => {
  const rechteAmZiel = (p: string) => p === '/api/permissions/status/3';
  it.each<[string, (p: string) => boolean]>([
    ['Rechte-Definitionen', (p) => p === '/api/permissions/definitions'],
    ['wer Zugang hat', (p) => p.endsWith('/assignment-summary')],
    ['Kategorien', (p) => p.endsWith('/customdatacategories')],
  ])('%s', async (_was, trifft) => {
    await demo('zugangfertig', (p) => (trifft(p) ? 500 : null));
    // Die Prüfliste wirft (und sagt „Nicht prüfbar: …“) oder zeigt „nichtPruefbar“ – „fehlt“ steht nirgends.
    const arten = await ladeZugangPruefung().then(
      (e) => e.befunde.map((b) => b.stand.art),
      () => ['wirft'],
    );
    expect(arten).not.toContain('fehlt');
    expect(arten.some((a) => a !== 'ok')).toBe(true);
    expect(schreibend).toEqual([]);
  });

  it('Rechte eines einzelnen Ziels: nur dieser Punkt ist unklar', async () => {
    await demo('zugangfertig', (p) => (rechteAmZiel(p) ? 500 : null));
    const s = await staende();
    expect(s).toContain('Rechte für Status „Mitglied“: nichtPruefbar');
    expect(s.filter((x) => !x.endsWith(': ok'))).toHaveLength(1);
    expect(await lauf()).toEqual([]);
    expect(schreibend).toEqual([]);
  });

  it('wer Zugang hat, ist nicht lesbar: Der Assistent wirft, statt „niemand“ anzubieten', async () => {
    await demo('zugangunklar');
    await expect(ladeZugangStand()).rejects.toThrow();
    expect((await ladeZugangPruefung()).befunde.map((b) => b.stand.art)).toEqual([
      'nichtPruefbar',
      'nichtPruefbar',
    ]);
  });

  it('die Ablage ist nur versteckt: nicht prüfbar, und es entsteht keine zweite', async () => {
    await demo('zugangfertig');
    ohne('/customdatacategories', (k) => k.shorty === 'sichtbar');
    expect((await ladeZugangLage(BEIDE)).ablage).toBe('unklar');
    const { befunde, neu } = await ladeZugangPruefung();
    expect(neu).toBe(false);
    expect(befunde[0].stand.art).toBe('nichtPruefbar');
    expect(befunde.map((b) => b.stand.art)).not.toContain('fehlt');
    // Selbst mit allen Punkten aufgerufen (die Vorschau war älter), wird nichts angelegt.
    await expect(
      zugangEinrichten(zugangPunkte(await ladeZugangStand()), () => {}),
    ).rejects.toThrow();
    expect(schreibend).toEqual([]);
  });
});

describe('Nur eine fremde Ablage ist versteckt', () => {
  it('das hält die eigene Einrichtung nicht auf', async () => {
    await demo('zugangneu');
    ohne('/customdatacategories', (k) => k.shorty === 'gruppenwechsel');
    expect((await ladeZugangLage(BEIDE)).ablage).toBe('fehlt');
    await lauf(WAHL);
    expect((await staende()).filter((x) => !x.endsWith(': ok'))).toEqual([]);
  });
});

describe('Ein weggenommenes Recht', () => {
  it('genannt wird genau dieses Recht an genau dieser Rolle', async () => {
    await demo('zugangfertig');
    // 2042 = „Daten sehen“ in der Demo.
    ohne('/permissions/status/3', (r) => r.authId === 2042);
    const offen = (await ladeZugangPruefung()).befunde.filter((b) => b.stand.art !== 'ok');
    expect(offen.map((b) => [b.punkt.titel, b.stand])).toEqual([
      [
        'Rechte für Status „Mitglied“',
        { art: 'fehlt', rechte: [{ recht: 'datenSehen', kategorie: 'sichtbar' }] },
      ],
    ]);
  });
});

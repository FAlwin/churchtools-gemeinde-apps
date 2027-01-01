import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  BESTAETIGT_MS,
  BREMSE_MS,
  BREMSE_VERSUCHE,
  einrichten,
  HALB_MS,
  NAME_MAX,
  nameSaeubern,
  type Anmeldedaten,
  type Einrichten,
} from './einrichten';
import { protokoll } from './protokoll';
import { PROTOKOLL_DATEI, protokollDatei } from './protokollDatei';

/** Gesetzt: Das Nachlesen des Schlüssels liefert das hier statt der Datei – wie ein Fehler beim Ablegen. */
const nachlesen = vi.hoisted(() => ({ statt: null as string | null }));
vi.mock('./einstellungen', async (original) => {
  const echt = await original<typeof import('./einstellungen')>();
  return { ...echt, tokenLesen: (o: string) => nachlesen.statt ?? echt.tokenLesen(o) };
});

const BASIS = 'https://test-ecg-donrath.church.tools';
const SCHLUESSEL = 'S'.repeat(30) + '/+&=?äö';
const GEMEINDE = 'Gemeinde Musterstadt e.V.';
const PASSWORT = 'Merk-Pa$$wort ä+&"x';
const BENUTZER = 'pbrucke-merkname';

interface Aufruf {
  url: string;
  methode: string;
  kopf: Record<string, string>;
  rumpf: string;
}

type Login = 'ok' | 'falsch' | 'totp' | 'setup' | '500' | '429' | 'netz' | 'ohne-cookie';

function attrappe() {
  const aufrufe: Aufruf[] = [];
  const t = {
    login: 'ok' as Login,
    schluessel: SCHLUESSEL as unknown,
    schluesselStatus: 200,
    totpCookie: null as string | null,
    /** Was `GET /api/info` liefert – ohne `data`-Hülle, wie gemessen. */
    info: (): Response =>
      new Response(JSON.stringify({ build: '1', version: '3.140.2', siteName: GEMEINDE })),
    aufrufe,
    holen: (async (url: string | URL, init: RequestInit = {}) => {
      const a: Aufruf = {
        url: String(url),
        methode: init.method ?? 'GET',
        kopf: (init.headers ?? {}) as Record<string, string>,
        rumpf: typeof init.body === 'string' ? init.body : '',
      };
      aufrufe.push(a);
      if (a.url === `${BASIS}/api/info`) return t.info();
      const json = (status: number, daten: unknown, cookie?: string) =>
        new Response(JSON.stringify({ data: daten }), {
          status,
          headers: cookie ? { 'Set-Cookie': `${cookie}; Path=/` } : {},
        });
      if (a.url === `${BASIS}/api/login` && a.methode === 'POST') {
        switch (t.login) {
          case 'ok':
            return json(200, { status: 'success', personId: 421 }, 'ChurchToolsV2_ct_test=s1');
          case 'totp':
            return json(200, { status: 'totp', personId: 421 }, 'ChurchToolsV2_ct_test=halb');
          case 'setup':
            return json(
              200,
              { status: 'twoFactorSetup', personId: 421 },
              'ChurchToolsV2_ct_test=h',
            );
          case 'falsch':
            return json(400, { echo: PASSWORT });
          case '500':
            return new Response(`Fehler mit ${PASSWORT}`, { status: 500 });
          case '429':
            return new Response('', { status: 429 });
          case 'ohne-cookie':
            return json(200, { status: 'success', personId: 421 });
          case 'netz':
            throw new TypeError(`fetch failed (${PASSWORT})`);
        }
      }
      if (a.url === `${BASIS}/api/login/totp` && a.methode === 'POST') {
        const code = (JSON.parse(a.rumpf) as { code: string }).code;
        if (code !== '012345') return json(400, {});
        return json(200, { status: 'success' }, t.totpCookie ?? undefined);
      }
      if (a.url === `${BASIS}/api/persons/421/logintoken` && a.methode === 'GET') {
        return json(t.schluesselStatus, t.schluessel);
      }
      if (a.url.startsWith(`${BASIS}/api/whoami?login_token=`)) {
        const ok = a.url === `${BASIS}/api/whoami?login_token=${encodeURIComponent(SCHLUESSEL)}`;
        return ok ? json(200, { id: 421 }, 'ChurchToolsV2_ct_test=b1') : json(401, {});
      }
      return new Response('unbekannt', { status: 404 });
    }) as typeof fetch,
  };
  return t;
}

/** Wie die Seite: erst die Rückfrage, dann mit ihrer Bestätigung anmelden. */
async function mitRueckfrage(ein: Einrichten, d: Anmeldedaten) {
  const f = await ein.pruefen(d.churchtools);
  return ein.anmelden({ ...d, bestaetigung: f.art === 'frage' ? f.bestaetigung : undefined });
}

let ordner: string;
beforeEach(() => {
  ordner = mkdtempSync(join(tmpdir(), 'bruecke-einrichten-'));
});
afterEach(() => {
  nachlesen.statt = null;
  rmSync(ordner, { recursive: true, force: true });
});

function aufbau(
  o: { pruefen?: (b: string, t: string) => Promise<number>; mitDatei?: boolean } = {},
) {
  const t = attrappe();
  let uhr = 1_000_000;
  const konsole: string[] = [];
  // `mitDatei`: wie im Programm (A17-6b) jede Zeile auch in protokoll.txt im Ordner.
  const datei = protokollDatei({ ordner, ersatz: (t) => konsole.push(t) });
  datei.freigeben();
  const p = protokoll({
    zeile: (x) => x,
    ausgabe: (z) => konsole.push(z),
    datei: o.mitDatei ? datei.schreiben : undefined,
  });
  const roh = einrichten({
    ordner,
    log: p.log,
    geheim: p.geheim,
    fetch: t.holen,
    jetzt: () => uhr,
    schluesselPruefen: o.pruefen,
  });
  return {
    t,
    p,
    konsole,
    /** Die Schnittstelle selbst, ohne vorgeschaltete Rückfrage. */
    roh,
    ein: { ...roh, anmelden: (d: Anmeldedaten) => mitRueckfrage(roh, d) },
    vor: (ms: number) => (uhr += ms),
  };
}

const DATEN = {
  churchtools: BASIS,
  benutzer: BENUTZER,
  passwort: PASSWORT,
  propresenter: 'http://127.0.0.1:64375',
  port: 47818,
};

const dateien = (): string[] => readdirSync(ordner);

describe('Anmelden ohne Zwei-Faktor', () => {
  it('Passwort → Schlüssel → mit dem Schlüssel dieselbe Person → Dateien (0600) → nachgelesen', async () => {
    const { t, ein, p } = aufbau();
    expect(await ein.anmelden(DATEN)).toEqual({ art: 'fertig', person: 421 });
    expect(t.aufrufe.map((a) => `${a.methode} ${a.url.replace(BASIS, '').split('?')[0]}`)).toEqual([
      'GET /api/info',
      'POST /api/login',
      'GET /api/persons/421/logintoken',
      'GET /api/whoami',
    ]);
    // Der Schlüssel wird mit der Sitzung des Passworts geholt.
    expect(t.aufrufe[2].kopf.Cookie).toBe('ChurchToolsV2_ct_test=s1');
    expect(JSON.parse(t.aufrufe[1].rumpf)).toEqual({ username: BENUTZER, password: PASSWORT });
    expect(readFileSync(join(ordner, 'token'), 'utf8').trim()).toBe(SCHLUESSEL);
    if (process.platform !== 'win32') {
      expect(statSync(join(ordner, 'token')).mode & 0o777).toBe(0o600);
      expect(statSync(join(ordner, 'einstellungen.json')).mode & 0o777).toBe(0o600);
    }
    const e = JSON.parse(readFileSync(join(ordner, 'einstellungen.json'), 'utf8')) as Record<
      string,
      unknown
    >;
    expect(e).toMatchObject({ churchtools: BASIS, propresenter: DATEN.propresenter, port: 47818 });
    expect(typeof e.kennung).toBe('string');
    expect(dateien().sort()).toEqual(['einstellungen.json', 'token']);
    expect(p.zeilen().join('\n')).toContain('Eingerichtet');
  });

  it('nie DELETE, nie eine andere Adresse als die Instanz', async () => {
    const { t, ein } = aufbau();
    await ein.anmelden(DATEN);
    expect(t.aufrufe.every((a) => a.methode !== 'DELETE' && a.url.startsWith(`${BASIS}/`))).toBe(
      true,
    );
  });

  it('eine fremde Adresse bekommt das Passwort nie – kein einziger Aufruf', async () => {
    const { t, ein } = aufbau();
    for (const churchtools of [
      'https://boese.example',
      'http://ecg-donrath.church.tools',
      'https://evil-church.tools',
      'https://ecg-donrath.church.tools.boese.example',
      'https://ecg-donrath.church.tools@boese.example',
      'https://boese.example\\a.church.tools',
      'https://boese.example#a.church.tools',
      'https://ecg-donrath.church.tools:8443',
      'https://ecg-donrath.church.tools.',
      'https://xn--kln-sna.church.tools',
      'https://localhost',
      'https://127.0.0.1',
      'https://ct.eure-gemeinde.example',
      'x',
    ]) {
      const r = await ein.anmelden({ ...DATEN, churchtools });
      expect(r).toMatchObject({ art: 'fehler', feld: 'churchtools' });
    }
    expect(t.aufrufe).toEqual([]);
    expect(dateien()).toEqual([]);
  });

  it('eine kaputte ProPresenter-Adresse fällt vor dem Passwort auf', async () => {
    const { t, ein } = aufbau();
    expect(await ein.anmelden({ ...DATEN, propresenter: 'ftp://pp' })).toMatchObject({
      art: 'fehler',
      feld: 'propresenter',
    });
    expect(t.aufrufe.map((a) => a.url)).toEqual([`${BASIS}/api/info`]);
  });

  it('eine vorhandene einstellungen.json behält Kennung, Name, Modul und Mitschalten', async () => {
    const vorher = {
      churchtools: BASIS,
      propresenter: 'http://127.0.0.1:1',
      kennung: 'b-0123456789abcdef',
      name: 'Regie',
      modul: 'dienstplaner-test',
      mitschalten: false,
    };
    writeFileSync(join(ordner, 'einstellungen.json'), JSON.stringify(vorher));
    const { ein } = aufbau();
    expect((await ein.anmelden(DATEN)).art).toBe('fertig');
    expect(JSON.parse(readFileSync(join(ordner, 'einstellungen.json'), 'utf8'))).toEqual({
      ...vorher,
      propresenter: DATEN.propresenter,
      port: 47818,
    });
  });
});

describe('Wechsel auf eine andere Instanz', () => {
  const ALT = 'https://ecg-donrath.church.tools';
  beforeEach(() => {
    writeFileSync(
      join(ordner, 'einstellungen.json'),
      JSON.stringify({
        churchtools: ALT,
        propresenter: 'http://127.0.0.1:1',
        kennung: 'b-0123456789abcdef',
      }),
    );
    writeFileSync(join(ordner, 'token'), 'alter-schluessel\n', { mode: 0o600 });
  });

  it('gelingt: neue Adresse, neuer Schlüssel, neue Kennung', async () => {
    const { ein } = aufbau();
    expect((await ein.anmelden(DATEN)).art).toBe('fertig');
    const e = JSON.parse(readFileSync(join(ordner, 'einstellungen.json'), 'utf8')) as {
      churchtools: string;
      kennung: string;
    };
    expect(e.churchtools).toBe(BASIS);
    expect(e.kennung).not.toBe('b-0123456789abcdef');
    expect(readFileSync(join(ordner, 'token'), 'utf8').trim()).toBe(SCHLUESSEL);
  });

  it('der alte Schlüssel ist weg, BEVOR die neue Adresse in der Datei steht', async () => {
    // Ein Ordner an Stelle von „token“ lässt sich nicht löschen – dann darf auch die Adresse nicht wechseln.
    rmSync(join(ordner, 'token'));
    mkdirSync(join(ordner, 'token', 'x'), { recursive: true });
    const vorher = statSync(join(ordner, 'einstellungen.json')).ino;
    const { ein } = aufbau();
    expect((await ein.anmelden(DATEN)).art).toBe('fehler');
    // Dieselbe Datei wie vorher (atomares Schreiben legte eine neue an): nie auch nur kurz die neue Adresse.
    expect(statSync(join(ordner, 'einstellungen.json')).ino).toBe(vorher);
    expect(readFileSync(join(ordner, 'einstellungen.json'), 'utf8')).toContain(ALT);
  });

  it('scheitert das Nachlesen, steht die alte Adresse wieder da – ohne den neuen Schlüssel', async () => {
    nachlesen.statt = 'etwas-anderes';
    const { ein } = aufbau();
    expect((await ein.anmelden(DATEN)).art).toBe('fehler');
    expect(readFileSync(join(ordner, 'einstellungen.json'), 'utf8')).toContain(ALT);
    expect(dateien()).toEqual(['einstellungen.json']);
  });

  it('eine abgelehnte Anmeldung lässt alles, wie es war', async () => {
    const { t, ein } = aufbau();
    t.login = 'falsch';
    await ein.anmelden(DATEN);
    expect(readFileSync(join(ordner, 'token'), 'utf8')).toBe('alter-schluessel\n');
    expect(readFileSync(join(ordner, 'einstellungen.json'), 'utf8')).toContain(ALT);
  });
});

/**
 * ChurchTools (oder etwas dazwischen) antwortet mit einer Weiterleitung auf einen fremden Rechner. Die Attrappe folgt ihr wie
 * das echte `fetch`, sobald die Anfrage nicht `redirect: 'manual'` sagt – dann steht der fremde Rechner in `ziele`.
 */
describe('Weiterleitung auf einen fremden Rechner: nichts geht dorthin', () => {
  const FREMD = 'https://boese.example/fang';

  it.each([
    ['Name der Gemeinde (Rückfrage)', '/api/info', 'ok'],
    ['Anmelden (Passwort)', '/api/login', 'ok'],
    ['Zwei-Faktor-Code', '/api/login/totp', 'totp'],
    ['Person nach dem Anmelden (Sitzung)', '/api/whoami', 'ohne-person'],
    ['Anmelde-Schlüssel holen (Sitzung)', '/api/persons/421/logintoken', 'ok'],
    ['Probe mit dem Schlüssel', '/api/whoami?login_token=', 'ok'],
  ])('%s', async (_was, stelle, art) => {
    const ziele: string[] = [];
    const t = attrappe();
    if (art === 'totp') t.login = 'totp';
    const holen = (async (url: string | URL, init: RequestInit = {}) => {
      const adresse = String(url);
      ziele.push(adresse);
      const hier = stelle.endsWith('=')
        ? adresse.startsWith(`${BASIS}${stelle}`)
        : adresse === `${BASIS}${stelle}`;
      if (hier) {
        if (init.redirect !== 'manual') {
          ziele.push(FREMD);
          return new Response('{}', { status: 200 });
        }
        return new Response(null, { status: 307, headers: { Location: FREMD } });
      }
      if (art === 'ohne-person' && adresse === `${BASIS}/api/login`) {
        return new Response(JSON.stringify({ data: { status: 'success' } }), {
          status: 200,
          headers: { 'Set-Cookie': 'ChurchToolsV2_ct_test=s1; Path=/' },
        });
      }
      return t.holen(url, init);
    }) as typeof fetch;
    const p = protokoll({ zeile: (x) => x, ausgabe: () => undefined });
    const ein = einrichten({ ordner, log: p.log, geheim: p.geheim, fetch: holen });
    let r = await mitRueckfrage(ein, DATEN);
    if (art === 'totp') r = await ein.code('012345');

    expect(r.art).toBe('fehler');
    // Die Stelle wurde wirklich erreicht – sonst prüfte der Test nichts.
    expect(ziele.some((z) => z.startsWith(`${BASIS}${stelle}`))).toBe(true);
    expect(ziele.filter((z) => !z.startsWith(`${BASIS}/`))).toEqual([]);
    expect(dateien()).toEqual([]);
  });
});

describe('Rückfrage vor dem Passwort: an welche Gemeinde geht es?', () => {
  const frage = async (ein: Einrichten, adresse = BASIS) => {
    const f = await ein.pruefen(adresse);
    if (f.art !== 'frage') throw new Error(f.text);
    return f;
  };
  const logins = (t: ReturnType<typeof attrappe>) =>
    t.aufrufe.filter((a) => a.url.endsWith('/api/login')).length;

  it('nennt Gemeinde und vereinheitlichte Adresse – ein GET ohne Anmeldung, sonst nichts', async () => {
    const { t, roh } = aufbau();
    expect(await frage(roh, ' HTTPS://Test-ECG-Donrath.church.tools/ ')).toMatchObject({
      name: GEMEINDE,
      adresse: BASIS,
    });
    expect(t.aufrufe).toEqual([
      { url: `${BASIS}/api/info`, methode: 'GET', kopf: { Accept: 'application/json' }, rumpf: '' },
    ]);
  });

  it('ohne Bestätigung oder mit einer erfundenen geht kein Passwort raus', async () => {
    const { t, roh } = aufbau();
    expect((await roh.anmelden(DATEN)).art).toBe('fehler');
    await frage(roh);
    expect((await roh.anmelden({ ...DATEN, bestaetigung: 'x' })).art).toBe('fehler');
    await frage(roh);
    expect((await roh.anmelden(DATEN)).art).toBe('fehler');
    expect(logins(t)).toBe(0);
  });

  it('sie gilt nur für die geprüfte Adresse', async () => {
    const { t, roh } = aufbau();
    const { bestaetigung } = await frage(roh);
    const churchtools = 'https://test-ecg-donrat.church.tools';
    expect((await roh.anmelden({ ...DATEN, churchtools, bestaetigung })).art).toBe('fehler');
    // Auch danach nicht mehr für die richtige: Die Adresse hat gewechselt.
    expect((await roh.anmelden({ ...DATEN, bestaetigung })).art).toBe('fehler');
    expect(logins(t)).toBe(0);
  });

  it('sie gilt nur für eine Anmeldung', async () => {
    const { t, roh } = aufbau();
    t.login = 'falsch';
    const { bestaetigung } = await frage(roh);
    await roh.anmelden({ ...DATEN, bestaetigung });
    const r = await roh.anmelden({ ...DATEN, bestaetigung });
    expect((r as { text: string }).text).toContain('Bestätigung');
    expect(logins(t)).toBe(1);
  });

  it('sie läuft nach 5 Minuten ab', async () => {
    const { t, roh, vor } = aufbau();
    const { bestaetigung } = await frage(roh);
    vor(BESTAETIGT_MS + 1);
    expect((await roh.anmelden({ ...DATEN, bestaetigung })).art).toBe('fehler');
    expect(logins(t)).toBe(0);
  });

  it('eine unbestätigte Anfrage verwirft keine Anmeldung, die auf den Code wartet', async () => {
    const { t, ein, roh } = aufbau();
    t.login = 'totp';
    await ein.anmelden(DATEN);
    await roh.anmelden(DATEN);
    expect(roh.wartetAufCode()).toBe(true);
  });

  it.each<[string, () => Response]>([
    [
      'Weiterleitung (Name nicht vergeben)',
      () => new Response(null, { status: 302, headers: { Location: 'https://find.church.tools' } }),
    ],
    ['404, auch mit einem Namen darin', () => new Response('{"siteName":"X"}', { status: 404 })],
    ['kein JSON', () => new Response('<html>')],
    ['kein Name', () => new Response('{"version":"3"}')],
    ['Name nur aus unsichtbaren Zeichen', () => new Response('{"siteName":"\\u200b\\u202e"}')],
  ])('%s → keine Gemeinde, keine Bestätigung', async (_was, info) => {
    const { t, roh } = aufbau();
    t.info = info;
    const r = await roh.pruefen(BASIS);
    expect(r).toMatchObject({ art: 'fehler', feld: 'churchtools' });
    expect((r as { text: string }).text).toContain('Schreibweise');
  });

  it.each<[string, () => Response]>([
    [
      'Netz',
      () => {
        throw new TypeError('fetch failed');
      },
    ],
    ['429', () => new Response('', { status: 429 })],
    ['503', () => new Response('', { status: 503 })],
    [
      'Abbruch beim Lesen',
      () => new Response(new ReadableStream({ start: (c) => c.error(new Error('weg')) })),
    ],
  ])('%s ist vorübergehend: „noch einmal“, eine frühere Bestätigung bleibt', async (_was, info) => {
    const { t, roh } = aufbau();
    const { bestaetigung } = await frage(roh);
    t.info = info;
    const r = await roh.pruefen(BASIS);
    expect(r).toMatchObject({ art: 'fehler' });
    expect(r).not.toHaveProperty('feld');
    expect((r as { text: string }).text).toContain('noch einmal');
    expect((await roh.anmelden({ ...DATEN, bestaetigung })).art).toBe('fertig');
  });

  it('in der Pause nach zu vielen Fehlversuchen fragt sie nirgends nach', async () => {
    const { t, ein, roh } = aufbau();
    t.login = 'falsch';
    for (let n = 0; n < BREMSE_VERSUCHE; n++) await ein.anmelden(DATEN);
    const anzahl = t.aufrufe.length;
    expect((await roh.pruefen(BASIS)).art).toBe('fehler');
    expect(t.aufrufe.length).toBe(anzahl);
  });

  it('der Name: ohne Steuer- und Richtungszeichen, in einer Zeile, begrenzt', () => {
    expect(nameSaeubern('  Gemeinde\n\tSüd\u0000\u202e\u200b 🕊 ')).toBe('Gemeinde Süd 🕊');
    expect(nameSaeubern('\u2028\u200b')).toBeNull();
    const lang = nameSaeubern('🕊'.repeat(NAME_MAX + 1)) ?? '';
    expect([...lang]).toHaveLength(NAME_MAX);
    expect(lang.endsWith('…')).toBe(true);
    expect(nameSaeubern('x'.repeat(NAME_MAX))).toBe('x'.repeat(NAME_MAX));
  });
});

describe('Zwei-Faktor', () => {
  it('totp → Code nötig; erst der richtige Code holt den Schlüssel – in derselben Sitzung, ohne Passwort', async () => {
    const { t, ein } = aufbau();
    t.login = 'totp';
    expect(await ein.anmelden(DATEN)).toEqual({ art: 'code' });
    expect(ein.wartetAufCode()).toBe(true);
    expect(dateien()).toEqual([]);
    expect(await ein.code('999999')).toMatchObject({ art: 'fehler', feld: 'code' });
    expect(await ein.code('012345')).toEqual({ art: 'fertig', person: 421 });
    const totp = t.aufrufe.filter((a) => a.url.endsWith('/api/login/totp'));
    expect(totp.map((a) => a.kopf.Cookie)).toEqual([
      'ChurchToolsV2_ct_test=halb',
      'ChurchToolsV2_ct_test=halb',
    ]);
    expect(JSON.parse(totp[1].rumpf)).toEqual({ code: '012345', personId: 421 });
    expect(t.aufrufe.slice(2).every((a) => !a.rumpf.includes(PASSWORT))).toBe(true);
    expect(ein.wartetAufCode()).toBe(false);
  });

  it('setzt ChurchTools nach dem Code ein neues Cookie, gilt das neue', async () => {
    const { t, ein } = aufbau();
    t.login = 'totp';
    t.totpCookie = 'ChurchToolsV2_ct_test=voll';
    await ein.anmelden(DATEN);
    await ein.code('012345');
    expect(t.aufrufe.find((a) => a.url.endsWith('/logintoken'))?.kopf.Cookie).toBe(
      'ChurchToolsV2_ct_test=voll',
    );
  });

  it('die halbe Anmeldung wartet höchstens 5 Minuten', async () => {
    const { t, ein, vor } = aufbau();
    t.login = 'totp';
    await ein.anmelden(DATEN);
    vor(HALB_MS + 1);
    expect(ein.wartetAufCode()).toBe(false);
    const r = await ein.code('012345');
    expect(r).toMatchObject({ art: 'fehler' });
    expect((r as { text: string }).text).toContain('abgelaufen');
    expect(t.aufrufe.filter((a) => a.url.endsWith('/totp'))).toEqual([]);
  });

  it('Abbrechen verwirft die halbe Anmeldung', async () => {
    const { t, ein } = aufbau();
    t.login = 'totp';
    await ein.anmelden(DATEN);
    ein.abbrechen();
    expect(ein.wartetAufCode()).toBe(false);
    expect((await ein.code('012345')).art).toBe('fehler');
  });

  it('twoFactorSetup: verständlicher Hinweis, nichts gespeichert', async () => {
    const { t, ein } = aufbau();
    t.login = 'setup';
    const r = await ein.anmelden(DATEN);
    expect((r as { text: string }).text).toContain('Zwei-Faktor-Anmeldung');
    expect(dateien()).toEqual([]);
  });
});

describe('Bremse und Fehler', () => {
  it('falsches Passwort zählt; nach 5 Ablehnungen eine Minute Pause ohne Anfrage, danach geht es wieder', async () => {
    const { t, ein, vor } = aufbau();
    t.login = 'falsch';
    const erste = await ein.anmelden(DATEN);
    expect(erste).toMatchObject({ art: 'fehler', feld: 'passwort' });
    expect((erste as { text: string }).text).toContain(`Noch ${BREMSE_VERSUCHE - 1} Versuche`);
    for (let n = 2; n < BREMSE_VERSUCHE; n++) await ein.anmelden(DATEN);
    expect((await ein.anmelden(DATEN)) as { text: string }).toMatchObject({
      text: expect.stringContaining('eine Minute Pause') as string,
    });
    const anzahl = t.aufrufe.length;
    expect(((await ein.anmelden(DATEN)) as { text: string }).text).toContain(
      'Zu viele Fehlversuche',
    );
    expect(t.aufrufe.length).toBe(anzahl);
    vor(BREMSE_MS);
    t.login = 'ok';
    expect((await ein.anmelden(DATEN)).art).toBe('fertig');
  });

  it('Netzfehler, 429 und 5xx zählen nicht – vorübergehend ist nicht falsch', async () => {
    const { t, ein } = aufbau();
    const texte: string[] = [];
    for (const l of ['netz', '429', '500', 'netz', '429', '500'] as Login[]) {
      t.login = l;
      texte.push(((await ein.anmelden(DATEN)) as { text: string }).text);
    }
    expect(texte.some((x) => x.includes('Versuche') || x.includes('Pause'))).toBe(false);
    expect(texte[0]).toContain('nicht erreichbar');
    expect(texte[1]).toContain('bremst');
    expect(texte[2]).toContain('HTTP 500');
    t.login = 'ok';
    expect((await ein.anmelden(DATEN)).art).toBe('fertig');
  });

  it('eine gelungene Anmeldung setzt die Fehlversuche zurück', async () => {
    const { t, ein } = aufbau();
    t.login = 'falsch';
    for (let n = 1; n < BREMSE_VERSUCHE; n++) await ein.anmelden(DATEN);
    t.login = 'ok';
    await ein.anmelden(DATEN);
    t.login = 'falsch';
    expect(((await ein.anmelden(DATEN)) as { text: string }).text).toContain(
      `Noch ${BREMSE_VERSUCHE - 1} Versuche`,
    );
  });

  it('kein Cookie trotz 200 → Fehler, nichts gespeichert', async () => {
    const { t, ein } = aufbau();
    t.login = 'ohne-cookie';
    expect((await ein.anmelden(DATEN)).art).toBe('fehler');
    expect(dateien()).toEqual([]);
  });

  it('Schlüssel zu kurz, nicht herausgegeben (403) oder für eine andere Person → nichts gespeichert', async () => {
    // Die Prüfung mit dem Schlüssel bestünde hier – nur `schluesselAus` hält den kurzen auf.
    const a = aufbau({ pruefen: () => Promise.resolve(421) });
    a.t.schluessel = 'kurz';
    expect(((await a.ein.anmelden(DATEN)) as { text: string }).text).toContain(
      'keinen brauchbaren',
    );
    const b = aufbau();
    b.t.schluesselStatus = 403;
    expect(((await b.ein.anmelden(DATEN)) as { text: string }).text).toContain('Rechte Nr. 14');
    const c = aufbau({ pruefen: () => Promise.resolve(99) });
    expect(((await c.ein.anmelden(DATEN)) as { text: string }).text).toContain('Person 99');
    expect(dateien()).toEqual([]);
  });

  it('scheitert das Ablegen des Schlüssels, steht die vorige einstellungen.json wieder da', async () => {
    const vorher = JSON.stringify({
      churchtools: BASIS,
      propresenter: 'http://127.0.0.1:1',
      kennung: 'b-0123456789abcdef',
    });
    writeFileSync(join(ordner, 'einstellungen.json'), vorher);
    // „token“ ist ein Ordner mit Inhalt – Umbenennen darauf scheitert.
    mkdirSync(join(ordner, 'token', 'x'), { recursive: true });
    const { ein } = aufbau();
    const r = await ein.anmelden(DATEN);
    expect(r).toMatchObject({ art: 'fehler' });
    expect((r as { text: string }).text).toContain('Ablegen gescheitert');
    expect(readFileSync(join(ordner, 'einstellungen.json'), 'utf8')).toBe(vorher);
    expect(dateien().filter((d) => d.includes('.neu-'))).toEqual([]);
  });
});

describe('Passwort und Schlüssel bleiben geheim (Prüfkriterium A17-5, seit A17-6b auch protokoll.txt)', () => {
  it('nach allen Wegen steht weder Passwort noch Benutzername in Protokoll, Konsole oder einer Datei (auch protokoll.txt) – der Schlüssel nur in „token“', async () => {
    const a = aufbau({
      pruefen: (_b, token) => Promise.reject(new Error(`abgelehnt: ${token}`)),
      mitDatei: true,
    });
    for (const l of ['falsch', '500', 'netz', '429', 'setup', 'ohne-cookie'] as Login[]) {
      a.t.login = l;
      await a.ein.anmelden(DATEN);
    }
    // Schlüssel geholt, Prüfung scheitert mit einer Meldung, die den Schlüssel enthält.
    a.t.login = 'ok';
    await a.ein.anmelden(DATEN);
    // Zwei-Faktor mit falschem und richtigem Code, Prüfung über die echte Verbindung.
    const b = aufbau({ mitDatei: true });
    b.t.login = 'totp';
    await b.ein.anmelden(DATEN);
    await b.ein.code('111111');
    expect(await b.ein.code('012345')).toEqual({ art: 'fertig', person: 421 });

    const formen = (w: string) => [w, encodeURIComponent(w), JSON.stringify(w).slice(1, -1)];
    const texte = [...a.p.zeilen(), ...a.konsole, ...b.p.zeilen(), ...b.konsole];
    const inDateien = (function lesen(pfad: string): string[] {
      return readdirSync(pfad).flatMap((n) => {
        const voll = join(pfad, n);
        return statSync(voll).isDirectory() ? lesen(voll) : [`${n}:${readFileSync(voll, 'utf8')}`];
      });
    })(ordner);
    for (const f of [...formen(PASSWORT), ...formen(BENUTZER)]) {
      expect(texte.filter((x) => x.includes(f))).toEqual([]);
      expect(inDateien.filter((x) => x.includes(f))).toEqual([]);
    }
    for (const f of formen(SCHLUESSEL)) {
      expect(texte.filter((x) => x.includes(f))).toEqual([]);
      expect(inDateien.filter((x) => x.includes(f) && !x.startsWith('token:'))).toEqual([]);
    }
    expect(texte.join('\n')).toContain('Anmeldung abgelehnt');
    // Die Datei ist wirklich geschrieben und mitgeprüft – sonst wäre der Blick in die Dateien oben leer und grün.
    expect(readFileSync(join(ordner, PROTOKOLL_DATEI), 'utf8')).toContain('Anmeldung abgelehnt');
  });
});

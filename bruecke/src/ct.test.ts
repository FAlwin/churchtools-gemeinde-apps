import { describe, expect, it } from 'vitest';
import { liveLesen } from '@shared/ct/liveAgenda';
import { ANMELDE_ABSTAND_MS, CtFehler, ctVerbindung, ERNEUERN_MS } from './ct';

const BASIS = 'https://ct.test';
const TOKEN = 'geheimer-schluessel-123';
/** Antwort von `loadAgendaLivePosition`, wie gemessen (E6b-2). */
const LIVE = {
  pos_id: 3,
  addseconds: 0,
  currentTime: 1_765_360_800,
  switchdate: '2026-12-10 10:00:00',
};

interface Aufruf {
  url: string;
  init: RequestInit;
}

/**
 * Ein nachgebautes ChurchTools: Sitzungen entstehen nur über `whoami` mit `Authorization: Login`, eine tote Sitzung
 * meldet `whoami` mit id -1 (#381). `antwort` darf einzelne Aufrufe übernehmen.
 */
function attrappe(o: { person?: number } = {}) {
  let zeit = 1_000_000;
  let nr = 0;
  const lebend = new Set<string>();
  const aufrufe: Aufruf[] = [];
  const kopf = (h: RequestInit['headers'], n: string): string =>
    (h as Record<string, string> | undefined)?.[n] ?? '';
  let antwort: ((a: Aufruf, sitzung: boolean) => Response | null) | null = null;
  let anmeldung: (() => Response) | null = null;

  const json = (status: number, body: unknown, headers: [string, string][] = []): Response =>
    new Response(JSON.stringify(body), {
      status,
      headers: [['content-type', 'application/json'], ...headers],
    });

  const holen = (async (url: string | URL, init: RequestInit = {}) => {
    const a: Aufruf = { url: String(url), init };
    aufrufe.push(a);
    const cookie = kopf(init.headers, 'Cookie');
    const sitzung = lebend.has(cookie);
    const eigen = antwort?.(a, sitzung);
    if (eigen) return eigen;
    if (a.url.startsWith(`${BASIS}/api/whoami?login_token=`)) {
      if (anmeldung) return anmeldung();
      if (a.url !== `${BASIS}/api/whoami?login_token=${encodeURIComponent(TOKEN)}`)
        return json(401, {});
      const c = `ChurchToolsV2_ct_test=s${++nr}`;
      lebend.add(c);
      return json(200, { data: { id: o.person ?? 421 } }, [
        ['set-cookie', `${c}; path=/; HttpOnly`],
        ['set-cookie', 'ChurchTools_ct_test=; Max-Age=0'],
      ]);
    }
    if (a.url === `${BASIS}/api/whoami`)
      return json(200, { data: { id: sitzung ? (o.person ?? 421) : -1 } });
    if (!sitzung) return json(401, { message: 'Session expired' });
    if (a.url === `${BASIS}/api/csrftoken`) return json(200, { data: `csrf-${cookie}` });
    if (a.url.startsWith(`${BASIS}/index.php`)) {
      return json(200, { status: 'success', data: LIVE });
    }
    return json(200, { data: { ok: true } });
  }) as typeof fetch;

  return {
    holen,
    aufrufe,
    jetzt: () => zeit,
    vor(ms: number) {
      zeit += ms;
    },
    /** Alle Sitzungen ungültig machen (wie nach 24 h). */
    alleTot() {
      lebend.clear();
    },
    setzeAntwort(f: typeof antwort) {
      antwort = f;
    },
    setzeAnmeldung(f: typeof anmeldung) {
      anmeldung = f;
    },
    anmeldungen: () => aufrufe.filter((a) => a.url.includes('login_token=')).length,
    json,
  };
}

function verbindung(t: ReturnType<typeof attrappe>, log: string[] = []) {
  return ctVerbindung({
    basis: BASIS,
    token: TOKEN,
    fetch: t.holen,
    jetzt: t.jetzt,
    log: (x) => log.push(x),
  });
}

async function fehlerVon(p: Promise<unknown>): Promise<CtFehler> {
  try {
    await p;
  } catch (e) {
    if (e instanceof CtFehler) return e;
    throw e;
  }
  throw new Error('kein Fehler');
}

describe('Anmelden', () => {
  it('meldet sich einmal mit dem Schlüssel an und nutzt danach nur das Cookie', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    expect(await ct.daten('/events')).toEqual({ ok: true });
    expect(t.anmeldungen()).toBe(1);
    expect(t.aufrufe.slice(1).every((a) => !a.url.includes(TOKEN))).toBe(true);
    expect((t.aufrufe[1].init.headers as Record<string, string>).Cookie).toBe(
      'ChurchToolsV2_ct_test=s1',
    );
    expect(ct.person()).toBe(421);
  });

  it('der Schlüssel steht in keiner Meldung und keinem Protokoll – auch wenn das Netz mit der Adresse scheitert', async () => {
    const log: string[] = [];
    const meldungen: string[] = [];
    for (const fehler of [
      new TypeError(`fetch failed: ${BASIS}/api/whoami?login_token=${TOKEN}`),
      null,
    ]) {
      const holen = (async (url: string | URL) => {
        if (fehler) throw fehler;
        return new Response('kaputt', { status: 500, statusText: String(url) });
      }) as typeof fetch;
      const ct = ctVerbindung({
        basis: BASIS,
        token: TOKEN,
        fetch: holen,
        log: (x) => log.push(x),
      });
      meldungen.push((await fehlerVon(ct.daten('/events'))).message);
    }
    expect([...meldungen, ...log].some((x) => x.includes(TOKEN))).toBe(false);
  });

  it('ein abgelehnter Schlüssel ist 401', async () => {
    const t = attrappe();
    const ct = ctVerbindung({ basis: BASIS, token: 'falsch', fetch: t.holen, jetzt: t.jetzt });
    expect((await fehlerVon(ct.daten('/events'))).status).toBe(401);
  });

  it('ein Serverfehler bei der Anmeldung ist vorübergehend (502), nicht „Schlüssel prüfen“', async () => {
    const t = attrappe();
    t.setzeAnmeldung(() => t.json(502, {}));
    const f = await fehlerVon(verbindung(t).daten('/events'));
    expect(f.status).toBe(502);
    expect(f.message).not.toMatch(/Schlüssel/);
  });
});

describe('401 heißt nicht „abgemeldet“', () => {
  it('Person noch angemeldet → kein Recht (403), keine neue Anmeldung', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.anmelden();
    t.setzeAntwort((a) =>
      a.url.endsWith('/api/custommodules/7/categories') ? t.json(401, {}) : null,
    );
    const f = await fehlerVon(ct.daten('/custommodules/7/categories', 'Kein Recht am Speicher.'));
    expect(f.status).toBe(403);
    expect(f.message).toBe('Kein Recht am Speicher.');
    expect(t.anmeldungen()).toBe(1);
    expect(ct.modulPort('dienstplaner').istKeinRecht(f)).toBe(true);
  });

  it('niemand angemeldet (id -1) → neu anmelden und einmal wiederholen', async () => {
    const t = attrappe();
    const log: string[] = [];
    const ct = verbindung(t, log);
    await ct.anmelden();
    t.vor(ANMELDE_ABSTAND_MS);
    t.alleTot();
    expect(await ct.daten('/events')).toEqual({ ok: true });
    expect(t.anmeldungen()).toBe(2);
    expect(log).toContain('ChurchTools: Sitzung abgelaufen – neu anmelden');
  });

  it('unklar (whoami scheitert) → vorübergehend (503), die Sitzung bleibt', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.anmelden();
    let einmal = true;
    t.setzeAntwort((a, sitzung) => {
      if (a.url === `${BASIS}/api/events` && einmal) {
        einmal = false;
        return t.json(401, {});
      }
      if (a.url === `${BASIS}/api/whoami` && sitzung && !einmal && t.aufrufe.length < 5)
        return t.json(500, {});
      return null;
    });
    expect((await fehlerVon(ct.daten('/events'))).status).toBe(503);
    expect(await ct.daten('/events')).toEqual({ ok: true });
    expect(t.anmeldungen()).toBe(1);
  });

  it('höchstens eine Anmeldung je Minute', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.anmelden();
    t.alleTot();
    expect((await fehlerVon(ct.daten('/events'))).status).toBe(503);
    expect(t.anmeldungen()).toBe(1);
    t.vor(ANMELDE_ABSTAND_MS);
    expect(await ct.daten('/events')).toEqual({ ok: true });
    expect(t.anmeldungen()).toBe(2);
  });

  it('ein 403 ohne ChurchTools-Rumpf (Proxy) ist vorübergehend (502) – kein whoami, kein „kein Recht“', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.anmelden();
    const vorher = t.aufrufe.length;
    t.setzeAntwort((a) =>
      a.url === `${BASIS}/api/events` ? new Response('<html>403</html>', { status: 403 }) : null,
    );
    expect((await fehlerVon(ct.daten('/events'))).status).toBe(502);
    expect(t.aufrufe.length - vorher).toBe(1);
  });

  it('ein 403 mit ChurchTools-Rumpf und angemeldeter Person ist „kein Recht“', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    t.setzeAntwort((a) =>
      a.url === `${BASIS}/api/events` ? t.json(403, { messageKey: 'error.forbidden.view' }) : null,
    );
    expect((await fehlerVon(ct.daten('/events'))).status).toBe(403);
  });

  it('404 bleibt 404', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    t.setzeAntwort((a) => (a.url === `${BASIS}/api/events/9` ? t.json(404, {}) : null));
    const f = await fehlerVon(ct.daten('/events/9'));
    expect(ct.modulPort('x').istNichtGefunden(f)).toBe(true);
  });
});

describe('Sitzung erneuern (lebt genau 24 h)', () => {
  it('nach 23 h meldet sich die Brücke von selbst neu an', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.daten('/events');
    t.vor(ERNEUERN_MS - 1);
    await ct.daten('/events');
    expect(t.anmeldungen()).toBe(1);
    t.vor(1);
    await ct.daten('/events');
    expect(t.anmeldungen()).toBe(2);
    const letzte = t.aufrufe[t.aufrufe.length - 1];
    expect((letzte.init.headers as Record<string, string>).Cookie).toBe('ChurchToolsV2_ct_test=s2');
  });

  it('scheitert das Erneuern, geht es mit der alten Sitzung weiter', async () => {
    const t = attrappe();
    const log: string[] = [];
    const ct = verbindung(t, log);
    await ct.daten('/events');
    t.vor(ERNEUERN_MS);
    t.setzeAnmeldung(() => t.json(503, {}));
    expect(await ct.daten('/events')).toEqual({ ok: true });
    expect(log.some((x) => x.includes('weiter mit der alten'))).toBe(true);
    const letzte = t.aufrufe[t.aufrufe.length - 1];
    expect((letzte.init.headers as Record<string, string>).Cookie).toBe('ChurchToolsV2_ct_test=s1');
  });
});

describe('Bremse nach 429', () => {
  it('nach 429 geht nichts mehr raus, bis Retry-After um ist', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.anmelden();
    let gebremst = true;
    t.setzeAntwort((a) =>
      a.url === `${BASIS}/api/events` && gebremst ? t.json(429, {}, [['retry-after', '30']]) : null,
    );
    expect((await fehlerVon(ct.daten('/events'))).status).toBe(503);
    gebremst = false;
    const vorher = t.aufrufe.length;
    t.vor(29_000);
    expect((await fehlerVon(ct.daten('/events'))).status).toBe(503);
    expect(t.aufrufe.length).toBe(vorher);
    t.vor(1_000);
    expect(await ct.daten('/events')).toEqual({ ok: true });
  });
});

describe('alte Schnittstelle', () => {
  it('mit CSRF-Token (einmal geholt) – über den AltAnfragePort liest die Live-Regel', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    const p = ct.altPort('Kein Recht an der Live-Ansicht.');
    const l = await liveLesen(p, 5, 6);
    expect(l.ok).toBe(true);
    await liveLesen(p, 5, 6);
    expect(t.aufrufe.filter((a) => a.url.endsWith('/api/csrftoken'))).toHaveLength(1);
    const ajax = t.aufrufe.find((a) => a.url.includes('index.php'));
    expect((ajax?.init.headers as Record<string, string>)['CSRF-Token']).toBe(
      'csrf-ChurchToolsV2_ct_test=s1',
    );
    expect(String(ajax?.init.body)).toContain('func=loadAgendaLivePosition');
  });

  it('HTML statt JSON (Anmeldeseite) → whoami entscheidet → neu anmelden', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.anmelden();
    t.vor(ANMELDE_ABSTAND_MS);
    let html = true;
    t.setzeAntwort((a) => {
      if (a.url.includes('index.php') && html) {
        html = false;
        t.alleTot();
        return new Response('<html>Anmelden</html>', { status: 200 });
      }
      return null;
    });
    expect(await ct.alt('loadAgendaLivePosition', {})).toEqual(LIVE);
    expect(t.anmeldungen()).toBe(2);
  });

  it('eine Weiterleitung (Anmeldeseite) → whoami entscheidet → neu anmelden', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.anmelden();
    t.vor(ANMELDE_ABSTAND_MS);
    let weiter = true;
    t.setzeAntwort((a) => {
      if (a.url.includes('index.php') && weiter) {
        weiter = false;
        t.alleTot();
        return new Response(null, { status: 302, headers: { location: '/?q=login' } });
      }
      return null;
    });
    expect(await ct.alt('loadAgendaLivePosition', {})).toEqual(LIVE);
    expect(t.anmeldungen()).toBe(2);
  });

  it('eine Ablehnung (status ≠ success) ist ein Fehler, keine tote Sitzung', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.anmelden();
    t.setzeAntwort((a) =>
      a.url.includes('index.php')
        ? t.json(200, { status: 'error', message: 'Keine Rechte' })
        : null,
    );
    const vorher = t.aufrufe.length;
    const f = await fehlerVon(ct.alt('saveAgendaLivePosition', {}));
    expect(f.message).toBe('Keine Rechte');
    // CSRF + Anfrage – kein whoami.
    expect(t.aufrufe.length - vorher).toBe(2);
  });

  it('401 auf der alten Schnittstelle mit angemeldeter Person → kein Recht für liveAgenda', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.anmelden();
    t.setzeAntwort((a) => (a.url.includes('index.php') ? t.json(401, {}) : null));
    const l = await liveLesen(ct.altPort('Kein Recht.'), 5, 6);
    expect(l).toEqual({ ok: false, grund: 'kein-recht' });
  });
});

describe('Schreiben und Uhr', () => {
  it('schreibt mit CSRF-Token und JSON-Rumpf', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.schreibe('/custommodules/7/customdatacategories/8/customdatavalues', {
      method: 'POST',
      json: { value: 'x' },
      verweigert: 'Kein Recht.',
    });
    const w = t.aufrufe[t.aufrufe.length - 1];
    expect(w.init.method).toBe('POST');
    expect((w.init.headers as Record<string, string>)['CSRF-Token']).toBe(
      'csrf-ChurchToolsV2_ct_test=s1',
    );
    expect(w.init.body).toBe('{"value":"x"}');
  });

  it('die Uhr von ChurchTools kommt aus dem Date-Kopf', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    const ctZeit = Date.parse('2026-12-10T10:00:00Z');
    t.setzeAntwort((a) =>
      a.url === `${BASIS}/api/events`
        ? t.json(200, { data: 1 }, [['date', new Date(ctZeit).toUTCString()]])
        : null,
    );
    await ct.daten('/events');
    expect(ct.ctJetzt()).toBe(ctZeit);
    t.vor(5_000);
    expect(ct.modulPort('x').jetzt()).toBe('2026-12-10T10:00:05.000Z');
  });
});

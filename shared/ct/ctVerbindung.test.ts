import { describe, expect, it } from 'vitest';
import { liveLesen } from './liveAgenda';
import { ANMELDE_ABSTAND_MS, ctVerbindung, ERNEUERN_MS } from './ctVerbindung';
import { BASIS, LIVE, TOKEN, attrappe, fehlerVon, verbindung } from './ctVerbindung.testutil';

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
    expect(ct.schluesselAbgelehnt()).toBe(true);
  });

  it('„Schlüssel abgelehnt“ merkt sich nur 401/403 der Anmeldung – ein Serverfehler nicht, eine gelungene Anmeldung setzt zurück (A17-5c)', async () => {
    const t = attrappe();
    let jetzt = 0;
    const ct = ctVerbindung({ basis: BASIS, token: TOKEN, fetch: t.holen, jetzt: () => jetzt });
    t.setzeAnmeldung(() => t.json(502, {}));
    await fehlerVon(ct.daten('/events'));
    expect(ct.schluesselAbgelehnt()).toBe(false);
    jetzt += ANMELDE_ABSTAND_MS;
    t.setzeAnmeldung(() => t.json(403, {}));
    await fehlerVon(ct.daten('/events'));
    expect(ct.schluesselAbgelehnt()).toBe(true);
    jetzt += ANMELDE_ABSTAND_MS;
    t.setzeAnmeldung(null);
    expect(await ct.daten('/events')).toEqual({ ok: true });
    expect(ct.schluesselAbgelehnt()).toBe(false);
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

describe('Lesende Hilfen für den Bau-Dienst', () => {
  it('roh liefert die Antwort ohne data-Hülle (z. B. /api/config)', async () => {
    const t = attrappe();
    t.setzeAntwort((a, sitzung) =>
      sitzung && a.url === `${BASIS}/api/config`
        ? t.json(200, { timezone: 'Europe/Berlin' })
        : null,
    );
    expect(await verbindung(t).roh('/config')).toEqual({ timezone: 'Europe/Berlin' });
  });

  it('datei schickt die Sitzung nur an die eigene Instanz – eine fremde Adresse geht nie raus', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    const e = await fehlerVon(ct.datei('https://fremd.example/api/files/1/x.woff2'));
    expect(e.status).toBe(502);
    expect(t.aufrufe).toHaveLength(0);
    // Gleicher Anfang, anderer Host („ct.test.evil“) zählt nicht als eigene Instanz.
    await fehlerVon(ct.datei(`${BASIS}.evil.example/x`));
    expect(t.aufrufe).toHaveLength(0);
  });

  it('datei lädt mit dem Cookie der Sitzung; die Antwort kommt unverändert zurück', async () => {
    const t = attrappe();
    t.setzeAntwort((a, sitzung) =>
      sitzung && a.url === `${BASIS}/files/x.woff2`
        ? new Response('wOF2abc', { headers: { 'content-type': 'font/woff2' } })
        : null,
    );
    const res = await verbindung(t).datei(`${BASIS}/files/x.woff2`);
    expect(await res.text()).toBe('wOF2abc');
    const aufruf = t.aufrufe.find((a) => a.url === `${BASIS}/files/x.woff2`)!;
    expect((aufruf.init.headers as Record<string, string>).Cookie).toBe('ChurchToolsV2_ct_test=s1');
    expect(aufruf.url).not.toContain(TOKEN);
  });

  it('datei: ein Serverfehler ist vorübergehend (502), keine Antwort „Datei fehlt“', async () => {
    const t = attrappe();
    t.setzeAntwort((a, sitzung) =>
      sitzung && a.url.endsWith('/x') ? new Response('', { status: 503 }) : null,
    );
    expect((await fehlerVon(verbindung(t).datei(`${BASIS}/x`))).status).toBe(502);
  });
});

describe('oeffentlich – ohne Anmeldung (W5-5-3)', () => {
  const VERBOT = {
    message: 'Forbidden to view calendars: [1].',
    messageKey: 'error.forbidden.view',
  };
  const anonym = (t: ReturnType<typeof attrappe>, f: (url: string) => Response | null) =>
    t.setzeAntwort((a) => (a.url.startsWith(`${BASIS}/api/pub`) ? f(a.url) : null));

  it('packt data aus und schickt nur Accept – kein Cookie, kein Schlüssel, keine Anmeldung', async () => {
    const t = attrappe();
    anonym(t, () => t.json(200, { data: [1, 2], meta: { count: 2 } }));
    expect(await verbindung(t).oeffentlich('/pub?limit=50')).toEqual([1, 2]);
    expect(t.aufrufe).toHaveLength(1);
    expect(t.aufrufe[0].url).toBe(`${BASIS}/api/pub?limit=50`);
    expect(t.aufrufe[0].init.headers).toEqual({ Accept: 'application/json' });
    expect(t.anmeldungen()).toBe(0);
  });

  it('auch wenn vorher eine Sitzung bestand: weder Cookie noch Token, keine neue Anmeldung, kein whoami', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.anmelden();
    anonym(t, () => t.json(200, { data: [] }));
    const vorher = t.aufrufe.length;
    await ct.oeffentlich('/pub');
    const neu = t.aufrufe.slice(vorher);
    expect(neu).toHaveLength(1);
    expect(JSON.stringify(neu[0].init.headers)).not.toMatch(/cookie|csrf|authorization/i);
    expect(neu[0].url).not.toContain(TOKEN);
    expect(t.anmeldungen()).toBe(1);
  });

  it('löst nie eine Anmeldung aus – auch nicht bei 401 und nicht nach einer toten Sitzung', async () => {
    const t = attrappe();
    anonym(t, () => t.json(401, { message: 'Session expired' }));
    const f = await fehlerVon(verbindung(t).oeffentlich('/pub', 'Nicht öffentlich.'));
    expect(f.status).toBe(403);
    expect(f.message).toBe('Nicht öffentlich.');
    expect(t.aufrufe).toHaveLength(1);
    expect(t.anmeldungen()).toBe(0);
  });

  it('ein anonymes 403 mit ChurchTools-Rumpf ist „nicht öffentlich“ (403, Text des Aufrufers); kein whoami', async () => {
    const t = attrappe();
    anonym(t, () => t.json(403, VERBOT));
    const f = await fehlerVon(verbindung(t).oeffentlich('/pub', 'Kalender nicht öffentlich.'));
    expect(f.status).toBe(403);
    expect(f.message).toBe('Kalender nicht öffentlich.');
    expect(t.aufrufe).toHaveLength(1);
  });

  it('ein 403 ohne ChurchTools-Rumpf (Proxy) ist vorübergehend (502) – nicht „nicht öffentlich“', async () => {
    const t = attrappe();
    anonym(t, () => new Response('<html>403</html>', { status: 403 }));
    expect((await fehlerVon(verbindung(t).oeffentlich('/pub'))).status).toBe(502);
  });

  it.each([500, 502, 503])('HTTP %i ist 502', async (status) => {
    const t = attrappe();
    anonym(t, () => t.json(status, { message: 'kaputt' }));
    expect((await fehlerVon(verbindung(t).oeffentlich('/pub'))).status).toBe(502);
  });

  it('404 bleibt 404', async () => {
    const t = attrappe();
    anonym(t, () => t.json(404, { message: 'weg' }));
    expect((await fehlerVon(verbindung(t).oeffentlich('/pub'))).status).toBe(404);
  });

  it('eine Weiterleitung ist ein Fehler (502), nie eine leere Antwort', async () => {
    const t = attrappe();
    anonym(t, () => new Response(null, { status: 302, headers: { location: `${BASIS}/login` } }));
    const f = await fehlerVon(verbindung(t).oeffentlich('/pub'));
    expect(f.status).toBe(502);
  });

  it('ein Netzfehler ist 502; der Schlüssel steht in keiner Meldung', async () => {
    const t = attrappe();
    const ct = ctVerbindung({
      basis: BASIS,
      token: TOKEN,
      fetch: () => Promise.reject(new TypeError(`fetch failed ${TOKEN}`)),
      jetzt: t.jetzt,
    });
    const f = await fehlerVon(ct.oeffentlich('/pub'));
    expect(f.status).toBe(502);
    expect(f.message).not.toContain(TOKEN);
  });

  it('eine Zeitüberschreitung ist 504', async () => {
    const ct = ctVerbindung({
      basis: BASIS,
      token: TOKEN,
      fetch: () => Promise.reject(new DOMException('zu spät', 'TimeoutError')),
    });
    expect((await fehlerVon(ct.oeffentlich('/pub'))).status).toBe(504);
  });

  it('429 anonym sperrt auch `daten` bis Retry-After um ist – und umgekehrt', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.anmelden();
    let gebremst = true;
    t.setzeAntwort((a) => {
      if (!gebremst) return null;
      if (a.url === `${BASIS}/api/pub`) return t.json(429, {}, [['retry-after', '30']]);
      if (a.url === `${BASIS}/api/events`) return t.json(429, {}, [['retry-after', '30']]);
      return null;
    });
    expect((await fehlerVon(ct.oeffentlich('/pub'))).status).toBe(503);
    gebremst = false;
    const vorher = t.aufrufe.length;
    t.vor(29_000);
    expect((await fehlerVon(ct.daten('/events'))).status).toBe(503);
    expect((await fehlerVon(ct.oeffentlich('/pub'))).status).toBe(503);
    expect(t.aufrufe.length).toBe(vorher);
    t.vor(1_000);
    expect(await ct.daten('/events')).toEqual({ ok: true });

    // umgekehrt: 429 mit Sitzung sperrt auch `oeffentlich`
    gebremst = true;
    t.vor(60_000);
    expect((await fehlerVon(ct.daten('/events'))).status).toBe(503);
    gebremst = false;
    const davor = t.aufrufe.length;
    expect((await fehlerVon(ct.oeffentlich('/pub'))).status).toBe(503);
    expect(t.aufrufe.length).toBe(davor);
    t.vor(30_000);
    anonym(t, () => t.json(200, { data: 'ja' }));
    expect(await ct.oeffentlich('/pub')).toBe('ja');
  });

  it('eine anonyme Ablehnung verwirft die Sitzung nicht (CSRF-Token bleibt)', async () => {
    const t = attrappe();
    const ct = verbindung(t);
    await ct.schreibe('/x', { method: 'POST', verweigert: 'v' });
    anonym(t, () => t.json(401, {}));
    await fehlerVon(ct.oeffentlich('/pub'));
    await ct.schreibe('/x', { method: 'POST', verweigert: 'v' });
    expect(t.aufrufe.filter((a) => a.url === `${BASIS}/api/csrftoken`)).toHaveLength(1);
  });
});

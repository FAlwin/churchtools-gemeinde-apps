import { request } from 'node:http';
import { networkInterfaces } from 'node:os';
import { afterEach, describe, expect, it } from 'vitest';
import { BUEHNEN_CSP, RUMPF_MAX, seitenServer, type Route, type SeitenServer } from './server';

interface Ergebnis {
  status: number;
  kopf: Record<string, string | string[] | undefined>;
  text: string;
}

/** Eine echte Anfrage – mit `node:http`, weil `fetch` den `Host`-Kopf nicht setzen lässt. */
function anfrage(o: {
  port: number;
  host?: string;
  methode?: string;
  pfad?: string;
  kopf?: Record<string, string>;
  rumpf?: string;
  ziel?: string;
}): Promise<Ergebnis> {
  return new Promise((ok, fehl) => {
    const req = request(
      {
        host: o.ziel ?? '127.0.0.1',
        port: o.port,
        method: o.methode ?? 'GET',
        path: o.pfad ?? '/',
        headers: { Host: o.host ?? `127.0.0.1:${o.port}`, ...o.kopf },
        timeout: 2000,
      },
      (res) => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', (t: string) => (text += t));
        res.on('end', () => ok({ status: res.statusCode ?? 0, kopf: res.headers, text }));
      },
    );
    req.on('error', fehl);
    req.on('timeout', () => req.destroy(new Error('Zeitgrenze')));
    req.end(o.rumpf);
  });
}

const offen: SeitenServer[] = [];
afterEach(async () => {
  await Promise.all(offen.splice(0).map((s) => s.schliessen()));
});

async function starten(routen: Route[], log: string[] = [], port = 0, ausweichen = false) {
  const s = await seitenServer({ port, ausweichen, routen, log: (t) => log.push(t) });
  offen.push(s);
  return s;
}

const ROUTEN: Route[] = [
  { methode: 'GET', pfad: '/', tu: () => ({ text: '<p>Seite</p>', typ: 'html' }) },
  { methode: 'POST', pfad: '/echo', tu: (r) => ({ json: { bekommen: r } }) },
  {
    methode: 'POST',
    pfad: '/kaputt',
    tu: () => {
      throw new Error('innen kaputt');
    },
  },
];

const schreibKopf = (port: number) => ({
  Origin: `http://127.0.0.1:${port}`,
  'Content-Type': 'application/json',
});

describe('seitenServer – nur dieser Rechner', () => {
  it('antwortet über 127.0.0.1', async () => {
    const s = await starten(ROUTEN);
    expect((await anfrage({ port: s.port() })).status).toBe(200);
    expect(s.adresse()).toBe(`http://127.0.0.1:${s.port()}`);
  });

  it('ist über die Netzwerk-Adresse des Rechners NICHT erreichbar', async () => {
    const ip = Object.values(networkInterfaces())
      .flat()
      .find((n) => n && n.family === 'IPv4' && !n.internal)?.address;
    if (!ip) return; // Rechner ohne Netz – nichts zu prüfen
    const s = await starten(ROUTEN);
    await expect(anfrage({ port: s.port(), ziel: ip })).rejects.toThrow();
  });

  it('weist einen fremden Host mit 403 ab (DNS-Rebinding)', async () => {
    const s = await starten(ROUTEN);
    const r = await anfrage({ port: s.port(), host: `boese.example:${s.port()}` });
    expect(r.status).toBe(403);
    expect(r.text).not.toContain('<p>');
  });
});

describe('seitenServer – Sicherheitsköpfe', () => {
  it('jede Antwort verbietet Einbetten und fremde Quellen und erlaubt kein CORS', async () => {
    const s = await starten(ROUTEN);
    for (const r of [
      await anfrage({ port: s.port() }),
      await anfrage({ port: s.port(), host: 'boese.example' }),
      await anfrage({ port: s.port(), pfad: '/gibtsnicht' }),
    ]) {
      expect(r.kopf['content-security-policy']).toContain("frame-ancestors 'none'");
      expect(r.kopf['content-security-policy']).toContain("default-src 'none'");
      expect(r.kopf['x-frame-options']).toBe('DENY');
      expect(r.kopf['x-content-type-options']).toBe('nosniff');
      expect(r.kopf['cache-control']).toBe('no-store');
      expect(r.kopf['access-control-allow-origin']).toBeUndefined();
    }
  });
});

describe('seitenServer – Bühne', () => {
  const BUEHNE: Route[] = [
    ...ROUTEN,
    { methode: 'GET', pfad: '/buehne', tu: () => ({ text: 'B', typ: 'html', csp: BUEHNEN_CSP }) },
    { methode: 'GET', pfad: '/buehne/stand', tu: () => ({ json: { roh: null } }) },
    { methode: 'GET', pfad: '/x.woff2', tu: () => ({ text: Buffer.from('wOF2'), typ: 'woff2' }) },
  ];

  it('nur ihre Antwort erlaubt die eigene Schrift; Einbetten und fremde Skripte bleiben verboten', async () => {
    const s = await starten(BUEHNE);
    const csp = async (pfad: string) =>
      String((await anfrage({ port: s.port(), pfad })).kopf['content-security-policy']);
    const buehne = await csp('/buehne?ansicht=klein');
    expect(buehne).toContain("font-src 'self'");
    for (const teil of ["default-src 'none'", "script-src 'self';", "frame-ancestors 'none'"])
      expect(buehne).toContain(teil);
    expect(buehne).not.toContain('unsafe');
    expect(await csp('/')).not.toContain('font-src');
    expect((await anfrage({ port: s.port(), pfad: '/x.woff2' })).kopf['content-type']).toBe(
      'font/woff2',
    );
  });

  it('ein fremder Host bekommt den Stand nicht, und CORS gibt es nicht', async () => {
    const s = await starten(BUEHNE);
    const fremd = await anfrage({ port: s.port(), host: 'boese.example', pfad: '/buehne/stand' });
    expect(fremd.status).toBe(403);
    expect(fremd.text).not.toContain('roh');
    const ok = await anfrage({ port: s.port(), pfad: '/buehne/stand' });
    expect(ok.status).toBe(200);
    expect(ok.kopf['access-control-allow-origin']).toBeUndefined();
  });
});

describe('seitenServer – schreibende Anfragen', () => {
  it('ohne Origin abgewiesen, von der Seite selbst mit JSON angenommen', async () => {
    const s = await starten(ROUTEN);
    const ohne = await anfrage({
      port: s.port(),
      methode: 'POST',
      pfad: '/echo',
      kopf: { 'Content-Type': 'application/json' },
      rumpf: '{"a":1}',
    });
    expect(ohne.status).toBe(403);
    const mit = await anfrage({
      port: s.port(),
      methode: 'POST',
      pfad: '/echo',
      kopf: schreibKopf(s.port()),
      rumpf: '{"a":1}',
    });
    expect(mit.status).toBe(200);
    expect(JSON.parse(mit.text)).toEqual({ bekommen: { a: 1 } });
  });

  it('ein Formular einer fremden Seite kommt nicht durch', async () => {
    const s = await starten(ROUTEN);
    const r = await anfrage({
      port: s.port(),
      methode: 'POST',
      pfad: '/echo',
      kopf: {
        Origin: 'https://boese.example',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      rumpf: 'a=1',
    });
    expect(r.status).toBe(403);
  });

  it(`mehr als ${RUMPF_MAX} Bytes → 413, kaputtes JSON → 400`, async () => {
    const s = await starten(ROUTEN);
    const gross = await anfrage({
      port: s.port(),
      methode: 'POST',
      pfad: '/echo',
      kopf: schreibKopf(s.port()),
      rumpf: JSON.stringify({ x: 'y'.repeat(RUMPF_MAX) }),
    }).catch(() => ({ status: 413 }));
    expect(gross.status).toBe(413);
    const kaputt = await anfrage({
      port: s.port(),
      methode: 'POST',
      pfad: '/echo',
      kopf: schreibKopf(s.port()),
      rumpf: '{a',
    });
    expect(kaputt.status).toBe(400);
  });

  it('ein Fehler im Weg wird 500 ohne Einzelheiten – die stehen nur im Protokoll', async () => {
    const log: string[] = [];
    const s = await starten(ROUTEN, log);
    const r = await anfrage({
      port: s.port(),
      methode: 'POST',
      pfad: '/kaputt',
      kopf: schreibKopf(s.port()),
      rumpf: '{}',
    });
    expect(r.status).toBe(500);
    expect(r.text).not.toContain('innen kaputt');
    expect(log.join('\n')).toContain('innen kaputt');
  });

  it('ungültige Wege sind 404; Angaben hinter ? zählen nicht', async () => {
    const s = await starten(ROUTEN);
    for (const pfad of ['//', '//[', '/%']) {
      expect((await anfrage({ port: s.port(), pfad })).status, pfad).toBe(404);
    }
    expect((await anfrage({ port: s.port(), pfad: '/?x=//' })).status).toBe(200);
  });

  it('unbekannter Weg 404, falsche Methode 405', async () => {
    const s = await starten(ROUTEN);
    expect((await anfrage({ port: s.port(), pfad: '/nix' })).status).toBe(404);
    expect((await anfrage({ port: s.port(), pfad: '/echo' })).status).toBe(405);
  });
});

describe('seitenServer – Port belegt', () => {
  it('mit „ausweichen“ nimmt er einen freien Port und sagt es', async () => {
    const erst = await starten(ROUTEN);
    const log: string[] = [];
    const zweit = await starten(ROUTEN, log, erst.port(), true);
    expect(zweit.port()).not.toBe(erst.port());
    expect(log.join('\n')).toContain(`Port ${erst.port()} ist belegt`);
    expect((await anfrage({ port: zweit.port() })).status).toBe(200);
  });

  it('ohne „ausweichen“ (Port festgelegt) bricht er verständlich ab', async () => {
    const erst = await starten(ROUTEN);
    await expect(starten(ROUTEN, [], erst.port(), false)).rejects.toThrow(/ist belegt/);
  });
});

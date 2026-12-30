/**
 * **Der kleine Web-Server der Brücke** (A17-5) – für die Einrichtungsseite und die Bühne. Bewusst
 * `node:http` ohne Framework: eine Handvoll Wege, alles andere ist 404.
 *
 * - Lauscht **nur auf `127.0.0.1`** (`ADRESSE`) – von anderen Rechnern nicht erreichbar.
 * - Jede Anfrage geht zuerst durch die **Wache** (`wache.ts`: `Host`, bei schreibenden `Origin` + JSON).
 * - Die Bühne (`/buehne`, A17-6g) darf zusätzlich Schriften dieses Servers laden (`BUEHNEN_CSP`), sonst gilt dasselbe.
 * - Jede Antwort trägt `SICHERHEITS_KOPF`: keine fremden Quellen, kein Einbetten in fremde Seiten (`frame-ancestors
 *   'none'`), nichts zwischenspeichern. Darum stehen Skript und Stil als eigene Dateien da, nie im HTML.
 * - Rumpf höchstens `RUMPF_MAX` Bytes – mehr braucht keine Aktion.
 * - Ist der Port belegt, nimmt der Server mit `ausweichen` einen freien (erster Start, Bauplan: „belegt → freier Port,
 *   steht im Terminal“), sonst bricht er mit einer verständlichen Meldung ab.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { wache } from './wache';

export const ADRESSE = '127.0.0.1';
export const STANDARD_PORT = 47817;
export const RUMPF_MAX = 4096;

export const SICHERHEITS_KOPF: Readonly<Record<string, string>> = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; " +
    "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

/** Für `GET /buehne`: dazu nur die eigene Schrift. */
export const BUEHNEN_CSP = `${SICHERHEITS_KOPF['Content-Security-Policy']}; font-src 'self'`;

const TYPEN = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  text: 'text/plain; charset=utf-8',
  woff2: 'font/woff2',
} as const;

export type Antwort =
  | { status?: number; json: unknown }
  | { status?: number; text: string | Buffer; typ: keyof typeof TYPEN; csp?: string };

export interface Route {
  methode: 'GET' | 'POST';
  pfad: string;
  /** `rumpf`: das gelesene JSON (nur bei POST, sonst `undefined`). */
  tu(rumpf: unknown): Antwort | Promise<Antwort>;
}

export interface SeitenUmgebung {
  port: number;
  /** Bei belegtem Port einen freien nehmen (nur, solange niemand einen Port festgelegt hat). */
  ausweichen: boolean;
  routen: Route[];
  log: (text: string) => void;
}

function lauschen(server: Server, port: number): Promise<number> {
  return new Promise((ok, fehl) => {
    const beiFehler = (e: Error): void => {
      server.off('listening', beiFertig);
      fehl(e);
    };
    const beiFertig = (): void => {
      server.off('error', beiFehler);
      const a = server.address();
      ok(typeof a === 'object' && a ? a.port : port);
    };
    server.once('error', beiFehler);
    server.once('listening', beiFertig);
    server.listen(port, ADRESSE);
  });
}

class ZuGross extends Error {}

function rumpfLesen(req: IncomingMessage): Promise<string> {
  return new Promise((ok, fehl) => {
    const teile: Buffer[] = [];
    let laenge = 0;
    req.on('data', (b: Buffer) => {
      laenge += b.length;
      if (laenge > RUMPF_MAX) {
        fehl(new ZuGross());
        req.destroy();
        return;
      }
      teile.push(b);
    });
    req.on('end', () => ok(Buffer.concat(teile).toString('utf8')));
    req.on('error', fehl);
  });
}

function senden(res: ServerResponse, a: Antwort): void {
  const kopf: Record<string, string> = { ...SICHERHEITS_KOPF };
  let rumpf: string | Buffer;
  if ('json' in a) {
    kopf['Content-Type'] = 'application/json; charset=utf-8';
    rumpf = JSON.stringify(a.json);
  } else {
    kopf['Content-Type'] = TYPEN[a.typ];
    rumpf = a.text;
    if (a.csp) kopf['Content-Security-Policy'] = a.csp;
  }
  res.writeHead(a.status ?? 200, kopf);
  res.end(rumpf);
}

export async function seitenServer(u: SeitenUmgebung) {
  let port = u.port;

  async function behandeln(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const kopf = (n: string): string | undefined => {
      const w = req.headers[n];
      return Array.isArray(w) ? w[0] : w;
    };
    const methode = (req.method ?? 'GET').toUpperCase();
    const urteil = wache(
      {
        methode,
        host: kopf('host'),
        origin: kopf('origin'),
        secFetchSite: kopf('sec-fetch-site'),
        inhalt: kopf('content-type'),
      },
      port,
    );
    if (!urteil.ok) {
      senden(res, { status: urteil.status, text: urteil.text, typ: 'text' });
      return;
    }
    const pfad = (req.url ?? '/').split('?')[0];
    const suche = methode === 'HEAD' ? 'GET' : methode;
    const route = u.routen.find((r) => r.pfad === pfad && r.methode === suche);
    if (!route) {
      const andere = u.routen.some((r) => r.pfad === pfad);
      senden(res, {
        status: andere ? 405 : 404,
        text: andere ? 'Nicht erlaubt.' : 'Nicht gefunden.',
        typ: 'text',
      });
      return;
    }
    let rumpf: unknown;
    if (route.methode === 'POST') {
      let text: string;
      try {
        text = await rumpfLesen(req);
      } catch (e) {
        if (e instanceof ZuGross) senden(res, { status: 413, text: 'Zu groß.', typ: 'text' });
        return;
      }
      try {
        rumpf = text ? JSON.parse(text) : {};
      } catch {
        senden(res, { status: 400, json: { fehler: 'Kein gültiges JSON.' } });
        return;
      }
    }
    try {
      senden(res, await route.tu(rumpf));
    } catch (e) {
      u.log(`Einrichtungsseite: ${(e as Error).message}`);
      senden(res, { status: 500, json: { fehler: 'Interner Fehler – siehe Protokoll.' } });
    }
  }

  const server = createServer((req, res) => void behandeln(req, res));
  server.requestTimeout = 10_000;
  server.headersTimeout = 10_000;
  try {
    port = await lauschen(server, u.port);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw e;
    if (!u.ausweichen) {
      throw new Error(
        `Port ${u.port} ist belegt – ein anderes Programm nutzt ihn (oder die Brücke läuft schon). In einstellungen.json „port“ ändern oder das andere Programm beenden.`,
      );
    }
    port = await lauschen(server, 0);
    u.log(`Port ${u.port} ist belegt – die Seite nimmt vorerst Port ${port}.`);
  }

  return {
    port: (): number => port,
    adresse: (): string => `http://${ADRESSE}:${port}`,
    schliessen(): Promise<void> {
      return new Promise((ok) => {
        server.close(() => ok());
        server.closeAllConnections();
      });
    },
  };
}

export type SeitenServer = Awaited<ReturnType<typeof seitenServer>>;

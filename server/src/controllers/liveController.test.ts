import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Wechsel } from '@shared/ct/liveVerlauf';
import { liveFaelle, type LiveDienst } from '@shared/live/faelle.testutil';
import { LiveGegenstelle, TERMIN } from '@shared/live/gegenstelle.testutil';
import { errorHandler } from '../middleware/errorHandler.js';
import setlistRoutes from '../routes/setlist.js';
import { auftragSchema } from './liveController.js';

/**
 * Der Server-Anschluss gegen dieselben Fälle wie die Erweiterung (`client/src/services/liveMitschalten.test.ts`) – über die
 * echten Routen, samt zod und Fehlerbehandlung. Nur die Anmeldung ist nachgebaut: Das Cookie kommt aus dem Kopf `x-cookie`.
 */
vi.mock('../middleware/session.js', async (original) => ({
  ...(await original<typeof import('../middleware/session.js')>()),
  requireSession: (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    req.ctCookie = req.get('x-cookie');
    next();
  },
}));

const echtesFetch = globalThis.fetch;
let server: Server;
let basis = '';
let nr = 0;

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', setlistRoutes);
  app.use(errorHandler);
  await new Promise<void>((ok) => {
    server = app.listen(0, '127.0.0.1', () => ok());
  });
  basis = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/services`;
});
afterAll(() => new Promise((ok) => server.close(ok)));
afterEach(() => vi.unstubAllGlobals());

async function rufe<T>(cookie: string, pfad: string, body?: unknown): Promise<T> {
  const res = await echtesFetch(`${basis}${pfad}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'x-cookie': cookie, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw Object.assign(new Error('Antwort'), { status: res.status });
  return (await res.json()) as T;
}

/** Ein 401 wird zu dieser Antwort – wie in `liveMitschalten.ts` der App; alles andere fliegt weiter. */
const beiAbgemeldet =
  <T>(antwort: T) =>
  (e: unknown): T => {
    if ((e as { status?: number }).status === 401) return antwort;
    throw e;
  };

type Stand = Awaited<ReturnType<LiveDienst['stand']>>;
type Ergebnis = Awaited<ReturnType<LiveDienst['schalten']>>;

const dienstFuer = (cookie: string): LiveDienst => ({
  termin: (id) => rufe(cookie, `/${id}/live`),
  stand: (id, agenda) =>
    rufe<Stand>(cookie, `/${id}/live/stand?agenda=${agenda}`).catch(
      beiAbgemeldet<Stand>({ ok: false, grund: 'abgemeldet' }),
    ),
  schalten: (id, auftrag) =>
    rufe<Ergebnis>(cookie, `/${id}/live`, auftrag).catch(
      beiAbgemeldet<Ergebnis>({ art: 'fehler', grund: 'abgemeldet' }),
    ),
});

liveFaelle('Server', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const ct = new LiveGegenstelle();
  vi.stubGlobal('fetch', ct.fetch);
  // Je Fall ein eigenes Cookie: Das CSRF-Token wird je Sitzung gemerkt.
  return { ct, dienst: dienstFuer(`ChurchTools_sid=${nr++}`) };
});

describe('der Auftrag', () => {
  it('ein Wechsel mit allen Feldern kommt unverändert durch', () => {
    const alle: Required<Wechsel> = {
      stelle: 2,
      punktId: 13,
      titel: 'Lied A',
      zeit: 1,
      zusatzDavor: 60,
      ausgleich: -10,
      neu: true,
      lied: true,
      liedId: 130,
      liedName: 'Lied A',
      reset: true,
    };
    const auftrag = { ziel: 13, erwartet: { stelle: null, seit: null }, offen: [alle] };
    expect(auftragSchema.parse(auftrag)).toEqual(auftrag);
  });

  it('ein Ziel, das keine Punkt-ID ist: 400, nichts geschrieben', async () => {
    const ct = new LiveGegenstelle();
    vi.stubGlobal('fetch', ct.fetch);
    const auftrag = { ziel: 0, erwartet: ct.erwartet(), offen: [] };
    await expect(rufe('x=1', `/${TERMIN}/live`, auftrag)).rejects.toMatchObject({ status: 400 });
    expect(ct.geschrieben).toEqual([]);
  });
});

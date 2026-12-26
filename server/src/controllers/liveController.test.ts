import type { Request, Response as ExpressResponse } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import type { Wechsel } from '@shared/ct/liveVerlauf';
import { liveFaelle, type LiveDienst } from '@shared/live/faelle.testutil';
import { ICH, LiveGegenstelle, TERMIN } from '@shared/live/gegenstelle.testutil';
import { HttpError } from '../middleware/errorHandler.js';
import {
  auftragSchema,
  getLiveStandCtrl,
  getLiveTerminCtrl,
  postLiveCtrl,
} from './liveController.js';

/**
 * Der Server-Anschluss gegen dieselben Fälle wie die Erweiterung (`client/src/services/liveMitschalten.test.ts`) – über die
 * Controller, also samt zod. Ein 401 des Controllers wird hier zu „abgemeldet“, wie es `liveMitschalten` in der App tut.
 */
let nr = 0;

type Ctrl = (req: Request, res: ExpressResponse) => Promise<void>;
async function rufe<T>(ctrl: Ctrl, cookie: string, teil: Partial<Request>): Promise<T> {
  let antwort: unknown;
  const req = { ctCookie: cookie, ctUserId: ICH, query: {}, ...teil } as unknown as Request;
  const res = {
    json: (x: unknown) => {
      antwort = JSON.parse(JSON.stringify(x));
    },
  } as unknown as ExpressResponse;
  await ctrl(req, res);
  return antwort as T;
}
/** Ein 401 wird zu dieser Antwort, alles andere fliegt weiter. */
const beiAbgemeldet =
  <T>(antwort: T) =>
  (e: unknown): T => {
    if (e instanceof HttpError && e.status === 401) return antwort;
    throw e;
  };

type Stand = Awaited<ReturnType<LiveDienst['stand']>>;
type Ergebnis = Awaited<ReturnType<LiveDienst['schalten']>>;

function dienstFuer(cookie: string): LiveDienst {
  const params = (eventId: number) => ({ eventId: String(eventId) });
  return {
    termin: (id) => rufe(getLiveTerminCtrl, cookie, { params: params(id) }),
    stand: (id, agenda) =>
      rufe<Stand>(getLiveStandCtrl, cookie, {
        params: params(id),
        query: { agenda: String(agenda) },
      }).catch(beiAbgemeldet<Stand>({ ok: false, grund: 'abgemeldet' })),
    schalten: (id, auftrag) =>
      rufe<Ergebnis>(postLiveCtrl, cookie, {
        params: params(id),
        body: JSON.parse(JSON.stringify(auftrag)) as unknown,
      }).catch(beiAbgemeldet<Ergebnis>({ art: 'fehler', grund: 'abgemeldet' })),
  };
}

afterEach(() => vi.unstubAllGlobals());

liveFaelle('Server', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const ct = new LiveGegenstelle();
  vi.stubGlobal('fetch', ct.fetch);
  // Je Fall ein eigenes Cookie: Das CSRF-Token wird je Sitzung gemerkt.
  return { ct, dienst: dienstFuer(`ChurchTools_sid=${nr++}`) };
});

describe('auftragSchema', () => {
  it('lässt einen Wechsel mit allen Feldern unverändert durch', () => {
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

  it('lehnt ein Ziel ab, das keine Punkt-ID ist, und schreibt nichts', async () => {
    const ct = new LiveGegenstelle();
    vi.stubGlobal('fetch', ct.fetch);
    const body = { ziel: 0, erwartet: ct.erwartet(), offen: [] };
    const params = { eventId: String(TERMIN) };
    await expect(rufe(postLiveCtrl, 'x=1', { params, body })).rejects.toBeInstanceOf(ZodError);
    expect(ct.geschrieben).toEqual([]);
  });
});

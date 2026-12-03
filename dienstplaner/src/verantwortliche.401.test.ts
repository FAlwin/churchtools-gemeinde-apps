import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { ApiError } from '@ui/ct/fehler';
import {
  KeinSpeicherRecht,
  verbindungEinrichten,
  _bremseLoesen,
  _vergissCsrf,
} from '@ui/ct/verbindung';
import { VERANTWORTLICH_VERWEIGERT, verantwortlicheAendern } from './verantwortliche';

/**
 * **401 mit der Meldung „Stammdaten bearbeiten (edit masterdata)“ ist KEINE abgelaufene Sitzung** (gemessen 02.12.2026,
 * `messung-t3.md` §3). Hier läuft die echte Verbindung (`@ui/ct/verbindung`, nicht ersetzt) gegen ein nachgestelltes
 * ChurchTools: Die Antwort auf `PATCH /events/{id}` ist 401, `GET /whoami` nennt eine angemeldete Person. Erwartet: ein
 * `KeinSpeicherRecht` (Status 403, Meldung zu den Verantwortlichen) – kein 401, also nichts, was die App abmeldet oder die
 * Anmeldung verwirft. Der Gegenfall (`whoami` = niemand) bleibt ein echtes 401.
 */
const MELDUNG =
  'Die Berechtigung "Stammdaten bearbeiten (edit masterdata) - Events" ist notwendig.';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

let aufrufe: { methode: string; pfad: string }[];
let wer: number;

beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  verbindungEinrichten({});
  aufrufe = [];
  wer = 5;
  vi.stubGlobal('window', {
    settings: { base_url: 'https://ct.test/' },
    location: { origin: 'https://ct.test' },
  });
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const pfad = new URL(url).pathname;
      aufrufe.push({ methode: init?.method ?? 'GET', pfad });
      if (pfad === '/api/csrftoken') return Promise.resolve(json(200, { data: 'csrf' }));
      if (pfad === '/api/whoami') return Promise.resolve(json(200, { data: { id: wer } }));
      if (pfad === '/api/events/12' && (init?.method ?? 'GET') === 'GET')
        return Promise.resolve(json(200, { data: { id: 12, adminIds: [1, 19] } }));
      if (pfad === '/api/events/12' && init?.method === 'PATCH')
        return Promise.resolve(json(401, { message: MELDUNG }));
      return Promise.resolve(json(404, {}));
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PATCH adminIds ohne „edit masterdata“ → 401', () => {
  it('angemeldet: KeinSpeicherRecht mit der Meldung zu den Verantwortlichen – kein 401, keine Abmeldung, kein Nachlesen', async () => {
    const e = await verantwortlicheAendern({ eventId: 12, gesehen: [1, 19], gewollt: [1] }).catch(
      (x: unknown) => x,
    );
    expect(e).toBeInstanceOf(KeinSpeicherRecht);
    expect((e as ApiError).status).toBe(403);
    expect((e as ApiError).status).not.toBe(401);
    expect(fehlerMeldung(e).text).toBe(
      'ChurchTools erlaubt dir nicht, die Verantwortlichen zu ändern.',
    );
    expect(fehlerMeldung(e).text).not.toMatch(/nicht mehr angemeldet/);
    // Gefragt wurde, wer angemeldet ist; danach nichts mehr geschrieben oder nachgelesen.
    expect(aufrufe.map((a) => a.pfad)).toEqual([
      '/api/events/12',
      '/api/csrftoken',
      '/api/events/12',
      '/api/whoami',
    ]);
    expect(VERANTWORTLICH_VERWEIGERT).toBe(fehlerMeldung(e).text);
  });

  it('Gegenfall: wirklich niemand angemeldet bleibt ein 401', async () => {
    wer = -1;
    const e = await verantwortlicheAendern({ eventId: 12, gesehen: [1, 19], gewollt: [1] }).catch(
      (x: unknown) => x,
    );
    expect((e as ApiError).status).toBe(401);
    expect(e).not.toBeInstanceOf(KeinSpeicherRecht);
  });
});

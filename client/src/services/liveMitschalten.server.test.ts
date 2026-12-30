import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MitschaltAuftrag } from '@shared/live/mitschalten';
import {
  LIVE_SCHALTEN_GRENZE_MS,
  LIVE_STAND_GRENZE_MS,
  liveSchalten,
  liveStand,
  liveTermin,
} from './liveMitschalten';
import { getReachable, markReachable } from './reachability';

/** Der Weg der App zu unserem Server: Adresse, Methode, Rumpf – und was aus einem Fehler wird. */
const auftrag: MitschaltAuftrag = { ziel: 13, erwartet: { stelle: 2, seit: 5 }, offen: [] };

const antworte = (status: number, body: unknown = { error: 'weg' }) => {
  const abruf = vi.fn((_url: string, _init?: RequestInit) =>
    Promise.resolve(new Response(JSON.stringify(body), { status })),
  );
  vi.stubGlobal('fetch', abruf);
  return abruf;
};
afterEach(() => vi.unstubAllGlobals());

describe('liveMitschalten über den eigenen Server', () => {
  it('ruft die drei Wege auf', async () => {
    const abruf = antworte(200, { darf: false });
    await liveTermin(397);
    await liveStand(397, 34);
    await liveSchalten(397, auftrag);
    expect(abruf.mock.calls.map(([url, init]) => [init?.method ?? 'GET', url])).toEqual([
      ['GET', '/api/services/397/live'],
      ['GET', '/api/services/397/live/stand?agenda=34'],
      ['POST', '/api/services/397/live'],
    ]);
    expect(JSON.parse(abruf.mock.calls[2][1]?.body as string)).toEqual(auftrag);
  });

  it.each([
    [401, 'abgemeldet'],
    [403, 'kein-recht'],
    [503, 'voruebergehend'],
  ])('%i: Stand und Schalten melden %s, statt zu werfen', async (status, grund) => {
    const abruf = antworte(status);
    // Vor dem Abmelden fragt `apiFetch` nach, ob sich die Sitzung erneuern lässt.
    abruf.mockImplementation((url) =>
      Promise.resolve(
        url.endsWith('/api/auth/me')
          ? new Response(JSON.stringify({ authenticated: false }), { status: 200 })
          : new Response(JSON.stringify({ error: 'weg' }), { status }),
      ),
    );
    expect(await liveStand(397, 34)).toEqual({ ok: false, grund });
    expect(await liveSchalten(397, auftrag)).toEqual({ art: 'fehler', grund });
  });

  it('kein Netz: vorübergehend; das Laden wirft (kein „darf nicht“)', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    expect(await liveSchalten(397, auftrag)).toEqual({ art: 'fehler', grund: 'voruebergehend' });
    await expect(liveTermin(397)).rejects.toThrow();
  });
});

/** Hängt das WLAN, kommt weder Antwort noch Fehler: Ohne Grenze stand „Live“ dann bis zum Neuladen still. */
describe('hängende Verbindung', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    markReachable(true);
  });
  afterEach(() => vi.useRealTimers());

  /** Wie der Browser: antwortet nie, bricht aber ab, wenn das Signal es verlangt. */
  const haengt = (init?: RequestInit) =>
    new Promise<Response>((_, nein) =>
      init?.signal?.addEventListener('abort', () =>
        nein(new DOMException('abgebrochen', 'AbortError')),
      ),
    );
  const abgewartet = async (p: Promise<unknown>, ms: number) => {
    let fertig = false;
    const r = p.then(
      (wert) => ((fertig = true), wert),
      (e: unknown) => ((fertig = true), e),
    );
    await vi.advanceTimersByTimeAsync(ms - 1);
    const vorher = fertig;
    await vi.advanceTimersByTimeAsync(1);
    return { vorher, fertig, wert: fertig ? await r : undefined };
  };

  it.each([
    ['Stand', LIVE_STAND_GRENZE_MS, () => liveStand(397, 34), { ok: false }],
    ['Schalten', LIVE_SCHALTEN_GRENZE_MS, () => liveSchalten(397, auftrag), { art: 'fehler' }],
  ])(
    '%s: nach der Grenze „vorübergehend“, die App gilt nicht als offline',
    async (_n, ms, f, r) => {
      vi.stubGlobal('fetch', (_u: string, init?: RequestInit) => haengt(init));
      expect(await abgewartet(f(), ms)).toEqual({
        vorher: false,
        fertig: true,
        wert: { ...r, grund: 'voruebergehend' },
      });
      expect(getReachable()).toBe(true);
    },
  );

  it('Termin: wirft (kein „darf nicht“), die App gilt nicht als offline', async () => {
    vi.stubGlobal('fetch', (_u: string, init?: RequestInit) => haengt(init));
    const r = await abgewartet(liveTermin(397), LIVE_SCHALTEN_GRENZE_MS);
    expect(r).toMatchObject({ vorher: false, fertig: true, wert: { status: 504 } });
    expect(getReachable()).toBe(true);
  });

  it('hängt erst das Erneuern der Sitzung (nach 401), gilt die Grenze auch dafür', async () => {
    let auflegen = () => {};
    vi.stubGlobal('fetch', (url: string) =>
      url.endsWith('/api/auth/me')
        ? new Promise((_, nein) => (auflegen = () => nein(new TypeError('weg'))))
        : Promise.resolve(new Response(JSON.stringify({ error: 'weg' }), { status: 401 })),
    );
    const r = await abgewartet(liveStand(397, 34), LIVE_STAND_GRENZE_MS);
    expect(r).toMatchObject({ fertig: true, wert: { ok: false, grund: 'voruebergehend' } });
    // Das Erneuern ist für alle Anfragen gebündelt (`api.ts`) – offen gelassen, hinge der nächste Test daran.
    auflegen();
    await vi.advanceTimersByTimeAsync(0);
  });

  it('gelingt das Erneuern erst nach der Grenze, wird das Schalten nicht noch hinterhergeschickt', async () => {
    let gesendet = 0;
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (url.endsWith('/api/auth/me')) {
        await new Promise((r) => setTimeout(r, LIVE_SCHALTEN_GRENZE_MS + 1000));
        return new Response(JSON.stringify({ authenticated: true }));
      }
      if (init?.signal?.aborted) throw new DOMException('abgebrochen', 'AbortError');
      gesendet++;
      return new Response(JSON.stringify({ error: 'weg' }), { status: 401 });
    });
    const r = await abgewartet(liveSchalten(397, auftrag), LIVE_SCHALTEN_GRENZE_MS);
    expect(r.wert).toEqual({ art: 'fehler', grund: 'voruebergehend' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(gesendet).toBe(1);
    expect(getReachable()).toBe(true);
  });

  it('ein echter Netzfehler meldet weiter offline', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    await liveStand(397, 34);
    expect(getReachable()).toBe(false);
  });
});

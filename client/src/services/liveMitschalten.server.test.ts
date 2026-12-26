import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MitschaltAuftrag } from '@shared/live/mitschalten';
import { liveSchalten, liveStand, liveTermin } from './liveMitschalten';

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

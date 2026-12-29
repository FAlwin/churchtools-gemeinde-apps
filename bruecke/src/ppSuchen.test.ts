import { describe, expect, it } from 'vitest';
import { ppAntwortet, ppSuchen } from './ppSuchen';

describe('ProPresenter suchen (A17-5c)', () => {
  it('Port aus den Einstellungen, bestätigt mit /version – samt Namen', async () => {
    const urls: string[] = [];
    const holen = (async (url: string | URL) => {
      urls.push(String(url));
      return new Response(JSON.stringify({ name: 'MacBook-von-Alwin', host_description: 'x' }));
    }) as typeof fetch;
    expect(await ppSuchen({ port: () => Promise.resolve(64375), fetch: holen })).toEqual({
      adresse: 'http://127.0.0.1:64375',
      name: 'MacBook-von-Alwin',
    });
    expect(urls).toEqual(['http://127.0.0.1:64375/version']);
  });

  it('kein Port (Windows, nichts eingestellt) → nichts gefunden, keine Anfrage', async () => {
    let gerufen = false;
    const holen = (async () => {
      gerufen = true;
      return new Response('{}');
    }) as typeof fetch;
    expect(await ppSuchen({ port: () => Promise.resolve(null), fetch: holen })).toBeNull();
    expect(gerufen).toBe(false);
  });

  it('folgt keiner Weiterleitung', async () => {
    let gesehen: RequestInit | undefined;
    const holen = (async (_url: string | URL, init?: RequestInit) => {
      gesehen = init;
      return new Response(null, { status: 302, headers: { Location: 'http://anderswo.example' } });
    }) as typeof fetch;
    expect(await ppAntwortet('http://127.0.0.1:1', holen)).toBeNull();
    expect(gesehen?.redirect).toBe('manual');
  });

  it('antwortet nicht, Fehlerstatus oder kein JSON → nicht gefunden', async () => {
    const weg = (async () => {
      throw new TypeError('fetch failed');
    }) as typeof fetch;
    const status = (async () => new Response('{}', { status: 404 })) as typeof fetch;
    const kaputt = (async () => new Response('<html>')) as typeof fetch;
    for (const h of [weg, status, kaputt])
      expect(await ppAntwortet('http://127.0.0.1:1', h)).toBeNull();
    const ohneName = (async () => new Response('{}')) as typeof fetch;
    expect(await ppAntwortet('http://127.0.0.1:1', ohneName)).toEqual({
      adresse: 'http://127.0.0.1:1',
      name: null,
    });
  });
});

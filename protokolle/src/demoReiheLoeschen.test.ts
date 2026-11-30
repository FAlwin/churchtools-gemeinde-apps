// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _bremseLoesen, _vergissCsrf } from '@ui/ct/verbindung';
import { demoStarten } from './demo';
import { ladeThemenreihen, themenreiheLoeschen } from './themenreiheSchreiben';

/** Reihe löschen in `?demo`: Die Jona-Reihe der Jugend lässt sich weich löschen und ist danach weg – die Technik-Reihen bleiben. */
const echtesFetch = window.fetch;
const JUGEND = { modul: 20, kategorie: 61 };
const TECHNIK = { modul: 20, kategorie: 81 };
beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  (window as { settings?: { base_url?: string } }).settings = { base_url: 'https://ct.test/' };
  demoStarten('x');
});
afterEach(() => {
  window.fetch = echtesFetch;
  delete (window as { settings?: unknown }).settings;
  vi.restoreAllMocks();
});

describe('Demo: Reihe löschen', () => {
  it('die Reihe verschwindet aus der Liste; im Speicher bleibt sie mit Vermerk', async () => {
    const vorher = await ladeThemenreihen(JUGEND);
    const jona = vorher.find((r) => r.id === 'demo-reihe-jona')!;
    expect(jona).toBeTruthy();
    const r = await themenreiheLoeschen(JUGEND, jona, 1, '2026-11-30T09:00:00Z');
    expect(r.geloescht).toEqual({ von: 1, am: '2026-11-30T09:00:00Z' });
    expect((await ladeThemenreihen(JUGEND)).map((x) => x.id)).toEqual(
      vorher.filter((x) => x.id !== 'demo-reihe-jona').map((x) => x.id),
    );
  });

  it('die Reihen einer anderen Gruppe bleiben unberührt', async () => {
    const technik = await ladeThemenreihen(TECHNIK);
    expect(technik.length).toBeGreaterThan(0);
    const jona = (await ladeThemenreihen(JUGEND))[0];
    await themenreiheLoeschen(JUGEND, jona, 1, '2026-11-30T09:00:00Z');
    expect(await ladeThemenreihen(TECHNIK)).toEqual(technik);
  });
});

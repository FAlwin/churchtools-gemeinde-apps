// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  flushPendingAnnotations,
  pullAnnotations,
  resetSync,
  stricheFestmachen,
  stricheSchreiben,
  strichLageLesen,
} from './annotations';
import { setSessionExpiredHandler } from './api';
import { strichAbdruck } from '@ui/lied/strichLage';
import type { Satzplan } from '@ui/lied/rollenAbbildung';

/**
 * Striche am Teil (OSN N7): Bild und Lage gehen zusammen ins Gerät und zum Konto. Eine Lage gilt nur für das Bild, zu
 * dem sie geschrieben wurde – schreibt ein älterer App-Stand das Bild neu, ist die Seite wieder Altbestand.
 */
const DRAW = 'worship_docdraw_';
const LAGE_NS = 'worship_doclage_';
const KEY = 'song7_voriginal_0';
const BILD = 'data:image/png;base64,QUJD';
const SATZ: Satzplan = {
  stuecke: [
    { teil: 0, original: 0, vorkommen: 0, seite: 0, spalte: 0, x: 15, y0: 30, y1: 80, imTeil: 0 },
  ],
  weiterschalten: [{ seite: 0, y: 50 }],
  kopfEnde: 30,
  spalten: 1,
  seiten: 1,
};
const IN_SATZ = { satz: SATZ, lage: 'L1' };

function antwort(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
function puts(mock: ReturnType<typeof vi.fn>) {
  return mock.mock.calls
    .filter((c) => (c[1] as RequestInit | undefined)?.method === 'PUT')
    .map((c) => JSON.parse(String((c[1] as RequestInit).body)) as Record<string, unknown>);
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  resetSync();
  setSessionExpiredHandler(null);
});
afterEach(() => {
  // Was ein Test vorgemerkt hat, darf nicht im Rumpf des nächsten landen.
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(() => Promise.resolve(antwort(200))),
  );
  flushPendingAnnotations();
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetSync();
});

describe('stricheSchreiben', () => {
  it('Bild und Lage zusammen – im Gerät und in EINEM Aufruf zum Konto', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(antwort(200)));
    vi.stubGlobal('fetch', fetchMock);
    stricheSchreiben(DRAW + KEY, BILD, IN_SATZ);
    expect(localStorage.getItem(DRAW + KEY)).toBe(BILD);
    expect(strichLageLesen(DRAW + KEY)).toMatchObject({ lage: 'L1', abdruck: strichAbdruck(BILD) });
    // Nur die Felder, die das Umsetzen braucht – keine Weiterschalt-Punkte.
    expect(strichLageLesen(DRAW + KEY)?.satz).not.toHaveProperty('weiterschalten');
    flushPendingAnnotations();
    const [rumpf] = puts(fetchMock);
    expect(rumpf.strokes).toBe(BILD);
    expect(rumpf.strichLage).toMatchObject({ lage: 'L1' });
  });

  it('ohne Satz (unbekannt) oder ohne Bild: die Lage wird entfernt, nie stehen gelassen', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() => Promise.resolve(antwort(200))),
    );
    stricheSchreiben(DRAW + KEY, BILD, IN_SATZ);
    stricheSchreiben(DRAW + KEY, 'data:image/png;base64,QUJE', null);
    expect(localStorage.getItem(LAGE_NS + KEY)).toBeNull();
    stricheSchreiben(DRAW + KEY, BILD, IN_SATZ);
    stricheSchreiben(DRAW + KEY, null, IN_SATZ);
    expect(localStorage.getItem(LAGE_NS + KEY)).toBeNull();
    expect(localStorage.getItem(DRAW + KEY)).toBeNull();
  });

  it('ein Bild, das ohne Lage neu geschrieben wurde, gilt als Altbestand', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() => Promise.resolve(antwort(200))),
    );
    stricheSchreiben(DRAW + KEY, BILD, IN_SATZ);
    // Wie ein älterer App-Stand: nur das Bild.
    localStorage.setItem(DRAW + KEY, 'data:image/png;base64,QUJE');
    expect(strichLageLesen(DRAW + KEY)).toBeNull();
  });
});

describe('stricheFestmachen', () => {
  it('schreibt nur die Lage, das Bild bleibt – und nur einmal', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(antwort(200)));
    vi.stubGlobal('fetch', fetchMock);
    localStorage.setItem(DRAW + KEY, BILD);
    expect(stricheFestmachen(DRAW + KEY, IN_SATZ)).toBe(true);
    expect(localStorage.getItem(DRAW + KEY)).toBe(BILD);
    expect(strichLageLesen(DRAW + KEY)?.lage).toBe('L1');
    // Eine gültige Lage wird nicht überschrieben (sonst würde verrutschter Bestand neu „festgemacht“).
    expect(stricheFestmachen(DRAW + KEY, { satz: SATZ, lage: 'L2' })).toBe(false);
    expect(strichLageLesen(DRAW + KEY)?.lage).toBe('L1');
    flushPendingAnnotations();
    const [rumpf] = puts(fetchMock);
    expect(rumpf).not.toHaveProperty('strokes');
    expect(rumpf.strichLage).toMatchObject({ lage: 'L1' });
  });

  it('ohne Striche nichts', () => {
    expect(stricheFestmachen(DRAW + KEY, IN_SATZ)).toBe(false);
    expect(localStorage.getItem(LAGE_NS + KEY)).toBeNull();
  });
});

describe('pullAnnotations: die Lage kommt mit', () => {
  it('schreibt die Lage ins Gerät und entfernt sie, wenn das Konto keine hat', async () => {
    const lage = { lage: 'L1', satz: SATZ, abdruck: strichAbdruck(BILD) };
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() =>
        Promise.resolve(antwort(200, { [KEY]: { strokes: BILD, strichLage: lage } })),
      )
      .mockImplementationOnce(() => Promise.resolve(antwort(200, { [KEY]: { strokes: BILD } })));
    vi.stubGlobal('fetch', fetchMock);
    await pullAnnotations([7]);
    expect(strichLageLesen(DRAW + KEY)?.lage).toBe('L1');
    await pullAnnotations([7]);
    expect(localStorage.getItem(LAGE_NS + KEY)).toBeNull();
  });
});

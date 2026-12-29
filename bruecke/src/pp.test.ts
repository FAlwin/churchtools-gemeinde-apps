import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PpFehler, ppVerbindung, STILLE_MS, WAECHTER_MS, WARTEN_MS } from './pp';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** Ein nachgebauter Strom: jeder Aufruf öffnet eine Leitung, in die der Test schreibt; Abbrechen beendet sie. */
function stromAttrappe() {
  const leitungen: {
    senden: (t: string) => void;
    schliessen: () => void;
    abgebrochen: () => boolean;
  }[] = [];
  let ablehnen = false;
  const holen = vi.fn(async (_url: string | URL, init: RequestInit = {}) => {
    if (ablehnen) throw new TypeError('fetch failed');
    let steuer!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({ start: (c) => void (steuer = c) });
    let ab = false;
    init.signal?.addEventListener('abort', () => {
      ab = true;
      steuer.error(new Error('abgebrochen'));
    });
    leitungen.push({
      senden: (t) => steuer.enqueue(new TextEncoder().encode(t)),
      schliessen: () => steuer.close(),
      abgebrochen: () => ab,
    });
    return new Response(body, { status: 200 });
  });
  return {
    holen: holen as unknown as typeof fetch,
    aufrufe: () => holen.mock.calls.length,
    leitungen,
    ablehnen: (j: boolean) => void (ablehnen = j),
  };
}

function aufbauen() {
  const s = stromAttrappe();
  const log: string[] = [];
  const meldungen: unknown[] = [];
  const zustand: boolean[] = [];
  const pp = ppVerbindung({ basis: 'http://pp', fetch: s.holen, log: (x) => log.push(x) });
  const strom = pp.strom({
    themen: ['playlist/active'],
    melde: (m) => meldungen.push(m),
    beiVerbindung: (v) => zustand.push(v),
  });
  return { s, log, meldungen, zustand, strom };
}

describe('Strom von ProPresenter', () => {
  it('liest Meldungen und meldet die Verbindung', async () => {
    const { s, meldungen, zustand, strom } = aufbauen();
    await vi.advanceTimersByTimeAsync(0);
    expect(zustand).toEqual([true]);
    s.leitungen[0].senden('{"url":"playlist/active","data":{}}\n');
    await vi.advanceTimersByTimeAsync(0);
    expect(meldungen).toEqual([{ url: 'playlist/active', data: {} }]);
    await strom.stoppen();
  });

  it('reißt der Strom ab, verbindet er nach WARTEN_MS neu', async () => {
    const { s, zustand, log, strom } = aufbauen();
    await vi.advanceTimersByTimeAsync(0);
    s.leitungen[0].schliessen();
    await vi.advanceTimersByTimeAsync(WARTEN_MS - 1);
    expect(s.aufrufe()).toBe(1);
    expect(zustand).toEqual([true, false]);
    await vi.advanceTimersByTimeAsync(1);
    expect(s.aufrufe()).toBe(2);
    expect(zustand).toEqual([true, false, true]);
    expect(log.some((x) => x.includes('Verbindung weg (Strom beendet)'))).toBe(true);
    await strom.stoppen();
  });

  it('kommt STILLE_MS lang nichts, gilt die Verbindung als tot (Ruhezustand) und wird neu aufgebaut', async () => {
    const { s, log, strom } = aufbauen();
    await vi.advanceTimersByTimeAsync(STILLE_MS);
    expect(s.leitungen[0].abgebrochen()).toBe(false);
    await vi.advanceTimersByTimeAsync(WAECHTER_MS);
    expect(s.leitungen[0].abgebrochen()).toBe(true);
    expect(log.some((x) => x.includes('kein Lebenszeichen'))).toBe(true);
    await vi.advanceTimersByTimeAsync(WARTEN_MS);
    expect(s.aufrufe()).toBe(2);
    await strom.stoppen();
  });

  it('Meldungen halten die Verbindung am Leben', async () => {
    const { s, strom } = aufbauen();
    await vi.advanceTimersByTimeAsync(0);
    for (let i = 0; i < 5; i++) {
      await vi.advanceTimersByTimeAsync(STILLE_MS / 2);
      s.leitungen[0].senden('{"url":"x"}\n');
    }
    await vi.advanceTimersByTimeAsync(WAECHTER_MS);
    expect(s.leitungen[0].abgebrochen()).toBe(false);
    await strom.stoppen();
  });

  it('auch Teilstücke einer langen Meldung zählen als Lebenszeichen', async () => {
    const { s, strom } = aufbauen();
    await vi.advanceTimersByTimeAsync(0);
    for (let i = 0; i < 5; i++) {
      await vi.advanceTimersByTimeAsync(STILLE_MS / 2);
      s.leitungen[0].senden('{"url":"lang","teil":' + i + ',');
    }
    await vi.advanceTimersByTimeAsync(WAECHTER_MS);
    expect(s.leitungen[0].abgebrochen()).toBe(false);
    await strom.stoppen();
  });

  it('neuVerbinden wartet nicht WARTEN_MS', async () => {
    const { s, strom } = aufbauen();
    await vi.advanceTimersByTimeAsync(0);
    strom.neuVerbinden();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.aufrufe()).toBe(2);
    await strom.stoppen();
  });

  it('neuVerbinden in der Pause nach einem Abriss wartet die Pause nicht ab', async () => {
    const { s, strom } = aufbauen();
    await vi.advanceTimersByTimeAsync(0);
    s.leitungen[0].schliessen();
    await vi.advanceTimersByTimeAsync(1);
    expect(s.aufrufe()).toBe(1);
    strom.neuVerbinden();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.aufrufe()).toBe(2);
    await strom.stoppen();
  });

  it('läuft ProPresenter nicht, versucht er es alle WARTEN_MS still weiter', async () => {
    const { s, zustand, log, strom } = aufbauen();
    s.ablehnen(true);
    await vi.advanceTimersByTimeAsync(0);
    s.leitungen[0].schliessen();
    await vi.advanceTimersByTimeAsync(WARTEN_MS * 3);
    expect(s.aufrufe()).toBe(4);
    expect(zustand).toEqual([true, false]);
    expect(log.filter((x) => x.includes('Verbindung weg'))).toHaveLength(1);
    s.ablehnen(false);
    await vi.advanceTimersByTimeAsync(WARTEN_MS);
    expect(zustand).toEqual([true, false, true]);
    await strom.stoppen();
  });

  it('stoppen meldet keinen Abriss – ein echter Abriss davor schon', async () => {
    const { s, log, zustand, strom } = aufbauen();
    await vi.advanceTimersByTimeAsync(0);
    s.leitungen[0].schliessen();
    await vi.advanceTimersByTimeAsync(WARTEN_MS);
    expect(log.filter((z) => z.includes('Verbindung weg'))).toHaveLength(1);
    await strom.stoppen();
    expect(log.filter((z) => z.includes('Verbindung weg'))).toHaveLength(1);
    expect(zustand.at(-1)).toBe(false);
  });

  it('stoppen beendet die Schleife', async () => {
    const { s, strom } = aufbauen();
    await vi.advanceTimersByTimeAsync(0);
    await strom.stoppen();
    await vi.advanceTimersByTimeAsync(WARTEN_MS * 3);
    expect(s.aufrufe()).toBe(1);
  });
});

describe('Aufrufe an ProPresenter', () => {
  it('nicht erreichbar → PpFehler ohne Status; Fehlerstatus wird weitergegeben; leerer Rumpf → null', async () => {
    const holen = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(new Response('', { status: 404 }))
      .mockResolvedValueOnce(new Response('', { status: 200 }))
      .mockResolvedValueOnce(new Response('{"a":1}', { status: 200 }));
    const pp = ppVerbindung({ basis: 'http://pp', fetch: holen });
    await expect(pp.anfrage('/v1/playlists')).rejects.toMatchObject({ status: null });
    await expect(pp.anfrage('/v1/playlist/x')).rejects.toBeInstanceOf(PpFehler);
    expect(await pp.anfrage('/v1/playlist/x')).toBeNull();
    expect(await pp.anfrage('/v1/playlist/x')).toEqual({ a: 1 });
  });
});

describe('Weiterleitungen', () => {
  const umleitung = () =>
    vi.fn<typeof fetch>(() =>
      Promise.resolve(
        new Response(null, { status: 307, headers: { Location: 'http://anderswo.example' } }),
      ),
    );

  it('eine Anfrage folgt keiner – sie gilt als Fehler mit ihrem Status', async () => {
    const holen = umleitung();
    const pp = ppVerbindung({ basis: 'http://pp', fetch: holen });
    await expect(pp.anfrage('/version')).rejects.toMatchObject({ status: 307 });
    expect(holen.mock.calls[0][1]?.redirect).toBe('manual');
  });

  it('der Strom folgt keiner – er gilt nicht als verbunden', async () => {
    const holen = umleitung();
    const pp = ppVerbindung({ basis: 'http://pp', fetch: holen });
    const strom = pp.strom({ themen: [], melde: () => undefined });
    await vi.advanceTimersByTimeAsync(0);
    expect(strom.verbunden()).toBe(false);
    expect(holen.mock.calls[0][1]?.redirect).toBe('manual');
    await strom.stoppen();
  });
});

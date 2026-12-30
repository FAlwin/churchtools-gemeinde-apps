// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';

const setNeedRefresh = vi.fn();
const updateServiceWorker = vi.fn();
let melde: ((url: string, r: unknown) => void) | undefined;
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: (o: { onRegisteredSW: typeof melde }) => {
    melde = o.onRegisteredSW;
    return { needRefresh: [false, setNeedRefresh], updateServiceWorker };
  },
}));

const { SwUpdateProvider, useSwUpdate } = await import('./useSwUpdate');

/** Ein ladender Service Worker, dessen Zustand der Test setzt. */
function worker() {
  const w = Object.assign(new EventTarget(), { state: 'installing' });
  return {
    w,
    wird(state: string) {
      w.state = state;
      w.dispatchEvent(new Event('statechange'));
    },
  };
}

function anmelden(reg: object) {
  const { result } = renderHook(() => useSwUpdate(), { wrapper: SwUpdateProvider });
  melde?.('sw.js', { update: () => Promise.resolve(), waiting: null, installing: null, ...reg });
  return result;
}

beforeEach(() => {
  vi.useFakeTimers();
  setNeedRefresh.mockClear();
  updateServiceWorker.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('pruefeJetzt', () => {
  it('ohne ladende Version: aktuell', async () => {
    const r = anmelden({});
    await expect(r.current.pruefeJetzt()).resolves.toBe('aktuell');
  });

  it('nach 15 s noch beim Laden: laedt', async () => {
    const r = anmelden({ installing: worker().w });
    const antwort = r.current.pruefeJetzt();
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    await expect(antwort).resolves.toBe('laedt');
  });

  it('Laden gescheitert (redundant): fehler', async () => {
    const l = worker();
    const r = anmelden({ installing: l.w });
    const antwort = r.current.pruefeJetzt();
    await act(() => vi.advanceTimersByTimeAsync(10));
    l.wird('redundant');
    await expect(antwort).resolves.toBe('fehler');
  });

  it('fertig geladen und wartend: neu', async () => {
    const l = worker();
    const reg = {
      update: () => Promise.resolve(),
      installing: l.w,
      waiting: null as object | null,
    };
    const { result } = renderHook(() => useSwUpdate(), { wrapper: SwUpdateProvider });
    melde?.('sw.js', reg);
    const antwort = result.current.pruefeJetzt();
    await act(() => vi.advanceTimersByTimeAsync(10));
    reg.waiting = l.w;
    l.wird('installed');
    await expect(antwort).resolves.toBe('neu');
    expect(setNeedRefresh).toHaveBeenCalledWith(true);
  });
});

/**
 * Mit `skipWaiting` + `clientsClaim` wartet nie ein Worker: Der neue übernimmt sofort, die Seite läuft mit altem Code
 * weiter (gemessen am 30.12.2026 mit zwei Builds: kein Balken, Suche „neueste Version“, „Jetzt laden“ ohne Wirkung).
 */
describe('ein neuer Service Worker hat schon übernommen', () => {
  const reload = vi.fn();
  /** `navigator.serviceWorker`, dessen Controller der Test wechselt. */
  function dienst(controller: object | null) {
    const sw = Object.assign(new EventTarget(), { controller });
    vi.stubGlobal('navigator', { onLine: true, serviceWorker: sw });
    return {
      uebernimmt: () =>
        act(() => {
          sw.controller = {};
          sw.dispatchEvent(new Event('controllerchange'));
        }),
    };
  }
  beforeEach(() => {
    reload.mockClear();
    vi.stubGlobal('location', { ...window.location, reload });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('der Balken kommt von selbst, die Suche sagt „neu“ – auch nach „Später“ und ohne Netz', async () => {
    const d = dienst({});
    const r = anmelden({ active: {} });
    expect(setNeedRefresh).not.toHaveBeenCalled();
    d.uebernimmt();
    expect(setNeedRefresh).toHaveBeenLastCalledWith(true);
    act(() => r.current.dismiss());
    vi.stubGlobal('navigator', { ...navigator, onLine: false });
    await expect(r.current.pruefeJetzt()).resolves.toBe('neu');
    expect(setNeedRefresh).toHaveBeenLastCalledWith(true);
  });

  it('erster Besuch: Der erste Worker ist keine neue Version, der zweite schon', async () => {
    const d = dienst(null);
    const r = anmelden({ active: {} });
    d.uebernimmt();
    expect(setNeedRefresh).not.toHaveBeenCalled();
    await expect(r.current.pruefeJetzt()).resolves.toBe('aktuell');
    d.uebernimmt();
    expect(setNeedRefresh).toHaveBeenCalledWith(true);
  });

  it('während der Suche fertig geworden und gleich übernommen: neu', async () => {
    dienst({});
    const l = worker();
    const r = anmelden({ active: {}, installing: l.w });
    const antwort = r.current.pruefeJetzt();
    await act(() => vi.advanceTimersByTimeAsync(10));
    l.wird('activating');
    await expect(antwort).resolves.toBe('neu');
    expect(setNeedRefresh).toHaveBeenCalledWith(true);
  });

  it('erster Besuch, der allererste Worker lädt während der Suche: aktuell', async () => {
    dienst(null);
    const l = worker();
    const r = anmelden({ active: null, installing: l.w });
    const antwort = r.current.pruefeJetzt();
    await act(() => vi.advanceTimersByTimeAsync(10));
    l.wird('activated');
    await expect(antwort).resolves.toBe('aktuell');
  });

  it('„Jetzt laden“ lädt sofort neu – es wartet nichts mehr, worauf es warten könnte', () => {
    const d = dienst({});
    const r = anmelden({ active: {} });
    d.uebernimmt();
    act(() => r.current.applyUpdate());
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('wartet doch einer: erst übernehmen lassen, dann einmal neu laden', () => {
    const d = dienst({});
    const r = anmelden({ active: {}, waiting: {} });
    act(() => r.current.applyUpdate());
    expect(updateServiceWorker).toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
    d.uebernimmt();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';

const setNeedRefresh = vi.fn();
let melde: ((url: string, r: unknown) => void) | undefined;
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: (o: { onRegisteredSW: typeof melde }) => {
    melde = o.onRegisteredSW;
    return { needRefresh: [false, setNeedRefresh], updateServiceWorker: vi.fn() };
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

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import type { PpAblage } from './ladePropresenter';
import { usePpAblage } from './usePpAblage';

vi.mock('./ladeEntwuerfe', () => ({ port: {}, modulId: () => Promise.resolve(16) }));

const A = (n: number): PpAblage => ({ kategorie: 148, werte: [], jetzt: n });
const schritt = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('usePpAblage', () => {
  it('aus: liest nicht', async () => {
    const lesen = vi.fn(() => Promise.resolve(A(1)));
    renderHook(() => usePpAblage(false, 1000, lesen));
    await schritt(5000);
    expect(lesen).not.toHaveBeenCalled();
  });

  it('liest sofort, dann im Takt', async () => {
    const lesen = vi.fn(() => Promise.resolve(A(1)));
    const { result } = renderHook(() => usePpAblage(true, 1000, lesen));
    await schritt(0);
    expect(result.current.ablage).toEqual(A(1));
    expect(lesen).toHaveBeenCalledTimes(1);
    await schritt(1000);
    expect(lesen).toHaveBeenCalledTimes(2);
  });

  it('ein vorübergehender Fehler lässt den letzten Stand stehen und versucht es weiter', async () => {
    const lesen = vi
      .fn<() => Promise<PpAblage>>()
      .mockResolvedValueOnce(A(1))
      .mockRejectedValueOnce(new ApiError(503, 'weg'))
      .mockResolvedValue(A(3));
    const { result } = renderHook(() => usePpAblage(true, 1000, lesen));
    await schritt(0);
    await schritt(1000);
    expect(result.current.ablage).toEqual(A(1));
    expect(result.current.fehler).toContain('antwortet gerade nicht');
    await schritt(1000);
    expect(result.current.ablage).toEqual(A(3));
    expect(result.current.fehler).toBeNull();
  });

  it('nach „abgemeldet“ wird nicht mehr gefragt', async () => {
    const lesen = vi.fn(() => Promise.reject(new ApiError(401, 'ab')));
    renderHook(() => usePpAblage(true, 1000, lesen));
    await schritt(5000);
    expect(lesen).toHaveBeenCalledTimes(1);
  });

  it('nicht eingerichtet: einmal lesen, dann nicht mehr fragen – auch nicht beim Sichtbarwerden', async () => {
    const lesen = vi.fn(() => Promise.resolve<PpAblage>({ kategorie: null, werte: [], jetzt: 1 }));
    const { result } = renderHook(() => usePpAblage(true, 1000, lesen));
    await schritt(5000);
    expect(result.current.ablage?.kategorie).toBeNull();
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    await schritt(5000);
    expect(lesen).toHaveBeenCalledTimes(1);
  });

  it('übernommener Stand gewinnt gegen eine ältere, noch laufende Abfrage', async () => {
    let fertig: (a: PpAblage) => void = () => {};
    const lesen = vi
      .fn<() => Promise<PpAblage>>()
      .mockImplementationOnce(() => new Promise((r) => (fertig = r)))
      .mockResolvedValue(A(9));
    const { result } = renderHook(() => usePpAblage(true, 1000, lesen));
    act(() => result.current.uebernehmen(A(5)));
    await act(async () => fertig(A(1)));
    expect(result.current.ablage).toEqual(A(5));
  });

  it('nach „Ablage anlegen“ (A17-6d): ein übernommener Stand MIT Ablage lässt den Takt wieder anlaufen', async () => {
    const lesen = vi
      .fn<() => Promise<PpAblage>>()
      .mockResolvedValueOnce({ kategorie: null, werte: [], jetzt: 1 })
      .mockResolvedValue(A(7));
    const { result } = renderHook(() => usePpAblage(true, 1000, lesen));
    await schritt(3000);
    expect(lesen).toHaveBeenCalledTimes(1);
    act(() => result.current.uebernehmen(A(5)));
    await schritt(0);
    expect(lesen).toHaveBeenCalledTimes(2);
    await schritt(2000);
    expect(lesen).toHaveBeenCalledTimes(4);
    expect(result.current.ablage).toEqual(A(7));
  });

  it('übernommener Stand OHNE Ablage startet nichts neu', async () => {
    const lesen = vi.fn(() => Promise.resolve<PpAblage>({ kategorie: null, werte: [], jetzt: 1 }));
    const { result } = renderHook(() => usePpAblage(true, 1000, lesen));
    await schritt(1000);
    act(() => result.current.uebernehmen({ kategorie: null, werte: [], jetzt: 2 }));
    await schritt(3000);
    expect(lesen).toHaveBeenCalledTimes(1);
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { DIENSTGRUPPEN_MS, useBuehnenDienstgruppen } from './useBuehnenQuelle';

const ct = vi.hoisted(() => ({
  ctDaten: vi.fn<(pfad: string) => Promise<unknown>>(),
  ctAnfrage: vi.fn<(pfad: string) => Promise<unknown>>(),
}));
vi.mock('@ui/ct/verbindung', () => ({ ctDaten: ct.ctDaten, ctAnfrage: ct.ctAnfrage }));

const TECHNIK = [{ id: 5, name: 'Technik' }];
const lesen = () => act(() => vi.advanceTimersByTimeAsync(0));
const takt = () => act(() => vi.advanceTimersByTimeAsync(DIENSTGRUPPEN_MS));

beforeEach(() => {
  vi.useFakeTimers();
  ct.ctDaten.mockReset();
});
afterEach(() => vi.useRealTimers());

/**
 * **Die Dienstgruppen der Bühne** (A17-4b): jeder Fehler – auch ein 403 – lässt die Bühne weiterlaufen. Die Regel hat zwei Hälften,
 * jede einzeln geprüft: nach einem Fehler wird **weiter gefragt**, und eine **schon geladene Liste bleibt** stehen.
 */
describe('useBuehnenDienstgruppen', () => {
  it('lädt beim Start und danach alle 10 Minuten', async () => {
    ct.ctDaten.mockResolvedValue(TECHNIK);
    const { result } = renderHook(() => useBuehnenDienstgruppen(true));
    await lesen();
    expect(result.current).toEqual(TECHNIK);
    expect(ct.ctDaten).toHaveBeenCalledTimes(1);
    expect(ct.ctDaten).toHaveBeenCalledWith('/servicegroups');
    await takt();
    expect(ct.ctDaten).toHaveBeenCalledTimes(2);
  });

  it('nicht aktiv (andere Fassungen): nichts lesen', async () => {
    renderHook(() => useBuehnenDienstgruppen(false));
    await lesen();
    await takt();
    expect(ct.ctDaten).not.toHaveBeenCalled();
  });

  it('(a) erst 403, später Erfolg: die Liste kommt trotzdem – es wird weiter gefragt', async () => {
    ct.ctDaten.mockRejectedValueOnce(new ApiError(403, 'verboten'));
    ct.ctDaten.mockResolvedValue(TECHNIK);
    const { result } = renderHook(() => useBuehnenDienstgruppen(true));
    await lesen();
    expect(result.current).toEqual([]);
    await takt();
    expect(result.current).toEqual(TECHNIK);
  });

  it('(b) erst Erfolg, dann 403: die geladene Liste bleibt stehen', async () => {
    ct.ctDaten.mockResolvedValueOnce(TECHNIK);
    ct.ctDaten.mockRejectedValue(new ApiError(403, 'verboten'));
    const { result } = renderHook(() => useBuehnenDienstgruppen(true));
    await lesen();
    expect(result.current).toEqual(TECHNIK);
    await takt();
    expect(ct.ctDaten).toHaveBeenCalledTimes(2);
    expect(result.current).toEqual(TECHNIK);
  });

  it('eine unklare Antwort (kein Feld) lässt die Liste stehen', async () => {
    ct.ctDaten.mockResolvedValueOnce(TECHNIK);
    ct.ctDaten.mockResolvedValue(null);
    const { result } = renderHook(() => useBuehnenDienstgruppen(true));
    await lesen();
    await takt();
    expect(result.current).toEqual(TECHNIK);
  });

  it('beim Verlassen kein weiterer Abruf', async () => {
    ct.ctDaten.mockResolvedValue(TECHNIK);
    const { unmount } = renderHook(() => useBuehnenDienstgruppen(true));
    await lesen();
    unmount();
    await takt();
    expect(ct.ctDaten).toHaveBeenCalledTimes(1);
  });
});

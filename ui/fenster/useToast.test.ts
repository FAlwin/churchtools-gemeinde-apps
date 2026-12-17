// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { TOAST_MIT_AKTION_MS, useToast } from './useToast';

/** Der Toast mit Aktion („Rückgängig“, Z2) bleibt länger stehen; ein späterer normaler Hinweis nimmt die alte Aktion nicht mit. */
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useToast', () => {
  it('normaler Hinweis: drei Sekunden, ohne Aktion', () => {
    const { result } = renderHook(() => useToast());
    act(() => result.current.showToast('Gespeichert'));
    expect(result.current.toast).toBe('Gespeichert');
    expect(result.current.aktion).toBeUndefined();
    act(() => void vi.advanceTimersByTime(2999));
    expect(result.current.toast).toBe('Gespeichert');
    act(() => void vi.advanceTimersByTime(1));
    expect(result.current.toast).toBeNull();
  });

  it('Hinweis mit Aktion: sechs Sekunden', () => {
    const { result } = renderHook(() => useToast());
    const onClick = vi.fn();
    act(() =>
      result.current.showToast('Technik: 5 Plätze gesperrt', { label: 'Rückgängig', onClick }),
    );
    expect(result.current.aktion?.label).toBe('Rückgängig');
    act(() => void vi.advanceTimersByTime(TOAST_MIT_AKTION_MS - 1));
    expect(result.current.toast).toBe('Technik: 5 Plätze gesperrt');
    act(() => void vi.advanceTimersByTime(1));
    expect(result.current.toast).toBeNull();
    expect(result.current.aktion).toBeUndefined();
  });

  it('ein späterer normaler Hinweis behält die alte Aktion nicht – und der alte Timer löscht ihn nicht zu früh', () => {
    const { result } = renderHook(() => useToast());
    act(() => result.current.showToast('mit', { label: 'Rückgängig', onClick: vi.fn() }));
    act(() => void vi.advanceTimersByTime(2000));
    act(() => result.current.showToast('danach'));
    expect(result.current.toast).toBe('danach');
    expect(result.current.aktion).toBeUndefined();
    // Der alte Sechs-Sekunden-Timer wäre jetzt bei 4 s übrig – er darf den neuen Hinweis nicht beenden.
    act(() => void vi.advanceTimersByTime(2999));
    expect(result.current.toast).toBe('danach');
    act(() => void vi.advanceTimersByTime(1));
    expect(result.current.toast).toBeNull();
  });
});

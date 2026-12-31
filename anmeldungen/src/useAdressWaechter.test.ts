// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useAdressWaechter } from './useAdressWaechter';

const DORT = '#/v/7/einteilung';
/** Adresse setzen und warten, bis alle `hashchange` (auch das vom Zurücksetzen) durch sind. */
const gehe = (hash: string) =>
  act(async () => {
    window.location.hash = hash;
    await new Promise((r) => setTimeout(r, 20));
  });

beforeEach(async () => {
  window.location.hash = DORT;
  await new Promise((r) => setTimeout(r, 20));
});

describe('Vor dem Weggehen fragen (H4)', () => {
  it('nichts offen: folgt der Adresse ohne Frage', async () => {
    const wechsel = vi.fn();
    const { result } = renderHook(() => useAdressWaechter(wechsel));
    await gehe('#/veranstaltungen');
    expect(wechsel).toHaveBeenCalledTimes(1);
    expect(result.current.frage).toBe(false);
  });

  it('Offenes: Adresse bleibt, es wird gefragt; „Hier bleiben“ ändert nichts', async () => {
    const wechsel = vi.fn();
    const { result } = renderHook(() => useAdressWaechter(wechsel));
    act(() => result.current.onGeaendert(true));
    await gehe('#/veranstaltungen');
    expect(window.location.hash).toBe(DORT);
    expect(result.current.frage).toBe(true);
    act(() => result.current.onBleiben());
    expect(result.current.frage).toBe(false);
    expect(window.location.hash).toBe(DORT);
    // Beim nächsten Versuch wird wieder gefragt.
    await gehe('#/nachweise');
    expect(result.current.frage).toBe(true);
  });

  it('„Weiter“ geht dorthin, wohin man wollte', async () => {
    const wechsel = vi.fn();
    const { result } = renderHook(() => useAdressWaechter(wechsel));
    act(() => result.current.onGeaendert(true));
    await gehe('#/nachweise');
    wechsel.mockClear();
    act(() => result.current.onWeiter());
    await waitFor(() => expect(wechsel).toHaveBeenCalledTimes(1));
    expect(window.location.hash).toBe('#/nachweise');
    expect(result.current.frage).toBe(false);
  });
});

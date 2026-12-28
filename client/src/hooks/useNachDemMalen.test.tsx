// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useNachDemMalen } from './useNachDemMalen';

afterEach(cleanup);

/** Wie in `ChordChart`: beim Malen Auftrag merken, dann Malen aus. */
function aufbau(meldetSelbst: boolean) {
  return renderHook(({ malt }) => useNachDemMalen(malt, meldetSelbst), {
    initialProps: { malt: true },
  });
}

describe('useNachDemMalen – erst fertig speichern, dann umschalten', () => {
  it('Blättern: läuft, sobald das Malen aus ist – nicht vorher', () => {
    const tun = vi.fn();
    const h = aufbau(false);
    act(() => h.result.current.danach(tun));
    expect(tun).not.toHaveBeenCalled();
    h.rerender({ malt: false });
    expect(tun).toHaveBeenCalledTimes(1);
  });

  it('Scrollen: wartet auf die Meldung der Ansicht', () => {
    const tun = vi.fn();
    const h = aufbau(true);
    act(() => h.result.current.danach(tun));
    h.rerender({ malt: false });
    expect(tun).not.toHaveBeenCalled();
    act(() => h.result.current.fertig());
    act(() => h.result.current.fertig());
    expect(tun).toHaveBeenCalledTimes(1);
  });

  it('wird weitergemalt, ist der Auftrag hinfällig', () => {
    const tun = vi.fn();
    const h = aufbau(true);
    act(() => h.result.current.danach(tun));
    h.rerender({ malt: false });
    h.rerender({ malt: true });
    act(() => h.result.current.fertig());
    expect(tun).not.toHaveBeenCalled();
  });
});

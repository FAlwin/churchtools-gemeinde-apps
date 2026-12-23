// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StrichLage } from '@shared/types/index';
import type { UmzugSeite } from '../services/annotations';
import type { StrichZiel } from '../utils/stricheImSatz';

const rechnen = vi.hoisted(() => ({
  offen: [] as Array<(s: UmzugSeite[] | null) => void>,
  lagen: new Map<string, string>(),
}));
vi.mock('../utils/stricheImSatz', () => ({
  stricheImSatz: () => new Promise<UmzugSeite[] | null>((r) => rechnen.offen.push(r)),
}));
vi.mock('../services/annotations', () => ({
  umzugVormerken: () => undefined,
  strichLageLesen: (key: string) =>
    rechnen.lagen.has(key) ? ({ lage: rechnen.lagen.get(key) } as StrichLage) : null,
}));

import { useStricheImSatz } from './useStricheImSatz';

const P = 'worship_doc_song1_v0_';
const ziel = (lage: string): StrichZiel[] => [{ praefix: P, lage } as StrichZiel];

beforeEach(() => {
  rechnen.offen = [];
  rechnen.lagen = new Map();
});

describe('useStricheImSatz – kein Schatten beim Umrechnen', () => {
  it('neue Lage: Striche aus einem anderen Satz sind bis zum Ergebnis unsichtbar, nicht an der alten Stelle', async () => {
    rechnen.lagen.set(P + '0', 'alt');
    const { result } = renderHook(({ z }) => useStricheImSatz(z, 0), {
      initialProps: { z: ziel('neu') },
    });
    expect(result.current.bildFuer(P + '0')).toBeNull();
    expect(result.current.rechnet(P)).toBe(true);
    await act(async () => rechnen.offen[0]([{ key: P + '0', bild: 'B', lage: null }]));
    expect(result.current.bildFuer(P + '0')).toBe('B');
  });

  it('Striche, die schon im jetzigen Satz liegen (oder Altbestand), bleiben beim Rechnen sichtbar', () => {
    rechnen.lagen.set(P + '0', 'neu');
    const z = ziel('neu');
    const { result } = renderHook(() => useStricheImSatz(z, 0));
    expect(result.current.bildFuer(P + '0')).toBeUndefined();
    expect(result.current.bildFuer(P + '1')).toBeUndefined(); // ohne Lage = Altbestand
  });

  it('neu rechnen für dieselbe Lage (Abgleich): das vorige Ergebnis bleibt sichtbar', async () => {
    rechnen.lagen.set(P + '0', 'alt');
    const z = ziel('neu');
    const { result, rerender } = renderHook(({ t }) => useStricheImSatz(z, t), {
      initialProps: { t: 0 },
    });
    await act(async () => rechnen.offen[0]([{ key: P + '0', bild: 'B', lage: null }]));
    rerender({ t: 1 });
    expect(result.current.bildFuer(P + '0')).toBe('B');
    expect(result.current.rechnet(P)).toBe(true);
    // Die Rolle hält die Mal-Ebene dabei offen (OSN N7c): ein Ergebnis für diese Lage liegt vor.
    expect(result.current.bereit(P)).toBe(true);
  });

  it('bereit erst mit dem ersten Ergebnis für die jetzige Lage', async () => {
    const z = ziel('neu');
    const { result } = renderHook(() => useStricheImSatz(z, 0));
    expect(result.current.bereit(P)).toBe(false);
    await act(async () => rechnen.offen[0](null));
    expect(result.current.bereit(P)).toBe(true);
    // Eine Ebene, die gar nicht gerechnet wird, hält nichts auf.
    expect(result.current.bereit('anderes_')).toBe(true);
  });
});

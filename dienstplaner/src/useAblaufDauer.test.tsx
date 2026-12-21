// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { endeStelle, liveListe } from '@shared/ct/liveAgenda';
import { wechselAus, zusammenfuehren, type Wechsel } from '@shared/ct/liveVerlauf';
import type { LiedAngabe, VerlaufTermin } from '@shared/ct/liveRueckblick';
import type { CtAgendaItem } from '@shared/ct/typen';
import { ladeAlleVerlaeufe } from './ladeVerlauf';
import { nachgeleseneLiederLeeren, useAblaufDauer } from './useAblaufDauer';

vi.mock('./ladeVerlauf', () => ({ ladeAlleVerlaeufe: vi.fn() }));
const laden = vi.mocked(ladeAlleVerlaeufe);

/** Begrüßung und ein Lied – das Lied mit oder ohne Lied-ID (alter Verlauf von vor dem Mitschreiben). */
function verlauf(terminId: number, mitLied: boolean): VerlaufTermin {
  const song = mitLied
    ? ({
        title: 'Treu',
        songId: 25,
        arrangementId: 1,
        arrangement: 'Standard',
      } as CtAgendaItem['song'])
    : ({ title: '' } as CtAgendaItem['song']);
  const liste = liveListe(
    [
      { id: 1, title: 'Begrüßung', type: 'normal', duration: 600 },
      { id: 2, title: 'Lied', type: 'song', duration: 300, song },
    ] as CtAgendaItem[],
    terminId,
  );
  const t0 = 1_800_000_000_000 + terminId * 7 * 86_400_000;
  const wechsel = (
    [
      [1, 0],
      [2, 480],
      [endeStelle(liste), 780],
    ] as const
  ).reduce<Wechsel[]>(
    (acc, [s, sek]) => zusammenfuehren(acc, [wechselAus(liste, s, t0 + sek * 1000)]),
    [],
  );
  if (!mitLied) {
    for (const w of wechsel) {
      delete w.liedId;
      delete w.liedName;
    }
  }
  return { wechsel, ausnahmen: [] };
}

const TREU: ReadonlyMap<number, LiedAngabe> = new Map([[2, { id: 25, name: 'Treu' }]]);

beforeEach(() => {
  nachgeleseneLiederLeeren();
  laden.mockResolvedValue({
    ok: true,
    termine: new Map([
      [1, verlauf(1, false)],
      [2, verlauf(2, true)],
      [3, verlauf(3, false)],
    ]),
  });
});
afterEach(() => laden.mockReset());

describe('useAblaufDauer', () => {
  it('liest nur die Abläufe alter Verläufe im Zeitraum nach – und nur einmal je Seitenaufruf', async () => {
    const lade = vi.fn((_id: number) => Promise.resolve(TREU));
    const { result, unmount } = renderHook(() => useAblaufDauer([1, 2], lade));
    await waitFor(() => expect(result.current.uebersicht?.lieder[0]?.name).toBe('Treu'));
    // Termin 2 kennt sein Lied schon, Termin 3 liegt nicht im Zeitraum.
    expect(lade.mock.calls.map(([id]) => id)).toEqual([1]);
    expect(result.current.uebersicht).toMatchObject({ termine: 2, liedUnbekannt: 0 });
    expect(result.current.uebersicht?.lieder[0]).toMatchObject({
      schluessel: 'lied:25',
      anzahl: 2,
    });
    unmount();

    const zweites = renderHook(() => useAblaufDauer([1, 2], lade));
    await waitFor(() => expect(zweites.result.current.uebersicht?.lieder[0]?.anzahl).toBe(2));
    expect(lade).toHaveBeenCalledTimes(1);
  });

  it('ein Fehler beim Nachlesen wird gezählt, nicht gemerkt – „Nochmal“ liest ihn wieder', async () => {
    const lade = vi
      .fn<(id: number) => Promise<ReadonlyMap<number, LiedAngabe>>>()
      .mockRejectedValueOnce(new Error('503'))
      .mockResolvedValue(TREU);
    const { result } = renderHook(() => useAblaufDauer([1], lade));
    await waitFor(() => expect(result.current.liederFehler).toBe(1));
    expect(result.current.liederLaden).toBe(false);
    // Das Lied zählt solange nur bei „Alle Lieder“.
    expect(result.current.uebersicht).toMatchObject({ liedUnbekannt: 1, lieder: [] });
    expect(result.current.uebersicht?.alleLieder?.anzahl).toBe(1);

    act(() => result.current.nochmal());
    await waitFor(() => expect(result.current.uebersicht?.lieder[0]?.name).toBe('Treu'));
    expect(result.current.liederFehler).toBe(0);
    expect(lade).toHaveBeenCalledTimes(2);
  });
});

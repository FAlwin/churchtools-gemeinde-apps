// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { standardRegeln, type ZauberRegeln } from '@shared/dienstplan/zauberRegeln';
import type { ZauberRegelnStand } from '@shared/dienstplan/zauberRegelnSpeicher';
import { useZielLage } from './useZielLage';
import { OHNE_REGEL, planVon, regelLader, termin } from './zielLage.testutil';

/**
 * **„Sperre bleibt“ im Hook, Teil 2 (Z2, Paket B):** `regelnBereit` lädt nur die Regeln (keine Zählung, keine Zeitraum-Anfrage)
 * und wartet darauf; eine Wahl bei „Wichtige Termine zuerst“ übernimmt die frisch gespeicherte Regel auch für `sperreBleibt`.
 */
const ICH = { personId: 1, name: 'Alwin' };
const T = { id: 20, name: 'Gottesdienst', tag: '2026-12-24' };
const PLAN = planVon([termin(20, '2026-12-24', [[5, 'Anna Test']])]);
const mit = (r: Partial<ZauberRegeln>): ZauberRegelnStand => ({
  ...OHNE_REGEL,
  inhalt: { ...standardRegeln(), ...r },
});

function hook(o: {
  regeln: ReturnType<typeof regelLader>;
  frisch?: () => Promise<ZauberRegelnStand>;
}) {
  const zeitraum = vi.fn(() => Promise.reject(new Error('darf nicht gefragt werden')));
  const r = renderHook(() =>
    useZielLage({
      plan: PLAN,
      daten: null,
      heute: '2026-12-16',
      ladeZeitraum: zeitraum,
      ladeRegeln: o.regeln,
      ladeRegelnFrisch: o.frisch,
      speichereRegeln: (_g, neu) =>
        Promise.resolve({ ok: true, daten: { version: 1, zeit: 'z', von: ICH, inhalt: neu } }),
      ich: ICH,
    }),
  );
  return { ...r, zeitraum };
}

describe('useZielLage.regelnBereit (Z2)', () => {
  it('lädt nur die Regeln, wartet darauf und fragt keinen Zeitraum', async () => {
    const regeln = regelLader({ 3: mit({ sperren: { bleibt: false } }) });
    const h = hook({ regeln });
    expect(h.result.current.sperreBleibt(3)).toBe(true);
    await act(() => h.result.current.regelnBereit([3]));
    expect(h.result.current.sperreBleibt(3)).toBe(false);
    expect(regeln).toHaveBeenCalledTimes(1);
    expect(h.zeitraum).not.toHaveBeenCalled();
    // Ein zweites Mal liest nicht noch einmal.
    await act(() => h.result.current.regelnBereit([3]));
    expect(regeln).toHaveBeenCalledTimes(1);
  });

  it('mehrere Gruppen auf einmal – und ein Lesefehler wirft nicht', async () => {
    const regeln = vi.fn((g: number) =>
      g === 3
        ? Promise.resolve(mit({ sperren: { bleibt: false } }))
        : Promise.reject(new Error('Netz')),
    );
    const h = hook({ regeln });
    await act(() => h.result.current.regelnBereit([3, 4]));
    expect(h.result.current.sperreBleibt(3)).toBe(false);
    expect(h.result.current.sperreBleibt(4)).toBe(true);
  });
});

describe('useZielLage.vorrangWaehlen und „Sperre bleibt“ (Z2)', () => {
  it('die frisch gespeicherte Regel gilt sofort auch für die Sperre', async () => {
    const h = hook({
      regeln: regelLader({ 3: mit({ sperren: { bleibt: true } }) }),
      // Inzwischen hat jemand die Sperre auf „endet beim Senden“ gestellt.
      frisch: () => Promise.resolve(mit({ sperren: { bleibt: false } })),
    });
    await act(() => h.result.current.regelnBereit([3]));
    expect(h.result.current.sperreBleibt(3)).toBe(true);
    await act(async () => {
      await h.result.current.vorrangWaehlen(3, T, 'zuerst');
    });
    expect(h.result.current.sperreBleibt(3)).toBe(false);
  });
});

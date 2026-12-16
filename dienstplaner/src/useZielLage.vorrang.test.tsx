// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { SpeicherErgebnis } from '@shared/ct/versionierterWert';
import { standardRegeln, type ZauberRegeln } from '@shared/dienstplan/zauberRegeln';
import type { ZauberRegelnStand } from '@shared/dienstplan/zauberRegelnSpeicher';
import { useZielLage } from './useZielLage';
import { nurVorrang, OHNE_REGEL, planVon, regelLader, termin } from './zielLage.testutil';

/**
 * **„Wichtige Termine zuerst“ im Hook (Z1-3):** nur Vorrang an = keine Zeitraum-Anfrage; eine Wahl wird frisch gelesen, nur
 * dieser Termin geändert, mit der frischen Version gespeichert, der Stand sofort aktualisiert; mehrere Wahlen laufen in einer
 * Schlange.
 */
const ICH = { personId: 1, name: 'Alwin' };
const T = { id: 20, name: 'Gottesdienst', tag: '2026-12-24' };
const SICHTBAR = planVon([termin(20, '2026-12-24', [[5, 'Anna Test']])]);

/** Ein Speicher zum Anfassen: `lesen` und `speichern` sehen denselben Stand (Version zählt hoch). */
function speicher(start: ZauberRegelnStand) {
  let stand = start;
  const gespeichert: { neu: ZauberRegeln; erwartet: number | null }[] = [];
  const lesen = vi.fn(() => Promise.resolve(stand));
  const speichern = vi.fn(
    (
      _g: number,
      neu: ZauberRegeln,
      _von: { personId: number; name: string },
      erwartet: number | null,
    ): Promise<SpeicherErgebnis<ZauberRegeln>> => {
      gespeichert.push({ neu, erwartet });
      const version = (erwartet ?? 0) + 1;
      const daten = { version, zeit: 'z', von: ICH, inhalt: neu };
      stand = { inhalt: neu, gespeichert: daten, unlesbar: false, fehler: null };
      return Promise.resolve({ ok: true, daten });
    },
  );
  return { lesen, speichern, gespeichert, aktuell: () => stand };
}

function hook(o: { start?: ZauberRegelnStand; ich?: typeof ICH | null } = {}) {
  const start = o.start ?? nurVorrang({ woerter: ['Weihnacht'] });
  const sp = speicher(start);
  const zeitraum = vi.fn(() => Promise.reject(new Error('darf nicht gefragt werden')));
  const r = renderHook(() =>
    useZielLage({
      plan: SICHTBAR,
      daten: null,
      heute: '2026-12-16',
      ladeZeitraum: zeitraum,
      ladeRegeln: regelLader({ 3: start }),
      ladeRegelnFrisch: sp.lesen,
      speichereRegeln: sp.speichern,
      ich: o.ich === undefined ? ICH : o.ich,
    }),
  );
  return { ...r, sp, zeitraum };
}

describe('useZielLage – Wichtige Termine zuerst (Z1-3)', () => {
  it('nur Vorrang an: die Gruppe hat eine Lage, aber keine Zählung – und keine Zeitraum-Anfrage', async () => {
    const h = hook();
    await act(async () => {
      await h.result.current.bereit([3], ['2026-12-24']);
      await h.result.current.folgeBereit([3], ['2026-12-24']);
    });
    expect(h.zeitraum).not.toHaveBeenCalled();
    expect(h.result.current.regel(3).art).toBe('an');
    expect(h.result.current.vorrang(3)).toMatchObject({ an: true, woerter: ['Weihnacht'] });
    expect(h.result.current.lage(3)).toBeUndefined();
    expect(h.result.current.folge(3)).toBeUndefined();
    expect(h.result.current.anzeige(3, 5, '2026-12-24')).toBeNull();
    expect(h.result.current.blockStand(3, '2026-12-24')).toBeNull();
  });

  it('Vorrang aus: keine Regel (art „aus“), keine Auswahl', async () => {
    const h = hook({ start: OHNE_REGEL });
    await act(() => h.result.current.bereit([3], ['2026-12-24']));
    expect(h.result.current.regel(3).art).toBe('aus');
    expect(h.result.current.vorrang(3)).toBeUndefined();
  });

  it('eine Wahl: frisch lesen, nur diesen Termin ändern, mit der frischen Version speichern – und der Stand gilt sofort', async () => {
    const h = hook();
    await act(() => h.result.current.bereit([3], ['2026-12-24']));
    let r: unknown;
    await act(async () => {
      r = await h.result.current.vorrangWaehlen(3, T, 'spaeter');
    });
    expect(r).toMatchObject({ ok: true });
    expect(h.sp.lesen).toHaveBeenCalledTimes(1);
    expect(h.sp.gespeichert).toHaveLength(1);
    expect(h.sp.gespeichert[0].erwartet).toBeNull();
    expect(h.sp.gespeichert[0].neu.vorrang.termine).toEqual({ '20': ['2026-12-24', 'spaeter'] });
    // Sofort sichtbar, ohne neu zu laden.
    expect(h.result.current.vorrang(3)?.termine).toEqual({ '20': ['2026-12-24', 'spaeter'] });
  });

  it('Nichts gespeichert, wenn es nicht lesbar ist – und der Stand bleibt, wie er war', async () => {
    const h = hook();
    await act(() => h.result.current.bereit([3], ['2026-12-24']));
    h.sp.lesen.mockResolvedValueOnce({ ...OHNE_REGEL, fehler: 'voruebergehend' });
    let r: unknown;
    await act(async () => {
      r = await h.result.current.vorrangWaehlen(3, T, 'zuerst');
    });
    expect(r).toEqual({ ok: false, grund: 'voruebergehend' });
    expect(h.sp.speichern).not.toHaveBeenCalled();
    expect(h.result.current.vorrang(3)?.termine).toEqual({});
  });

  it('ohne bekannte Person wird nichts gemerkt', async () => {
    const h = hook({ ich: null });
    await act(() => h.result.current.bereit([3], ['2026-12-24']));
    let r: unknown;
    await act(async () => {
      r = await h.result.current.vorrangWaehlen(3, T, 'zuerst');
    });
    expect(r).toEqual({ ok: false, grund: 'abgemeldet' });
    expect(h.sp.speichern).not.toHaveBeenCalled();
  });

  it('kein Recht: gemeldet, Stand unverändert', async () => {
    const h = hook();
    await act(() => h.result.current.bereit([3], ['2026-12-24']));
    h.sp.speichern.mockResolvedValueOnce({ ok: false, grund: 'kein-recht' });
    let r: unknown;
    await act(async () => {
      r = await h.result.current.vorrangWaehlen(3, T, 'zuerst');
    });
    expect(r).toEqual({ ok: false, grund: 'kein-recht' });
    expect(h.result.current.vorrang(3)?.termine).toEqual({});
  });

  it('zwei Wahlen kurz nacheinander: beide kommen an, die zweite sieht die erste (Schlange)', async () => {
    const h = hook();
    await act(() => h.result.current.bereit([3], ['2026-12-24']));
    await act(async () => {
      const a = h.result.current.vorrangWaehlen(3, T, 'spaeter');
      const b = h.result.current.vorrangWaehlen(
        3,
        { id: 21, name: 'Ostern', tag: '2026-12-31' },
        'zuerst',
      );
      await Promise.all([a, b]);
    });
    expect(h.sp.gespeichert).toHaveLength(2);
    expect(h.sp.gespeichert[1].erwartet).toBe(1);
    expect(h.sp.aktuell().inhalt.vorrang.termine).toEqual({
      '20': ['2026-12-24', 'spaeter'],
      '21': ['2026-12-31', 'zuerst'],
    });
    await waitFor(() =>
      expect(Object.keys(h.result.current.vorrang(3)?.termine ?? {})).toHaveLength(2),
    );
  });

  it('wird der Vorrang inzwischen ausgeschaltet gespeichert, ist die Gruppe „aus“ – die Wahl bleibt im Speicher', async () => {
    const h = hook();
    await act(() => h.result.current.bereit([3], ['2026-12-24']));
    // Jemand hat in den Einstellungen ausgeschaltet.
    const aus: ZauberRegelnStand = {
      ...OHNE_REGEL,
      inhalt: { ...standardRegeln(), vorrang: { an: false, woerter: [], termine: {} } },
    };
    h.sp.lesen.mockResolvedValueOnce(aus);
    await act(async () => {
      await h.result.current.vorrangWaehlen(3, T, 'zuerst');
    });
    expect(h.sp.gespeichert[0].neu.vorrang).toEqual({
      an: false,
      woerter: [],
      termine: { '20': ['2026-12-24', 'zuerst'] },
    });
    expect(h.result.current.regel(3).art).toBe('aus');
  });
});

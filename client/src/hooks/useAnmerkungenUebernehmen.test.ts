// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { SetlistSong } from '@shared/types/index';
import { ANNO_DRAW_NS, songPageKey } from '@shared/keys/index';
import { a4Mass, type AnmerkungsZiel } from '../utils/anmerkungenUebernehmen';

/**
 * Der Hook hinter „Anmerkungen übernehmen“ am Liedblatt. Festgehalten wird vor allem `bereit`: Nach „Ablauf ändern“
 * am Original zeigt das Blatt noch kurz das Original – würde jetzt übernommen, schriebe die App ins Original selbst.
 * Das Kopieren ist ersetzt; geprüft wird, WAS es bekommt (Seitenpaare und das A4-Maß der Blattbreite).
 */
const kopieren = vi.fn((..._args: unknown[]) =>
  Promise.resolve({ seiten: 1, zuruecknehmen: vi.fn() }),
);
vi.mock('../services/annotations', () => ({
  anmerkungenKopieren: (...a: unknown[]) => kopieren(...a),
}));

const imSatz = {
  alleMitLage: vi.fn(() => true),
  ebeneMussUmrechnen: vi.fn(() => false),
  stricheAusEbene: vi.fn(() =>
    Promise.resolve({
      seiten: [{ seite: 1, key: 'k1', bild: 'AM_TEIL' }],
      uebrig: [],
      breite: 1191,
    }),
  ),
  stricheImSatz: vi.fn((): Promise<unknown> => Promise.resolve(null)),
};
vi.mock('../utils/stricheImSatz', () => ({
  alleMitLage: (...a: unknown[]) => imSatz.alleMitLage(...(a as [])),
  ebeneMussUmrechnen: (...a: unknown[]) => imSatz.ebeneMussUmrechnen(...(a as [])),
  stricheAusEbene: (...a: unknown[]) => imSatz.stricheAusEbene(...(a as [])),
  stricheImSatz: (...a: unknown[]) => imSatz.stricheImSatz(...(a as [])),
}));

const { useAnmerkungenUebernehmen } = await import('./useAnmerkungenUebernehmen');

const LIED = {
  id: 12,
  arrangementId: 45,
  versions: [{ key: 'gottesdienst', name: 'Gottesdienst', text: '' }],
  documents: [],
} as unknown as SetlistSong;

const seite = (versionKey: string, n: number) =>
  ANNO_DRAW_NS + songPageKey(12, versionKey, false, n, 45);

const ZIEL: AnmerkungsZiel = {
  versionKey: 'gottesdienst',
  lyr: false,
  arrangementId: 45,
  seiten: [seite('gottesdienst', 0)],
};

function zeige(
  over: { ziel?: AnmerkungsZiel | null; version?: string; breite?: number | null } = {},
) {
  const showToast = vi.fn();
  const setSyncTick = vi.fn();
  const { result } = renderHook(() =>
    useAnmerkungenUebernehmen({
      song: LIED,
      ziel: over.ziel === undefined ? ZIEL : over.ziel,
      gewaehlteVersion: over.version ?? 'gottesdienst',
      blattBreite: over.breite === undefined ? 1191 : over.breite,
      versionName: (k) => (k === 'original' ? 'Original' : 'Gottesdienst'),
      arrangementName: () => null,
      neuLesen: 0,
      setSyncTick,
      showToast,
    }),
  );
  return { result, showToast, setSyncTick };
}

beforeEach(() => {
  localStorage.clear();
  kopieren.mockClear();
  imSatz.alleMitLage.mockReturnValue(true);
  imSatz.ebeneMussUmrechnen.mockReturnValue(false);
  imSatz.stricheImSatz.mockResolvedValue(null);
});

describe('useAnmerkungenUebernehmen', () => {
  it('bereit erst, wenn das Blatt auf der gewählten Version steht und eine Breite hat', () => {
    expect(zeige().result.current.bereit).toBe(true);
    expect(zeige({ version: 'neu' }).result.current.bereit).toBe(false);
    expect(zeige({ breite: null }).result.current.bereit).toBe(false);
    expect(zeige({ ziel: null }).result.current.bereit).toBe(false);
  });

  it('nicht bereit: Übernehmen kopiert nichts – sonst schriebe es ins alte Blatt', async () => {
    localStorage.setItem(seite('original', 0), 'data:striche');
    const { result } = zeige({ version: 'neu' });
    await act(() => result.current.uebernehmen('v:45|original|0', 'dazu'));
    expect(kopieren).not.toHaveBeenCalled();
  });

  it('bereit: kopiert Seite für Seite mit dem A4-Maß der Blattbreite, danach Meldung mit „Rückgängig“', async () => {
    localStorage.setItem(seite('original', 0), 'data:striche');
    const { result, showToast, setSyncTick } = zeige();
    expect(result.current.quellen.map((q) => q.id)).toEqual(['v:45|original|0']);
    await act(() => result.current.uebernehmen('v:45|original|0', 'ersetzen'));
    expect(kopieren).toHaveBeenCalledWith(
      [{ von: seite('original', 0), nach: seite('gottesdienst', 0), seite: 0 }],
      'ersetzen',
      a4Mass(1191),
    );
    expect(setSyncTick).toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith(
      expect.stringContaining('übernommen'),
      expect.objectContaining({ label: 'Rückgängig' }),
    );
  });

  it('originalAlsQuelle: nur mit Anmerkungen am Original in derselben Darstellung', () => {
    expect(zeige().result.current.originalAlsQuelle()).toBeNull();
    localStorage.setItem(seite('original', 0), 'data:striche');
    expect(zeige().result.current.originalAlsQuelle()).toBe('v:45|original|0');
  });

  describe('„Nur Text“ ↔ „Akkorde & Text“ am Teil (OSN N7d)', () => {
    const lyr = (n: number) => ANNO_DRAW_NS + songPageKey(12, 'gottesdienst', true, n, 45);
    const AM_TEIL: AnmerkungsZiel = {
      ...ZIEL,
      seiten: [seite('gottesdienst', 0), seite('gottesdienst', 1)],
      satz: { stuecke: [], kopfEnde: 0, spalten: 1, seiten: 2 } as never,
      lage: 'L',
      praefix: ANNO_DRAW_NS + 'p_',
    };
    beforeEach(() => localStorage.setItem(lyr(2), 'data:striche'));

    it('alle Seiten mit Lage: am Teil – Seite 3 ohne Gegenstück lässt den Knopf trotzdem zu, Ersetzen fürs ganze Blatt', async () => {
      const { result, showToast } = zeige({ ziel: AM_TEIL });
      const [q] = result.current.quellen;
      expect(q).toMatchObject({ amTeil: true, zuordnung: [] });
      await act(() => result.current.uebernehmen(q.id, 'ersetzen'));
      const [, art, blatt, , umgesetzt] = kopieren.mock.calls[0];
      expect([art, blatt]).toEqual(['ersetzen', undefined]);
      expect(umgesetzt).toMatchObject({ blatt: AM_TEIL.seiten, inSatz: { lage: 'L' } });
      expect(showToast.mock.calls[0][0]).toMatch(/an ihren Stellen im Text/);
    });

    it('eine Seite ohne Lage (Altbestand): wie bisher eingepasst, mit Seitenliste', async () => {
      imSatz.alleMitLage.mockReturnValue(false);
      const { result } = zeige({ ziel: AM_TEIL });
      expect(result.current.quellen[0].amTeil).toBeUndefined();
      await act(() => result.current.uebernehmen(result.current.quellen[0].id, 'dazu'));
      expect(kopieren.mock.calls[0][2]).toEqual(a4Mass(1191));
      expect(kopieren.mock.calls[0][4]).toBeUndefined();
    });

    it('Bilder anders breit als das Blatt, oder die eigenen ließen sich nicht umrechnen: einpassen', async () => {
      imSatz.stricheAusEbene.mockResolvedValueOnce({ seiten: [], uebrig: [], breite: 800 });
      const a = zeige({ ziel: AM_TEIL });
      await act(() => a.result.current.uebernehmen(a.result.current.quellen[0].id, 'dazu'));
      expect(kopieren.mock.calls[0][4]).toBeUndefined();
      imSatz.ebeneMussUmrechnen.mockReturnValue(true);
      const b = zeige({ ziel: AM_TEIL });
      await act(() => b.result.current.uebernehmen(b.result.current.quellen[0].id, 'dazu'));
      expect(kopieren.mock.calls[1][4]).toBeUndefined();
    });

    it('scheitert das Speichern, sagt die Meldung das – nicht „Nichts zu übernehmen“', async () => {
      kopieren.mockResolvedValueOnce({ seiten: 0, zuruecknehmen: vi.fn(), fehler: true } as never);
      const { result, showToast } = zeige({ ziel: AM_TEIL });
      await act(() => result.current.uebernehmen(result.current.quellen[0].id, 'dazu'));
      expect(showToast).toHaveBeenCalledWith('Speichern hat nicht geklappt – nichts übernommen.');
    });

    it('freie Texte auf einer Seite ohne Gegenstück bleiben zurück – die Meldung sagt es', async () => {
      localStorage.setItem(`${lyr(2)}_text`, JSON.stringify([{ id: 1, text: 'frei' }]));
      const { result, showToast } = zeige({ ziel: AM_TEIL });
      await act(() => result.current.uebernehmen(result.current.quellen[0].id, 'dazu'));
      expect(showToast.mock.calls[0][0]).toMatch(/blieb in der Quelle/);
    });
  });
});

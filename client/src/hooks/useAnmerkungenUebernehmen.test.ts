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
});

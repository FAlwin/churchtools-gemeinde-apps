// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { SetlistSong, SharedPage } from '@shared/types/index';
import { songPageKey } from '@shared/keys/index';
import { DEFAULT_SETTINGS, type SongSettings } from '../utils/chartSettings';

/**
 * **Antippen ist noch keine Wahl** (30.12.2026): Wer Annas Notizen ansieht, im Fenster Ben antippt und ohne Wahl
 * schließt, sieht weiter vollständig Annas – Spiegel, Einstellungen und Ebenen. Mit dem echten Dienst, nur das Netz
 * ist ersetzt.
 */
const SEITE = songPageKey(12, 'original', false, 0);
const seite = (wer: string): Record<string, SharedPage> => ({
  [SEITE]: {
    strokes: `data:${wer}`,
    texts: [{ id: 1, fx: 0.5, fy: 0.5, text: wer, color: '#000', sizeCqh: 2 }],
  },
});
const spalten: Record<string, string> = { '5': '2', '6': '1' };
vi.mock('../services/api', () => ({
  apiFetch: (pfad: string) => {
    if (pfad.includes('/sharers')) return Promise.resolve([]);
    const id = /\/of\/(\d+)/.exec(pfad)![1];
    return Promise.resolve(
      pfad.startsWith('/api/settings')
        ? { worship_cols_12_original: spalten[id] }
        : seite(id === '5' ? 'anna' : 'ben'),
    );
  },
}));
vi.mock('../services/ctRuntime', () => ({ istExtension: false }));

const { useTeamNotesImport } = await import('./useTeamNotesImport');

const songs = [{ id: 12, title: 'Lied', versions: [], documents: [] }] as unknown as SetlistSong[];
const settings: Record<number, SongSettings> = { 12: { ...DEFAULT_SETTINGS, cols: 1 } };
const spiegel = () =>
  Object.fromEntries(
    Object.keys(localStorage)
      .filter((k) => k.startsWith('worship_teamview'))
      .map((k) => [k, localStorage.getItem(k)]),
  );

const starte = () =>
  renderHook(() =>
    useTeamNotesImport({
      songs,
      settings,
      reloadSettings: vi.fn(),
      setSyncTick: vi.fn(),
      setDrawMode: vi.fn(),
      showToast: vi.fn(),
    }),
  );
type Hook = ReturnType<typeof starte>['result'];

async function antippen(result: Hook, id: number, name: string) {
  await act(async () => {
    await result.current.openPersonLevels({ id, name }, 12);
  });
}
async function annaAnsehenDannBenAntippenUndSchliessen(result: Hook) {
  act(() => result.current.openSharers());
  await antippen(result, 5, 'Anna');
  act(() => result.current.viewLevel(12, 'original', false, null));
  const vorher = spiegel();
  act(() => result.current.openSharers());
  await antippen(result, 6, 'Ben');
  act(() => result.current.setShowSharers(false));
  return vorher;
}

afterEach(() => localStorage.clear());

describe('Ben antippen und ohne Wahl schließen', () => {
  it('lässt Annas Spiegel, Namen und Ansicht unverändert', async () => {
    const { result } = starte();
    const vorher = await annaAnsehenDannBenAntippenUndSchliessen(result);
    expect(Object.values(vorher)).toContain('data:anna');
    expect(spiegel()).toEqual(vorher);
    expect(result.current.viewing?.name).toBe('Anna');
    expect(result.current.effSettings[12].cols).toBe(2);
  });

  it('der Ebenen-Wechsel danach nimmt weiter Annas Einstellungen', async () => {
    const { result } = starte();
    await annaAnsehenDannBenAntippenUndSchliessen(result);
    act(() => result.current.openLevels());
    act(() => result.current.viewLevel(12, 'original', false, null));
    expect(result.current.viewing?.name).toBe('Anna');
    expect(result.current.effSettings[12].cols).toBe(2);
    expect(Object.values(spiegel())).toContain('data:anna');
  });

  it('erst die Wahl stellt um', async () => {
    const { result } = starte();
    await annaAnsehenDannBenAntippenUndSchliessen(result);
    act(() => result.current.openSharers());
    await antippen(result, 6, 'Ben');
    expect(result.current.pickerGroups()).toMatchObject([{ versionKey: 'original', pages: [0] }]);
    act(() => result.current.viewLevel(12, 'original', false, null));
    expect(result.current.viewing?.name).toBe('Ben');
    expect(result.current.effSettings[12].cols).toBe(1);
    expect(Object.values(spiegel())).toContain('data:ben');
  });
});

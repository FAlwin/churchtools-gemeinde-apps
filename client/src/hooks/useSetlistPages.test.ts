// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import type { SetlistSong } from '@shared/types/index';
import { DEFAULT_SETTINGS, type SongSettings } from '../utils/chartSettings';

/**
 * Dunkles Blatt (OS3): Hochgeladene Dokumente werden für die Anzeige umgekehrt – als KOPIE. Der Vorrat (je Datei-ID)
 * bleibt hell: Zurück auf „Hell“ muss sofort wieder das Original zeigen, und ein Vorrat mit umgekehrten Seiten zeigte
 * beim nächsten Umschalten doppelt Umgekehrtes (= wieder hell auf dunklem Blatt).
 */
const original = Object.assign(document.createElement('canvas'), { id: 'original' });
const akkord = Object.assign(document.createElement('canvas'), { id: 'akkord' });
vi.mock('@ui/teilen/pdfSeiten', () => ({ renderPdfToCanvases: () => Promise.resolve([akkord]) }));
vi.mock('../services/fileDownload', () => ({
  ladeDokument: () => Promise.resolve(new ArrayBuffer(1)),
}));
vi.mock('../utils/dokumentSeiten', () => ({ dokumentSeiten: () => Promise.resolve([original]) }));
const dunkleKopie = vi.fn((c: HTMLCanvasElement) =>
  Object.assign(document.createElement('canvas'), { id: `dunkel-${c.id}` }),
);
vi.mock('../utils/dunkelAnzeige', () => ({
  dunkleKopie: (c: HTMLCanvasElement) => dunkleKopie(c),
}));

const { useSetlistPages } = await import('./useSetlistPages');

const songs = [
  { id: 7, title: 'Lied', documents: [{ fileId: 70, type: 'pdf', name: 'Noten.pdf' }] },
  { id: 8, title: 'Zweites', documents: [] },
] as unknown as SetlistSong[];
const heft = { sig: 'a', songs, punkte: undefined };
const settings: Record<number, SongSettings> = {
  7: { ...DEFAULT_SETTINGS, viewSource: 70 },
  8: { ...DEFAULT_SETTINGS },
};
const owners = [{ songIdx: 1, songId: 8, localPage: 0, versionKey: 'original' }];

describe('useSetlistPages – dunkles Blatt (OS3)', () => {
  it('kehrt Dokument-Seiten als Kopie um, das Original bleibt im Vorrat', async () => {
    const { result, rerender } = renderHook(
      ({ data, dunkel }) =>
        useSetlistPages({
          chordPdfData: data,
          chordOwners: owners,
          chordDunkel: dunkel,
          heft: { ...heft, settings },
          settings,
        }),
      { initialProps: { data: new ArrayBuffer(1), dunkel: true } },
    );
    await waitFor(() => expect(result.current.pages).toHaveLength(2));
    expect(result.current.pages.map((c) => c.id)).toEqual(['dunkel-original', 'akkord']);
    expect(result.current.dunkel).toBe(true);

    // Zurück auf hell: neue Akkord-PDF (useChartStream baut neu), das Dokument kommt unverändert aus dem Vorrat.
    rerender({ data: new ArrayBuffer(2), dunkel: false });
    await waitFor(() => expect(result.current.dunkel).toBe(false));
    expect(result.current.pages.map((c) => c.id)).toEqual(['original', 'akkord']);

    // Wieder dunkel: dieselbe Kopie, nicht noch einmal gerechnet.
    rerender({ data: new ArrayBuffer(3), dunkel: true });
    await waitFor(() => expect(result.current.dunkel).toBe(true));
    expect(result.current.pages[0].id).toBe('dunkel-original');
    expect(dunkleKopie).toHaveBeenCalledTimes(1);
  });
});

describe('useSetlistPages – Satzplan je Seite (OSN N2)', () => {
  it('reicht den A4-Satzplan des Blatts an die Seite weiter', async () => {
    const satz = { stuecke: [], weiterschalten: [], kopfEnde: 30, spalten: 1 as const, seiten: 1 };
    const { result } = renderHook(() =>
      useSetlistPages({
        chordPdfData: new ArrayBuffer(1),
        chordOwners: [{ ...owners[0], satz, lage: 'L7' }],
        chordDunkel: false,
        heft: { ...heft, settings },
        settings,
      }),
    );
    await waitFor(() => expect(result.current.owners).toHaveLength(2));
    expect(result.current.owners.find((o) => o.songId === 8)?.satz).toBe(satz);
    expect(result.current.owners.find((o) => o.songId === 8)?.lage).toBe('L7');
  });
});

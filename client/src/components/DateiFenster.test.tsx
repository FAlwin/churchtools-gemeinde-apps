// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ArrangementFileEntry, SetlistSong } from '@shared/types/index';
import type { useArrangementDateien } from '../hooks/useArrangementDateien';
import type { NamenQuelle } from '../utils/annotationLevelLabel';
import type { ChartFenster } from '../hooks/useChartOverlay';
import { DateiFenster } from './DateiFenster';

// Das Fenster „Akkordblatt“ fragt die Vorgabe-Tonart (Arrangement, CCLI) – hier fest: das Arrangement steht auf E.
// Dieselbe Abfrage sagt dem Fenster auch, welche Formate SongSelect für das Lied hat (#1262) – je Test umstellbar.
const { songSelectSong } = vi.hoisted(() => ({ songSelectSong: vi.fn() }));
vi.mock('../services/churchtoolsApi', () => ({
  getArrangements: () => Promise.resolve([{ id: 1, name: 'Standard', key: 'E' }]),
  getSongSelectSong: (...a: unknown[]) => songSelectSong(...a),
}));

/**
 * `DateiFenster` (#845, 4e) – was die Fenster rund um die Dateien eines Arrangements mit dem Blatt verbinden. Die
 * Fenster selbst prüfen `ArrangementFilesSheet.test.tsx` und `DateiUmbenennenFenster.test.tsx`, das Hochladen und
 * Löschen `useArrangementDateien.test.tsx`.
 */
const PDF: ArrangementFileEntry = {
  fileId: 3,
  name: 'Treu - E.pdf',
  label: 'Treu - E.pdf',
  size: 1024,
  kind: 'pdf',
};
const song = {
  id: 5,
  arrangementId: 1,
  title: 'Treu',
  arrangementName: 'Standard',
  ccli: '7001',
} as SetlistSong;
const ebenenNamen = {
  arrangementName: () => 'Standard',
  versionName: (k: string) => k,
} as unknown as NamenQuelle;

function zeigen(
  over: Partial<ReturnType<typeof useArrangementDateien>> = {},
  { overlay = 'files', canUseCcli = true }: { overlay?: ChartFenster; canUseCcli?: boolean } = {},
) {
  const datei = {
    dateien: { data: [PDF], isPending: false, fetchStatus: 'idle', error: null },
    laedtHoch: false,
    holtChordPro: false,
    holtAkkordblatt: false,
    akkordblattFehler: null,
    akkordblattHolen: vi.fn().mockResolvedValue(true),
    setAkkordblattFehler: vi.fn(),
    loeschDatei: null,
    umbenennDatei: null,
    uploadWarnung: null,
    benennt: false,
    umbenennFehler: null,
    herunterladen: vi.fn(),
    dateiGewaehlt: vi.fn(),
    setLoeschDatei: vi.fn(),
    setUmbenennDatei: vi.fn(),
    setUploadWarnung: vi.fn(),
    chordProHolen: vi.fn(),
    loeschenBestaetigen: vi.fn(),
    warnungBestaetigen: vi.fn(),
    umbenennen: vi.fn(),
    ...over,
  } as unknown as ReturnType<typeof useArrangementDateien>;
  const setOverlay = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DateiFenster
        song={song}
        datei={datei}
        overlay={overlay}
        setOverlay={setOverlay}
        ebenenNamen={ebenenNamen}
        canUseCcli={canUseCcli}
      />
    </QueryClientProvider>,
  );
  return { datei, setOverlay };
}

beforeEach(() => {
  songSelectSong.mockReset();
  songSelectSong.mockResolvedValue({ defaultKey: null, hasChordPro: true, hasLyrics: true });
});

describe('DateiFenster', () => {
  it('nur offen, wenn das Fenster „Dateien“ gewählt ist; „‹“ führt ins Menü, X schließt', () => {
    const zu = zeigen({}, { overlay: null });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(zu.setOverlay).not.toHaveBeenCalled();
    cleanup();
    const { setOverlay } = zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(setOverlay).toHaveBeenLastCalledWith('menu');
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(setOverlay).toHaveBeenLastCalledWith(null);
  });

  it('SongSelect nur mit dem Recht der Gemeinde; erst die Rückfrage, dann geholt mit der CCLI-Nummer', () => {
    zeigen({}, { canUseCcli: false });
    expect(screen.queryByText(/aus SongSelect holen/)).toBeNull();
    cleanup();
    const { datei } = zeigen();
    fireEvent.click(screen.getByText('Notenblatt aus SongSelect holen …'));
    expect(datei.chordProHolen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Holen' }));
    expect(datei.chordProHolen).toHaveBeenCalledWith(7001, 'chordPro');
  });

  /** #1223: Das Akkordblatt kommt zusätzlich – kein „ersetzt“-Hinweis, dafür Tonart und Spalten im Fenster. */
  it('Akkordblatt: Knopf öffnet das Fenster; „Holen“ ruft den Weg mit CCLI-Nummer, Tonart und Spalten', async () => {
    const { datei } = zeigen();
    fireEvent.click(screen.getByText('Akkordblatt (PDF) aus SongSelect holen …'));
    await screen.findByText('E (Tonart des Arrangements)');
    fireEvent.click(screen.getByRole('button', { name: 'Zweispaltig' }));
    fireEvent.click(screen.getByRole('button', { name: 'Holen' }));
    expect(datei.akkordblattHolen).toHaveBeenCalledWith(7001, 'E', 2);
    // Der Notenblatt-Weg bleibt unberührt.
    expect(datei.chordProHolen).not.toHaveBeenCalled();
    // Erfolg → das Fenster schließt, die Dateiliste bleibt.
    await waitFor(() => expect(screen.queryByText('Akkordblatt aus SongSelect')).toBeNull());
    expect(screen.getByText('Dateien – Standard')).toBeTruthy();
  });

  it('Akkordblatt: bei einem Fehler bleibt das Fenster offen und zeigt ihn', async () => {
    const { datei } = zeigen({
      akkordblattHolen: vi.fn().mockResolvedValue(false),
      akkordblattFehler:
        'Das Akkordblatt in E gibt es hier schon – zum Neuholen erst die vorhandene Datei löschen.',
    });
    fireEvent.click(screen.getByText('Akkordblatt (PDF) aus SongSelect holen …'));
    await screen.findByText('E (Tonart des Arrangements)');
    fireEvent.click(screen.getByRole('button', { name: 'Holen' }));
    await waitFor(() => expect(datei.akkordblattHolen).toHaveBeenCalled());
    expect(screen.getByRole('alert').textContent).toContain('gibt es hier schon');
    expect(screen.getByText('Akkordblatt aus SongSelect')).toBeTruthy();
  });

  it('Akkordblatt: „Abbrechen“ zurück zu den Dateien und der Fehler ist weg; X schließt alles', async () => {
    const { datei, setOverlay } = zeigen();
    fireEvent.click(screen.getByText('Akkordblatt (PDF) aus SongSelect holen …'));
    await screen.findByText('E (Tonart des Arrangements)');
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(datei.setAkkordblattFehler).toHaveBeenCalledWith(null);
    expect(screen.queryByText('Akkordblatt aus SongSelect')).toBeNull();
    fireEvent.click(screen.getByText('Akkordblatt (PDF) aus SongSelect holen …'));
    await screen.findByText('E (Tonart des Arrangements)');
    const fenster = screen.getAllByRole('dialog').at(-1)!;
    fireEvent.click(within(fenster).getByRole('button', { name: 'Fenster schließen' }));
    expect(setOverlay).toHaveBeenCalledWith(null);
  });

  /** #1262: Welcher der beiden Einträge erscheint, entscheiden NUR die Format-Flags von SongSelect. */
  describe('Liedtext statt Notenblatt (#1262)', () => {
    const NOTENBLATT: ArrangementFileEntry = {
      fileId: 4,
      name: 'Treu.chordpro',
      label: 'Treu.chordpro',
      size: 100,
      kind: 'chordpro-original',
    };
    const ohneBlatt = {
      dateien: { data: [PDF], isPending: false, fetchStatus: 'idle', error: null },
    };

    it('ohne Akkorde, mit Text: „Liedtext aus SongSelect holen …“ statt „Notenblatt …“, geholt als Liedtext', async () => {
      songSelectSong.mockResolvedValue({ defaultKey: null, hasChordPro: false, hasLyrics: true });
      const { datei } = zeigen(ohneBlatt as never);
      fireEvent.click(await screen.findByText('Liedtext aus SongSelect holen …'));
      expect(screen.queryByText('Notenblatt aus SongSelect holen …')).toBeNull();
      expect(songSelectSong).toHaveBeenCalledWith(7001);
      fireEvent.click(screen.getByRole('button', { name: 'Holen' }));
      expect(datei.chordProHolen).toHaveBeenCalledWith(7001, 'liedtext');
    });

    it('mit Akkorden: bleibt beim Notenblatt', async () => {
      const { datei } = zeigen(ohneBlatt as never);
      await waitFor(() => expect(songSelectSong).toHaveBeenCalled());
      expect(screen.queryByText('Liedtext aus SongSelect holen …')).toBeNull();
      fireEvent.click(screen.getByText('Notenblatt aus SongSelect holen …'));
      fireEvent.click(screen.getByRole('button', { name: 'Holen' }));
      expect(datei.chordProHolen).toHaveBeenCalledWith(7001, 'chordPro');
    });

    it('die Abfrage scheitert (502): es bleibt beim Notenblatt – ein Fehler macht nie ein Text-Blatt', async () => {
      songSelectSong.mockRejectedValue(new Error('SongSelect antwortet nicht.'));
      const { datei } = zeigen(ohneBlatt as never);
      await waitFor(() => expect(songSelectSong).toHaveBeenCalled());
      fireEvent.click(screen.getByText('Notenblatt aus SongSelect holen …'));
      fireEvent.click(screen.getByRole('button', { name: 'Holen' }));
      expect(datei.chordProHolen).toHaveBeenCalledWith(7001, 'chordPro');
      expect(screen.queryByText('Liedtext aus SongSelect holen …')).toBeNull();
    });

    it('mit Notenblatt: kein Liedtext-Eintrag (er würde es ersetzen)', async () => {
      songSelectSong.mockResolvedValue({ defaultKey: null, hasChordPro: false, hasLyrics: true });
      zeigen({
        dateien: { data: [NOTENBLATT], isPending: false, fetchStatus: 'idle', error: null },
      } as never);
      await waitFor(() => expect(songSelectSong).toHaveBeenCalled());
      expect(screen.queryByText('Liedtext aus SongSelect holen …')).toBeNull();
      expect(screen.queryByText('Notenblatt aus SongSelect holen …')).toBeNull();
    });

    it('ohne Recht oder ohne offenes Fenster: keine Abfrage bei CCLI', () => {
      zeigen(ohneBlatt as never, { canUseCcli: false });
      cleanup();
      zeigen(ohneBlatt as never, { overlay: null });
      expect(songSelectSong).not.toHaveBeenCalled();
    });
  });

  // #1285: „Akkordblatt (PDF)“ nur, wenn SongSelect eines hat – ein ausdrückliches „nein“, sonst bleibt der Eintrag.
  describe('Akkordblatt nur wenn vorhanden (#1285)', () => {
    const AKKORD = 'Akkordblatt (PDF) aus SongSelect holen …';
    const FORMATE = { defaultKey: null, hasChordPro: false, hasLyrics: true };

    it('hasChordSheet: false → kein Eintrag', async () => {
      songSelectSong.mockResolvedValue({ ...FORMATE, hasChordSheet: false });
      zeigen();
      await waitFor(() => expect(songSelectSong).toHaveBeenCalledWith(7001));
      await waitFor(() => expect(screen.queryByText(AKKORD)).toBeNull());
    });

    it('hasChordSheet: false → kein Eintrag, auch wenn schon ein Notenblatt da ist (häufigster Fall)', async () => {
      songSelectSong.mockResolvedValue({ ...FORMATE, hasChordSheet: false });
      const notenblatt: ArrangementFileEntry = { ...PDF, fileId: 4, kind: 'chordpro-original' };
      zeigen({
        dateien: { data: [notenblatt], isPending: false, fetchStatus: 'idle', error: null },
      } as never);
      await waitFor(() => expect(songSelectSong).toHaveBeenCalledWith(7001));
      await waitFor(() => expect(screen.queryByText(AKKORD)).toBeNull());
    });

    it('hasChordSheet: true → Eintrag da', async () => {
      songSelectSong.mockResolvedValue({ ...FORMATE, hasChordSheet: true });
      zeigen();
      await waitFor(() => expect(songSelectSong).toHaveBeenCalled());
      screen.getByText(AKKORD);
    });

    it('noch ladend → Eintrag da, dann verschwindet er mit dem „nein“', async () => {
      songSelectSong.mockResolvedValue({ ...FORMATE, hasChordSheet: false });
      zeigen();
      screen.getByText(AKKORD); // Antwort steht noch aus
      await waitFor(() => expect(screen.queryByText(AKKORD)).toBeNull());
    });

    it('Abfrage scheitert → Eintrag bleibt (vorübergehend ist nicht ungültig)', async () => {
      songSelectSong.mockRejectedValue(new Error('SongSelect antwortet nicht.'));
      zeigen();
      await waitFor(() => expect(songSelectSong).toHaveBeenCalled());
      screen.getByText(AKKORD);
    });
  });

  it('Löschen erst nach der Rückfrage', () => {
    const { datei } = zeigen({ loeschDatei: PDF });
    fireEvent.click(screen.getByRole('button', { name: 'Löschen' }));
    expect(datei.loeschenBestaetigen).toHaveBeenCalled();
  });

  it('Umbenennen: X schließt alles – auch die Dateien darunter', () => {
    const { datei, setOverlay } = zeigen({ umbenennDatei: PDF });
    const fenster = screen.getAllByRole('dialog').at(-1)!;
    fireEvent.click(within(fenster).getByRole('button', { name: 'Fenster schließen' }));
    expect(datei.setUmbenennDatei).toHaveBeenCalledWith(null);
    expect(setOverlay).toHaveBeenCalledWith(null);
  });

  it('gleicher Dateiname: „Trotzdem hochladen“ lädt hoch', () => {
    const { datei } = zeigen({ uploadWarnung: { text: '„Treu - E.pdf“ gibt es schon.' } as never });
    fireEvent.click(screen.getByRole('button', { name: 'Trotzdem hochladen' }));
    expect(datei.warnungBestaetigen).toHaveBeenCalled();
  });
});

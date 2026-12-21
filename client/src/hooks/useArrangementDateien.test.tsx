// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ArrangementFileEntry } from '@shared/types/index';

/**
 * #321, Schritt 4.
 *
 * **Der Grund für diese Datei ist EIN Fehler, der mir beim Durchklicken auffiel und den keine
 * Testsuite gemeldet hätte:** Stand vor der Erfolgsmeldung ein `await` auf `invalidateQueries`, blieb
 * nach einem erfolgreichen Löschen **jede Rückmeldung aus**. Gilt der Server als unerreichbar, hält
 * React Query das Nachladen an – das Versprechen wird dann nie erfüllt, der `await` hängt für immer,
 * und die Zeile mit der Meldung wird nie erreicht. Der Nutzer sieht: nichts. Und weiß nicht, ob seine
 * Datei weg ist.
 *
 * Deshalb wird hier mit einem **nie erfüllten** `invalidateQueries` geprüft: Die Meldung muss trotzdem
 * kommen. Das ist gleichzeitig die Gegenprobe – mit `await` fällt der Test.
 */
const getArrangementFiles = vi.fn();
const uploadArrangementFile = vi.fn();
const deleteSongFile = vi.fn();
const getSongFileBlob = vi.fn();
const renameArrangementFile = vi.fn();
const updateVersion = vi.fn();
const holeAkkordblattAusSongSelect = vi.fn();
const holeChordProAusSongSelect = vi.fn();
vi.mock('../services/churchtoolsApi', () => ({
  renameArrangementFile: (...a: unknown[]) => renameArrangementFile(...a),
  updateVersion: (...a: unknown[]) => updateVersion(...a),
  holeAkkordblattAusSongSelect: (...a: unknown[]) => holeAkkordblattAusSongSelect(...a),
  holeChordProAusSongSelect: (...a: unknown[]) => holeChordProAusSongSelect(...a),
  getArrangementFiles: (...a: unknown[]) => getArrangementFiles(...a),
  uploadArrangementFile: (...a: unknown[]) => uploadArrangementFile(...a),
  deleteSongFile: (...a: unknown[]) => deleteSongFile(...a),
  getSongFileBlob: (...a: unknown[]) => getSongFileBlob(...a),
}));
// Der echte Kern `versionAendernUndMitnehmen` läuft mit; gemessen wird an seinen beiden Hälften (Aussehen, Anmerkungen).
const anmerkungenMitnehmen = vi.fn();
const einstellungenMitnehmen = vi.fn();
vi.mock('../services/annotations', async (echt) => ({
  ...(await echt<typeof import('../services/annotations')>()),
  anmerkungenMitnehmen: (...a: unknown[]) => anmerkungenMitnehmen(...a),
}));
vi.mock('../utils/songVersions', async (echt) => ({
  ...(await echt<typeof import('../utils/songVersions')>()),
  einstellungenMitnehmen: (...a: unknown[]) => einstellungenMitnehmen(...a),
}));
const shareOrDownload = vi.fn();
vi.mock('@ui/teilen/shareFile', () => ({
  shareOrDownload: (...a: unknown[]) => shareOrDownload(...a),
}));

const { useArrangementDateien } = await import('./useArrangementDateien');

const PDF: ArrangementFileEntry = {
  fileId: 2,
  name: 'Treu - E.pdf',
  label: 'Treu - E.pdf',
  size: 1024,
  kind: 'pdf',
};
const LISTE: ArrangementFileEntry[] = [PDF];

function starte(opts: { invalidateHaengt?: boolean; versionKey?: string } = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (opts.invalidateHaengt) {
    // Genau der gemessene Zustand: React Query hält das Nachladen an, das Versprechen wird nie erfüllt.
    qc.invalidateQueries = () => new Promise<void>(() => undefined);
  }
  const showToast = vi.fn();
  const onReload = vi.fn();
  const selectVersion = vi.fn();
  const view = renderHook(
    () =>
      useArrangementDateien({
        songId: 12,
        arrangementId: 500,
        aktiv: true,
        showToast,
        onReload,
        versionKey: opts.versionKey ?? 'original',
        selectVersion,
      }),
    {
      wrapper: ({ children }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>,
    },
  );
  return { ...view, showToast, onReload, selectVersion };
}

beforeEach(() => {
  getArrangementFiles.mockResolvedValue(LISTE);
  uploadArrangementFile.mockResolvedValue(LISTE);
  deleteSongFile.mockResolvedValue(undefined);
});
afterEach(() => vi.clearAllMocks());

describe('useArrangementDateien – die Meldung darf nicht am Auffrischen hängen', () => {
  it('meldet den Erfolg des Löschens, auch wenn das Nachladen NIE zurückkommt', async () => {
    const { result, showToast } = starte({ invalidateHaengt: true });
    await waitFor(() => expect(result.current.dateien.data).toEqual(LISTE));

    act(() => result.current.setLoeschDatei(PDF));
    await act(async () => {
      await result.current.loeschenBestaetigen();
    });

    expect(deleteSongFile).toHaveBeenCalledWith(12, 2);
    expect(showToast).toHaveBeenCalledWith('„Treu - E.pdf" wurde gelöscht.');
  });

  it('meldet den Erfolg des Hochladens ebenso', async () => {
    // Beide Wege getrennt geprüft: Die Reihenfolge steht an zwei Stellen, und eine davon zu
    // korrigieren und die andere zu vergessen ist in diesem Projekt die häufigste Fehlerklasse.
    const { result, showToast } = starte({ invalidateHaengt: true });
    await waitFor(() => expect(result.current.dateien.data).toEqual(LISTE));

    await act(async () => {
      result.current.dateiGewaehlt(new File(['x'], 'neu.pdf', { type: 'application/pdf' }));
    });

    await waitFor(() => expect(showToast).toHaveBeenCalledWith('„neu.pdf" wurde hinzugefügt.'));
  });
});

describe('useArrangementDateien – Fehler werden benannt, nicht verschluckt', () => {
  it('gibt den Grund des Servers weiter, statt „hat nicht geklappt" zu sagen', async () => {
    // Nur so weiß man, ob es am Recht, an der Datei oder am Netz lag (#270).
    deleteSongFile.mockRejectedValue(new Error('Keine Berechtigung, in ChurchTools zu löschen.'));
    const { result, showToast } = starte();
    await waitFor(() => expect(result.current.dateien.data).toEqual(LISTE));

    act(() => result.current.setLoeschDatei(PDF));
    await act(async () => {
      await result.current.loeschenBestaetigen();
    });

    expect(showToast).toHaveBeenCalledWith('Keine Berechtigung, in ChurchTools zu löschen.');
  });

  it('schließt die Rückfrage auch bei einem Fehlschlag – sie darf nicht offen stehen bleiben', async () => {
    deleteSongFile.mockRejectedValue(new Error('Fehlgeschlagen.'));
    const { result } = starte();
    await waitFor(() => expect(result.current.dateien.data).toEqual(LISTE));

    act(() => result.current.setLoeschDatei(PDF));
    await act(async () => {
      await result.current.loeschenBestaetigen();
    });

    expect(result.current.loeschDatei).toBeNull();
  });
});

describe('useArrangementDateien – Prüfung vor dem Hochladen', () => {
  it('lädt eine zu große Datei GAR NICHT hoch', async () => {
    const { result, showToast } = starte();
    await waitFor(() => expect(result.current.dateien.data).toEqual(LISTE));

    act(() => {
      result.current.dateiGewaehlt({ name: 'riesig.pdf', size: 99 * 1024 * 1024 } as File);
    });

    expect(uploadArrangementFile).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining('50 MB'));
  });

  it('fragt bei gleichem Namen nach, statt still ein Doppel anzulegen', async () => {
    const { result } = starte();
    await waitFor(() => expect(result.current.dateien.data).toEqual(LISTE));

    act(() => {
      result.current.dateiGewaehlt({ name: 'Treu - E.pdf', size: 1024 } as File);
    });

    expect(uploadArrangementFile).not.toHaveBeenCalled();
    expect(result.current.uploadWarnung?.text).toMatch(/NICHT ersetzt/);
  });

  it('lädt nach dem Bestätigen der Warnung wirklich hoch', async () => {
    const { result } = starte();
    await waitFor(() => expect(result.current.dateien.data).toEqual(LISTE));

    act(() => {
      result.current.dateiGewaehlt({ name: 'Treu - E.pdf', size: 1024 } as File);
    });
    await act(async () => {
      result.current.warnungBestaetigen();
    });

    await waitFor(() => expect(uploadArrangementFile).toHaveBeenCalledTimes(1));
    expect(result.current.uploadWarnung).toBeNull();
  });
});

/**
 * Umbenennen (31.10.2026): zwei Wege je nach Art – eine Datei direkt, eine Version über die Version.
 */
describe('useArrangementDateien – umbenennen', () => {
  const VERSION: ArrangementFileEntry = {
    fileId: 3,
    name: 'Treu — Akustik (App).chordpro',
    label: 'Version „Akustik"',
    size: 900,
    kind: 'chordpro-version',
  };

  it('eine Datei geht direkt an ChurchTools – Meldung mit dem neuen Namen, Fenster zu', async () => {
    renameArrangementFile.mockResolvedValue([{ ...PDF, name: 'Lead E.pdf' }]);
    const { result, showToast, onReload } = starte({ invalidateHaengt: true });
    act(() => result.current.setUmbenennDatei(PDF));
    await act(async () => {
      await result.current.umbenennen('Lead E');
    });
    expect(renameArrangementFile).toHaveBeenCalledWith(12, 500, 2, 'Lead E');
    expect(updateVersion).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith('Datei heißt jetzt „Lead E.pdf".');
    expect(result.current.umbenennDatei).toBeNull();
    expect(onReload).toHaveBeenCalled();
  });

  it('eine Version geht über die Version – Aussehen und Anmerkungen ziehen mit', async () => {
    updateVersion.mockResolvedValue({ key: 'live', name: 'Live', text: '', writtenKey: null });
    const { result, selectVersion } = starte();
    act(() => result.current.setUmbenennDatei(VERSION));
    await act(async () => {
      await result.current.umbenennen(' Live ');
    });
    expect(updateVersion).toHaveBeenCalledWith(12, 500, 'akustik', { name: 'Live' });
    expect(renameArrangementFile).not.toHaveBeenCalled();
    expect(anmerkungenMitnehmen).toHaveBeenCalledWith(12, 'akustik', 'live');
    expect(einstellungenMitnehmen).toHaveBeenCalledWith(12, 'akustik', 'live', 'umbenannt');
    // Gezeigt war das Original – die Wahl bleibt, wie sie war.
    expect(selectVersion).not.toHaveBeenCalled();
  });

  it('ist die umbenannte Version die gezeigte, zeigt das Blatt sie danach unter neuem Schlüssel', async () => {
    // Sonst zeigte die Wahl auf einen Schlüssel, den es nicht mehr gibt – das Blatt fiele aufs Original zurück.
    updateVersion.mockResolvedValue({ key: 'live', name: 'Live', text: '', writtenKey: null });
    const { result, selectVersion } = starte({ versionKey: 'akustik' });
    act(() => result.current.setUmbenennDatei(VERSION));
    await act(async () => {
      await result.current.umbenennen('Live');
    });
    expect(selectVersion).toHaveBeenCalledWith(12, 'live');
    expect(anmerkungenMitnehmen.mock.invocationCallOrder[0]).toBeLessThan(
      selectVersion.mock.invocationCallOrder[0],
    );
  });

  it('ein Fehler steht im Fenster, das offen bleibt – und nichts zieht um', async () => {
    updateVersion.mockRejectedValue(new Error('Es gibt bereits eine Version „Live".'));
    const { result, showToast, selectVersion } = starte({ versionKey: 'akustik' });
    act(() => result.current.setUmbenennDatei(VERSION));
    await act(async () => {
      await result.current.umbenennen('Live');
    });
    expect(result.current.umbenennFehler).toBe('Es gibt bereits eine Version „Live".');
    expect(result.current.umbenennDatei).toEqual(VERSION);
    expect(result.current.benennt).toBe(false);
    expect(anmerkungenMitnehmen).not.toHaveBeenCalled();
    expect(selectVersion).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });

  it('öffnet man das Fenster neu, ist der alte Fehler weg', async () => {
    renameArrangementFile.mockRejectedValue(
      new Error('Keine Berechtigung, Dateien in ChurchTools umzubenennen.'),
    );
    const { result } = starte();
    act(() => result.current.setUmbenennDatei(PDF));
    await act(async () => {
      await result.current.umbenennen('X');
    });
    expect(result.current.umbenennFehler).toMatch(/Keine Berechtigung/);
    act(() => result.current.setUmbenennDatei(null));
    act(() => result.current.setUmbenennDatei(PDF));
    expect(result.current.umbenennFehler).toBeNull();
  });
});

describe('useArrangementDateien – Notenblatt aus SongSelect (#322, #1262)', () => {
  it('Akkorde (Standard) und Liedtext gehen mit ihrer Art an den Weg und melden sich verschieden', async () => {
    holeChordProAusSongSelect.mockResolvedValue(LISTE);
    const { result, showToast } = starte();
    await act(async () => {
      await result.current.chordProHolen(4328979);
    });
    expect(holeChordProAusSongSelect).toHaveBeenLastCalledWith(12, 500, 4328979, 'chordPro');
    expect(showToast).toHaveBeenLastCalledWith('Notenblatt aus SongSelect geholt.');
    await act(async () => {
      await result.current.chordProHolen(4328979, 'liedtext');
    });
    expect(holeChordProAusSongSelect).toHaveBeenLastCalledWith(12, 500, 4328979, 'liedtext');
    expect(showToast).toHaveBeenLastCalledWith(
      'Notenblatt aus dem Liedtext von SongSelect angelegt.',
    );
  });
});

describe('useArrangementDateien – Akkordblatt aus SongSelect (#1223)', () => {
  it('holt mit Nummer, Tonart und Spalten; meldet den Erfolg – auch wenn das Nachladen NIE zurückkommt', async () => {
    holeAkkordblattAusSongSelect.mockResolvedValue(LISTE);
    const { result, showToast, onReload } = starte({ invalidateHaengt: true });
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.akkordblattHolen(4328979, 'E', 2);
    });
    expect(ok).toBe(true);
    expect(holeAkkordblattAusSongSelect).toHaveBeenCalledWith(12, 500, {
      songNumber: 4328979,
      key: 'E',
      columns: 2,
    });
    expect(showToast).toHaveBeenCalledWith('Akkordblatt aus SongSelect geholt.');
    expect(onReload).toHaveBeenCalled();
    expect(result.current.akkordblattFehler).toBeNull();
    expect(result.current.holtAkkordblatt).toBe(false);
  });

  it('ein Fehler steht im Fenster (nicht als Hinweis dahinter) und der Aufrufer erfährt: nicht geklappt', async () => {
    holeAkkordblattAusSongSelect.mockRejectedValue(
      new Error(
        'Das Akkordblatt in E gibt es hier schon – zum Neuholen erst die vorhandene Datei löschen.',
      ),
    );
    const { result, showToast, onReload } = starte();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.akkordblattHolen(4328979, 'E', 1);
    });
    expect(ok).toBe(false);
    expect(result.current.akkordblattFehler).toMatch(/gibt es hier schon/);
    expect(result.current.holtAkkordblatt).toBe(false);
    expect(showToast).not.toHaveBeenCalled();
    expect(onReload).not.toHaveBeenCalled();
  });

  it('ein neuer Versuch (oder das Schließen) räumt den alten Fehler weg', async () => {
    holeAkkordblattAusSongSelect.mockRejectedValueOnce(new Error('kaputt'));
    holeAkkordblattAusSongSelect.mockResolvedValueOnce(LISTE);
    const { result } = starte();
    await act(async () => {
      await result.current.akkordblattHolen(1, 'E', 1);
    });
    expect(result.current.akkordblattFehler).toBe('kaputt');
    await act(async () => {
      await result.current.akkordblattHolen(1, 'E', 1);
    });
    expect(result.current.akkordblattFehler).toBeNull();
    act(() => result.current.setAkkordblattFehler('alt'));
    act(() => result.current.setAkkordblattFehler(null));
    expect(result.current.akkordblattFehler).toBeNull();
  });
});

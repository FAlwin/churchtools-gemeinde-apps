// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { SetlistSong } from '@shared/types/index';

/**
 * #314: Der Editor-Hook war ungetestet, obwohl er als einziger Teil der Chart-Ansicht in
 * ChurchTools **schreibt**. Drei Dinge zählen:
 *
 *  - **Am Original wird nie geschrieben.** „Bearbeiten" legt dort eine NEUE Version an. Das Original
 *    kommt aus dem Arrangement und gehört allen; es zu überschreiben träfe jeden im Team.
 *  - **Ein Fehlschlag lässt den Editor OFFEN.** Sonst ist der eben getippte Text weg – und mit ihm
 *    die Arbeit eines Abends. Das gilt für vorübergehende Fehler genauso wie für abgelehnte (#270).
 *  - **Der Speicher-Status geht in jedem Fall wieder aus**, auch nach einem Fehler; sonst bliebe der
 *    Knopf für immer auf „Speichern…".
 */
const createVersion = vi.fn();
const updateVersion = vi.fn();
const deleteVersion = vi.fn();
vi.mock('../services/churchtoolsApi', () => ({
  createVersion: (...a: unknown[]) => createVersion(...a),
  updateVersion: (...a: unknown[]) => updateVersion(...a),
  deleteVersion: (...a: unknown[]) => deleteVersion(...a),
}));

// Die Einstellungen gehen sonst ans Konto (Netz) – hier zählt nur, was im Gerät steht.
vi.mock('../services/userSettings', () => ({ pushSetting: vi.fn() }));
// Die Anmerkungen selbst prüft `annotations.umbenennen.test.ts`; hier nur, WANN der Editor sie mitnimmt.
const anmerkungenMitnehmen = vi.fn();
vi.mock('../services/annotations', () => ({
  anmerkungenMitnehmen: (...a: unknown[]) => anmerkungenMitnehmen(...a),
}));

const { ApiError } = await import('../services/api');
const { useChartEditor } = await import('./useChartEditor');

const song = {
  id: 12,
  arrangementId: 77,
  title: 'Lied',
  targetKey: 'C',
  versions: [],
} as unknown as SetlistSong;

function starte(over: Partial<Parameters<typeof useChartEditor>[0]> = {}) {
  const args = {
    song,
    versionKey: 'original',
    isOriginal: true,
    currentVersionName: 'Original',
    displayedChordpro: '[C]Bestand',
    editorTemplate: '{title: Lied}',
    // Notiert in C, Blatt in C: Der Start-Text bleibt buchstäblich der Bestand (#398).
    notierteTonart: 'C',
    curKey: 'C',
    onReload: vi.fn(),
    selectVersion: vi.fn(),
    ...over,
  };
  return { ...renderHook(() => useChartEditor(args)), args };
}

beforeEach(() => {
  createVersion.mockResolvedValue({ key: 'neu' });
  updateVersion.mockResolvedValue({ key: 'akustik' });
  deleteVersion.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('useChartEditor – Öffnen', () => {
  it('legt beim Bearbeiten des ORIGINALS eine neue Version an, statt es zu überschreiben', () => {
    const { result } = starte({ isOriginal: true });
    act(() => result.current.openEditCurrent());
    expect(result.current.editor.mode).toBe('new');
    expect(result.current.editor.name).toBe('');
    // Der bestehende Text ist trotzdem der Start – man will ihn ja abwandeln. Seit #398 nennt er
    // seine Tonart selbst: Ohne die Zeile nähme die App später die des Originals an.
    expect(result.current.editor.text).toBe('{key: C}\n[C]Bestand');
  });

  it('bearbeitet eine benannte Version wirklich', () => {
    const { result } = starte({ isOriginal: false, currentVersionName: 'Akustik' });
    act(() => result.current.openEditCurrent());
    expect(result.current.editor.mode).toBe('edit');
    expect(result.current.editor.name).toBe('Akustik');
  });

  it('nimmt die Vorlage, wenn es noch gar keinen Text gibt', () => {
    const { result } = starte({ displayedChordpro: '' });
    act(() => result.current.openNewVersion());
    // Auch die Vorlage bekommt ihre Tonart-Zeile (#398) – hinter dem Kopfblock.
    expect(result.current.editor.text).toBe('{title: Lied}\n{key: C}');
  });
});

/**
 * #398: Der Editor öffnet in der Tonart, die auf dem BLATT steht – nicht in der, in der der Text
 * notiert ist. Alwin hat einen Abend lang zurückgerechnet, weil das vorher anders war.
 */
describe('useChartEditor – öffnet in der Tonart des Blatts (#398)', () => {
  it('verschiebt den Text von der notierten zur klingenden Tonart und setzt die {key}-Zeile', () => {
    const { result } = starte({
      displayedChordpro: '{key: G}\n[G]Herr [D]du',
      notierteTonart: 'G',
      curKey: 'D',
    });
    act(() => result.current.openEditCurrent());
    expect(result.current.editor.text).toBe('{key: D}\n[D]Herr [A]du');
  });

  it('eine b-Tonart schreibt der Start-Text mit b (G → Eb), auch den Bass', () => {
    const { result } = starte({
      displayedChordpro: '{key: G}\n[G]Herr [C/E]du [D]bist',
      notierteTonart: 'G',
      curKey: 'Eb',
    });
    act(() => result.current.openEditCurrent());
    expect(result.current.editor.text).toBe('{key: Eb}\n[Eb]Herr [Ab/C]du [Bb]bist');
  });

  it('nicht verschoben, nur anders geschrieben: kein Zeichen ändert sich, auch {key} nicht', () => {
    const text = '{key: A#}\n[A#]Herr [D#]du';
    const { result } = starte({ displayedChordpro: text, notierteTonart: 'A#', curKey: 'Bb' });
    act(() => result.current.openEditCurrent());
    expect(result.current.editor.text).toBe(text);
  });

  it('auch beim Bearbeiten einer benannten Version', () => {
    const { result } = starte({
      isOriginal: false,
      currentVersionName: 'Akustik',
      displayedChordpro: '[D]Text',
      notierteTonart: 'D',
      curKey: 'E',
    });
    act(() => result.current.openEditCurrent());
    expect(result.current.editor.text).toBe('{key: E}\n[E]Text');
  });

  it('lässt die Akkorde buchstäblich in Ruhe, wenn Blatt und Text dieselbe Tonart haben', () => {
    // Kein Umschreiben von Bb zu A# bei jemandem, der nur eine Zeile ändern will.
    const { result } = starte({
      displayedChordpro: '{key: Bb}\n[Bb]Text [Eb/G]mehr',
      notierteTonart: 'Bb',
      curKey: 'Bb',
    });
    act(() => result.current.openEditCurrent());
    expect(result.current.editor.text).toBe('{key: Bb}\n[Bb]Text [Eb/G]mehr');
  });
});

/**
 * Die auf dem Blatt gewählte Tonart geht in die NEUE Version mit (#398). Sonst zeigte die frische
 * Version die Zieltonart aus ChurchTools – der Nutzer hätte gerade in D geschrieben und sähe G.
 */
describe('useChartEditor – die gewählte Tonart geht in die neue Version mit (#398)', () => {
  it('übernimmt die Tonart, wenn sie von der Zieltonart abweicht', async () => {
    const uebernimmTonart = vi.fn();
    const { result } = starte({ curKey: 'D', notierteTonart: 'C', uebernimmTonart });
    act(() => result.current.openNewVersion());
    await act(async () => {
      await result.current.handleEditorSave('{key: D}\n[D]Neu', 'Akustik');
    });
    expect(uebernimmTonart).toHaveBeenCalledWith(12, 'D');
  });

  it('übernimmt nichts, wenn Blatt und Zieltonart gleich sind – der Standard reicht', async () => {
    const uebernimmTonart = vi.fn();
    const { result } = starte({ curKey: 'C', uebernimmTonart });
    act(() => result.current.openNewVersion());
    await act(async () => {
      await result.current.handleEditorSave('[C]Neu', 'Akustik');
    });
    expect(uebernimmTonart).not.toHaveBeenCalled();
  });

  it('„Db“ gegen „C#“ ist eine Wahl: sonst stünde „Tonart C#“ über den b-Akkorden der neuen Version', async () => {
    const uebernimmTonart = vi.fn();
    const { result } = starte({
      song: { ...song, targetKey: 'C#' },
      curKey: 'Db',
      notierteTonart: 'C',
      uebernimmTonart,
    });
    act(() => result.current.openNewVersion());
    await act(async () => {
      await result.current.handleEditorSave('{key: Db}\n[Db]Neu', 'Akustik');
    });
    expect(uebernimmTonart).toHaveBeenCalledWith(12, 'Db');
  });

  it('„Eb“ gegen „D#“ aus ChurchTools ist keine neue Tonart-Wahl', async () => {
    const uebernimmTonart = vi.fn();
    const { result } = starte({
      song: { ...song, targetKey: 'D#' },
      curKey: 'Eb',
      notierteTonart: 'C',
      uebernimmTonart,
    });
    act(() => result.current.openNewVersion());
    await act(async () => {
      await result.current.handleEditorSave('{key: Eb}\n[Eb]Neu', 'Akustik');
    });
    expect(uebernimmTonart).not.toHaveBeenCalled();
  });

  it('übernimmt beim BEARBEITEN nichts – die Version hat ihre Einstellungen schon', async () => {
    const uebernimmTonart = vi.fn();
    const { result } = starte({
      isOriginal: false,
      versionKey: 'akustik',
      curKey: 'D',
      notierteTonart: 'D',
      uebernimmTonart,
    });
    act(() => result.current.openEditCurrent());
    await act(async () => {
      await result.current.handleEditorSave('[D]Neu', 'Akustik');
    });
    expect(uebernimmTonart).not.toHaveBeenCalled();
  });
});

/**
 * Im Editor in eine andere Tonart umgeschrieben (#1235): Das Blatt zeigt danach genau diese – auch beim BEARBEITEN.
 * Vorher hielt die persönliche Tonartwahl die alte fest (Alwin: Akkorde erst nach „Transponieren“ in der neuen).
 * Gegenprobe: Regel wieder „nur bei neu“ → dieser Test rot.
 */
describe('useChartEditor – umgeschriebene Tonart geht ins Blatt (#1235)', () => {
  it('beim Bearbeiten einer Version: Text jetzt in F statt E → das Blatt übernimmt F', async () => {
    const uebernimmTonart = vi.fn();
    const { result } = starte({
      isOriginal: false,
      versionKey: 'akustik',
      curKey: 'E',
      notierteTonart: 'E',
      uebernimmTonart,
    });
    act(() => result.current.openEditCurrent());
    await act(async () => {
      await result.current.handleEditorSave('{key: F}\n[F]Neu', 'Akustik');
    });
    expect(uebernimmTonart).toHaveBeenCalledWith(12, 'F');
  });

  it('beim Anlegen zählt die Tonart des Texts, nicht die, in der der Editor aufging', async () => {
    const uebernimmTonart = vi.fn();
    const { result } = starte({ curKey: 'C', uebernimmTonart });
    act(() => result.current.openNewVersion());
    await act(async () => {
      await result.current.handleEditorSave('{key: D}\n[D]Neu', 'Akustik');
    });
    expect(uebernimmTonart).toHaveBeenCalledWith(12, 'D');
  });
});

describe('useChartEditor – Speichern', () => {
  it('legt im Modus „neu" eine Version an und wählt sie danach aus', async () => {
    const { result, args } = starte();
    act(() => result.current.openNewVersion());
    await act(async () => {
      await result.current.handleEditorSave('[G]Neu', 'Akustik');
    });
    expect(createVersion).toHaveBeenCalledWith(12, 77, 'Akustik', '[G]Neu');
    expect(updateVersion).not.toHaveBeenCalled();
    expect(args.selectVersion).toHaveBeenCalledWith(12, 'neu');
    expect(args.onReload).toHaveBeenCalled();
    expect(result.current.showEditor).toBe(false);
  });

  it('ändert im Modus „bearbeiten" die vorhandene Version', async () => {
    const { result } = starte({ isOriginal: false, versionKey: 'akustik' });
    act(() => result.current.openEditCurrent());
    await act(async () => {
      await result.current.handleEditorSave('[G]Neu', 'Akustik');
    });
    expect(updateVersion).toHaveBeenCalledWith(12, 77, 'akustik', {
      text: '[G]Neu',
      name: 'Akustik',
    });
    expect(createVersion).not.toHaveBeenCalled();
  });

  it('legt auch aus dem Modus „bearbeiten" heraus NEU an, solange das Original gewählt ist', async () => {
    const { result } = starte({ isOriginal: true });
    act(() => result.current.openEditCurrent());
    await act(async () => {
      await result.current.handleEditorSave('[G]Neu', 'Akustik');
    });
    expect(createVersion).toHaveBeenCalled();
    expect(updateVersion).not.toHaveBeenCalled();
  });

  it('lässt den Editor bei einem Fehlschlag OFFEN – sonst ist der getippte Text weg', async () => {
    createVersion.mockRejectedValue(new ApiError(502, 'ChurchTools antwortet nicht.'));
    const { result, args } = starte();
    act(() => result.current.openNewVersion());
    await act(async () => {
      await result.current.handleEditorSave('[G]Neu', 'Akustik');
    });
    expect(result.current.showEditor).toBe(true);
    expect(result.current.editorError).toBe('ChurchTools antwortet nicht.');
    expect(result.current.editorSaving).toBe(false);
    expect(args.onReload).not.toHaveBeenCalled();
  });

  it('meldet einen unbekannten Fehler verständlich statt roh', async () => {
    createVersion.mockRejectedValue(new Error('TypeError: undefined'));
    const { result } = starte();
    await act(async () => {
      await result.current.handleEditorSave('x', 'y');
    });
    expect(result.current.editorError).toBe('Speichern fehlgeschlagen.');
  });
});

describe('useChartEditor – Löschen', () => {
  it('die gezeigte Version: löschen, Editor zu, zurück zum Original', async () => {
    const { result, args } = starte({ isOriginal: false, versionKey: 'akustik' });
    act(() => result.current.setShowEditor(true));
    act(() => result.current.setLoeschVersion({ key: 'akustik', name: 'Akustik' }));
    await act(async () => {
      await result.current.handleDeleteVersion();
    });
    expect(deleteVersion).toHaveBeenCalledWith(12, 77, 'akustik');
    expect(args.selectVersion).toHaveBeenCalledWith(12, 'original');
    expect(result.current.showEditor).toBe(false);
    expect(result.current.loeschVersion).toBeNull();
    expect(args.onReload).toHaveBeenCalled();
  });

  it('eine ANDERE Version (aus der Versionsliste): gelöscht wird sie, die gezeigte bleibt gewählt', async () => {
    // 21.12.2026: Löschen direkt im „⋯“ der Liste – vorher löschte der Weg immer die gezeigte und sprang aufs Original.
    const { result, args } = starte({ isOriginal: false, versionKey: 'akustik' });
    act(() => result.current.setLoeschVersion({ key: 'live', name: 'Live' }));
    await act(async () => {
      await result.current.handleDeleteVersion();
    });
    expect(deleteVersion).toHaveBeenCalledWith(12, 77, 'live');
    expect(args.selectVersion).not.toHaveBeenCalled();
    expect(result.current.loeschVersion).toBeNull();
    expect(args.onReload).toHaveBeenCalled();
  });

  it('lässt die Rückfrage bei einem Fehlschlag stehen und meldet ihn', async () => {
    deleteVersion.mockRejectedValue(new ApiError(403, 'Keine Berechtigung.'));
    const { result, args } = starte({ isOriginal: false, versionKey: 'akustik' });
    act(() => result.current.setLoeschVersion({ key: 'akustik', name: 'Akustik' }));
    await act(async () => {
      await result.current.handleDeleteVersion();
    });
    expect(result.current.loeschVersion).toEqual({ key: 'akustik', name: 'Akustik' });
    expect(result.current.editorError).toBe('Keine Berechtigung.');
    expect(result.current.editorSaving).toBe(false);
    expect(args.selectVersion).not.toHaveBeenCalled();
  });
});

describe('useChartEditor – Rückfrage neu öffnen', () => {
  it('der Fehler vom letzten Versuch steht nicht in der nächsten Rückfrage', async () => {
    deleteVersion.mockRejectedValue(new ApiError(502, 'Fehler 502'));
    const { result } = starte({ isOriginal: true, versionKey: 'original' });
    act(() => result.current.setLoeschVersion({ key: 'live', name: 'Live' }));
    await act(async () => {
      await result.current.handleDeleteVersion();
    });
    expect(result.current.editorError).toBe('Fehler 502');
    act(() => result.current.setLoeschVersion(null));
    act(() => result.current.setLoeschVersion({ key: 'live', name: 'Live' }));
    expect(result.current.editorError).toBeNull();
  });
});

describe('useChartEditor – Umbenennen aus der Versionsliste (21.12.2026)', () => {
  it('eine andere Version: neuer Name, die gezeigte bleibt gewählt, Fenster zu', async () => {
    updateVersion.mockResolvedValue({ key: 'live2', name: 'Live 2', text: '', writtenKey: null });
    const { result, args } = starte({ isOriginal: true, versionKey: 'original' });
    act(() => result.current.setUmbenennVersion({ key: 'live', name: 'Live' }));
    let v: unknown;
    await act(async () => {
      v = await result.current.versionUmbenennen(' Live 2 ');
    });
    expect(updateVersion).toHaveBeenCalledWith(12, 77, 'live', { name: 'Live 2' });
    expect(v).toMatchObject({ name: 'Live 2' });
    expect(args.selectVersion).not.toHaveBeenCalled();
    expect(result.current.umbenennVersion).toBeNull();
    expect(args.onReload).toHaveBeenCalled();
  });

  it('die gezeigte Version: das Blatt folgt auf den neuen Schlüssel', async () => {
    updateVersion.mockResolvedValue({ key: 'live2', name: 'Live 2', text: '', writtenKey: null });
    const { result, args } = starte({ isOriginal: false, versionKey: 'live' });
    act(() => result.current.setUmbenennVersion({ key: 'live', name: 'Live' }));
    await act(async () => {
      await result.current.versionUmbenennen('Live 2');
    });
    expect(args.selectVersion).toHaveBeenCalledWith(12, 'live2');
  });

  it('ein Fehler steht im Fenster, das offen bleibt', async () => {
    updateVersion.mockRejectedValue(new Error('Es gibt bereits eine Version „Live 2".'));
    const { result, args } = starte({ isOriginal: true, versionKey: 'original' });
    act(() => result.current.setUmbenennVersion({ key: 'live', name: 'Live' }));
    let v: unknown = 'unberuehrt';
    await act(async () => {
      v = await result.current.versionUmbenennen('Live 2');
    });
    expect(v).toBeNull();
    expect(result.current.umbenennFehler).toBe('Es gibt bereits eine Version „Live 2".');
    expect(result.current.umbenennVersion).toEqual({ key: 'live', name: 'Live' });
    expect(result.current.umbenennt).toBe(false);
    expect(args.onReload).not.toHaveBeenCalled();
  });
});

/**
 * **Das Aussehen geht mit** (Alwin, 30.10.2026: nach dem Speichern im Editor „wieder zurück in die Ursprungsansicht“).
 * Gemessen wird, was `selectVersion` vorfindet – genau dann liest die Ansicht die Einstellungen der neuen Version.
 */
describe('useChartEditor – Aussehen nach dem Speichern', () => {
  beforeEach(() => localStorage.clear());

  it('neue Version aus dem Original: Schrift und Nur Text stehen schon da, wenn sie gewählt wird', async () => {
    localStorage.setItem('worship_fs_12_original', '28');
    localStorage.setItem('worship_lyrics_12_original', '1');
    let gesehen: (string | null)[] = [];
    const { result } = starte({
      selectVersion: vi.fn(() => {
        gesehen = [
          localStorage.getItem('worship_fs_12_neu'),
          localStorage.getItem('worship_lyrics_12_neu'),
        ];
      }),
    });
    act(() => result.current.openEditCurrent());
    await act(() => result.current.handleEditorSave('[C]Neu', 'Neu'));
    expect(gesehen).toEqual(['28', '1']);
  });

  it('umbenannte Version (neuer Schlüssel): auch die Tonart geht mit', async () => {
    localStorage.setItem('worship_key_12_akustik', 'D');
    localStorage.setItem('worship_cols_12_akustik', '2');
    updateVersion.mockResolvedValue({ key: 'unplugged' });
    const { result, args } = starte({
      isOriginal: false,
      versionKey: 'akustik',
      currentVersionName: 'Akustik',
    });
    act(() => result.current.openEditCurrent());
    await act(() => result.current.handleEditorSave('[D]Text', 'Unplugged'));
    expect(args.selectVersion).toHaveBeenCalledWith(12, 'unplugged');
    expect(localStorage.getItem('worship_key_12_unplugged')).toBe('D');
    expect(localStorage.getItem('worship_cols_12_unplugged')).toBe('2');
  });
});

describe('useChartEditor – Anmerkungen beim Umbenennen (30.10.2026)', () => {
  it('umbenannt (neuer Schlüssel): die Anmerkungen gehen mit – vor dem Wählen der Version', async () => {
    updateVersion.mockResolvedValue({ key: 'unplugged' });
    const reihenfolge: string[] = [];
    anmerkungenMitnehmen.mockImplementation(() => reihenfolge.push('anmerkungen'));
    const { result } = starte({
      isOriginal: false,
      versionKey: 'akustik',
      currentVersionName: 'Akustik',
      selectVersion: vi.fn(() => reihenfolge.push('wählen')),
    });
    act(() => result.current.openEditCurrent());
    await act(() => result.current.handleEditorSave('[D]Text', 'Unplugged'));
    expect(anmerkungenMitnehmen).toHaveBeenCalledWith(12, 'akustik', 'unplugged');
    expect(reihenfolge).toEqual(['anmerkungen', 'wählen']);
  });

  it('neue Version aus dem Original: keine Anmerkungen – ihr Text ist ein anderer', async () => {
    const { result } = starte();
    act(() => result.current.openEditCurrent());
    await act(() => result.current.handleEditorSave('[C]Neu', 'Neu'));
    expect(anmerkungenMitnehmen).not.toHaveBeenCalled();
  });
});

/**
 * #1216: Den Ablauf am Original ändern legt eine neue Version mit DEMSELBEN Text an (nur die Flow-Zeile anders, nicht
 * transponiert). Dann gehören auch Tonart und Abschnitts-Transponierung mit – sonst öffnete die neue Version in der
 * ChurchTools-Tonart statt der gewählten. Der Editor (neuer Text in der gewählten Tonart) bleibt wie er war.
 */
describe('versionSchreiben – gleicher Text (#1216)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('worship_key_12_original', 'D');
    localStorage.setItem('worship_secshift_12_original', '{"1":2}');
    localStorage.setItem('worship_fs_12_original', '28');
  });

  it('Ablauf am Original: Tonart, Abschnitte und Aussehen gehen mit', async () => {
    const { result, args } = starte();
    await act(() =>
      result.current.versionSchreiben('{flow: A}\n[C]x', 'Gottesdienst', true, {
        gleicherText: true,
      }),
    );
    expect(createVersion).toHaveBeenCalledWith(12, 77, 'Gottesdienst', '{flow: A}\n[C]x');
    expect(localStorage.getItem('worship_key_12_neu')).toBe('D');
    expect(localStorage.getItem('worship_secshift_12_neu')).toBe('{"1":2}');
    expect(localStorage.getItem('worship_fs_12_neu')).toBe('28');
    expect(args.selectVersion).toHaveBeenCalledWith(12, 'neu');
  });

  it('ohne „gleicher Text“ (Editor) bleibt es bei Aussehen und Spielhilfen', async () => {
    const { result } = starte();
    await act(() => result.current.versionSchreiben('[D]x', 'Neu', true));
    expect(localStorage.getItem('worship_key_12_neu')).toBeNull();
    expect(localStorage.getItem('worship_secshift_12_neu')).toBeNull();
    expect(localStorage.getItem('worship_fs_12_neu')).toBe('28');
  });
});

describe('useChartEditor – Notizen festmachen vor dem Überschreiben (OSN)', () => {
  const eigene = {
    ...song,
    chordpro: '',
    versions: [{ key: 'akustik', name: 'Akustik', text: '[C]alt' }],
  };

  it('eigene Version mit neuem Text: erst festmachen, dann schreiben', async () => {
    const vorUeberschreiben = vi.fn(() => expect(updateVersion).not.toHaveBeenCalled());
    const { result } = starte({
      song: eigene as unknown as SetlistSong,
      versionKey: 'akustik',
      isOriginal: false,
      vorUeberschreiben,
    });
    await act(() => result.current.versionSchreiben('[C]neu', 'Akustik', false).then(() => {}));
    expect(vorUeberschreiben).toHaveBeenCalledTimes(1);
    expect(updateVersion).toHaveBeenCalledTimes(1);
  });

  it('gleicher Text oder neue Version: nicht', async () => {
    const vorUeberschreiben = vi.fn();
    const { result } = starte({
      song: eigene as unknown as SetlistSong,
      versionKey: 'akustik',
      isOriginal: false,
      vorUeberschreiben,
    });
    await act(() => result.current.versionSchreiben('[C]alt', 'Anders', false).then(() => {}));
    await act(() => result.current.versionSchreiben('[C]neu', 'Zweite', true).then(() => {}));
    expect(vorUeberschreiben).not.toHaveBeenCalled();
  });
});

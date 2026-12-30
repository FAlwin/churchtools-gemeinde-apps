// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { SetlistSong } from '@shared/types/index';
import { DEFAULT_SETTINGS, type SongSettings } from '../utils/chartSettings';

/**
 * #314: „Notizen von …" (#124) war ungetestet – und es ist die einzige Stelle der App, die **fremde
 * Daten in die eigenen schreibt**. Vier Regeln zählen:
 *
 *  - **Ansehen gilt PRO LIED.** Nur für das angesehene Lied gelten die Einstellungen der anderen
 *    Person; nur so sitzen ihre Anmerkungen an den richtigen Stellen. Griffe das auf den ganzen
 *    Ablauf durch, sähe man plötzlich überall fremde Spalten und Schriftgrößen.
 *  - **„Ersetzen" räumt auch auf.** Hat die andere Person auf einer Seite NICHTS, muss die eigene
 *    Anmerkung dort weg – sonst bliebe nach dem „Ersetzen" ein Rest von einem selbst stehen.
 *  - **„Zusammenführen" vergibt neue Text-IDs.** Sonst kollidieren fremde und eigene Textobjekte.
 *  - **Tonart und Kapo bleiben persönlich**, Version/Spalten/Schrift werden übernommen.
 */
const getSharers = vi.fn();
const getSettingsOf = vi.fn();
const getAnnotationsOf = vi.fn();
const schreibeViewMirror = vi.fn();
const clearViewMirror = vi.fn();
const VIEW_NS = 'worship_teamview_';
vi.mock('../services/teamNotes', () => ({
  VIEW_NS: 'worship_teamview_',
  getSharers: (...a: unknown[]) => getSharers(...a),
  getSettingsOf: (...a: unknown[]) => getSettingsOf(...a),
  getAnnotationsOf: (...a: unknown[]) => getAnnotationsOf(...a),
  schreibeViewMirror: (...a: unknown[]) => schreibeViewMirror(...a),
  clearViewMirror: () => clearViewMirror(),
}));
// Der Import kopiert seit 21.12.2026 über `anmerkungenKopieren` – der echte Dienst, das Netz ist abgeklemmt
// (`fetch` im `beforeEach`).
vi.mock('../services/userSettings', () => ({ pushSetting: vi.fn() }));
const mergeStrokes = vi.fn();
vi.mock('../utils/strokes', () => ({
  mergeStrokes: (...a: unknown[]) => mergeStrokes(...a),
  stricheEinpassen: vi.fn(),
}));

const insBlatt = vi.hoisted(() => ({ fn: vi.fn(), roh: vi.fn() }));
vi.mock('../utils/insBlatt', () => ({
  insBlattUmsetzen: (...a: unknown[]) => insBlatt.fn(...a) as unknown,
  insBlattRoh: (...a: unknown[]) => insBlatt.roh(...a) as unknown,
}));

const { useTeamNotesImport } = await import('./useTeamNotesImport');

const songs = [
  { id: 12, title: 'Lied A', versions: [], documents: [] },
  { id: 34, title: 'Lied B', versions: [], documents: [] },
] as unknown as SetlistSong[];

const eigene: Record<number, SongSettings> = {
  12: { ...DEFAULT_SETTINGS, cols: 1, fontSize: 20 },
  34: { ...DEFAULT_SETTINGS, cols: 1, fontSize: 20 },
};

function starte() {
  const args = {
    songs,
    settings: eigene,
    reloadSettings: vi.fn(),
    setSyncTick: vi.fn(),
    setDrawMode: vi.fn(),
    showToast: vi.fn(),
  };
  return { ...renderHook(() => useTeamNotesImport(args)), args };
}

/** Person auswählen und eine ihrer Ebenen ansehen (der übliche Weg über den Wähler). */
async function anseheStufe(
  result: { current: ReturnType<typeof useTeamNotesImport> },
  songId = 12,
  versionKey = 'original',
  lyr = false,
  arrangementId: number | null = null,
) {
  await act(async () => {
    await result.current.openPersonLevels({ id: 5, name: 'Anna' }, songId);
  });
  act(() => result.current.viewLevel(songId, versionKey, lyr, arrangementId));
}

beforeEach(() => {
  localStorage.clear();
  getSharers.mockResolvedValue([]);
  getSettingsOf.mockResolvedValue({});
  getAnnotationsOf.mockResolvedValue({});
  mergeStrokes.mockResolvedValue('data:vereint');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 200 })));
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('useTeamNotesImport – effSettings gelten PRO LIED', () => {
  it('reicht ohne Ansehen die eigenen Einstellungen unverändert durch', () => {
    const { result } = starte();
    expect(result.current.effSettings).toBe(eigene);
  });

  it('übernimmt beim Ansehen ihre Ansicht fürs angesehene Lied, das andere bleibt unangetastet', async () => {
    getSettingsOf.mockResolvedValue({
      worship_cols_12_original: '2',
      worship_fs_12_original: '30',
    });
    const { result } = starte();
    await anseheStufe(result);

    expect(result.current.effSettings[12].cols).toBe(2);
    expect(result.current.effSettings[12].fontSize).toBe(30);
    // Ehrlich: Dass Lied 34 unberührt bleibt, folgt schon daraus, dass `viewSettings` nur das
    // angesehene Lied enthält – die zusätzliche Prüfung auf `viewing.songId` im Hook lässt sich
    // von hier aus NICHT festhalten (siehe Kommentar dort). Der Wert bleibt trotzdem: Er hält fest,
    // dass sich das Ansehen nicht auf den ganzen Ablauf auswirkt.
    expect(result.current.effSettings[34]).toBe(eigene[34]);
  });

  it('endet beim Aufhören und gibt die eigenen Einstellungen zurück', async () => {
    getSettingsOf.mockResolvedValue({ worship_cols_12_original: '2' });
    const { result } = starte();
    await anseheStufe(result);
    act(() => result.current.stopViewing());

    expect(result.current.viewing).toBeNull();
    expect(result.current.effSettings).toBe(eigene);
    expect(clearViewMirror).toHaveBeenCalled();
  });
});

describe('useTeamNotesImport – Wähler', () => {
  it('bleibt bei den Personen stehen, wenn die Daten nicht geladen werden konnten', async () => {
    getAnnotationsOf.mockRejectedValue(new Error('offline'));
    const { result } = starte();
    await act(async () => {
      await result.current.openPersonLevels({ id: 5, name: 'Anna' }, 12);
    });
    expect(result.current.pickerPerson).toBeNull();
  });

  it('schaltet beim Ansehen den Zeichenmodus ab – ein Strich ginge in die falsche Ebene', async () => {
    const { result, args } = starte();
    await anseheStufe(result);
    expect(args.setDrawMode).toHaveBeenCalledWith(false);
    expect(result.current.showSharers).toBe(false);
  });

  it('räumt den Ansichts-Spiegel beim Verlassen der Chart-Ansicht', () => {
    const { unmount } = starte();
    clearViewMirror.mockClear();
    unmount();
    expect(clearViewMirror).toHaveBeenCalled();
  });
});

describe('useTeamNotesImport – Übernehmen', () => {
  /** Eine fremde Ebene im Spiegel anlegen: Striche und/oder Textobjekte je Seite. */
  function fremdeEbene(seiten: Record<number, { striche?: string; texte?: unknown[] }>) {
    for (const [seite, inhalt] of Object.entries(seiten)) {
      const base = `song12_voriginal_${seite}`;
      if (inhalt.striche) localStorage.setItem(VIEW_NS + base, inhalt.striche);
      if (inhalt.texte)
        localStorage.setItem(`${VIEW_NS + base}_text`, JSON.stringify(inhalt.texte));
    }
  }

  it('„Ersetzen" schreibt ihre Striche in die eigenen Schlüssel', async () => {
    fremdeEbene({ 0: { striche: 'data:ihre' } });
    const { result } = starte();
    await anseheStufe(result);
    await act(async () => {
      await result.current.importFrom('replace');
    });
    expect(localStorage.getItem('worship_docdraw_song12_voriginal_0')).toBe('data:ihre');
  });

  it('„Ersetzen" ENTFERNT eigene Anmerkungen auf Seiten, auf denen sie nichts hat', async () => {
    // Sie hat nur auf Seite 0 etwas – Seite 1 gehört trotzdem zur Ebene (über ihren Text).
    fremdeEbene({ 0: { striche: 'data:ihre' }, 1: { texte: [] } });
    localStorage.setItem('worship_docdraw_song12_voriginal_1', 'data:meine');
    const { result } = starte();
    await anseheStufe(result);
    await act(async () => {
      await result.current.importFrom('replace');
    });
    expect(localStorage.getItem('worship_docdraw_song12_voriginal_1')).toBeNull();
  });

  it('„Zusammenführen" legt ihre Striche über die eigenen', async () => {
    fremdeEbene({ 0: { striche: 'data:ihre' } });
    localStorage.setItem('worship_docdraw_song12_voriginal_0', 'data:meine');
    const { result } = starte();
    await anseheStufe(result);
    await act(async () => {
      await result.current.importFrom('merge');
    });
    expect(mergeStrokes).toHaveBeenCalledWith('data:meine', 'data:ihre');
    expect(localStorage.getItem('worship_docdraw_song12_voriginal_0')).toBe('data:vereint');
  });

  it('„Zusammenführen" vergibt fremden Textobjekten NEUE IDs', async () => {
    fremdeEbene({ 0: { texte: [{ id: 1, t: 'ihrer' }] } });
    localStorage.setItem(
      'worship_docdraw_song12_voriginal_0_text',
      JSON.stringify([{ id: 1, t: 'meiner' }]),
    );
    const { result } = starte();
    await anseheStufe(result);
    await act(async () => {
      await result.current.importFrom('merge');
    });

    const texte = JSON.parse(
      localStorage.getItem('worship_docdraw_song12_voriginal_0_text') ?? '[]',
    ) as { id: number; t: string }[];
    expect(texte).toHaveLength(2);
    expect(new Set(texte.map((t) => t.id)).size).toBe(2); // keine Kollision
    expect(texte.map((t) => t.t)).toEqual(['meiner', 'ihrer']);
  });

  it('übernimmt ihre Ansicht, lässt Tonart und Kapo aber persönlich', async () => {
    getSettingsOf.mockResolvedValue({
      worship_cols_12_original: '2',
      worship_fs_12_original: '30',
      worship_key_12_original: 'F#',
      worship_capo_12_original: '4',
    });
    fremdeEbene({ 0: { striche: 'data:ihre' } });
    const { result, args } = starte();
    await anseheStufe(result);
    await act(async () => {
      await result.current.importFrom('replace');
    });

    expect(localStorage.getItem('worship_cols_12_original')).toBe('2');
    expect(localStorage.getItem('worship_fs_12_original')).toBe('30');
    expect(localStorage.getItem('worship_key_12_original')).toBeNull();
    expect(localStorage.getItem('worship_capo_12_original')).toBeNull();
    expect(args.reloadSettings).toHaveBeenCalled();
    // Die Meldung benennt die Ebene mit denselben Wörtern wie Auswahl und Streifen (über
    // `beschreibeEbene`). Vorher stand hier eine dritte, eigene Formulierung.
    expect(args.showToast).toHaveBeenCalledWith(
      expect.stringContaining('Übernommen – Version: Original · Anzeige: Akkorde & Text.'),
    );
  });

  it('tut nichts, wenn die angesehene Ebene gar keine Anmerkungen enthält', async () => {
    const { result, args } = starte();
    await anseheStufe(result);
    await act(async () => {
      await result.current.importFrom('replace');
    });
    expect(args.showToast).not.toHaveBeenCalled();
    expect(result.current.viewing).not.toBeNull(); // Ansicht bleibt stehen
  });
});

describe('useTeamNotesImport – Notizen MIT Arrangement (#320, 3c)', () => {
  it('übernimmt die Striche eines Kollegen, dessen Ebene ein Arrangement trägt', async () => {
    // Der gemeldete Fehler: Man konnte die Notizen auswählen, sah aber nichts – und
    // „Zusammenführen"/„Ersetzen" tat ebenfalls nichts. Ursache war eine VIERTE, von Hand
    // zusammengesetzte Schreibweise des Schlüssels, die einzige ohne Arrangement. Gelesen wurde
    // unter einem Schlüssel, den es beim Kollegen nicht gab.
    const seiner = `${VIEW_NS}song12_a45_voriginal_0`;
    localStorage.setItem(seiner, 'SEINE-STRICHE');

    const { result } = starte();
    await anseheStufe(result, 12, 'original', false, 45);
    await act(async () => {
      await result.current.importFrom('replace');
    });

    // Unter dem EIGENEN Schlüssel – und der trägt sein Arrangement, sonst wäre nichts zu sehen.
    expect(localStorage.getItem(`worship_docdraw_song12_a45_voriginal_0`)).toBe('SEINE-STRICHE');
  });

  it('lässt Bestandsnotizen ohne Arrangement weiter funktionieren', async () => {
    localStorage.setItem(`${VIEW_NS}song12_voriginal_0`, 'ALTBESTAND');
    const { result } = starte();
    await anseheStufe(result, 12, 'original', false, null);
    await act(async () => {
      await result.current.importFrom('replace');
    });
    expect(localStorage.getItem(`worship_docdraw_song12_voriginal_0`)).toBe('ALTBESTAND');
  });
});

/**
 * Der Umschalter in der Leiste (11.08.2026, von Alwin gewünscht): ein anderes Arrangement / eine
 * andere Version DERSELBEN Person, ohne den Umweg über die Personenauswahl.
 */
describe('useTeamNotesImport – Ebene wechseln, ohne die Person neu zu wählen', () => {
  it('öffnet den Wähler direkt bei der angesehenen Person', async () => {
    const { result } = starte();
    await anseheStufe(result, 12, 'original', false, 45);
    act(() => result.current.openLevels());

    // Stufe 2, nicht Stufe 1: Wer nur das Arrangement wechseln will, soll die Person nicht
    // noch einmal antippen müssen.
    expect(result.current.pickerPerson).toEqual({ id: 5, name: 'Anna' });
    expect(result.current.showSharers).toBe(true);
  });

  it('lädt dabei NICHTS nach', async () => {
    // Spiegel und Roh-Einstellungen liegen seit `openPersonLevels` bereit. Ein erneuter Abruf wäre
    // eine Anfrage gegen ChurchTools ohne Anlass – genau daran ist die App in #300 in ein
    // Rate-Limit gelaufen.
    const { result } = starte();
    await anseheStufe(result, 12, 'original', false, 45);
    getAnnotationsOf.mockClear();
    getSettingsOf.mockClear();
    getSharers.mockClear();

    act(() => result.current.openLevels());

    expect(getAnnotationsOf).not.toHaveBeenCalled();
    expect(getSettingsOf).not.toHaveBeenCalled();
    expect(getSharers).not.toHaveBeenCalled();
  });

  it('tut nichts, wenn gar nichts angesehen wird', () => {
    // Sonst öffnete sich ein leerer Wähler ohne Person – eine Sackgasse.
    const { result } = starte();
    act(() => result.current.openLevels());
    expect(result.current.showSharers).toBe(false);
    expect(result.current.pickerPerson).toBeNull();
  });
});

describe('useTeamNotesImport – im eigenen Layout (OSN N7d-2)', () => {
  const mitArr = songs.map((x) => ({ ...x, arrangementId: 45 })) as unknown as SetlistSong[];
  const FREMD = `${VIEW_NS}song12_a45_voriginal_`;
  const EIGEN = 'worship_docdraw_song12_a45_voriginal_';
  const ZIEL = {
    versionKey: 'original',
    lyr: false,
    arrangementId: 45,
    seiten: [EIGEN + '0'],
    satz: { seiten: 1 } as never,
    lage: 'L',
    praefix: EIGEN,
  };
  const umgesetzt = (umzug: unknown = null) => ({
    uebrig: [],
    umgesetzt: {
      striche: new Map([[EIGEN + '0', 'data:umgesetzt']]),
      inSatz: { satz: { stuecke: [], seiten: 1 } as never, lage: 'L' },
      eigene: () => null,
      praefix: EIGEN,
      umzug,
      blatt: [EIGEN + '0'],
      verankerteMit: true,
    },
  });

  function starteMitArr() {
    const args = {
      songs: mitArr,
      settings: eigene,
      reloadSettings: vi.fn(),
      setSyncTick: vi.fn(),
      setDrawMode: vi.fn(),
      showToast: vi.fn(),
    };
    return { ...renderHook(() => useTeamNotesImport(args)), args };
  }

  beforeEach(() => {
    getSettingsOf.mockResolvedValue({ worship_cols_12_original: '2' });
    insBlatt.fn.mockResolvedValue(umgesetzt());
  });

  it('alles verankert: eigene Ansicht, nur Version und Darstellung ihre', async () => {
    localStorage.setItem(
      `${FREMD}0_text`,
      JSON.stringify([{ id: 1, text: 'x', anker: { teil: 0 } }]),
    );
    const { result } = starteMitArr();
    await anseheStufe(result, 12, 'original', true, 45);
    expect(result.current.viewing?.eigenesLayout).toBe(true);
    expect(result.current.effSettings[12]).toMatchObject({
      cols: 1,
      versionKey: 'original',
      lyricsOnly: true,
    });
  });

  it('ein Strich ohne Lage: ihre Ansicht wie bisher', async () => {
    localStorage.setItem(`${FREMD}0`, 'data:alt');
    const { result } = starteMitArr();
    await anseheStufe(result, 12, 'original', false, 45);
    expect(result.current.viewing?.eigenesLayout).toBe(false);
    expect(result.current.effSettings[12].cols).toBe(2);
  });

  it('scheitert das Umrechnen: zurück in ihre Ansicht', async () => {
    const { result } = starteMitArr();
    await anseheStufe(result, 12, 'original', false, 45);
    expect(result.current.effSettings[12].cols).toBe(1);
    act(() => result.current.inIhrLayout());
    expect(result.current.viewing?.eigenesLayout).toBe(false);
    expect(result.current.effSettings[12].cols).toBe(2);
  });

  it('Übernehmen: am Teil ins Blatt, Texte mit Anker, die eigene Ansicht bleibt', async () => {
    localStorage.setItem(
      `${FREMD}0_text`,
      JSON.stringify([{ id: 1, text: 'x', anker: { teil: 0 } }]),
    );
    const { result, args } = starteMitArr();
    await anseheStufe(result, 12, 'original', false, 45);
    await act(async () => {
      await result.current.importFrom('replace', { ziel: ZIEL, breite: 800 });
    });
    expect(insBlatt.fn).toHaveBeenCalledWith(FREMD, ZIEL, 800, true);
    expect(localStorage.getItem(EIGEN + '0')).toBe('data:umgesetzt');
    expect(JSON.parse(localStorage.getItem(`${EIGEN}0_text`)!)).toMatchObject([
      { text: 'x', anker: { teil: 0 } },
    ]);
    expect(localStorage.getItem('worship_cols_12_original')).toBeNull();
    expect(localStorage.getItem('worship_lyrics_12_original')).toBe('0');
    expect(result.current.viewing).toBeNull();
    expect(args.showToast).toHaveBeenCalledWith('Übernommen – an ihren Stellen im Text.');
  });

  it('scheitert das Speichern: nichts umgestellt, das Ansehen bleibt', async () => {
    insBlatt.fn.mockResolvedValue(umgesetzt([{ key: EIGEN + '1', bild: 'data:x', lage: null }]));
    const echt = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k, v) {
      if (k === EIGEN + '1') throw new Error('voll');
      echt.call(this, k, v);
    });
    const { result, args } = starteMitArr();
    await anseheStufe(result, 12, 'original', false, 45);
    await act(async () => {
      await result.current.importFrom('replace', { ziel: ZIEL, breite: 800 });
    });
    expect(args.showToast).toHaveBeenCalledWith(
      'Speichern hat nicht geklappt – nichts übernommen.',
    );
    expect(localStorage.getItem('worship_lyrics_12_original')).toBeNull();
    expect(result.current.viewing).not.toBeNull();
  });

  it('passt das Blatt nicht (andere Version gezeigt): der Weg wie bisher, mit ihrer Ansicht', async () => {
    localStorage.setItem(
      `${FREMD}0_text`,
      JSON.stringify([{ id: 1, text: 'x', anker: { teil: 0 } }]),
    );
    const { result } = starteMitArr();
    await anseheStufe(result, 12, 'original', false, 45);
    await act(async () => {
      await result.current.importFrom('replace', {
        ziel: { ...ZIEL, versionKey: 'andere' },
        breite: 800,
      });
    });
    expect(insBlatt.fn).not.toHaveBeenCalled();
    expect(localStorage.getItem('worship_cols_12_original')).toBe('2');
  });

  it('ihr Layout, Blatt passt: über insBlattRoh mit der Lage des Blatts – und ihre Ansicht wie bisher', async () => {
    localStorage.setItem(`${FREMD}0`, 'data:alt');
    insBlatt.roh.mockResolvedValue(umgesetzt());
    const { result } = starteMitArr();
    await anseheStufe(result, 12, 'original', false, 45);
    await act(async () => {
      await result.current.importFrom('merge', { ziel: ZIEL, breite: 800 });
    });
    expect(insBlatt.roh).toHaveBeenCalledWith(FREMD, ZIEL, 800);
    expect(insBlatt.fn).not.toHaveBeenCalled();
    // Zusammengeführt wird mit ihrem Bild aus `insBlattRoh`.
    expect(mergeStrokes.mock.calls.flat()).toContain('data:umgesetzt');
    expect(localStorage.getItem(EIGEN + '0')).toBe('data:vereint');
    expect(localStorage.getItem('worship_doclage_song12_a45_voriginal_0')).not.toBeNull();
    expect(localStorage.getItem('worship_cols_12_original')).toBe('2');
  });

  it('ihr Layout, Speichern scheitert: keine Einstellung umgestellt', async () => {
    localStorage.setItem(`${FREMD}0`, 'data:alt');
    insBlatt.roh.mockResolvedValue(umgesetzt([{ key: EIGEN + '1', bild: 'data:x', lage: null }]));
    const echt = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k, v) {
      if (k === EIGEN + '1') throw new Error('voll');
      echt.call(this, k, v);
    });
    const { result, args } = starteMitArr();
    await anseheStufe(result, 12, 'original', false, 45);
    await act(async () => {
      await result.current.importFrom('merge', { ziel: ZIEL, breite: 800 });
    });
    expect(args.showToast).toHaveBeenCalledWith(
      'Speichern hat nicht geklappt – nichts übernommen.',
    );
    expect(localStorage.getItem('worship_cols_12_original')).toBeNull();
    expect(result.current.viewing).not.toBeNull();
  });
});

describe('useTeamNotesImport – Laden und Fehler der Liste', () => {
  const ANNA = { id: 5, name: 'Anna', songs: [12] };
  /** Ein Versprechen, das der Test selbst einlöst. */
  function offen<T>() {
    let ja!: (wert: T) => void;
    let nein!: (grund: unknown) => void;
    const versprechen = new Promise<T>((a, b) => {
      ja = a;
      nein = b;
    });
    return { versprechen, ja, nein };
  }

  it('ist „laedt“, bis die erste Liste da ist', async () => {
    const erste = offen<unknown[]>();
    getSharers.mockReturnValueOnce(erste.versprechen);
    const { result } = starte();
    act(() => result.current.openSharers());
    expect(result.current.sharersStand).toBe('laedt');
    await act(async () => erste.ja([ANNA]));
    expect(result.current.sharersStand).toBe('da');
  });

  it('meldet den Fehler, behält die Liste und erholt sich beim nächsten Versuch', async () => {
    getSharers.mockResolvedValueOnce([ANNA]);
    const { result } = starte();
    await act(async () => result.current.openSharers());

    getSharers.mockRejectedValueOnce(new Error('offline'));
    await act(async () => result.current.refreshSharers());
    expect(result.current.sharersStand).toBe('fehler');
    expect(result.current.sharers).toEqual([ANNA]);

    const neu = offen<unknown[]>();
    getSharers.mockReturnValueOnce(neu.versprechen);
    act(() => result.current.refreshSharers());
    // Beim Auffrischen verschwindet der Fehler, die Liste bleibt.
    expect(result.current.sharersStand).toBe('da');
    expect(result.current.sharers).toEqual([ANNA]);
    await act(async () => neu.ja([]));
    expect(result.current.sharers).toEqual([]);
  });

  it('eine überholte Antwort der Liste stellt nichts mehr um', async () => {
    const alt = offen<unknown[]>();
    getSharers.mockReturnValueOnce(alt.versprechen).mockResolvedValueOnce([ANNA]);
    const { result } = starte();
    await act(async () => {
      result.current.refreshSharers();
      result.current.refreshSharers();
    });
    await act(async () => alt.nein(new Error('spät')));
    expect(result.current.sharersStand).toBe('da');
    expect(result.current.sharers).toEqual([ANNA]);
  });
});

describe('useTeamNotesImport – Laden und Fehler einer Person', () => {
  const ANNA = { id: 5, name: 'Anna' };
  const BEN = { id: 6, name: 'Ben' };
  /** Der Netz-Ersatz: lädt, bis der Test `fertig` ruft. */
  function netz() {
    const fertig: Record<number, () => void> = {};
    getAnnotationsOf.mockImplementation(async (id: number) => {
      await new Promise<void>((ja) => (fertig[id] = ja));
      return {};
    });
    return { fertig };
  }
  type Hook = { current: ReturnType<typeof useTeamNotesImport> };
  function tippe(result: Hook, person: { id: number; name: string }) {
    let lauf!: Promise<void>;
    act(() => {
      lauf = result.current.openPersonLevels(person, 12);
    });
    return lauf;
  }
  const loese = (ja: () => void, lauf: Promise<void>) =>
    act(async () => {
      ja();
      await lauf;
    });

  it('merkt die ladende Person; doppeltes Antippen startet keinen zweiten Abruf', async () => {
    const s = netz();
    const { result } = starte();
    const lauf = tippe(result, ANNA);
    await tippe(result, ANNA);
    expect(result.current.laedtPerson).toBe(5);
    expect(getAnnotationsOf).toHaveBeenCalledTimes(1);
    await loese(s.fertig[5], lauf);
    expect(result.current.laedtPerson).toBeNull();
    expect(result.current.pickerPerson).toMatchObject(ANNA);
    // Geschrieben wird erst bei der Wahl einer Ebene.
    expect(schreibeViewMirror).not.toHaveBeenCalled();
  });

  it('eine andere Person überholt: die späte Antwort schreibt und stellt nichts um', async () => {
    const s = netz();
    const { result } = starte();
    const anna = tippe(result, ANNA);
    const ben = tippe(result, BEN);
    await loese(s.fertig[6], ben);
    await loese(s.fertig[5], anna);
    expect(result.current.pickerPerson).toMatchObject(BEN);
  });

  it('solange die neuere lädt, räumt die ältere ihre Ladeanzeige nicht weg', async () => {
    const s = netz();
    const { result } = starte();
    const anna = tippe(result, ANNA);
    void tippe(result, BEN);
    await loese(s.fertig[5], anna);
    expect(result.current.laedtPerson).toBe(6);
    expect(result.current.pickerPerson).toBeNull();
  });

  it('Fenster geschlossen: die Antwort stellt nichts mehr um', async () => {
    const s = netz();
    const { result } = starte();
    act(() => result.current.openSharers());
    const lauf = tippe(result, ANNA);
    act(() => result.current.setShowSharers(false));
    expect(result.current.laedtPerson).toBeNull();
    await loese(s.fertig[5], lauf);
    expect(result.current.pickerPerson).toBeNull();
    expect(schreibeViewMirror).not.toHaveBeenCalled();
  });

  it('Blatt verlassen: die Antwort füllt den Spiegel nicht', async () => {
    const s = netz();
    const { result, unmount } = starte();
    const lauf = tippe(result, ANNA);
    unmount();
    s.fertig[5]();
    await lauf;
    expect(schreibeViewMirror).not.toHaveBeenCalled();
  });

  it('gescheitert: nennt die Person; der nächste Versuch räumt den Satz weg', async () => {
    getAnnotationsOf.mockRejectedValueOnce(new Error('offline'));
    const { result } = starte();
    await act(async () => result.current.openPersonLevels(ANNA, 12));
    expect(result.current.personFehler).toEqual(ANNA);
    expect(result.current.laedtPerson).toBeNull();
    expect(clearViewMirror).not.toHaveBeenCalled();
    await act(async () => result.current.openPersonLevels(ANNA, 12));
    expect(result.current.personFehler).toBeNull();
    expect(result.current.pickerPerson).toMatchObject(ANNA);
  });

  it('scheitern nur die Einstellungen, steht der Fehler da und nichts wird gespiegelt', async () => {
    const s = netz();
    getSettingsOf.mockRejectedValueOnce(new Error('offline'));
    const { result } = starte();
    const lauf = tippe(result, ANNA);
    await loese(s.fertig[5], lauf);
    expect(result.current.personFehler).toEqual(ANNA);
    expect(schreibeViewMirror).not.toHaveBeenCalled();
  });

  it('eine überholte gescheiterte Anfrage zeigt keinen Fehler', async () => {
    const s = netz();
    getSettingsOf.mockRejectedValueOnce(new Error('offline'));
    const { result } = starte();
    const anna = tippe(result, ANNA);
    const ben = tippe(result, BEN);
    await loese(s.fertig[5], anna);
    expect(result.current.personFehler).toBeNull();
    await loese(s.fertig[6], ben);
    expect(result.current.pickerPerson).toMatchObject(BEN);
  });
});

describe('useTeamNotesImport – unlesbare Ablagen', () => {
  it('sind keine Personen zum Antippen, nur Anlass für den Hinweis zu ihren Liedern', async () => {
    getSharers.mockResolvedValueOnce([
      { id: 5, name: 'Anna', songs: [12] },
      { id: 6, name: '', songs: [], unlesbar: [34] },
    ]);
    const { result } = starte();
    await act(async () => result.current.refreshSharers());
    expect(result.current.sharers).toEqual([{ id: 5, name: 'Anna', songs: [12] }]);
    expect([...result.current.unlesbareLieder]).toEqual([34]);
  });
});

// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { SongSelectTreffer } from '@shared/types/index';

/**
 * Der Ablauf „Lied anlegen" (#322, Schritt 10b) – geprüft wird das, was man nicht sieht.
 *
 * Drei Regeln, jede für sich:
 *  1. **Ein Fehlschlag beim Notenblatt macht das Lied nicht ungültig.** Es existiert in ChurchTools;
 *     wer hier „fehlgeschlagen" meldete, würde zum zweiten Versuch einladen – und ein zweites Lied
 *     anlegen.
 *  2. **Ein misslungener Ablauf-Eintrag wird benannt.** Sonst sucht jemand das Lied im Ablauf umsonst.
 *  3. **Nach einem `502` ist der Zustand ungewiss.** `schreibe()` meldet 502 sowohl für „ChurchTools
 *     hat abgelehnt" (nichts entstanden) als auch für „Lied da, aber kein Arrangement". Deshalb darf
 *     der Knopf nicht einfach „Erneut versuchen" heißen.
 */
const liedAnlegen = vi.fn();
const notenblattAusSongSelect = vi.fn();
const songSelectLied = vi.fn();
const notenblattSpeichern = vi.fn();
const notenblattLesen = vi.fn();
// Der Liedzugriff der App (LW1b-2): Hier eine Attrappe – was die Musik-App konkret anbindet (ChurchTools-Aufrufe,
// „502 heißt ungewiss"), prüft `client/src/hooks/musikLiedZugriff.test.ts`.
class ChurchToolsFehler extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
const nachAenderung = vi.fn();
const zugriff = {
  liedAnlegen: (...a: unknown[]) => liedAnlegen(...a),
  notenblattAusSongSelect: (...a: unknown[]) => notenblattAusSongSelect(...a),
  songSelectLied: (...a: unknown[]) => songSelectLied(...a),
  notenblattSpeichern: (...a: unknown[]) => notenblattSpeichern(...a),
  notenblattLesen: (...a: unknown[]) => notenblattLesen(...a),
  anlegenUngewiss: (e: unknown) => e instanceof ChurchToolsFehler && e.status === 502,
  nachAenderung,
} as unknown as import('./liedZugriff').LiedZugriff;
const { LiedZugriffKontext } = await import('./liedZugriff');
const { useNeuesLied } = await import('./useNeuesLied');
const { LEERES_FORMULAR } = await import('./liedFormular');

const TREFFER: SongSelectTreffer = {
  songNumber: 5841527,
  title: 'Treu',
  authors: ['Autor A'],
  defaultKey: 'E',
  hasLyrics: true,
  hasChordPro: true,
  hasChordSheet: true,
};

const FORMULAR = { ...LEERES_FORMULAR, name: 'Treu', categoryId: 0, ccli: '5841527', key: 'E' };

function starte(opts: { canUseCcli?: boolean } = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => useNeuesLied({ canUseCcli: opts.canUseCcli ?? true }), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={qc}>
        <LiedZugriffKontext.Provider value={zugriff}>{children}</LiedZugriffKontext.Provider>
      </QueryClientProvider>
    ),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  liedAnlegen.mockResolvedValue({ songId: 77, arrangementId: 500 });
  notenblattAusSongSelect.mockResolvedValue([]);
  notenblattSpeichern.mockResolvedValue([]);
  notenblattLesen.mockResolvedValue('{title: Treu}\n[E]Aus SongSelect');
});

describe('useNeuesLied – der gute Fall', () => {
  it('legt an, holt das Notenblatt und meldet keine Einschränkung', async () => {
    const { result } = starte();
    await result.current.anlegen(FORMULAR, 0, TREFFER);

    await waitFor(() => expect(result.current.ergebnis).not.toBeNull());
    expect(liedAnlegen).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Treu', categoryId: 0, ccli: '5841527' }),
    );
    expect(notenblattAusSongSelect).toHaveBeenCalledWith(77, 500, 5841527, 'chordPro');
    expect(result.current.ergebnis?.notenblattQuelle).toBe('songselect');
    // Der Treffer kennt die Formate – es wird nichts nachgefragt.
    expect(songSelectLied).not.toHaveBeenCalled();
    expect(result.current.ergebnis?.notenblatt).toBe(true);
    expect(result.current.ergebnis?.hinweise).toEqual([]);
    expect(result.current.fehler).toBeNull();
  });
});

describe('useNeuesLied – Teilerfolge', () => {
  it('das Lied bleibt gültig, wenn das Notenblatt nicht kommt', async () => {
    notenblattAusSongSelect.mockRejectedValue(new Error('CCLI antwortet nicht.'));
    const { result } = starte();
    await result.current.anlegen(FORMULAR, 0, TREFFER);

    await waitFor(() => expect(result.current.ergebnis).not.toBeNull());
    // Das ist der Kern: Es gibt ein Ergebnis (songId!), nur ohne Blatt – und der Grund steht dabei.
    expect(result.current.ergebnis?.songId).toBe(77);
    expect(result.current.ergebnis?.notenblatt).toBe(false);
    expect(result.current.ergebnis?.hinweise.join(' ')).toContain('CCLI antwortet nicht.');
    expect(result.current.fehler).toBeNull();
  });

  it('sagt ohne Akkorde UND ohne Text bei CCLI Bescheid, statt es zu versuchen', async () => {
    const { result } = starte();
    await result.current.anlegen(FORMULAR, 0, { ...TREFFER, hasChordPro: false, hasLyrics: false });

    await waitFor(() => expect(result.current.ergebnis).not.toBeNull());
    expect(notenblattAusSongSelect).not.toHaveBeenCalled();
    expect(result.current.ergebnis?.hinweise.join(' ')).toContain('weder Akkorde');
  });

  it('holt ohne SongSelect-Lizenz nichts und behauptet auch nichts', async () => {
    const { result } = starte({ canUseCcli: false });
    await result.current.anlegen(FORMULAR, 0, null);

    await waitFor(() => expect(result.current.ergebnis).not.toBeNull());
    expect(notenblattAusSongSelect).not.toHaveBeenCalled();
    expect(result.current.ergebnis?.hinweise).toEqual([]);
    expect(result.current.ergebnis?.notenblatt).toBe(false);
  });
});

describe('useNeuesLied – nur Liedtext (#1262)', () => {
  const NUR_TEXT = { ...TREFFER, hasChordPro: false, hasLyrics: true };

  it('ohne Akkorde, aber mit Text: holt das Notenblatt aus dem Liedtext und sagt es', async () => {
    const { result } = starte();
    await result.current.anlegen(FORMULAR, 0, NUR_TEXT);

    await waitFor(() => expect(result.current.ergebnis).not.toBeNull());
    expect(notenblattAusSongSelect).toHaveBeenCalledTimes(1);
    expect(notenblattAusSongSelect).toHaveBeenCalledWith(77, 500, 5841527, 'liedtext');
    expect(result.current.ergebnis?.notenblatt).toBe(true);
    expect(result.current.ergebnis?.notenblattQuelle).toBe('songselect-text');
    expect(result.current.ergebnis?.hinweise).toEqual([]);
  });

  it('nur ein PDF-Akkordblatt, aber Text: ebenfalls das Text-Blatt', async () => {
    const { result } = starte();
    await result.current.anlegen(FORMULAR, 0, { ...NUR_TEXT, hasChordSheet: true });
    await waitFor(() => expect(result.current.ergebnis).not.toBeNull());
    expect(notenblattAusSongSelect).toHaveBeenCalledWith(77, 500, 5841527, 'liedtext');
  });

  it('scheitert das Text-Blatt, bleibt das Lied und der Hinweis nennt Grund und Nachholweg', async () => {
    notenblattAusSongSelect.mockRejectedValue(new Error('CCLI hat keinen Liedtext geliefert.'));
    const { result } = starte();
    await result.current.anlegen(FORMULAR, 0, NUR_TEXT);
    await waitFor(() => expect(result.current.ergebnis).not.toBeNull());
    expect(result.current.ergebnis?.songId).toBe(77);
    expect(result.current.ergebnis?.notenblatt).toBe(false);
    expect(result.current.ergebnis?.notenblattQuelle).toBeNull();
    expect(result.current.ergebnis?.hinweise.join(' ')).toContain('keinen Liedtext');
    expect(result.current.ergebnis?.hinweise.join(' ')).toContain('Dateien verwalten');
  });

  describe('Nummer von Hand eingetippt (kein Treffer)', () => {
    it('fragt die Formate bei SongSelect ab und holt bei „nur Text“ das Text-Blatt', async () => {
      songSelectLied.mockResolvedValue({ ...NUR_TEXT, copyright: null });
      const { result } = starte();
      await result.current.anlegen(FORMULAR, 0, null);
      await waitFor(() => expect(result.current.ergebnis).not.toBeNull());
      expect(songSelectLied).toHaveBeenCalledWith(5841527);
      expect(notenblattAusSongSelect).toHaveBeenCalledWith(77, 500, 5841527, 'liedtext');
    });

    it('mit Akkorden: das ChordPro-Notenblatt wie bisher', async () => {
      songSelectLied.mockResolvedValue({ ...TREFFER, copyright: null });
      const { result } = starte();
      await result.current.anlegen(FORMULAR, 0, null);
      await waitFor(() => expect(result.current.ergebnis).not.toBeNull());
      expect(notenblattAusSongSelect).toHaveBeenCalledWith(77, 500, 5841527, 'chordPro');
    });

    it('weder Akkorde noch Text: der ruhige Hinweis, kein Abruf', async () => {
      songSelectLied.mockResolvedValue({
        ...TREFFER,
        hasChordPro: false,
        hasLyrics: false,
        copyright: null,
      });
      const { result } = starte();
      await result.current.anlegen(FORMULAR, 0, null);
      await waitFor(() => expect(result.current.ergebnis).not.toBeNull());
      expect(notenblattAusSongSelect).not.toHaveBeenCalled();
      expect(result.current.ergebnis?.hinweise.join(' ')).toContain('weder Akkorde');
    });

    it('scheitert die Abfrage der Formate (502/Netz): ChordPro-Versuch wie bisher – KEIN Text-Blatt', async () => {
      songSelectLied.mockRejectedValue(new ChurchToolsFehler(502, 'SongSelect antwortet nicht.'));
      const { result } = starte();
      await result.current.anlegen(FORMULAR, 0, null);
      await waitFor(() => expect(result.current.ergebnis).not.toBeNull());
      expect(notenblattAusSongSelect).toHaveBeenCalledTimes(1);
      expect(notenblattAusSongSelect).toHaveBeenCalledWith(77, 500, 5841527, 'chordPro');
    });
  });

  it('ein Fehler beim ChordPro-Weg (502) führt NIE zu einem zweiten Versuch als Text', async () => {
    notenblattAusSongSelect.mockRejectedValue(
      new ChurchToolsFehler(502, 'SongSelect antwortet nicht.'),
    );
    const { result } = starte();
    await result.current.anlegen(FORMULAR, 0, TREFFER);
    await waitFor(() => expect(result.current.ergebnis).not.toBeNull());
    expect(notenblattAusSongSelect).toHaveBeenCalledTimes(1);
    expect(notenblattAusSongSelect).toHaveBeenCalledWith(77, 500, 5841527, 'chordPro');
    expect(result.current.ergebnis?.notenblatt).toBe(false);
  });
});

describe('useNeuesLied – Fehlschläge', () => {
  it('nach einem 502 gilt der Zustand als ungewiss', async () => {
    liedAnlegen.mockRejectedValue(
      new ChurchToolsFehler(502, '„Treu" wurde angelegt, aber ohne Arrangement.'),
    );
    const { result } = starte();
    await result.current.anlegen(FORMULAR, 0, TREFFER);

    await waitFor(() => expect(result.current.fehler).not.toBeNull());
    expect(result.current.ungewiss).toBe(true);
    expect(result.current.ergebnis).toBeNull();
    expect(result.current.fehler).toContain('ohne Arrangement');
  });

  it('eine abgelehnte Doppel-Nummer (409) ist NICHT ungewiss', async () => {
    // Hier ist sicher nichts entstanden – der Nutzer darf den Namen ändern und normal weitermachen.
    liedAnlegen.mockRejectedValue(
      new ChurchToolsFehler(409, 'Die CCLI-Nummer 5841527 hat schon „Treu".'),
    );
    const { result } = starte();
    await result.current.anlegen(FORMULAR, 0, TREFFER);

    await waitFor(() => expect(result.current.fehler).not.toBeNull());
    expect(result.current.ungewiss).toBe(false);
    expect(result.current.fehler).toContain('CCLI-Nummer');
  });

  it('holt kein Notenblatt, wenn das Anlegen scheitert', async () => {
    liedAnlegen.mockRejectedValue(new ChurchToolsFehler(403, 'abgelehnt'));
    const { result } = starte();
    await result.current.anlegen(FORMULAR, 0, TREFFER);

    await waitFor(() => expect(result.current.fehler).not.toBeNull());
    expect(notenblattAusSongSelect).not.toHaveBeenCalled();
  });

  it('zuruecksetzen räumt Fehler, Ungewissheit und Ergebnis weg', async () => {
    liedAnlegen.mockRejectedValue(new ChurchToolsFehler(502, 'kaputt'));
    const { result } = starte();
    await result.current.anlegen(FORMULAR, 0, TREFFER);
    await waitFor(() => expect(result.current.ungewiss).toBe(true));

    result.current.zuruecksetzen();
    await waitFor(() => expect(result.current.fehler).toBeNull());
    expect(result.current.ungewiss).toBe(false);
    expect(result.current.ergebnis).toBeNull();
  });
});

/**
 * Der Editor nach dem Anlegen (Wunsch Alwin, 04.09.2026) – ein Angebot, kein Schritt.
 *
 * Geprüft wird, woher der Starttext kommt (Gerüst aus dem Formular vs. das geholte Blatt) und dass
 * Speichern den Server trifft und das Ergebnis nachzieht. Der ChurchTools-Aufruf läuft im Hook, nicht in
 * der Komponente – deshalb hier.
 */
describe('useNeuesLied – Notenblatt schreiben/bearbeiten', () => {
  it('ohne Blatt kommt das Gerüst aus dem Formular – und das Blatt wird NICHT abgefragt', async () => {
    const { result } = starte({ canUseCcli: false });
    await result.current.anlegen(FORMULAR, 0, null);
    await waitFor(() => expect(result.current.ergebnis).not.toBeNull());

    const text = await result.current.notenblattText(FORMULAR);
    expect(text).toContain('{title: Treu}');
    expect(text).toContain('{key: E}');
    expect(text).toContain('{ccli: 5841527}');
    expect(notenblattLesen).not.toHaveBeenCalled();
  });

  it('mit Blatt aus SongSelect kommt genau dieses zum Anpassen', async () => {
    const { result } = starte();
    await result.current.anlegen(FORMULAR, 0, TREFFER);
    await waitFor(() => expect(result.current.ergebnis?.notenblatt).toBe(true));

    expect(await result.current.notenblattText(FORMULAR)).toBe('{title: Treu}\n[E]Aus SongSelect');
    expect(notenblattLesen).toHaveBeenCalledWith(77, 500);
  });

  it('Speichern schreibt das Original und zieht das Ergebnis nach', async () => {
    const { result } = starte({ canUseCcli: false });
    await result.current.anlegen(FORMULAR, 0, null);
    await waitFor(() => expect(result.current.ergebnis).not.toBeNull());
    expect(result.current.ergebnis?.notenblatt).toBe(false);

    const ok = await result.current.notenblattSpeichern('{title: Treu}\n[E]Neu');
    expect(ok).toBe(true);
    expect(notenblattSpeichern).toHaveBeenCalledWith(77, 500, '{title: Treu}\n[E]Neu');
    await waitFor(() => expect(result.current.ergebnis?.notenblatt).toBe(true));
    expect(result.current.ergebnis?.notenblattQuelle).toBe('eigenes');
  });

  it('ein Fehlschlag beim Speichern nennt den Grund vom Server und lässt den Editor offen', async () => {
    notenblattSpeichern.mockRejectedValue(
      new Error('Keine Berechtigung, Dateien in ChurchTools zu speichern.'),
    );
    const { result } = starte({ canUseCcli: false });
    await result.current.anlegen(FORMULAR, 0, null);
    await waitFor(() => expect(result.current.ergebnis).not.toBeNull());

    const ok = await result.current.notenblattSpeichern('x');
    expect(ok).toBe(false);
    await waitFor(() => expect(result.current.notenblattFehler).toContain('Keine Berechtigung'));
    expect(result.current.ergebnis?.notenblatt).toBe(false);
  });
});

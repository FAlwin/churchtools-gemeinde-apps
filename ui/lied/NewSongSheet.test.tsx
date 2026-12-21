// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type {
  SongCategory,
  SongLibraryEntry,
  SongSelectSong,
  SongSelectTreffer,
  UserCapabilities,
} from '@shared/types/index';
import { knopfFolge } from '../fenster/fenster.testutil';

/**
 * Das Blatt „Neues Lied" (#322, Schritt 10b; umgebaut in #378) – geprüft werden die **Entscheidungen**,
 * nicht das Aussehen:
 *
 *  - Die **Kategorie ist Pflicht ohne Vorbelegung** (Alwin, 13.08.2026): Ohne Wahl bleibt der Knopf
 *    gesperrt, und keine Kategorie ist beim Öffnen ausgewählt. Genau deshalb führt ein SongSelect-Treffer
 *    hierher und nicht direkt nach ChurchTools.
 *  - Ohne freigegebene Kategorie erscheint **kein Formular**, sondern ein ehrlicher Satz – sonst
 *    füllt jemand alles aus und ChurchTools lehnt am Ende ab.
 *  - Gleicher Liedname **warnt**, blockiert aber nicht.
 *  - Ein `startTreffer` **füllt das Formular**, und das nachgeholte Copyright kommt dazu.
 *
 * **Was hier NICHT mehr steht:** die Wegwahl und die SongSelect-Suche. Beide sind mit #378 in den
 * gemeinsamen Suchkopf gewandert; ihre Zusicherungen stehen jetzt in `LiedSucheKopf.test.tsx`,
 * `SongSelectTrefferListe.test.tsx` und `useLiedSuche.test.ts` – **umgezogen, nicht gelöscht.**
 */
const caps = vi.fn();
const kategorien = vi.fn();
const bibliothek = vi.fn();
const details = vi.fn();
// Die Rechte kommen seit LW1b-2 über den Liedzugriff; `caps` liefert weiter die Form von `useCapabilities`, damit die
// Tests unten unverändert bleiben – hier wird sie so übersetzt wie in `musikLiedZugriff.useRechte`.
vi.mock('./liedZugriff', () => ({
  useLiedZugriff: () => ({
    useRechte: () => {
      const d = (caps() as { data?: { canUseCcli?: boolean; canEditSongs?: boolean } } | undefined)
        ?.data;
      return d
        ? { statistik: false, ccli: d.canUseCcli ?? false, liederAendern: d.canEditSongs ?? false }
        : undefined;
    },
  }),
}));
vi.mock('./liedDaten', () => ({
  useSongCategories: () => kategorien(),
  useSongLibrary: () => bibliothek(),
  // Das Argument wird durchgereicht: Daran hängt die Zusicherung, dass ohne Treffer NICHTS abgefragt wird.
  useSongSelectSong: (songNumber: number | null) => details(songNumber),
  // Liedinfo im Editor (L4) – hier ohne Daten: Der Editor zeigt dann keine Liedinfo.
  useSongStammdaten: () => ({ data: undefined }),
  useArrangements: () => ({ data: undefined }),
  useLiedAendern: () => ({ mutateAsync: vi.fn() }),
  useArrangementAendern: () => ({ mutateAsync: vi.fn() }),
}));

const anlegen = vi.fn();
const notenblattText = vi.fn();
const notenblattSpeichern = vi.fn();
/** Das Ergebnis des Anlegens – `null` = Formular, sonst Erfolgsansicht. Je Test setzbar. */
const hookErgebnis = vi.fn();
/** Läuft das Anlegen gerade? Steuerbar, weil die Namenswarnung davon abhängt (#395). */
const hookLaeuft = vi.fn();
/** Womit das Blatt den Ablauf startet – daran hängt, ob nach dem Anlegen das Notenblatt aus SongSelect kommt. */
const neuesLiedArgs = vi.fn();
vi.mock('./useNeuesLied', () => ({
  useNeuesLied: (args: unknown) => (
    neuesLiedArgs(args),
    {
      anlegen,
      laeuft: hookLaeuft(),
      fehler: null,
      ungewiss: false,
      ergebnis: hookErgebnis(),
      zuruecksetzen: vi.fn(),
      notenblattText,
      notenblattSpeichern,
      notenblattLaeuft: false,
      notenblattFehler: null,
    }
  ),
}));

/**
 * Der Editor ist im Test eine Attrappe: Sein Innenleben (Cursor, Akkord-Baukasten) gehört nicht
 * hierher, und in jsdom rendert es nicht sauber. Geprüft wird die VERDRAHTUNG – welcher Text hinein
 * kommt und dass Speichern den Hook trifft.
 */
vi.mock('./editor/ChordEditor', () => ({
  ChordEditor: (p: {
    initialText: string;
    mitVersionsname?: boolean;
    onSave: (t: string, n: string) => void;
    onClose: () => void;
  }) => (
    <div>
      <div data-testid="editor-text">{p.initialText}</div>
      <div data-testid="editor-versionsname">{String(p.mitVersionsname)}</div>
      <button onClick={() => p.onSave('{title: Neu}\n[D]Text', '')}>Editor speichern</button>
      <button onClick={p.onClose}>Editor schließen</button>
    </div>
  ),
}));

const { NewSongSheet } = await import('./NewSongSheet');

const KATEGORIEN: SongCategory[] = [
  { id: 0, name: 'Aktive Songs' },
  { id: 1, name: 'Inaktive Songs' },
];

const BESTAND: SongLibraryEntry[] = [
  { songId: 3, name: 'Treu', author: null, ccli: null, key: null, arrangementId: 30 },
];

/**
 * **Typisiert, und das ist der Punkt** (13.08.2026): Ein Mock, der die Form selbst erfindet, deckt einen
 * Formfehler nicht auf – der Absturz `.map is not a function` überlebte einen grünen Test, weil Mock und
 * Code dieselbe falsche Annahme teilten. Mit dem geteilten Typ kann das nicht mehr passieren.
 */
const TREFFER: SongSelectTreffer = {
  songNumber: 5841527,
  title: 'Treu',
  authors: ['Autor A', 'Autor B'],
  defaultKey: 'E',
  hasLyrics: true,
  hasChordPro: true,
  hasChordSheet: true,
};

const VOLL: SongSelectSong = { ...TREFFER, copyright: '© 2019 Verlag' };

/** Nur die Felder, die dieses Blatt liest – der Rest der Rechte spielt hier keine Rolle. */
function rechte(canUseCcli: boolean): { data: Partial<UserCapabilities> } {
  return { data: { canUseCcli, canEditSongs: true } };
}

/**
 * Generisch statt `as HTMLInputElement`: Die Zusicherung braucht `tsc` für `.value`, während die
 * Lint-Regel `no-unnecessary-type-assertion` sie für überflüssig hält (sie sieht die Testdatei ohne
 * Typprogramm). Die generische Form stellt beide zufrieden – dieselbe Lehre steht in `TempoMenu.test.tsx`.
 */
const nameFeld = () => screen.getByPlaceholderText<HTMLInputElement>('Titel des Liedes');

beforeEach(() => {
  vi.clearAllMocks();
  hookErgebnis.mockReturnValue(null);
  hookLaeuft.mockReturnValue(false);
  notenblattText.mockResolvedValue('{title: Wo ich auch stehe}\n{key: C}');
  notenblattSpeichern.mockResolvedValue(true);
  caps.mockReturnValue(rechte(false));
  kategorien.mockReturnValue({ data: KATEGORIEN, isLoading: false, isError: false });
  bibliothek.mockReturnValue({ data: BESTAND });
  details.mockReturnValue({ data: undefined, isLoading: false, isError: false });
});

function zeige(props: Partial<Parameters<typeof NewSongSheet>[0]> = {}) {
  return render(<NewSongSheet onClose={vi.fn()} {...props} />);
}

/**
 * Das SongSelect-Recht entscheidet, ob nach dem Anlegen das Notenblatt geholt wird (`notenblattPlan`). Es kommt seit
 * LW1b-2 aus dem Liedzugriff – und darf nicht mit dem Recht „Lieder ändern" verwechselt werden, das jeder hat, der
 * dieses Blatt überhaupt sieht. Vorher prüfte das kein Test (Gegenprobe LW1b-2 blieb grün).
 */
describe('NewSongSheet – das SongSelect-Recht geht an den Ablauf', () => {
  it('ohne SongSelect-Recht: kein Notenblatt aus SongSelect, auch wenn Lieder geändert werden dürfen', () => {
    caps.mockReturnValue({ data: { canUseCcli: false, canEditSongs: true } });
    zeige();
    expect(neuesLiedArgs).toHaveBeenLastCalledWith({ canUseCcli: false });
  });

  it('mit SongSelect-Recht: ja', () => {
    caps.mockReturnValue({ data: { canUseCcli: true, canEditSongs: false } });
    zeige();
    expect(neuesLiedArgs).toHaveBeenLastCalledWith({ canUseCcli: true });
  });
});

describe('NewSongSheet – zurück zur Suche (02.11.2026)', () => {
  it('mit Vorgänger: „‹“ und „Abbrechen“ führen zurück, das X schließt', () => {
    const zurueck = vi.fn();
    const onClose = vi.fn();
    zeige({ zurueck, onClose });
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(zurueck).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('ohne Vorgänger: kein „‹“, „Abbrechen“ schließt', () => {
    const onClose = vi.fn();
    zeige({ onClose });
    expect(screen.queryByRole('button', { name: 'Zurück' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe('NewSongSheet – Kategorie ist Pflicht', () => {
  it('keine Kategorie ist vorbelegt, und der Knopf bleibt gesperrt', () => {
    zeige();
    fireEvent.change(nameFeld(), { target: { value: 'Ein neues Lied' } });

    // Keine der Kategorien ist gedrückt – die App entscheidet nicht vor.
    for (const k of KATEGORIEN) {
      expect(screen.getByRole('button', { name: k.name }).getAttribute('aria-pressed')).toBe(
        'false',
      );
    }
    expect(screen.getByRole('button', { name: 'Lied anlegen' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('mit Name und Kategorie 0 gibt der Knopf frei – 0 ist eine echte Kategorie', () => {
    zeige();
    fireEvent.change(nameFeld(), { target: { value: 'Ein neues Lied' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aktive Songs' }));

    const knopf = screen.getByRole('button', { name: 'Lied anlegen' });
    expect(knopf.hasAttribute('disabled')).toBe(false);

    fireEvent.click(knopf);
    expect(anlegen).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Ein neues Lied' }),
      0,
      null,
    );
  });

  it('ohne freigegebene Kategorie gibt es kein Formular, sondern eine Erklärung', () => {
    kategorien.mockReturnValue({ data: [], isLoading: false, isError: false });
    zeige();

    expect(screen.queryByPlaceholderText('Titel des Liedes')).toBeNull();
    expect(screen.getByText(/keine Lied-Kategorie zum Bearbeiten freigegeben/)).toBeTruthy();
  });

  it('auch ein SongSelect-Treffer muss durchs Formular – die Kategorie fehlt ihm', () => {
    /**
     * Der Grund, warum ein Treffer nicht direkt angelegt wird (#378): CCLI kennt keine
     * ChurchTools-Kategorie. Das Formular ist also kein Umweg, sondern die Stelle, an der die
     * Pflichtangabe entsteht.
     */
    caps.mockReturnValue(rechte(true));
    zeige({ startTreffer: TREFFER });

    expect(nameFeld().value).toBe('Treu');
    expect(screen.getByRole('button', { name: 'Lied anlegen' }).hasAttribute('disabled')).toBe(
      true,
    );
  });
});

describe('NewSongSheet – ein Treffer füllt das Formular (#378)', () => {
  it('übernimmt Titel, Autoren, Nummer und Tonart', () => {
    caps.mockReturnValue(rechte(true));
    zeige({ startTreffer: TREFFER });

    expect(nameFeld().value).toBe('Treu');
    // Die Autoren stehen als eine Zeile im Feld – CCLI liefert sie als Liste.
    expect(screen.getByDisplayValue('Autor A, Autor B')).toBeTruthy();
    expect(screen.getByDisplayValue('5841527')).toBeTruthy();
    // Die Tonart ist ein Wähl-Feld (18.12.2026) – sie steht als Knopf-Text da.
    expect(screen.getByRole('button', { name: 'E' }).getAttribute('aria-haspopup')).toBe('dialog');
  });

  it('holt das Copyright nach – es fehlt in der Trefferliste von CCLI', () => {
    caps.mockReturnValue(rechte(true));
    details.mockReturnValue({ data: VOLL, isLoading: false, isError: false });
    zeige({ startTreffer: TREFFER });

    expect(screen.getByDisplayValue('© 2019 Verlag')).toBeTruthy();
  });

  it('sagt beim Nachholen, dass das Copyright noch kommt', () => {
    caps.mockReturnValue(rechte(true));
    details.mockReturnValue({ data: undefined, isLoading: true, isError: false });
    zeige({ startTreffer: TREFFER });

    expect(screen.getByPlaceholderText('Wird von SongSelect geholt …')).toBeTruthy();
  });

  it('fragt zur Nummer des Treffers ab', () => {
    caps.mockReturnValue(rechte(true));
    zeige({ startTreffer: TREFFER });
    expect(details).toHaveBeenCalledWith(5841527);
  });

  it('ohne Treffer wird gar nicht abgefragt – das leere Formular fragt nichts bei CCLI', () => {
    /**
     * Die Gegenprobe zum Nachholen: „Neues Lied" ohne Treffer ist der Weg für eigene Lieder und für
     * Gemeinden ohne Lizenz. Eine Abfrage bei CCLI wäre dort nicht nur unnötig, sondern ein Fehler.
     *
     * Geprüft wird das **Argument** – nur so kann der Test fehlschlagen, wenn die Abschaltung bricht.
     * Ein Blick auf den Ladehinweis hätte hier nur den Mock geprüft, nicht die Regel.
     */
    zeige();
    expect(details).toHaveBeenCalledWith(null);
    expect(nameFeld().value).toBe('');
  });
});

describe('NewSongSheet – gleicher Name', () => {
  it('warnt, sperrt aber nicht', () => {
    zeige();
    fireEvent.change(nameFeld(), { target: { value: 'Treu' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aktive Songs' }));

    expect(screen.getByText(/gibt es schon/)).toBeTruthy();
    // Der Riegel gilt nur für die gleiche CCLI-Nummer, und den setzt der Server.
    expect(screen.getByRole('button', { name: 'Lied anlegen' }).hasAttribute('disabled')).toBe(
      false,
    );
  });
});

describe('NewSongSheet – „Selbst eintippen" belegt den Titel vor (04.09.2026)', () => {
  it('der Suchbegriff steht als Liedname im Formular', () => {
    zeige({ startName: 'Wo ich auch stehe' });
    expect(screen.getByPlaceholderText<HTMLInputElement>('Titel des Liedes').value).toBe(
      'Wo ich auch stehe',
    );
  });
});

describe('NewSongSheet – „Notenblatt schreiben/bearbeiten" nach dem Anlegen (04.09.2026)', () => {
  const ERGEBNIS = {
    songId: 77,
    arrangementId: 770,
    name: 'Wo ich auch stehe',
    notenblatt: false,
    notenblattQuelle: null,
    hinweise: [],
  };

  it('ohne Blatt heißt der Knopf „schreiben" und öffnet den Editor mit dem Gerüst – ohne Versionsname', async () => {
    hookErgebnis.mockReturnValue(ERGEBNIS);
    zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Notenblatt schreiben' }));

    expect((await screen.findByTestId('editor-text')).textContent).toContain(
      '{title: Wo ich auch stehe}',
    );
    // Das Original hat keinen Versionsnamen – das Feld wäre eine Frage ohne Antwort.
    expect(screen.getByTestId('editor-versionsname').textContent).toBe('false');
  });

  it('mit Blatt aus SongSelect heißt er „bearbeiten"', () => {
    hookErgebnis.mockReturnValue({ ...ERGEBNIS, notenblatt: true, notenblattQuelle: 'songselect' });
    zeige();
    expect(screen.getByRole('button', { name: 'Notenblatt bearbeiten' })).toBeTruthy();
    expect(screen.getByText(/mit Notenblatt aus SongSelect/)).toBeTruthy();
  });

  it('Speichern trifft den Hook und schließt den Editor', async () => {
    hookErgebnis.mockReturnValue(ERGEBNIS);
    zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Notenblatt schreiben' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Editor speichern' }));

    expect(notenblattSpeichern).toHaveBeenCalledWith('{title: Neu}\n[D]Text');
    await vi.waitFor(() => expect(screen.queryByTestId('editor-text')).toBeNull());
  });

  /**
   * **Escape im Editor verwirft nichts** (02.12.2026, Fund beim Suchen nach der zweiten Stelle zu #1231): Der Editor
   * stand in den Kindern des Fensters „Lied angelegt“, dessen Escape blieb also aktiv – ein Druck auf die Taste schloss
   * das Fenster samt Editor und ungespeichertem Text (aus dem Ablauf heraus: verknüpfte und schloss). Seitdem tritt das
   * Fenster zurück, solange der Editor offen ist – dasselbe Muster wie im Stammdaten-Fenster (`EditSongSheet`, #1231).
   * Geprüft wird an den Rückrufen: Ein „Editor noch da“ wäre auch ohne Fix grün, weil `onClose` hier nichts schließt.
   */
  it('Escape im Editor schließt das Fenster nicht', async () => {
    hookErgebnis.mockReturnValue(ERGEBNIS);
    const onClose = vi.fn();
    zeige({ onClose });
    fireEvent.click(screen.getByRole('button', { name: 'Notenblatt schreiben' }));
    await screen.findByTestId('editor-text');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('Escape im Editor verknüpft nicht und schließt nicht – auch aus „Lied verknüpfen“', async () => {
    hookErgebnis.mockReturnValue(ERGEBNIS);
    const onClose = vi.fn();
    const onVerknuepfen = vi.fn();
    zeige({ onClose, onVerknuepfen });
    fireEvent.click(screen.getByRole('button', { name: 'Notenblatt schreiben' }));
    await screen.findByTestId('editor-text');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onVerknuepfen).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('solange der Editor offen ist, tritt das Fenster zurück – danach steht es wieder da', async () => {
    hookErgebnis.mockReturnValue(ERGEBNIS);
    zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Notenblatt schreiben' }));
    await screen.findByTestId('editor-text');
    expect(screen.queryByText('Lied angelegt')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Editor schließen' }));
    expect(screen.queryByTestId('editor-text')).toBeNull();
    expect(screen.getByText('Lied angelegt')).toBeTruthy();
  });

  /**
   * Ohne das Fenster drumherum muss der Editor **selbst** in die Fenster-Ebene: Sonst läge er dort im DOM, wo der
   * Aufrufer das Blatt zeichnet – im Ablauf also in der Seite, unter Vollflächen und Leisten (#1231 in anderer Gestalt).
   */
  it('der Editor liegt in der Fenster-Ebene, nicht in der Seite', async () => {
    const wurzel = document.createElement('div');
    wurzel.id = 'root';
    document.body.appendChild(wurzel);
    try {
      hookErgebnis.mockReturnValue(ERGEBNIS);
      zeige();
      fireEvent.click(screen.getByRole('button', { name: 'Notenblatt schreiben' }));
      const editor = await screen.findByTestId('editor-text');
      expect(editor.closest('[data-fenster-ebene]')).not.toBeNull();
    } finally {
      wurzel.remove();
    }
  });

  it('der Editor ist ein Angebot – nichts öffnet sich von selbst', () => {
    // Entscheidung Alwin: „nur als Option, nicht automatisch".
    hookErgebnis.mockReturnValue(ERGEBNIS);
    zeige();
    expect(screen.queryByTestId('editor-text')).toBeNull();
    expect(notenblattText).not.toHaveBeenCalled();
  });
});

/**
 * Der Weg aus „Lied verknüpfen" (#391, 18.09.2026): Das Blatt legt das Lied an, **schreibt aber nichts
 * in den Ablauf** – es gibt das Lied an den Aufrufer zurück, der es vormerkt. Geprüft wird, dass aus der
 * Erfolgsansicht JEDER Ausgang die Verknüpfung trägt und dass „Noch ein Lied anlegen" fehlt.
 */
describe('NewSongSheet – Verknüpfen statt Eintragen (#391)', () => {
  const ERGEBNIS = {
    songId: 77,
    arrangementId: 770,
    name: 'Wo ich auch stehe',
    notenblatt: false,
    notenblattQuelle: null,
    hinweise: [],
  };

  it('sagt, dass das Lied beim Speichern verknüpft wird', () => {
    hookErgebnis.mockReturnValue(ERGEBNIS);
    zeige({ onVerknuepfen: vi.fn() });
    expect(screen.getByText(/und wird mit dem Eintrag gespeichert/)).toBeTruthy();
  });

  it('„Zurück zum Eintrag" gibt Arrangement und Name zurück – onClose bleibt unberührt', () => {
    hookErgebnis.mockReturnValue(ERGEBNIS);
    const onVerknuepfen = vi.fn();
    const onClose = vi.fn();
    zeige({ onVerknuepfen, onClose });
    fireEvent.click(screen.getByRole('button', { name: 'Zurück zum Eintrag' }));
    expect(onVerknuepfen).toHaveBeenCalledWith(770, 'Wo ich auch stehe');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('auch „Fertig" trägt die Verknüpfung – ein angelegtes Lied bleibt nie unverknüpft liegen', () => {
    hookErgebnis.mockReturnValue(ERGEBNIS);
    const onVerknuepfen = vi.fn();
    const onClose = vi.fn();
    zeige({ onVerknuepfen, onClose });
    fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
    expect(onVerknuepfen).toHaveBeenCalledWith(770, 'Wo ich auch stehe');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('„Noch ein Lied anlegen" entfällt – ein Punkt trägt genau ein Lied; das Notenblatt bleibt ein Angebot', () => {
    hookErgebnis.mockReturnValue(ERGEBNIS);
    zeige({ onVerknuepfen: vi.fn() });
    expect(screen.queryByRole('button', { name: 'Noch ein Lied anlegen' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Notenblatt schreiben' })).toBeTruthy();
  });

  it('ohne den Weg ist alles wie vorher: „Fertig" schließt, „Noch ein Lied anlegen" steht da', () => {
    hookErgebnis.mockReturnValue(ERGEBNIS);
    const onClose = vi.fn();
    zeige({ onClose });
    expect(screen.getByRole('button', { name: 'Noch ein Lied anlegen' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Zurück zum Eintrag' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('vor dem Anlegen schließt „Abbrechen" ganz normal – es gibt noch nichts zu verknüpfen', () => {
    const onVerknuepfen = vi.fn();
    const onClose = vi.fn();
    zeige({ onVerknuepfen, onClose });
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(onClose).toHaveBeenCalled();
    expect(onVerknuepfen).not.toHaveBeenCalled();
  });
});

/**
 * **Die Rückfrage „Dieses Lied gibt es schon"** (#395, Wunsch Alwin 19.09.2026) und der Fehler, der sie
 * ausgelöst hat: Während des Anlegens meldete die Namenswarnung das eigene, eben angelegte Lied.
 */
describe('NewSongSheet – gibt es das Lied schon? (#395)', () => {
  /** Ein Lied der Bibliothek mit genau der Nummer des Treffers. */
  const SCHON_DA: SongLibraryEntry = {
    songId: 77,
    name: 'Treu (alte Fassung)',
    author: 'Autor A',
    ccli: '5841527',
    key: 'G',
    arrangementId: 770,
  };

  function mitTreffer(props: Partial<Parameters<typeof NewSongSheet>[0]> = {}) {
    const r = zeige({ startTreffer: TREFFER, ...props });
    fireEvent.click(screen.getByRole('button', { name: 'Aktive Songs' }));
    return r;
  }

  it('ohne Treffer in der Bibliothek wird direkt angelegt – die Frage kommt nur, wenn es etwas zu fragen gibt', () => {
    mitTreffer();
    fireEvent.click(screen.getByRole('button', { name: 'Lied anlegen' }));
    expect(anlegen).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Dieses Lied gibt es schon')).toBeNull();
  });

  it('bei gleicher CCLI-Nummer fragt die App, statt anzulegen – und nennt Lied, Autor und Nummer', () => {
    bibliothek.mockReturnValue({ data: [...BESTAND, SCHON_DA] });
    mitTreffer();
    fireEvent.click(screen.getByRole('button', { name: 'Lied anlegen' }));

    expect(anlegen).not.toHaveBeenCalled();
    expect(screen.getByText('Dieses Lied gibt es schon')).toBeTruthy();
    const text = screen.getByText(/trägt schon die CCLI-Nummer/).textContent ?? '';
    expect(text).toContain('Treu (alte Fassung)');
    expect(text).toContain('Autor A');
    expect(text).toContain('5841527');
  });

  it('„verwenden" gibt das vorhandene Lied zurück – angelegt wird nichts', () => {
    bibliothek.mockReturnValue({ data: [...BESTAND, SCHON_DA] });
    const onVorhandenes = vi.fn();
    mitTreffer({ onVorhandenes });
    fireEvent.click(screen.getByRole('button', { name: 'Lied anlegen' }));
    fireEvent.click(screen.getByRole('button', { name: '„Treu (alte Fassung)" verwenden' }));

    expect(onVorhandenes).toHaveBeenCalledWith(SCHON_DA);
    expect(anlegen).not.toHaveBeenCalled();
  });

  it('ohne diesen Weg fehlt nur der erste Knopf – die Frage bleibt', () => {
    bibliothek.mockReturnValue({ data: [...BESTAND, SCHON_DA] });
    mitTreffer();
    fireEvent.click(screen.getByRole('button', { name: 'Lied anlegen' }));
    expect(screen.queryByRole('button', { name: /verwenden/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Trotzdem neu anlegen' })).toBeTruthy();
  });

  it('„Trotzdem neu anlegen" legt OHNE die CCLI-Nummer an – die gehört dem vorhandenen Lied', () => {
    bibliothek.mockReturnValue({ data: [...BESTAND, SCHON_DA] });
    mitTreffer();
    fireEvent.click(screen.getByRole('button', { name: 'Lied anlegen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Trotzdem neu anlegen' }));

    expect(anlegen).toHaveBeenCalledTimes(1);
    expect(anlegen.mock.calls[0][0]).toMatchObject({ ccli: '' });
    // Der Treffer bleibt dabei – nur über ihn kommt das Notenblatt noch aus SongSelect.
    expect(anlegen.mock.calls[0][2]).toMatchObject({ songNumber: 5841527 });
    expect(screen.queryByText('Dieses Lied gibt es schon')).toBeNull();
  });

  it('„Abbrechen" führt zurück ins Formular – nichts angelegt, nichts verworfen', () => {
    bibliothek.mockReturnValue({ data: [...BESTAND, SCHON_DA] });
    mitTreffer();
    fireEvent.click(screen.getByRole('button', { name: 'Lied anlegen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zurück zum Formular' }));

    expect(screen.queryByText('Dieses Lied gibt es schon')).toBeNull();
    expect(anlegen).not.toHaveBeenCalled();
    expect(nameFeld().value).toBe('Treu');
  });

  it('WÄHREND des Anlegens warnt der Name nicht – sonst meldet die App ihr eigenes Werk als Doppel', () => {
    // Genau der Fehler vom 19.09.2026: Das Lied ist angelegt, die Bibliothek schon neu geholt, der
    // Notenblatt-Download läuft noch – und das Formular steht weiter da.
    hookLaeuft.mockReturnValue(true);
    bibliothek.mockReturnValue({
      data: [{ songId: 99, name: 'Treu', author: null, ccli: null, key: null, arrangementId: 990 }],
    });
    zeige({ startTreffer: TREFFER });
    expect(screen.getByRole('button', { name: 'Wird angelegt …' })).toBeTruthy();
    expect(screen.queryByText(/gibt es schon\. Anlegen geht trotzdem/)).toBeNull();
  });

  it('vor dem Anlegen warnt er weiterhin – gleiche Namen sind erlaubt, aber sollen auffallen', () => {
    bibliothek.mockReturnValue({
      data: [{ songId: 99, name: 'Treu', author: null, ccli: null, key: null, arrangementId: 990 }],
    });
    zeige({ startTreffer: TREFFER });
    expect(screen.getByText(/gibt es schon\. Anlegen geht trotzdem/)).toBeTruthy();
  });
});

describe('NewSongSheet im ChurchTools-Aufbau', () => {
  const ANGELEGT = {
    songId: 77,
    arrangementId: 770,
    name: 'Wo ich auch stehe',
    notenblatt: false,
    notenblattQuelle: null,
    hinweise: [],
  };

  it('Formular: unten Abbrechen und „Lied anlegen“', () => {
    zeige();
    expect(screen.getByRole('dialog', { name: 'Neues Lied' })).toBeTruthy();
    expect(knopfFolge()[0]).toBe('Fenster schließen');
    expect(knopfFolge().slice(-2)).toEqual(['Abbrechen', 'Lied anlegen']);
  });

  it('„Lied angelegt“: alle nächsten Schritte unten (Alwin) – ohne Weg zurück ist das Notenblatt der Hauptweg', () => {
    hookErgebnis.mockReturnValue(ANGELEGT);
    zeige();
    expect(knopfFolge().slice(-3)).toEqual([
      'Fertig',
      'Noch ein Lied anlegen',
      'Notenblatt schreiben',
    ]);
  });

  it('„Lied angelegt“ aus dem Eintrag: zuletzt „Zurück zum Eintrag“, davor das Notenblatt', () => {
    hookErgebnis.mockReturnValue(ANGELEGT);
    zeige({ onVerknuepfen: vi.fn() });
    expect(knopfFolge().slice(-3)).toEqual([
      'Fertig',
      'Notenblatt schreiben',
      'Zurück zum Eintrag',
    ]);
  });

  it('„Lied angelegt“ aus der Liederliste: zuletzt „Lied öffnen“', () => {
    hookErgebnis.mockReturnValue(ANGELEGT);
    zeige({ onOpenSong: vi.fn() });
    expect(knopfFolge().slice(-4)).toEqual([
      'Fertig',
      'Noch ein Lied anlegen',
      'Notenblatt schreiben',
      'Lied öffnen',
    ]);
  });
});

// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import type {
  ArrangementAnsicht,
  LiedStammdatenAnsicht,
  SongCategory,
  SongLibraryEntry,
} from '@shared/types/index';
import { knopfFolge } from '@ui/fenster/fenster.testutil';

/**
 * „Stammdaten ändern" (#322, Schritt 11) – geprüft werden die **Entscheidungen**:
 *
 *  - **Nur Geändertes wird geschickt.** Der Server ergänzt daraus den vollständigen `PUT`; die
 *    Oberfläche darf aber nicht mehr behaupten, als der Nutzer angefasst hat.
 *  - **Ohne Änderung bleibt der Knopf gesperrt** – ein Schreibvorgang für nichts wäre eine
 *    ChurchTools-Anfrage ohne Wirkung.
 *  - **Löschen fragt vorher und nennt die Folgen.** Alwins Entscheidung: löschen ja, aber nicht
 *    beiläufig.
 *  - **Ohne Kategorie kein Formular:** ChurchTools verlangt sie beim `PUT`, ein Speichern würde sicher
 *    scheitern.
 */
const stammdaten = vi.fn();
const kategorien = vi.fn();
const bibliothek = vi.fn();
const aendernFn = vi.fn();
const loeschenFn = vi.fn();
const arrangementeFn = vi.fn();
const quellenFn = vi.fn();
const arrAnlegenFn = vi.fn();
const arrAendernFn = vi.fn();
const arrStandardFn = vi.fn();
const arrLoeschenFn = vi.fn();
vi.mock('../hooks/useServices', () => ({
  useSongStammdaten: () => stammdaten(),
  useSongCategories: () => kategorien(),
  useSongLibrary: () => bibliothek(),
  useLiedAendern: () => ({ mutateAsync: aendernFn, isPending: false }),
  useLiedLoeschen: () => ({ mutateAsync: loeschenFn, isPending: false }),
  // Die Arrangement-Verwaltung (#396) – das ECHTE Fenster darunter, nur die Hooks als Attrappe:
  // Geprüft wird hier die Verdrahtung, also welche Knöpfe wann erscheinen und was sie auslösen.
  useArrangements: () => arrangementeFn(),
  useSongSources: () => quellenFn(),
  useArrangementAnlegen: () => ({ mutateAsync: arrAnlegenFn, isPending: false }),
  useArrangementAendern: () => ({ mutateAsync: arrAendernFn, isPending: false }),
  useArrangementStandard: () => ({ mutateAsync: arrStandardFn, isPending: false }),
  useArrangementLoeschen: () => ({ mutateAsync: arrLoeschenFn, isPending: false }),
}));

// Die Liedinfo im Editor (`useLiedinfoQuelle`) liegt seit LW1b-2 in `ui/lied` und fragt `liedDaten` direkt –
// dieselben Attrappen wie oben, damit beide Wege dasselbe sehen.
vi.mock('@ui/lied/liedDaten', () => ({
  useSongStammdaten: () => stammdaten(),
  useLiedAendern: () => ({ mutateAsync: aendernFn, isPending: false }),
  useArrangements: () => arrangementeFn(),
  useArrangementAendern: () => ({ mutateAsync: arrAendernFn, isPending: false }),
}));

const notenblattText = vi.fn();
const notenblattSpeichern = vi.fn();
vi.mock('@ui/lied/useNotenblatt', () => ({
  useNotenblatt: () => ({
    text: notenblattText,
    speichern: notenblattSpeichern,
    laeuft: false,
    fehler: null,
    zuruecksetzen: vi.fn(),
  }),
}));

/** Der Editor als Attrappe – geprüft wird die Verdrahtung, nicht sein Innenleben (siehe NewSongSheet.test). */
vi.mock('@ui/lied/editor/ChordEditor', () => ({
  ChordEditor: (p: {
    initialText: string;
    mitVersionsname?: boolean;
    onSave: (t: string, n: string) => void;
    onClose: () => void;
  }) => (
    <div>
      <div data-testid="editor-text">{p.initialText}</div>
      <div data-testid="editor-versionsname">{String(p.mitVersionsname)}</div>
      <button onClick={() => p.onSave('{title: Treu}\n[D]Geaendert', '')}>Editor speichern</button>
      <button onClick={() => p.onSave('{title: Treu}\n{key: F}\n[F]Geaendert', '')}>
        Editor in F speichern
      </button>
      <button onClick={p.onClose}>Editor schließen</button>
    </div>
  ),
}));

const { EditSongSheet } = await import('./EditSongSheet');
const { TOUR_LIED_STAMMDATEN, markTourDone, resetTours } = await import('../utils/onboarding');

const KATEGORIEN: SongCategory[] = [
  { id: 0, name: 'Aktive Songs' },
  { id: 1, name: 'Inaktive Songs' },
];

const IST: LiedStammdatenAnsicht = {
  songId: 7,
  name: 'Treu',
  author: 'Autor A',
  ccli: '5841527',
  copyright: '2019 Beispielverlag',
  categoryId: 0,
};

const BESTAND: SongLibraryEntry[] = [
  { songId: 7, name: 'Treu', author: null, ccli: null, key: null, arrangementId: 70 },
];

/**
 * Zwei Arrangements – der Normalfall, in dem beide Geländer sichtbar werden: Das Standard-Arrangement
 * darf nicht gelöscht werden, das zweite schon.
 */
function arrangement(over: Partial<ArrangementAnsicht> = {}): ArrangementAnsicht {
  return {
    id: 71,
    name: 'Akustik',
    isDefault: false,
    key: 'G',
    tempo: 120,
    beat: '4/4',
    duration: 245,
    description: null,
    source: null,
    sourceReference: null,
    dateien: 0,
    ...over,
  };
}

const ARRANGEMENTS: ArrangementAnsicht[] = [
  arrangement({ id: 70, name: 'Standard', isDefault: true, key: 'D' }),
  arrangement(),
];

beforeEach(() => {
  vi.clearAllMocks();
  /**
   * **Die Einführung wird für die meisten Tests abgeschaltet** (#396): Sie legt sich beim ersten
   * Öffnen über das Blatt und macht jeden Knopf-Test zur Zufallssache. Dass sie überhaupt erscheint,
   * prüft der eigene Test ganz unten – dort wird der Merker eigens wieder entfernt.
   */
  markTourDone(TOUR_LIED_STAMMDATEN);
  stammdaten.mockReturnValue({ data: IST, isError: false });
  arrangementeFn.mockReturnValue({ data: ARRANGEMENTS });
  quellenFn.mockReturnValue({ data: [{ id: 2, name: 'Unser Liederbuch', shorty: 'ULB' }] });
  arrAnlegenFn.mockResolvedValue(arrangement({ id: 88, name: 'Neu' }));
  arrAendernFn.mockResolvedValue(arrangement());
  arrStandardFn.mockResolvedValue(ARRANGEMENTS);
  arrLoeschenFn.mockResolvedValue({ name: 'Akustik' });
  kategorien.mockReturnValue({ data: KATEGORIEN, isLoading: false, isError: false });
  bibliothek.mockReturnValue({ data: BESTAND });
  aendernFn.mockResolvedValue(IST);
  loeschenFn.mockResolvedValue({ name: 'Treu' });
  notenblattText.mockResolvedValue('{title: Treu}\n[D]Vorhanden');
  notenblattSpeichern.mockResolvedValue(true);
});

function zeige(props: Partial<Parameters<typeof EditSongSheet>[0]> = {}) {
  return render(<EditSongSheet songId={7} arrangementId={70} onClose={vi.fn()} {...props} />);
}

const speichernKnopf = () => screen.getByRole('button', { name: 'Speichern' });

describe('EditSongSheet – nur Geändertes schicken', () => {
  it('ohne Änderung ist Speichern gesperrt', () => {
    zeige();
    expect(speichernKnopf().hasAttribute('disabled')).toBe(true);
  });

  it('schickt nur das geänderte Feld', async () => {
    zeige();
    fireEvent.change(screen.getByPlaceholderText('Titel des Liedes'), {
      target: { value: 'Treu (neu)' },
    });
    expect(speichernKnopf().hasAttribute('disabled')).toBe(false);

    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(aendernFn).toHaveBeenCalledWith({ name: 'Treu (neu)' }));
  });

  it('ein geleertes Feld wird als Leerung geschickt', async () => {
    zeige();
    const autor = screen.getByDisplayValue('Autor A');
    fireEvent.change(autor, { target: { value: '' } });
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(aendernFn).toHaveBeenCalledWith({ author: '' }));
  });

  it('zeigt die Meldung des Servers und schließt NICHT', async () => {
    // Die Eingaben müssen stehen bleiben: Vielleicht war es nur die CCLI-Nummer (#270).
    aendernFn.mockRejectedValue(new Error('Die CCLI-Nummer 5841527 hat schon „Anderes".'));
    const onClose = vi.fn();
    zeige({ onClose });
    fireEvent.change(screen.getByPlaceholderText('Titel des Liedes'), {
      target: { value: 'Treu (neu)' },
    });
    fireEvent.click(speichernKnopf());

    await waitFor(() => expect(screen.getByText(/hat schon/)).toBeTruthy());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('Treu (neu)')).toBeTruthy();
  });
});

describe('EditSongSheet – Löschen', () => {
  it('fragt vorher und nennt die Folgen', () => {
    zeige();
    fireEvent.click(screen.getByRole('button', { name: /Lied löschen/ }));

    expect(screen.getByText('Lied löschen?')).toBeTruthy();
    const frage = screen.getByText(/wird in ChurchTools gelöscht/);
    // Die Folgen ausdrücklich – nicht bloß „wirklich?".
    expect(frage.textContent).toContain('Arrangements');
    expect(frage.textContent).toContain('Notenblättern');
    expect(frage.textContent).toContain('Ablauf');
    // Und noch ist nichts passiert.
    expect(loeschenFn).not.toHaveBeenCalled();
  });

  it('löscht erst nach der Bestätigung und meldet es mit Namen', async () => {
    const onDeleted = vi.fn();
    zeige({ onDeleted });
    fireEvent.click(screen.getByRole('button', { name: /Lied löschen/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Löschen' }));

    await waitFor(() => expect(loeschenFn).toHaveBeenCalledWith(7));
    await waitFor(() => expect(onDeleted).toHaveBeenCalledWith('„Treu" wurde gelöscht.'));
  });

  it('Abbrechen löscht nichts', () => {
    zeige();
    fireEvent.click(screen.getByRole('button', { name: /Lied löschen/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(loeschenFn).not.toHaveBeenCalled();
  });
});

describe('EditSongSheet – Sonderfälle', () => {
  it('warnt nicht wegen des eigenen Namens', () => {
    zeige();
    expect(screen.queryByText(/gibt es schon/)).toBeNull();
  });

  it('ohne Kategorie in ChurchTools gibt es kein Formular', () => {
    stammdaten.mockReturnValue({ data: { ...IST, categoryId: null }, isError: false });
    zeige();
    expect(screen.queryByPlaceholderText('Titel des Liedes')).toBeNull();
    expect(screen.getByText(/keine Kategorie/)).toBeTruthy();
  });

  it('benennt einen Fehlschlag beim Laden, statt ein leeres Formular zu zeigen', () => {
    stammdaten.mockReturnValue({ data: undefined, isError: true, refetch: vi.fn() });
    zeige();
    expect(screen.getByText(/konnten nicht geladen werden/)).toBeTruthy();
  });
});

describe('EditSongSheet – „Notenblatt bearbeiten" (04.09.2026)', () => {
  it('der Knopf öffnet den Editor mit dem Text des Hooks – ohne Versionsname, und fragt mit `null` nach', async () => {
    zeige({ tonart: 'D' });
    fireEvent.click(screen.getByRole('button', { name: 'Notenblatt bearbeiten' }));

    await waitFor(() =>
      expect(screen.getByTestId('editor-text').textContent).toContain('[D]Vorhanden'),
    );
    expect(screen.getByTestId('editor-versionsname').textContent).toBe('false');
    // Ob ein Blatt existiert, weiß das Stammdaten-Blatt nicht – der Hook sieht nach (`null`).
    expect(notenblattText).toHaveBeenCalledWith({ title: 'Treu', key: 'D', ccli: '5841527' }, null);
  });

  it('Speichern trifft den Hook, schließt den Editor und meldet es', async () => {
    const onSaved = vi.fn();
    zeige({ onSaved });
    fireEvent.click(screen.getByRole('button', { name: 'Notenblatt bearbeiten' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Editor speichern' }));

    expect(notenblattSpeichern).toHaveBeenCalledWith('{title: Treu}\n[D]Geaendert');
    await waitFor(() => expect(screen.queryByTestId('editor-text')).toBeNull());
    expect(onSaved).toHaveBeenCalledWith(expect.stringContaining('Notenblatt von „Treu"'));
  });

  /**
   * **Das Stammdaten-Fenster tritt zurück, solange der Editor offen ist** (#1231, Alwin 02.12.2026: „hängt im
   * Stammdaten-Fenster fest“). Das Fenster liegt in der Fenster-Ebene (2600), der Editor im Inhalt – jsdom sieht keine
   * Ebenen, deshalb wird geprüft, dass das Fenster WEG ist (mit dem Fehler war es weiter da, der Editor darunter).
   * Gegenprobe: `{!editorOffen && …}` um das `Sheet` entfernt → dieser Test rot.
   */
  it('während der Editor offen ist, steht kein Stammdaten-Fenster mehr darüber', async () => {
    zeige();
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Notenblatt bearbeiten' }));

    await screen.findByTestId('editor-text');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Lied löschen …' })).toBeNull();
  });

  it('nach dem Schließen des Editors ist das Fenster wieder da – mit den Eingaben von vorher', async () => {
    zeige();
    fireEvent.change(screen.getByPlaceholderText('Titel des Liedes'), {
      target: { value: 'Treu (neu)' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Notenblatt bearbeiten' }));
    // Das Gerüst bekommt den eingetippten Namen, nicht den gespeicherten.
    await screen.findByTestId('editor-text');
    expect(notenblattText).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Treu (neu)' }),
      null,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Editor schließen' }));

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByPlaceholderText<HTMLInputElement>('Titel des Liedes').value).toBe(
      'Treu (neu)',
    );
  });

  it('scheitert das Laden, sagt es das und bietet einen zweiten Versuch – statt still nichts zu tun', async () => {
    notenblattText.mockRejectedValueOnce(new Error('Netz weg'));
    zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Notenblatt bearbeiten' }));

    expect(await screen.findByText('Das Notenblatt konnte nicht geladen werden.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Erneut versuchen/ }));
    expect(await screen.findByTestId('editor-text')).toBeTruthy();
  });

  /** #1235: Im Editor in eine andere Tonart umgeschrieben → das Blatt bekommt sie gemeldet. Gegenprobe: Meldung entfernt → rot. */
  it('meldet die neue Tonart, wenn das Notenblatt in einer anderen gespeichert wurde – sonst nicht', async () => {
    const onTonart = vi.fn();
    notenblattSpeichern.mockResolvedValue(true);
    zeige({ onTonart });
    fireEvent.click(screen.getByRole('button', { name: 'Notenblatt bearbeiten' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Editor speichern' }));
    // Die Attrappe speichert '{title: Treu}\n[D]Geaendert' – ohne {key}: keine Meldung.
    await waitFor(() => expect(notenblattSpeichern).toHaveBeenCalled());
    expect(onTonart).not.toHaveBeenCalled();
  });

  it('… und meldet F, wenn der Text jetzt in F steht', async () => {
    const onTonart = vi.fn();
    zeige({ onTonart });
    fireEvent.click(screen.getByRole('button', { name: 'Notenblatt bearbeiten' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Editor in F speichern' }));
    await waitFor(() => expect(onTonart).toHaveBeenCalledWith('F'));
  });

  it('nichts öffnet sich von selbst – der Editor ist ein Angebot', () => {
    zeige();
    expect(screen.queryByTestId('editor-text')).toBeNull();
    expect(notenblattText).not.toHaveBeenCalled();
  });
});

/**
 * Die Arrangement-Verwaltung im Stammdaten-Blatt (#396).
 *
 * **Hier stehen die fachlichen Regeln der Oberfläche** – welche Knöpfe erscheinen. Die Regeln selbst
 * setzt der Server durch (`arrangementVerwaltung.ts`); hier wird geprüft, dass niemand auf etwas
 * tippt, das sicher in eine Fehlermeldung läuft.
 */
describe('EditSongSheet – Arrangements (#396)', () => {
  const zeile = (name: string) => screen.getByRole('button', { name: new RegExp(name) });

  it('listet die Arrangements und kennzeichnet den Standard', () => {
    zeige();
    expect(screen.getByText('Arrangements')).toBeTruthy();
    expect(zeile('Standard')).toBeTruthy();
    // Die Unterzeile nennt Tonart, Tempo, Takt und Länge.
    expect(screen.getByText('G · 120 bpm · 4/4 · 4:05')).toBeTruthy();
  });

  it('öffnet beim Tippen das Fenster mit den Feldern dieses Arrangements', () => {
    zeige();
    fireEvent.click(zeile('Akustik'));
    expect(screen.getByDisplayValue('Akustik')).toBeTruthy();
    expect(screen.getByDisplayValue('4/4')).toBeTruthy();
  });

  /** Tonart wie beim Transponieren wählen (18.12.2026): Feld „G“ antippen → Fenster → „A“. */
  const waehleTonartA = () => {
    fireEvent.click(screen.getByRole('button', { name: 'G' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Tonart wählen' })).getByRole('button', {
        name: 'A',
      }),
    );
  };

  it('schickt beim Speichern nur das geänderte Feld', async () => {
    zeige();
    fireEvent.click(zeile('Akustik'));
    waehleTonartA();
    fireEvent.click(screen.getAllByRole('button', { name: 'Speichern' })[1]);
    await waitFor(() =>
      expect(arrAendernFn).toHaveBeenCalledWith({
        arrangementId: 71,
        auftrag: { name: 'Akustik', key: 'A' },
      }),
    );
  });

  it('am Standard gibt es weder „Zum Standard machen" noch „Löschen"', () => {
    zeige();
    fireEvent.click(zeile('Standard'));
    expect(screen.queryByRole('button', { name: 'Zum Standard machen' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Arrangement löschen/ })).toBeNull();
  });

  it('am zweiten Arrangement gibt es beides', () => {
    zeige();
    fireEvent.click(zeile('Akustik'));
    expect(screen.getByRole('button', { name: 'Zum Standard machen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Arrangement löschen/ })).toBeTruthy();
  });

  it('beim EINZIGEN Arrangement gibt es kein Löschen – ein Lied ohne wäre unbrauchbar', () => {
    arrangementeFn.mockReturnValue({ data: [arrangement({ id: 71, isDefault: false })] });
    zeige();
    fireEvent.click(zeile('Akustik'));
    expect(screen.queryByRole('button', { name: /Arrangement löschen/ })).toBeNull();
  });

  it('löscht erst nach der Rückfrage – und die nennt die Dateien', async () => {
    arrangementeFn.mockReturnValue({
      data: [ARRANGEMENTS[0], arrangement({ dateien: 2 })],
    });
    zeige();
    fireEvent.click(zeile('Akustik'));
    fireEvent.click(screen.getByRole('button', { name: /Arrangement löschen/ }));
    expect(screen.getByText(/den 2 Dateien/)).toBeTruthy();
    expect(arrLoeschenFn).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Löschen' }));
    await waitFor(() => expect(arrLoeschenFn).toHaveBeenCalledWith(71));
  });

  it('macht ein Arrangement zum Standard und meldet es', async () => {
    const onSaved = vi.fn();
    zeige({ onSaved });
    fireEvent.click(zeile('Akustik'));
    fireEvent.click(screen.getByRole('button', { name: 'Zum Standard machen' }));
    await waitFor(() => expect(arrStandardFn).toHaveBeenCalledWith(71));
    expect(onSaved).toHaveBeenCalledWith('„Akustik" ist jetzt das Standard-Arrangement.');
  });

  it('legt ein weiteres Arrangement an', async () => {
    zeige();
    fireEvent.click(screen.getByRole('button', { name: /Weiteres Arrangement/ }));
    fireEvent.change(screen.getByPlaceholderText('z. B. Akustik'), { target: { value: 'Chor' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Speichern' })[1]);
    await waitFor(() => expect(arrAnlegenFn).toHaveBeenCalledWith({ name: 'Chor' }));
  });

  it('über den Stammdaten: „‹“ und „Abbrechen“ zurück zu ihnen, das X schließt beide (02.11.2026)', () => {
    const onClose = vi.fn();
    zeige({ onClose });
    const arrFenster = () => screen.queryByRole('dialog', { name: 'Akustik' });

    fireEvent.click(zeile('Akustik'));
    fireEvent.click(within(arrFenster()!).getByRole('button', { name: 'Zurück' }));
    expect(arrFenster()).toBeNull();

    fireEvent.click(zeile('Akustik'));
    fireEvent.click(within(arrFenster()!).getByRole('button', { name: 'Abbrechen' }));
    expect(arrFenster()).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(zeile('Akustik'));
    fireEvent.click(within(arrFenster()!).getByRole('button', { name: 'Fenster schließen' }));
    expect(arrFenster()).toBeNull();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('aus dem Lied-Menü geöffnet: „‹“ führt dorthin zurück (02.11.2026)', () => {
    const zurueck = vi.fn();
    const onClose = vi.fn();
    zeige({ zurueck, onClose });
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(zurueck).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('zeigt die Meldung des Servers und lässt das Fenster offen', async () => {
    arrAendernFn.mockRejectedValue(new Error('Diese Quelle kennt ChurchTools nicht.'));
    zeige();
    fireEvent.click(zeile('Akustik'));
    waehleTonartA();
    fireEvent.click(screen.getAllByRole('button', { name: 'Speichern' })[1]);
    await waitFor(() => expect(screen.getByText(/kennt ChurchTools nicht/)).toBeTruthy());
    // Die Eingabe steht noch da – sie darf nicht verloren gehen (#270).
    expect(screen.getByRole('button', { name: 'A' })).toBeTruthy();
  });
});

/**
 * **Die Einführung zum Stammdaten-Blatt** (#396) – sie ist der einzige Hinweis darauf, dass hier
 * jetzt mehr steht als Name und Autor.
 *
 * Sie startet erst, wenn die Arrangements geladen sind: Ihr erster Schritt zeigt auf die Liste, und
 * ein Schritt ohne sein Element wird übersprungen. Liefe sie sofort, verpasste der Nutzer genau den
 * Teil, für den sie gedacht ist.
 */
describe('EditSongSheet – die Einführung (#396)', () => {
  beforeEach(() => resetTours());

  /**
   * **Geprüft wird die TOUR, nicht der Text eines Schrittes** – eine Gegenprobe hat gezeigt, warum:
   * Fehlt die Arrangement-Liste, überspringt die Einführung ihren ersten Schritt still und zeigt den
   * zweiten. Ein Test, der nur nach dem Text des ersten Schrittes sucht, ist dann grün, obwohl die
   * Tour läuft – er misst etwas anderes als das, was er behauptet. „Überspringen" gibt es nur,
   * solange die Tour offen ist.
   */
  const tourLaeuft = () => screen.queryByRole('button', { name: 'Überspringen' }) !== null;

  it('erscheint beim ersten Öffnen – und beginnt bei den Arrangements', () => {
    zeige();
    expect(tourLaeuft()).toBe(true);
    expect(screen.getByText(/Tippe eines an, um Tonart/)).toBeTruthy();
  });

  it('wartet, bis die Arrangements da sind – sonst fiele ihr erster Schritt still aus', () => {
    arrangementeFn.mockReturnValue({ data: undefined });
    zeige();
    expect(tourLaeuft()).toBe(false);
  });

  it('kommt kein zweites Mal', () => {
    markTourDone(TOUR_LIED_STAMMDATEN);
    zeige();
    expect(tourLaeuft()).toBe(false);
  });
});

describe('EditSongSheet im ChurchTools-Aufbau', () => {
  it('Speichern unten rechts neben Schließen (Alwin: immer sichtbar)', () => {
    zeige();
    expect(knopfFolge()[0]).toBe('Fenster schließen');
    expect(knopfFolge().slice(-2)).toEqual(['Schließen', 'Speichern']);
  });
});

// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, within, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import type { SetlistSong, SongArrangementOption } from '@shared/types/index';
import { DEFAULT_SETTINGS, type SongSettings } from '../utils/chartSettings';
import { SongMenu } from './SongMenu';

/**
 * #198: Das Lied-Menü, ausgelagert aus `pages/ChordChart.tsx`. Seit OS5 (Alwin, 18.12.2026) Variante B3 „Kacheln mit
 * Ablauf-Leiste“ aus Entwurf 4.
 *
 * Zwei Dinge sind hier wichtig und waren vorher nirgends festgehalten:
 *
 * 1. **Eine Umstellung lässt das Menü offen** (28.12.2026: Anzeige, „Auf meinem Blatt“, Arrangement, Version) – **was
 *    etwas anderes öffnet, schließt es** (erst schließen, dann handeln).
 * 2. **Was bei einem Dokument NICHT erscheinen darf.** Zeigt das Lied ein hochgeladenes PDF/Bild,
 *    sind Ablauf, Editor und die Versionsliste sinnlos – sie beziehen sich alle auf den ChordPro-Text,
 *    der gerade nicht zu sehen ist.
 */
function song(over: Partial<SetlistSong> = {}): SetlistSong {
  return {
    id: 7,
    title: 'Testlied',
    arrangementId: 1,
    arrangementName: 'Standard',
    documents: [],
    versions: [],
    chordpro: '',
    originalKey: 'C',
    targetKey: 'C',
    bpm: null,
    ...over,
  } as unknown as SetlistSong;
}

const VERSIONS = [
  { key: 'original', name: 'Original' },
  { key: 'akustik', name: 'Akustik' },
];

function setup(
  over: {
    song?: SetlistSong;
    set?: Partial<SongSettings>;
    canEdit?: boolean;
    hasVersions?: boolean;
    arrangements?: SongArrangementOption[];
    zuletzt?: string | null;
    sprung?: (teil: number) => void;
    anmerkungen?: () => void;
  } = {},
) {
  const handlers = {
    onClose: vi.fn(),
    onOpenKeyPicker: vi.fn(),
    onOpenCapoPicker: vi.fn(),
    onSharePdf: vi.fn(),
    onEditCurrent: vi.fn(),
    onOpenFiles: vi.fn(),
    onOpenAblauf: vi.fn(),
    onStilAendern: vi.fn((aendern: () => void, _fuerAlle?: boolean) => aendern()),
    onEditSong: vi.fn(),
    onEditNotenblatt: vi.fn(),
    onNewVersion: vi.fn(),
    onDeleteVersion: vi.fn(),
    onRenameVersion: vi.fn(),
    onChange: vi.fn(),
    onSelectVersion: vi.fn(),
  };
  const set = { ...DEFAULT_SETTINGS, ...over.set };
  render(
    <SongMenu
      song={over.song ?? song()}
      set={set}
      curKey="C"
      shapeKey="A"
      arrangements={over.arrangements ?? []}
      ablaufArrangementId={1}
      sections={[{ type: 'verse', label: 'Vers 1', lines: [] }] as never}
      versions={VERSIONS}
      currentVersion={VERSIONS.find((v) => v.key === set.versionKey) ?? VERSIONS[0]}
      isOriginal={set.versionKey === 'original'}
      hasVersions={over.hasVersions ?? true}
      canEditSong={over.canEdit ?? true}
      zuletztGesungen={over.zuletzt}
      onSprungZuTeil={over.sprung}
      onAnmerkungenUebernehmen={over.anmerkungen}
      {...handlers}
    />,
  );
  return handlers;
}

afterEach(cleanup);
beforeEach(() => localStorage.clear());

/** Ein Lied mit eigenem Ablauf: Chorus wiederholt. */
const MIT_FLOW = () =>
  song({
    chordpro: '{flow: Vers, Chorus, Chorus}\n{comment: Vers}\n[C]a\n{comment: Chorus}\n[F]b',
  });
/** Ohne Ablauf: zwei Teile wie im Text. */
const OHNE_FLOW = () => song({ chordpro: '{comment: Vers}\n[C]a\n{comment: Chorus}\n[F]b' });

/** Die Kacheln oben: je Titel, Wert und Unterzeile. */
function kacheln(): string[] {
  const box = screen.getByText('Tonart').parentElement?.parentElement as HTMLElement;
  return [...box.children].map((k) => k.textContent ?? '');
}

/** Die Gruppen der Übersicht, in ihrer Reihenfolge. */
function gruppen(): string[] {
  return screen.getAllByRole('region').map((r) => r.getAttribute('aria-label') ?? '');
}

/** Ein Knopf über seinen Namen – `fireEvent`, damit der Seitenwechsel (React-Zustand) vor der nächsten Abfrage steht. */
function tippe(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
}

describe('SongMenu – Übersicht B3 (OS5)', () => {
  it('oben drei Kacheln: Tonart · Kapo · Arrangement, darunter Ablauf und Anzeige, unten Teilen und Bearbeiten', () => {
    setup({ song: MIT_FLOW() });
    expect(kacheln()).toEqual([
      'TonartCOriginal',
      'Kapo–ohne Kapo',
      'ArrangementStandardVersion: Original',
    ]);
    expect(gruppen()).toEqual(['Ablauf', 'Anzeige']);
    expect(screen.getByRole('button', { name: /Als PDF teilen/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Bearbeiten/ })).toBeTruthy();
    expect(screen.getByRole('dialog').textContent).toContain('Testlied');
  });

  it('Tonart: eigene Wahl nennt das Original, verschobene Abschnitte gehen vor', () => {
    setup({ set: { key: 'D' } });
    expect(kacheln()[0]).toBe('TonartCOriginal C');
    cleanup();
    setup({ set: { key: 'D', secShift: { 0: 2, 2: -1 } } });
    expect(kacheln()[0]).toBe('TonartC2 Abschn. verschoben');
  });

  it('beim Dokument ist die Tonart nur eine Auskunft – ein PDF lässt sich nicht transponieren; Kapo bleibt', () => {
    const h = setup({ set: { viewSource: 4711 } });
    expect(screen.queryByRole('button', { name: /^Tonart/ })).toBeNull();
    tippe(/^Kapo/);
    expect(h.onOpenCapoPicker).toHaveBeenCalledTimes(1);
  });

  it('Kapo: Bund und gegriffene Tonart', () => {
    setup({ set: { capo: 3 } });
    expect(kacheln()[1]).toBe('Kapo3Bund 3 · Griff A');
  });

  it('die Kacheln Tonart und Kapo öffnen ihr Fenster – erst schließen, dann öffnen', () => {
    const h = setup();
    tippe(/^Tonart/);
    expect(h.onOpenKeyPicker).toHaveBeenCalledTimes(1);
    expect(h.onClose).toHaveBeenCalledTimes(1);
    tippe(/^Kapo/);
    expect(h.onOpenCapoPicker).toHaveBeenCalledTimes(1);
  });

  it('die Übersicht hat kein „‹“', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'Zurück' })).toBeNull();
  });

  it('ohne Recht: kein „Bearbeiten ›“, „Als PDF teilen“ bleibt', () => {
    setup({ canEdit: false });
    expect(screen.queryByRole('button', { name: /^Bearbeiten/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Als PDF teilen/ })).toBeTruthy();
  });
});

describe('SongMenu – Ablauf-Leiste (OS5)', () => {
  it('mit eigenem Ablauf: Kürzel wie gesungen, daneben die eigene Wahl', () => {
    setup({ song: MIT_FLOW(), sprung: vi.fn() });
    const ablauf = within(screen.getByRole('region', { name: 'Ablauf' }));
    expect(ablauf.getByText('Wie im Text', { exact: false })).toBeTruthy();
    expect(
      within(ablauf.getByRole('group', { name: 'Ablauf' }))
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['V', 'C', 'C']);
  });

  it('beim Scrollen springt ein Tipp zum Teil – erst schließen, dann springen (#283)', () => {
    const reihenfolge: string[] = [];
    const sprung = vi.fn((teil: number) => reihenfolge.push(`sprung ${teil}`));
    const h = setup({ song: MIT_FLOW(), sprung });
    h.onClose.mockImplementation(() => reihenfolge.push('zu'));
    const leiste = within(screen.getByRole('group', { name: 'Ablauf' }));
    fireEvent.click(leiste.getAllByRole('button')[2]);
    // „Wie im Text“: der zweite Chorus ist auf der Rolle derselbe Teil wie der erste (Stelle 1 im Original).
    expect(reihenfolge).toEqual(['zu', 'sprung 1']);
  });

  it('beim Blättern sind die Kürzel nur Anzeige – mit Hinweis', () => {
    setup({ song: MIT_FLOW() });
    expect(within(screen.getByRole('group', { name: 'Ablauf' })).queryAllByRole('button')).toEqual(
      [],
    );
    expect(screen.getByText(/Springen geht bei der Liedansicht „Scrollen“/)).toBeTruthy();
  });

  it('ohne eigenen Ablauf: „Teile · kein eigener Ablauf“, jeder Teil einmal', () => {
    setup({ song: OHNE_FLOW(), sprung: vi.fn() });
    const teile = within(screen.getByRole('region', { name: 'Teile' }));
    expect(teile.getByText('kein eigener Ablauf', { exact: false })).toBeTruthy();
    expect(
      within(teile.getByRole('group', { name: 'Teile' }))
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['V', 'C']);
  });

  it('beim Dokument gibt es keinen Ablauf – er gehört zu den Akkorden', () => {
    setup({
      song: song({
        chordpro: MIT_FLOW().chordpro,
        documents: [{ fileId: 5, name: 'Noten.pdf', type: 'pdf' }] as never,
      }),
      set: { viewSource: 5 },
    });
    expect(gruppen()).toEqual(['Anzeige']);
  });
});

describe('SongMenu – Ablauf der GEZEIGTEN Version (#1216)', () => {
  it('hat die gezeigte Version einen eigenen Ablauf, gilt ihrer – nicht der des Originals', () => {
    setup({
      song: song({
        chordpro: '{comment: Vers}\na',
        versions: [
          { key: 'akustik', name: 'Akustik', text: '{flow: Vers, Vers}\n{comment: Vers}\na' },
        ],
      } as Partial<SetlistSong>),
      set: { versionKey: 'akustik' },
      sprung: vi.fn(),
    });
    const leiste = within(screen.getByRole('group', { name: 'Ablauf' }));
    expect(leiste.getAllByRole('button').map((b) => b.textContent)).toEqual(['V', 'V']);
  });

  it('ein vertippter Ablauf (kein Teil passt) gilt als keiner – „Teile“ statt „Ablauf“', () => {
    setup({ song: song({ chordpro: '{flow: Refrain}\n{comment: Vers}\na' }) });
    expect(gruppen()).toEqual(['Teile', 'Anzeige']);
  });
});

describe('SongMenu – Seite „Ablauf“ (OS5: „Ablauf ändern“ nur hier)', () => {
  it('eigener Ablauf: „Auf meinem Blatt“ gilt sofort NUR für dieses Lied, das Menü bleibt – kein Speichern', async () => {
    const { ablaufAnzeige, ablaufJeLied } = await import('../utils/eigenerAblauf');
    const h = setup({ song: MIT_FLOW(), canEdit: false });
    tippe('Mehr ›');
    expect(screen.getByRole('dialog').textContent).toContain('Auf meinem Blatt');
    fireEvent.click(screen.getByText('Mit Ablaufhinweis'));
    expect(ablaufJeLied(7)).toBe('hinweis');
    expect(ablaufAnzeige(7)).toBe('hinweis');
    expect(ablaufAnzeige()).toBe('text'); // die Vorgabe für alle anderen Lieder bleibt (#1406)
    expect(h.onClose).not.toHaveBeenCalled();
    // Der Haken sitzt sofort an der neuen Stufe, die Seite bleibt.
    expect(
      screen.getByText('Mit Ablaufhinweis').closest('button')?.querySelector('svg'),
    ).toBeTruthy();
    expect(screen.getByText('Vorgabe').closest('button')?.querySelector('svg')).toBeNull();
    expect(screen.queryByText('Speichern')).toBeNull();
  });

  it('eigener Ablauf je Lied: erst festmachen, nur für dieses Lied; dieselbe Wahl noch einmal nicht', async () => {
    const { ablaufJeLied } = await import('../utils/eigenerAblauf');
    const h = setup({ song: MIT_FLOW() });
    h.onStilAendern.mockImplementation((aendern: () => void) => {
      expect(ablaufJeLied(7)).toBeNull();
      aendern();
    });
    tippe('Mehr ›');
    tippe(/^Vorgabe/);
    expect(h.onStilAendern).not.toHaveBeenCalled();
    tippe(/^Wie gesungen/);
    expect(h.onStilAendern.mock.calls).toHaveLength(1);
    expect(h.onStilAendern.mock.calls[0]).toHaveLength(1); // nicht „für alle“
    expect(ablaufJeLied(7)).toBe('gesungen');
    tippe(/^Wie gesungen/);
    expect(h.onStilAendern).toHaveBeenCalledTimes(1);
  });

  it('„Vorgabe“ zeigt die Wahl aus Einstellungen und nimmt die eigene Wahl heraus (#1406)', async () => {
    const { ablaufJeLied, setAblaufJeLied, setAblaufVorgabe } =
      await import('../utils/eigenerAblauf');
    setAblaufVorgabe('gesungen');
    setAblaufJeLied(7, 'text');
    const h = setup({ song: MIT_FLOW(), canEdit: false });
    tippe('Mehr ›');
    expect(screen.getByText('Vorgabe').closest('button')?.textContent).toContain(
      'Wie gesungen – aus Einstellungen',
    );
    fireEvent.click(screen.getByText('Vorgabe'));
    expect(ablaufJeLied(7)).toBeNull();
    expect(h.onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Vorgabe').closest('button')?.querySelector('svg')).toBeTruthy();
  });

  it('„Ablauf ändern …“ nur mit Recht – öffnet das Fenster und schließt', () => {
    const h = setup({ song: MIT_FLOW() });
    tippe('Mehr ›');
    fireEvent.click(screen.getByText('Ablauf ändern …'));
    expect(h.onOpenAblauf).toHaveBeenCalledTimes(1);
    expect(h.onClose).toHaveBeenCalledTimes(1);
    cleanup();
    setup({ song: MIT_FLOW(), canEdit: false });
    tippe('Mehr ›');
    expect(screen.queryByText('Ablauf ändern …')).toBeNull();
  });

  it('ohne eigenen Ablauf: Teile, ein Satz dazu und „Ablauf anlegen …“ – kein „Auf meinem Blatt“', () => {
    const h = setup({ song: OHNE_FLOW() });
    tippe('Mehr ›');
    expect(screen.getByText(/noch keinen eigenen Ablauf/)).toBeTruthy();
    expect(screen.queryByText('Auf meinem Blatt')).toBeNull();
    fireEvent.click(screen.getByText('Ablauf anlegen …'));
    expect(h.onOpenAblauf).toHaveBeenCalledTimes(1);
  });

  it('ohne eigenen Ablauf und ohne Recht gibt es kein „Mehr ›“ – die Seite hätte nichts zu bieten', () => {
    setup({ song: OHNE_FLOW(), canEdit: false });
    expect(screen.queryByRole('button', { name: 'Mehr ›' })).toBeNull();
  });

  it('mit „‹“ zurück in die Übersicht – schließt nicht', () => {
    const h = setup({ song: MIT_FLOW() });
    tippe('Mehr ›');
    tippe('Zurück');
    expect(gruppen()).toEqual(['Ablauf', 'Anzeige']);
    expect(h.onClose).not.toHaveBeenCalled();
  });
});

describe('SongMenu – Seite vom Blatt gehalten (OS5)', () => {
  it('„‹“ aus einem Fenster: das Menü beginnt auf der gehaltenen Seite; ein Wechsel meldet die neue', () => {
    const onSeite = vi.fn();
    render(
      <SongMenu
        song={song()}
        set={DEFAULT_SETTINGS}
        curKey="C"
        shapeKey="C"
        arrangements={[]}
        ablaufArrangementId={1}
        sections={[]}
        versions={VERSIONS}
        currentVersion={VERSIONS[0]}
        isOriginal
        hasVersions
        canEditSong
        seite="bearbeiten"
        onSeite={onSeite}
        onClose={vi.fn()}
        onOpenKeyPicker={vi.fn()}
        onOpenCapoPicker={vi.fn()}
        onSharePdf={vi.fn()}
        onEditCurrent={vi.fn()}
        onOpenFiles={vi.fn()}
        onOpenAblauf={vi.fn()}
        onStilAendern={vi.fn()}
        onEditSong={vi.fn()}
        onEditNotenblatt={vi.fn()}
        onNewVersion={vi.fn()}
        onDeleteVersion={vi.fn()}
        onRenameVersion={vi.fn()}
        onChange={vi.fn()}
        onSelectVersion={vi.fn()}
      />,
    );
    expect(screen.getByText('Dateien verwalten')).toBeTruthy();
    tippe('Zurück');
    expect(onSeite).toHaveBeenCalledWith('start');
  });
});

describe('SongMenu – Bearbeiten ›', () => {
  it('Notenblatt, eigene Version, Dateien, Lied und Arrangements – „Ablauf ändern“ steht nicht mehr hier', () => {
    setup({ song: MIT_FLOW() });
    tippe(/^Bearbeiten/);
    expect(
      within(screen.getByRole('dialog'))
        .getAllByRole('button')
        .map((b) => b.textContent)
        .filter((t) => t && !['Zurück', 'Schließen'].includes(t)),
    ).toEqual([
      'Notenblatt bearbeitenText des Liedes',
      'Eigene Version anlegen',
      'Dateien verwalten',
      'Lied und Arrangements …Name, Tonart, Autor, CCLI',
    ]);
    expect(screen.queryByText(/Ablauf ändern/)).toBeNull();
  });

  it('bei einer benannten Version heißt es „Version bearbeiten“, mit ihrem Namen daneben', () => {
    const h = setup({ set: { versionKey: 'akustik' } });
    tippe(/^Bearbeiten/);
    expect(screen.queryByText('Eigene Version anlegen')).toBeNull();
    fireEvent.click(screen.getByText('Version bearbeiten'));
    expect(h.onEditCurrent).toHaveBeenCalledTimes(1);
    expect(h.onClose).toHaveBeenCalledTimes(1);
  });

  /**
   * **Der Text des Liedes hat einen eigenen Eintrag** (#1231, Alwin 02.12.2026, Entwurf A): Vorher ging es nur über
   * „Stammdaten …“ › „Notenblatt bearbeiten“, und „Im Editor öffnen – als neue Version“ sah aus wie der Weg dorthin.
   */
  it('„Notenblatt bearbeiten“ öffnet das Original – auch an einer eigenen Version – und schließt', () => {
    const h = setup({ set: { versionKey: 'akustik' } });
    tippe(/^Bearbeiten/);
    fireEvent.click(screen.getByText('Notenblatt bearbeiten'));
    expect(h.onEditNotenblatt).toHaveBeenCalledTimes(1);
    expect(h.onEditCurrent).not.toHaveBeenCalled();
    expect(h.onClose).toHaveBeenCalledTimes(1);
  });

  /**
   * #321: Dateien verwalten **auch bei einem Dokument** – wer ein PDF ansieht, will genau dort ein neues hochladen
   * können. Der Editor ist an Akkorde gebunden, die Dateien bewusst nicht.
   */
  it('beim Dokument: nur Dateien und Lied und Arrangements', () => {
    const h = setup({ set: { viewSource: 4711 } });
    tippe(/^Bearbeiten/);
    expect(screen.queryByText('Notenblatt bearbeiten')).toBeNull();
    expect(screen.queryByText('Eigene Version anlegen')).toBeNull();
    fireEvent.click(screen.getByText('Dateien verwalten'));
    expect(h.onOpenFiles).toHaveBeenCalledTimes(1);
    expect(h.onClose).toHaveBeenCalledTimes(1);
  });
});

/**
 * **Anzeige als eine Reihe** (OS5, B3): Akkorde & Text · Nur Text · je Datei. Bis dahin lagen mehrere Dateien auf einer
 * Unterseite (Alwin, 30.10.2026: „Datei ist nicht immer pdf, manchmal auch jpg“ – deshalb mit Symbol und Namen).
 */
describe('SongMenu – Anzeige', () => {
  const PDF = { fileId: 99, name: 'Noten.pdf', type: 'pdf' };
  const JPG = { fileId: 98, name: 'Akkorde Gitarre.jpg', type: 'image' };
  const reihe = () => within(screen.getByRole('group', { name: 'Anzeige' }));

  it('ohne Dateien: Akkorde & Text und Nur Text, das Gezeigte gewählt', () => {
    setup({ set: { lyricsOnly: true } });
    const knoepfe = reihe().getAllByRole('button');
    expect(knoepfe.map((b) => b.textContent)).toEqual(['Akkorde & Text', 'Nur Text']);
    expect(knoepfe.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
  });

  it('mit Dateien: jede Datei in derselben Reihe; ein Tipp zeigt sie, das Menü bleibt', () => {
    const h = setup({ song: song({ documents: [PDF, JPG] as never }), set: { viewSource: 98 } });
    expect(
      reihe()
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Akkorde & Text', 'Nur Text', 'Noten.pdf', 'Akkorde Gitarre.jpg']);
    expect(
      reihe()
        .getByRole('button', { name: /Gitarre/ })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(reihe().getByRole('button', { name: /Noten/ }));
    expect(h.onChange).toHaveBeenCalledWith({ viewSource: 99 });
    expect(h.onClose).not.toHaveBeenCalled();
  });

  it('„Nur Text“ schaltet Anzeige UND Textmodus in EINEM Schritt', () => {
    // Beides zusammen ist wichtig: Ein Dokument-Lied muss beim Wechsel auf „Nur Text“ auch
    // wirklich auf die Akkord-Quelle zurückspringen.
    const h = setup({ song: song({ documents: [PDF] as never }), set: { viewSource: 99 } });
    fireEvent.click(reihe().getByRole('button', { name: /Nur Text/ }));
    expect(h.onChange).toHaveBeenCalledWith({ viewSource: 'chords', lyricsOnly: true });
    expect(h.onClose).not.toHaveBeenCalled();
  });
});

describe('SongMenu – Schließen', () => {
  it('„Als PDF teilen“ löst die Aktion aus UND schließt', () => {
    const h = setup();
    tippe(/Als PDF teilen/);
    expect(h.onSharePdf).toHaveBeenCalledTimes(1);
    expect(h.onClose).toHaveBeenCalledTimes(1);
  });

  it('ein Versionswechsel meldet den Schlüssel, das Menü bleibt', () => {
    const h = setup();
    tippe(/^Arrangement/);
    screen.getByText('Akustik').click();
    expect(h.onSelectVersion).toHaveBeenCalledWith('akustik');
    expect(h.onClose).not.toHaveBeenCalled();
  });

  it('„Neue Version…“ löst die Aktion aus UND schließt', () => {
    const h = setup();
    tippe(/^Arrangement/);
    screen.getByText('Neue Version…').click();
    expect(h.onNewVersion).toHaveBeenCalledTimes(1);
    expect(h.onClose).toHaveBeenCalledTimes(1);
  });

  it('der Klick daneben schließt, ohne etwas zu ändern', () => {
    const h = setup();
    // Gezielt die Fläche UM das Fenster – ein „erstes div"-Selektor wäre auch grün, wenn er das Fenster selbst
    // träfe, und würde damit nichts beweisen.
    const daneben = screen.getByRole('dialog').parentElement;
    expect(daneben).not.toBeNull();
    (daneben as HTMLElement).click();
    expect(h.onClose).toHaveBeenCalledTimes(1);
    expect(h.onChange).not.toHaveBeenCalled();
    expect(h.onSelectVersion).not.toHaveBeenCalled();
  });
});

describe('SongMenu – was zum angezeigten Inhalt passt', () => {
  it('ohne Bearbeitungsrecht fehlen Neue Version und das „⋯“ der Versionen', () => {
    setup({ canEdit: false, set: { versionKey: 'akustik' } });
    tippe(/^Arrangement/);
    expect(screen.queryByText('Neue Version…')).toBeNull();
    expect(screen.queryByRole('button', { name: '„Akustik“: mehr' })).toBeNull();
  });
});

/**
 * **Versionen direkt in der Liste umbenennen und löschen** (Alwin, 21.12.2026) – über ein „⋯“ je Version, auch wenn eine
 * andere gezeigt wird. Vorher ging Löschen nur für die gewählte („„X" löschen“ unter der Liste), Umbenennen nur im
 * Editor oder in „Dateien verwalten“.
 */
describe('SongMenu – „⋯“ je Version', () => {
  it('jede eigene Version hat ein „⋯“, das Original keins – auch wenn gerade das Original gezeigt wird', () => {
    setup({ set: { versionKey: 'original' } });
    tippe(/^Arrangement/);
    expect(screen.getByRole('button', { name: '„Akustik“: mehr' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '„Original“: mehr' })).toBeNull();
    // Die alte Lösch-Zeile unter der Liste gibt es nicht mehr – ein Weg, nicht zwei.
    expect(screen.queryByText(/löschen$/)).toBeNull();
  });

  it('ein Tipp aufs „⋯“ öffnet nur das Menü – die Version wird nicht gewählt, nichts schließt', () => {
    const h = setup({ set: { versionKey: 'original' } });
    tippe(/^Arrangement/);
    fireEvent.click(screen.getByRole('button', { name: '„Akustik“: mehr' }));
    expect(screen.getByRole('button', { name: /Umbenennen …/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Löschen …/ })).toBeTruthy();
    expect(h.onSelectVersion).not.toHaveBeenCalled();
    expect(h.onClose).not.toHaveBeenCalled();
  });

  it('„Umbenennen …“ meldet DIESE Version (nicht die gezeigte) – erst schließen, dann handeln', () => {
    const h = setup({ set: { versionKey: 'original' } });
    tippe(/^Arrangement/);
    fireEvent.click(screen.getByRole('button', { name: '„Akustik“: mehr' }));
    fireEvent.click(screen.getByRole('button', { name: /Umbenennen …/ }));
    expect(h.onRenameVersion).toHaveBeenCalledWith({ key: 'akustik', name: 'Akustik' });
    expect(h.onDeleteVersion).not.toHaveBeenCalled();
    expect(h.onClose.mock.invocationCallOrder[0]).toBeLessThan(
      h.onRenameVersion.mock.invocationCallOrder[0],
    );
  });

  it('„Löschen …“ meldet DIESE Version – erst schließen, dann handeln', () => {
    const h = setup({ set: { versionKey: 'original' } });
    tippe(/^Arrangement/);
    fireEvent.click(screen.getByRole('button', { name: '„Akustik“: mehr' }));
    fireEvent.click(screen.getByRole('button', { name: /Löschen …/ }));
    expect(h.onDeleteVersion).toHaveBeenCalledWith({ key: 'akustik', name: 'Akustik' });
    expect(h.onRenameVersion).not.toHaveBeenCalled();
    expect(h.onClose.mock.invocationCallOrder[0]).toBeLessThan(
      h.onDeleteVersion.mock.invocationCallOrder[0],
    );
  });
});

describe('SongMenu – was zum angezeigten Inhalt passt (Auskunft)', () => {
  it('nichts zu wählen (ein Arrangement, keine Versionen, kein Recht): die Kachel ist nur eine Auskunft', () => {
    setup({ canEdit: false, hasVersions: false });
    expect(screen.queryByRole('button', { name: /^Arrangement/ })).toBeNull();
    expect(kacheln()[2]).toBe('ArrangementStandard');
  });
});

/**
 * Wäre der Pfad zum CSS-Modul falsch, gäbe es keinen Fehler – CSS-Module liefern still `undefined`, und das Menü
 * stünde ohne Layout im Fenster (bis 29.10.2026 kam es aus `pages/ChordChart.module.scss`, jetzt `SongMenu.module.scss`).
 */
describe('CSS-Modul erreichbar', () => {
  it('die Einträge bekommen echte Klassennamen, nicht „undefined"', () => {
    setup();
    const cls = (
      screen.getByRole('button', { name: /Als PDF teilen/ }).parentElement as HTMLElement
    ).className;
    expect(cls).toBeTruthy();
    expect(cls).not.toContain('undefined');
  });
});

describe('SongMenu – Arrangement umschalten (#320)', () => {
  // Namen bewusst NICHT „Akustik": Die Test-Vorlage hat schon eine VERSION dieses Namens, und die
  // Verwechslung ist genau der Unterschied, den die Oberfläche erkennbar machen soll – Versionen
  // sind ChordPro-Dateien INNERHALB eines Arrangements.
  const arrs = [
    { arrangementId: 1, arrangementName: 'Band', key: null, bpm: null, isDefault: true },
    { arrangementId: 2, arrangementName: 'Unplugged', key: null, bpm: null, isDefault: false },
  ] as unknown as SongArrangementOption[];

  it('die Kachel nennt Arrangement und Version, dahinter die Auswahl', () => {
    setup({ arrangements: arrs, song: song({ arrangementId: 1 }) });
    expect(kacheln()[2]).toBe('ArrangementBandVersion: Original');
    tippe(/^Arrangement/);
    expect(screen.getByRole('dialog').textContent).toContain('Arrangement & Version');
    expect(screen.getByText('Band')).toBeTruthy();
    expect(screen.getByText('Unplugged')).toBeTruthy();
  });

  it('zeigt bei nur einem keine Auswahl – kein Bedienelement ohne Zweck', () => {
    setup({ arrangements: [arrs[0]], song: song({ arrangementId: 1 }) });
    tippe(/^Arrangement/);
    expect(screen.getByRole('dialog').textContent).not.toContain('Arrangement &');
    expect(screen.queryByText('Band')).toBeNull();
  });

  it('merkt eine Abweichung als Nummer', () => {
    const props = setup({ arrangements: arrs, song: song({ arrangementId: 1 }) });
    tippe(/^Arrangement/);
    screen.getByText('Unplugged').click();
    expect(props.onChange).toHaveBeenCalledWith({ arrangementId: 2 });
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('merkt die Wahl auf das Ablauf-Arrangement als „keine Wahl"', () => {
    // Sonst hielte die App an einer Nummer fest, die einmal die richtige war: Ändert das Team den
    // Ablauf später, soll die App wieder folgen.
    const props = setup({ arrangements: arrs, song: song({ arrangementId: 2 }) });
    tippe(/^Arrangement/);
    screen.getByText('Band').click();
    expect(props.onChange).toHaveBeenCalledWith({ arrangementId: null });
  });
});

/** **Zuletzt gesungen** oben im Lied-Menü (Alwin beim Planen, 30.10.2026). */
describe('SongMenu – zuletzt gesungen', () => {
  it('zeigt das Datum ganz oben, vor der Gruppe „Tonart“', () => {
    setup({ zuletzt: '2026-10-12' });
    const text = screen.getByRole('dialog').textContent ?? '';
    expect(text).toContain('Zuletzt gesungen12.10.2026');
    expect(text.indexOf('Zuletzt gesungen')).toBeLessThan(text.indexOf('Tonart'));
  });

  it('noch nie gesungen: „noch nie“', () => {
    setup({ zuletzt: null });
    expect(screen.getByRole('dialog').textContent).toContain('Zuletzt gesungennoch nie');
  });

  it('ohne Statistik (kein Recht, lädt, Fehler) keine Zeile – keine Behauptung', () => {
    setup();
    expect(screen.queryByText('Zuletzt gesungen')).toBeNull();
  });

  describe('Anmerkungen übernehmen (Anzeige, rechts)', () => {
    const KNOPF = /Anmerkungen übernehmen/;

    it('nur, wenn es etwas zu übernehmen gibt – ohne Aktion kein Eintrag', () => {
      setup();
      expect(screen.queryByRole('button', { name: KNOPF })).toBeNull();
    });

    it('bei einem Dokument nicht – die Zielseiten sind dann keine Akkordseiten', () => {
      setup({ set: { viewSource: 4711 }, anmerkungen: vi.fn() });
      expect(screen.queryByRole('button', { name: KNOPF })).toBeNull();
    });

    it('ein Tipp schließt das Menü und öffnet das Fenster', () => {
      const anmerkungen = vi.fn();
      const h = setup({ anmerkungen });
      fireEvent.click(screen.getByRole('button', { name: KNOPF }));
      expect(anmerkungen).toHaveBeenCalledTimes(1);
      expect(h.onClose).toHaveBeenCalledTimes(1);
    });
  });
});

describe('SongMenu – eigene Einträge im Ablauf (24.12.2026)', () => {
  const MIT_EIGENEM = () =>
    song({
      chordpro:
        '{flow: Vers, Zwischenspiel, Chorus}\n{comment: Vers}\n[C]a\n{comment: Chorus}\n[F]b',
    });
  const schalter = () =>
    screen.queryByRole<HTMLButtonElement>('button', { name: /Eigene Einträge auch im Blatt/ });
  beforeEach(() => localStorage.clear());

  it('das Kürzel ist kein Knopf; der Teil dahinter springt weiter an seine Stelle', async () => {
    const { setAblaufVorgabe } = await import('../utils/eigenerAblauf');
    setAblaufVorgabe('gesungen');
    const sprung = vi.fn();
    setup({ song: MIT_EIGENEM(), sprung });
    const leiste = within(screen.getByRole('group', { name: 'Ablauf' }));
    expect(leiste.getAllByRole('button').map((b) => b.textContent)).toEqual(['V', 'C']);
    fireEvent.click(leiste.getByText('Zw'));
    expect(sprung).not.toHaveBeenCalled();
    tippe('Chorus');
    expect(sprung).toHaveBeenCalledWith(1);
  });

  it('Schalter: erst festmachen (`onStilAendern`), dann umschalten – das Menü bleibt offen', async () => {
    const { eigeneImBlatt, setAblaufVorgabe } = await import('../utils/eigenerAblauf');
    setAblaufVorgabe('gesungen');
    const h = setup({ song: MIT_EIGENEM() });
    h.onStilAendern.mockImplementation((aendern: () => void) => {
      expect(eigeneImBlatt()).toBe(false);
      aendern();
    });
    tippe('Mehr ›');
    expect(schalter()!.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(schalter()!);
    expect(h.onStilAendern).toHaveBeenCalledTimes(1);
    expect(h.onStilAendern.mock.calls[0]?.[1]).toBe(true); // gilt für alle Lieder
    expect(schalter()!.getAttribute('aria-pressed')).toBe('true');
    expect(h.onClose).not.toHaveBeenCalled();
  });

  it('nicht „Wie gesungen“: gesperrt, mit Grund', () => {
    setup({ song: MIT_EIGENEM() });
    tippe('Mehr ›');
    expect(schalter()!.disabled).toBe(true);
    expect(schalter()!.textContent).toContain('Geht nur mit „Wie gesungen“');
  });

  it('ohne eigene Einträge kein Schalter', () => {
    setup({ song: MIT_FLOW() });
    tippe('Mehr ›');
    expect(schalter()).toBeNull();
  });
});

/**
 * Das Menü bleibt offen (28.12.2026) – dann müssen Haken und Kacheln sofort den neuen Stand zeigen. Der Rahmen hält die
 * Einstellungen wie das Blatt; das Lied bleibt absichtlich das alte, wie beim Arrangement, solange es noch lädt.
 */
describe('SongMenu – zeigt sofort den neuen Stand', () => {
  const arrs = [
    { arrangementId: 1, arrangementName: 'Band', key: null, bpm: null, isDefault: true },
    { arrangementId: 2, arrangementName: 'Unplugged', key: null, bpm: null, isDefault: false },
  ] as unknown as SongArrangementOption[];
  const nichts = () => {};

  function Rahmen() {
    const [set, setSet] = useState<SongSettings>(DEFAULT_SETTINGS);
    return (
      <SongMenu
        song={song()}
        set={set}
        curKey="C"
        shapeKey="C"
        arrangements={arrs}
        ablaufArrangementId={1}
        sections={[]}
        versions={VERSIONS}
        currentVersion={VERSIONS.find((v) => v.key === set.versionKey) ?? VERSIONS[0]}
        isOriginal={set.versionKey === 'original'}
        hasVersions
        canEditSong={false}
        onChange={(patch) => setSet((s) => ({ ...s, ...patch }))}
        onSelectVersion={(versionKey) => setSet((s) => ({ ...s, versionKey }))}
        onClose={nichts}
        onOpenKeyPicker={nichts}
        onOpenCapoPicker={nichts}
        onSharePdf={nichts}
        onEditCurrent={nichts}
        onOpenFiles={nichts}
        onOpenAblauf={nichts}
        onStilAendern={nichts}
        onEditSong={nichts}
        onEditNotenblatt={nichts}
        onNewVersion={nichts}
        onDeleteVersion={nichts}
        onRenameVersion={nichts}
      />
    );
  }
  const haken = (name: string) => !!screen.getByText(name).closest('button')?.querySelector('svg');

  it('Anzeige: der gewählte Knopf wechselt', () => {
    render(<Rahmen />);
    tippe(/Nur Text/);
    expect(screen.getByRole('button', { name: /Nur Text/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('Arrangement und Version: Haken sofort, auch die Kachel – noch bevor das Arrangement geladen ist', () => {
    render(<Rahmen />);
    tippe(/^Arrangement/);
    fireEvent.click(screen.getByText('Unplugged'));
    expect(haken('Unplugged')).toBe(true);
    expect(haken('Band')).toBe(false);
    fireEvent.click(screen.getByText('Akustik'));
    expect(haken('Akustik')).toBe(true);
    expect(haken('Original')).toBe(false);
    tippe('Zurück');
    expect(kacheln()[2]).toBe('ArrangementUnpluggedVersion: Akustik');
  });
});

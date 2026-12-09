// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import type { ArrangementFileEntry } from '@shared/types/index';
import { ArrangementFilesSheet } from './ArrangementFilesSheet';

/**
 * #321, Schritt 3: Die Dateiliste eines Arrangements.
 *
 * Der Schwerpunkt liegt auf den **drei leeren Fällen**, die sich für den Nutzer völlig verschieden
 * anfühlen und deshalb nicht gleich aussehen dürfen: „wird geladen", „konnte nicht laden" und
 * „wirklich keine Dateien". Eine stumme leere Liste ist in allen drei Fällen eine Sackgasse – genau
 * das ist an anderer Stelle schon einmal aufgefallen (#198, `SharersSheet`).
 *
 * Dazu die Zusage aus der Entscheidung: **Die Liste ist flach und zeigt ALLES**, auch was die App
 * bisher nirgends anzeigte.
 */
const DATEIEN: ArrangementFileEntry[] = [
  {
    fileId: 1,
    name: 'Treu.chordpro',
    label: 'Notenblatt (ChordPro)',
    size: 2048,
    kind: 'chordpro-original',
  },
  {
    fileId: 2,
    name: 'Treu — Akustik (App).chordpro',
    label: 'Version „Akustik"',
    size: 1024,
    kind: 'chordpro-version',
  },
  { fileId: 3, name: 'Treu - E.pdf', label: 'Treu - E.pdf', size: 412 * 1024, kind: 'pdf' },
  { fileId: 4, name: 'probe.mp3', label: 'probe.mp3', size: null, kind: 'other' },
];

function setup(over: Partial<Parameters<typeof ArrangementFilesSheet>[0]> = {}) {
  const h = {
    onDownload: vi.fn(),
    onUpload: vi.fn(),
    onDelete: vi.fn(),
    onRename: vi.fn(),
    onSongSelect: vi.fn(),
    onAkkordblatt: vi.fn(),
    onClose: vi.fn(),
  };
  render(
    <ArrangementFilesSheet
      arrangementName="Test"
      files={DATEIEN}
      laedt={false}
      angehalten={false}
      fehler={null}
      laedtHoch={false}
      songSelect={null}
      {...h}
      {...over}
    />,
  );
  return h;
}

afterEach(cleanup);

describe('ArrangementFilesSheet – die flache Liste', () => {
  it('zeigt ALLE Dateien, auch die bisher unsichtbaren', () => {
    setup();
    // Über Teiltreffer, weil Name und Größe in einer Zeile stehen können – und über `getAllByText`,
    // weil bei PDF/Bild Überschrift UND Löschknopf-Beschriftung den Namen enthalten.
    for (const d of DATEIEN) {
      expect(screen.getAllByText((t) => t.includes(d.name)).length).toBeGreaterThan(0);
    }
  });

  it('nennt das Arrangement im Titel – sonst ist unklar, wessen Dateien man sieht', () => {
    setup();
    expect(screen.getByText('Dateien – Test')).toBeTruthy();
  });

  /**
   * Von Alwin gemeldet (11.08.2026): Die technischen Dateinamen als Überschrift und ein „· –" am
   * Ende jeder Zeile sahen unschön aus. Jetzt steht oben die sprechende Bezeichnung, der Dateiname
   * klein darunter – damit man die Datei in ChurchTools trotzdem wiederfindet.
   */
  it('zeigt oben die sprechende Bezeichnung, den Dateinamen darunter', () => {
    setup();
    expect(screen.getByText('Notenblatt (ChordPro)')).toBeTruthy();
    expect(screen.getByText('Version „Akustik"')).toBeTruthy();
    // Der echte Dateiname bleibt sichtbar – sonst findet man die Datei in ChurchTools nicht.
    expect(screen.getByText(/Treu\.chordpro/)).toBeTruthy();
    expect(screen.getByText(/Treu — Akustik \(App\)\.chordpro/)).toBeTruthy();
  });

  it('bei PDF und Bild bleibt der Dateiname die Überschrift – er sagt mehr als „PDF"', () => {
    setup();
    expect(screen.getByText('Treu - E.pdf')).toBeTruthy();
    expect(screen.getByText('PDF · 412 KB')).toBeTruthy();
  });

  it('lässt eine unbekannte Größe WEG, statt einen Gedankenstrich zu zeigen', () => {
    // Genau die Meldung von Alwin: ChurchTools liefert die Größe nicht immer mit, und „· –" sah aus
    // wie ein Fehler. Wo nichts bekannt ist, gehört auch nichts hin.
    setup();
    expect(screen.getByText('Datei')).toBeTruthy();
    expect(screen.queryByText(/·\s*–/)).toBeNull();
  });

  it('meldet die angetippte Datei vollständig zurück', () => {
    const { onDownload } = setup();
    screen.getByText('Treu - E.pdf').click();
    expect(onDownload).toHaveBeenCalledWith(DATEIEN[2]);
  });
});

describe('ArrangementFilesSheet – die drei leeren Fälle sehen verschieden aus', () => {
  it('lädt: sagt, dass geladen wird', () => {
    setup({ laedt: true, files: [] });
    expect(screen.getByText('Dateien werden geladen …')).toBeTruthy();
    expect(screen.queryByText('In diesem Arrangement liegen keine Dateien.')).toBeNull();
  });

  it('Fehlschlag: nennt ihn, statt „keine Dateien" zu behaupten', () => {
    // Das ist der wichtigste der drei: „konnte nicht laden" als „keine Dateien" darzustellen wäre
    // eine falsche Aussage über ChurchTools – man würde anfangen, die fehlende Datei zu suchen.
    setup({ files: [], fehler: 'Die Dateien konnten nicht geladen werden.' });
    expect(screen.getByText('Die Dateien konnten nicht geladen werden.')).toBeTruthy();
    expect(screen.queryByText('In diesem Arrangement liegen keine Dateien.')).toBeNull();
  });

  it('wirklich leer: sagt es ausdrücklich', () => {
    setup({ files: [] });
    expect(screen.getByText('In diesem Arrangement liegen keine Dateien.')).toBeTruthy();
  });

  it('angehalten: nennt die fehlende Verbindung, statt endlos „wird geladen" zu zeigen', () => {
    // Beim Durchklicken gemessen (11.08.2026): React Query hält den zweiten Versuch an, wenn der
    // Server als unerreichbar gilt – `isPending` bleibt dann für immer true, ein Fehler entsteht
    // NIE. Ohne diesen Fall stand „Dateien werden geladen …" endlos da.
    setup({ files: [], laedt: true, angehalten: true });
    expect(
      screen.getByText(/Keine Verbindung zum Server\. Die Dateien erscheinen, sobald/),
    ).toBeTruthy();
    expect(screen.queryByText('Dateien werden geladen …')).toBeNull();
  });

  it('angehalten schlägt auch die leere Liste – „keine Dateien" wäre eine falsche Aussage', () => {
    setup({ files: [], angehalten: true });
    expect(screen.queryByText('In diesem Arrangement liegen keine Dateien.')).toBeNull();
  });

  it('bei einem Fehlschlag wird keine halbe Liste gezeigt', () => {
    // Sonst hielte man den Rest für vollständig.
    setup({ fehler: 'Fehlgeschlagen.' });
    expect(screen.queryByText('Treu.chordpro')).toBeNull();
  });
});

describe('ArrangementFilesSheet – Hochladen und Löschen (#321, Schritt 4)', () => {
  it('der Papierkorb löscht, die Zeile selbst lädt herunter', () => {
    // Zwei getrennte Ziele in einer Zeile: Wer herunterladen will, darf nicht löschen. Deshalb hier
    // BEIDE Wege einzeln geprüft und nicht nur einer stellvertretend.
    const h = setup();
    screen.getByLabelText('„Treu - E.pdf" löschen').click();
    expect(h.onDelete).toHaveBeenCalledWith(DATEIEN[2]);
    expect(h.onDownload).not.toHaveBeenCalled();

    screen.getByText('Treu - E.pdf').click();
    expect(h.onDownload).toHaveBeenCalledWith(DATEIEN[2]);
    expect(h.onDelete).toHaveBeenCalledTimes(1);
  });

  it('jede Datei hat einen eigenen Löschknopf – auch die Quelle des Notenblatts', () => {
    // Die flache Liste ist so entschieden. Der Test hält fest, dass hier nichts heimlich ausgenommen
    // ist: Der Schutz liegt allein im Wortlaut der Rückfrage (siehe `loeschFrage`).
    setup();
    for (const d of DATEIEN) expect(screen.getByLabelText(`„${d.name}" löschen`)).toBeTruthy();
  });

  it('der Stift benennt um – und nur er (31.10.2026)', () => {
    // Drei Ziele in einer Zeile: herunterladen, umbenennen, löschen. Jeder Knopf trifft nur seins.
    const h = setup();
    screen.getByLabelText('„Treu - E.pdf" umbenennen').click();
    expect(h.onRename).toHaveBeenCalledWith(DATEIEN[2]);
    expect(h.onDelete).not.toHaveBeenCalled();
    expect(h.onDownload).not.toHaveBeenCalled();
  });

  it('aus dem Lied-Menü geöffnet: „‹“ führt dorthin zurück, unten kein „Schließen“ mehr (02.11.2026)', () => {
    const zurueck = vi.fn();
    const h = setup({ zurueck });
    screen.getByRole('button', { name: 'Zurück' }).click();
    expect(zurueck).toHaveBeenCalledOnce();
    expect(h.onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Schließen' })).toBeNull();
  });

  it('jede Datei hat einen Stift – auch Versionen und das Original', () => {
    // Versionen gehen dahinter einen anderen Weg (`useArrangementDateien`), aber angeboten wird es überall.
    setup();
    for (const d of DATEIEN) expect(screen.getByLabelText(`„${d.name}" umbenennen`)).toBeTruthy();
  });

  it('meldet eine ausgewählte Datei nach oben', () => {
    const h = setup();
    const feld = document.querySelector('input[type="file"]') as HTMLInputElement;
    const datei = new File(['x'], 'neu.pdf', { type: 'application/pdf' });
    Object.defineProperty(feld, 'files', { value: [datei], configurable: true });
    feld.dispatchEvent(new Event('change', { bubbles: true }));
    expect(h.onUpload).toHaveBeenCalledWith(datei);
  });

  it('während des Hochladens ist der Knopf beschäftigt und nicht anklickbar', () => {
    // Sonst schickt ein zweiter Tipp dieselbe Datei ein zweites Mal – und ein Upload ist nicht
    // idempotent, sie läge danach doppelt in ChurchTools.
    setup({ laedtHoch: true });
    const knopf = screen.getByText<HTMLButtonElement>('Wird hochgeladen …');
    expect(knopf.disabled).toBe(true);
    expect(screen.queryByText('Datei hinzufügen …')).toBeNull();
  });

  it('ohne vorliegende Liste gibt es kein Hinzufügen', () => {
    // Ohne die Liste kann die Prüfung nicht wissen, ob es den Namen schon gibt – der Upload würde
    // stillschweigend ein Doppel anlegen.
    setup({ files: [], laedt: true });
    expect(screen.queryByText('Datei hinzufügen …')).toBeNull();
    setup({ files: [], fehler: 'Fehlgeschlagen.' });
    expect(screen.queryByText('Datei hinzufügen …')).toBeNull();
  });

  it('bei leerem Arrangement kann man trotzdem hinzufügen', () => {
    // Sonst wäre ein leeres Arrangement eine Sackgasse – genau dort will man die erste Datei ablegen.
    setup({ files: [] });
    expect(screen.getByText('Datei hinzufügen …')).toBeTruthy();
  });
});

/**
 * #322, Schritt 9: „Notenblatt aus SongSelect holen".
 *
 * Der Einstieg erscheint **nur**, wenn beides da ist – die SongSelect-Lizenz der Gemeinde und eine
 * CCLI-Nummer am Lied. Ein Knopf, der ohne eines von beidem immer scheitert, ist schlimmer als
 * keiner. Deshalb ist `songSelect` eine Angabe, die auch `null` sein darf, und kein Ja/Nein.
 */
describe('ArrangementFilesSheet – aus SongSelect holen', () => {
  it('zeigt den Knopf nicht ohne Lizenz oder CCLI-Nummer', () => {
    setup({ songSelect: null });
    expect(screen.queryByText(/SongSelect/)).toBeNull();
  });

  /** Ein Arrangement ohne Notenblatt – der Fall, in dem der Knopf wirklich etwas bringt. */
  const OHNE_NOTENBLATT = DATEIEN.filter((f) => f.kind !== 'chordpro-original');

  it('zeigt ihn, wenn noch kein Notenblatt da ist, und meldet den Klick', () => {
    const h = setup({
      songSelect: { songNumber: 4328979, laeuft: false },
      files: OHNE_NOTENBLATT,
    });
    screen.getByText('Notenblatt aus SongSelect holen …').click();
    expect(h.onSongSelect).toHaveBeenCalledTimes(1);
  });

  /**
   * Von Alwin gefragt: „Wofür laden wir das Notenblatt? ChordPro war doch schon da?" – und er hatte
   * recht. Liegt schon eines im Arrangement, ersetzt der Knopf es durch dasselbe. Er tut nichts und
   * lädt trotzdem zum Drücken ein.
   */
  it('nurLiedtext (#1262): der Eintrag heißt „Liedtext aus SongSelect holen …“ – gleiche Bedingungen, gleicher Klick', () => {
    const h = setup({
      songSelect: { songNumber: 4328979, laeuft: false, nurLiedtext: true },
      files: OHNE_NOTENBLATT,
    });
    expect(screen.queryByText('Notenblatt aus SongSelect holen …')).toBeNull();
    screen.getByText('Liedtext aus SongSelect holen …').click();
    expect(h.onSongSelect).toHaveBeenCalledTimes(1);
    cleanup();
    // Mit Notenblatt: weder das eine noch das andere.
    setup({ songSelect: { songNumber: 4328979, laeuft: false, nurLiedtext: true } });
    expect(screen.queryByText('Liedtext aus SongSelect holen …')).toBeNull();
  });

  it('zeigt ihn NICHT, wenn schon ein Notenblatt im Arrangement liegt', () => {
    setup({ songSelect: { songNumber: 4328979, laeuft: false } }); // DATEIEN enthält das Original
    expect(screen.queryByText('Notenblatt aus SongSelect holen …')).toBeNull();
  });

  it('ist während des Holens beschäftigt und nicht anklickbar', () => {
    // Sonst löst ein zweiter Tipp denselben Abruf noch einmal aus – und der ist nicht idempotent.
    setup({ songSelect: { songNumber: 4328979, laeuft: true }, files: OHNE_NOTENBLATT });
    expect(screen.getByText<HTMLButtonElement>('Wird geholt …').disabled).toBe(true);
    expect(screen.queryByText('Notenblatt aus SongSelect holen …')).toBeNull();
  });

  it('erscheint nicht, solange die Liste nicht vorliegt', () => {
    // Ohne die Liste wüsste niemand, ob schon ein Notenblatt da ist, das ersetzt würde.
    setup({ songSelect: { songNumber: 4328979, laeuft: false }, files: [], laedt: true });
    expect(screen.queryByText(/SongSelect/)).toBeNull();
  });
});

/**
 * #1223: „Akkordblatt (PDF) aus SongSelect holen …" – **zusätzlich**, nichts wird ersetzt. Darum steht der Knopf unter
 * derselben Bedingung wie der Notenblatt-Knopf (Lizenz UND CCLI-Nummer, Liste liegt vor), aber **auch dann, wenn schon
 * ein Notenblatt da ist** – das Notenblatt-Holen würde dann dasselbe nur noch einmal holen, das PDF ist etwas Neues.
 */
describe('ArrangementFilesSheet – Akkordblatt aus SongSelect', () => {
  const AKKORD = 'Akkordblatt (PDF) aus SongSelect holen …';

  it('zeigt den Knopf nicht ohne Lizenz oder CCLI-Nummer', () => {
    setup({ songSelect: null });
    expect(screen.queryByText(AKKORD)).toBeNull();
  });

  it('zeigt ihn auch, wenn schon ein Notenblatt da ist, und meldet den Klick', () => {
    const h = setup({ songSelect: { songNumber: 4328979, laeuft: false } }); // DATEIEN enthält das Original
    expect(screen.queryByText('Notenblatt aus SongSelect holen …')).toBeNull();
    screen.getByText(AKKORD).click();
    expect(h.onAkkordblatt).toHaveBeenCalledTimes(1);
    expect(h.onSongSelect).not.toHaveBeenCalled();
  });

  it('steht unter dem Notenblatt-Knopf, wenn beide da sind', () => {
    setup({
      songSelect: { songNumber: 4328979, laeuft: false },
      files: DATEIEN.filter((f) => f.kind !== 'chordpro-original'),
    });
    const noten = screen.getByText('Notenblatt aus SongSelect holen …');
    const akkord = screen.getByText(AKKORD);
    expect(noten.compareDocumentPosition(akkord) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('erscheint nicht, solange die Liste nicht vorliegt', () => {
    setup({ songSelect: { songNumber: 4328979, laeuft: false }, files: [], laedt: true });
    expect(screen.queryByText(AKKORD)).toBeNull();
  });

  // #1285: nur ein ausdrückliches „SongSelect hat keines“ blendet ihn aus.
  it('hatAkkordblatt: false → kein Akkordblatt-Eintrag, das Notenblatt bleibt', () => {
    setup({
      songSelect: { songNumber: 4328979, laeuft: false, hatAkkordblatt: false },
      files: DATEIEN.filter((f) => f.kind !== 'chordpro-original'),
    });
    expect(screen.queryByText(AKKORD)).toBeNull();
    screen.getByText('Notenblatt aus SongSelect holen …');
  });

  it.each([true, undefined])(
    'hatAkkordblatt: %s (da/unbekannt) → Eintrag bleibt',
    (hatAkkordblatt) => {
      setup({ songSelect: { songNumber: 4328979, laeuft: false, hatAkkordblatt } });
      screen.getByText(AKKORD);
    },
  );
});

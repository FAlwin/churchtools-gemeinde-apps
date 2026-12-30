// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { pdfOptionsForSong } from './chartPdfOptions';
import { loadSongPdfOpts } from './songPdfOpts';
import { DEFAULT_SETTINGS, type SongSettings } from './chartSettings';
import type { SetlistSong } from '@shared/types/index';
import {
  setAblaufJeLied,
  setAblaufVorgabe,
  setAblaufSchrift,
  setEigeneImBlatt,
} from './eigenerAblauf';
import { generateChordPdf, lageStempel } from '@ui/lied/chordPdf';
import { vi } from 'vitest';
import { jsPDF } from 'jspdf';

/**
 * #197: Die Umrechnung Einstellungen → PDF-Optionen lag inline im Render von `ChordChart`. Als
 * reine Funktion ist vor allem die Tonart-Rechnung prüfbar – ein Vorzeichenfehler beim Kapo
 * transponiert das ganze Liederheft falsch, und das fällt erst im Gottesdienst auf.
 */
const song = (over: Partial<SetlistSong> = {}): SetlistSong =>
  ({
    id: 1,
    originalKey: 'C',
    targetKey: 'D',
    chordpro: '[C]Text',
    versions: [],
    documents: [],
    ...over,
  }) as unknown as SetlistSong;

const settings = (over: Partial<SongSettings> = {}): SongSettings => ({
  ...DEFAULT_SETTINGS,
  ...over,
});

describe('pdfOptionsForSong – Tonart und Kapo', () => {
  it('ohne eigene Wahl gilt die Ziel-Tonart aus ChurchTools', () => {
    const o = pdfOptionsForSong(song({ originalKey: 'C', targetKey: 'D' }), settings());
    expect(o.semitones).toBe(2); // C → D
    expect(o.displayKey).toBe('D');
  });

  it('„(Original …)“ setzt nur die Editor-Vorschau – nie Blatt und Teilen', () => {
    const o = pdfOptionsForSong(song({ originalKey: 'C', targetKey: 'D' }), settings({ key: 'F' }));
    expect(o).not.toHaveProperty('originalImKopf');
  });

  it('eine selbst gewählte Tonart schlägt die Ziel-Tonart', () => {
    const o = pdfOptionsForSong(song({ originalKey: 'C', targetKey: 'D' }), settings({ key: 'F' }));
    expect(o.semitones).toBe(5); // C → F
    expect(o.displayKey).toBe('F');
  });

  it('Kapo wird ABGEZOGEN (Kapo 2 = zwei Halbtöne tiefer notieren)', () => {
    // Der Kapo hebt die Saiten an; damit es klingend passt, muss die Notation tiefer sein.
    const o = pdfOptionsForSong(song({ originalKey: 'C', targetKey: 'D' }), settings({ capo: 2 }));
    expect(o.semitones).toBe(0);
  });

  it('Kapo und Tonartwahl greifen zusammen', () => {
    const o = pdfOptionsForSong(
      song({ originalKey: 'C', targetKey: 'C' }),
      settings({ key: 'E', capo: 4 }),
    );
    expect(o.semitones).toBe(0); // C→E = +4, Kapo 4 → 0
  });

  it('ohne Transposition bleibt es bei 0', () => {
    const o = pdfOptionsForSong(song({ originalKey: 'G', targetKey: 'G' }), settings());
    expect(o.semitones).toBe(0);
  });
});

describe('pdfOptionsForSong – Darstellung', () => {
  it('rechnet die Bildschirm-Schriftgröße in Punkt um', () => {
    expect(pdfOptionsForSong(song(), settings({ fontSize: 20 })).fontPt).toBe(12); // 20 * 0,6
  });

  it('geht nie unter 8 pt (sonst auf dem Notenständer unlesbar)', () => {
    expect(pdfOptionsForSong(song(), settings({ fontSize: 4 })).fontPt).toBe(8);
  });

  it('reicht Spalten, Nur-Text und Abschnitts-Versatz durch', () => {
    const secShift = { 0: 1, 2: -1 };
    const o = pdfOptionsForSong(song(), settings({ cols: 2, lyricsOnly: true, secShift }));
    expect(o.cols).toBe(2);
    expect(o.lyricsOnly).toBe(true);
    expect(o.sectionSemitones).toEqual(secShift);
  });

  it('nimmt das Logo entgegen und ist ohne Logo zufrieden', () => {
    expect(pdfOptionsForSong(song(), settings(), 'data:image/png;base64,AAA').logo).toBe(
      'data:image/png;base64,AAA',
    );
    expect(pdfOptionsForSong(song(), settings()).logo).toBeNull();
  });
});

/**
 * #239: Es gab DREI Fassungen der PDF-Optionen – `pdfOptionsForSong`, `loadSongPdfOpts` (mit
 * eigenem Speicher-Lesen) und ein Inline-Block in `ChordChart` für „Als PDF teilen", dem der
 * Kapo-Abzug fehlte. Jetzt führt alles hierher. Diese Tests halten fest, dass der Weg über den
 * Speicher (Ablauf-PDF) zum selben Ergebnis kommt wie der direkte.
 */
describe('loadSongPdfOpts – derselbe Weg über den Speicher (#239)', () => {
  const SONG_ID = 42;

  beforeEach(() => localStorage.clear());

  it('liest Tonart und Kapo und zieht den Kapo ab – wie pdfOptionsForSong', () => {
    localStorage.setItem(`worship_key_${SONG_ID}_original`, 'D');
    localStorage.setItem(`worship_capo_${SONG_ID}_original`, '2');
    const s = song({ id: SONG_ID, originalKey: 'C', targetKey: 'C' });

    const ueberSpeicher = loadSongPdfOpts(s);
    const direkt = pdfOptionsForSong(s, settings({ key: 'D', capo: 2 }));
    expect(ueberSpeicher.semitones).toBe(direkt.semitones);
    expect(ueberSpeicher.semitones).toBe(0); // C→D = +2, Kapo 2 → 0
    expect(ueberSpeicher.displayKey).toBe('D');
  });

  it('ohne gespeicherte Werte gilt die Ziel-Tonart aus ChurchTools', () => {
    const o = loadSongPdfOpts(song({ id: SONG_ID, originalKey: 'C', targetKey: 'E' }));
    expect(o.semitones).toBe(4);
    expect(o.displayKey).toBe('E');
  });

  it('fällt ohne Ziel-Tonart auf die Original-Tonart zurück (statt auf nichts)', () => {
    const o = loadSongPdfOpts(song({ id: SONG_ID, originalKey: 'G', targetKey: '' }));
    expect(o.semitones).toBe(0);
    expect(o.displayKey).toBe('G');
  });

  it('Unsinn im Speicher zerstört das Blatt nicht (kein NaN im Versatz)', () => {
    // Ein NaN hier hätte jsPDF ein unbrauchbares Dokument liefern lassen.
    localStorage.setItem(`worship_capo_${SONG_ID}_original`, 'kaputt');
    localStorage.setItem(`worship_fs_${SONG_ID}_original`, 'auch-kaputt');
    const o = loadSongPdfOpts(song({ id: SONG_ID, originalKey: 'C', targetKey: 'C' }));
    expect(Number.isNaN(o.semitones)).toBe(false);
    expect(o.semitones).toBe(0);
    expect(o.fontPt).toBe(12); // 20 * 0,6 = 12 (Rückfall auf die Standardgröße)
  });

  it('übernimmt Spalten, Nur-Text und Abschnitts-Transponierung aus dem Speicher', () => {
    localStorage.setItem(`worship_cols_${SONG_ID}_original`, '2');
    localStorage.setItem(`worship_lyrics_${SONG_ID}_original`, '1');
    localStorage.setItem(`worship_secshift_${SONG_ID}_original`, JSON.stringify({ 1: 2 }));
    const o = loadSongPdfOpts(song({ id: SONG_ID }));
    expect(o.cols).toBe(2);
    expect(o.lyricsOnly).toBe(true);
    expect(o.sectionSemitones).toEqual({ 1: 2 });
  });
});

/**
 * #398: Der Versatz wird von der Tonart aus gerechnet, in der DIESE Version notiert ist.
 *
 * Vorher galt `originalKey` für alle Versionen: Eine in D geschriebene Fassung eines G-Liedes,
 * angezeigt in D, wurde um G→D = 7 Halbtöne verschoben – und stand dann in A.
 */
describe('pdfOptionsForSong – Tonart je Version (#398)', () => {
  const mitVersion = () =>
    song({
      originalKey: 'G',
      targetKey: 'G',
      versions: [{ key: 'akustik', name: 'Akustik', text: '{key: D}\n[D]x', writtenKey: 'D' }],
    });

  it('rechnet für eine Version in D von D aus – Anzeige in D heißt 0 Halbtöne', () => {
    const o = pdfOptionsForSong(mitVersion(), settings({ versionKey: 'akustik', key: 'D' }));
    expect(o.semitones).toBe(0);
  });

  it('für dieselbe Version in G sind es −5 (D→G nach unten, hier als 7 aufwärts)', () => {
    const o = pdfOptionsForSong(mitVersion(), settings({ versionKey: 'akustik', key: 'G' }));
    expect(o.semitones).toBe(5); // D → G = 5 Halbtöne
  });

  it('das Original rechnet weiter von originalKey', () => {
    const o = pdfOptionsForSong(mitVersion(), settings({ versionKey: 'original', key: 'D' }));
    expect(o.semitones).toBe(7); // G → D
  });
});

/**
 * #1216: Der eigene Ablauf (`{flow: …}`) steht nur auf dem Blatt, wenn die Person ihn eingeschaltet hat. Gelesen wird
 * der Schalter NUR in `pdfOptionsForSong` – darüber laufen Bildschirm, „Als PDF teilen“ und (über `loadSongPdfOpts`) das
 * Ablauf-PDF. Geprüft wird bis zum fertigen Blatt: Optionen aus diesen Wegen in `generateChordPdf`.
 */
describe('#1216 – eigener Ablauf nach persönlicher Auswahl', () => {
  const FLOW = song({
    id: 77,
    title: 'Lied',
    author: '',
    chordpro: '{flow: Chorus, Vers, Chorus}\n{comment: Vers}\n[C]v\n{comment: Chorus}\n[C]c',
  });

  /** Was `generateChordPdf` mit diesen Optionen aufs Blatt schreibt. */
  function geschrieben(opts: Parameters<typeof generateChordPdf>[1]): string[] {
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const texte: string[] = [];
    const echt = doc.text.bind(doc);
    const spion = vi.spyOn(doc, 'text').mockImplementation(((
      t: string | string[],
      ...rest: unknown[]
    ) => {
      texte.push(...(Array.isArray(t) ? t : [t]));
      return (echt as (...a: unknown[]) => typeof doc)(t, ...rest);
    }) as typeof doc.text);
    generateChordPdf(FLOW, { ...opts, logo: null }, doc);
    spion.mockRestore();
    return texte;
  }

  beforeEach(() => localStorage.clear());

  /** Was beide Wege (Bildschirm/Teilen über `pdfOptionsForSong`, Ablauf-PDF über `loadSongPdfOpts`) aufs Blatt schreiben. */
  function beideWege() {
    expect(loadSongPdfOpts(FLOW).eigenerAblauf).toBe(
      pdfOptionsForSong(FLOW, settings()).eigenerAblauf,
    );
    return [geschrieben(pdfOptionsForSong(FLOW, settings())), geschrieben(loadSongPdfOpts(FLOW))];
  }
  const teile = (t: string[]) => t.filter((x) => x === 'VERS' || x === 'CHORUS');

  it('Vorgabe „Wie im Text“: wie im Text ohne Kopfzeile', () => {
    expect(pdfOptionsForSong(FLOW, settings()).eigenerAblauf).toBe('text');
    for (const t of beideWege()) {
      expect(t.some((x) => x === 'Ablauf')).toBe(false);
      expect(teile(t)).toEqual(['VERS', 'CHORUS']);
    }
  });

  it('„Mit Ablaufhinweis“: Kopfzeile, die Teile aber einmal wie im Text', () => {
    setAblaufVorgabe('hinweis');
    for (const t of beideWege()) {
      expect(t).toEqual(expect.arrayContaining(['Ablauf', '  Chorus – Vers – Chorus']));
      expect(teile(t)).toEqual(['VERS', 'CHORUS']);
    }
  });

  it('#1221 Kürzel: beide Wege tragen die persönliche Wahl bis aufs Blatt', () => {
    setAblaufVorgabe('hinweis');
    expect(pdfOptionsForSong(FLOW, settings()).ablaufSchrift).toBe('dezent');
    setAblaufSchrift('kuerzel');
    for (const t of beideWege()) {
      expect(t).toContain('Ablauf');
      expect(t.some((x) => x.includes('Chorus – Vers'))).toBe(false);
      expect(t).toEqual(expect.arrayContaining(['C', 'V']));
    }
    expect(loadSongPdfOpts(FLOW).ablaufSchrift).toBe('kuerzel');
    setAblaufSchrift('gross');
    expect(pdfOptionsForSong(FLOW, settings()).ablaufSchrift).toBe('gross');
    expect(loadSongPdfOpts(FLOW).ablaufSchrift).toBe('gross');
    setAblaufSchrift('dezent');
  });

  it('„Wie gesungen“: Kopfzeile und Teile in Ablauf-Reihenfolge, Wiederholung ausgeschrieben', () => {
    setAblaufVorgabe('gesungen');
    for (const t of beideWege()) {
      expect(t).toEqual(expect.arrayContaining(['Ablauf', '  Chorus – Vers – Chorus']));
      expect(teile(t)).toEqual(['CHORUS', 'VERS', 'CHORUS']);
    }
  });
});

describe('Ablauf je Lied (18.12.2026)', () => {
  const LIED = song();
  beforeEach(() => localStorage.clear());

  it('die Wahl am Lied geht der Vorgabe vor – auf Bildschirm, Teilen und Ablauf-PDF', () => {
    setAblaufVorgabe('gesungen');
    setAblaufJeLied(LIED.id, 'text');
    expect(pdfOptionsForSong(LIED, settings()).eigenerAblauf).toBe('text');
    expect(loadSongPdfOpts(LIED).eigenerAblauf).toBe('text');
    // Ein anderes Lied folgt weiter der Vorgabe.
    expect(pdfOptionsForSong({ ...LIED, id: LIED.id + 1 }, settings()).eigenerAblauf).toBe(
      'gesungen',
    );
    setAblaufJeLied(LIED.id, null);
    expect(pdfOptionsForSong(LIED, settings()).eigenerAblauf).toBe('gesungen');
    setAblaufVorgabe('text');
  });
});

describe('Teilen und Drucken bleiben hell (OS3)', () => {
  it('auch mit dunklem Blatt auf dem Gerät setzen die Optionen fürs Teilen NIE „dunkel“', () => {
    localStorage.setItem('worship:blatt', 'dunkel');
    try {
      expect(pdfOptionsForSong(song(), settings()).dunkel).toBeUndefined();
      expect(loadSongPdfOpts(song()).dunkel).toBeUndefined();
    } finally {
      localStorage.removeItem('worship:blatt');
    }
  });
});

/**
 * **Akkord ohne Kapo** (OS5): Bildschirm, Teilen und Drucken laufen alle durch `pdfOptionsForSong` – auch der Weg über
 * den Speicher (`loadSongPdfOpts`, Ablauf-PDF). Beide müssen den Kapo und die Konto-Einstellung tragen.
 */
describe('Akkord ohne Kapo – Bildschirm, Teilen und Drucken gleich (OS5)', () => {
  beforeEach(() => localStorage.clear());

  it('Vorgabe: Kapo im Kopf, klingender Akkord „Nicht zeigen“', () => {
    const o = pdfOptionsForSong(song(), settings({ capo: 2 }));
    expect(o.kapo).toBe(2);
    expect(o.ohneKapo?.stelle).toBe('aus');
  });

  it('die gewählte Einstellung gilt auf beiden Wegen; die Vorgabe wird nicht gespeichert', async () => {
    const { setOhneKapo } = await import('./ohneKapo');
    setOhneKapo({ stelle: 'davor', klammer: true, farbe: 'Rot' });
    const erwartet = { stelle: 'davor', klammer: true, klein: false, farbe: 'Rot' };
    expect(pdfOptionsForSong(song(), settings({ capo: 3 })).ohneKapo).toEqual(erwartet);
    localStorage.setItem('worship_capo_1_original', '3');
    expect(loadSongPdfOpts(song()).ohneKapo).toEqual(erwartet);
    expect(loadSongPdfOpts(song()).kapo).toBe(3);
    setOhneKapo({ stelle: 'aus', klammer: false, farbe: 'Blau' });
    expect(Object.keys(localStorage).filter((k) => k.startsWith('worship_kapo'))).toEqual([]);
  });
});

describe('„Eigene Einträge auch im Blatt“ (24.12.2026)', () => {
  const LIED = song({ id: 5, chordpro: '{flow: A, Zwischenspiel}\n{comment: A}\n[C]a' });
  beforeEach(() => localStorage.clear());

  it('aus: der Lage-Stempel ist der von vorher – das Feld ist nicht gesetzt', () => {
    setAblaufVorgabe('gesungen');
    const o = pdfOptionsForSong(LIED, settings());
    const { eigeneImBlatt: wert, ...ohneFeld } = o;
    expect(wert).toBeUndefined();
    expect(lageStempel(o, 'x')).toBe(lageStempel(ohneFeld, 'x'));
  });

  it('an wirkt nur, wo das Lied „Wie gesungen“ zeigt – auf Bildschirm, Teilen und Ablauf-PDF', () => {
    setEigeneImBlatt(true);
    for (const stufe of ['text', 'hinweis'] as const) {
      setAblaufVorgabe(stufe);
      expect(pdfOptionsForSong(LIED, settings()).eigeneImBlatt).toBeUndefined();
    }
    setAblaufJeLied(LIED.id, 'gesungen');
    expect(pdfOptionsForSong(LIED, settings()).eigeneImBlatt).toBe(true);
    expect(loadSongPdfOpts(LIED).eigeneImBlatt).toBe(true);
  });
});

/**
 * Schreibweise mit b (30.12.2026), geprüft an dem, was wirklich aufs Blatt geschrieben wird – über denselben Weg wie
 * Bildschirm, Rolle, Teilen und Ablauf-PDF.
 */
describe('b-Tonarten mit b (Ziel Eb statt D#)', () => {
  beforeEach(() => localStorage.clear());
  const TEXT = '{comment: Vers 1}\n[G]a [C/E]b [D]c\n{comment: Chorus}\n[G]d [D/F#]e';
  const lied = (over: Partial<SetlistSong> = {}) =>
    song({ title: 'T', author: '', originalKey: 'G', targetKey: 'G', chordpro: TEXT, ...over });

  /** Alle Akkorde des Blatts in Lesereihenfolge und die Kopfzeilen mit Tonart/Kapo. */
  function blatt(s: SetlistSong, st: SongSettings) {
    const d = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const texte: string[] = [];
    const echt = d.text.bind(d);
    vi.spyOn(d, 'text').mockImplementation(((t: string, ...rest: unknown[]) => {
      texte.push(String(t));
      return (echt as (...a: unknown[]) => jsPDF)(t, ...rest);
    }) as typeof d.text);
    generateChordPdf(s, pdfOptionsForSong(s, st), d);
    return {
      akkorde: texte.filter((t) => /^[A-G][#b]?(\/[A-G][#b]?)?$/.test(t)),
      kopf: texte.filter((t) => /^(Tonart|Kapo) /.test(t)),
    };
  }

  it.each(['Eb', 'D#'])('Ziel %s: Kopf und Akkorde mit b, auch der Bass', (key) => {
    expect(blatt(lied(), settings({ key }))).toEqual({
      akkorde: ['Eb', 'Ab/C', 'Bb', 'Eb', 'Bb/D'],
      kopf: ['Tonart Eb'],
    });
    expect(blatt(lied({ targetKey: key }), settings()).akkorde[0]).toBe('Eb');
  });

  it('Gb bleibt Gb, F# bleibt F#', () => {
    expect(blatt(lied(), settings({ key: 'Gb' })).akkorde.slice(0, 3)).toEqual([
      'Gb',
      'B/Eb',
      'Db',
    ]);
    expect(blatt(lied(), settings({ key: 'F#' })).akkorde.slice(0, 3)).toEqual([
      'F#',
      'B/D#',
      'C#',
    ]);
  });

  it('0 Halbtöne: jeder Akkord wie in der Datei, auch gemischt geschrieben', () => {
    const s = lied({
      originalKey: 'D#',
      targetKey: 'D#',
      chordpro: '{comment: V}\n[D#]a [Ab]b [A#]c',
    });
    expect(blatt(s, settings())).toEqual({ akkorde: ['D#', 'Ab', 'A#'], kopf: ['Tonart D#'] });
    expect(pdfOptionsForSong(s, settings()).mitB).toBeUndefined();
  });

  it('Kapo: die gegriffene Tonart entscheidet (E, Kapo 1 → Eb; F, Kapo 3 → D)', () => {
    expect(blatt(lied(), settings({ key: 'E', capo: 1 }))).toEqual({
      akkorde: ['Eb', 'Ab/C', 'Bb', 'Eb', 'Bb/D'],
      kopf: ['Tonart E', 'Kapo 1 (Eb)'],
    });
    expect(blatt(lied(), settings({ key: 'F', capo: 3 })).akkorde.slice(3)).toEqual(['D', 'A/C#']);
  });

  it('„Akkord ohne Kapo“: der klingende in seiner eigenen Tonart', async () => {
    const { setOhneKapo } = await import('./ohneKapo');
    setOhneKapo({ stelle: 'dahinter', klammer: false });
    // klingt Eb, gegriffen D
    expect(blatt(lied(), settings({ key: 'Eb', capo: 1 })).akkorde.slice(-4)).toEqual([
      'D',
      'Eb',
      'A/C#',
      'Bb/D',
    ]);
    // klingt E, gegriffen Eb
    expect(blatt(lied(), settings({ key: 'E', capo: 1 })).akkorde.slice(-4)).toEqual([
      'Eb',
      'E',
      'Bb/D',
      'B/D#',
    ]);
  });

  it('ein eigens transponierter Teil hat seine eigene Schreibweise', () => {
    expect(blatt(lied(), settings({ key: 'D', secShift: { 1: 1 } })).akkorde).toEqual([
      'D',
      'G/B',
      'A',
      'Eb',
      'Bb/D',
    ]);
    // umgekehrt: Lied in Eb, Teil einen Halbton höher in E – dort mit Kreuz
    expect(blatt(lied(), settings({ key: 'Eb', secShift: { 1: 1 } })).akkorde).toEqual([
      'Eb',
      'Ab/C',
      'Bb',
      'E',
      'B/D#',
    ]);
  });

  it('der Lage-Stempel ändert sich nur, wo mit b umgeschrieben wird', () => {
    const wieBisher = (st: SongSettings) => {
      const { mitB: _weg, ...ohne } = pdfOptionsForSong(lied(), st);
      return lageStempel(ohne, 'x') === lageStempel(pdfOptionsForSong(lied(), st), 'x');
    };
    for (const st of [
      settings(),
      settings({ key: 'A' }),
      settings({ key: 'F#' }),
      settings({ key: 'Eb', lyricsOnly: true }),
      settings({ key: 'Bb', capo: 3 }),
    ])
      expect(wieBisher(st), JSON.stringify(st)).toBe(true);
    expect(wieBisher(settings({ key: 'Eb' }))).toBe(false);
  });
});

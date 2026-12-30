import { jsPDF } from 'jspdf';
import {
  akkordeImText,
  parseChordPro,
  parseLine,
  parseMetadata,
  teileImFlow,
} from '@shared/lieder/chordpro';
import { ablaufKuerzel as ablaufKuerzelVon } from '@shared/lieder/ablaufKuerzel';
import { metaWerte } from '@shared/ct/chordproMeta';
import { shiftKey, transposeChord } from '@shared/lieder/transpose';
import type { MitB } from './schreibweise';
import type { SetlistSong } from '@shared/types/index';
import { akkordTeile, KLEIN_ANTEIL, type OhneKapo } from './ohneKapo';
import { farbeRgb } from './blattFarben';
import { PAPIER_DUNKEL_RGB } from './papier';
import { satzPt, type StilAusblenden, type StilFarben, type StilGroessen } from './blattStil';
import { pruefsumme } from '@shared/ct/teile';
import type { Abbildung, Satzplan, Stueck, TeilBereich } from './rollenAbbildung';
import {
  KOPF_ABSTAND,
  MARGIN,
  PAGE_H,
  PAGE_W,
  TEIL_LUFT_OBEN,
  TEIL_LUFT_UNTEN,
  TRENNBALKEN,
  spaltenBreite,
  spaltenX,
} from './blattMasse';

/** Optionen für die PDF-Erzeugung aus ChordPro (Issue: PDF-Export). */
export interface ChordPdfOptions {
  /** Halbton-Versatz (Transponieren + Kapo). */
  semitones?: number;
  /** Spalten pro Seite (1 oder 2). */
  cols?: 1 | 2;
  /** Schriftgröße der Liedzeilen in pt. */
  fontPt?: number;
  /** Nur Text (Akkorde ausblenden). */
  lyricsOnly?: boolean;
  /** Wo die Akkorde mit b statt # stehen (`schreibweiseFuer`); fehlt es, überall mit Kreuz. */
  mitB?: MitB;
  /** Zusätzlicher Halbton-Versatz je Abschnitts-Index (Issue #16). */
  sectionSemitones?: Record<number, number>;
  /** Anzuzeigende Tonart im Kopf (z. B. transponiert). Fällt auf targetKey/originalKey zurück. */
  displayKey?: string;
  /**
   * **Nur die Editor-Vorschau:** die Tonart vor dem Transponieren – der Kopf zeigt dann „Tonart A (Original G)“.
   * Passt die Infozeile damit nicht mehr, wird sie etwas kleiner, bevor der Autor gekürzt wird.
   */
  originalImKopf?: string;
  /** App-Logo oben rechts (Bild, Leinwand – etwa ohne weißen Grund fürs dunkle Blatt – oder PNG-DataURL). Optional. */
  logo?: HTMLImageElement | HTMLCanvasElement | string | null;
  /**
   * **Eine lange Seite statt A4** (Scroll-Modus, #607): eine Spalte, kein Seitenumbruch, die Seite ist
   * so hoch wie der Inhalt, die CCLI-Angabe steht direkt darunter. Keine Lücken mehr am Seitenende und
   * zwischen Outro und Fußzeile (Rückmeldung Musik-Bereichsleiter, 17.10.2026). Seit OS2 („Teil für Teil“)
   * steht zwischen den Teilen und an jedem `----` die Bühnen-Luft (`TEIL_LUFT_UNTEN` … `TEIL_LUFT_OBEN`).
   */
  rolle?: boolean;
  /**
   * **Wie das Blatt einen eigenen Ablauf des Lieds zeigt** (`{flow: …}`, #1216, drei Stufen seit 30.11.2026):
   *  - `text` (Vorgabe): Teile wie im Text, keine Kopfzeile.
   *  - `hinweis`: Kopfzeile „Ablauf: …“, die Teile aber einmal wie im Text (Alwin: „nur die Zeile sehen und Vers und
   *    Chorus jeweils nur einmal“).
   *  - `gesungen`: Kopfzeile UND Teile in Ablauf-Reihenfolge, Wiederholungen voll ausgeschrieben.
   * Die App setzt es nur in `pdfOptionsForSong` (persönliche Auswahl), der Lied-Editor in seiner Vorschau `gesungen`.
   */
  eigenerAblauf?: AblaufAnzeige;
  /**
   * Wie der Ablauf im Kopf geschrieben wird (#1221, persönliche Wahl): `dezent` (Vorgabe) ausgeschrieben, `kuerzel`
   * V · C · C², `gross` dieselben Kürzel größer. Keine Stufe verschiebt den Liedtext.
   */
  ablaufSchrift?: AblaufSchrift;
  /**
   * **Eigene Einträge auch im Blatt** (24.12.2026, persönliche Wahl): Ein Eintrag des Ablaufs, den es im Text nicht als
   * Teil gibt („Zwischenspiel“), steht dann als schmale Zeile an seiner Stelle. Wirkt nur mit `eigenerAblauf: 'gesungen'`
   * – in anderer Reihenfolge gibt es keine Stelle dafür. Die Zeile ist kein Liedteil: kein Stück, kein Bereich, kein
   * Anker. Setzt NUR `pdfOptionsForSong`; aus = gar nicht gesetzt, damit der Lage-Stempel bleibt, wie er war.
   */
  eigeneImBlatt?: boolean;
  /**
   * **Dunkles Blatt** (OS3): weiß auf Schwarz. Nur die Farben ändern sich, kein Abstand – Anmerkungen liegen weiter
   * genau so. Setzt NUR `useChartStream` (Anzeige), nie `pdfOptionsForSong` (Teilen, Drucken).
   */
  dunkel?: boolean;
  /**
   * **Kapo im Bund** (OS5). Der Versatz der Akkorde steckt schon in `semitones` (dort ist der Kapo abgezogen); hier
   * nur, damit der Kopf „Kapo 2 (F)“ nennt und der klingende Akkord berechnet werden kann. Setzt `pdfOptionsForSong`.
   */
  kapo?: number;
  /**
   * **Akkord ohne Kapo** (OS5, Konto-Einstellung): den klingenden Akkord dahinter/davor zeigen. Wirkt nur mit `kapo`.
   * Ändert die Breite der Akkorde und damit den Umbruch – gezeichnete Anmerkungen können dadurch verrutschen.
   */
  ohneKapo?: OhneKapo;
  /**
   * **Farben je Textart** (OS4, „Größen und Farben“): nur die Textarten mit eigener Farbe; fehlt eine, sieht sie aus wie
   * heute. Nur Farben – kein Abstand ändert sich, Anmerkungen bleiben, wo sie sind. Gilt auch für Teilen und Drucken
   * (dort auf hellem Blatt, `farbeRgb` passt eigene Farben an). Setzt NUR `pdfOptionsForSong`.
   */
  farben?: StilFarben;
  /**
   * Größen und Farben (OS4): Schriftgrößen je Textart in pt – nur die mit eigenem Wert, sonst gelten die bisherigen
   * Formeln (`satzPt`). Verschiebt den Satz. Gesetzt NUR in `pdfOptionsForSong`.
   */
  groessen?: StilGroessen;
  /** Größen und Farben (OS4): Angaben bzw. Teil-Überschrift ausblenden. Verschiebt den Satz. */
  ausblenden?: StilAusblenden;
}

/** Die drei Stufen von `ChordPdfOptions.ablaufSchrift` (#1221). */
export type AblaufSchrift = 'dezent' | 'kuerzel' | 'gross';

/** Die drei Stufen von `ChordPdfOptions.eigenerAblauf` (#1216). */
export type AblaufAnzeige = 'text' | 'hinweis' | 'gesungen';

/**
 * Nur intern: Was ein Satz-Durchlauf mitschreibt – Endhöhe (für die Rolle) und WO jedes Stück eines
 * Teils steht (#614: daraus werden die Anmerkungen zwischen A4 und Rolle umgerechnet).
 */
interface Protokoll extends Satzplan {
  hoehe: number;
}

function leeresProtokoll(): Protokoll {
  return { hoehe: 0, stuecke: [], weiterschalten: [], kopfEnde: 0, spalten: 1, seiten: 1 };
}

/**
 * **Ein Lied auf A4 ins Dokument `doc` setzen und seinen Satzplan zurückgeben** (OSN N6) – EINE Stelle für den
 * Seitenstrom des Liedblatts und das geteilte PDF, damit beide dieselben Teil-Lagen kennen.
 */
export function a4Setzen(song: ChordPdfSong, opts: ChordPdfOptions, doc: jsPDF): Satzplan {
  const protokoll = leeresProtokoll();
  generateChordPdf(song, { ...opts, rolle: false }, doc, protokoll);
  const { hoehe: _hoehe, ...plan } = protokoll;
  return plan;
}

/** Von einem Trennbalken auf der Rolle bis zum nächsten Teil: Balken und Luft darunter (OS2). */
const UEBER_DEM_TEIL = TRENNBALKEN + TEIL_LUFT_OBEN;

const PT_TO_MM = 0.352777;
// A4 Hochformat – Maße in `blattMasse.ts`, die Umrechnung der Anmerkungen nutzt dieselben (#614).
// Alles schwarz halten (SongSelect-Look) – damit Akkorde auch auf S/W-Druckern klar sichtbar sind.
type Rgb = [number, number, number];
/** Die Farben eines Blatts. `grund` = Seitenfläche (hell: keine, das Papier bleibt weiß). */
interface Farbsatz {
  text: Rgb;
  akkord: Rgb;
  label: Rgb;
  gedaempft: Rgb;
  kopfGrund: Rgb;
  kopfRand: Rgb;
  kopfGedaempft: Rgb;
  kopfBlau: Rgb;
  grund: Rgb | null;
}
const TEXT_COLOR: Rgb = [20, 17, 15];
// Kopfband im ChurchTools-Stil (#1221, Entwurf CT-1) – dieselben Werte wie `ui/design/_farben.scss`.
const HELL: Farbsatz = {
  text: TEXT_COLOR,
  akkord: TEXT_COLOR,
  label: TEXT_COLOR,
  gedaempft: [90, 90, 90],
  kopfGrund: [248, 250, 252], // slate-50 (`--section`)
  kopfRand: [226, 232, 240], // slate-200 (`--border`)
  kopfGedaempft: [69, 85, 108], // slate-600 (`--text2`) – Autor
  kopfBlau: [21, 93, 252], // blue-600 (`--blue`)
  grund: null,
};
/**
 * **Dunkles Blatt (OS3, Bühne/OnSong):** weiß auf fast Schwarz (`PAPIER_DUNKEL`, `ui/lied/papier.ts`), Kopfband und Blau wie der Dunkelmodus von ChurchTools
 * (`ui/design/_variables.scss`, Entwurf 4 `.papier.dunkel`). Nur für die Anzeige (`useChartStream`) – Teilen und
 * Drucken bleiben hell, weil `pdfOptionsForSong` die Option nie setzt.
 */
const DUNKEL: Farbsatz = {
  text: [255, 255, 255],
  akkord: [255, 255, 255],
  label: [255, 255, 255],
  gedaempft: [144, 161, 185], // `--text3` dunkel
  kopfGrund: [39, 39, 42], // zinc-800 – zinc-900 ist jetzt das Blatt selbst, das Band verschwände
  kopfRand: [63, 63, 70], // zinc-700
  kopfGedaempft: [202, 213, 226], // `--text2` dunkel
  kopfBlau: [102, 156, 255], // `--blue-ink` dunkel
  grund: PAPIER_DUNKEL_RGB,
};
/** Der Farbsatz eines Blatts mit den Farben je Textart (OS4). */
interface BlattFarbsatz extends Farbsatz {
  titel: Rgb;
  liedtext: Rgb;
  /** Die ganze Infozeile in einer Farbe – `null` = heutige Mischung (Autor gedämpft, Rest kräftig). */
  angaben: Rgb | null;
}

/**
 * Grund-Farbsatz (hell/dunkel) plus Farben je Textart (OS4). Ohne eigene Farbe bleibt jede Stelle wie bisher – `text`
 * selbst (Ablauf im Kopf) bleibt immer die Schriftfarbe des Blatts, „Text“ meint nur den Liedtext.
 */
function farbsatzMit(
  basis: Farbsatz,
  farben: StilFarben | undefined,
  dunkel: boolean,
): BlattFarbsatz {
  const ton = (f: StilFarben[keyof StilFarben]): Rgb | null => (f ? farbeRgb(f, dunkel) : null);
  return {
    ...basis,
    akkord: ton(farben?.akkorde) ?? basis.akkord,
    label: ton(farben?.teil) ?? basis.label,
    titel: ton(farben?.titel) ?? basis.text,
    liedtext: ton(farben?.text) ?? basis.text,
    angaben: ton(farben?.angaben),
  };
}

/** „Groß“: Kürzel so viel größer als die Kopfzeile (passt noch in den vorhandenen Platz). */
const GROSS_FAKTOR = 1.3;
/** Innenabstand des Bands links, rechts, oben (liegt im Seitenrand). */
const KOPF_POLSTER = 3;
/** Luft zwischen der Grundlinie der Kürzel und der Unterkante des Bands (vor allem bei „Groß“). */
const KOPF_LUFT_UNTER_KUERZEL = 1.6;
/** Innenabstand unten – kleiner als `KOPF_ABSTAND`, damit bis zum ersten Teil Luft bleibt. */
const KOPF_POLSTER_UNTEN = 1.2;

/**
 * Titel und Autor für den Kopf des Blatts (#236).
 *
 * `{title}`/`{artist}` **des gerenderten Textes** gehen vor. Der Server tut dasselbe für das
 * Original (`buildSong`) – hier ist es zusätzlich nötig, weil das Blatt auch eine **Version**
 * zeigen kann, die ihren eigenen Titel trägt. Damit kann die Editor-Vorschau nie wieder etwas
 * anderes anzeigen als das fertige Blatt: beide gehen durch diese Funktion.
 */
export function chartHead(song: Pick<SetlistSong, 'title' | 'author' | 'chordpro'>): {
  title: string;
  author: string;
} {
  const meta = parseMetadata(song.chordpro ?? '');
  return {
    title: meta.title || song.title,
    author: meta.artist || song.author,
  };
}

/**
 * Die kräftigen Teile der Infozeile im Kopf: „Tonart G · Kapo 2 (F) · Takt 4/4 · 72 BPM“ (ohne Autor). EINE Stelle für
 * das Blatt und die Vorschau im Fenster „Größen und Farben“ (OS4).
 */
export function kopfAngaben(
  song: Pick<SetlistSong, 'targetKey' | 'originalKey' | 'timeSig' | 'bpm'>,
  opts: Pick<ChordPdfOptions, 'displayKey' | 'originalImKopf' | 'kapo'>,
): string[] {
  const { displayKey, originalImKopf, kapo = 0 } = opts;
  const headKey = displayKey || song.targetKey || song.originalKey || '';
  const teile: string[] = [];
  const original = originalImKopf ? ` (Original ${originalImKopf})` : '';
  if (headKey) teile.push(`Tonart ${headKey}${original}`);
  // Mit Kapo steht die KLINGENDE Tonart oben, die Akkorde aber gegriffen – der Kopf nennt deshalb beides (OS5):
  // „Tonart G · Kapo 2 (F)“. Ein Teil mehr in derselben Zeile – kein Zeilenvorschub mehr (`kopfHoehe.test.ts`).
  if (headKey && kapo > 0) teile.push(`Kapo ${kapo} (${shiftKey(headKey, -kapo)})`);
  if (song.timeSig) teile.push(`Takt ${song.timeSig}`);
  if (song.bpm) teile.push(`${song.bpm} BPM`);
  return teile;
}

/** Kleinste Schrift der Infozeile als Anteil der vollen, wenn „(Original …)“ sie verlängert (nur Editor-Vorschau). */
const INFO_MIN_ANTEIL = 0.8;

/** Kleinste Schrift des Ablaufs im Kopf als Anteil der vollen. */
const ABLAUF_MIN_ANTEIL = 0.6;

/** Ein Wort des ausgeschriebenen Ablaufs im Kopf: Abstand vom linken Rand (mm) und ob es zu einem eigenen Eintrag gehört. */
interface AblaufWort {
  text: string;
  eigen: boolean;
  x: number;
}

/** Kleinste Titelschrift als Anteil der vollen – darunter wird der Titel mit „…“ gekürzt. */
export const TITEL_MIN_ANTEIL = 0.6;

/**
 * Ein langer Titel passt sich der Breite an (21.12.2026, „Heilige Nacht, Heilige Nacht, Engel und seliges Loben“ lief
 * über den Blattrand): erst kleiner bis `TITEL_MIN_ANTEIL`, reicht das nicht, mit „…“ gekürzt. **Nie umbrechen** – eine
 * zweite Titelzeile schöbe den Liedtext nach unten, und alle Anmerkungen säßen daneben (`kopfHoehe.test.ts`). Der
 * Aufrufer setzt die Grundlinie deshalb weiter nach der vollen Größe. Erwartet die Titelschrift (fett) schon gesetzt.
 */
export function titelEinpassen(
  d: jsPDF,
  titel: string,
  breite: number,
  pt: number,
): { text: string; pt: number } {
  d.setFontSize(pt);
  const voll = d.getTextWidth(titel);
  if (voll <= breite) return { text: titel, pt };
  const minPt = pt * TITEL_MIN_ANTEIL;
  // Die Breite wächst linear mit der Schriftgröße – eine Rechnung statt Probieren.
  const passend = Math.floor(((pt * breite) / voll) * 10) / 10;
  if (passend >= minPt) return { text: titel, pt: passend };
  d.setFontSize(minPt);
  let text = titel;
  while (text.length > 1 && d.getTextWidth(`${text.trimEnd()}…`) > breite) text = text.slice(0, -1);
  return { text: `${text.trimEnd()}…`, pt: minPt };
}

/**
 * Was ein Blatt wirklich braucht (#283): Titel/Autor über `chartHead`, dazu Akkorde, Tonarten, Taktart
 * und Tempo. NICHT das ganze `SetlistSong` – die weite Signatur war der Grund, warum `PdfPreview` ein
 * zusammengesetztes Objekt mit `as unknown as SetlistSong` durchschieben musste. Ein Doppel-Cast
 * schaltet die Typprüfung komplett ab; eine schmale Signatur braucht ihn gar nicht.
 */
export type ChordPdfSong = Pick<
  SetlistSong,
  'title' | 'author' | 'chordpro' | 'originalKey' | 'targetKey' | 'timeSig' | 'bpm' | 'ccli'
>;

/**
 * Erzeugt aus dem ChordPro eines Lieds eine SongSelect-artige PDF (Akkorde über Text,
 * Abschnitts-Labels, 1/2 Spalten, Seitenumbruch). ChordPro bleibt die Quelle – die PDF ist
 * die erzeugte Ansicht/das Export-Format. Liefert das fertige jsPDF-Dokument zurück.
 */
export function generateChordPdf(
  song: ChordPdfSong,
  opts: ChordPdfOptions = {},
  doc?: jsPDF,
  protokoll?: Protokoll,
): jsPDF {
  const {
    semitones = 0,
    cols: gewaehlteSpalten = 1,
    fontPt = 11,
    lyricsOnly = false,
    mitB,
    sectionSemitones,
    logo,
    rolle = false,
    eigenerAblauf = 'text',
    ablaufSchrift = 'dezent',
    eigeneImBlatt = false,
    dunkel = false,
    kapo = 0,
    ohneKapo,
    farben,
    groessen,
    ausblenden,
  } = opts;
  /** Die Schriftgrößen je Textart – ohne eigene Werte genau die bisherigen (`satzPt`). */
  const P = satzPt(fontPt, groessen);
  const F = farbsatzMit(dunkel ? DUNKEL : HELL, farben, dunkel);
  /** Den klingenden Akkord gibt es nur mit Kapo und gewählter Stelle. */
  const mitKling = kapo > 0 && !!ohneKapo && ohneKapo.stelle !== 'aus';
  // Die Rolle hat immer eine Spalte – zwei Spalten auf einer endlos langen Seite ergäben keinen Sinn.
  const cols = rolle ? 1 : gewaehlteSpalten;
  const d = doc ?? (rolle ? rollenDokument(rollenHoehe(song, opts)) : neuesA4());
  /** Dunkles Blatt: die ganze Seite zuerst schwarz füllen – auf jeder neuen Seite wieder. */
  function grundMalen() {
    if (!F.grund) return;
    d.setFillColor(...F.grund);
    d.rect(0, 0, d.internal.pageSize.getWidth(), d.internal.pageSize.getHeight(), 'F');
  }
  grundMalen();

  const lyricH = fontPt * PT_TO_MM * 1.18; // Höhe einer Textzeile
  const chordPt = P.akkorde;
  const chordH = chordPt * PT_TO_MM * 1.15; // Höhe einer Akkordzeile
  // Ein Blatt GANZ ohne Akkorde (etwa der Liedtext aus SongSelect, #1262) steht so eng wie „Nur Text“: Sonst bliebe
  // über jeder Zeile eine leere Akkordzeile stehen, und der Abstand vor dem nächsten Teil wirkte kleiner als der
  // zwischen den Zeilen (#1270, Alwin 04.12.2026). Blätter mit auch nur einem Akkord bleiben, wie sie sind – Anmerkungen
  // liegen in A4-Lagen (#614) und dürfen dort nicht verrutschen.
  const ohneAkkordzeile = lyricsOnly || akkordeImText(song.chordpro ?? '').length === 0;
  const rowH = (ohneAkkordzeile ? 0 : chordH) + lyricH; // eine „musikalische" Zeile
  const emptyGap = lyricH * 0.5;
  const sectionGap = lyricH * 0.8;
  // Labels deutlicher: fett, etwas größer als der Text, mit klarem Abstand darüber.
  const labelPt = P.teil;
  /** Teil-Überschriften zeichnen? (Auge im Fenster „Größen und Farben“; der Name bleibt für Sprungleiste und Anker.) */
  const mitLabel = (label: string | undefined): label is string => !!label && !ausblenden?.teil;
  const labelH = labelPt * PT_TO_MM * 1.3 + 2.5;

  const colW = spaltenBreite(cols);
  // Die Rolle bricht nie um – ihr „Seitenende" gibt es nicht.
  const bottom = rolle ? Number.POSITIVE_INFINITY : PAGE_H - MARGIN;
  let col = 0;
  let pageNo = 0; // 0 = erste Seite (mit Titelkopf); darunter beginnen die Spalten tiefer
  let x = MARGIN;
  let y = MARGIN;

  function colX(c: number): number {
    return spaltenX(c, cols);
  }
  // ── Stücke mitschreiben (#614) ──
  // Ein Stück ist ein zusammenhängender Lauf eines Teils in EINER Spalte einer Seite. Bricht ein Teil
  // um, beginnt ein neues Stück desselben Teils; `imTeil` sagt, wie weit der Teil davor schon war.
  let offen: Omit<Stueck, 'y1'> | null = null;
  let imTeilLauf = 0;
  // Welcher Teil im Original gerade gesetzt wird und das wievielte Mal (OSN) – gesetzt am Anfang jedes Teils.
  let original = -1;
  let vorkommen = 0;
  function stueckOeffnen(teil: number) {
    offen = {
      teil,
      original,
      vorkommen,
      seite: pageNo,
      spalte: col,
      x: colX(col),
      y0: y,
      imTeil: imTeilLauf,
    };
  }
  function stueckSchliessen() {
    const o = offen;
    offen = null;
    if (!o || y <= o.y0) return; // leeres Stück (Umbruch direkt am Anfang) – zählt nicht
    protokoll?.stuecke.push({ ...o, y1: y });
    imTeilLauf += y - o.y0;
  }

  // ── Bereiche und Zeilen der Rolle mitschreiben (OS2) ──
  // Ein Bereich reicht von einem Trennbalken zum nächsten; der erste (Titelkopf) beginnt bei 0.
  function bereichOeffnen(teil: number, name: string, fort: boolean, trenner: number) {
    if (!rolle || !protokoll) return;
    const t = (protokoll.teile ??= []);
    if (t.length > 0) t[t.length - 1].y1 = trenner;
    t.push({ teil, name, fort, y0: trenner, y1: trenner });
  }
  function zeileMerken(y0: number, y1: number) {
    if (rolle && protokoll) (protokoll.zeilen ??= []).push({ y0, y1 });
  }

  function nextColumn() {
    const lief = offen?.teil;
    stueckSchliessen();
    col += 1;
    if (col >= cols) {
      d.addPage();
      grundMalen();
      col = 0;
      pageNo += 1;
    }
    x = colX(col);
    // Auf Seite 1 beginnen ALLE Spalten unter dem Titelkopf (sonst überlappt Spalte 2 den Titel).
    y = pageNo === 0 ? startY : MARGIN;
    if (lief !== undefined) stueckOeffnen(lief);
  }
  function ensure(space: number) {
    if (y + space > bottom) nextColumn();
  }

  // Kopf: Logo oben rechts, daneben das Kopfband (#1221) mit Titel / „Autor · Tonart · Takt · Tempo“ / Ablauf.
  let logoBottom = MARGIN;
  if (logo) {
    try {
      const lw = 17; // mm (eng zugeschnittenes Logo → ohne Eigenrand kleiner ansetzen)
      const logoMargin = 6; // sauber in die Ecke, oben = rechts gleich
      let lh = lw;
      if (typeof logo !== 'string') {
        const [b, h] =
          logo instanceof HTMLCanvasElement
            ? [logo.width, logo.height]
            : [logo.naturalWidth, logo.naturalHeight];
        if (b > 0) lh = lw * (h / b);
      }
      d.addImage(logo, 'PNG', PAGE_W - logoMargin - lw, logoMargin, lw, lh);
      logoBottom = logoMargin + lh;
    } catch {
      /* Logo ist optional */
    }
  }

  const head = chartHead(song);
  const titlePt = P.titel;
  const subPt = Math.max(8, fontPt - 2);
  const subH = subPt * PT_TO_MM; // Höhe einer kleinen Kopfzeile
  // Die Infozeile hat ihre eigene Größe (Angaben, OS4); Ablauf und Kürzel bleiben bei `subPt`.
  const angabenPt = P.angaben;
  const angabenH = angabenPt * PT_TO_MM;

  // Flow (#606): Teile in der Reihenfolge der `{flow: …}`-Zeile; sie steht als Wegweiser im Kopf. Seit #1216 nach
  // Wunsch (`eigenerAblauf`): „text“ = wie im Text ohne Wegweiser, „hinweis“ = nur der Wegweiser, „gesungen“ = beides.
  // Was als Ablauf gilt (Namen, Rückfall bei vertipptem Flow), entscheidet immer `teileImFlow` – keine zweite Regel.
  const abschnitte = parseChordPro(song.chordpro ?? '');
  const imFlow = teileImFlow(
    abschnitte,
    eigenerAblauf === 'text' ? undefined : parseMetadata(song.chordpro ?? '').flow,
  );
  const flow = imFlow.flow;
  const sections =
    eigenerAblauf === 'gesungen' ? imFlow.teile : teileImFlow(abschnitte, undefined).teile;

  const infoTeile = kopfAngaben(song, opts);

  // Rechts bleibt das Logo frei – der Wegweiser kann mehrzeilig werden.
  const kopfRechts = PAGE_W - MARGIN - (logo ? 22 : 0);
  const ABLAUF_WORT = 'Ablauf';
  // Gemessen wird der Platz des Ablaufs NUR an den Liedteilen: Eigene Einträge („Zwischenspiel“) passen sich dort ein
  // (`ablaufZeilen`). Sonst bräche die Zeile um, der Liedtext rutschte – auch auf Blättern, deren Ablauf schon immer
  // einen Namen ohne Teil enthielt – und alle Anmerkungen säßen daneben.
  const ablaufText = `${ABLAUF_WORT}  ${flow.join(' – ')}`;
  const mitEigenen = imFlow.ablauf.some((e) => e.teil === null);

  /**
   * Der ausgeschriebene Ablauf mit eigenen Einträgen (schräg) in höchstens `zeilen` Zeilen: erst kleiner bis
   * `ABLAUF_MIN_ANTEIL`, reicht das nicht, am Ende „…“.
   */
  function ablaufZeilen(zeilen: number): { pt: number; reihen: AblaufWort[][] } {
    const breite = kopfRechts - MARGIN;
    const umbrechen = (pt: number): AblaufWort[][] => {
      d.setFont('helvetica', 'normal');
      d.setFontSize(subPt);
      let x0 = d.getTextWidth(`${ABLAUF_WORT}  `);
      const reihen: AblaufWort[][] = [[]];
      d.setFontSize(pt);
      imFlow.ablauf.forEach((e, n) => {
        const eigen = e.teil === null;
        const woerter = e.name.split(/\s+/);
        if (n < imFlow.ablauf.length - 1) woerter[woerter.length - 1] += ' –';
        for (const w of woerter) {
          d.setFont('helvetica', eigen ? 'italic' : 'normal');
          const b = d.getTextWidth(w);
          if (x0 + b > breite && x0 > 0) {
            reihen.push([]);
            x0 = 0;
          }
          reihen[reihen.length - 1].push({ text: w, eigen, x: x0 });
          x0 += b + d.getTextWidth(' ');
        }
      });
      return reihen;
    };
    let pt = subPt;
    let reihen = umbrechen(pt);
    while (reihen.length > zeilen && pt > subPt * ABLAUF_MIN_ANTEIL) {
      pt = Math.max(subPt * ABLAUF_MIN_ANTEIL, pt - 0.25);
      reihen = umbrechen(pt);
    }
    if (reihen.length > zeilen) {
      reihen = reihen.slice(0, zeilen);
      const letzte = reihen[zeilen - 1];
      const bis = (w: AblaufWort) => {
        d.setFontSize(pt);
        d.setFont('helvetica', w.eigen ? 'italic' : 'normal');
        return w.x + d.getTextWidth(`${w.text} …`);
      };
      while (letzte.length > 1 && bis(letzte[letzte.length - 1]) > breite) letzte.pop();
      if (letzte.length > 0) letzte[letzte.length - 1].text += ' …';
    }
    return { pt, reihen };
  }

  /**
   * **Der Kopf im Kopfband** (#1221, Band CT-1, Kopf K2, Alwin 30.11.2026): Titel, eine Infozeile Autor · Tonart · Takt und
   * der Ablauf auf einem hellen Band im ChurchTools-Stil. **Die Zeilenvorschübe sind exakt die von vorher** – das Band
   * liegt im Rand darüber und im Abstand darunter (`KOPF_ABSTAND`), sonst begänne der Text woanders und gezeichnete
   * Anmerkungen säßen auf allen Blättern daneben (Momentaufnahme `kopfHoehe.test.ts`).
   *
   * Läuft zweimal: erst nur messen (wie tief der Kopf reicht → Höhe des Bands), dann zeichnen – das Band muss VOR dem
   * Text gezeichnet werden, sonst deckt es ihn zu.
   */
  function kopf(zeichnen: boolean): number {
    let ky = y;
    if (zeichnen) {
      d.setFont('helvetica', 'bold');
      const titel = titelEinpassen(d, head.title, kopfRechts - MARGIN, titlePt);
      d.setFontSize(titel.pt);
      d.setTextColor(...F.titel);
      d.text(titel.text, MARGIN, ky + titlePt * PT_TO_MM);
      d.setFontSize(titlePt);
    }
    ky += titlePt * PT_TO_MM + 1.5;

    // Autor · Tonart · Takt · Tempo in EINER ruhigen Zeile (Entwurf K2, Alwin 30.11.2026 – die Etiketten wirkten gedrängt).
    // Der alte Kopf brauchte dafür bis zu zwei Zeilen; der Vorschub bleibt genau so groß (Anmerkungen!), die frei
    // gewordene Zeile wird je zur Hälfte Luft über und unter der Infozeile.
    const infoZeilen = ausblenden?.angaben ? 0 : (head.author ? 1 : 0) + (infoTeile.length ? 1 : 0);
    if (infoZeilen > 0) {
      const luft = (infoZeilen - 1) * (angabenH + 1);
      if (zeichnen) infoZeile(ky + luft / 2 + angabenH);
      ky += infoZeilen * (angabenH + 1);
    }

    if (flow.length > 0) {
      d.setFont('helvetica', 'normal');
      d.setFontSize(subPt);
      const zeilen = d.splitTextToSize(ablaufText, kopfRechts - MARGIN) as string[];
      // Wo die Kürzel stehen – auch im Messlauf: Bei „Groß“ reicht das Band unten danach (`bandUnten`).
      if (ablaufSchrift !== 'dezent')
        kuerzelGrund = kuerzelSatz(ky, ablaufSchrift === 'gross').grund;
      if (zeichnen) {
        if (ablaufSchrift !== 'dezent') kuerzelZeile(ky, ablaufSchrift === 'gross');
        else if (mitEigenen) {
          const { pt, reihen } = ablaufZeilen(zeilen.length);
          d.setFont('helvetica', 'normal');
          d.setFontSize(subPt);
          d.setTextColor(...F.kopfBlau);
          d.text(ABLAUF_WORT, MARGIN, ky + subH);
          d.setFontSize(pt);
          reihen.forEach((reihe, n) => {
            for (const w of reihe) {
              d.setFont('helvetica', w.eigen ? 'italic' : 'normal');
              d.setTextColor(...(w.eigen ? F.kopfGedaempft : F.text));
              d.text(w.text, MARGIN + w.x, ky + subH + n * (subH + 1));
            }
          });
        } else
          zeilen.forEach((z, n) => {
            const grund = ky + subH + n * (subH + 1);
            if (n === 0 && z.startsWith(ABLAUF_WORT)) {
              d.setTextColor(...F.kopfBlau);
              d.text(ABLAUF_WORT, MARGIN, grund);
              d.setTextColor(...F.text);
              d.text(z.slice(ABLAUF_WORT.length), MARGIN + d.getTextWidth(ABLAUF_WORT), grund);
            } else {
              d.setTextColor(...F.text);
              d.text(z, MARGIN, grund);
            }
          });
      }
      // Kürzel brauchen nie mehr Platz als ausgeschrieben – vorgeschoben wird immer wie ausgeschrieben, damit die
      // Schreibweise den Liedtext nicht verschiebt (Anmerkungen!).
      ky += zeilen.length * (subH + 1);
    }
    return ky;
  }

  /** Die Infozeile (K2): Autor gedämpft, dann „· Tonart E · Takt 4/4 · 72 BPM“ kräftig. Zu lang → Autor gekürzt. */
  function infoZeile(grund: number) {
    d.setFontSize(angabenPt);
    const TRENNER = '  ·  ';
    d.setFont('helvetica', 'bold');
    const rest = infoTeile;
    const fettBreite = rest.reduce((w, t) => w + d.getTextWidth(t), 0);
    d.setFont('helvetica', 'normal');
    const trennerZahl = Math.max(0, rest.length - 1) + (head.author && rest.length ? 1 : 0);
    const trennerBreite = trennerZahl * d.getTextWidth(TRENNER);
    let frei = kopfRechts - MARGIN - fettBreite - trennerBreite;
    let autor = head.author;
    // Editor-Vorschau: „(Original …)“ soll den Autor nicht wegschneiden – erst die ganze Zeile etwas kleiner (die
    // Grundlinie bleibt), erst darunter „…“. Ohne die Option bleibt das Blatt, wie es ist.
    if (opts.originalImKopf && autor && d.getTextWidth(autor) > frei) {
      const gesamt = d.getTextWidth(autor) + fettBreite + trennerBreite;
      const anteil = Math.max(INFO_MIN_ANTEIL, (kopfRechts - MARGIN) / gesamt - 0.001);
      d.setFontSize(angabenPt * anteil);
      // Breiten wachsen linear mit der Schriftgröße.
      frei = kopfRechts - MARGIN - (fettBreite + trennerBreite) * anteil;
    }
    if (autor && d.getTextWidth(autor) > frei) {
      while (autor.length > 1 && d.getTextWidth(autor + '…') > frei) autor = autor.slice(0, -1);
      autor = autor.trimEnd() + '…';
    }
    let ix = MARGIN;
    const teile: { text: string; fett: boolean }[] = [];
    if (autor) teile.push({ text: autor, fett: false });
    for (const t of rest) teile.push({ text: t, fett: true });
    teile.forEach((t, n) => {
      if (n > 0) {
        d.setFont('helvetica', 'normal');
        d.setTextColor(...(F.angaben ?? F.gedaempft));
        d.text(TRENNER, ix, grund);
        ix += d.getTextWidth(TRENNER);
      }
      d.setFont('helvetica', t.fett ? 'bold' : 'normal');
      d.setTextColor(...(F.angaben ?? (t.fett ? F.text : F.kopfGedaempft)));
      d.text(t.text, ix, grund);
      ix += d.getTextWidth(t.text);
    });
  }

  /**
   * Die Kürzel-Zeile (#1221): „Ablauf“ in Blau, dann V · C · V · C², Wiederholungen hochgestellt. Bei „Groß“ (Alwin
   * 30.11.2026: „Groß passt sich ein“) ~1,3-fach – aber NUR im Platz, den der Kopf ohnehin hat: die Grundlinie rückt
   * etwas tiefer, der Vorschub bleibt der von „Dezent“ (`kopfHoehe.test.ts`). Was zu breit ist, wird kleiner gesetzt.
   */
  function kuerzelSatz(oben: number, gross: boolean) {
    const eintraege = ablaufKuerzelVon(imFlow.ablauf);
    const wortBreite = (() => {
      d.setFont('helvetica', 'normal');
      d.setFontSize(subPt);
      return d.getTextWidth(`${ABLAUF_WORT}  `);
    })();
    const breiteBei = (pt: number) => {
      let w = 0;
      eintraege.forEach((e, n) => {
        d.setFont('helvetica', e.eigen ? 'bolditalic' : 'bold');
        d.setFontSize(pt);
        w += d.getTextWidth(e.text);
        if (e.mal > 1) {
          d.setFontSize(pt * 0.65);
          w += d.getTextWidth(String(e.mal)) + 0.4;
        }
        if (n < eintraege.length - 1) {
          d.setFont('helvetica', 'normal');
          d.setFontSize(pt);
          w += d.getTextWidth(' · ');
        }
      });
      return w;
    };
    const platz = kopfRechts - MARGIN - wortBreite;
    let pt = gross ? subPt * GROSS_FAKTOR : subPt;
    const w = breiteBei(pt);
    if (w > platz) pt = Math.max(subPt * ABLAUF_MIN_ANTEIL, (pt * platz) / w);
    // Lange eigene Namen haben kein Kürzel: Reicht auch die kleinste Schrift nicht, endet die Zeile mit „…“.
    if (mitEigenen && breiteBei(pt) > platz) {
      eintraege.push({ text: '…', mal: 1, eigen: false });
      while (eintraege.length > 2 && breiteBei(pt) > platz) eintraege.splice(-2, 1);
    }
    const h = pt * PT_TO_MM;
    // Grundlinie: bei „Groß“ so tief, dass die größeren Buchstaben nicht in die Zeile darüber ragen.
    const grund = oben + Math.max(subH, h * 0.96);
    return { eintraege, wortBreite, pt, h, grund };
  }

  function kuerzelZeile(oben: number, gross: boolean) {
    const { eintraege, wortBreite, pt, h, grund } = kuerzelSatz(oben, gross);
    d.setFont('helvetica', 'normal');
    d.setFontSize(subPt);
    d.setTextColor(...F.kopfBlau);
    d.text(ABLAUF_WORT, MARGIN, grund);
    let kx = MARGIN + wortBreite;
    eintraege.forEach((e, n) => {
      d.setFont('helvetica', e.eigen ? 'bolditalic' : 'bold');
      d.setFontSize(pt);
      d.setTextColor(...(e.eigen ? F.kopfGedaempft : F.text));
      d.text(e.text, kx, grund);
      kx += d.getTextWidth(e.text);
      if (e.mal > 1) {
        const hoch = String(e.mal);
        d.setFontSize(pt * 0.65);
        d.text(hoch, kx + 0.2, grund - h * 0.4);
        kx += d.getTextWidth(hoch) + 0.4;
      }
      if (n < eintraege.length - 1) {
        d.setFont('helvetica', 'normal');
        d.setFontSize(pt);
        d.setTextColor(...F.gedaempft);
        d.text(' · ', kx, grund);
        kx += d.getTextWidth(' · ');
      }
    });
  }

  let kuerzelGrund = 0;
  const kopfEnde = kopf(false);
  // Das Band: oben im Rand, unten im Abstand zum ersten Teil – beides außerhalb der Textfläche. Bei „Groß“ sitzen die
  // Kürzel tiefer; das Band reicht dann bis knapp darunter (Abnahme 30.11.2026: „sitzt auf der Kante“) – immer noch
  // weit über dem ersten Teil (`KOPF_ABSTAND`), der Liedtext rührt sich nicht.
  const bandUnten = Math.max(kopfEnde + KOPF_POLSTER_UNTEN, kuerzelGrund + KOPF_LUFT_UNTER_KUERZEL);
  d.setFillColor(...F.kopfGrund);
  d.setDrawColor(...F.kopfRand);
  d.setLineWidth(0.25);
  d.roundedRect(
    MARGIN - KOPF_POLSTER,
    MARGIN - KOPF_POLSTER,
    kopfRechts - MARGIN + 2 * KOPF_POLSTER,
    bandUnten - MARGIN + KOPF_POLSTER,
    1.6,
    1.6,
    'FD',
  );
  y = kopf(true);

  // ── Eigene Einträge als schmale Zeile (24.12.2026) ──
  // Je Eintrag eine Zeile mit gestrichelter Linie darüber und darunter, dahinter der Abstand zum nächsten Teil. Sie steht
  // auf A4 und auf der Rolle gleich weit hinter dem vorigen Teil (die Rolle bringt ihren Trennbalken erst danach) –
  // `streifen()` bildet den Raum zwischen zwei Teilen genau so ab, Anmerkungen an der Zeile liegen also richtig.
  const eigenPt = subPt;
  const eigenH = eigenPt * PT_TO_MM * 1.3 + 2.4;
  /** Die eigenen Einträge vor Teil `vor` (Stelle im Ablauf; `sections.length` = hinter dem letzten). */
  const eigeneVor = (vor: number): string[] => {
    if (!eigeneImBlatt || eigenerAblauf !== 'gesungen') return [];
    let teil = 0;
    const namen: string[] = [];
    for (const e of imFlow.ablauf) {
      if (e.teil !== null) teil = e.teil + 1;
      else if (teil === vor) namen.push(e.name);
    }
    return namen;
  };
  function eigeneSetzen(vor: number) {
    for (const name of eigeneVor(vor)) {
      ensure(eigenH);
      d.setDrawColor(...F.gedaempft);
      d.setLineWidth(0.2);
      d.setLineDashPattern([1, 1], 0);
      d.line(x, y, x + colW, y);
      d.line(x, y + eigenH, x + colW, y + eigenH);
      d.setLineDashPattern([], 0);
      d.setFont('helvetica', 'italic');
      const t = titelEinpassen(d, name, colW, eigenPt);
      d.setFontSize(t.pt);
      d.setTextColor(...F.gedaempft);
      d.text(t.text, x, y + eigenH / 2 + eigenPt * PT_TO_MM * 0.35);
      // Eine ganze Zeile fürs Pedal (sonst liefe es darüber hinweg) – aber kein Stück und keine Strich-Zeile.
      zeileMerken(y, y + eigenH);
      // Wo sie steht, braucht `streifen()`: Nach einem Spaltenwechsel läge sie sonst in einer Lücke, und was man auf der
      // Rolle darauf malt, hätte auf A4 kein Ziel.
      if (protokoll)
        (protokoll.eigene ??= []).push({
          seite: pageNo,
          x: x + colW / 2,
          y0: y,
          y1: y + eigenH + sectionGap,
          amEnde: vor === imFlow.teile.length,
        });
      y += eigenH + sectionGap;
    }
  }

  // Spalten beginnen unter dem Titelkopf UND unter dem Logo (nur Seite 1). Auf der Rolle (OS2) unter dem Band und dem
  // Logo die Bühnen-Luft mit dem ersten Trennbalken – A4 bleibt, wie es war (Anmerkungen!).
  const vorneweg = eigeneVor(0).length > 0;
  /** Wo auf A4 die Teile beginnen – dort stehen auch eigene Einträge, mit denen der Ablauf beginnt. */
  const kopfUnten = Math.max(y, logoBottom) + KOPF_ABSTAND;
  if (vorneweg && rolle) {
    x = colX(0);
    y = kopfUnten;
    bereichOeffnen(-1, '', false, 0);
    eigeneSetzen(0);
    y -= sectionGap;
  }
  const ersterTrenner = Math.max(y, logoBottom) + TEIL_LUFT_UNTEN;
  const startY = rolle ? ersterTrenner + UEBER_DEM_TEIL : kopfUnten;
  y = startY;
  if (!(vorneweg && rolle)) bereichOeffnen(-1, '', false, 0);
  x = colX(0);
  if (protokoll) {
    // Beginnt der Ablauf mit einem eigenen Eintrag, endet der Kopf auch auf der Rolle darüber – wie auf A4.
    protokoll.kopfEnde = vorneweg ? kopfUnten : startY;
    protokoll.spalten = cols;
  }
  if (vorneweg && !rolle) eigeneSetzen(0);

  /** `kling` = der klingende Akkord (ohne Kapo), nur mit `mitKling`. */
  type Pair = { chord: string | null; text: string; kling?: string | null };

  /**
   * **Die Akkord-Gruppe – Breite und Zeichnen aus EINER Regel** (OS5): gegriffen, dazu ggf. der klingende Akkord
   * (`akkordTeile`). `wrapLine` bricht nach dieser Breite um, `drawRow` zeichnet danach – rechneten beide getrennt,
   * überlappte ein Doppel-Akkord den nächsten oder die Zeile bräche an der falschen Stelle um.
   */
  const klingPt = ohneKapo?.klein ? chordPt * KLEIN_ANTEIL : chordPt;
  const klingFarbe = ohneKapo ? farbeRgb(ohneKapo.farbe, dunkel) : F.akkord;
  const AKKORD_LUECKE = chordPt * PT_TO_MM * 0.32;
  function akkordGruppe(p: Pair, cx?: number, yChord?: number): number {
    if (!p.chord) return 0;
    const teile = akkordTeile(p.chord, mitKling ? p.kling : null, ohneKapo);
    let w = 0;
    teile.forEach((t, n) => {
      if (n > 0) w += AKKORD_LUECKE;
      d.setFont('helvetica', 'bold');
      d.setFontSize(t.kling ? klingPt : chordPt);
      if (cx !== undefined && yChord !== undefined) {
        d.setTextColor(...(t.kling ? klingFarbe : F.akkord));
        d.text(t.text, cx + w, yChord);
      }
      w += d.getTextWidth(t.text);
    });
    return w;
  }
  // Eine Liedzeile in Token zerlegen (Akkord bleibt am ersten Wort) und an Wortgrenzen so
  // umbrechen, dass sie in die Spaltenbreite passt (kein Abschneiden, kein Überlauf).
  function wrapLine(pairs: Pair[]): Pair[][] {
    d.setFont('helvetica', 'normal');
    d.setFontSize(fontPt);
    const toks: Pair[] = [];
    for (const p of pairs) {
      const words = (p.text || '').match(/\S+\s*|\s+/g);
      if (!words) {
        toks.push({ chord: p.chord, text: p.text || '', kling: p.kling });
        continue;
      }
      // Akkord auf das erste Wort mit echtem Text legen – nicht auf ein führendes Leerzeichen
      // (Quelltext „[C] wort"). Sonst würde das Leerzeichen-Token auf Akkordbreite aufgeblasen
      // und erzeugte eine Lücke. Hat das Segment nur Leerraum (z. B. Instrumental-Akkorde ohne
      // Text), bleibt der Akkord am ersten Token (Abstand dort gewollt).
      const firstWordIdx = words.findIndex((w) => /\S/.test(w));
      const chordIdx = firstWordIdx === -1 ? 0 : firstWordIdx;
      words.forEach((w, wi) =>
        toks.push(
          wi === chordIdx ? { chord: p.chord, text: w, kling: p.kling } : { chord: null, text: w },
        ),
      );
    }
    const rows: Pair[][] = [[]];
    let lineW = 0;
    for (const t of toks) {
      let adv = d.getTextWidth(t.text);
      if (t.chord) {
        adv = Math.max(adv, akkordGruppe(t) + 1.5);
        d.setFont('helvetica', 'normal');
        d.setFontSize(fontPt);
      }
      if (lineW + adv > colW && rows[rows.length - 1].length > 0) {
        rows.push([]);
        lineW = 0;
      }
      rows[rows.length - 1].push(t);
      lineW += adv;
    }
    return rows;
  }

  // „Nur Text": eine Rohzeile zu sauberem, linksbündigem Fließtext aufbereiten und auf
  // Spaltenbreite umbrechen. Akkorde raus, Silbentrenner „Va - ter" → „Vater" zusammenführen,
  // Mehrfach-Leerzeichen (von Akkordpositionen) auf eines reduzieren, Einrückung trimmen.
  function lyricRows(rawLine: string): Pair[][] {
    const plain = rawLine
      .replace(/\[[^\]]*\]/g, '') // Akkorde entfernen
      .replace(/\s+-\s+/g, '') // Silbentrenner zusammenführen
      .replace(/\s{2,}/g, ' ') // Mehrfach-Leerzeichen → eines
      .trim();
    if (!plain) return [[{ chord: null, text: '' }]];
    d.setFont('helvetica', 'normal');
    d.setFontSize(fontPt);
    const lines = d.splitTextToSize(plain, colW) as string[];
    return lines.map((s) => [{ chord: null, text: s }]);
  }

  // ── Zeilen für die Striche mitschreiben (OSN N7b) ──
  // Je gesetzte Zeile: Herkunft (Teil, Vorkommen, Zeile im Teil) und wo sie in der ungebrochenen Zeile beginnt.
  function strichZeileMerken(
    y0: number,
    y1: number,
    zeile: number,
    ab: number,
    textStellen?: number[],
  ) {
    if (!protokoll) return;
    (protokoll.strichZeilen ??= []).push({
      ...(textStellen ? { textStellen } : {}),
      seite: pageNo,
      spalte: col,
      y0,
      y1,
      original,
      vorkommen,
      zeile,
      ab,
      schrift: fontPt,
    });
  }

  /**
   * Wie „Nur Text“ eine Zeile schreibt (`lyricRows`): Silbentrenner zusammen, Mehrfach-Leerzeichen eines, vorn nichts.
   * Für die Striche (N7d): Bis hierher so geschrieben – so breit wäre der Text ohne Akkorde.
   */
  function nurTextBreite(roh: string): number {
    return d.getTextWidth(
      roh
        .replace(/\s+-\s+/g, '')
        .replace(/\s{2,}/g, ' ')
        .trimStart(),
    );
  }

  /** Eine Zeile setzen; gibt ihre Breite zurück (wie weit die ungebrochene Zeile damit ist). */
  function drawRow(row: Pair[], zeile: number, ab: number, text: { roh: string }): number {
    // Führende reine Leerzeichen am Zeilenanfang weglassen (z. B. Einrückung aus „[A]   Ich")
    // → jede Zeile beginnt bündig am linken Spaltenrand. Mehrfach-Leerzeichen INNERHALB der
    // Zeile bleiben unberührt.
    let s = 0;
    while (s < row.length && !row[s].chord && !/\S/.test(row[s].text || '')) s++;
    const cells = row.slice(s);
    let cx = x;
    const yChord = y + chordPt * PT_TO_MM;
    const yLyric = y + (ohneAkkordzeile ? 0 : chordH) + fontPt * PT_TO_MM;
    // Ein Akkord, der breiter ist als seine Silbe, darf über die folgenden akkordlosen Wörter
    // ragen (wie in Lead-Sheets üblich). Extra-Platz wird nur erzwungen, wenn direkt danach
    // wieder ein Akkord käme – sonst entstünde eine unnötige Lücke. `chordDebt` = Restbreite,
    // die der zuletzt gesetzte Akkord bis zum nächsten Akkord noch beansprucht.
    let chordDebt = 0;
    // Für die Striche (N7d): je Zelle [Stelle in der Zeile, Stelle im reinen Text] – dazwischen schieben Akkorde,
    // Ausricht-Leerzeichen und Silbentrenner den Text auseinander (gemessen bis 10 mm zwischen den Ansichten).
    const textStellen: number[] = [];
    // Ein Umbruch hat das Leerzeichen dazwischen verschluckt – im reinen Text steht es.
    const erste = row.find((p) => p.text)?.text ?? '';
    if (ab > 0 && text.roh && !/\s$/.test(text.roh) && !/^\s/.test(erste)) text.roh += ' ';
    for (const p of row.slice(0, s)) text.roh += p.text || '';
    cells.forEach((p, i) => {
      d.setFont('helvetica', 'normal');
      d.setFontSize(fontPt);
      const tw = d.getTextWidth(p.text || '');
      const u = ab + cx - x;
      const t = nurTextBreite(text.roh);
      const n = textStellen.length;
      if (!n || Math.abs(u - t - (textStellen[n - 2] - textStellen[n - 1])) > 0.05)
        textStellen.push(Math.round(u * 100) / 100, Math.round(t * 100) / 100);
      text.roh += p.text || '';
      if (p.chord) chordDebt = akkordGruppe(p, cx, yChord) + 1.5;
      if (p.text) {
        d.setFont('helvetica', 'normal');
        d.setFontSize(fontPt);
        d.setTextColor(...F.liedtext);
        d.text(p.text, cx, yLyric);
      }
      let adv = tw;
      chordDebt -= tw;
      const next = cells[i + 1];
      if (chordDebt > 0 && next && next.chord) {
        adv += chordDebt; // gerade so viel Platz, dass der nächste Akkord nicht überlappt
        chordDebt = 0;
      }
      if (chordDebt < 0) chordDebt = 0;
      cx += adv;
    });
    zeileMerken(y, y + rowH);
    strichZeileMerken(y, y + rowH, zeile, ab, textStellen);
    y += rowH;
    return cx - x;
  }

  sections.forEach((sec, teil) => {
    // Auf der Rolle beginnt jeder Teil an einem Trennbalken (OS2): erst die Luft unter dem vorigen, dann der Balken.
    if (rolle) {
      if (teil > 0) y += TEIL_LUFT_UNTEN - sectionGap;
      bereichOeffnen(teil, sec.label ?? '', false, teil > 0 ? y : ersterTrenner);
      if (teil > 0) y += UEBER_DEM_TEIL;
    }
    // Die Abschnitts-Transponierung hängt am Teil im ORIGINAL – auch wenn er im Flow wiederkehrt.
    const eigen = sectionSemitones?.[sec.index] ?? 0;
    const secSemi = semitones + eigen;
    const griffB = !!mitB?.griff?.includes(eigen);
    const klingB = !!mitB?.kling?.includes(eigen);

    // Sektion vorab umbrechen + Gesamthöhe berechnen (Label + Zeilen/Leerzeilen).
    const blocks: ({ gap: true } | { rows: Pair[][] })[] = [];
    let secH = mitLabel(sec.label) ? labelH : 0;
    for (const rawLine of sec.lines) {
      if (rawLine === '') {
        blocks.push({ gap: true });
        secH += emptyGap;
        continue;
      }
      let rows: Pair[][];
      if (lyricsOnly) {
        rows = lyricRows(rawLine);
      } else {
        const pairs = parseLine(rawLine).map((p) => ({
          chord: p.chord ? transposeChord(p.chord, secSemi, griffB) : null,
          text: p.text,
          // Klingend = gegriffen + Kapo (der Kapo ist in `semitones` schon abgezogen).
          kling: mitKling && p.chord ? transposeChord(p.chord, secSemi + kapo, klingB) : null,
        }));
        rows = wrapLine(pairs);
      }
      blocks.push({ rows });
      secH += rows.length * rowH;
    }

    // Ganze Sektion zusammenhalten: passt sie nicht mehr in die Spalte, aber komplett in eine
    // leere Spalte → vorher umbrechen (springt geschlossen auf die nächste Spalte/Seite).
    const colTop = pageNo === 0 ? startY : MARGIN;
    // Vor dem ersten Teil nie: Dort kann höchstens ein eigener Eintrag stehen, der sonst allein in der Spalte bliebe.
    if (teil > 0 && y + secH > bottom && secH <= bottom - colTop) nextColumn();

    imTeilLauf = 0;
    original = sec.index;
    vorkommen = sections.slice(0, teil).filter((s) => s.index === sec.index).length;
    stueckOeffnen(teil);
    if (mitLabel(sec.label)) {
      ensure(labelH + rowH);
      d.setFont('helvetica', 'bold');
      d.setFontSize(labelPt);
      d.setTextColor(...F.label);
      d.text(sec.label.toUpperCase(), x, y + labelPt * PT_TO_MM);
      zeileMerken(y, y + labelH);
      strichZeileMerken(y, y + labelH, -1, 0);
      y += labelH;
    }
    blocks.forEach((b, zeile) => {
      // Weiterschalt-Punkt `----` vor dieser Zeile (#609): Hier hält das Pedal auf der Rolle an. Die
      // Blöcke stehen 1:1 für `sec.lines`, deren Stellen `umbrueche` zählt. (Auf A4 kann die Zeile danach
      // noch in die nächste Spalte rutschen – gebraucht wird die Stelle nur auf der Rolle, die nie umbricht.)
      if (sec.umbrueche?.includes(zeile)) {
        // Das Stück endet hier – auf A4 und auf der Rolle gleich (OS2): Auf der Rolle kommt nun Luft mit einem
        // Trennbalken, und die Anmerkungen werden je Stück umgerechnet. Auf A4 rührt sich nichts.
        stueckSchliessen();
        if (rolle) {
          y += TEIL_LUFT_UNTEN;
          bereichOeffnen(teil, sec.label ?? '', true, y);
        }
        protokoll?.weiterschalten.push({ seite: pageNo, y });
        if (rolle) y += UEBER_DEM_TEIL;
        stueckOeffnen(teil);
      }
      if ('gap' in b) {
        y += emptyGap;
        return;
      }
      let ab = 0;
      const text = { roh: '' };
      for (const row of b.rows) {
        ensure(rowH);
        ab += drawRow(row, zeile, ab, text);
      }
    });
    stueckSchliessen();
    y += sectionGap;
    eigeneSetzen(teil + 1);
  });

  // CCLI-Fußzeile: auf A4 zentriert unten auf der letzten Seite, auf der Rolle direkt unter dem
  // letzten Teil (sonst stünde dort wieder die Lücke, die die Rolle vermeiden soll).
  const inhaltEnde = y - sectionGap; // nach dem letzten Teil steht noch der Abstand zum nächsten
  // Lizenzhinweis `{footer: …}` (CCLI-Blätter, #1267; SongSelect-Bedingungen 5.7: CCLI-Hinweise nicht entfernen).
  // Klein unter der Liednummer – auf A4 im unteren Rand, der Inhalt rückt dafür NICHT: Anmerkungen sind in A4-Lagen
  // gespeichert (#614) und lägen sonst auf jedem CCLI-Blatt daneben. Ohne `{footer}` läuft hier nichts Neues.
  const hinweis = lizenzHinweis(song.chordpro);
  let hinweisZeilen: string[] = [];
  if (hinweis) {
    d.setFont('helvetica', 'normal');
    d.setFontSize(HINWEIS_PT);
    hinweisZeilen = d.splitTextToSize(hinweis, PAGE_W - 2 * MARGIN) as string[];
  }
  // Wie weit der Hinweis unter die Liednummer reicht. Bricht er um, rückt auf A4 der GANZE Fußblock hoch (Nummer
  // samt Hinweis, Abstände bleiben), statt über den Blattrand zu laufen oder die Nummer zu überdecken.
  const unterNummer =
    hinweisZeilen.length > 0
      ? (song.ccli ? HINWEIS_ABSTAND : 0) + (hinweisZeilen.length - 1) * HINWEIS_ZEILE
      : 0;
  const ccliY = rolle ? inhaltEnde + 6 : Math.min(PAGE_H - 8, PAGE_H - 4 - unterNummer);
  if (song.ccli) {
    d.setFont('helvetica', 'italic');
    d.setFontSize(8);
    d.setTextColor(...F.gedaempft);
    d.text(`CCLI-Liednummer ${song.ccli}`, PAGE_W / 2, ccliY, { align: 'center' });
  }
  let fussY = ccliY; // Grundlinie der untersten Fußzeile
  if (hinweisZeilen.length > 0) {
    d.setFont('helvetica', 'normal');
    d.setFontSize(HINWEIS_PT);
    d.setTextColor(...F.gedaempft);
    const hy = song.ccli ? ccliY + HINWEIS_ABSTAND : ccliY;
    hinweisZeilen.forEach((z, i) => {
      fussY = hy + i * HINWEIS_ZEILE;
      d.text(z, PAGE_W / 2, fussY, { align: 'center' });
    });
  }
  if (protokoll) {
    protokoll.hoehe = (song.ccli || hinweis ? fussY + 2 : inhaltEnde) + MARGIN;
    protokoll.seiten = pageNo + 1;
    // Der letzte Bereich endet wie jeder andere: Luft unter dem Teil (dort stünde der nächste Balken).
    const t = protokoll.teile;
    if (t && t.length > 0) t[t.length - 1].y1 = inhaltEnde + TEIL_LUFT_UNTEN;
  }

  return d;
}

/** Schriftgröße des Lizenzhinweises (pt) – kleiner als die CCLI-Liednummer darüber. */
const HINWEIS_PT = 6.5;
/** Abstand Liednummer → Hinweis und Hinweis-Zeile → Zeile (mm, Grundlinie zu Grundlinie). */
const HINWEIS_ABSTAND = 3.2;
const HINWEIS_ZEILE = 2.6;

/**
 * **Der Lizenzhinweis eines Blatts:** alle `{footer: …}`-Zeilen, in Dateireihenfolge zu einem Text verbunden – leer
 * heißt „keiner“. Gelesen mit derselben Grammatik wie die übrigen Kopfzeilen (`metaWerte`); eine Version trägt ihn
 * mit, weil das Blatt den angezeigten Text liest.
 */
export function lizenzHinweis(chordpro: string | null | undefined): string {
  return metaWerte(chordpro ?? '', 'footer').join(' ');
}

function neuesA4(): jsPDF {
  return new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
}

/** Mindesthöhe der Rolle – ein Lied aus zwei Zeilen soll nicht als schmaler Streifen erscheinen. */
const ROLLE_MIN_H = 120;
/**
 * Höchsthöhe: Das PDF-Format erlaubt höchstens 14 400 Punkte (≈ 5,08 m) je Seitenkante – jsPDF kappt
 * darüber still. 5 m Liedblatt gibt es nicht; die Grenze steht hier, damit die Probe sie nie reißt.
 */
const ROLLE_MAX_H = 5000;

/** Hochkant bleibt hochkant: jsPDF dreht ein Format, das „portrait" heißt, aber breiter als hoch ist. */
function rollenFormat(hoehe: number): { format: [number, number]; orientation: 'p' | 'l' } {
  const h = Math.min(ROLLE_MAX_H, Math.max(ROLLE_MIN_H, hoehe));
  return { format: [PAGE_W, h], orientation: h >= PAGE_W ? 'p' : 'l' };
}

function rollenDokument(hoehe: number): jsPDF {
  return new jsPDF({ unit: 'mm', ...rollenFormat(hoehe) });
}

/**
 * Wie hoch die Rolle eines Lieds wird (mm). jsPDF braucht die Seitengröße VOR dem Schreiben – also
 * einmal zur Probe auf eine sehr lange Seite setzen und ablesen, wo der Inhalt endet. Gesetzt wird
 * dabei mit genau derselben Funktion wie danach; eine zweite Höhenrechnung gibt es bewusst nicht.
 */
export function rollenHoehe(song: ChordPdfSong, opts: ChordPdfOptions = {}): number {
  return rollenProbe(song, opts).hoehe;
}

function rollenProbe(song: ChordPdfSong, opts: ChordPdfOptions): Protokoll {
  const probe = new jsPDF({ unit: 'mm', format: [PAGE_W, ROLLE_MAX_H], orientation: 'p' });
  const p = leeresProtokoll();
  generateChordPdf(song, { ...opts, rolle: true }, probe, p);
  p.hoehe = Math.min(ROLLE_MAX_H, Math.max(ROLLE_MIN_H, Math.ceil(p.hoehe)));
  return p;
}

/**
 * Die Bereiche der Rolle (OS2) – Titel, jeder Teil, jedes Stück nach `----` – für die Editor-Vorschau im Scroll-Modus.
 * Derselbe Probesatz wie für die Höhe der Rolle, also dieselben Stellen wie im Liederheft.
 */
export function rollenBereiche(song: ChordPdfSong, opts: ChordPdfOptions = {}): TeilBereich[] {
  return rollenProbe(song, opts).teile ?? [];
}

/**
 * **Wo steht was – auf A4 und auf der Rolle?** (#614) Beide Sätze laufen durch DIESELBE Funktion; die
 * A4-Seiten mit den Einstellungen des Lieds (auch 2 Spalten), die Rolle immer einspaltig. Daraus rechnet
 * `rollenAbbildung.ts` die Anmerkungen um – sie bleiben auf den A4-Seiten gespeichert.
 */
export function satzplaene(
  song: ChordPdfSong,
  opts: ChordPdfOptions = {},
): { a4: Satzplan; rolle: Satzplan & { hoehe: number } } {
  const a4 = leeresProtokoll();
  generateChordPdf(song, { ...opts, rolle: false }, neuesA4(), a4);
  const { hoehe, ...rolle } = rollenProbe(song, opts);
  const { hoehe: _a4Hoehe, ...a4Plan } = a4;
  return { a4: a4Plan, rolle: { ...rolle, hoehe } };
}

/**
 * Welche Optionen den **Satz** eines Blatts ändern (OSN): `true` = kommt in den Lage-Stempel. Ein `Record` über ALLE
 * Schlüssel, damit der Compiler jede neue Option (etwa die Größen aus OS4) hier einordnen lässt – vergessen kann man
 * sie nicht, sonst verrutschten verankerte Notizen wieder unbemerkt.
 */
const SETZT_DEN_SATZ: Record<keyof ChordPdfOptions, boolean> = {
  semitones: true, // andere Akkorde → andere Breiten → anderer Umbruch
  cols: true,
  fontPt: true,
  lyricsOnly: true,
  mitB: true, // b statt #: andere Breite
  sectionSemitones: true,
  eigenerAblauf: true, // Reihenfolge und Zahl der Teile
  eigeneImBlatt: true, // eine schmale Zeile mehr zwischen den Teilen
  kapo: true, // Kopfzeile und – mit `ohneKapo` – der klingende Akkord
  ohneKapo: true, // zweiter Akkord, andere Breite (siehe dort)
  displayKey: false, // nur Text in der Kopfzeile, deren Höhe fest ist (`kopfHoehe.test.ts`)
  originalImKopf: false, // wie `displayKey`: nur die Infozeile
  ablaufSchrift: false, // „Keine Stufe verschiebt den Liedtext“ (siehe dort)
  logo: false, // steht im Kopf, rückt nichts
  dunkel: false, // nur Farben
  farben: false, // nur Farben je Textart (OS4)
  groessen: true, // Größen je Textart (OS4)
  ausblenden: true, // Angaben/Teil-Überschrift aus (OS4)
  rolle: false, // der Stempel gilt für den A4-Satz; die Rolle wird daraus umgerechnet
};

/**
 * **Lage-Stempel** (OSN): kurzer Fingerabdruck von allem, woraus der A4-Satz eines Lieds entsteht – die
 * satzwirksamen Optionen (`SETZT_DEN_SATZ`) und der Liedinhalt (`inhalt`, die App gibt `blattSignatur`). Zwei Notizen
 * mit demselben Stempel stehen auf demselben Satz; dann gilt ihr `fx`/`fy` unverändert, sonst wird ihr Anker neu
 * aufgelöst.
 */
export function lageStempel(opts: ChordPdfOptions, inhalt: string): string {
  const teile: Record<string, unknown> = {};
  for (const k of Object.keys(SETZT_DEN_SATZ).sort() as (keyof ChordPdfOptions)[])
    if (SETZT_DEN_SATZ[k] && opts[k] !== undefined) teile[k] = opts[k];
  // Abschnitts-Transponierung als sortierte Paare – die Reihenfolge der Schlüssel darf nicht zählen.
  // Beim klingenden Akkord zählt, wo und wie groß er steht – seine Farbe rückt nichts.
  if (opts.ohneKapo) {
    const { farbe: _farbe, ...ohneFarbe } = opts.ohneKapo;
    teile.ohneKapo = ohneFarbe;
  }
  const verschoben = Object.entries(opts.sectionSemitones ?? {})
    .filter(([, v]) => v)
    .sort(([a], [b]) => Number(a) - Number(b));
  if (verschoben.length) teile.sectionSemitones = verschoben;
  else delete teile.sectionSemitones;
  return pruefsumme(JSON.stringify([teile, inhalt]));
}

/** Welches Lied (und welche Seite darin) gehört zu einer Seite der zusammengefassten PDF. */
export interface SetlistPageOwner {
  songIdx: number;
  songId: number;
  /** Schlüssel der angezeigten Version ('original' oder Slug) – für versionsbezogene Anmerkungen. */
  versionKey: string;
  localPage: number;
  /**
   * Nur bei der Rolle (Scroll-Modus): wo A4 und Rolle was stehen haben. Die Rolle hat KEINE eigenen
   * Anmerkungen – sie zeigt die der A4-Seiten, umgerechnet (#614).
   */
  abbildung?: Abbildung;
  /**
   * Der A4-Satzplan des Lieds (OSN N2) – beim Blättern UND bei der Rolle (dort `abbildung.a4`): wo jeder Teil auf
   * welcher Seite steht. Daran lösen verankerte Notizen ihren Teil-Anker auf (`ankerZuText`).
   */
  satz?: Satzplan;
  /**
   * Lage-Stempel dieses Satzes (OSN N3, `lageStempel`) – nur, wenn der Aufrufer den Liedinhalt nennt (`inhaltFor`).
   * Eine Notiz mit demselben Stempel steht auf genau diesem Satz; ihre `fx`/`fy` gelten dann unverändert.
   */
  lage?: string;
}

/**
 * Alle Lieder als EINE PDF, dazu pro PDF-Seite der Besitzer (Lied + Seite darin). (Das Teilen des
 * Ablaufs geht seit 07.10.2026 über `ablaufPdf.ts`, weil es auch Dokument-Seiten einfügt.)
 * Grundlage für den durchgehenden Seitenstrom über den ganzen Ablauf (2-up im Querformat).
 */
export function generateSetlistPdfWithOwners(
  songs: (SetlistSong & { versionKey?: string })[],
  optsFor: (song: SetlistSong) => ChordPdfOptions,
  /** Liedinhalt für den Lage-Stempel (die App gibt `blattSignatur`); ohne ihn tragen die Seiten keinen Stempel. */
  inhaltFor?: (song: SetlistSong) => string,
): { doc: jsPDF; owners: SetlistPageOwner[] } {
  let d: jsPDF | null = null;
  const owners: SetlistPageOwner[] = [];
  songs.forEach((song, si) => {
    const opts = optsFor(song);
    let abbildung: Abbildung | undefined;
    // Jede Seite bekommt ihr Format ausdrücklich: `addPage()` ohne Angabe nimmt das der VORIGEN Seite
    // (nachgemessen 17.10.2026) – nach einer Rolle wäre das nächste A4-Blatt sonst so lang wie sie.
    if (opts.rolle) {
      abbildung = satzplaene(song, opts);
      const { format, orientation } = rollenFormat(abbildung.rolle.hoehe);
      if (d) d.addPage(format, orientation);
      else d = new jsPDF({ unit: 'mm', format, orientation });
    } else {
      if (d) d.addPage('a4', 'p');
      else d = neuesA4();
    }
    const before = d.getNumberOfPages();
    // Beim Blättern schreibt derselbe Satz seinen Plan mit (kein zweites Setzen); die Rolle hat ihn schon.
    let satz: Satzplan | undefined = abbildung?.a4;
    if (abbildung) generateChordPdf(song, opts, d);
    else satz = a4Setzen(song, opts, d);
    const after = d.getNumberOfPages();
    const versionKey = song.versionKey ?? 'original';
    const lage = inhaltFor ? lageStempel(opts, inhaltFor(song)) : undefined;
    for (let p = 0; p <= after - before; p++) {
      owners.push({
        songIdx: si,
        songId: song.id,
        versionKey,
        localPage: p,
        ...(abbildung ? { abbildung } : {}),
        ...(satz ? { satz } : {}),
        ...(lage !== undefined ? { lage } : {}),
      });
    }
  });
  return { doc: d ?? neuesA4(), owners };
}

/**
 * **Eine CSV-Datei lesen** (Scheibe Z4). Entweder ganz oder gar nicht: Jeder Zweifel am Aufbau ist ein Fehler, nie eine
 * halb gelesene Datei. Nur Rechnen – die Datei holt der Aufrufer (`file.text()`, vorher `file.size` gegen
 * `CSV_MAX_ZEICHEN` halten). Nichts davon geht in ein Log.
 */
import { CSV_BOM, CSV_FORMEL, CSV_TRENNZEICHEN } from './csv';

/** Grenzen: reichlich für eine Dienstgruppe (200 Personen × 100 Termine als „eine Zeile je Person und Termin“). */
export const CSV_MAX_ZEICHEN = 2_000_000;
export const CSV_MAX_ZEILEN = 20_001;
export const CSV_MAX_SPALTEN = 400;

/** In dieser Reihenfolge – bei Gleichstand gewinnt das Trennzeichen des eigenen Exports. */
const TRENNZEICHEN = [CSV_TRENNZEICHEN, '\t', ','] as const;

export interface CsvZeile {
  /** Nummer der Zeile in der Datei (1 = erste), wie Excel sie zeigt. */
  nr: number;
  felder: string[];
}

export type CsvFehler =
  | 'leer'
  | 'zu-gross'
  | 'anfuehrung'
  | 'keine-spalten'
  | 'spalten'
  | 'kein-text';

export type CsvGelesen =
  | {
      ok: true;
      trennzeichen: string;
      kopf: string[];
      zeilen: CsvZeile[];
      /** Die Datei war wohl nicht UTF-8 (Ersatzzeichen) – Umlaute sind dann verloren. */
      nichtUtf8: boolean;
    }
  | { ok: false; fehler: CsvFehler; text: string };

export const CSV_FEHLER_TEXT: Record<CsvFehler, string> = {
  leer: 'Die Datei ist leer.',
  'zu-gross': 'Die Datei ist zu groß.',
  anfuehrung: 'Die Datei ist beschädigt: Ein Anführungszeichen passt nicht.',
  'keine-spalten': 'Das ist keine Tabelle mit Spalten. Bitte als CSV speichern.',
  spalten: 'Eine Zeile hat mehr Spalten als die Überschrift.',
  'kein-text': 'Das ist keine CSV-Textdatei. Bitte als „CSV UTF-8“ speichern.',
};

const fehler = (art: CsvFehler, zusatz = ''): CsvGelesen => ({
  ok: false,
  fehler: art,
  text: zusatz ? `${CSV_FEHLER_TEXT[art]} ${zusatz}` : CSV_FEHLER_TEXT[art],
});

/** Zerlegt mit einem Trennzeichen. `kaputt` = Zeile des unpassenden Anführungszeichens; `saetze` sind die davor. */
function zerlegen(text: string, trenner: string): { saetze: CsvZeile[]; kaputt: number | null } {
  const saetze: CsvZeile[] = [];
  let felder: string[] = [];
  let feld = '';
  let zeile = 1;
  let beginn = 1;
  let i = 0;
  const satzEnde = () => {
    felder.push(feld);
    if (felder.some((f) => f.trim() !== '')) saetze.push({ nr: beginn, felder });
    felder = [];
    feld = '';
  };
  while (i < text.length && saetze.length <= CSV_MAX_ZEILEN) {
    const z = text[i];
    if (z === '"' && feld === '') {
      let j = i + 1;
      for (;;) {
        if (j >= text.length) return { saetze, kaputt: beginn };
        if (text[j] === '"') {
          if (text[j + 1] !== '"') break;
          j++;
        } else if (text[j] === '\n') zeile++;
        feld += text[j];
        j++;
      }
      i = j + 1;
      const danach = text[i];
      if (danach !== undefined && danach !== trenner && danach !== '\n' && danach !== '\r')
        return { saetze, kaputt: beginn };
      continue;
    }
    if (z === trenner) {
      felder.push(feld);
      feld = '';
    } else if (z === '\n' || z === '\r') {
      if (z === '\r' && text[i + 1] === '\n') i++;
      satzEnde();
      zeile++;
      beginn = zeile;
    } else feld += z;
    i++;
  }
  satzEnde();
  return { saetze, kaputt: null };
}

/** Das `'`, das der Export vor `= + - @` setzt, wieder weg. */
const ohneSchutz = (f: string): string =>
  f.startsWith("'") && CSV_FORMEL.test(f.slice(1)) ? f.slice(1) : f;

export function csvLesen(roh: string): CsvGelesen {
  if (roh.length > CSV_MAX_ZEICHEN) return fehler('zu-gross');
  const text = roh.startsWith(CSV_BOM) ? roh.slice(CSV_BOM.length) : roh;
  if (text.trim() === '') return fehler('leer');
  if (text.includes('\u0000')) return fehler('kein-text');

  // Das Trennzeichen: mindestens zwei Überschriften, und die meisten Zeilen haben gleich viele Felder. Nur die Überschrift
  // zu zählen genügt nicht – „So, 18.10.2026“ enthält in jeder Terminspalte ein Komma.
  let beste: (ReturnType<typeof zerlegen> & { trenner: string; anteil: number }) | null = null;
  let kaputt: number | null = null;
  const rohZeilen = text.split(/\r\n|\r|\n/).filter((z) => z.trim() !== '').length;
  for (const trenner of TRENNZEICHEN) {
    const r = zerlegen(text, trenner);
    kaputt ??= r.kaputt;
    const breite = r.saetze[0]?.felder.length ?? 0;
    if (breite < 2) continue;
    // Nach einem Abbruch fehlt der Rest – dann zählt er als „passt nicht“, sonst gewänne die Überschrift allein.
    const von = r.kaputt === null ? r.saetze.length : rohZeilen;
    const anteil = r.saetze.filter((s) => s.felder.length === breite).length / von;
    if (!beste || anteil > beste.anteil) beste = { ...r, trenner, anteil };
  }
  const schaden = beste ? beste.kaputt : kaputt;
  if (schaden !== null) return fehler('anfuehrung', `(ab Zeile ${schaden})`);
  if (!beste) return fehler('keine-spalten');

  const [ueberschrift, ...rest] = beste.saetze;
  const breite = ueberschrift.felder.length;
  if (breite > CSV_MAX_SPALTEN || beste.saetze.length > CSV_MAX_ZEILEN) return fehler('zu-gross');
  // Hinter der letzten benannten Spalte darf nichts stehen.
  const benannt = ueberschrift.felder
    .map((f) => f.trim())
    .join('\n')
    .trimEnd()
    .split('\n').length;
  const zeilen: CsvZeile[] = [];
  for (const s of rest) {
    // Auch wenn das Überzählige leer ist: Dann sind die Antworten davor vielleicht verrutscht. Excel und Numbers hängen Trennzeichen
    // an alle Zeilen, auch an die Überschrift – das passt.
    if (s.felder.length > breite || s.felder.slice(benannt).some((f) => f.trim() !== ''))
      return fehler('spalten', `(Zeile ${s.nr})`);
    zeilen.push({
      nr: s.nr,
      felder: Array.from({ length: breite }, (_, i) => ohneSchutz(s.felder[i] ?? '')),
    });
  }
  return {
    ok: true,
    trennzeichen: beste.trenner,
    kopf: ueberschrift.felder.map(ohneSchutz),
    zeilen,
    nichtUtf8: text.includes('\uFFFD'),
  };
}

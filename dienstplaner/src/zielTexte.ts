/**
 * **Die Worte zum Ziel je Person** (Z1-1) – eine Stelle für „Personen“, „Wer kann?“, das Zauberstab-Fenster und die
 * Einstellungen. Gerechnet wird nicht hier (`shared/dienstplan/zauberRegeln.ts`).
 */
import type {
  Blocklaenge,
  ZielBlock,
  ZielGrenzen,
  VorrangStufe,
  ZielRegel,
  Zaehlart,
} from '@shared/dienstplan/zauberRegeln';

/** „1 Diensttag“, „2 Diensttage“ bzw. „1 Dienst“, „2 Dienste“. */
export const einsatzWort = (n: number, zaehlen: Zaehlart): string =>
  zaehlen === 'tag' ? (n === 1 ? 'Diensttag' : 'Diensttage') : n === 1 ? 'Dienst' : 'Dienste';

/** Was für die Person gilt, als Text: „mindestens 2“, „höchstens 3“, „2 bis 3“, „genau 2“, „nie“, „kein Ziel“. */
export function zielBereichText(g: ZielGrenzen): string {
  if (g.max === 0) return 'nie';
  if (g.max !== null && g.max === g.min) return `genau ${g.min}`;
  if (g.max !== null && g.min > 0) return `${g.min} bis ${g.max}`;
  if (g.max !== null) return `höchstens ${g.max}`;
  if (g.min > 0) return `mindestens ${g.min}`;
  return 'kein Ziel';
}

/** Der Hinweis am Zähler: „Oktober bis Dezember 2026: 1 Diensttag, Ziel mindestens 2“. */
export const zielTitel = (
  block: Pick<ZielBlock, 'titel'>,
  zahl: number,
  zaehlen: Zaehlart,
  g: ZielGrenzen,
): string => `${block.titel}: ${zahl} ${einsatzWort(zahl, zaehlen)}, Ziel ${zielBereichText(g)}`;

export const NICHT_VOLLSTAENDIG = (block: Pick<ZielBlock, 'name'>): string =>
  `Einsätze ${block.name} nicht vollständig geladen`;

const JE: Record<Blocklaenge, string> = {
  1: 'je Monat',
  2: 'alle zwei Monate',
  3: 'je Quartal',
  6: 'je Halbjahr',
};

/** Die Regel der Gruppe in einem Satz – das Band im Zauberstab-Fenster: „Ziel 1–3 Diensttage je Quartal“. */
export function regelSatz(r: ZielRegel): string {
  const bereich =
    r.max === null
      ? r.min > 0
        ? `mindestens ${r.min}`
        : 'ohne Grenzen'
      : r.min > 0
        ? `${r.min}–${r.max}`
        : `höchstens ${r.max}`;
  const wort = einsatzWort(r.max ?? Math.max(r.min, 2), r.zaehlen);
  return `Ziel ${bereich} ${wort} ${JE[r.monate]}`;
}

/** Die Wahl des Zeitraums mit den Blöcken als Klartext (Einstellungen). */
export const BLOCK_WAHL: { wert: Blocklaenge; label: string; bloecke: string }[] = [
  { wert: 1, label: '1 Monat', bloecke: 'Jeder Monat für sich.' },
  { wert: 2, label: '2 Monate', bloecke: 'Jan–Feb, Mär–Apr, Mai–Jun, Jul–Aug, Sep–Okt, Nov–Dez.' },
  { wert: 3, label: '3 Monate', bloecke: 'Jan–Mär, Apr–Jun, Jul–Sep, Okt–Dez.' },
  { wert: 6, label: '6 Monate', bloecke: 'Jan–Jun, Jul–Dez.' },
];

/** Die Folge-Regel im Band des Zauberstab-Fensters: „höchstens 2 in Folge“. */
export const folgeSatz = (max: number): string => `höchstens ${max} in Folge`;

/**
 * „Wichtige Termine zuerst“ im Band des Zauberstab-Fensters: „Weihnachten, Ostern zuerst“ (bis drei Wörter, dann „+2“);
 * ohne Wörter „wichtige Termine zuerst“ (nur die Wahlen am Termin).
 */
export const VORRANG_BAND_WOERTER = 3;
export function vorrangSatz(woerter: readonly string[]): string {
  if (woerter.length === 0) return 'wichtige Termine zuerst';
  const mehr = woerter.length - VORRANG_BAND_WOERTER;
  return `${woerter.slice(0, VORRANG_BAND_WOERTER).join(', ')}${mehr > 0 ? ` +${mehr}` : ''} zuerst`;
}

/** Die Worte der Auswahl am Kopf eines Termins. */
export const VORRANG_STUFEN: readonly { stufe: VorrangStufe; text: string }[] = [
  { stufe: 'zuerst', text: 'zuerst' },
  { stufe: 'normal', text: 'normal' },
  { stufe: 'spaeter', text: 'später' },
];
export const VORRANG_NICHT_GEMERKT = 'Nicht gemerkt – gilt nur für dieses Mal.';

/** Das Zeichen im Raster, an der Matrix und am Platz: „»3“, bei womöglich längerer Folge „»3+“. */
export const folgeZeichen = (position: number, plus: boolean): string =>
  `»${position}${plus ? '+' : ''}`;

/** Der Hinweis am Zeichen: „3. Termin in Folge – höchstens 2“. */
export const folgeTitel = (position: number, max: number, plus = false): string =>
  `${position}. Termin in Folge${plus ? ' oder mehr' : ''} – höchstens ${max}`;

/** Das Stück Text, wenn die Regel nicht rechnen kann („Nochmal“ daneben). */
export const FOLGE_NICHT_VOLLSTAENDIG = 'Termine in Folge nicht vollständig geladen';

/** Was in der Folge passiert: Nachbarn nur davor („schon 2“) oder auch danach („wären 3“). */
export interface FolgeWerte {
  davor: number;
  danach: number;
  laenge: number;
  plus: boolean;
}

/** „Wer kann?“: „schon 2 in Folge“ bzw. „wären 3 in Folge“ (mit „+“, wenn die Folge womöglich länger ist). */
export const folgeKurz = (f: FolgeWerte): string =>
  f.danach === 0
    ? `schon ${f.davor}${f.plus ? '+' : ''} in Folge`
    : `wären ${f.laenge}${f.plus ? '+' : ''} in Folge`;

/** „1 Termin“, aber „1+ Termine“ und „2 Termine“. */
export const terminWort = (n: number, plus = false): string =>
  n === 1 && !plus ? 'Termin' : 'Termine';

/** Zauberstab-Fenster, Grund unter „Passt eher nicht“: „schon 2 Termine in Folge (höchstens 2)“. */
export const folgeGrund = (f: FolgeWerte, max: number): string =>
  f.danach === 0
    ? `schon ${f.davor}${f.plus ? '+' : ''} ${terminWort(f.davor, f.plus)} in Folge (höchstens ${max})`
    : `wären ${f.laenge}${f.plus ? '+' : ''} ${terminWort(f.laenge, f.plus)} in Folge (höchstens ${max})`;

/** Einstellungen › Zauberstab: der zweite Schalter (Z1-2). */
export const FOLGE_SCHALTER = 'Nicht zu oft hintereinander';

/** „Wichtige Termine zuerst planen“ (Z1-3) – der dritte Schalter. */
export const VORRANG_SCHALTER = 'Wichtige Termine zuerst planen';
export const VORRANG_AUS_SATZ =
  'Aus: Bestimmte Termine bekommen ihre Leute, bevor das Ziel oder die Folge-Grenze erreicht ist.';
export const VORRANG_AN_SATZ =
  'Ändert nur die Reihenfolge, in der der Zauberstab die Termine füllt – sonst früher zuerst.';
export const VORRANG_WOERTER_TITEL = 'Zuerst, wenn der Name enthält:';
export const VORRANG_EINZELN_SATZ =
  'Einzelne Termine stellst du im Zauberstab-Fenster am Kopf des Termins ein.';

/** Aus: ein Satz, was der Schalter tut. */
export const FOLGE_AUS_SATZ =
  'Aus: Der Zauberstab schlägt auch jemanden vor, der dadurch sehr oft direkt hintereinander dran wäre.';

/** An: wie gezählt wird – die Diensttage der Dienstgruppe, nicht Kalenderwochen. */
export const folgeAnSatz = (gruppe: string): string =>
  `Gezählt wird über die Termine, an denen ${gruppe} Dienste hat – auch die vor dem gezeigten Zeitraum. Mehrere Termine am selben Tag zählen als einer.`;

/** Z2: der Schalter „Sperre bleibt“ unter „Wichtige Termine zuerst planen“ (Einstellungen › Zauberstab). */
export const SPERRE_SCHALTER = 'Sperre bleibt, auch wenn jemand eingetragen wird';
export const SPERRE_SATZ =
  'An: Nach einer Absage ist der Platz wieder gesperrt. Aus: Die Sperre endet, sobald der Eintrag gesendet ist.';

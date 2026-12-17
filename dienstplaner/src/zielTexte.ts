/**
 * **Die Worte zum Ziel je Person** (Z1-1) – eine Stelle für „Personen“, „Wer kann?“, das Zauberstab-Fenster und die
 * Einstellungen. Gerechnet wird nicht hier (`shared/dienstplan/zauberRegeln.ts`).
 */
import type {
  ZielBlock,
  ZielGrenzen,
  VorrangStufe,
  ZielRegel,
  Zaehlart,
} from '@shared/dienstplan/zauberRegeln';
import type { ErklaerungPunkt } from './Erklaerung';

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

/** „je Monat“, „je Quartal“ … – sonst „je N Monate“ (zwei Monate bleiben „alle zwei Monate“). */
const JE = (monate: number): string =>
  ({ 1: 'je Monat', 2: 'alle zwei Monate', 3: 'je Quartal', 6: 'je Halbjahr', 12: 'je Jahr' })[
    monate as 1 | 2 | 3 | 6 | 12
  ] ?? `je ${monate} Monate`;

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
  return `Ziel ${bereich} ${wort} ${JE(r.monate)}`;
}

/** Die Wahl des Zeitraums (Einstellungen) – die Blöcke beginnen immer im Januar, der erste steht als Beispiel dabei. */
export const BLOCK_WAHL: readonly { wert: number; label: string }[] = [
  { wert: 1, label: '1 Monat' },
  { wert: 2, label: '2 Monate (Jan–Feb …)' },
  { wert: 3, label: '3 Monate (Jan–Mär …)' },
  { wert: 6, label: '6 Monate (Jan–Jun …)' },
];

/** „Zwei Dienste am Tag“ (Einstellungen): wie mehrere Dienste einer Person am selben Tag zählen. */
export const ZAEHLEN_WAHL: readonly { wert: Zaehlart; label: string }[] = [
  { wert: 'tag', label: 'zählen einmal' },
  { wert: 'dienst', label: 'zählen zweimal' },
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

/** Einstellungen › Zauberstab: die vier Schalter, je einer am Kopf einer Karte (Z1-1 bis Z1-3, Z2). */
export const ZIEL_SCHALTER = 'Ziel je Person';
export const FOLGE_SCHALTER = 'Nicht zu oft hintereinander';
export const VORRANG_SCHALTER = 'Wichtige Termine zuerst planen';
export const SPERRE_SCHALTER = 'Gesperrte Plätze bleiben gesperrt';

/** „Wie funktioniert das?“ unter den vier Karten (EO-2) – alle Erklärungen an einer Stelle. */
export const ZAUBER_ERKLAERUNG: readonly ErklaerungPunkt[] = [
  {
    wort: 'Ohne Regeln',
    text: 'Der Zauberstab rechnet wie ChurchTools. Die Regeln gelten nur für diese Dienstgruppe.',
  },
  {
    wort: 'Ziel',
    text: 'Wer unter dem Mindestwert liegt, wird zuerst vorgeschlagen, über den Höchstwert kommt niemand. Höchstens leer = keine Obergrenze, 0 = nie vorschlagen. Leere Felder bei einer Person: Es gilt der Wert für alle.',
  },
  {
    wort: 'In Folge',
    text: 'Gezählt werden die Tage, an denen die Dienstgruppe Dienste hat, auch vor dem gezeigten Zeitraum.',
  },
  {
    wort: 'Zuerst planen',
    text: 'Ändert nur die Reihenfolge: Diese Termine bekommen ihre Leute, bevor Ziel oder Folge erreicht sind. Einzelne Termine stellst du im Zauberstab-Fenster am Kopf des Termins ein.',
  },
  {
    wort: 'Gesperrte Plätze',
    text: 'An: Nach einer Absage ist der Platz wieder gesperrt. Aus: Die Sperre endet, sobald der Eintrag gesendet ist.',
  },
];

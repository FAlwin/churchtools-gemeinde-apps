/**
 * **Die Worte zu „Wie oft je Person“** (Z1-1, EO-2b; im Code heißt die Regel weiter „Ziel“) – eine Stelle für „Personen“,
 * „Wer kann?“, das Zauberstab-Fenster und die Einstellungen. Gerechnet wird nicht hier (`shared/dienstplan/zauberRegeln.ts`).
 */
import { MONATE, MONATE_KURZ } from '@shared/ct/datum';
import {
  teiltJahr,
  zielBlock,
  type ZielBlock,
  type ZielGrenzen,
  type VorrangStufe,
  type ZielRegel,
  type Zaehlart,
} from '@shared/dienstplan/zauberRegeln';
import type { ErklaerungPunkt } from './Erklaerung';

/** „1 Diensttag“, „2 Diensttage“ bzw. „1 Dienst“, „2 Dienste“. */
export const einsatzWort = (n: number, zaehlen: Zaehlart): string =>
  zaehlen === 'tag' ? (n === 1 ? 'Diensttag' : 'Diensttage') : n === 1 ? 'Dienst' : 'Dienste';

/** Was für die Person gilt, als Text: „mindestens 2“, „höchstens 3“, „2 bis 3“, „genau 2“, „nie“, „keine Vorgabe“. */
export function zielBereichText(g: ZielGrenzen): string {
  if (g.max === 0) return 'nie';
  if (g.max !== null && g.max === g.min) return `genau ${g.min}`;
  if (g.max !== null && g.min > 0) return `${g.min} bis ${g.max}`;
  if (g.max !== null) return `höchstens ${g.max}`;
  if (g.min > 0) return `mindestens ${g.min}`;
  return 'keine Vorgabe';
}

/** Der Hinweis am Zähler: „Oktober bis Dezember 2026: 1 Diensttag, Vorgabe mindestens 2“. */
export const zielTitel = (
  block: Pick<ZielBlock, 'titel'>,
  zahl: number,
  zaehlen: Zaehlart,
  g: ZielGrenzen,
): string => `${block.titel}: ${zahl} ${einsatzWort(zahl, zaehlen)}, Vorgabe ${zielBereichText(g)}`;

export const NICHT_VOLLSTAENDIG = (block: Pick<ZielBlock, 'name'>): string =>
  `Einsätze ${block.name} nicht vollständig geladen`;

/** „je Monat“, „je Quartal“ … – sonst „je N Monate“ (zwei Monate bleiben „alle zwei Monate“). */
const JE = (monate: number): string =>
  ({ 1: 'je Monat', 2: 'alle zwei Monate', 3: 'je Quartal', 6: 'je Halbjahr', 12: 'je Jahr' })[
    monate as 1 | 2 | 3 | 6 | 12
  ] ?? `je ${monate} Monate`;

/** Die Regel der Gruppe in einem Satz – das Band im Zauberstab-Fenster: „Wie oft 1–3 Diensttage je Quartal“. */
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
  return `Wie oft ${bereich} ${wort} ${JE(r.monate)}`;
}

/** Die Länge eines Abschnitts (Einstellungen): „1 Monat“, „4 Monate“. */
export const laengeText = (monate: number): string =>
  monate === 1 ? '1 Monat' : `${monate} Monate`;

/** Die zwölf Startmonate der Auswahl „ab“ (Wert = Monatsnummer 1 bis 12). */
export const START_WAHL: readonly { wert: number; label: string }[] = MONATE.map((label, i) => ({
  wert: i + 1,
  label,
}));

/** „im Monat“ bzw. „in 3 Monaten“ – hinter „Mindestens“, „Höchstens“ und in den Sätzen zur Wirkung. */
export const imAbschnitt = (monate: number): string =>
  monate === 1 ? 'im Monat' : `in ${monate} Monaten`;

/** „2-mal“ – der Wert der Knöpfe. */
export const malText = (n: number): string => `${n}-mal`;

/** Der leere Höchstwert in Worten. */
export const KEINE_GRENZE = 'keine Grenze';

/** Der Satz unter „Mindestens“: was der Wert bewirkt. */
export const mindestensSatz = (min: number, monate: number): string =>
  min === 0
    ? 'Kein Mindestwert.'
    : `Wer ${imAbschnitt(monate)} weniger als ${malText(min)} dran war, kommt zuerst dran.`;

/** Der Satz unter „Höchstens“: was der Wert bewirkt (`null` = keine Grenze). */
export const hoechstensSatz = (max: number | null, monate: number): string =>
  max === null
    ? 'Der Zauberstab schlägt so oft vor, wie es passt.'
    : max === 0
      ? 'Wird nie vorgeschlagen.'
      : `Nach ${malText(max)} ${imAbschnitt(monate)} wird niemand mehr vorgeschlagen.`;

/** Eine Ausnahme in einer Zeile: „mind. 0-mal · max. 1-mal“ (die wirksamen Werte, `null` = keine Grenze). */
export const ausnahmeText = (min: number, max: number | null): string =>
  `mind. ${malText(min)} · ${max === null ? KEINE_GRENZE : `max. ${malText(max)}`}`;

/** Wie die Abschnitte laufen – der kleine Satz unter „Gezählt je“. */
export type AbschnittVorschau =
  | { art: 'beginnt'; erster: string }
  | { art: 'laeuft'; jetzt: string; dann: string[] };

/** Ein Abschnitt kurz: „Okt–Dez“, „Okt“; Jahr nur, wo es etwas sagt (über den Jahreswechsel, bei wandernden Abschnitten hinten). */
function abschnittKurz(b: Pick<ZielBlock, 'von' | 'bis'>, monate: number): string {
  const von = { j: Number(b.von.slice(0, 4)), m: Number(b.von.slice(5, 7)) - 1 };
  const bis = { j: Number(b.bis.slice(0, 4)), m: Number(b.bis.slice(5, 7)) - 1 };
  if (monate === 1) return MONATE_KURZ[von.m];
  const kreuzt = von.j !== bis.j;
  return `${MONATE_KURZ[von.m]}${kreuzt ? ` ${von.j}` : ''}–${MONATE_KURZ[bis.m]}${kreuzt || !teiltJahr(monate) ? ` ${bis.j}` : ''}`;
}

/** Der erste Tag des Monats nach `tag` (`JJJJ-MM-TT`). */
function ersterDesNaechstenMonats(tag: string): string {
  const j = Number(tag.slice(0, 4));
  const m = Number(tag.slice(5, 7));
  return `${String(m === 12 ? j + 1 : j).padStart(4, '0')}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`;
}

/**
 * **Der laufende Abschnitt und die zwei nächsten** („jetzt Okt–Dez, dann Jan–Mär, Apr–Jun …“) – damit man sieht, wie
 * gezählt wird. Liegt `heute` vor dem ersten Abschnitt eines wandernden Zeitraums (Startjahr in der Zukunft), heißt es
 * „beginnt Jan–Mai 2027“. `heute` kommt vom Aufrufer (`JJJJ-MM-TT`), hier nie die Uhr.
 */
export function abschnittVorschau(
  regel: Pick<ZielRegel, 'monate' | 'start' | 'jahr'>,
  heute: string,
): AbschnittVorschau {
  const { monate } = regel;
  if (!teiltJahr(monate) && regel.jahr !== undefined) {
    const anker = `${String(regel.jahr).padStart(4, '0')}-${String(regel.start ?? 1).padStart(2, '0')}-01`;
    if (heute < anker)
      return { art: 'beginnt', erster: abschnittKurz(zielBlock(anker, regel), monate) };
  }
  const erster = zielBlock(heute, regel);
  const zweiter = zielBlock(ersterDesNaechstenMonats(erster.bis), regel);
  const dritter = zielBlock(ersterDesNaechstenMonats(zweiter.bis), regel);
  return {
    art: 'laeuft',
    jetzt: abschnittKurz(erster, monate),
    dann: [abschnittKurz(zweiter, monate), abschnittKurz(dritter, monate)],
  };
}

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
export const ZIEL_SCHALTER = 'Wie oft je Person';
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
    wort: 'Wie oft je Person',
    text: 'Gezählt wird in Abschnitten von 1 bis 12 Monaten ab einem Startmonat (z. B. 4 Monate ab September). Wer in einem Abschnitt unter dem Mindestwert liegt, wird zuerst vorgeschlagen, über den Höchstwert kommt niemand. „Keine Grenze“ beim Höchstwert heißt: keine Obergrenze, 0 = nie vorschlagen. Eine Ausnahme gilt nur für die eine Person; was dort nicht geändert ist, gilt wie für alle.',
  },
  {
    wort: 'In Folge',
    text: 'Gezählt werden die Tage, an denen die Dienstgruppe Dienste hat, auch vor dem gezeigten Zeitraum.',
  },
  {
    wort: 'Zuerst planen',
    text: 'Ändert nur die Reihenfolge: Diese Termine bekommen ihre Leute, bevor „Wie oft je Person“ oder die Folge-Grenze erreicht ist. Einzelne Termine stellst du im Zauberstab-Fenster am Kopf des Termins ein.',
  },
  {
    wort: 'Gesperrte Plätze',
    text: 'An: Nach einer Absage ist der Platz wieder gesperrt. Aus: Die Sperre endet, sobald der Eintrag gesendet ist.',
  },
];

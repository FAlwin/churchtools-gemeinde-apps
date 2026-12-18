/**
 * **Das Formular der Zauberstab-Regeln** (Z1-1, Einstellungen) – reine Regeln, ohne Oberfläche: aus den gespeicherten Regeln
 * ein Entwurf mit Feldtexten (leer = Standard), und zurück in Regeln mit Prüfung. Gespeichert wird nur, was
 * `zauberRegelnAus` liest (`ZielRegel`); Zahlen 0 bis `GRENZE_ZAHL`, der **wirksame** Mindestwert darf nie über dem wirksamen
 * Höchstwert liegen (`zielFuer`) – für den Standard und für jede Person.
 */
import {
  GRENZE_FOLGE,
  GRENZE_ZAHL,
  JAHR_MAX,
  JAHR_MIN,
  MAX_WOERTER,
  standardRegeln,
  WORT_MAX,
  WORT_MIN,
  zeitraumKanonisch,
  zielFuer,
  type VorrangRegel,
  type ZauberRegeln,
  type Zaehlart,
  type ZielRegel,
} from './zauberRegeln';
import { suchText } from '../organigramm/ansichten';

/** Die Felder als Text – leer heißt „Standard“ (bei Personen) bzw. 0 / keine Obergrenze (beim Standard). */
export interface ZauberEntwurf {
  an: boolean;
  /** Länge eines Blocks in Monaten (1 bis 12). */
  monate: number;
  /** Startmonat (1 = Januar, Vorgabe). */
  start: number;
  /** Startjahr – zählt nur, wenn `monate` die 12 nicht teilt (sonst wird es beim Speichern weggelassen). */
  jahr: number;
  zaehlen: Zaehlart;
  min: string;
  max: string;
  /** `personId` (als Text) → `[mindestens, höchstens]`. */
  personen: Record<string, [string, string]>;
  /** „Nicht zu oft hintereinander“ (Z1-2): Schalter und „höchstens … Termine in Folge“ als Text. */
  folgeAn: boolean;
  folgeMax: string;
  /** „Wichtige Termine zuerst planen“ (Z1-3): Schalter und Stichwörter (jedes einzeln geprüft, `wortHinzufuegen`). */
  vorrangAn: boolean;
  woerter: string[];
  /**
   * Die Wahlen aus dem Zauberstab-Fenster – das Formular **ändert sie nie**, es reicht sie unverändert durch (so löscht
   * „Speichern“ in den Einstellungen keine Wahl, die jemand im Fenster getroffen hat, und umgekehrt).
   */
  vorrangTermine: VorrangRegel['termine'];
  /** „Gesperrte Plätze“ (Z2): Bleibt die Sperre, auch wenn jemand eingetragen wird? (`true` = ja, der Standard) */
  sperreBleibt: boolean;
}

/**
 * Schlüssel der Fehler: `min`, `max`, `standard` (Mindestwert über Höchstwert), `p<id>min`, `p<id>max`, `p<id>` (beides),
 * dazu `zeitraum` (EO-2b), `folgeMax` (Z1-2) und `woerter` (Z1-3) – **nie mit `p` + Ziffer beginnen**, sonst hielte die Tabelle ihn für den Fehler einer Person.
 */
export type ZauberFehler = Record<string, string>;

export const FEHLER_ZAHL = `Eine ganze Zahl von 0 bis ${GRENZE_ZAHL}.`;
export const FEHLER_ZEITRAUM = `Länge 1 bis 12 Monate, Startmonat 1 bis 12, Startjahr ${JAHR_MIN} bis ${JAHR_MAX}.`;
export const FEHLER_FOLGE = `Eine ganze Zahl von 1 bis ${GRENZE_FOLGE}.`;
export const FEHLER_MIN_UEBER_MAX = 'Der Mindestwert ist größer als der Höchstwert.';
export const FEHLER_WOERTER =
  'Die Stichwörter passen nicht (zu kurz, zu lang, doppelt oder zu viele).';

/** Jahr, wenn weder die Regel noch der Aufrufer eins nennt (nur eine Vorbelegung des Feldes, nie gespeichert). */
const JAHR_VORGABE = 2026;

const text = (n: number | null): string => (n === null ? '' : String(n));

/** `heuteJahr`: Vorbelegung des Startjahrs, wenn die Regel keins hat (der Aufrufer kennt „heute“ – hier nie die Uhr). */
export function entwurfVon(r: ZauberRegeln, heuteJahr: number = JAHR_VORGABE): ZauberEntwurf {
  const z = r.ziel;
  return {
    an: z.an,
    monate: z.monate,
    start: z.start ?? 1,
    jahr: z.jahr ?? heuteJahr,
    zaehlen: z.zaehlen,
    min: z.min === 0 ? '' : String(z.min),
    max: text(z.max),
    personen: Object.fromEntries(
      Object.entries(z.personen).map(([id, [a, b]]) => [
        id,
        [text(a), text(b)] as [string, string],
      ]),
    ),
    folgeAn: r.folge.an,
    folgeMax: String(r.folge.max),
    vorrangAn: r.vorrang.an,
    woerter: [...r.vorrang.woerter],
    vorrangTermine: r.vorrang.termine,
    sperreBleibt: r.sperren.bleibt,
  };
}

/** Ein Feld: `''` → `null`, eine gültige Zahl, sonst `'fehler'`. */
function zahlAus(t: string): number | null | 'fehler' {
  const s = t.trim();
  if (s === '') return null;
  if (!/^\d{1,2}$/.test(s)) return 'fehler';
  const n = Number(s);
  return n <= GRENZE_ZAHL ? n : 'fehler';
}

/**
 * Aus dem Entwurf die Regeln – `regeln` gilt nur, wenn `fehler` leer ist. Eine Person ohne eigene Werte fällt weg (Standard).
 */
export function regelnAusEntwurf(e: ZauberEntwurf): { regeln: ZauberRegeln; fehler: ZauberFehler } {
  const fehler: ZauberFehler = {};
  const feld = (t: string, schluessel: string): number | null => {
    const n = zahlAus(t);
    if (n === 'fehler') {
      fehler[schluessel] = FEHLER_ZAHL;
      return null;
    }
    return n;
  };
  const min = feld(e.min, 'min') ?? 0;
  const max = feld(e.max, 'max');
  const personen: ZielRegel['personen'] = {};
  for (const [id, [a, b]] of Object.entries(e.personen)) {
    const pa = feld(a, `p${id}min`);
    const pb = feld(b, `p${id}max`);
    if (pa !== null || pb !== null) personen[id] = [pa, pb];
  }
  // „Nicht zu oft hintereinander“: Ist die Regel aus, bleibt ein halb getipptes Feld ohne Folgen (es gilt der Standard).
  const folgeZahl = /^\d{1,2}$/.test(e.folgeMax.trim()) ? Number(e.folgeMax.trim()) : NaN;
  const folgeGut = Number.isInteger(folgeZahl) && folgeZahl >= 1 && folgeZahl <= GRENZE_FOLGE;
  if (e.folgeAn && !folgeGut) fehler.folgeMax = FEHLER_FOLGE;
  const folge = { an: e.folgeAn, max: folgeGut ? folgeZahl : standardRegeln().folge.max };
  // Die Stichwörter kommen aus `wortHinzufuegen` und sind schon geprüft – hier nur die Gegenprobe, damit nie etwas
  // gespeichert wird, das `zauberRegelnAus` nicht wieder läse.
  const woerterGut =
    e.woerter.length <= MAX_WOERTER &&
    e.woerter.every((w) => w === w.trim() && w.length >= WORT_MIN && w.length <= WORT_MAX) &&
    new Set(e.woerter.map(suchText)).size === e.woerter.length;
  if (!woerterGut) fehler.woerter = FEHLER_WOERTER;
  const vorrang: VorrangRegel = { an: e.vorrangAn, woerter: e.woerter, termine: e.vorrangTermine };
  const ganz = (n: number, von: number, bis: number) => Number.isInteger(n) && n >= von && n <= bis;
  const zeitraumGut =
    ganz(e.monate, 1, 12) &&
    ganz(e.start, 1, 12) &&
    (12 % e.monate === 0 || ganz(e.jahr, JAHR_MIN, JAHR_MAX));
  if (!zeitraumGut) fehler.zeitraum = FEHLER_ZEITRAUM;
  const ziel: ZielRegel = {
    an: e.an,
    monate: e.monate,
    ...(zeitraumGut ? zeitraumKanonisch(e.monate, e.start, e.jahr) : {}),
    zaehlen: e.zaehlen,
    min,
    max,
    personen,
  };
  if (!fehler.min && !fehler.max && max !== null && min > max)
    fehler.standard = FEHLER_MIN_UEBER_MAX;
  for (const id of Object.keys(personen)) {
    if (fehler[`p${id}min`] || fehler[`p${id}max`]) continue;
    const g = zielFuer(ziel, Number(id));
    if (g.max !== null && g.min > g.max) fehler[`p${id}`] = FEHLER_MIN_UEBER_MAX;
  }
  return { regeln: { ziel, folge, vorrang, sperren: { bleibt: e.sperreBleibt } }, fehler };
}

/** Sind zwei Regeln gleich – unabhängig von der Reihenfolge der Personen? */
export function regelnGleich(a: ZauberRegeln, b: ZauberRegeln): boolean {
  const norm = (r: ZauberRegeln) =>
    JSON.stringify({
      ...r.ziel,
      personen: Object.entries(r.ziel.personen).sort(([x], [y]) => Number(x) - Number(y)),
      folge: r.folge,
      sperren: r.sperren,
      vorrang: {
        ...r.vorrang,
        termine: Object.entries(r.vorrang.termine).sort(([x], [y]) => Number(x) - Number(y)),
      },
    });
  return norm(a) === norm(b);
}

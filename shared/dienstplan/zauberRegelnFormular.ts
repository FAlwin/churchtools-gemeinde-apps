/**
 * **Das Formular der Zauberstab-Regeln** (Z1-1, Einstellungen) – reine Regeln, ohne Oberfläche: aus den gespeicherten Regeln
 * ein Entwurf mit Feldtexten (leer = Standard), und zurück in Regeln mit Prüfung. Gespeichert wird nur, was
 * `zauberRegelnAus` liest (`ZielRegel`); Zahlen 0 bis `GRENZE_ZAHL`, der **wirksame** Mindestwert darf nie über dem wirksamen
 * Höchstwert liegen (`zielFuer`) – für den Standard und für jede Person.
 */
import {
  GRENZE_FOLGE,
  GRENZE_ZAHL,
  standardRegeln,
  zielFuer,
  type Blocklaenge,
  type ZauberRegeln,
  type Zaehlart,
  type ZielRegel,
} from './zauberRegeln';

/** Die Felder als Text – leer heißt „Standard“ (bei Personen) bzw. 0 / keine Obergrenze (beim Standard). */
export interface ZauberEntwurf {
  an: boolean;
  monate: Blocklaenge;
  zaehlen: Zaehlart;
  min: string;
  max: string;
  /** `personId` (als Text) → `[mindestens, höchstens]`. */
  personen: Record<string, [string, string]>;
  /** „Nicht zu oft hintereinander“ (Z1-2): Schalter und „höchstens … Termine in Folge“ als Text. */
  folgeAn: boolean;
  folgeMax: string;
}

/**
 * Schlüssel der Fehler: `min`, `max`, `standard` (Mindestwert über Höchstwert), `p<id>min`, `p<id>max`, `p<id>` (beides),
 * dazu `folgeMax` (Z1-2) – **nie mit `p` + Ziffer beginnen**, sonst hielte die Tabelle ihn für den Fehler einer Person.
 */
export type ZauberFehler = Record<string, string>;

export const FEHLER_ZAHL = `Eine ganze Zahl von 0 bis ${GRENZE_ZAHL}.`;
export const FEHLER_FOLGE = `Eine ganze Zahl von 1 bis ${GRENZE_FOLGE}.`;
export const FEHLER_MIN_UEBER_MAX = 'Der Mindestwert ist größer als der Höchstwert.';

const text = (n: number | null): string => (n === null ? '' : String(n));

export function entwurfVon(r: ZauberRegeln): ZauberEntwurf {
  const z = r.ziel;
  return {
    an: z.an,
    monate: z.monate,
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
  const ziel: ZielRegel = { an: e.an, monate: e.monate, zaehlen: e.zaehlen, min, max, personen };
  if (!fehler.min && !fehler.max && max !== null && min > max)
    fehler.standard = FEHLER_MIN_UEBER_MAX;
  for (const id of Object.keys(personen)) {
    if (fehler[`p${id}min`] || fehler[`p${id}max`]) continue;
    const g = zielFuer(ziel, Number(id));
    if (g.max !== null && g.min > g.max) fehler[`p${id}`] = FEHLER_MIN_UEBER_MAX;
  }
  return { regeln: { ziel, folge }, fehler };
}

/** Sind zwei Regeln gleich – unabhängig von der Reihenfolge der Personen? */
export function regelnGleich(a: ZauberRegeln, b: ZauberRegeln): boolean {
  const norm = (r: ZauberRegeln) =>
    JSON.stringify({
      ...r.ziel,
      personen: Object.entries(r.ziel.personen).sort(([x], [y]) => Number(x) - Number(y)),
      folge: r.folge,
    });
  return norm(a) === norm(b);
}

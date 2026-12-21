/**
 * **Vorschlag „Schneller zurück“** (Wunsch Alwin, 20.12.2026; entschieden 21.12.2026): Wer das Liedblatt 3-mal
 * innerhalb von 10 Minuten über „← Ablauf“ (bzw. „← Lieder“) verlässt, bekommt dort, wo er landet, einmal den
 * Vorschlag, den Doppeltipp einzuschalten. Nach „Einschalten“ oder „Nein danke“ nie wieder – je Gerät.
 *
 * Gezählt wird NUR der Knopf im Kopf des Liedblatts (`BlattKopf` → `onBack`), nicht das Schließen per Doppeltipp.
 */
import {
  doppeltippAbonnieren,
  getDoppeltippSchliesst,
  getZurueckVorschlagErledigt,
  getZurueckZeiten,
  setDoppeltippSchliesst,
  setZurueckVorschlagErledigt,
  setZurueckZeiten,
} from './devicePrefs';

/** So oft … */
export const VORSCHLAG_ANZAHL = 3;
/** … innerhalb dieser Zeit (Alwin, 21.12.2026: „3× in 10 Minuten“). */
export const VORSCHLAG_FOLGE_MS = 10 * 60 * 1000;

/** Die gemerkten Zeiten plus `jetzt`, ohne die, die älter als die Folge sind. */
export function zurueckZaehlen(zeiten: number[], jetzt: number): number[] {
  return [...zeiten.filter((t) => jetzt - t < VORSCHLAG_FOLGE_MS && t <= jetzt), jetzt];
}

let offen = false;
const hoerer = new Set<() => void>();

function melden(neu: boolean) {
  offen = neu;
  hoerer.forEach((h) => h());
}

/** Der Knopf „← Ablauf“ im Liedblatt wurde getippt. Beim dritten Mal in Folge öffnet sich der Vorschlag. */
export function zurueckGetippt(jetzt = Date.now()): void {
  if (getDoppeltippSchliesst() || getZurueckVorschlagErledigt()) return;
  const zeiten = zurueckZaehlen(getZurueckZeiten(), jetzt);
  if (zeiten.length >= VORSCHLAG_ANZAHL) {
    setZurueckZeiten([]);
    melden(true);
  } else {
    setZurueckZeiten(zeiten);
  }
}

/**
 * Steht der Vorschlag gerade da? (für `useSyncExternalStore`) Schaltet jemand den Doppeltipp von Hand ein, während er
 * offen ist (er steht auch über den Einstellungen), ist er erledigt.
 */
export function vorschlagOffen(): boolean {
  return offen && !getDoppeltippSchliesst();
}

export function vorschlagAbonnieren(h: () => void): () => void {
  hoerer.add(h);
  const abDoppeltipp = doppeltippAbonnieren(h);
  return () => {
    hoerer.delete(h);
    abDoppeltipp();
  };
}

/** Beantwortet: einschalten oder nicht – danach kommt er auf diesem Gerät nie wieder. */
export function vorschlagBeantworten(einschalten: boolean): void {
  if (einschalten) setDoppeltippSchliesst(true);
  setZurueckVorschlagErledigt();
  melden(false);
}

/** Nur für Tests. */
export function vorschlagVergessen(): void {
  offen = false;
}

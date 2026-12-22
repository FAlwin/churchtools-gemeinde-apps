/**
 * **Größen und Farben je Textart – der Speicher** (OS4). Regeln in `@ui/lied/blattStil`.
 *
 *  - „Dieses Lied“: EIN Wert je Lied-Version (`worship_stil_<Lied>_<Version>`), wie Schriftgröße und Spalten – eine
 *    Version kann anders gesetzt sein als das Original.
 *  - „Alle Lieder“: EIN Wert fürs Konto (`worship_stil_0`, `KONTO_ID`), auf jedem Gerät des Kontos.
 *
 * Beide als JSON (`stilWerteAlsText`), nur was von der Vorgabe abweicht. Gelesen fürs Blatt NUR in `pdfOptionsForSong`
 * (`stilFarbenFuer`) – darüber laufen Bildschirm, „Als PDF teilen“ und das Ablauf-PDF.
 */
import { KONTO_ID } from '@shared/keys/index';
import {
  stilWerteAlsText,
  stilWerteAusText,
  wirksameFarben,
  type StilFarben,
  type StilWerte,
} from '@ui/lied/blattStil';
import { lsSong, lsVersion, setLsSong, setLsVersion } from './songVersions';
import { eigeneFarben, eigeneFarbenAbonnieren } from './eigeneFarben';

const BASIS = 'stil';

const hoerer = new Set<() => void>();
/** Zählt jede Änderung – damit baut das Blatt neu, auch wenn nur EIN Lied geändert wurde (`useStilStand`). */
let stand = 0;

const merker = new Map<string, { roh: string | null; werte: StilWerte }>();
function gemerkt(schluessel: string, roh: string | null): StilWerte {
  const alt = merker.get(schluessel);
  if (alt && alt.roh === roh) return alt.werte;
  const werte = stilWerteAusText(roh);
  merker.set(schluessel, { roh, werte });
  return werte;
}

/** Die eigenen Werte dieses Lieds (dieser Version) – bei gleichem Speicher dasselbe Objekt. */
export function stilLied(songId: number, versionKey: string): StilWerte {
  return gemerkt(`${songId}:${versionKey}`, lsVersion(BASIS, songId, versionKey));
}

/** Die Werte für „Alle Lieder“. */
export function stilKonto(): StilWerte {
  return gemerkt('konto', lsSong(BASIS, KONTO_ID));
}

function melden(): void {
  stand++;
  for (const h of hoerer) h();
}

export function setStilLied(songId: number, versionKey: string, werte: StilWerte): void {
  setLsVersion(BASIS, songId, versionKey, stilWerteAlsText(werte));
  melden();
}

export function setStilKonto(werte: StilWerte): void {
  setLsSong(BASIS, KONTO_ID, stilWerteAlsText(werte));
  melden();
}

/** Die Farben fürs Blatt dieses Lieds – `undefined` = wie heute. */
export function stilFarbenFuer(songId: number, versionKey: string): StilFarben | undefined {
  return wirksameFarben(stilLied(songId, versionKey), stilKonto(), eigeneFarben());
}

/** Für `useSyncExternalStore`: der Änderungszähler. */
export function stilStand(): number {
  return stand;
}

/** Für `useSyncExternalStore` – auch eigene Farben zählen (ändert oder entfernt jemand eine, baut das Blatt neu). */
export function stilAbonnieren(h: () => void): () => void {
  hoerer.add(h);
  const weg = eigeneFarbenAbonnieren(() => {
    stand++;
    h();
  });
  return () => {
    hoerer.delete(h);
    weg();
  };
}

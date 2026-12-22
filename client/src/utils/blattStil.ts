/**
 * **Größen und Farben je Textart – der Speicher** (OS4). Regeln in `@ui/lied/blattStil`.
 *
 *  - „Dieses Lied“: EIN Wert je Lied-Version (`worship_stil_<Lied>_<Version>`), wie Schriftgröße und Spalten – eine
 *    Version kann anders gesetzt sein als das Original.
 *  - „Alle Lieder“: EIN Wert fürs Konto (`worship_stil_0`, `KONTO_ID`), auf jedem Gerät des Kontos.
 *
 * Beide als JSON (`stilWerteAlsText`). Fürs Blatt liest sie `buildSettings` (`SongSettings.stil`, Lied vor „Alle
 * Lieder“), umgerechnet in `pdfOptionsForSong` – darüber laufen Bildschirm, „Als PDF teilen“ und das Ablauf-PDF.
 * Nach dem Schreiben müssen die Einstellungen neu gelesen werden (`reloadSettings`).
 */
import { KONTO_ID } from '@shared/keys/index';
import {
  liedFuerAlle,
  stilWerteAlsText,
  stilWerteAusText,
  type StilWerte,
} from '@ui/lied/blattStil';
import { setLiedStart } from './standardAnsicht';
import { entferneVersioned, lsSong, lsVersion, setLsSong, setLsVersion } from './songVersions';
import { eigeneFarbenAbonnieren } from './eigeneFarben';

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

/**
 * Hat dieses Lied eigene Werte, die „Alle Lieder“ schlagen? Dazu zählen auch die Schriftgröße (`fs`, A−/A+) und „Nur
 * Text“ (`lyrics`) – beide gelten vor der Vorgabe für alle Lieder.
 */
export function liedHatEigenes(
  songId: number,
  versionKey: string,
): {
  stil: StilWerte;
  schrift: boolean;
  nurText: boolean;
} {
  return {
    stil: stilLied(songId, versionKey),
    schrift: lsVersion('fs', songId, versionKey) !== null,
    nurText: lsVersion('lyrics', songId, versionKey) !== null,
  };
}

/** „Eigene Werte dieses Lieds entfernen“: Stil, Schriftgröße und „Nur Text“ – danach gilt „Alle Lieder“. */
export function eigeneWerteEntfernen(songId: number, versionKey: string): void {
  entferneVersioned(BASIS, songId, versionKey);
  entferneVersioned('fs', songId, versionKey);
  entferneVersioned('lyrics', songId, versionKey);
  melden();
}

/**
 * „Für alle Lieder übernehmen“: Stil, Schriftgröße und „Nur Text“ dieses Lieds werden zu „Alle Lieder“, das Lied folgt
 * danach wieder der Vorgabe (seine eigenen Werte sind weg). Andere Lieder mit eigenen Werten bleiben, wie sie sind.
 */
export function fuerAlleUebernehmen(songId: number, versionKey: string): void {
  const fs = lsVersion('fs', songId, versionKey);
  const schrift = fs === null ? undefined : parseInt(fs, 10);
  setStilKonto(
    liedFuerAlle(
      stilLied(songId, versionKey),
      stilKonto(),
      schrift !== undefined && Number.isFinite(schrift) ? schrift : undefined,
    ),
  );
  const nurText = lsVersion('lyrics', songId, versionKey);
  if (nurText !== null) setLiedStart(nurText === '1' ? 'text' : 'akkorde');
  eigeneWerteEntfernen(songId, versionKey);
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

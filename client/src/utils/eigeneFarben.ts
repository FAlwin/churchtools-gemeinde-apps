/**
 * **Die eigenen Farben des Kontos** (Bühne/OnSong, Kasten Punkt 4): bis zu sieben Farben aus dem Farbwähler, die in
 * jeder Farbauswahl des Blatts neben den festen stehen – heute beim Akkord ohne Kapo (OS5), mit OS4 bei allen Farben.
 * Gilt auf jedem Gerät des Kontos (`KONTO_ID`, wie „Eigener Ablauf“).
 *
 * Gespeichert als EIN Wert (JSON), gelesen über `eigeneFarbenLesen` – der Wert kommt über den Abgleich und wird geprüft.
 * Wer eine eigene Farbe gewählt hat, speichert nur ihre `id`; ist sie entfernt, gilt beim Lesen seine Vorgabe
 * (`farbeAus` → `null`). Die Verwender werden beim Entfernen deshalb NICHT umgeschrieben – sonst müsste diese Datei jede
 * Farbe des Blatts kennen.
 */
import { KONTO_ID } from '@shared/keys/index';
import { eigeneFarbenLesen, type EigeneFarbe } from '@ui/lied/blattFarben';
import { lsSong, setLsSong } from './songVersions';

const BASIS = 'eigenefarben';

const hoerer = new Set<() => void>();
let zuletzt: { roh: string | null; liste: EigeneFarbe[] } | null = null;

/** Die Liste – bei unverändertem Speicher dasselbe Feld (für `useSyncExternalStore`). */
export function eigeneFarben(): EigeneFarbe[] {
  const roh = lsSong(BASIS, KONTO_ID);
  if (zuletzt && zuletzt.roh === roh) return zuletzt.liste;
  let liste: EigeneFarbe[] = [];
  if (roh) {
    try {
      liste = eigeneFarbenLesen(JSON.parse(roh));
    } catch {
      liste = []; // kaputter Wert: wie keine eigenen Farben – beim nächsten Speichern überschrieben
    }
  }
  zuletzt = { roh, liste };
  return liste;
}

/** Die Liste speichern; leer = Wert entfernen. */
export function setEigeneFarben(liste: readonly EigeneFarbe[]): void {
  const sauber = eigeneFarbenLesen(liste);
  setLsSong(BASIS, KONTO_ID, sauber.length ? JSON.stringify(sauber) : null);
  for (const h of hoerer) h();
}

/** Für `useSyncExternalStore` – und für Einstellungen, die eine eigene Farbe auflösen (`ohneKapo.ts`). */
export function eigeneFarbenAbonnieren(h: () => void): () => void {
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
  };
}

/**
 * **Die Einstellungen des Gemeinde-Streams** (Bauplan Gebetsabend G2/G3): aus welchem Kalender der nächste Termin kommt
 * und woran man ihn erkennt. Ein Wert in der Kategorie „Einstellungen“ – lesen alle, schreiben die Technik (G3).
 *
 * Das Suchwort braucht es, weil die Übertragung meist in einem gemeinsamen Kalender steht (gemessen G0-4: Mitglieder
 * sehen z. B. „Sonstige Veranstaltung“, nicht aber interne Kalender) – dort stehen auch andere Termine.
 */

import type { Dokumentart } from '../ct/versionierterWert';

export interface Einstellungen {
  /** ID des Kalenders, `null` = keiner gewählt → kein Termin auf der Seite. */
  kalender: number | null;
  /** Termine, deren Titel dieses Wort enthält (Groß-/Kleinschreibung egal); leer = jeder Termin des Kalenders. */
  suchwort: string;
}

/**
 * Vorgabe für **neue** Installationen: kein Kalender, kein Suchwort (= jeder Termin des Kalenders) – der Gemeinde-Stream
 * ist für beliebige Veranstaltungen da (14.12.2026).
 */
export const STANDARD_EINSTELLUNGEN: Einstellungen = { kalender: null, suchwort: '' };

/**
 * Bis 14.12.2026 war „Gebet“ die Vorgabe. Wer schon Einstellungen gespeichert hat, ohne dass ein Suchwort darin steht,
 * behält dieses Verhalten – sonst zeigte die Seite nach dem Update plötzlich jeden Termin des Kalenders.
 */
export const SUCHWORT_ALTBESTAND = 'Gebet';

/** Wie der Zugang ein Dokument mit Versionsnummer (G3, `ablage.ts`); Fassung 1 (bis G2, nie live) gilt als „nichts gespeichert“. */
export const EINSTELLUNGEN_DOKUMENT: Dokumentart = { art: 'gebetsabend-einstellungen', fassung: 2 };

/**
 * Aus dem gespeicherten Inhalt; fehlt etwas, gilt die Vorgabe – ein kaputter Wert legt die Seite nicht lahm.
 * Ist gar nichts gespeichert, gilt `STANDARD_EINSTELLUNGEN`; ist etwas gespeichert, aber ohne Suchwort (Altbestand),
 * gilt weiter `SUCHWORT_ALTBESTAND`.
 */
export function einstellungenAus(inhalt: unknown): Einstellungen {
  if (!inhalt || typeof inhalt !== 'object') return { ...STANDARD_EINSTELLUNGEN };
  const r = inhalt as Partial<Einstellungen>;
  return {
    kalender:
      typeof r.kalender === 'number' && Number.isInteger(r.kalender) && r.kalender > 0
        ? r.kalender
        : null,
    suchwort: typeof r.suchwort === 'string' ? r.suchwort.trim() : SUCHWORT_ALTBESTAND,
  };
}

/**
 * **Nachprüfung** (A6-5c, #623) – seit A7-1 aus demselben Stand wie die Liste (`mitglieder.ts`). Gerechnet wird in
 * `nachpruefen` (`shared/anmeldung/nachpruefung.ts`).
 */
import { SOFORT_DABEI, belegtPlatz, type AnfrageRegel } from '@shared/anmeldung/anfragen';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { anmeldungenAus, type Mitgliederstand } from '@shared/anmeldung/liste';
import { nachpruefen, pruefMitgliederAus, type Nachpruefung } from '@shared/anmeldung/nachpruefung';

/** **Die Nachprüfung einer Veranstaltung** aus dem geladenen Stand. */
export function nachpruefungAus(
  e: OeffentlicheEinstellungen,
  stand: Mitgliederstand,
  maxPlaetze: number | null,
  /** Erster Tag der Veranstaltung – wie in der Liste (nur fürs Alter). */
  stichtag: string,
  /** Wie die Veranstaltung mit Anfragen umgeht (H3). */
  anfragen: AnfrageRegel = SOFORT_DABEI,
): Nachpruefung {
  const mitglieder = pruefMitgliederAus(e, stand);
  return nachpruefen(
    e,
    mitglieder,
    {
      belegt: mitglieder.filter((m) => belegtPlatz(m.status, anfragen.haelt)).length,
      wartend: mitglieder.filter((m) => m.status === 'wartet').length,
      max: maxPlaetze,
      angefragt: mitglieder.filter((m) => m.status === 'angefragt').length,
      haelt: anfragen.haelt,
    },
    // Dieselben Anmeldungen wie die Liste (A7-1) – für die Bedingungen (F1e).
    anmeldungenAus(e, stand, stichtag),
    anfragen,
  );
}
